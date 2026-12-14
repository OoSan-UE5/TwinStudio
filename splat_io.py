"""Read 3D Gaussian Splatting files into a compact 32-byte record.

Only numpy is used. The record matches the widely used ``.splat`` layout:
position float32x3, scale float32x3, RGBA uint8x4, rotation uint8x4 (w, x, y, z).
View-dependent spherical-harmonic terms are dropped to keep the data small.
"""
from pathlib import Path

import numpy as np

SPLAT = np.dtype([("xyz", "<f4", (3,)), ("scale", "<f4", (3,)), ("rgba", "u1", (4,)), ("rot", "u1", (4,))])
SH_C0 = 0.28209479177387814
SUFFIXES = (".ply", ".splat")
CHUNK = 1 << 20
PLY_TYPES = {"char": "i1", "int8": "i1", "uchar": "u1", "uint8": "u1", "short": "<i2", "int16": "<i2",
             "ushort": "<u2", "uint16": "<u2", "int": "<i4", "int32": "<i4", "uint": "<u4", "uint32": "<u4",
             "float": "<f4", "float32": "<f4", "double": "<f8", "float64": "<f8"}
REQUIRED = ("x", "y", "z", "f_dc_0", "f_dc_1", "f_dc_2", "opacity",
            "scale_0", "scale_1", "scale_2", "rot_0", "rot_1", "rot_2", "rot_3")


def is_splat_file(path):
    return Path(path).suffix.lower() in SUFFIXES


def ply_header(file):
    """Return (vertex dtype, vertex count, data offset) for a binary little-endian 3DGS PLY."""
    if file.readline().strip() != b"ply":
        raise ValueError("Not a PLY file")
    fmt = None
    element = None
    elements = []
    while True:
        line = file.readline()
        if not line:
            raise ValueError("Truncated PLY header")
        words = line.decode("ascii", "replace").split()
        if not words or words[0] in ("comment", "obj_info"):
            continue
        if words[0] == "end_header":
            break
        if words[0] == "format":
            fmt = words[1]
        elif words[0] == "element":
            element = [words[1], int(words[2]), []]
            elements.append(element)
        elif words[0] == "property":
            if element is None or words[1] == "list":
                raise ValueError("Unsupported PLY property layout")
            if words[1] not in PLY_TYPES:
                raise ValueError(f"Unsupported PLY type: {words[1]}")
            element[2].append((words[2], PLY_TYPES[words[1]]))
    if fmt != "binary_little_endian":
        raise ValueError("Only binary little-endian PLY is supported")
    if not elements or elements[0][0] != "vertex":
        raise ValueError("PLY has no vertex element first")
    _, count, props = elements[0]
    names = {n for n, _ in props}
    missing = [n for n in REQUIRED if n not in names]
    if missing:
        raise ValueError("PLY is not a 3D Gaussian Splatting file (missing " + ", ".join(missing[:4]) + ")")
    return np.dtype(props), count, file.tell()


def convert_ply(rows):
    out = np.empty(len(rows), SPLAT)
    out["xyz"] = np.stack([rows["x"], rows["y"], rows["z"]], 1)
    out["scale"] = np.exp(np.stack([rows["scale_0"], rows["scale_1"], rows["scale_2"]], 1).astype(np.float32))
    color = 0.5 + SH_C0 * np.stack([rows["f_dc_0"], rows["f_dc_1"], rows["f_dc_2"]], 1).astype(np.float32)
    alpha = 1 / (1 + np.exp(-rows["opacity"].astype(np.float32)))
    out["rgba"][:, :3] = np.clip(color * 255 + .5, 0, 255).astype(np.uint8)
    out["rgba"][:, 3] = np.clip(alpha * 255 + .5, 0, 255).astype(np.uint8)
    out["rot"] = encode_rotation(np.stack([rows[f"rot_{i}"] for i in range(4)], 1).astype(np.float32))
    return out


def encode_rotation(q):
    norm = np.linalg.norm(q, axis=1, keepdims=True)
    q = np.divide(q, norm, out=np.tile(np.float32([1, 0, 0, 0]), (len(q), 1)), where=norm > 0)
    return np.clip(q * 128 + 128, 0, 255).astype(np.uint8)


def splat_chunks(path):
    """Yield arrays of SPLAT records, at most CHUNK long, from a .ply or .splat file."""
    path = Path(path)
    if path.suffix.lower() == ".splat":
        size = path.stat().st_size
        if size % SPLAT.itemsize:
            raise ValueError("Invalid .splat file size")
        data = np.memmap(path, SPLAT, "r")
        for start in range(0, len(data), CHUNK):
            yield np.array(data[start:start + CHUNK])
        return
    with path.open("rb") as file:
        dtype, count, offset = ply_header(file)
    if offset + dtype.itemsize * count > path.stat().st_size:
        raise ValueError("Truncated PLY data")
    rows = np.memmap(path, dtype, "r", offset=offset, shape=(count,))
    for start in range(0, count, CHUNK):
        yield convert_ply(rows[start:start + CHUNK])


GPU_RECORD = 32  # Two RGBA32UI texels: (x, y, z, rgba) and (cov xx|xy, xz|yy, yz|zz, 0).


def pack_gpu(splats, origin):
    """Pack splats into the texture layout splat.js uploads as-is.

    The 3D covariance R S S^T R^T is computed here once, so the browser does no per-splat work.
    """
    out = np.zeros((len(splats), 8), np.uint32)
    xyz = (splats["xyz"].astype(np.float64) - origin).astype(np.float32)
    out[:, :3] = xyz.view(np.uint32)
    out[:, 3] = splats["rgba"].copy().view(np.uint32).ravel()
    w, x, y, z = ((splats["rot"].astype(np.float32) - 128) / 128).T
    n = np.sqrt(w*w + x*x + y*y + z*z)
    n[n == 0] = 1
    w, x, y, z = w/n, x/n, y/n, z/n
    rot = np.stack([
        1 - 2*(y*y + z*z), 2*(x*y - w*z), 2*(x*z + w*y),
        2*(x*y + w*z), 1 - 2*(x*x + z*z), 2*(y*z - w*x),
        2*(x*z - w*y), 2*(y*z + w*x), 1 - 2*(x*x + y*y)], 1).reshape(-1, 3, 3)
    m = rot * splats["scale"][:, None, :]
    cov = np.einsum("nij,nkj->nik", m, m)
    six = np.stack([cov[:, 0, 0], cov[:, 0, 1], cov[:, 0, 2], cov[:, 1, 1], cov[:, 1, 2], cov[:, 2, 2]], 1)
    half = np.clip(six, -65000, 65000).astype(np.float16).view(np.uint16).astype(np.uint32)
    out[:, 4:7] = half[:, 0::2] | (half[:, 1::2] << 16)
    return out


def splat_count(path):
    path = Path(path)
    if path.suffix.lower() == ".splat":
        return path.stat().st_size // SPLAT.itemsize
    with path.open("rb") as file:
        return ply_header(file)[1]

"""Stream clipped E57/LAS point clouds to binary PLY, LAS, or LAZ."""
from pathlib import Path
import os
import uuid

import numpy as np

CHUNK_SIZE = 250_000


def _cancel(stop):
    if stop.is_set():
        raise InterruptedError("Export cancelled")


def _mask(xyz, config):
    origin, planes, intersection, keep = config
    local = xyz - origin
    inside = np.full(len(xyz), intersection, dtype=bool)
    for nx, ny, center, half in planes:
        hit = np.abs(local[:, 0] * nx + local[:, 1] * ny - center) <= half
        inside = inside & hit if intersection else inside | hit
    return inside if keep else ~inside


def _las_chunks(path, stop):
    import laspy
    with laspy.open(str(path)) as reader:
        header = reader.header.copy()
        for points in reader.chunk_iterator(CHUNK_SIZE):
            _cancel(stop)
            xyz = np.column_stack((points.x, points.y, points.z)).astype(np.float64, copy=False)
            yield xyz, points, header


def _e57_chunks(path, stop):
    from pye57 import E57, libe57 as e
    with E57(str(path)) as source:
        for index in range(source.scan_count):
            _cancel(stop)
            header = source.get_header(index)
            fields = set(header.point_fields)
            cart = all("cartesian" + a in fields for a in "XYZ")
            coords = ["cartesian" + a for a in "XYZ"] if cart else ["sphericalRange", "sphericalAzimuth", "sphericalElevation"]
            rgb = [f for f in ("colorRed", "colorGreen", "colorBlue") if f in fields]
            invalid = "cartesianInvalidState" if cart else "sphericalInvalidState"
            names = coords + rgb + ([invalid] if invalid in fields else [])
            prototype = e.StructureNode(source.data3d[index]["points"].prototype())
            field_nodes = {prototype[i].elementName(): prototype[i] for i in range(len(prototype))}
            arrays = {name: np.empty(CHUNK_SIZE, dtype=np.float64 if name in coords or name in rgb else np.int32) for name in names}
            buffers = e.VectorSourceDestBuffer()
            for name, array in arrays.items():
                buffers.append(e.SourceDestBuffer(source.image_file, name, array, CHUNK_SIZE, True, True))
            reader = source.data3d[index]["points"].reader(buffers)
            rotation = header.rotation_matrix
            translation = np.asarray(header.translation, dtype=np.float64)
            try:
                while True:
                    _cancel(stop)
                    n = reader.read()
                    if not n:
                        break
                    valid = np.ones(n, dtype=bool)
                    if invalid in arrays:
                        valid &= arrays[invalid][:n] == 0
                    raw = np.column_stack([arrays[name][:n] for name in coords])
                    valid &= np.isfinite(raw).all(axis=1)
                    xyz = raw
                    if not cart:
                        r, az, el = raw.T
                        xyz = np.column_stack((r*np.cos(el)*np.cos(az), r*np.cos(el)*np.sin(az), r*np.sin(el)))
                    xyz = xyz @ rotation.T + translation
                    xyz = xyz[valid]
                    colors = np.tile(np.array([200, 210, 225], dtype=np.uint8), (len(xyz), 1))
                    if len(rgb) == 3:
                        for channel, name in enumerate(rgb):
                            node = field_nodes[name]
                            vals = arrays[name][:n][valid]
                            lower, upper = node.minimum(), node.maximum()
                            colors[:, channel] = np.clip((vals-lower) * (255/max(1, upper-lower)), 0, 255).astype(np.uint8)
                    yield xyz, colors, None
            finally:
                reader.close()


def _iter_source(path, stop):
    if path.suffix.lower() == ".e57":
        yield from _e57_chunks(path, stop)
    elif path.suffix.lower() == ".las":
        yield from _las_chunks(path, stop)
    else:
        raise ValueError("Only E57 and LAS source files can be clipped-exported")


def export_points(source_path, destination, payload, stop, report):
    """Write PLY/LAS/LAZ using a two-pass stream for safe coordinate bounds."""
    import laspy
    from export_e57 import selection
    source_path, destination = Path(source_path), Path(destination)
    fmt = destination.suffix.lower()
    if fmt not in {".ply", ".las", ".laz"}:
        raise ValueError("Choose PLY, LAS, or LAZ")
    if destination.resolve() == source_path.resolve() or destination.exists():
        raise FileExistsError("Choose a new output filename")
    config = selection(payload)
    temp = destination.with_name(f".{destination.stem}.{uuid.uuid4().hex}.partial{fmt}")
    total = written = 0
    try:
        # First pass establishes bounds for a valid LAS coordinate scale/offset.
        low, high = np.full(3, np.inf), np.full(3, -np.inf)
        for xyz, data, _ in _iter_source(source_path, stop):
            mask = _mask(xyz, config)
            if mask.any():
                selected = xyz[mask]
                low = np.minimum(low, selected.min(axis=0)); high = np.maximum(high, selected.max(axis=0))
                total += int(mask.sum())
        if not total:
            raise ValueError("No points fall inside the selected export region")
        _cancel(stop)
        if fmt == ".ply":
            with temp.open("wb") as out:
                out.write(("ply\nformat binary_little_endian 1.0\nelement vertex %d\n" % total +
                           "property double x\nproperty double y\nproperty double z\n" +
                           "property uchar red\nproperty uchar green\nproperty uchar blue\nend_header\n").encode("ascii"))
                dtype = np.dtype([("x", "<f8"), ("y", "<f8"), ("z", "<f8"),
                                  ("red", "u1"), ("green", "u1"), ("blue", "u1")])
                for xyz, data, _ in _iter_source(source_path, stop):
                    mask = _mask(xyz, config)
                    if not mask.any(): continue
                    colors = data[mask] if isinstance(data, np.ndarray) and data.ndim == 2 else None
                    if colors is None:
                        points = data[mask]
                        colors = np.column_stack((points.red >> 8, points.green >> 8, points.blue >> 8)) if all(n in points.point_format.dimension_names for n in ("red", "green", "blue")) else np.tile([200,210,225], (len(points),1))
                    arr = np.empty(int(mask.sum()), dtype=dtype)
                    arr["x"], arr["y"], arr["z"] = xyz[mask].T
                    arr["red"], arr["green"], arr["blue"] = colors.T
                    arr.tofile(out); written += len(arr)
                    report(f"Writing PLY · {written:,} / {total:,} points")
        else:
            # LAS source retains its original point format and extra dimensions.
            if source_path.suffix.lower() == ".las":
                with laspy.open(str(source_path)) as reader:
                    out_header = reader.header.copy()
            else:
                has_rgb = True
                out_header = laspy.LasHeader(point_format=3, version="1.2")
                out_header.scales = np.array([0.001, 0.001, 0.001])
                out_header.offsets = np.floor(low / 1000) * 1000
            with laspy.open(str(temp), mode="w", header=out_header, do_compress=(fmt == ".laz")) as writer:
                for xyz, data, _ in _iter_source(source_path, stop):
                    mask = _mask(xyz, config)
                    if not mask.any(): continue
                    if source_path.suffix.lower() == ".las":
                        writer.write_points(data[mask])
                    else:
                        points = laspy.ScaleAwarePointRecord.zeros(int(mask.sum()), point_format=out_header.point_format,
                                                                        scales=out_header.scales, offsets=out_header.offsets)
                        points.x, points.y, points.z = xyz[mask].T
                        colors = data[mask]
                        points.red = colors[:,0].astype(np.uint16) * 257
                        points.green = colors[:,1].astype(np.uint16) * 257
                        points.blue = colors[:,2].astype(np.uint16) * 257
                        writer.write_points(points)
                    written += int(mask.sum())
                    report(f"Writing {fmt[1:].upper()} · {written:,} / {total:,} points")
        _cancel(stop)
        if written != total:
            raise OSError("The exported point count did not match the selected point count")
        os.replace(temp, destination)
        return written
    finally:
        temp.unlink(missing_ok=True)

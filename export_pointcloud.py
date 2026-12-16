"""Stream clipped E57/LAS/LAZ point clouds to binary PLY, LAS, or LAZ."""
from itertools import chain
from pathlib import Path
import os
import uuid

import numpy as np

CHUNK_SIZE = 250_000
PLY_COUNT_WIDTH = 20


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
            has_rgb = len(rgb) == 3
            intensity_name = "intensity" if "intensity" in fields else None
            invalid = "cartesianInvalidState" if cart else "sphericalInvalidState"
            names = coords + rgb + ([intensity_name] if intensity_name else []) + ([invalid] if invalid in fields else [])
            prototype = e.StructureNode(source.data3d[index]["points"].prototype())
            field_nodes = {prototype[i].elementName(): prototype[i] for i in range(len(prototype))}
            arrays = {
                name: np.empty(CHUNK_SIZE, dtype=np.float64 if name in coords or name in rgb or name == intensity_name else np.int32)
                for name in names
            }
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
                    if not valid.any():
                        continue
                    if cart:
                        xyz = raw
                    else:
                        r, az, el = raw.T
                        xyz = np.column_stack((r*np.cos(el)*np.cos(az), r*np.cos(el)*np.sin(az), r*np.sin(el)))
                    xyz = xyz @ rotation.T + translation
                    xyz = xyz[valid]
                    colors = None
                    if has_rgb:
                        colors = np.empty((len(xyz), 3), dtype=np.uint8)
                        for channel, name in enumerate(("colorRed", "colorGreen", "colorBlue")):
                            node = field_nodes[name]
                            vals = arrays[name][:n][valid]
                            lower, upper = node.minimum(), node.maximum()
                            colors[:, channel] = np.clip((vals-lower) * (255/max(1, upper-lower)), 0, 255).astype(np.uint8)
                    intensity = None
                    if intensity_name:
                        # SourceDestBuffer(doScaling=True) already returns scaled values.
                        # Normalize against the field's fixed limits for the entire scan,
                        # rather than applying scale/offset again or using chunk extrema.
                        node = field_nodes[intensity_name]
                        values = arrays[intensity_name][:n][valid].astype(np.float64, copy=False)
                        lower, upper = float(node.minimum()), float(node.maximum())
                        value_range = upper - lower
                        if value_range > 0:
                            intensity = np.clip(
                                np.rint((values - lower) * (65535.0 / value_range)),
                                0, 65535,
                            ).astype(np.uint16)
                        else:
                            # A constant-valued intensity field has no range to normalize.
                            intensity = np.zeros(values.shape, dtype=np.uint16)
                    yield xyz, {"colors": colors, "intensity": intensity}, None
            finally:
                reader.close()


def _iter_source(path, stop):
    suffix = path.suffix.lower()
    if suffix == ".e57":
        yield from _e57_chunks(path, stop)
    elif suffix in {".las", ".laz"}:
        yield from _las_chunks(path, stop)
    else:
        raise ValueError("Only E57, LAS, and LAZ source files can be clipped-exported")


def _source_has_rgb(path):
    suffix = path.suffix.lower()
    if suffix in {".las", ".laz"}:
        import laspy
        with laspy.open(str(path)) as reader:
            names = set(reader.header.point_format.dimension_names)
        return all(name in names for name in ("red", "green", "blue"))
    from pye57 import E57
    with E57(str(path)) as source:
        for index in range(source.scan_count):
            fields = set(source.get_header(index).point_fields)
            if all(name in fields for name in ("colorRed", "colorGreen", "colorBlue")):
                return True
    return False


def _source_has_intensity(path):
    if path.suffix.lower() in {".las", ".laz"}:
        return True  # All LAS point formats expose the standard intensity dimension.
    from pye57 import E57
    with E57(str(path)) as source:
        return any("intensity" in set(source.get_header(i).point_fields) for i in range(source.scan_count))


def _ply_dtype(has_rgb):
    fields = [("x", "<f8"), ("y", "<f8"), ("z", "<f8")]
    if has_rgb:
        fields.extend((name, "u1") for name in ("red", "green", "blue"))
    return np.dtype(fields)


def _colors_for_chunk(data, mask, has_rgb):
    if not has_rgb:
        return None
    if isinstance(data, dict):
        colors = data["colors"]
        if colors is None:
            return np.zeros((int(mask.sum()), 3), dtype=np.uint8)
        return colors[mask]
    names = data.point_format.dimension_names
    if all(name in names for name in ("red", "green", "blue")):
        points = data[mask]
        return np.column_stack((points.red >> 8, points.green >> 8, points.blue >> 8)).astype(np.uint8)
    return np.zeros((int(mask.sum()), 3), dtype=np.uint8)


def _intensity_for_chunk(data, mask):
    if isinstance(data, dict):
        values = data["intensity"]
        if values is None:
            return np.zeros(int(mask.sum()), dtype=np.uint16)
        values = values[mask]
        finite = values[np.isfinite(values)]
        if finite.size and finite.min() >= 0 and finite.max() <= 1:
            values = values * 65535
        return np.clip(np.rint(values), 0, 65535).astype(np.uint16)
    return np.asarray(data[mask].intensity, dtype=np.uint16)


def export_points(source_path, destination, payload, stop, report):
    """Write PLY/LAS/LAZ in one point-data pass, without pre-scanning bounds."""
    import laspy
    from export_e57 import selection
    source_path, destination = Path(source_path), Path(destination)
    fmt = destination.suffix.lower()
    source_fmt = source_path.suffix.lower()
    if fmt not in {".ply", ".las", ".laz"}:
        raise ValueError("Choose PLY, LAS, or LAZ")
    if destination.resolve() == source_path.resolve() or destination.exists():
        raise FileExistsError("Choose a new output filename")
    if source_fmt not in {".e57", ".las", ".laz"}:
        raise ValueError("Only E57, LAS, and LAZ source files can be clipped-exported")

    config = selection(payload)
    has_rgb = _source_has_rgb(source_path)
    has_intensity = _source_has_intensity(source_path)
    temp = destination.with_name(f".{destination.stem}.{uuid.uuid4().hex}.partial{fmt}")
    written = 0
    try:
        iterator = iter(_iter_source(source_path, stop))
        first = next(iterator, None)
        if first is None:
            raise ValueError("The source contains no readable points")
        chunks = chain((first,), iterator)

        if fmt == ".ply":
            dtype = _ply_dtype(has_rgb)
            with temp.open("w+b") as out:
                header = ("ply\nformat binary_little_endian 1.0\n" +
                          f"element vertex {0:0{PLY_COUNT_WIDTH}d}\n" +
                          "property double x\nproperty double y\nproperty double z\n")
                if has_rgb:
                    header += "property uchar red\nproperty uchar green\nproperty uchar blue\n"
                header += "end_header\n"
                out.write(header.encode("ascii"))
                count_position = len("ply\nformat binary_little_endian 1.0\nelement vertex ".encode("ascii"))
                for xyz, data, _ in chunks:
                    _cancel(stop)
                    mask = _mask(xyz, config)
                    if not mask.any():
                        continue
                    arr = np.empty(int(mask.sum()), dtype=dtype)
                    arr["x"], arr["y"], arr["z"] = xyz[mask].T
                    if has_rgb:
                        colors = _colors_for_chunk(data, mask, True)
                        arr["red"], arr["green"], arr["blue"] = colors.T
                    arr.tofile(out)
                    written += len(arr)
                    report(f"Writing PLY · {written:,} points")
                if not written:
                    raise ValueError("No points fall inside the selected export region")
                _cancel(stop)
                out.seek(count_position)
                out.write(f"{written:0{PLY_COUNT_WIDTH}d}".encode("ascii"))
        else:
            if source_fmt in {".las", ".laz"}:
                with laspy.open(str(source_path)) as reader:
                    out_header = reader.header.copy()
            else:
                first_xyz = first[0]
                first_mask = _mask(first_xyz, config)
                anchor = first_xyz[np.flatnonzero(first_mask)[0]] if first_mask.any() else first_xyz[0]
                point_format = 3 if has_rgb else 0
                out_header = laspy.LasHeader(point_format=point_format, version="1.2")
                out_header.scales = np.array([0.001, 0.001, 0.001])
                out_header.offsets = np.floor(anchor / 1000) * 1000
            with laspy.open(str(temp), mode="w", header=out_header, do_compress=(fmt == ".laz")) as writer:
                for xyz, data, _ in chunks:
                    _cancel(stop)
                    mask = _mask(xyz, config)
                    if not mask.any():
                        continue
                    if source_fmt in {".las", ".laz"}:
                        writer.write_points(data[mask])
                    else:
                        points = laspy.ScaleAwarePointRecord.zeros(
                            int(mask.sum()), point_format=out_header.point_format,
                            scales=out_header.scales, offsets=out_header.offsets)
                        points.x, points.y, points.z = xyz[mask].T
                        if has_rgb:
                            colors = _colors_for_chunk(data, mask, True)
                            points.red = colors[:, 0].astype(np.uint16) * 257
                            points.green = colors[:, 1].astype(np.uint16) * 257
                            points.blue = colors[:, 2].astype(np.uint16) * 257
                        if has_intensity:
                            points.intensity = _intensity_for_chunk(data, mask)
                        writer.write_points(points)
                    written += int(mask.sum())
                    report(f"Writing {fmt[1:].upper()} · {written:,} points")
            if not written:
                raise ValueError("No points fall inside the selected export region")
        _cancel(stop)
        os.replace(temp, destination)
        return written
    finally:
        temp.unlink(missing_ok=True)

"""Write a filtered E57 without downsampling or altering scan coordinates."""

from pathlib import Path
import uuid

import numpy as np
from pye57 import E57, libe57 as e

CHUNK_SIZE = 250_000
CART = ["cartesianX", "cartesianY", "cartesianZ"]
SPHERICAL = ["sphericalRange", "sphericalAzimuth", "sphericalElevation"]


def clone_node(node, target, blobs, skip=()):
    if isinstance(node, e.StructureNode):
        out = e.StructureNode(target)
        for i in range(len(node)):
            child = node[i]
            name = child.elementName()
            if name not in skip:
                out.set(name, clone_node(child, target, blobs))
        return out
    if isinstance(node, e.VectorNode):
        out = e.VectorNode(target, node.allowHeteroChildren())
        for i in range(len(node)):
            out.append(clone_node(node[i], target, blobs))
        return out
    if isinstance(node, e.ScaledIntegerNode):
        return e.ScaledIntegerNode(target, node.rawValue(), node.minimum(), node.maximum(), node.scale(), node.offset())
    if isinstance(node, e.IntegerNode):
        return e.IntegerNode(target, node.value(), node.minimum(), node.maximum())
    if isinstance(node, e.FloatNode):
        return e.FloatNode(target, node.value(), node.precision(), node.minimum(), node.maximum())
    if isinstance(node, e.StringNode):
        return e.StringNode(target, node.value())
    if isinstance(node, e.BlobNode):
        out = e.BlobNode(target, node.byteCount())
        blobs.append((node, out))
        return out
    raise ValueError(f"Unsupported E57 metadata node: {node.pathName()}")


def write_blobs(blobs, cancelled):
    for source, target in blobs:
        for start in range(0, source.byteCount(), 1024**2):
            cancelled()
            count = min(1024**2, source.byteCount() - start)
            content = bytearray(count)
            source.read(content, start, count)
            target.write(content, start, count)


def point_fields(node, prefix=""):
    fields = {}
    for i in range(len(node)):
        child = node[i]
        name = prefix + child.elementName()
        if isinstance(child, e.StructureNode):
            fields.update(point_fields(child, name + "/"))
        elif isinstance(child, (e.ScaledIntegerNode, e.IntegerNode, e.FloatNode)):
            fields[name] = child
        else:
            raise ValueError(f"Unsupported E57 point field: {name}")
    return fields


def buffers(imf, arrays):
    result = e.VectorSourceDestBuffer()
    for name, array in arrays.items():
        result.append(e.SourceDestBuffer(imf, name, array, len(array), True, False))
    return result


def scaled(field, array):
    if isinstance(field, e.ScaledIntegerNode):
        return array * field.scale() + field.offset()
    return array


def selection(payload):
    """Validate the local-coordinate slab snapshot received from the viewer."""
    mode = payload["mode"]
    if mode not in {"any", "all"} or not isinstance(payload["keep"], bool):
        raise ValueError("Invalid clipping mode")
    planes = np.asarray(payload["planes"], dtype=np.float64)
    origin = np.asarray(payload["origin"], dtype=np.float64)
    if (planes.ndim != 2 or not 1 <= len(planes) <= 8 or planes.shape[1] != 4
            or origin.shape != (3,) or not np.isfinite(planes).all() or not np.isfinite(origin).all()
            or np.any(planes[:, 3] < .005)
            or not np.allclose(np.linalg.norm(planes[:, :2], axis=1), 1)):
        raise ValueError("Invalid clipping geometry")
    return origin, planes, mode == "all", payload["keep"]


def write_scan(source, index, out, data, mask_config, cancelled, progress):
    scan = source.data3d[index]
    points = scan["points"]
    prototype = e.StructureNode(points.prototype())
    fields = point_fields(prototype)
    coords = CART if all(f in fields for f in CART) else SPHERICAL
    if not all(f in fields for f in coords):
        raise ValueError("Scan has no complete E57 coordinate fields")
    coordinate_invalid = ("cartesianInvalidState" if coords == CART else "sphericalInvalidState")
    arrays = {name: np.empty(CHUNK_SIZE, dtype=np.float64 if isinstance(field, e.FloatNode) else np.int64)
              for name, field in fields.items()}
    out_arrays = {name: np.empty_like(array) for name, array in arrays.items()}
    origin, planes, intersection, keep = mask_config
    header = source.get_header(index)
    rotation, translation = header.rotation_matrix, header.translation
    rotated = not np.array_equal(rotation, np.eye(3))
    delta = np.asarray(translation) - origin
    n_written = 0
    local_min, local_max = np.full(3, np.inf), np.full(3, -np.inf)
    source_buffers = buffers(source.image_file, arrays)
    destination_buffers = buffers(out, out_arrays)
    reader = points.reader(source_buffers)
    writer = None
    try:
        while n := reader.read():
            cancelled()
            x, y, z = (scaled(fields[name], arrays[name][:n]) for name in coords)
            if coords == SPHERICAL:
                r, az, el = x, y, z
                x, y, z = r * np.cos(el) * np.cos(az), r * np.cos(el) * np.sin(az), r * np.sin(el)
            if rotated:
                wx = rotation[0, 0]*x+rotation[0, 1]*y+rotation[0, 2]*z+delta[0]
                wy = rotation[1, 0]*x+rotation[1, 1]*y+rotation[1, 2]*z+delta[1]
            else:
                wx, wy = x+delta[0], y+delta[1]
            inside = np.full(n, intersection, dtype=bool)
            for nx, ny, center, half in planes:
                hit = np.abs(wx * nx + wy * ny - center) <= half
                if intersection:
                    inside &= hit
                else:
                    inside |= hit
            include = inside if keep else ~inside
            include &= np.isfinite(wx) & np.isfinite(wy) & np.isfinite(z)
            if coordinate_invalid in arrays:
                include &= arrays[coordinate_invalid][:n] == 0
            rows = np.flatnonzero(include)
            if rows.size:
                if writer is None:
                    blobs = []
                    copied = clone_node(scan, out, blobs, ("points", "cartesianBounds", "sphericalBounds"))
                    data.append(copied)
                    write_blobs(blobs, cancelled)
                    target_proto = clone_node(prototype, out, [])
                    target_points = e.CompressedVectorNode(out, target_proto, e.VectorNode(out, True))
                    copied.set("points", target_points)
                    writer = target_points.writer(destination_buffers)
                for name, array in arrays.items():
                    out_arrays[name][:rows.size] = array[rows]
                writer.write(rows.size)
                n_written += rows.size
                for axis, values in enumerate((x,y,z)):
                    kept = values[rows]
                    local_min[axis] = min(local_min[axis], kept.min())
                    local_max[axis] = max(local_max[axis], kept.max())
            progress(n, rows.size)
    finally:
        reader.close()
        if writer is not None:
            writer.close()
    if n_written:
        bounds = e.StructureNode(out)
        for axis, lower, upper in zip("xyz", local_min, local_max):
            bounds.set(axis+"Minimum", e.FloatNode(out, lower))
            bounds.set(axis+"Maximum", e.FloatNode(out, upper))
        copied.set("cartesianBounds", bounds)
    return n_written


def export_e57(source_path, destination, payload, stop, report):
    source_path, destination = Path(source_path), Path(destination)
    if destination.suffix.lower() != ".e57" or destination.resolve() == source_path.resolve():
        raise ValueError("別名の .e57 ファイルを指定してください")
    if destination.exists():
        raise FileExistsError("出力先に同名のファイルがあります")
    config = selection(payload)
    temp = destination.with_name(f".{destination.name}.{uuid.uuid4().hex}.partial")
    total_read = total_written = image_count = scans = 0

    def cancelled():
        if stop.is_set():
            raise InterruptedError("書き出しを中止しました")

    try:
        with E57(str(source_path)) as source:
            total = sum(source.data3d[i]["points"].childCount() for i in range(source.scan_count))

            def progress(read, written):
                nonlocal total_read, total_written
                total_read += read
                total_written += written
                report(f"E57書き出し中 {total_read:,} / {total:,} 点 · 保存対象 {total_written:,} 点")

            out = e.ImageFile(str(temp), "w")
            try:
                imf = source.image_file
                for index in range(imf.extensionsCount()):
                    out.extensionsAdd(imf.extensionsPrefix(index), imf.extensionsUri(index))
                root, original = out.root(), source.root
                blobs = []
                for index in range(len(original)):
                    child = original[index]
                    name = child.elementName()
                    if name not in {"guid", "data3D", "images2D", "e57LibraryVersion"}:
                        root.set(name, clone_node(child, out, blobs))
                root.set("guid", e.StringNode(out, "{%s}" % uuid.uuid4()))
                root.set("e57LibraryVersion", e.StringNode(out, e.E57_LIBRARY_ID))
                data, images = e.VectorNode(out, True), e.VectorNode(out, True)
                root.set("data3D", data)
                root.set("images2D", images)
                write_blobs(blobs, cancelled)
                exported_guids = set()
                for index in range(source.scan_count):
                    if write_scan(source, index, out, data, config, cancelled, progress):
                        scans += 1
                        scan = source.data3d[index]
                        if scan.isDefined("guid"):
                            exported_guids.add(scan["guid"].value())
                if not total_written:
                    raise ValueError("指定の範囲に書き出す点がありません")
                if total_read != total:
                    raise OSError("元E57の全点を読み取れませんでした")
                report(f"撮影画像をコピー中 · {total_written:,} 点")
                if original.isDefined("images2D"):
                    for index in range(len(original["images2D"])):
                        cancelled()
                        node = original["images2D"][index]
                        linked = node.isDefined("associatedData3DGuid") and node["associatedData3DGuid"].value() in exported_guids
                        blobs = []
                        images.append(clone_node(node, out, blobs, () if linked else ("associatedData3DGuid",)))
                        write_blobs(blobs, cancelled)
                        image_count += 1
                out.close()
            except BaseException:
                if out.isOpen():
                    out.cancel()
                raise
        cancelled()
        with E57(str(temp)) as check:
            if (check.scan_count != scans or len(check.root["images2D"]) != image_count
                or sum(check.data3d[i]["points"].childCount() for i in range(check.scan_count)) != total_written):
                raise OSError("出力E57の点数または画像数を検証できませんでした")
        temp.rename(destination)
        return total_written, image_count
    finally:
        temp.unlink(missing_ok=True)

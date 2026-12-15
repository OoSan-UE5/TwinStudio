import argparse
import hashlib
import json
import math
import mimetypes
import msvcrt
import os
from pathlib import Path
import re
import secrets
import shutil
import stat
import struct
import subprocess
import sys
import threading
from collections import OrderedDict
from contextlib import closing
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit
import xml.etree.ElementTree as ET

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE / "packages"))
import numpy as np
from pye57 import E57, libe57
from export_e57 import export_e57
from export_pointcloud import export_points
from splat_io import GPU_RECORD, is_splat_file, pack_gpu, splat_chunks, splat_count

CELL = 8
RECORD_SIZE = 16
POINT = np.dtype([("xyz", "<f4", (3,)), ("rgba", "u1", (4,))])
PILOT_STRIDE = 512
CACHE_FORMAT = 3
SPLAT_FORMAT = 1
CACHE = HERE / "cache"
VERSION = "0.4.0"


def clear_cache(cache_root=CACHE):
    def is_reparse_point(path):
        return bool(path.lstat().st_file_attributes & stat.FILE_ATTRIBUTE_REPARSE_POINT)

    if not cache_root.exists():
        return 0
    if is_reparse_point(cache_root):
        raise OSError(f"リンク先のキャッシュは削除できません: {cache_root}")
    removed = 0
    for folder in cache_root.iterdir():
        if not re.fullmatch(r"[0-9a-f]{20}", folder.name) or is_reparse_point(folder) or not folder.is_dir():
            continue
        lock_path = folder / "build.lock"
        if lock_path.exists() and is_reparse_point(lock_path):
            continue
        with lock_path.open("a+b") as lock:
            lock.seek(0)
            try:
                msvcrt.locking(lock.fileno(), msvcrt.LK_NBLCK, 1)
            except OSError:
                raise OSError("キャッシュを作成中です。すべてのビューアーを閉じて再実行してください") from None
            # Invalidate the cache before deleting data so an interrupted clear can be retried.
            for name in ("manifest.json", "manifest.tmp", "splat.json", "splat.tmp"):
                (folder / name).unlink(missing_ok=True)
            for path in folder.iterdir():
                if re.fullmatch(r"(?:p\d+|s0|t\d+_-?\d+_-?\d+_-?\d+)\.bin", path.name) and path.is_file():
                    path.unlink()
                    removed += 1
    return removed


def read_pages(file, offset, length, page):
    file.seek(offset)
    data = bytearray()
    while len(data) < length:
        size = min(length - len(data), page - 4 - file.tell() % page)
        if size <= 0:
            raise ValueError("Invalid E57 offset")
        chunk = file.read(size)
        if len(chunk) != size:
            raise ValueError("Truncated E57 data")
        data.extend(chunk)
        if len(data) < length:
            file.seek(4, 1)
    return bytes(data)


def advance(offset, length, page):
    payload = page - 4
    block, index = divmod(offset, page)
    block, index = divmod(block * payload + index + length, payload)
    return block * page + index


def metadata(path):
    with path.open("rb") as file:
        magic, major, _, size, offset, length, page = struct.unpack("<8sIIQQQQ", file.read(48))
        if magic != b"ASTM-E57" or major != 1 or size != path.stat().st_size:
            raise ValueError("Invalid E57 file header")
        root = ET.fromstring(read_pages(file, offset, length, page))
    for node in root.iter():
        node.tag = node.tag.split("}")[-1]
    scans = []
    for index, node in enumerate(root.findall("data3D/*")):
        scans.append(dict(id=index, name=node.findtext("name") or f"Scan {index + 1}",
                          guid=node.findtext("guid"), count=int(node.find("points").get("recordCount"))))
    scan_ids = {s["guid"]: s["id"] for s in scans if s["guid"]}
    images = []
    for node in root.findall("images2D/*"):
        rep = node.find("sphericalRepresentation")
        if rep is None:
            continue
        blob = rep.find("jpegImage")
        if blob is None:
            blob = rep.find("pngImage")
        if blob is None:
            continue
        pose = node.find("pose")
        xyz = [float(pose.findtext(f"translation/{a}", "0")) for a in "xyz"] if pose is not None else None
        quat = [float(pose.findtext(f"rotation/{a}", "1" if a == "w" else "0"))
                for a in "wxyz"] if pose is not None else None
        width, height = [int(rep.findtext(f"image{a}")) for a in ("Width", "Height")]
        images.append(dict(id=len(images), name=node.findtext("name") or f"Panorama {len(images)+1}",
                           scan=scan_ids.get(node.findtext("associatedData3DGuid")), xyz=xyz, quat=quat,
                           width=width, height=height, offset=int(blob.get("fileOffset")),
                           length=int(blob.get("length")), mime="image/jpeg" if blob.tag == "jpegImage" else "image/png",
                           angular=[float(rep.findtext("pixelWidth", str(2*math.pi/width)))*width,
                                    float(rep.findtext("pixelHeight", str(math.pi/height)))*height]))
    return scans, images, page


class Dataset:
    def __init__(self, path, cache_root=CACHE):
        self.path = path.resolve(strict=True)
        self.is_e57 = self.path.suffix.lower() == ".e57"
        self.is_splat = is_splat_file(self.path)
        if self.is_splat:
            # 3D Gaussian Splatting: one entry with no points, drawn by splat.js instead of the tile pipeline.
            self.scans = [dict(id=0, name=self.path.stem, count=0, splats=splat_count(self.path))]
            self.images = []
        elif self.is_e57:
            self.scans, self.images, self.page = metadata(self.path)
        elif self.path.suffix.lower() in (".las", ".laz"):
            import laspy

            with laspy.open(self.path) as source:
                self.scans = [dict(id=0, name=self.path.stem, count=source.header.point_count)]
            self.images = []
        else:
            raise ValueError("Choose an E57, LAS, LAZ, PLY (3DGS), or SPLAT file")
        stat = self.path.stat()
        self.key = hashlib.sha256(f"v2:{self.path}:{stat.st_size}:{stat.st_mtime_ns}".encode()).hexdigest()[:20]
        self.cache = cache_root / self.key
        self.total = sum(s["count"] for s in self.scans)
        self.origin = next((p["xyz"] for p in self.images if p["xyz"] is not None), None)
        self.bounds = None
        self.processed = 0
        self.preview_counts = [0] * len(self.scans)
        self.tiles = None
        self.error = None
        self.stop = threading.Event()
        self.worker = None

    def start(self):
        if self.worker is None or not self.worker.is_alive():
            self.stop.clear()
            self.worker = threading.Thread(target=self.prepare, daemon=True)
            self.worker.start()

    def info(self):
        origin = self.origin
        images = [{k: p[k] for k in ("id", "name", "scan", "quat", "angular")} |
                  {"xyz": [a-b for a, b in zip(p["xyz"], origin)] if p["xyz"] is not None and origin is not None else None}
                  for p in self.images]
        return dict(key=self.key, name=self.path.name, canExportE57=self.is_e57, scans=self.scans, images=images, cell=CELL,
                    total=self.total, processed=self.processed, error=self.error,
                    preview=self.preview_counts, bounds=self.bounds, origin=origin, ready=self.tiles is not None)

    def panorama(self, index):
        info = self.images[index]
        with self.path.open("rb") as file:
            return info["mime"], read_pages(file, advance(info["offset"], 16, self.page),
                                            info["length"], self.page)

    def prepare(self):
        self.error = None
        try:
            self.cache.mkdir(parents=True, exist_ok=True)
            with (self.cache / "build.lock").open("a+b") as lock:
                lock.seek(0)
                try:
                    msvcrt.locking(lock.fileno(), msvcrt.LK_NBLCK, 1)
                except OSError:
                    raise OSError("別のビューアーがキャッシュを作成中です") from None
                self.prepare_locked()
        except Exception as exc:
            self.error = str(exc)

    def prepare_locked(self):
        if self.is_splat:
            self.prepare_splats()
            return
        manifest = self.cache / "manifest.json"
        if manifest.exists():
            data = json.loads(manifest.read_text(encoding="utf-8"))
            if data.get("format") == CACHE_FORMAT:
                self.origin, self.bounds, self.preview_counts = data["origin"], data["bounds"], data["preview"]
                self.processed = self.total
                self.tiles = data["tiles"]
                return
            manifest.unlink()
        # Discard the uncommitted data left by an interrupted build.
        space = shutil.disk_usage(self.cache).free
        old_size = sum(f.stat().st_size for f in self.cache.glob("*.bin"))
        if space + old_size < self.total * RECORD_SIZE * 1.08:
            raise OSError("キャッシュ用の空き容量が不足しています")
        for f in self.cache.glob("*.bin"):
            f.unlink()
        self.bounds, self.processed = None, 0
        self.preview_counts = [0] * len(self.scans)
        self.build(manifest)

    def prepare_splats(self):
        """Convert a 3DGS file once into GPU-ready records (splat_io.pack_gpu) under the cache."""
        manifest = self.cache / "splat.json"
        if manifest.exists():
            data = json.loads(manifest.read_text(encoding="utf-8"))
            if data.get("format") == SPLAT_FORMAT:
                self.origin, self.bounds = data["origin"], data["bounds"]
                self.scans[0]["splats"] = data["count"]
                self.tiles = []
                return
            manifest.unlink()
        target = self.cache / "s0.bin"
        space = shutil.disk_usage(self.cache).free + (target.stat().st_size if target.exists() else 0)
        if space < self.scans[0]["splats"] * GPU_RECORD * 1.05:
            raise OSError("キャッシュ用の空き容量が不足しています")
        count, samples = 0, []
        self.processed = 0
        with target.open("wb") as out:
            for chunk in splat_chunks(self.path):
                if self.stop.is_set():
                    return
                self.processed += len(chunk)
                # Fully transparent splats never show; dropping them saves GPU memory and sorting time.
                chunk = chunk[chunk["rgba"][:, 3] > 0]
                if not len(chunk):
                    continue
                if self.origin is None:
                    self.origin = chunk["xyz"][0].astype(np.float64).tolist()
                pack_gpu(chunk, self.origin).tofile(out)
                samples.append(chunk["xyz"][::max(1, len(chunk) // 20000)].astype(np.float64) - self.origin)
                count += len(chunk)
        if not count:
            raise ValueError("表示できるスプラットがありません")
        # Trained scenes have far-away floaters; fit the view to where most splats are.
        sample = np.concatenate(samples)
        self.bounds = [np.percentile(sample, 1, axis=0).tolist(), np.percentile(sample, 99, axis=0).tolist()]
        self.scans[0]["splats"] = count
        tmp = manifest.with_suffix(".tmp")
        tmp.write_text(json.dumps(dict(format=SPLAT_FORMAT, origin=self.origin, bounds=self.bounds, count=count)),
                       encoding="utf-8")
        tmp.replace(manifest)
        self.tiles = []

    def e57_chunks(self, e57, i):
        header = e57.get_header(i)
        node = e57.data3d[i]["points"]
        fields = set(header.point_fields)
        cart = all("cartesian"+a in fields for a in "XYZ")
        coords = ["cartesian"+a for a in "XYZ"] if cart else ["sphericalRange", "sphericalAzimuth", "sphericalElevation"]
        rgb = ["colorRed", "colorGreen", "colorBlue"]
        invalid = "cartesianInvalidState" if cart else "sphericalInvalidState"
        read_fields = coords + [f for f in [*rgb, "intensity", invalid] if f in fields]
        scan_node = e57.data3d[i]
        color_limits = scan_node["colorLimits"] if scan_node.isDefined("colorLimits") else None
        proto = libe57.StructureNode(node.prototype())
        color_ranges = []
        for field in rgb:
            if color_limits is not None:
                limits = [color_limits[field + end].value() for end in ("Minimum", "Maximum")]
            elif field in fields:
                limits = [proto[field].minimum(), proto[field].maximum()]
            else:
                limits = [0, 255]
            color_ranges.append(limits)
        intensity_max = (scan_node["intensityLimits"]["intensityMaximum"].value()
                         if scan_node.isDefined("intensityLimits") else 255)
        count = 500_000
        arrays = {f: np.empty(count, dtype=np.float64) for f in read_fields}
        buffers = libe57.VectorSourceDestBuffer()
        for field, array in arrays.items():
            buffers.append(libe57.SourceDestBuffer(e57.image_file, field, array, count, True, True))
        reader = node.reader(buffers)
        rotation = header.rotation_matrix
        translation = header.translation
        try:
            while not self.stop.is_set():
                n = reader.read()
                if not n:
                    break
                mask = (arrays[invalid][:n] == 0) if invalid in arrays else np.ones(n, dtype=bool)
                xyz = np.column_stack([arrays[f][:n] for f in coords])
                mask &= np.isfinite(xyz).all(axis=1)
                xyz = xyz[mask]
                if not cart:
                    r, a, e = xyz.T
                    xyz = np.column_stack((r*np.cos(e)*np.cos(a), r*np.cos(e)*np.sin(a), r*np.sin(e)))
                if len(xyz):
                    if not np.array_equal(rotation, np.eye(3)):
                        xyz = xyz @ rotation.T
                    xyz += translation
                data = np.empty(len(xyz), dtype=POINT)
                data["rgba"] = (200, 210, 225, 255)
                if all(f in arrays for f in rgb):
                    for channel, field in enumerate(rgb):
                        color = arrays[field][:n][mask]
                        lower, upper = color_ranges[channel]
                        data["rgba"][:, channel] = np.clip((color-lower) * (255/max(1, upper-lower)), 0, 255)
                if "intensity" in arrays:
                    value = arrays["intensity"][:n][mask]
                    data["rgba"][:, 3] = np.clip(value * (255/max(1, intensity_max)), 0, 255)
                yield n, xyz, data
        finally:
            reader.close()

    def las_chunks(self, source):
        has_rgb = "red" in source.header.point_format.dimension_names
        for points in source.chunk_iterator(500_000):
            if self.stop.is_set():
                return
            xyz = np.column_stack((points.x, points.y, points.z))
            data = np.empty(len(points), dtype=POINT)
            data["rgba"] = (200, 210, 225, 255)
            if has_rgb:
                for channel, values in enumerate((points.red, points.green, points.blue)):
                    data["rgba"][:, channel] = values >> 8
            data["rgba"][:, 3] = points.intensity >> 8
            yield len(points), xyz, data

    def build(self, manifest):
        tile_counts = {}
        open_tiles = OrderedDict()
        low = np.full(3, np.inf)
        high = np.full(3, -np.inf)

        def write_tile(key, points):
            handle = open_tiles.pop(key, None)
            if handle is None:
                if len(open_tiles) >= 96:
                    open_tiles.popitem(last=False)[1].close()
                handle = (self.cache / f"{key}.bin").open("ab", buffering=0)
            open_tiles[key] = handle
            points.tofile(handle)
            tile_counts[key] = tile_counts.get(key, 0) + len(points)

        def build_scan(i, chunks):
            nonlocal low, high
            seen = 0
            with (self.cache / f"p{i}.bin").open("wb", buffering=0) as preview:
                for n, xyz, data in chunks:
                    if len(data):
                        if self.origin is None:
                            self.origin = xyz[0].tolist()
                        xyz -= self.origin
                        low = np.minimum(low, xyz.min(axis=0))
                        high = np.maximum(high, xyz.max(axis=0))
                        self.bounds = [low.tolist(), high.tolist()]
                        data["xyz"] = xyz
                        sample = data[(-seen) % PILOT_STRIDE::PILOT_STRIDE]
                        sample.tofile(preview)
                        self.preview_counts[i] += len(sample)
                        seen += len(data)
                        cells = np.floor(xyz / CELL).astype(np.int64)
                        # Pack three signed tile coordinates for a fast integer sort.
                        if np.any(np.abs(cells) >= 2**20):
                            raise ValueError("Point outside supported tile coordinate range")
                        keys = ((cells[:, 0]+2**20) << 42) | ((cells[:, 1]+2**20) << 21) | (cells[:, 2]+2**20)
                        order = np.argsort(keys, kind="stable")
                        sorted_keys = keys[order]
                        starts = np.r_[0, np.flatnonzero(sorted_keys[1:] != sorted_keys[:-1])+1, len(order)]
                        for a, b in zip(starts[:-1], starts[1:]):
                            x, y, z = cells[order[a]]
                            write_tile(f"t{i}_{x}_{y}_{z}", data[order[a:b]])
                    self.processed += n

        try:
            if self.is_e57:
                with E57(str(self.path)) as source:
                    for scan in self.scans:
                        if self.stop.is_set():
                            return
                        i = scan["id"]
                        with closing(self.e57_chunks(source, i)) as chunks:
                            build_scan(i, chunks)
            else:
                import laspy

                with laspy.open(self.path) as source:
                    build_scan(0, self.las_chunks(source))
        finally:
            for handle in open_tiles.values():
                handle.close()
        if self.stop.is_set():
            return
        tiles = []
        for key, count in tile_counts.items():
            scan, x, y, z = map(int, key[1:].split("_"))
            tiles.append(dict(key=key, scan=scan, xyz=[x, y, z], count=count))
        data = dict(format=CACHE_FORMAT, origin=self.origin, bounds=self.bounds, preview=self.preview_counts, tiles=tiles)
        tmp = manifest.with_suffix(".tmp")
        tmp.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
        tmp.replace(manifest)
        self.tiles = tiles


def gpu_point_capacity():
    smi = Path(os.environ.get("SystemRoot", r"C:\Windows")) / "System32" / "nvidia-smi.exe"
    try:
        result = subprocess.check_output(
            [str(smi), "--query-gpu=memory.total", "--format=csv,noheader,nounits"],
            text=True, timeout=3, creationflags=subprocess.CREATE_NO_WINDOW,
            stderr=subprocess.DEVNULL,
        )
        memory_mib = min(int(line.strip()) for line in result.splitlines() if line.strip().isdigit())
        # Leave room for other apps, textures, and the browser's upload staging buffers.
        return memory_mib * 1024**2 * 2 // (5 * RECORD_SIZE)
    except (OSError, ValueError, subprocess.SubprocessError):
        return 96_000_000


TILE_KEY = re.compile(r"t(\d+)_(-?\d+)_(-?\d+)_(-?\d+)")


class Scene:
    """An immutable view of the open point clouds, merged into one coordinate frame.

    Each file keeps its own display cache relative to its own origin. The scene shares the
    origin of the first file and shifts the other files' points by the difference when serving
    them, so opening a file next to others never rebuilds its cache. Scan and panorama ids are
    numbered across all files.
    """

    def __init__(self, datasets, origin):
        self.datasets = datasets
        self.origin = origin
        self.key = (datasets[0].key if len(datasets) == 1 else
                    hashlib.sha256("|".join(d.key for d in datasets).encode()).hexdigest()[:20])
        self.scan_offsets, self.image_offsets = [], []
        scans = images = 0
        for d in datasets:
            self.scan_offsets.append(scans)
            self.image_offsets.append(images)
            scans += len(d.scans)
            images += len(d.images)

    def offset(self, dataset):
        if dataset.origin is None or self.origin is None:
            return np.zeros(3)
        return np.asarray(dataset.origin, dtype=np.float64) - np.asarray(self.origin, dtype=np.float64)

    def locate_scan(self, scan):
        for index in range(len(self.datasets) - 1, -1, -1):
            if scan >= self.scan_offsets[index]:
                dataset = self.datasets[index]
                local = scan - self.scan_offsets[index]
                if local >= len(dataset.scans):
                    break
                return dataset, local
        raise IndexError("Invalid scan")

    def locate_image(self, image):
        for index in range(len(self.datasets) - 1, -1, -1):
            if image >= self.image_offsets[index]:
                dataset = self.datasets[index]
                local = image - self.image_offsets[index]
                if local >= len(dataset.images):
                    break
                return dataset, local
        raise IndexError("Invalid image")

    def resolve(self, key):
        """Map a scene-wide preview or tile key to its file, file-local key and shift."""
        if key.startswith("p"):
            dataset, local = self.locate_scan(int(key[1:]))
            return dataset, f"p{local}", self.offset(dataset)
        match = TILE_KEY.fullmatch(key)
        if not match:
            raise ValueError("Invalid key")
        dataset, local = self.locate_scan(int(match[1]))
        return dataset, f"t{local}_{match[2]}_{match[3]}_{match[4]}", self.offset(dataset)

    def info(self):
        scans, images, preview, files, errors = [], [], [], [], []
        low, high = np.full(3, np.inf), np.full(3, -np.inf)
        for index, d in enumerate(self.datasets):
            scan_offset, image_offset, shift = self.scan_offsets[index], self.image_offsets[index], self.offset(d)
            ids = []
            for s in d.scans:
                ids.append(scan_offset + s["id"])
                scans.append(s | {"id": ids[-1], "file": index})
            for p in d.images:
                xyz = None
                if p["xyz"] is not None and self.origin is not None:
                    xyz = [a - b for a, b in zip(p["xyz"], self.origin)]
                images.append({k: p[k] for k in ("name", "quat", "angular")} |
                              {"id": image_offset + p["id"], "xyz": xyz, "file": index,
                               "scan": None if p["scan"] is None else scan_offset + p["scan"]})
            preview.extend(d.preview_counts)
            if d.bounds:
                low = np.minimum(low, np.asarray(d.bounds[0]) + shift)
                high = np.maximum(high, np.asarray(d.bounds[1]) + shift)
            if d.error:
                errors.append(d.error if len(self.datasets) == 1 else f"{d.path.name}: {d.error}")
            files.append(dict(name=d.path.name, scans=ids, total=d.total, processed=d.processed,
                              ready=d.tiles is not None, error=d.error,
                              splats=d.scans[0]["splats"] if d.is_splat else 0,
                              bounds=[(np.asarray(b) + shift).tolist() for b in d.bounds] if d.bounds else None))
        single = self.datasets[0] if len(self.datasets) == 1 else None
        return dict(key=self.key, name=", ".join(f["name"] for f in files), files=files,
                    canExportE57=bool(single and (single.is_e57 or single.path.suffix.lower() in (".las", ".laz")) and not single.is_splat),
                    exportFormats=( ["e57", "ply", "las", "laz"] if single and single.is_e57 else (["ply", "las", "laz"] if single and single.path.suffix.lower() in (".las", ".laz") else [])),
                    scans=scans, images=images, cell=CELL,
                    total=sum(d.total for d in self.datasets), processed=sum(d.processed for d in self.datasets if not d.is_splat),
                    error=" / ".join(errors) or None, preview=preview,
                    bounds=[low.tolist(), high.tolist()] if np.isfinite(low).all() else None,
                    origin=self.origin, ready=all(d.tiles is not None for d in self.datasets))

    def tiles(self):
        if any(d.tiles is None for d in self.datasets):
            return []
        tiles = []
        for index, d in enumerate(self.datasets):
            shift = (self.offset(d) / CELL).tolist()
            moved = any(shift)
            for t in d.tiles:
                scan = self.scan_offsets[index] + t["scan"]
                x, y, z = t["xyz"]
                tiles.append(dict(key=f"t{scan}_{x}_{y}_{z}", scan=scan, count=t["count"],
                                  xyz=[a + b for a, b in zip(t["xyz"], shift)] if moved else t["xyz"]))
        return tiles


def shift_points(data, shift):
    if not any(shift):
        return data
    points = np.frombuffer(data, dtype=POINT).copy()
    points["xyz"] += shift.astype(np.float32)
    return points.tobytes()


class Viewer:
    def __init__(self, paths=()):
        self.datasets = []
        self.origin = None
        self.error = None
        self.gpu_points = gpu_point_capacity()
        self.lock = threading.Lock()
        self.closing = False
        self.token = secrets.token_urlsafe(24)
        if paths:
            self.open(paths)

    @property
    def dataset(self):
        """The open file when exactly one is open."""
        datasets = self.datasets
        return datasets[0] if len(datasets) == 1 else None

    def open(self, paths, append=False):
        """Open point clouds, replacing the open ones unless append is set."""
        if isinstance(paths, (str, Path)):
            paths = [paths]
        opened, errors = [], []
        for path in paths:
            try:
                opened.append(Dataset(Path(path)))
            except Exception as exc:
                errors.append(f"{Path(path).name}: {exc}" if len(paths) > 1 else str(exc))
        with self.lock:
            if self.closing:
                return
            keep = list(self.datasets) if append else []
            for dataset in opened:
                if any(d.key == dataset.key for d in keep):
                    continue
                # Reuse a file that is already open so its cache build is not restarted.
                existing = next((d for d in self.datasets if d.key == dataset.key), None)
                if existing and existing.error:
                    existing.error = None
                keep.append(existing or dataset)
            self.error = " / ".join(errors) or None
            if not keep:
                return
            self.set_datasets(keep)

    def remove(self, index):
        with self.lock:
            if self.closing or not 0 <= index < len(self.datasets):
                return
            self.set_datasets([d for i, d in enumerate(self.datasets) if i != index])
            self.error = None

    def set_datasets(self, datasets):
        if [d.key for d in datasets] == [d.key for d in self.datasets]:
            self.start_next()
            return
        for dataset in self.datasets:
            if dataset not in datasets:
                dataset.stop.set()
                if dataset.worker:
                    dataset.worker.join()
        self.datasets = datasets
        self.origin = None
        self.start_next()

    def start_next(self):
        # Build caches one file at a time so several large files do not compete for the disk.
        if any(d.worker and d.worker.is_alive() for d in self.datasets):
            return
        for dataset in self.datasets:
            if dataset.tiles is None and dataset.error is None:
                dataset.start()
                return

    def stop_all(self):
        with self.lock:
            self.closing = True
            for dataset in self.datasets:
                dataset.stop.set()
                if dataset.worker:
                    dataset.worker.join()

    def scene(self):
        with self.lock:
            if not self.datasets:
                return None
            if not self.closing:
                self.start_next()
            if self.origin is None:
                # Pin the shared origin so served points never move while this set of files is open.
                self.origin = next((d.origin for d in self.datasets if d.origin is not None), None)
            return Scene(list(self.datasets), self.origin)

    def serve(self, channel_script=b""):
        viewer = self

        class Handler(BaseHTTPRequestHandler):
            def log_message(self, *_):
                pass

            def send(self, content, mime):
                self.send_response(200)
                self.send_header("Content-Type", mime)
                self.send_header("Content-Length", str(len(content)))
                self.send_header("Cache-Control", "no-store")
                self.end_headers()
                self.wfile.write(content)

            def json(self, data):
                self.send(json.dumps(data, ensure_ascii=False).encode(), "application/json; charset=utf-8")

            def do_GET(self):
                url = urlsplit(self.path)
                prefix = "/" + viewer.token + "/"
                if not url.path.startswith(prefix):
                    self.send_error(404)
                    return
                route = url.path[len(prefix):].split("/")
                scene = viewer.scene()
                try:
                    if route[0] == "info":
                        self.json(dict(dataset=scene.info() if scene else None, error=viewer.error,
                                       gpuPoints=viewer.gpu_points))
                    elif route == ["qwebchannel.js"]:
                        self.send(channel_script, "application/javascript; charset=utf-8")
                    elif scene and len(route) > 1 and route[1] == scene.key:
                        if route[0] == "tiles":
                            self.json(scene.tiles())
                        elif route[0] == "splats":
                            ds, local = scene.locate_scan(int(route[2]))
                            if not ds.is_splat or ds.tiles is None:
                                raise FileNotFoundError
                            data = (ds.cache / "s0.bin").read_bytes()
                            shift = scene.offset(ds)
                            if any(shift):
                                records = np.frombuffer(data, np.float32).reshape(-1, 8).copy()
                                records[:, :3] += shift.astype(np.float32)
                                data = records.tobytes()
                            self.send(data, "application/octet-stream")
                        elif route[0] == "image":
                            ds, index = scene.locate_image(int(route[2]))
                            mime, data = ds.panorama(index)
                            self.send(data, mime)
                        elif route[0] == "points":
                            key, start, count = route[2], int(route[3]), int(route[4])
                            if not re.fullmatch(r"p\d+|t\d+_-?\d+_-?\d+_-?\d+", key) or start < 0 or not 0 <= count <= 1_000_000:
                                raise ValueError("Invalid points range")
                            ds, key, shift = scene.resolve(key)
                            if key.startswith("t") and ds.tiles is None:
                                raise FileNotFoundError
                            with (ds.cache / f"{key}.bin").open("rb") as handle:
                                handle.seek(start * RECORD_SIZE)
                                data = handle.read(count * RECORD_SIZE)
                            data = data[:len(data)//RECORD_SIZE*RECORD_SIZE]
                            self.send(shift_points(data, shift), "application/octet-stream")
                        elif route[0] == "sample":
                            key, count = route[2], int(route[3])
                            if not re.fullmatch(r"t\d+_-?\d+_-?\d+_-?\d+", key) or not 1 <= count <= 1_000_000:
                                raise ValueError("Invalid tile sample")
                            ds, key, shift = scene.resolve(key)
                            if ds.tiles is None:
                                raise ValueError("Invalid tile sample")
                            points = np.memmap(ds.cache / f"{key}.bin", mode="r", dtype=POINT)
                            if count >= len(points):
                                data = points.tobytes()
                            else:
                                indices = np.arange(count, dtype=np.int64) * len(points) // count
                                data = points[indices].tobytes()
                            del points
                            self.send(shift_points(data, shift), "application/octet-stream")
                        else:
                            self.send_error(404)
                    elif len(route) == 1 and route[0] in ("", "viewer.js", "viewer.css", "splat.js"):
                        file = HERE / (route[0] or "index.html")
                        self.send(file.read_bytes(), mimetypes.guess_type(file.name)[0] + "; charset=utf-8")
                    else:
                        self.send_error(404)
                except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
                    pass
                except (OSError, IndexError, ValueError):
                    self.send_error(404)

        server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        return server, f"http://127.0.0.1:{server.server_port}/{self.token}/"


def gui(paths):
    from PyQt5 import QtCore, QtGui, QtWidgets
    from PyQt5.QtWebEngineWidgets import QWebEnginePage, QWebEngineProfile, QWebEngineView
    from PyQt5.QtWebChannel import QWebChannel

    app = QtWidgets.QApplication(sys.argv[:1])
    app.setApplicationName("TwinStudio")
    # Keep the original settings key so saved clipping planes and preferences carry over.
    settings = QtCore.QSettings("E57 Viewer", "Viewer")
    viewer = Viewer(paths)
    channel_script = QtCore.QFile(":/qtwebchannel/qwebchannel.js")
    if not channel_script.open(QtCore.QIODevice.ReadOnly):
        raise RuntimeError("Qt WebChannel initialization failed")
    server, url = viewer.serve(bytes(channel_script.readAll()))

    class Bridge(QtCore.QObject):
        levelChanged = QtCore.pyqtSignal(bool)
        exportStatus = QtCore.pyqtSignal(str, bool)

        def __init__(self):
            super().__init__()
            self.current_language = settings.value("language", "ja", type=str)
            self.export_stop = threading.Event()
            self.export_worker = None
            self.clear_cache_requested = False

        @QtCore.pyqtProperty(str)
        def language(self):
            return self.current_language

        @QtCore.pyqtSlot(str)
        def setLanguage(self, language):
            self.current_language = "en" if language == "en" else "ja"
            settings.setValue("language", self.current_language)
            file_menu.setTitle("File" if self.current_language == "en" else "ファイル")
            open_action.setText("Open point clouds…" if self.current_language == "en" else "点群を開く…")
            add_action.setText("Add point clouds…" if self.current_language == "en" else "点群を追加…")
            clear_cache_action.setText("Clear cache…" if self.current_language == "en" else "キャッシュをクリア…")
            settings_menu.setTitle("Settings" if self.current_language == "en" else "設定")
            level_action.setText("Panorama level correction" if self.current_language == "en" else "パノラマの水平補正")

        @QtCore.pyqtSlot()
        def clearCache(self):
            if self.export_worker and self.export_worker.is_alive():
                QtWidgets.QMessageBox.information(window, "Clear cache" if self.current_language == "en" else "キャッシュをクリア", "Wait until the export is complete." if self.current_language == "en" else "書き出しが終わってから実行してください。")
                return
            answer = QtWidgets.QMessageBox.question(
                window, "Clear cache" if self.current_language == "en" else "キャッシュをクリア",
                ("This will close the viewer and delete all display caches.\n"
                 "Your original point-cloud files will be kept. Close other viewer windows before continuing.")
                if self.current_language == "en" else
                ("このビューアーを閉じて、すべての表示用キャッシュを削除します。\n"
                 "元の点群ファイルは保持されます。他のビューアーを閉じてから実行してください。"),
                QtWidgets.QMessageBox.Yes | QtWidgets.QMessageBox.Cancel,
                QtWidgets.QMessageBox.Cancel,
            )
            if answer == QtWidgets.QMessageBox.Yes:
                self.clear_cache_requested = True
                window.close()

        @QtCore.pyqtSlot(str, str, str)
        def exportSelection(self, key, value, file_format):
            dataset = viewer.dataset
            if not dataset or dataset.key != key or dataset.origin is None or viewer.origin != dataset.origin:
                self.exportStatus.emit("Open a point cloud to export." if self.current_language == "en" else "書き出す点群を開いてください", False)
                return
            file_format = file_format.lower().lstrip(".")
            if file_format not in {"e57", "ply", "las", "laz"}:
                self.exportStatus.emit("Unsupported export format." if self.current_language == "en" else "対応していない書き出し形式です", False)
                return
            if file_format == "e57" and not dataset.is_e57:
                self.exportStatus.emit("E57 export requires an E57 source file." if self.current_language == "en" else "E57書き出しにはE57形式の元ファイルが必要です", False)
                return
            if dataset.is_splat:
                self.exportStatus.emit("3DGS export is not supported." if self.current_language == "en" else "3DGSの書き出しには対応していません", False)
                return
            if self.export_worker and self.export_worker.is_alive():
                return
            try:
                payload = json.loads(value)
                payload["origin"] = dataset.origin
                suffix = "_clip" if payload["keep"] else "_trim"
            except (TypeError, ValueError, KeyError):
                self.exportStatus.emit("Could not read clipping settings." if self.current_language == "en" else "断面の設定を読み取れませんでした", False)
                return
            suggested = dataset.path.with_name(dataset.path.stem + suffix + "." + file_format)
            filters = {"e57": "E57 files (*.e57)", "ply": "PLY files (*.ply)", "las": "LAS files (*.las)", "laz": "LAZ files (*.laz)"}
            labels = {"e57": "E57", "ply": "PLY", "las": "LAS", "laz": "LAZ"}
            filename, _ = QtWidgets.QFileDialog.getSaveFileName(
                window, ("Export to " if self.current_language == "en" else "書き出し: ") + labels[file_format],
                str(suggested), filters[file_format], options=QtWidgets.QFileDialog.DontConfirmOverwrite)
            if not filename:
                return
            destination = Path(filename)
            if destination.suffix.lower() != "." + file_format:
                destination = destination.with_suffix("." + file_format)
            self.export_stop.clear()
            self.exportStatus.emit(("Starting " + labels[file_format] + " export") if self.current_language == "en" else labels[file_format] + "書き出しを開始しています", True)

            def run():
                try:
                    if file_format == "e57":
                        count, photos = export_e57(dataset.path, destination, payload, self.export_stop,
                                                   lambda text: self.exportStatus.emit(text, True))
                        detail = f"{count:,} points · {photos:,} images"
                    else:
                        count = export_points(dataset.path, destination, payload, self.export_stop,
                                              lambda text: self.exportStatus.emit(text, True))
                        detail = f"{count:,} points"
                    status = (f"Saved {destination.name} · {detail}" if self.current_language == "en" else f"保存済み {destination.name} · {detail}")
                except InterruptedError as error:
                    status = str(error)
                except Exception as error:
                    status = (f"{labels[file_format]} export failed · {error}" if self.current_language == "en" else f"{labels[file_format]}書き出し失敗 · {error}")
                self.exportStatus.emit(status, False)

            self.export_worker = threading.Thread(target=run, daemon=True)
            self.export_worker.start()

        @QtCore.pyqtSlot()
        def cancelExport(self):
            self.export_stop.set()

        @QtCore.pyqtProperty(bool, notify=levelChanged)
        def level(self):
            return settings.value("panorama/level", True, type=bool)

        @QtCore.pyqtSlot(bool)
        def setLevel(self, enabled):
            settings.setValue("panorama/level", enabled)
            self.levelChanged.emit(enabled)

        @QtCore.pyqtSlot(str, result=str)
        def loadClip(self, key):
            if not re.fullmatch(r"[0-9a-f]{20}", key):
                return ""
            return settings.value(f"clipping/{key}", "", type=str)

        @QtCore.pyqtSlot(str, str)
        def saveClip(self, key, value):
            if re.fullmatch(r"[0-9a-f]{20}", key) and len(value) <= 12000:
                settings.setValue(f"clipping/{key}", value)

        @QtCore.pyqtSlot(str, result=str)
        def splatOrientation(self, name):
            return settings.value(f"splatUp/{name}", "", type=str)

        @QtCore.pyqtSlot(str, str)
        def setSplatOrientation(self, name, value):
            if value in ("z", "y", "-y") and 0 < len(name) <= 260:
                settings.setValue(f"splatUp/{name}", value)

        def pick(self, append):
            datasets = viewer.datasets
            folder = datasets[-1].path.parent if datasets else Path.home() / "Downloads"
            en = self.current_language == "en"
            title = ("Add point clouds" if en else "点群を追加") if append else ("Open point clouds" if en else "点群を開く")
            filenames, _ = QtWidgets.QFileDialog.getOpenFileNames(
                window, title, str(folder), "Point clouds / 3DGS (*.e57 *.las *.laz *.ply *.splat)" if en else "点群・3DGS (*.e57 *.las *.laz *.ply *.splat)")
            if filenames:
                threading.Thread(target=viewer.open, args=(filenames, append), daemon=True).start()

        @QtCore.pyqtSlot()
        def choose(self):
            self.pick(False)

        @QtCore.pyqtSlot()
        def chooseAdd(self):
            self.pick(True)

        @QtCore.pyqtSlot(int)
        def removeFile(self, index):
            threading.Thread(target=viewer.remove, args=(index,), daemon=True).start()

    class Window(QtWidgets.QMainWindow):
        def eventFilter(self, source, event):
            event_type = event.type()
            if event_type not in (QtCore.QEvent.DragEnter, QtCore.QEvent.DragMove, QtCore.QEvent.Drop):
                return False
            if not isinstance(source, QtWidgets.QWidget) or source.window() is not self:
                return False
            filenames = [u.toLocalFile() for u in event.mimeData().urls()
                         if u.isLocalFile() and u.toLocalFile().lower().endswith((".e57", ".las", ".laz", ".ply", ".splat"))]
            if not filenames:
                return False
            if event_type == QtCore.QEvent.Drop:
                # Hold Ctrl or Shift while dropping to add the files to the open point clouds.
                modifiers = event.keyboardModifiers()
                append = bool(modifiers & (QtCore.Qt.ControlModifier | QtCore.Qt.ShiftModifier))
                threading.Thread(target=viewer.open, args=(filenames, append), daemon=True).start()
            event.acceptProposedAction()
            return True

    window = Window()
    window.setWindowTitle(f"TwinStudio {VERSION}")
    window.resize(1450, 900)
    window.setAcceptDrops(True)
    app.installEventFilter(window)
    web = QWebEngineView()
    web.setAcceptDrops(False)
    profile = QWebEngineProfile(app)
    web.setPage(QWebEnginePage(profile, web))
    channel = QWebChannel(web.page())
    bridge = Bridge()
    file_menu = window.menuBar().addMenu("ファイル")
    open_action = file_menu.addAction("点群を開く…")
    open_action.setShortcut(QtGui.QKeySequence.Open)
    open_action.triggered.connect(bridge.choose)
    add_action = file_menu.addAction("点群を追加…")
    add_action.setShortcut(QtGui.QKeySequence("Ctrl+Shift+O"))
    add_action.triggered.connect(bridge.chooseAdd)
    clear_cache_action = file_menu.addAction("キャッシュをクリア…")
    clear_cache_action.triggered.connect(bridge.clearCache)
    settings_menu = window.menuBar().addMenu("設定")
    level_action = settings_menu.addAction("パノラマの水平補正")
    level_action.setCheckable(True)
    level_action.setChecked(bridge.level)
    level_action.toggled.connect(bridge.setLevel)
    channel.registerObject("desktop", bridge)
    web.page().setWebChannel(channel)
    window.setCentralWidget(web)
    bridge.setLanguage(bridge.current_language)
    web.load(QtCore.QUrl(url))
    window.show()
    result = app.exec_()
    settings.sync()
    if bridge.export_worker:
        bridge.export_stop.set()
        bridge.export_worker.join()
    viewer.stop_all()
    server.shutdown()
    if bridge.clear_cache_requested:
        try:
            removed = clear_cache()
        except OSError as exc:
            QtWidgets.QMessageBox.warning(None, "Clear cache" if bridge.current_language == "en" else "キャッシュをクリア", (f"Could not clear cache: {exc}" if bridge.current_language == "en" else f"キャッシュのクリアに失敗しました: {exc}"))
            return 1
        QtWidgets.QMessageBox.information(None, "Clear cache" if bridge.current_language == "en" else "キャッシュをクリア", (f"Cache cleared ({removed:,} point-cloud records)." if bridge.current_language == "en" else f"キャッシュをクリアしました（点群データ {removed:,} 件）。"))
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("paths", type=Path, nargs="*", metavar="path")
    parser.add_argument("--version", action="version", version=f"TwinStudio {VERSION}")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--build-cache", action="store_true")
    mode.add_argument("--clear-cache", action="store_true", help="Clear generated point cloud caches")
    mode.add_argument("--empty", action="store_true", help="Open the viewer without a file")
    args = parser.parse_args()
    if args.clear_cache:
        if args.paths:
            parser.error("--clear-cache does not take a point cloud path")
        try:
            print(f"キャッシュをクリアしました（点群データ {clear_cache():,} 件）")
        except OSError as exc:
            raise SystemExit(f"キャッシュのクリアに失敗しました: {exc}") from None
        raise SystemExit(0)
    if args.build_cache:
        if not args.paths:
            parser.error("--build-cache requires an E57, LAS or LAZ path")
        for path in args.paths:
            dataset = Dataset(path)
            dataset.start()
            while dataset.worker.is_alive():
                dataset.worker.join(5)
                print(f"{dataset.processed:,} / {dataset.total:,}", flush=True)
            if dataset.error:
                raise SystemExit(dataset.error)
            print(dataset.cache)
    else:
        sys.exit(gui(args.paths))

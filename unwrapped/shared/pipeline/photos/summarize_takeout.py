"""Scan an extracted Google Photos Takeout locally and write only aggregate statistics."""

import argparse
from collections import Counter
from datetime import date, datetime
import hashlib
import json
import math
import os
from pathlib import Path
import shutil
import subprocess
import sys
from zoneinfo import ZoneInfo

try:
    from PIL import Image
except ImportError:
    Image = None

PHOTO_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".heic", ".heif", ".gif", ".avif", ".dng", ".tif", ".tiff"}
VIDEO_EXTENSIONS = {".mp4", ".mov", ".m4v", ".avi", ".mkv", ".webm", ".3gp", ".mts", ".m2ts"}


def by_content(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").digest()


def capture_date(path, zone):
    for suffix in (".supplemental-metadata.json", ".json"):
        try:
            sidecar = path.with_name(path.name + suffix)
            data = json.loads(sidecar.read_text(encoding="utf-8"))
            return datetime.fromtimestamp(int(data["photoTakenTime"]["timestamp"]), zone).date()
        except (OSError, ValueError, KeyError, TypeError, OverflowError):
            continue
    if Image and path.suffix.lower() in PHOTO_EXTENSIONS:
        try:
            with Image.open(path) as img:
                exif = img.getexif()
                original = exif.get_ifd(34665)
                captured = original.get(36867) or exif.get(36867)
                if captured:
                    return datetime.strptime(captured, "%Y:%m:%d %H:%M:%S").date()
        except (OSError, ValueError, TypeError, SyntaxError):
            pass
    return None


def video_seconds(path, ffprobe):
    if not ffprobe:
        return None
    try:
        result = subprocess.run(
            [ffprobe, "-v", "error", "-show_entries", "format=duration",
             "-of", "default=noprint_wrappers=1:nokey=1", "-i", str(path)],
            capture_output=True, text=True, check=True, timeout=20,
        )
        length = float(result.stdout.strip())
        return length if math.isfinite(length) and length >= 0 else None
    except (OSError, ValueError, subprocess.SubprocessError):
        return None


def summarize(root, year, through, zone, ffprobe, daycare_marker):
    start = date(year, 1, 1)
    groups = {}
    scanned = 0
    for dirpath, _, filenames in os.walk(root, followlinks=False):
        for filename in filenames:
            path = Path(dirpath, filename)
            extension = path.suffix.lower()
            if path.is_symlink() or extension not in PHOTO_EXTENSIONS | VIDEO_EXTENSIONS:
                continue
            scanned += 1
            fingerprint = by_content(path)
            kind = "photo" if extension in PHOTO_EXTENSIONS else "video"
            group = groups.get(fingerprint)
            day = capture_date(path, zone)
            daycare = kind == "photo" and daycare_marker in path.name.lower()
            if group is None:
                groups[fingerprint] = {"path": path, "kind": kind, "days": {day} if day else set(), "daycare": daycare}
            else:
                if day:
                    group["days"].add(day)
                group["daycare"] |= daycare
            if scanned % 1000 == 0:
                print(f"Scanned {scanned:,} media files", file=sys.stderr)

    daily_photos = Counter()
    totals = Counter()
    runtime = 0.0
    for item in groups.values():
        days = item["days"]
        if len(days) != 1:
            totals["dateConflicts" if days else "undatedMedia"] += 1
            continue
        day = next(iter(days))
        if not start <= day <= through:
            continue
        if item["kind"] == "photo":
            daily_photos[day] += 1
            totals["photos"] += 1
            totals["daycarePhotos"] += int(item["daycare"])
        else:
            totals["videos"] += 1
            length = video_seconds(item["path"], ffprobe)
            if length is not None:
                runtime += length
                totals["videosWithDuration"] += 1

    days_in_window = (through - start).days + 1
    peak = max(daily_photos.values(), default=0)
    peak_days = sorted(day.isoformat() for day, count in daily_photos.items() if count == peak)
    return {
        "source": "Google Photos Takeout",
        "year": year,
        "through": through.isoformat(),
        "timezone": zone.key,
        "scannedMedia": scanned,
        "exactDuplicatesRemoved": scanned - len(groups),
        **{key: totals[key] for key in ("photos", "videos", "daycarePhotos", "undatedMedia", "dateConflicts", "videosWithDuration")},
        "photographedDays": len(daily_photos),
        "photographedDayPercent": round(100 * len(daily_photos) / days_in_window, 1),
        "mostPhotographedDay": {"count": peak, "dates": peak_days} if peak else None,
        "videoRuntimeSeconds": round(runtime, 1) if totals["videosWithDuration"] else None,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("export", type=Path, help="Directory containing extracted Takeout media and sidecars")
    parser.add_argument("output", type=Path, help="Destination JSON file")
    parser.add_argument("--year", type=int, required=True)
    parser.add_argument("--timezone", default="America/Los_Angeles")
    parser.add_argument("--through", type=date.fromisoformat)
    parser.add_argument("--daycare-marker", default="onecore")
    args = parser.parse_args()
    if not args.export.is_dir():
        parser.error("export must be an extracted directory")
    zone = ZoneInfo(args.timezone)
    today = datetime.now(zone).date()
    through = args.through or min(today, date(args.year, 12, 31))
    if not date(args.year, 1, 1) <= through <= date(args.year, 12, 31):
        parser.error("through must fall in the selected year")
    output = summarize(args.export, args.year, through, zone, shutil.which("ffprobe"), args.daycare_marker.lower())
    temporary = args.output.with_suffix(args.output.suffix + ".tmp")
    with open(temporary, "w", opener=lambda filename, flags: os.open(filename, flags, 0o600)) as stream:
        json.dump(output, stream, indent=2)
        stream.write("\n")
    os.replace(temporary, args.output)


if __name__ == "__main__":
    main()

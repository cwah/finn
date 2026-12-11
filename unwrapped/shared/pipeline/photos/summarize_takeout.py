"""Scan a local photo export and optionally report files without capture dates."""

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
import tempfile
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


def sidecar_capture_date(path, zone):
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        return None, "missing_sidecar"
    except OSError:
        return None, "unreadable_sidecar"
    except ValueError:
        return None, "invalid_json"
    try:
        timestamp = data["photoTakenTime"]["timestamp"]
    except KeyError:
        return None, "missing_photo_taken_timestamp"
    except TypeError:
        return None, "invalid_photo_taken_timestamp"
    try:
        return datetime.fromtimestamp(int(timestamp), zone).date(), None
    except (OSError, ValueError, TypeError, OverflowError):
        return None, "invalid_photo_taken_timestamp"


def exif_capture_date(path):
    if path.suffix.lower() not in PHOTO_EXTENSIONS:
        return None, "embedded_video_date_not_checked"
    if Image is None:
        return None, "pillow_unavailable"
    try:
        with Image.open(path) as img:
            exif = img.getexif()
            original = exif.get_ifd(34665)
            captured = original.get(36867) or exif.get(36867)
    except (OSError, ValueError, TypeError, SyntaxError):
        return None, "image_or_exif_unreadable"
    if not captured:
        return None, "missing_datetime_original" if exif else "missing_exif"
    try:
        return datetime.strptime(captured, "%Y:%m:%d %H:%M:%S").date(), None
    except (ValueError, TypeError):
        return None, "invalid_datetime_original"


def capture_date(path, zone, diagnostics=None):
    for suffix in (".supplemental-metadata.json", ".json"):
        sidecar = path.with_name(path.name + suffix)
        day, reason = sidecar_capture_date(sidecar, zone)
        if day is not None:
            return day
        if diagnostics is not None:
            diagnostics[suffix] = reason
    day, reason = exif_capture_date(path)
    if diagnostics is not None and reason is not None:
        diagnostics["exif"] = reason
    return day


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


def summarize(root, year, through, zone, ffprobe, daycare_marker, undated_files=None):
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
            diagnostics = {} if undated_files is not None else None
            day = capture_date(path, zone, diagnostics)
            daycare = kind == "photo" and daycare_marker in path.name.lower()
            if group is None:
                group = {"path": path, "kind": kind, "days": {day} if day else set(), "daycare": daycare}
                groups[fingerprint] = group
            else:
                if day:
                    group["days"].add(day)
                group["daycare"] |= daycare
            if day is None and diagnostics is not None:
                group.setdefault("undated_files", []).append({
                    "path": path.relative_to(root).as_posix(),
                    "kind": kind,
                    "dateChecks": diagnostics,
                })
            if scanned % 1000 == 0:
                print(f"Scanned {scanned:,} media files", file=sys.stderr)

    daily_photos = Counter()
    daily_non_daycare_photos = Counter()
    totals = Counter()
    runtime = 0.0
    for item in groups.values():
        days = item["days"]
        if len(days) != 1:
            totals["dateConflicts" if days else "undatedMedia"] += 1
            if not days and undated_files is not None:
                copies = sorted(item["undated_files"], key=lambda record: record["path"])
                for duplicate in copies[1:]:
                    duplicate["duplicateOf"] = copies[0]["path"]
                undated_files.extend(copies)
            continue
        day = next(iter(days))
        if not start <= day <= through:
            continue
        if item["kind"] == "photo":
            daily_photos[day] += 1
            if not item["daycare"]:
                daily_non_daycare_photos[day] += 1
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
        "nonDaycarePhotographedDays": len(daily_non_daycare_photos),
        "photographedDayPercent": round(100 * len(daily_photos) / days_in_window, 1),
        "mostPhotographedDay": {"count": peak, "dates": peak_days} if peak else None,
        "videoRuntimeSeconds": round(runtime, 1) if totals["videosWithDuration"] else None,
    }


def write_json(path, data):
    stream = tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=path.parent, delete=False)
    temporary = Path(stream.name)
    try:
        with stream:
            json.dump(data, stream, indent=2)
            stream.write("\n")
        os.replace(temporary, path)
    finally:
        temporary.unlink(missing_ok=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("export", type=Path, help="Directory containing extracted Takeout media and sidecars")
    parser.add_argument("output", type=Path, help="Destination JSON file")
    parser.add_argument("--year", type=int, required=True)
    parser.add_argument("--timezone", default="America/Los_Angeles")
    parser.add_argument("--through", type=date.fromisoformat)
    parser.add_argument("--daycare-marker", default="onecore")
    parser.add_argument("--undated-report", type=Path, help="Optional private JSON report of undated files and date checks")
    args = parser.parse_args()
    if not args.export.is_dir():
        parser.error("export must be an extracted directory")
    if args.undated_report is not None and args.undated_report.resolve() == args.output.resolve():
        parser.error("--undated-report must use a different path from the aggregate output")
    zone = ZoneInfo(args.timezone)
    today = datetime.now(zone).date()
    through = args.through or min(today, date(args.year, 12, 31))
    if not date(args.year, 1, 1) <= through <= date(args.year, 12, 31):
        parser.error("through must fall in the selected year")
    undated_files = [] if args.undated_report is not None else None
    output = summarize(args.export, args.year, through, zone, shutil.which("ffprobe"),
                       args.daycare_marker.lower(), undated_files)
    if args.undated_report is not None:
        write_json(args.undated_report, {
            "undatedMedia": output["undatedMedia"],
            "files": sorted(undated_files, key=lambda record: record["path"]),
        })
    write_json(args.output, output)


if __name__ == "__main__":
    main()

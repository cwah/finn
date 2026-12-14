"""Scan a reviewed Finn album locally and produce aggregate photo and video statistics."""

import argparse
from collections import Counter, defaultdict
from datetime import date, datetime
import hashlib
import json
import math
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
from tempfile import NamedTemporaryFile
from zoneinfo import ZoneInfo

from appearances import Appearances
from babka import BabkaDetector
from video_frames import sample_frames

try:
    from PIL import Image
except ImportError:
    Image = None

try:
    from pillow_heif import register_heif_opener
except ImportError:
    pass
else:
    register_heif_opener()

PHOTO_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".heic", ".heif", ".gif", ".avif", ".dng", ".tif", ".tiff"}
VIDEO_EXTENSIONS = {".mp4", ".mov", ".m4v", ".avi", ".mkv", ".webm", ".3gp", ".mts", ".m2ts"}
CAMERA_OWNERS = {"pixel 8": "me", "pixel 10 pro": "me", "pixel 10": "adam"}
KINDS = {"photo": "photos", "video": "videos"}


def by_content(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").digest()


def load_babka_labels(path):
    labels = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(labels, dict) or any(
        not re.fullmatch(r"[0-9a-f]{64}", digest) or not isinstance(label, bool)
        for digest, label in labels.items()
    ):
        raise ValueError("expected an object mapping lowercase SHA-256 digests to true or false")
    return {bytes.fromhex(digest): label for digest, label in labels.items()}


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


class Sidecars:
    def __init__(self, directory, filenames):
        self.directory = directory
        self.filenames = filenames
        self.by_title = None

    def dates(self, path, zone, issues, checks):
        found = set()
        attempted = set()
        for suffix in (".supplemental-metadata.json", ".json"):
            candidate = path.with_name(path.name + suffix)
            if candidate.is_file():
                attempted.add(candidate)
            elif checks is not None:
                checks[suffix] = "missing_sidecar"
        if not attempted:
            # Takeout may truncate the filename of a sidecar. Its title retains
            # the media filename, which we can match within the same directory.
            if self.by_title is None:
                self.by_title = defaultdict(list)
                for filename in self.filenames:
                    if not filename.endswith(".json"):
                        continue
                    candidate = self.directory / filename
                    try:
                        data = json.loads(candidate.read_text(encoding="utf-8"))
                        title = data.get("title") if isinstance(data, dict) else None
                        if isinstance(title, str):
                            self.by_title[title].append(candidate)
                    except (OSError, ValueError):
                        continue
            attempted.update(self.by_title.get(path.name, ()))
        for candidate in sorted(attempted):
            day, reason = sidecar_capture_date(candidate, zone)
            if day is not None:
                found.add(day)
            else:
                issues.append(f"Invalid capture time in {candidate.name}: {reason}")
                if checks is not None:
                    suffix = candidate.name.removeprefix(path.name)
                    checks[suffix] = reason
        if not attempted:
            issues.append("No matching Takeout sidecar")
        return found


def photo_metadata(path, issues, checks):
    if Image is None:
        issues.append("Pillow unavailable for EXIF")
        if checks is not None:
            checks["exif"] = "pillow_unavailable"
        return None, None
    try:
        with Image.open(path) as image:
            exif = image.getexif()
            captured = exif.get_ifd(34665).get(36867) or exif.get(36867)
            model = exif.get(272)
            if isinstance(model, bytes):
                model = model.decode("ascii", errors="replace")
            if model is not None and not isinstance(model, str):
                issues.append(f"Invalid EXIF camera model: {model!r}")
                model = None
        if not captured:
            issues.append("EXIF DateTimeOriginal missing")
            if checks is not None:
                checks["exif"] = "missing_datetime_original" if exif else "missing_exif"
            return None, model
        try:
            return datetime.strptime(captured, "%Y:%m:%d %H:%M:%S").date(), model
        except (ValueError, TypeError) as error:
            issues.append(f"Invalid EXIF DateTimeOriginal: {error}")
            if checks is not None:
                checks["exif"] = "invalid_datetime_original"
            return None, model
    except (OSError, ValueError, TypeError, SyntaxError, Image.DecompressionBombError) as error:
        issues.append(f"Cannot read image metadata: {error}")
        if checks is not None:
            checks["exif"] = "image_or_exif_unreadable"
        return None, None


def video_metadata(path, zone, ffprobe, issues):
    if not ffprobe:
        issues.append("ffprobe unavailable")
        return None, None, None
    try:
        result = subprocess.run(
            [ffprobe, "-v", "error", "-show_entries", "format=duration:format_tags:stream_tags",
             "-of", "json", "-i", str(path)],
            capture_output=True, text=True, check=True, timeout=20,
        )
        metadata = json.loads(result.stdout)
    except subprocess.CalledProcessError as error:
        issues.append(f"ffprobe failed: {error.stderr.strip()}")
        return None, None, None
    except (OSError, ValueError, subprocess.TimeoutExpired) as error:
        issues.append(f"Cannot probe video: {error}")
        return None, None, None

    container = metadata.get("format", {})
    tag_sets = [
        {key.lower(): value for key, value in entry.get("tags", {}).items()}
        for entry in [container, *metadata.get("streams", [])]
    ]
    model = next((tags[key] for tags in tag_sets
                  for key in ("com.android.model", "com.apple.quicktime.model", "model")
                  if tags.get(key)), None)
    capture_times = [
        tags[key] for tags in tag_sets for key in ("com.apple.quicktime.creationdate", "creation_time")
        if tags.get(key)
    ]
    day = None
    for captured in capture_times:
        try:
            timestamp = datetime.fromisoformat(captured)
            day = timestamp.astimezone(zone).date() if timestamp.tzinfo else timestamp.date()
            break
        except ValueError as error:
            issues.append(f"Invalid embedded video creation time: {error}")
    if not capture_times:
        issues.append("Embedded video creation time missing")
    try:
        seconds = float(container.get("duration", "nan"))
    except (ValueError, TypeError):
        seconds = math.nan
    if not math.isfinite(seconds) or seconds < 0:
        issues.append("Video duration missing or invalid")
        seconds = None
    return day, model, seconds


def camera_owner(model):
    if not isinstance(model, str):
        return None
    return CAMERA_OWNERS.get(model.strip(" \x00").casefold())


def analyze_babka(detector, path, kind, seconds, ffmpeg):
    frames = [(0, path, None)] if kind == "photo" else sample_frames(path, seconds, ffmpeg)
    failures = []
    for offset, frame, failure in frames:
        if failure is None:
            try:
                if detector.matches(frame):
                    return True, failures
            except (OSError, ValueError, RuntimeError, SyntaxError, Image.DecompressionBombError) as error:
                failure = str(error)
        if failure is not None:
            failures.append(f"Frame at {offset:.2f}s: {failure}" if kind == "video" else failure)
    return False, failures


def summarize(root, year, through, zone, ffprobe, daycare_marker, appearances=None, report=None,
              *, babka=None, ffmpeg=None, undated_files=None, babka_labels=None):
    babka_labels = {} if babka_labels is None else babka_labels
    start = date(year, 1, 1)
    groups = {}
    scanned = unreadable = 0
    for dirpath, _, filenames in os.walk(root, followlinks=False):
        directory = Path(dirpath)
        sidecars = Sidecars(directory, filenames)
        for filename in filenames:
            path = directory / filename
            extension = path.suffix.lower()
            if path.is_symlink() or extension not in PHOTO_EXTENSIONS | VIDEO_EXTENSIONS:
                continue
            scanned += 1
            if scanned % 1000 == 0:
                print(f"Scanned {scanned:,} media files", file=sys.stderr)
            kind = "photo" if extension in PHOTO_EXTENSIONS else "video"
            try:
                fingerprint = by_content(path)
            except OSError as error:
                unreadable += 1
                log_issue(report, root, path, kind, "unreadable", [str(error)])
                continue
            issues = []
            checks = {} if undated_files is not None else None
            days = sidecars.dates(path, zone, issues, checks)
            group = groups.get(fingerprint)
            if group is None:
                embedded_checks = {} if checks is not None else None
                if kind == "photo":
                    day, model = photo_metadata(path, issues, embedded_checks)
                    seconds = None
                else:
                    day, model, seconds = video_metadata(path, zone, ffprobe, issues)
                    if day is None and embedded_checks is not None:
                        embedded_checks['video'] = 'embedded_video_date_unavailable'
                group = groups[fingerprint] = {
                    "path": path, "kind": kind, "sidecarDays": set(), "embeddedDay": day,
                    "model": model, "seconds": seconds, "daycare": False, "issues": [],
                    "embeddedChecks": embedded_checks,
                }
            group["sidecarDays"].update(days)
            group["daycare"] |= kind == "photo" and bool(daycare_marker) and daycare_marker in path.name.lower()
            group["issues"].extend(issues)
            if checks is not None and not days and group["embeddedDay"] is None:
                checks.update(group["embeddedChecks"])
                group.setdefault("undatedFiles", []).append({
                    "path": path.relative_to(root).as_posix(), "kind": kind, "dateChecks": checks,
                })

    daily_photos = Counter()
    non_daycare_days = set()
    totals = Counter()
    taken = {person: Counter() for person in ("me", "adam", "unknown")}
    with_finn = {person: Counter() for person in appearances.references} if appearances else None
    coverage = {kind: Counter() for kind in KINDS}
    babka_coverage = {kind: Counter() for kind in KINDS}
    babka_review = Counter()
    runtime = parent_runtime = 0.0
    parent_videos_with_duration = 0
    for index, (fingerprint, item) in enumerate(groups.items(), 1):
        if index % 250 == 0:
            print(f"Summarized {index:,} of {len(groups):,} unique media", file=sys.stderr)
        path, kind, issues = item["path"], item["kind"], item["issues"]
        plural = KINDS[kind]
        days = item["sidecarDays"] or ({item["embeddedDay"]} if item["embeddedDay"] else set())
        if len(days) != 1:
            reason = "dateConflicts" if days else "undatedMedia"
            totals[reason] += 1
            totals[f"{reason}_{plural}"] += 1
            log_issue(report, root, path, kind, reason, issues, dates=sorted(str(day) for day in days))
            if not days and undated_files is not None:
                copies = sorted(item["undatedFiles"], key=lambda record: record["path"])
                for duplicate in copies[1:]:
                    duplicate["duplicateOf"] = copies[0]["path"]
                undated_files.extend(copies)
            continue
        day = next(iter(days))
        if not start <= day <= through:
            totals[f"outsideWindow_{plural}"] += 1
            continue
        totals[plural] += 1
        owner = camera_owner(item["model"])
        taken[owner or "unknown"][plural] += 1
        seconds = item["seconds"]
        if not owner:
            log_issue(report, root, path, kind, "unknownCamera", issues,
                      cameraModel=item["model"], videoDurationSeconds=seconds)
        if kind == "photo":
            daily_photos[day] += 1
            if not item["daycare"]:
                non_daycare_days.add(day)
            totals["daycarePhotos"] += int(item["daycare"])
        elif seconds is not None:
            runtime += seconds
            totals["videosWithDuration"] += 1
            if owner:
                parent_runtime += seconds
                parent_videos_with_duration += 1
        else:
            log_issue(report, root, path, kind, "missingDuration", issues)
        if appearances:
            try:
                people, detected, failures = appearances.analyze(path, kind, seconds)
            except (OSError, ValueError, RuntimeError, SyntaxError, Image.DecompressionBombError) as error:
                people, detected, failures = set(), False, [str(error)]
            for person in people:
                with_finn[person][plural] += 1
            status = "incomplete" if failures else "matched" if people else "unmatched" if detected else "noFace"
            coverage[kind][status] += 1
            if failures:
                log_issue(report, root, path, kind, "appearanceAnalysisIncomplete", failures)

        if babka:
            label = babka_labels.get(fingerprint) if kind == "photo" else None
            if label is None:
                matched, failures = analyze_babka(babka, path, kind, seconds, ffmpeg)
            else:
                matched, failures = label, []
                babka_review[label] += 1
            status = "matched" if matched else "incomplete" if failures else "unmatched"
            babka_coverage[kind][status] += 1
            if failures:
                log_issue(report, root, path, kind, "babkaAnalysisIncomplete", failures)

    days_in_window = (through - start).days + 1
    peak = max(daily_photos.values(), default=0)
    peak_days = sorted(day.isoformat() for day, count in daily_photos.items() if count == peak)
    return {
        "source": "Google Photos Takeout",
        "year": year,
        "through": through.isoformat(),
        "timezone": zone.key,
        "scannedMedia": scanned,
        "unreadableMedia": unreadable,
        "exactDuplicatesRemoved": scanned - unreadable - len(groups),
        **{key: totals[key] for key in ("photos", "videos", "daycarePhotos", "undatedMedia", "dateConflicts", "videosWithDuration")},
        "dateCoverage": {
            plural: {reason: totals[f"{reason}_{plural}"] for reason in ("undatedMedia", "dateConflicts", "outsideWindow")}
            for plural in KINDS.values()
        },
        "photographedDays": len(daily_photos),
        "nonDaycarePhotographedDays": len(non_daycare_days),
        "photographedDayPercent": round(100 * len(daily_photos) / days_in_window, 1),
        "mostPhotographedDay": {"count": peak, "dates": peak_days} if peak else None,
        "videoRuntimeSeconds": round(runtime, 1) if totals["videosWithDuration"] else None,
        "takenByCameraOwner": {
            person: {plural: counts[plural] for plural in KINDS.values()}
            for person, counts in taken.items()
        },
        "takenByBothParents": {
            "photos": taken["me"]["photos"] + taken["adam"]["photos"],
            "videos": taken["me"]["videos"] + taken["adam"]["videos"],
            "videosWithDuration": parent_videos_with_duration,
            "videoRuntimeMinutes": round(parent_runtime / 60, 2) if parent_videos_with_duration else None,
        },
        "appearsWithFinn": {
            person: {plural: counts[plural] for plural in KINDS.values()}
            for person, counts in with_finn.items()
        } if with_finn is not None else None,
        **({
            "appearsWithBabka": {plural: babka_coverage[kind]["matched"] for kind, plural in KINDS.items()},
            "babkaCoverage": {
                KINDS[kind]: {status: counts[status] for status in ("matched", "unmatched", "incomplete")}
                for kind, counts in babka_coverage.items()
            },
        } if babka else {}),
        **({"babkaReview": {
            "photosConfirmedAsBabka": babka_review[True],
            "photosConfirmedAsOtherCats": babka_review[False],
        }} if babka and babka_labels else {}),
        "appearanceCoverage": {
            KINDS[kind]: {status: counts[status] for status in ("matched", "unmatched", "noFace", "incomplete")}
            for kind, counts in coverage.items()
        } if appearances else None,
    }


def log_issue(report, root, path, kind, reason, details, **extra):
    if report is not None:
        print(json.dumps({"path": str(path.relative_to(root)), "kind": kind, "reason": reason,
                          "details": details, **extra}), file=report)


def write_json(path, data):
    stream = NamedTemporaryFile(mode="w", encoding="utf-8", dir=path.parent, delete=False)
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
    parser.add_argument("export", type=Path, help="Directory containing reviewed Finn media and Takeout sidecars")
    parser.add_argument("output", type=Path, help="Destination aggregate JSON file")
    parser.add_argument("--year", type=int, required=True)
    parser.add_argument("--timezone", default="America/Los_Angeles")
    parser.add_argument("--through", type=date.fromisoformat)
    parser.add_argument("--daycare-marker", default="onecore")
    parser.add_argument("--undated-report", type=Path, help="Optional private JSON report of undated files and date checks")
    parser.add_argument("--diagnostics", type=Path, help="Private JSONL file for per-item problems")
    parser.add_argument("--my-reference", type=Path, action="append", default=[])
    parser.add_argument("--adam-reference", type=Path, action="append", default=[])
    parser.add_argument("--face-tolerance", type=float, default=0.5)
    parser.add_argument("--my-face-tolerance", type=float, help="Override the face tolerance for Catherine")
    parser.add_argument("--adam-face-tolerance", type=float, help="Override the face tolerance for Adam")
    babka_mode = parser.add_mutually_exclusive_group()
    babka_mode.add_argument("--babka-reference", type=Path, action="append", default=[],
                            help="Photo cropped around Babka, repeat 3–5 times")
    babka_mode.add_argument("--babka-only-cat", action="store_true", help="Treat every confident cat detection as Babka")
    parser.add_argument("--babka-threshold", type=float, default=0.84, help="Minimum Babka cosine similarity")
    parser.add_argument("--babka-labels", type=Path,
                        help="Private review JSON (defaults to babka-labels.json beside the aggregate output)")
    args = parser.parse_args()
    if not args.export.is_dir():
        parser.error("export must be an extracted directory")
    root = args.export.resolve()
    destinations = [path.resolve() for path in (args.output, args.diagnostics, args.undated_report) if path]
    if len(destinations) != len(set(destinations)):
        parser.error("aggregate output and reports must use different files")
    if any(path.is_relative_to(root) for path in destinations):
        parser.error("write reports outside the scanned export")
    zone = ZoneInfo(args.timezone)
    today = datetime.now(zone).date()
    through = args.through or min(today, date(args.year, 12, 31))
    if not date(args.year, 1, 1) <= through <= date(args.year, 12, 31):
        parser.error("through must fall in the selected year")
    tolerances = {person: value for person, value in
                  (("me", args.my_face_tolerance), ("adam", args.adam_face_tolerance)) if value is not None}
    if any(not 0 < value <= 1 for value in (args.face_tolerance, *tolerances.values())):
        parser.error("face tolerances must be greater than 0 and at most 1")
    references = {person: paths for person, paths in
                  (("me", args.my_reference), ("adam", args.adam_reference)) if paths}
    if any(path.resolve().is_relative_to(root) for paths in references.values() for path in paths):
        parser.error("keep reference photos outside the scanned export")
    babka_references = [path.resolve() for path in args.babka_reference]
    if babka_references and (not 3 <= len(babka_references) <= 5
                             or len(set(babka_references)) != len(babka_references)):
        parser.error("supply 3–5 distinct Babka reference photos")
    if any(path.is_relative_to(root) for path in babka_references):
        parser.error("keep Babka reference photos outside the scanned export")
    if not -1 <= args.babka_threshold <= 1:
        parser.error("Babka threshold must be between -1 and 1")
    babka_enabled = bool(babka_references or args.babka_only_cat)
    if args.babka_labels is not None and not babka_enabled:
        parser.error("--babka-labels requires --babka-reference or --babka-only-cat")
    babka_labels = None
    if babka_enabled:
        labels_path = args.babka_labels or args.output.with_name("babka-labels.json")
        if labels_path.resolve() in destinations:
            parser.error("Babka labels and reports must use different files")
        try:
            babka_labels = load_babka_labels(labels_path)
        except FileNotFoundError:
            if args.babka_labels is not None:
                parser.error(f"Babka labels file not found: {labels_path}")
        except (OSError, ValueError) as error:
            parser.error(f"Cannot load Babka labels: {error}")
    appearances = babka = None
    ffmpeg = shutil.which("ffmpeg")
    ffprobe = shutil.which("ffprobe")
    if references:
        if not ffprobe or not ffmpeg:
            parser.error("appearance matching requires FFmpeg and ffprobe for video support")
        try:
            appearances = Appearances(references, args.face_tolerance, ffmpeg, tolerances=tolerances)
        except (ImportError, ValueError) as error:
            parser.error(f"Cannot initialize appearance matching: {error}")
    if babka_enabled:
        if not ffprobe or not ffmpeg:
            parser.error("Babka detection requires FFmpeg and ffprobe for video support")
        try:
            babka = BabkaDetector(babka_references, threshold=args.babka_threshold)
        except (ImportError, OSError, ValueError, RuntimeError) as error:
            parser.error(f"Cannot initialize Babka detection: {error}")
    scan_args = (root, args.year, through, zone, ffprobe, args.daycare_marker.lower(), appearances)
    undated_files = [] if args.undated_report else None
    scan_options = {"babka": babka, "ffmpeg": ffmpeg, "undated_files": undated_files,
                    "babka_labels": babka_labels}
    if args.diagnostics:
        with NamedTemporaryFile(mode="w", encoding="utf-8", dir=args.diagnostics.parent, delete=False) as report:
            report_path = Path(report.name)
            try:
                output = summarize(*scan_args, report=report, **scan_options)
                report.flush()
                report_path.replace(args.diagnostics)
            finally:
                report_path.unlink(missing_ok=True)
    else:
        output = summarize(*scan_args, **scan_options)
    if appearances:
        output["faceTolerances"] = appearances.tolerances
    if args.undated_report:
        write_json(args.undated_report, {
            "undatedMedia": output["undatedMedia"],
            "files": sorted(undated_files, key=lambda record: record["path"]),
        })
    write_json(args.output, output)


if __name__ == "__main__":
    main()

# Photo pipeline

## Photographer counts from Google Photos Recap

For Behind the Camera, open Google Photos Recap while signed in to each contributor’s account. Record the count shown for photos of the subject, and check that both accounts report the same year and media type. This is a manual source for the quiz. The local reel reads `mom` and `dad` from the ignored edition `data/photo-recap.json`, separately from the scan output. An approved demo can include those counts under `photography.byPhotographerPhotos`. [Google Photos Recap](https://photos.app.goo.gl/recap)

Extract capture dates, GPS, camera, video duration, and contributor metadata locally when available. Preserve originals and filenames. Record raw and deduplicated counts separately, detect exact and near duplicates, and cache classification of representative images and video frames by content hash.

Classify activity, expression, toy, setting, and clothing. Validate a sample of classifications and require independent evidence for parent attribution. Protect unrelated children’s identities. The 2026 edition uses `onecore` in filenames to identify daycare media.

Write the private photo index and visual analysis as Parquet, aggregate stats as JSON, and curated copies into the edition's private assets directory.

## Run the metadata-only scan

Run this standalone command from your local Finn repo checkout with Python 3.11 or later. It uses file hashes and metadata for overall statistics. It never runs visual classification or face analysis. Point the first argument at an extracted Finn album or a locally reviewed folder of Finn’s media with their JSON sidecars. If you point it at an entire library, the totals describe that library. The scanner reads media in place and writes an aggregate JSON file.

```sh
python3 unwrapped/shared/pipeline/photos/summarize_takeout.py "/path/to/extracted/Google Photos" \
  unwrapped/editions/2026/data/photo-summary.json --year 2026
```

The scan counts exact byte duplicates once, uses Takeout capture dates or EXIF when Pillow is installed, and reports files with missing or conflicting dates separately. Keep the exported sidecars beside their files. Install FFmpeg locally if you want video runtime, and check the number of videos with duration before interpreting the total. Use `--through YYYY-MM-DD` to match a previous scan’s cutoff. The aggregate’s `nonDaycarePhotographedDays` counts dates with at least one photo left after excluding daycare-marked photos. A date with both family and daycare photos still counts once. The reel divides this by the number of calendar days from birth through the cutoff, inclusive. The JSON carries no filenames, faces, or locations. Photographer attribution, people in photos, expressions, activities, and near-duplicates require additional review.

## Diagnose missing capture dates

Add `--undated-report` to the same scan to write a separate private JSON file. You can also run this on a folder downloaded from Photos. The scanner checks embedded EXIF dates if there are no usable sidecars.

```sh
python3 unwrapped/shared/pipeline/photos/summarize_takeout.py "/path/to/downloaded/Photos" \
  unwrapped/editions/2026/data/photo-summary.json --year 2026 \
  --undated-report unwrapped/editions/2026/data/photo-undated-report.json
```

The report lists paths relative to the export and the result of each date check. It distinguishes missing sidecars, unreadable or invalid JSON, missing or invalid `photoTakenTime.timestamp`, and missing, invalid, or unreadable EXIF `DateTimeOriginal`. It also shows when Pillow is unavailable or when the scanner skipped embedded video dates. Files with at least one usable date in their exact-duplicate group stay out of the report, as do groups with conflicting dates. An undated group lists every physical copy and marks copies with `duplicateOf`, so the file list can be longer than the deduplicated `undatedMedia` count.

Keep the report in the ignored edition data directory or outside the repo. The report contains private filenames, and the scanner writes it with owner-only access. The aggregate JSON format stays the same.

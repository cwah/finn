# Photo pipeline

Extract capture dates, GPS, camera, video duration, and contributor metadata locally when available. Preserve originals and filenames. Record raw and deduplicated counts separately, detect exact and near duplicates, and cache classification of representative images and video frames by content hash.

Classify activity, expression, toy, setting, and clothing. Validate a sample of classifications and require independent evidence for parent attribution. Protect unrelated children’s identities. The 2026 edition uses `onecore` in filenames to identify daycare media.

Write the private photo index and visual analysis as Parquet, aggregate stats as JSON, and curated copies into the edition's private assets directory.

## Scan an export on your own computer

Run this from your local Finn repo checkout with Python 3.11 or later. Point the first argument at an extracted Finn album or a locally reviewed folder of Finn’s media with their JSON sidecars. If you point it at an entire library, the totals describe that library. The scanner reads media in place and writes an aggregate JSON file.

```sh
python3 unwrapped/shared/pipeline/photos/summarize_takeout.py "/path/to/extracted/Google Photos" \
  unwrapped/editions/2026/data/photo-summary.json --year 2026
```

The scan counts exact byte duplicates once, uses Takeout capture dates or EXIF when Pillow is installed, and reports files with missing or conflicting dates separately. Keep the exported sidecars beside their files. Install FFmpeg locally if you want video runtime, and check the number of videos with duration before interpreting the total. The output also reports photographed days and their percentage, busiest dates and photos with the daycare filename marker. The JSON carries no filenames, faces, or locations. Photographer attribution, people in photos, expressions, activities, and near-duplicates require additional review.

# Photo pipeline

## Photographer counts from Google Photos Recap

For Behind the Camera, open Google Photos Recap while signed in to each contributor’s account. Record the count shown for photos of the subject, and check that both accounts report the same year and media type. This is a manual source for the quiz. The local reel reads `mom` and `dad` from the ignored edition `data/photo-recap.json`, separately from the scan output. An approved demo can include those counts under `photography.byPhotographerPhotos`. [Google Photos Recap](https://photos.app.goo.gl/recap)

Extract capture dates, GPS, camera, video duration, and contributor metadata locally when available. Preserve originals and filenames. Record raw and deduplicated counts separately, detect exact and near duplicates, and cache classification of representative images and video frames by content hash.

Classify activity, expression, toy, setting, and clothing. Validate a sample of classifications and require independent evidence for parent attribution. Protect unrelated children’s identities. The 2026 edition uses `onecore` in filenames to identify daycare media.

Write the private photo index and visual analysis as Parquet, aggregate stats as JSON, and curated copies into the edition's private assets directory.

## Run the metadata-only scan

Run this from your local Finn repo checkout with Python 3.11 or later. Use an
extracted Finn album or a folder reviewed to contain Finn in every photo and video.
Keep Takeout sidecars beside their media. For photos, install Pillow for EXIF dates
and camera models. Install `pillow-heif` if the export contains HEIC or HEIF images.
Install FFmpeg for video dates, camera models, duration, and frame sampling.

```sh
python3 unwrapped/shared/pipeline/photos/summarize_takeout.py "/path/to/extracted/Finn" \
  unwrapped/editions/2026/data/photo-summary.json --year 2026 \
  --diagnostics unwrapped/editions/2026/data/photo-diagnostics.jsonl
```

The scan counts exact byte duplicates once. It uses Takeout capture dates first,
including renamed sidecars whose title matches the media filename. It falls back to
EXIF capture time or embedded video creation time. `dateCoverage` shows how many
photos and videos were undated, had conflicting dates, or fell outside the window.
Use `--through YYYY-MM-DD` to match a previous scan’s cutoff.
`nonDaycarePhotographedDays` counts days with at least one photo after excluding
daycare-marked photos, including days that also have daycare photos.

`takenByCameraOwner` counts photos and videos using the exact embedded camera
model. Pixel 8 and Pixel 10 Pro map to `me` (Catherine), and Pixel 10 maps to `adam`. Missing metadata and
other camera models are counted under `unknown`. These are estimates based on
whose phone took the shot. `takenByBothParents` combines the two attributed counts
and gives the total minutes of their clips with a readable duration. Compare
`videosWithDuration` to `videos` to see how much of that runtime is covered. The
runtime is the full length of each qualifying clip.

### Count appearances with Finn

Install [face_recognition](https://github.com/ageitgey/face_recognition#installation)
in the Python environment running the scanner. Supply clear solo photos of each
adult and keep them outside the export folder. Repeat either flag to use multiple
references. All matching runs locally.

```sh
python3 unwrapped/shared/pipeline/photos/summarize_takeout.py "/path/to/extracted/Finn" \
  unwrapped/editions/2026/data/photo-summary.json --year 2026 \
  --diagnostics unwrapped/editions/2026/data/photo-diagnostics.jsonl \
  --my-reference "/path/to/my-portrait.jpg" \
  --adam-reference "/path/to/adam-portrait.jpg" \
  --my-face-tolerance 0.488 --adam-face-tolerance 0.50
```

`appearsWithFinn` gives estimated photo and video counts for each supplied adult.
It uses the reviewed album as evidence that Finn is present. A video match means
the adult appeared in at least one sampled frame of that clip. Sampling can miss
brief appearances, and both adults can count in the same file. Review some
matches before using the totals. The default matching distance is 0.5 and can be
adjusted with `--face-tolerance`. The per-person flags override that shared
value, and `faceTolerances` records the values used. The example uses the
cutoffs selected for the 2026 scan. `appearanceCoverage` counts items with a match,
detected faces but no match, no detected face, or an analysis error. An incomplete
video can still count if an adult matched in a frame that decoded successfully.

### Diagnose missing media

The optional diagnostics file contains relative paths, reasons, and available
details for unreadable files, missing or conflicting dates, unknown camera
models, missing durations, and appearance failures. It is private and the
example puts it in the edition's ignored data directory. The aggregate JSON
contains counts without paths or face data.

Use `--undated-report` with a separate JSON output path to list every copy in each
undated group, with relative paths and date checks. Duplicate copies carry
`duplicateOf`. Keep this owner-only report in the ignored edition data directory
or outside the repo.

### Count appearances with Babka

Install FFmpeg (including `ffprobe`) and the optional Python dependencies. On
macOS, `brew install ffmpeg` provides both executables. Run the following from
the repo root using the same shell that will run the scanner.

```sh
python3 -m venv "$HOME/.venvs/finn-babka"
source "$HOME/.venvs/finn-babka/bin/activate"
python -m pip install -r unwrapped/shared/pipeline/photos/requirements-babka.txt
command -v ffmpeg ffprobe
```

The first run may download YOLOv8n and OpenCLIP ViT-B-32 (LAION-2B) weights.
Photos, frames, and embeddings are processed locally. Supply 3–5 distinct photos
cropped around Babka, with varied angles and lighting, outside the export folder.

```sh
python3 unwrapped/shared/pipeline/photos/summarize_takeout.py "/path/to/extracted/Finn" \
  unwrapped/editions/2026/data/photo-summary.json --year 2026 \
  --babka-reference "/path/to/babka-front.jpg" \
  --babka-reference "/path/to/babka-side.jpg" \
  --babka-reference "/path/to/babka-window.jpg"
```

The scanner builds one reference signature per run. A file matches when any
detected cat crop reaches the default cosine similarity of 0.84. Adjust it with
`--babka-threshold` after reviewing known photos of Babka and other cats.

If Babka is the only cat in the album, use `--babka-only-cat` in place of the
reference flags. This mode needs only `ultralytics` and counts cat detections
with confidence of at least 0.5.

`appearsWithBabka` counts deduplicated, in-window photos and videos. Videos count
once if any sampled frame matches, so brief appearances can be missed.
`babkaCoverage` breaks down matched, unmatched, and incomplete items by media
type. With `--diagnostics`, analysis failures are written to the private JSONL
report.

### Reuse manual photo labels

Babka scans automatically load `babka-labels.json` beside the aggregate output
when the file exists. Use `--babka-labels /path/to/babka-labels.json` when the
labels are stored elsewhere. Keep this private file in the ignored edition data
directory or outside the checkout. To reuse labels on another machine, copy the
file privately.

The file maps lowercase SHA-256 digests of original photo bytes to JSON booleans.
Use `true` for a confirmed Babka photo and `false` for a confirmed rejection.
The scanner applies the label in place of inference for the matching photo.
Labels survive renames and copies with identical bytes. Unreviewed photos and
videos still use the detector. The summary includes counts of the manual labels
applied to eligible photos under `babkaReview`.

Run the detector tests with:

```sh
python -m unittest discover -s unwrapped/shared/pipeline/photos -v
```

The tests substitute predictable model outputs and use FFmpeg to generate and
decode a short video. They run without model weights.

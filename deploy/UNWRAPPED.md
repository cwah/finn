# Publish a private Finn Unwrapped edition

The 2026 reel at `/?review=2026` is available to all signed-in Finnbook users.
Anonymous requests cannot retrieve the player or its media. The launch uses existing Web Push subscriptions and a separate delivery ledger. Until the first upload the gift card opens the labeled sample.
Only the 2026 player and routes are enabled. Each year gets its own directory.

## Prepare a release on the computer holding the approved files

Use Python 3.9+, OpenSSH, and FFmpeg with ffprobe for media. Run from the repository root.
Keep the inputs in the ignored edition directories or outside the checkout.

- Place **approved-demo-stats.json** in `unwrapped/editions/2026/data/`.
  Use the [reel snapshot format](../unwrapped/editions/2026/reel/README.md).
  Include a nonempty `snapshot` object. Optional sections are `tripit`, `photography`,
  `milestones`, `artwork`, `sleepStyles` and `rhythm`. A sibling
  `approved-demo-rhythm.json` replaces the rhythm section if present.
  Use `--data DIR` to select another prepared folder.
- Embed reviewed, resized JPEG, PNG or WebP thumbnails as image data URLs in the JSON.
  Remove location and other identifying metadata before approval. Review all fields
  yourself. Validation checks structure and decodability and cannot decide which
  personal details are appropriate to share. The uploader never scans raw exports.
- Optional `--covers DIR` embeds the approved `finnale-dreamland.webp` and
  `finnale-dining.webp` covers and the `finnale-now.webp` family portrait found in that directory into the private snapshot.
- Optional `--audio DIR` includes the recognized MP3 cue names listed in the reel README.
  Optional `--message DIR` includes `finn_message_edit.mp4` (H.264),
  `finn_message_edit.vtt` and an optional `finn_message_poster.jpg`. Include only
  approved material. Each input has a 128 MiB limit. Keep clips small for phones.
  The browser fetches the whole video on entering its scene.

## Optimize for phones

Add `--mobile` to the dry run and the upload below. Install Pillow 10+ with
WebP support and use an FFmpeg build with libx264. The option works on staged
copies. Always start with the approved inputs to avoid repeated lossy encoding.

- Still photos and artwork use WebP at up to 720 pixels on the long edge.
  Tall photo strips retain up to 1080 pixels. The video poster stays JPEG.
- The message fits within 720 × 1280, with H.264 video, fast-start MP4,
  original audio and separate, unchanged captions.
- Each conversion is kept only if it saves bytes. Animations and soundtrack
  files are left alone. The dry run prints the final size of each file.

The photo data downloads on opening the reel. The video downloads when its
scene opens. Publishing these private files is independent of a code deploy.

## Validate, publish and roll back

In Render, add your public SSH key and copy the Finn service's **Connect → SSH**
destination into `FINN_RENDER_SSH` (only the `user@host` portion). Confirm the
service and host fingerprint on your first interactive SSH connection. The script
requires a trusted host key and a working noninteractive key or SSH agent.
Dry runs work without SSH.

```sh
curated=unwrapped/editions/2026/assets/curated
./deploy/upload-unwrapped.sh 2026 --dry-run --audio "$curated/audio" --message "$curated" --covers "$curated"
# After reviewing the manifest and setting FINN_RENDER_SSH
./deploy/upload-unwrapped.sh 2026 --audio "$curated/audio" --message "$curated" --covers "$curated"
# If needed
./deploy/upload-unwrapped.sh 2026 --rollback
```

Omit the optional media inputs on both commands for a data-only release. Every upload is
a complete replacement. The script streams a tar archive over SSH to the Finn
service's persistent disk under `/pb/pb_data/unwrapped/2026/`. The receiving shell
checks the SHA-256 manifest and every file before switching the active pointer by
atomic rename. Concurrent uploads are locked out. Repeating an identical upload
keeps the previous version available. Rollback rechecks the previous version and
swaps it with the current one, including the original sample on the first rollback.
Old release folders stay private on disk. Monitor free space and retain the two
digests named in `active` when cleaning up. If interrupted, check for running
uploads before clearing a stale `.deploy-lock`.

Reopen the reel to see a change. The server checks the account and
the active revision on each file request. No upload or rollback writes a post,
resets a notification, or initiates a push. External demos use separate fixtures.

## Synthetic rehearsal

The commands below never connect to Render. Local activation requires a POSIX
shell, tar, mktemp and sha256sum. Use `--local-root scrapbook/pb_data` only for a
local test instance. A disposable directory is sufficient to exercise the script.

```sh
work=$(mktemp -d)
printf '%s\n' '{"snapshot":{"food":{"namedLabels":42}}}' > "$work/approved-demo-stats.json"
./deploy/upload-unwrapped.sh 2026 --data "$work" --local-root "$work/disk"
./deploy/upload-unwrapped.sh 2026 --rollback --local-root "$work/disk"
python3 deploy/test_upload_unwrapped.py
```

## Playback activity

Open PocketBase Admin → Collections → `reviewActivity`. Each row groups one
viewer, edition, scene and action. Refresh to see new activity. Both this view
and the underlying `reviewEvents` collection require administrator access.

- Filter by `action = "scene-time"` for total visible seconds per scene.
  Timing pauses while the tab is hidden or the chapter picker is open.
  Each interval is saved on exit and every 30 seconds during longer visits.
  For visit counts use `action = "scene-enter"`. The sessions column counts
  distinct reel opens that included the action.
- Filter by `scene = "finnale"` for card and collection actions. A button
  click records intent. Filter by `action ~ "share-completed-"` for successful
  browser handoffs. The suffix identifies the card or the whole collection.
  The browser cannot confirm recipient delivery. Cancellations, errors and
  download requests have separate actions. A failed share can trigger a download.
  Older save-card and save-collection events only establish a click.
- To follow a single viewing, filter `reviewEvents` by session and sort by
  created. Buttons without dedicated actions use a class and zero-based position.

Only authorized reel viewers can submit their own events. Logging is best
effort and runs in the authenticated reel with a published data release.

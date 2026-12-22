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

### Fann message diagnostics

Filter `reviewEvents` (family) or `friendReviewEvents` (friends) by
session ID and `action ~ "fann-"`. Include earlier scenes to see errors
during sound setup. Sort by `created` for server arrival
order. Delivery is best effort. Requests can arrive out of order.

To find browser diagnostics directly, filter either event collection with
`browserError != ""`. The field holds the exception name or media error code
and any message the browser supplied. A browser may provide only a code.
Check the next events in the same session for recovery. A blocked play
request can succeed later through native controls.

The observer and PocketBase both redact URLs, long tokens and common
credential patterns and limit the text to 500 characters. Treat diagnostics
as untrusted browser input. They remain on individual events and are
excluded from aggregate views. The invitation admin list includes up to three
recent Friends diagnostics per invitation with the action and server time.
The page renders browser messages as plain text.
Earlier events have an empty field. Deploy `1758200000_fann_browser_error.js`
and `fann-errors.pb.js` together with the observer. Rebuild both players and
update active invitation releases to include play and load exceptions.

| Action | Interpretation |
| --- | --- |
| `video-play` | A click or play request. Check `videoPlayedMs` for actual progress. |
| `fann-playing` | The browser fired `playing` on the active clip. This can repeat after a pause. |
| `fann-progress` | About five more seconds of distinct ranges played, or a final checkpoint on pause, exit or backgrounding. |
| `fann-ended` | Playback reached the end, possibly after a seek. |
| `fann-blocked` | The player offered native controls after a rejected playback request. |
| `fann-stalled` | The playhead failed to advance over an eight-second observation or the player detected a freeze after returning to the app. |
| `fann-error-*` | Missing URL (`missing`) or a MediaError category, with 1 = aborted, 2 = network, 3 = decode, 4 = unsupported and unknown for other or absent codes. |
| `fann-error-prime-*` | The video emitted an error before it had a source. The suffix uses the same categories. Recorded on the current scene without playback times. This alone cannot establish what caused the error. |
| `fann-retry` | The player attempted to load the approved MP4 as a data URL. |

The browser reports the end of the furthest played range in `videoMs`, the
union of played ranges in `videoPlayedMs` and the known length in
`videoDurationMs`. Zero may mean no range or unknown duration. The activity
views expose maxima within each group. The family view’s `seconds` still
measures visible scene time. Earlier events cannot be backfilled.

Deploy the `1758100000_fann_playback.js` migration with the hooks and
scrapbook JavaScript. The guest page inlines the shared observer. Rebuild
both players for source recovery and the explicit missing-source and retry
events. The friends player uses only the clip inside its reviewed bundle.
The family player retries through its existing authenticated release URL.
A second failure offers **Retry video** and leaves scene navigation available.

## Friends edition

The guest reel uses a separate entry point and one self-contained HTML file. Only
the invitation landing page and its generic social artwork ship publicly. Deploy the updated hooks with the
usual Render image before issuing links. PocketBase applies the friends activity migration at startup. Guests need no Finnbook account. The operator uses the same SSH setup as the private uploader.

### Review locally

Run `python3 -B deploy/friends.py preview` or, for smaller phone images, run
`unwrapped/.venv/bin/python -B deploy/friends.py preview --mobile` with Pillow
installed. Both builds keep the sleep percentage and omit total hours and weeks.

Open `unwrapped/editions/2026/data/friends.html` in a modern browser. This offline file
contains the selected photos, music and Fann message. Keep it private. Review the photos, artwork,
labels, sounds and all four downloadable cards before approving its SHA-256.
The invitation downloads these exact bytes and [passes the media separately to the frame](../unwrapped/FRIENDS.md#download-progress-and-safari-startup). Its wrapper also checks
access every minute and on return to the tab.

The build reads the two approved demo JSON files and the ignored
`data/friends-selection.json`. Keep a private backup of this manifest alongside
the approved inputs. Each key below refers to the SHA-256 of the original bytes,
before any conversion. For embedded thumbnails decode the base64 first.

- `portrait`, `highlights` and `dining` select the opening portrait and ordered
  photo sets. `burrito` pins the extracted `finn_burrito.MP.jpg`.
  The exporter uses one frame for the wrapping paper. For the Paparazzi card,
  `photoStrip` maps two extracted JPEG filenames to hashes in top-to-bottom order.
- `drawings` maps `mom`, `dad`, and `babka` to objects containing a curated
  relative `file` and its `sha256`. The photographer quiz reuses Mom and Dad
  unless `quizDrawings` supplies a separate pair in the same format. Without
  drawings these scenes use counts and initials. Private photos stay excluded.
- `stills` maps approved filenames under `assets/curated/` to hashes. Each needs
  an entry in `crops`, keyed by hash with fractional left, top, width and height.
  Optional `rotations` maps still hashes to clockwise degrees before cropping.
  These crops also apply to selected embedded photos. Cropping happens before
  export. `positions` sets vertical focal points from 0 to 100 for sleep tiles.
- `sleep` maps the six era titles to four hashes each. `art` maps display titles
  to artwork hashes. `covers` pins the dining and dreamland covers and sun cutout
  as `dining`, `dreamland` and `sun`.
- `milestones` maps two to seven titles in increasing age order to photo hashes
  or null. `destinations` lists approved city names.
- `audio` pins the nine processed cues in `assets/curated/audio/`. The
  `message` selection pins the clean picture from `finn_message_edit.mp4`,
  audio from `finn_message_friends_preview.mp4`, and `finn_message_friends.vtt`.
  Confirm the picture matches the friends preview before approving new hashes.
  The exporter strips location metadata. The player styles the friends captions
  with the same WebVTT rules used in the family edition.

The player waits for the unwrap gesture and quiz answers. The clock plays the
original monthly patterns using 96 relative visual values per ring. Guests can
see time-of-day patterns. The export omits coverage counts, logs and Explorer.
The night shift and sleep charts use relative heights, with month names only.
Review the entire file again after input or selection changes.

For a hosted preview, use an authenticated server or SSH tunnel and pass
`--show-approved-friends` to the preview server. Open `/friends.html#fann-message`
to check playback. This option does not implement invitation checks.

### Manage invitations in Finnbook

Sign in as Catherine or Adam and choose **Manage friends’ invitations** on the Finn
Unwrapped card, or open [Friends edition](https://finnbook.wahsin.ski/?invitations=2026).
Both `catherine` and `adam` need posting permission. They share the invitation list
and can view activity, retrieve active admin-created links and revoke each other’s invitations. Create a
link for each guest and use **Copy link** or **Share**. New links use the most
recently published friends HTML file by modification time. Refresh the page
after publishing. Publishing alone never changes an existing invitation.

The list includes command-line invitations. Only active invitations created
on this page have a recoverable URL. The server keeps an encrypted copy in
the private `encrypted/` directory alongside `invites/`. Revocation removes
both files. Rotating the users collection's token signing secret prevents
recovery of previously encrypted links. They still work until revoked or
expired. If a link cannot be recovered, revoke it and issue another.

Use **Refresh** to update viewing progress. See the [friends edition guide](../unwrapped/FRIENDS.md)
for reporting semantics, storage and the guest preview. Deploy the hooks and
Finnbook assets together. Previously issued links can report future activity
when their reel calls `frameElement.rememberScene`. There is no backfill.

### Inspect friends activity in PocketBase

The invitation page reads `friendReviewActivity` through the authenticated list
action. In PocketBase Admin, filter that view by `invitation` (the SHA-256 ID).
The `sessions` column counts distinct page loads with events. The `reloads`
column is the subset identified as refreshes. Neither is a unique viewer count.
Inspect `friendReviewEvents` by invitation and session, sorted by `created`, for
scene entries and control use. Both collections are locked to superusers.
The family collections remain separate.

Deploy `1758000000_friend_review_activity.js`, the hooks and the UI together.
The migration is additive. Admin revocation deletes the event rows immediately.
The `friend-review-revoked` job runs at minute 17 each hour to remove events for
missing invitation records, including SSH revocations. Expiry alone preserves history.

### Publish and manage links from Terminal

Run these commands from the repository root. Set `FINN_RENDER_SSH` to the
`user@host` shown under Render → Connect → SSH in each new terminal.
For an already published edition, use the release hash from `list` or compute
it from the unchanged, reviewed local preview. There is no need to publish
again for each guest.

```sh
release=$(shasum -a 256 unwrapped/editions/2026/data/friends.html | cut -d ' ' -f 1)
python3 -B deploy/friends.py invite "$release" alex
```

Replace `alex` with a unique alias of up to 48 letters, digits, underscores
or hyphens. If the preview has changed, review it before publishing a new
release. The invitation command checks that the chosen release exists.

```sh
release='replace-with-reviewed-sha256'
python3 -B deploy/friends.py publish "$release"
python3 -B deploy/friends.py invite "$release" friend-alias
python3 -B deploy/friends.py list
python3 -B deploy/friends.py revoke 'replace-with-invitation-id'
```

Use a different alias for each person. Share the entire printed HTTPS link,
including the fragment, privately. The command prints the secret only at creation. Losing
a link means revoking its ID and issuing another. The server stores the hash,
release, expiry and alias under `/pb/pb_data/unwrapped/friends-2026/invites`.
Each link lasts 30 days from issue. Publishing another edition leaves existing
links pinned to the original review. For a player-only fix, an operator can
explicitly replace the release hash in active invitation records after verifying
that the embedded guest payload and scene order are unchanged. Preserve each
filename, expiry, alias and encrypted recovery copy. Skip revoked and expired
links. Keep the old bundle for rollback. An open tab picks up the update on
reload. PocketBase keeps separate activity rows per release and the admin
page combines them by invitation. Revoke outstanding invitations to withdraw
an older edition. Anyone holding a forwarded link can view it until expiry or
revocation. Neither action erases already downloaded media or screenshots.

After a successful load the landing page keeps the invitation secret in
session storage for a same-tab refresh. Every reload checks the invitation
again. Share the original link from the invitation command, since the address
bar no longer contains the secret. If storage is blocked, reopen that link.

## Testing friends invitations

Run both suites from the repository root. Put PocketBase, FFmpeg and ffprobe on
`PATH` and allow the tests to bind to localhost. Check the output for skipped tests.

```sh
node --test deploy/test_friends_invite.mjs
python3 -B deploy/test_friends.py
```

The Node tests simulate browser storage, navigation and network responses. They
cover refresh, invalid links, blocked storage, visible scene reports, retry after
a stall and incomplete downloads. The Python tests use synthetic media and a
temporary PocketBase instance to check export privacy, admin permissions and
independent invitations. For a local rehearsal, put `--local-root DIR` before
each `friends.py` subcommand to use an isolated test disk and print relative links.

### Check a deployed invitation in iPhone Simulator

1. Finish Xcode’s first launch and install an iOS runtime. Open Simulator and
   boot one iPhone. Confirm the device and OS with `xcrun simctl list devices booted`.
2. Create a disposable invitation for the approved release. Testing a guest’s
   link would add your views to their activity. Copy the full link, including
   the fragment, and paste it into Safari in Simulator. Alternatively, with
   only that iPhone booted, run `xcrun simctl openurl booted "$(pbpaste)"` on
   the Mac while the link is on the clipboard. Keep secrets out of shell history,
   logs and screenshots.
3. Check that the landing page advances from checking access through download
   and startup to **Start reel**. Fast downloads may skip visible intermediate
   states. On a slow connection, check that progress advances. Record the last
   visible message and elapsed time if it stalls.
4. Refresh the same tab and confirm the reel loads again. Revoke the test
   invitation even if the test fails. Reopening the original link should now
   show that the invitation is unavailable.
5. Repeat with a fresh test link on a physical phone through the intended
   messaging app to check the handoff to its browser. Revoke that link too.

### Verification for the iPhone loading fix

For `d7df800`, all six Node and six Python tests passed. After deployment, the
live landing page matched the checked-in file on three consecutive healthy
checks. A temporary production link opened in Safari on a simulated iPhone 18
Pro running iOS 27.3. Timed screenshots showed **Start reel** by the 17-second
capture, including browser launch time. The test invitation was then revoked.
The owner separately confirmed the link worked on a physical iPhone.

### Test Fann playback with Xcode

For the iPhone 15 check on iOS 27.3, the local test served the reviewed
friends bundle inside the invitation page on loopback with the production
content security policy. Reports went to a temporary local collector.
No real invitation was opened. XCUITest tapped native Play in Safari.
In a second run, the harness substituted an unreadable blob only for the
first MP4 source. The expected sequence was `fann-error-unsupported`,
`fann-retry`, native Play, `fann-playing`, progress and `fann-ended`.
The approved clip reached 36.8 seconds in both runs.

A temporary WKWebView app also tested muted playback with inline video
enabled. For the family player, demo data and a synthetic clip
simulated failed media loads. Fail the first load to check automatic
recovery, then fail two loads to check **Retry video** followed by native
Play. Confirm the time advances and error records survive recovery.
Safari and WKWebView results do not establish how a particular Chrome
build or device setting behaves. For that check, use a disposable link
on the affected phone and compare a fresh session in each browser.

### Compare sound initialization in both editions

The iPhone 15 simulator on iOS 27.3 ran the pre-recovery players in an
inline WKWebView with audio requiring a user gesture. The test used the
reviewed friends bundle and a local family player with separately loaded
assets, including a mobile encode of the private clip. It bypassed live
authentication and invitation tracking.

1. Compare the unchanged player with a temporary copy that omits only
   the source-less `message.play()` and immediate `message.pause()`.
2. Use XCUITest to tap the actual sound control on Hello or Top Fanns,
   then navigate to the message. Repeat from Hello, stepping through
   preceding scenes every 360 ms. Record source presence, media errors,
   muted state, `playing` and whether the playhead advances past one second.
3. Separately test muted playback with the original blob, a data URL
   for the same bytes and an SDR BT.709 encode in a blob.

All 18 startup checks passed. Only the original sound handler emitted
play and pause before source assignment. Neither version emitted a media
error with valid media. Rapid navigation does not simulate the memory
limits of a physical phone or a full viewing session.

Two fault injections reproduced the old warning in both editions.
An unreadable MP4 blob produced code 4 and no progress. Dispatching a
synthetic video error on Hello left the old warning set even as the valid
clip later played. The observer recorded the latter on Hello as
`fann-error-prime-unknown` and the former as `fann-error-unsupported`.
These controls verify the failure paths without identifying the cause
on the affected phone.

### Reproduce the iOS freeze after switching apps

In the iPhone 15 simulator with iOS 27.3, load the friends invitation in
a WKWebView with inline media enabled and audio requiring user interaction.
Enable sound with a real tap on the cover. Go to the message, let it play
for about ten seconds, press Home, wait four seconds and reactivate the app.
Compare `currentTime`, the last played range and the presented frame count
from `requestVideoFrameCallback` before and after the switch.

The original player fired `playing` with `readyState` 4, yet the timestamp
and frame count stayed still for over 30 seconds. No media error appeared.
The updated player checks once after returning. If playback is still requested
and buffered but the clock has moved at most 0.1 seconds in 4.5 seconds,
it records a stall, pauses, seeks to the same position and resumes. The
local test logged `fann-stalled` at 9.639 seconds and `fann-ended` at
36.833 seconds. This reproduces a frozen picture, a separate symptom
from the “Video unavailable” message. The test used WebKit in a local
test app and did not run the App Store build of Chrome.

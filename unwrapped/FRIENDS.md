# Finn Unwrapped · Friends edition

A friend gets a private link by text, taps it and unwraps Finn’s year without creating a Finnbook account. Both invitation administrators can see when someone used that invitation, which scenes they reached, which controls they used and how far the Fann message played. **Anyone with the full link can watch.** A forwarded link works until it expires or an administrator revokes it.

[Back to Finn Unwrapped](README.md) · [Publishing guide](../deploy/UNWRAPPED.md#friends-edition)

## What guests receive

The family edition requires a Finnbook account. The friends edition has its own [exporter](../deploy/friends.py), [media preparation](../deploy/friends_media.py) and [player entry point](editions/2026/reel/friends.js). It shares the animation and playback code with the family edition.

The owner approves individual assets and reviews the finished reel before publication. The export includes selected photos, illustrations, music, a friends-specific message and curated statistics. It leaves out the private family video, raw daily logs, exact birth details and precise travel routes. The guest browser downloads a self-contained HTML file with the approved media embedded. The invitation grants no Finnbook, gallery or family reel permissions.

Curation matters even with access checks. A guest can save the downloaded file or take screenshots. Revocation cannot erase those copies.

## If the reel takes a while to open

The page checks your invitation, downloads Finn’s year, then starts the player. The photos, music and video arrive together, so a slow connection can take a while. If the percentage or downloaded megabytes keep increasing, leave the tab open.

If the download stalls or the player fails to start, tap **Try again** to recheck the invitation and restart the download. If that fails in a messaging app, open the full link from the original message in Safari. The address bar drops the secret after opening. If the page says the invitation is no longer available, ask the sender for a new link.

## Sending and managing invitations

1. In Finnbook, choose **Manage friends’ invitations** below Finn Unwrapped. Either invitation administrator can also open `/?invitations=2026` after signing in.
2. Check the publication date, enter an alias such as `alex` and choose **Create link**. Use up to 48 ASCII letters, digits, underscores or hyphens. Choose a different alias for each friend or household so the results are easy to interpret.
3. Use **Share** where supported, or **Copy link** and paste the whole URL into a private message. Use **View link** to retrieve an active link created on this page. The address bar on the guest page drops the secret.
4. Choose **Refresh** to see recent views. **Revoke** asks for confirmation and removes that invitation and its activity. Other invitations keep working.

Each invitation lasts **30 days from creation**. Viewing or refreshing does not extend it. Command-line invitations appear in the same list and can be revoked. The command prints their URL only once. If that URL is lost, revoke the invitation and issue a replacement.

## Reading the activity display

| Display | Meaning |
| --- | --- |
| No opening recorded | No visible scene report has reached the server for this invitation. A missing report cannot prove that nobody opened it. |
| Opened | The server received at least one scene report. The opening cover counts, even if the viewer never presses Start. |
| Page loads | A page load counts once when the reel first reports a visible scene. A refresh starts a new session. Returning to an open tab keeps the same session. |
| Refreshes | The subset of page loads the browser identified as reloads. These are included in the total. |
| Last viewed | The time of the most recent report received by the server, displayed in the administrator’s local time. |
| Scenes viewed | The number of distinct scene positions reported across all visits to the link. Replaying a scene counts once. The progress bar shows this fraction. |
| Furthest scene | The highest scene position reached and its scene name. Going back or starting over preserves this high point. |

For example, jumping from the cover straight to The Finnale can show **2 of 30 scenes viewed** and **furthest scene 30**. Autoplay can advance without someone watching. Reaching the final scene does not prove the viewer watched the entire reel or played every video.

**Can the sender detect forwarding?** Three page loads including one refresh could mean one person opened the invitation twice and refreshed once. It could also mean two people used the link. There is no reliable way to distinguish these cases from the counts. If sharing is a concern, revoke the link and send a fresh one to the intended guest.

Reports belong to the invitation. If two people open the same link, their progress combines. That includes the sender testing a real guest’s link. Use a separate test invitation. Earlier visits cannot be reconstructed, and offline or blocked requests can leave gaps.

### Reading the Fann message report

After the message scene is reached, refresh the invitation list to see the playback summary. **Started** means the browser reported a nonempty played range. **Playback signaled · No progress confirmed** means the player fired a playback event without reporting any elapsed video yet. This can happen after switching apps on iOS. A tap, a displayed poster or an autoplay attempt alone cannot establish this. **No playback confirmed** also covers older visits with no measurements.

**Played** is the largest amount of distinct video reported in one player timeline. **Furthest** is the greatest timestamp reached by a played range. Playing the first five seconds and skipping to the final two seconds of a 37-second clip can show “Played 7s of 37s · Furthest 37s” and **Reached end**. Replaying a range does not add to its length. The values are independent maxima across visits, and reaching the end does not establish that someone watched every second.

An autoplay block can lead to native video controls. Media errors, long waits and retry attempts are shown separately. **Latest browser error** shows the most recent recorded error, when the server received it and which part of playback failed. Expand **Earlier browser errors** to see up to two more. These records can span visits and remain visible after a successful retry. Some browsers supply only a code. Older visits may have only an error category. For the sequence of events in one session, see [Fann message diagnostics](../deploy/UNWRAPPED.md#fann-message-diagnostics).

## What appears in WhatsApp and other apps

![Public Finn Unwrapped preview with a smiling rainbow hat and the title on purple](../scrapbook/assets/finn-unwrapped-social.jpg)

The invitation page includes [Open Graph metadata](https://ogp.me/) in the initial HTML and requests a large Twitter card. Its title, description, canonical URL and 1200 × 630 JPEG are public and identical for every invitation. The image is a compressed copy of the [public cover art](editions/2026/theme/finn-unwrapped-social.png). It contains no guest name, secret, activity or private reel content.

A preview service can fetch the landing page and image without running the player. Those requests do not count as opens. A messaging app can still see the original URL pasted into it, so share only with intended recipients. Avoid pasting a real invitation into a public preview debugger.

The receiving app decides whether to show a card and may reuse cached artwork. WhatsApp also lets senders [disable link previews](https://faq.whatsapp.com/445453537819972/?cms_platform=iphone). If the image is missing, check that setting and allow time for the preview to load before sending. The complete link works without a card.

## How an invitation works

### Publication and issuance

The operator publishes a reviewed HTML file to private persistent storage over SSH. Its SHA-256 digest names the release. Finnbook selects the most recently published file by modification time. The server checks the selected release again on creation, so a stale admin page cannot silently issue a link for a different release. Publishing an update leaves existing invitations pinned to their original file by default. For a player fix, the operator can explicitly move active links to a reviewed release with identical guest content and scene order. The URL, expiration and viewing history stay the same. Reopen the link or refresh the tab to load the new player.

The [admin endpoint](../deploy/pb_hooks/friends-admin.pb.js) accepts authenticated POST requests at `/api/finnbook/invitations/2026`. The server requires a signed-in `users` account on the two-parent allowlist with posting permission. Both administrators share the same invitations and activity. Either can retrieve or revoke links created by the other. Posting permission alone is insufficient. The actions are `list`, `create`, `reveal` and `revoke`. Only creation and explicit retrieval return the secret. The list contains invitation IDs, release hashes, aliases, expiration times, recovery availability and activity summaries.

PocketBase generates 64 cryptographically random hexadecimal characters, giving 256 bits of randomness. The invitation ID is the SHA-256 hash of that text. The URL has this form, with a placeholder in place of the secret.

```text
https://finnbook.wahsin.ski/unwrapped/2026/invite/#<secret>
```

The admin page stores a separate AES-256-GCM encrypted copy for recovery. The server derives the 32-character key from the users collection’s token signing secret using HMAC-SHA-256 with the purpose string `finnbook/friends/2026/recovery` and the first 32 characters of the result. On retrieval it checks the decrypted secret against the invitation ID. Rotating the signing secret prevents recovery of earlier encrypted URLs. Already shared links still validate by hash.

### Opening, refreshing and revoking

1. The browser requests the [landing page](../deploy/pb_hooks/friends.html). The [URL fragment](https://developer.mozilla.org/en-US/docs/Web/URI/Reference/Fragment) after `#` stays out of the initial HTTP request. The page reads the secret and removes it from the visible URL with `history.replaceState`.
2. JavaScript sends the secret in the `X-Finn-Invite` header to `GET /api/unwrapped/2026/friends` over HTTPS, omitting account credentials. The [access check](../deploy/pb_hooks/friends-access.js) validates the format, hashes the secret, reads the matching record and checks the expiry against server time. Missing, invalid, revoked and expired invitations return HTTP 404.
3. On success the browser displays the pinned release in an iframe. The landing page and reel use `Cache-Control: private, no-store` and a no-referrer policy. The page keeps the secret in [session storage](https://developer.mozilla.org/en-US/docs/Web/API/Window/sessionStorage) and marks its history entry so refreshing that tab can recheck access. A bare link lacks that marker. If storage is blocked, reopen the original message.
4. The page checks access every 60 seconds and when the tab becomes visible again. A valid `?check=1` request returns HTTP 204 without downloading the reel again. Revocation removes the record immediately. An open player stops on its next failed check. A background tab can delay timers. A failed network check stops playback and offers **Try again**.

### Download progress and Safari startup

The server sends the approved file’s size in `X-Reel-Bytes`. A proxy can compress the response, so the page compares the bytes delivered by the browser’s decoded stream with that original size. It shows a percentage, falls back to megabytes if the header is missing and rejects a size mismatch before starting the player. Browsers without a stream reader download the response as text without incremental progress.

The request times out after 30 seconds of inactivity. Each incoming chunk resets the timer, so a download can take longer than 30 seconds. The player then has a separate 25-second startup timer. A retry requires a tap and works even when session storage is blocked.

To reduce work for Safari’s WebKit engine, the page extracts the embedded media JSON into `frame.payload` before assigning the remaining HTML to `iframe.srcdoc`. This keeps the large media string out of the iframe attribute. The landing page can change independently of the pinned release, so existing invitations benefit from loader fixes when reopened.

See [Testing friends invitations](../deploy/UNWRAPPED.md#testing-friends-invitations) for automated coverage and the iPhone Simulator walkthrough.

### How viewing activity reaches PocketBase

The [friends player](editions/2026/reel/friends.js) calls `frameElement.rememberScene` on scene changes. The [invitation page](../deploy/pb_hooks/friends.html) generates a random UUID for each document load. Its first visible scene doubles as the page-load event. The browser’s Navigation Timing entry distinguishes a refresh (`reload`) from other opens (`open`). The bare landing page, link unfurls, failed invitations, hidden scenes and periodic access checks do not generate views.

Subsequent scene entries use `scene-enter`. Returning to the foreground reports `return` after the access check succeeds. The wrapper also reports selected actions such as opening Chapters, jumping, tapping a quiz option, using sound or autoplay controls, and playing or pausing video. A quiz event records the interaction without the chosen answer. The standalone local preview sends no activity.

The [progress endpoint](../deploy/pb_hooks/friends.pb.js) accepts a POST to `/api/unwrapped/2026/friends/progress` with the same invitation header. A typical JSON body looks like this.

```json
{
  "session": "11111111-1111-4111-8111-111111111111",
  "action": "scene-enter",
  "scene": "finnale",
  "position": 30,
  "total": 30
}
```

For the message, the [shared observer](../scrapbook/js/fann-playback.js) also sends three millisecond values from the video element. The endpoint accepts these only for specific Fann events on the message scene. For media errors, failed loads and blocked playback, the observer also sends the browser error name or code and any available message. The browser and server redact URLs and token patterns and limit the text to 500 characters. PocketBase stores this detail in `friendReviewEvents.browserError`. Only PocketBase administrators can read individual event rows. See [Fann message diagnostics](../deploy/UNWRAPPED.md#fann-message-diagnostics).

If the video reports an error before its source is set, the invitation records the error category on the scene currently open. The admin page labels this “before source assignment”. It adds no playback time or visit to the message scene.

The server checks the invitation again, validates the session UUID and scene identifier, bounds positions to 1–128 and allows only recognized actions. It supplies the alias, invitation hash, edition and release from trusted server data. The scene and session values are browser reports and can be incomplete or inaccurate. A failed report does not interrupt playback.

The [PocketBase migration](../scrapbook/pb_migrations/1758000000_friend_review_activity.js) creates two private collections.

| Collection | Contents |
| --- | --- |
| `friendReviewEvents` | One row per accepted event. Filter by invitation hash and session, then sort by `created` for the order received by the server. |
| `friendReviewActivity` | A SQL view grouping by invitation, alias, edition and release. It provides event count, distinct sessions, reload sessions, distinct scene positions, total scenes, furthest position and scene, and the first and last server timestamps. |

The admin endpoint combines release summaries by invitation hash and counts distinct sessions, reloads and visited positions across releases. A repeat visit to a scene after a player fix still counts as one visited position. It displays server timestamps in local time. Direct PocketBase collection access is restricted to superusers. The family edition continues to use its own `reviewEvents` and `reviewActivity` collections. The friends activity records exclude raw link secrets, device identifiers, IP addresses and general scene dwell time. They include playback measurements for the Fann message. No third-party analytics service is involved.

### Where invitations live

Under the private PocketBase data directory, `unwrapped/friends-2026/` contains these files.

| Path | Contents |
| --- | --- |
| `releases/<release-hash>.html` | Reviewed friends bundle |
| `invites/<invitation-id>` | Release hash, expiry in Unix seconds and alias |
| `encrypted/<invitation-id>` | Encrypted recovery copy for admin-created links |

Expiry blocks viewing, URL recovery and further reports. Expired records remain available for review. Revoking in Finnbook deletes the invitation, recovery copy and event rows. The SQL view updates with the underlying events. [Command-line revocation](../deploy/UNWRAPPED.md#publish-and-manage-links-from-terminal) removes access immediately. An hourly PocketBase job clears events for removed invitations, including those revoked from the command line.

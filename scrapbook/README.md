# Finnbook ![](assets/icon-32.png)

*One of two small sites about the same small person.*

**[Try the public demo →](https://finnbook-demo.vibrantiris3.chatgpt.site)**

Finnbook is a private family scrapbook for photos, short videos and things worth writing down before bedtime. Each card shows Finn’s age on the day it happened, even if the post is six months late.

The demo uses fictional memories and illustrations from [FinnArt](../gallery/README.md). Swipe through the refrigerator gallery, open a drawing or tap **+** to add a memory. Changes stay in the tab and disappear on reload. The demo has no connection to the family database.

## The timeline

Text alone becomes a quote card. One photo sets the card’s orientation, two to four form a grid, and five or more become a carousel. Mark a milestone to give it a title and an illustration in the margin.

A handwritten heading sits above the sage timeline. Drag the date scrubber on the right to jump between months. On supported phones, you can install Finnbook, share photos directly from the camera roll and opt into notifications for new memories.

## Technical design

The frontend uses plain HTML, CSS and JavaScript modules with no build step. A small [HTTP client](js/pb.js) talks to PocketBase, which handles authentication, SQLite records, file storage and image resizing.

### Reading the feed

[The data adapter](js/data-pb.js) fetches five posts at a time with their authors, then gets all the photos for that page in one request. Photos retain their manual order. Posts sort by memory date, time of day and creation time. A single birth date in `config` supplies every age label.

An `IntersectionObserver` triggers pagination near the bottom. The active tab checks for new posts every minute. Measuring a card before and after insertion lets Finnbook correct any scroll drift without double-counting the browser’s own adjustment.

### Saving media

- **Dates and places.** The editor reads photo metadata and looks up nearby towns in regional [GeoNames](https://www.geonames.org/) files. Coordinates stay on the device during lookup.
- **Photos.** The browser reduces large images to a 2,560-pixel long edge. A [contrast-based estimate](js/smart-crop.js) suggests a focal point. Crop, rotation and lighting adjustments live alongside the image, so parents can reframe it later.
- **Video.** Clips play for up to 30 seconds. Re-encoding at save time keeps only the selected interval, so keep the original on the phone.
- **Retries.** Finnbook creates the post first, then attaches media by post ID. The editor retains failed uploads for retry. If all fail, Finnbook attempts to remove the empty post and reports any cleanup failure.

### Access and caching

Finnbook and [FinnArt](../gallery/README.md) share an origin, a `users` collection and a browser session. PocketBase rules let signed-in viewers read the timeline. Parents with `canPost` can add memories and edit or delete their own.

**Anyone with a direct media URL can open that file.** The file fields are unprotected. Stable URLs allow a year of browser caching without token changes invalidating the cache. The [service worker](sw.js) caches images, checks the network first for app code and leaves database queries and video range requests to the browser.

### New memory notifications

Tap the bell to opt in on each device. A [PocketBase job](../deploy/pb_hooks/notify-send.js) checks every minute and waits five minutes after posting to allow for quick edits or deletions. It skips the author’s devices and memories dated more than a week ago, so adding an old album won’t buzz the whole family.

Web Push wakes the service worker without sending post content through the push provider. The worker fetches recent posts using the signed-in session and [builds the alert locally](sw-notify.js). One memory can show the author’s name. Several appear as a count. Tapping opens the newest memory in the group by memory date. If the lookup fails, a generic alert opens the timeline.

## Deployment on Render

The [Render blueprint](../render.yaml) builds one Docker service from `main`. The [Dockerfile](../deploy/Dockerfile) uses the repository root as its build context so it can copy both frontends into `/pb/pb_public`. It verifies the PocketBase binary against a pinned SHA-256 checksum.

At startup, PocketBase applies both apps’ migrations, loads the shared server hooks and listens on Render’s assigned port. It serves Finnbook at `/`, FinnArt at `/gallery/` and the API at `/api/`. Render checks `/api/health`.

A 5 GB persistent disk mounted at `/pb/pb_data` holds SQLite and uploaded files. Only one instance can mount it, so deployments briefly interrupt service. Restoring a daily Render snapshot rolls back the entire disk, including newer memories. See the [deployment guide](../deploy/DEPLOY.md) for operating details.

## Repository layout

| Path | Contents |
| --- | --- |
| [js/](js/) | Timeline, layout engine, editor and data adapters |
| [css/](css/) and [assets/](assets/) | Styles, handwriting font, artwork, icons and place data |
| [pb_migrations/](pb_migrations/) | Shared PocketBase schema and access rules |
| [../deploy/pb_hooks/](../deploy/pb_hooks/) | Caching, notifications and other server hooks |
| [bot/](bot/) | Optional Telegram importer |
| [test/](test/) and [demo/](demo/) | Node tests and the static demo exporter |

Run `npm test` from `scrapbook/`. To serve the demo locally, run these commands there.

```sh
python3 demo/build.py
python3 -m http.server 8765 --directory demo/dist
```

Open [localhost:8765](http://localhost:8765/). For local PocketBase setup, accounts and the Telegram bot, see [DEVELOPMENT.md](DEVELOPMENT.md).

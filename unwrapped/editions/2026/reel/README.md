# 2026 reel

Run `python3 unwrapped/editions/2026/reel/serve.py` from the repo root for a local preview on port 8767. The server exposes the reel and fonts, and loads preview aggregates only when bound to localhost. The raw data directory and credential file have no HTTP routes.

Scroll vertically, swipe, use the arrow keys, or use the on-screen controls. The chapter picker groups scenes and records which have been viewed. Append a scene fragment such as `#rhythm` to jump directly to that scene. The data scenes read the optional ignored `../data/snapshot.json`, `../data/rhythm.json`, and `../data/travel/stats.json`.

Open `/?demo=1` for the interactive demo. It uses synthetic fixtures by default. Run with `--show-approved-demo-stats` to load the separately prepared `../data/approved-demo-stats.json` snapshot on an authenticated preview. The separate `--show-approved-demo-rhythm` flag loads only the prepared monthly aggregate file when approved for that destination. The full local snapshot and original rhythm file stay on the localhost-only route.

The Rhythm Explorer has a month selector and a draggable clock hand. The hand moves continuously and the readout uses the nearest quarter-hour bin. Use the arrow keys when the clock has focus. Recorded chapters can also include collectible cards, the nursing record, a milestone timeline, and the year receipt, depending on source coverage.

Moon Chaser converts the recorded sleep total into weeks. For the share of elapsed life, it uses the private `birthStats.birthAt` timestamp and the sleep total's cutoff (`sleep.totalAsOf` when present, otherwise the snapshot's `asOf`). The share describes time covered by the logs.

Bottle Service estimates a harp seal pup’s total nursing intake at roughly 48 L. The calculation extrapolates a mean intake of 3.7 kg/day over a typical 13-day nursing period and assumes about 1 kg/L for this comparison. [Harp seal lactation study](https://doi.org/10.1086/physzool.69.3.30164220)

The diaper stack starts with the logged total. When the snapshot specifies a home wet-diaper logging cutoff, the reel adds an estimated two wet-only diapers per weekday and 4.5 per weekend day for the complete days after that cutoff. Weekdays use assumed daycare attendance. The stack assumes a folded thickness of 0.2 inches per diaper. The diaper collectible divides the total by the calendar days from birth through the diaper snapshot date for its daily average. Its peak count and date come from the log.

The milestone scene uses the ignored `../data/finnbook-milestones.json` with `source` set to `Finnbook` and an `items` array of verified `date` and `title` values. Use the event date when the post identifies one and keep raw captions local. Mark milestones supplied directly by the family with `evidence: "family"`. These display alongside selected Finnbook milestone entries.

The media scenes accept verified counts in `photography.withPeople` (`mom`, `dad`, `babka`) and photo-only counts in `photography.byPhotographerPhotos` (`mom`, `dad`). Count a group shot once for each listed person it features with Finn. Behind the Camera uses counts reported separately in each contributor’s Google Photos Recap. Set `photography.finnVideoRuntimeSeconds` to the runtime of the verified footage featuring Finn. Leave unknown counts unset so the reel displays them as pending.

The optional `../data/finnart-gallery.json` uses `source: "FinnArt"` and a `works` array with `title`, `alt`, the recorded drawing date in `createdOn`, the thumbnail dimensions in `width` and `height`, and a local image data URL in `src`. Use only curated imports and keep image files and manifests out of Git. For an authenticated demo, include only the reviewable milestone entries and gallery thumbnails in the ignored `approved-demo-stats.json`.

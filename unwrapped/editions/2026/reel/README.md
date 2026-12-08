# 2026 reel

Run `python3 unwrapped/editions/2026/reel/serve.py` from the repo root for a local preview on port 8767. The server exposes the reel and fonts, and loads preview aggregates only when bound to localhost. The raw data directory and credential file have no HTTP routes.

Scroll vertically, swipe, use the arrow keys, or use the on-screen controls. The chapter picker groups scenes and records which have been viewed. Append a scene fragment such as `#rhythm` to jump directly to that scene. The data scenes read the optional ignored `../data/snapshot.json`, `../data/rhythm.json`, and `../data/travel/stats.json`.

Open `/?demo=1` for the interactive demo. It uses synthetic fixtures by default. Run with `--show-approved-demo-stats` to load the separately prepared `../data/approved-demo-stats.json` snapshot on an authenticated preview. The separate `--show-approved-demo-rhythm` flag loads only the prepared monthly aggregate file when approved for that destination. The full local snapshot and original rhythm file stay on the localhost-only route.

The Rhythm Explorer has a month selector and a time slider that also responds to taps on the clock. Each month has 96 quarter-hour bins. Recorded chapters can also include collectible cards, the nursing record, a milestone timeline, and the year receipt, depending on source coverage.

Bottle Service estimates a harp seal pup’s total nursing intake at roughly 48 L. The calculation extrapolates a mean intake of 3.7 kg/day over a typical 13-day nursing period and assumes about 1 kg/L for this comparison. [Harp seal lactation study](https://doi.org/10.1086/physzool.69.3.30164220)

The milestone scene uses the ignored `../data/finnbook-milestones.json` with `source` set to `Finnbook` and an `items` array of verified `date`, `title`, and `note` values. Use the event date when the post identifies one and keep raw captions local. Mark milestones supplied directly by the family with `evidence: "family"`.

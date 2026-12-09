# Finn Unwrapped design decisions

Finn Unwrapped is a private, mobile-first year-in-review. This document records the reasoning behind the current design. The project Pages remain the living specification, and the [edition inventory](editions/2026/stats_inventory.yaml) tracks approved metrics. The inventory can include metrics that are still awaiting evidence or a scene.

## How the story is told

The reel follows chapters about arrival, family and photography, adventures, food, daily rhythm, caregiving, and milestones. Grouping related scenes makes it easier to follow the story. A first-food quiz leads into food rankings, and a busiest-day clock sits alongside the broader diaper recap.

Each main scene gives the viewer something specific to discover. Travel miles get a route map because the route gives the distance context. A local-time clock makes daily rhythms easier to explore by month. Sleep quizzes work for memorable extremes, while a trend chart shows how overnight feeding changes over time. Familiar comparisons make cumulative durations, distances, and amounts easier to picture. The receipt and collectibles bring selected highlights back at the end.

The reel uses chapter-specific colors, original iridescent illustrations, and recurring background shapes that carry across adjacent scenes. Layout follows the content. The birth scene uses a letterboard, the gallery uses a pannable wall with frames sized to the artwork, and the collectibles use a browsable stack. Swipe, keyboard, and visible controls provide ways to navigate, and reduced-motion preferences limit animation. Numeric quiz choices stay sorted for easy comparison. The record-side quiz uses the natural choices for that question.

Film grain and haze belong to the scene background so text, artwork, and controls stay crisp. Collectibles also have a separate grain layer clipped to each card. The texture moves with the card as it flips or slides, giving each card a printed finish.

## How the evidence is gathered

| Source | Automated processing | Manual review |
| --- | --- | --- |
| Care logs via Finn MCP | Aggregate timestamped sleep, feeding, diaper, and pumping records at a snapshot cutoff. Normalize food labels and count distinct meals when ranking foods. | Review coverage and confirm how logging habits changed. Define what counts as a nap, an overnight feed, or active nursing. |
| TripIt calendar export | Parse trip headers, exclude cancellations, separate completed and future trips, and calculate distances from confirmed flown segments. | Verify which trips the child joined, which segments were flown, and any trips missing from the calendar. |
| Local media export | Scan a curated folder in place. Deduplicate exact file copies and read capture dates from sidecars or embedded metadata. Read video duration when the tools and metadata are available. | Review the folder’s scope, resolve questionable dates, and verify who appears, who took the media, and which footage belongs in the subject-specific runtime. |
| Finnbook and family input | Sort selected milestone entries by event date and display them in sequence. | Confirm the event date, choose milestones relevant to the story, and explicitly mark family-supplied additions. |
| FinnArt | Lay out curated thumbnails using their original proportions. | Select the artwork and confirm its titles and dates for the gallery. |

## How incomplete records are handled

- **Coverage comes with the figure.** Use the edition’s local calendar for daily and monthly groupings, account for daylight saving in rhythm calculations, and use the relevant denominator for rates and percentages. Preserve how many sessions contribute to each pumping total since a session may have volume, duration, or both. Flag missing or conflicting media dates separately from dated counts.
- **Unknown values stay visible as unknown when the scene calls for them.** Photo attribution and subject-specific runtime can appear as pending. Verified zeroes can appear as zero. A group image can count toward several people featured, while each file can have at most one credited photographer. Demo fixtures are labeled as test data.
- **Estimates are labeled where they appear.** When home diaper logging changed, the reel kept the logged baseline and estimated missing wet-only changes for complete days after the cutoff using separate weekday and weekend assumptions. The receipt carries the estimate label. The busiest-day clock uses recorded timestamps, including when several days share the peak.
- **Travel status controls inclusion.** Only completed trips count toward the completed total, and only confirmed flown segments contribute air miles. Road trips can contribute destinations. Upcoming and in-progress travel stay separate.

## Why this stack

The reel uses HTML, CSS, and native JavaScript modules for scenes, navigation, and motion. The Python standard-library preview server serves an explicit set of assets and approved data endpoints. This keeps the preview easy to run locally and avoids a frontend build step. Python also handles local import scripts, with optional media tools for additional metadata and video duration.

Edition-specific configuration, inventory, story, and theme live under `editions/`. The player, reusable interactions, and pipeline code live under `shared/`. That split keeps future editions free to choose their own sources and visual identity. The reel loads aggregate JSON snapshots so a particular review can be reproduced without querying live services.

Private inputs and generated family data stay in ignored directories, with credentials in local secret storage. The hosted preview uses sign-in and separately approved aggregates and thumbnails. The full local snapshot is available through the localhost preview. Git tracks code, documentation, and original illustrations.

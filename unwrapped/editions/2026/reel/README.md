# 2026 reel

Run `python3 unwrapped/editions/2026/reel/serve.py` from the repo root for a local preview on port 8767. The server exposes the reel and fonts, and loads preview aggregates only when bound to localhost. The raw data directory and credential file have no HTTP routes.

Start the reel and unwrap the second scene to begin autoplay. The button beside sound pauses or resumes the scene clock. Browsing within a scene pauses that clock and leaves the soundtrack alone. Quizzes wait for input. The top segments show progress through the current chapter.

Scroll vertically or use Up and Down to change scenes. Left and Right browse within a scene. The chapter picker groups scenes and records which have been viewed. Append a scene fragment such as `#rhythm` to jump directly to that scene. The data scenes read the optional ignored `../data/snapshot.json`, `../data/rhythm.json`, and `../data/travel/stats.json`.

The localhost reel adds the Top 1% reveal and exclusive message at the end of Look at Finn now when both `../assets/curated/finn_message_edit.mp4` and `finn_message_edit.vtt` are present in the curated directory. Open `#top-finn-fanns` to watch both scenes. The message tries to autoplay with the viewer’s current sound setting. If the browser blocks playback, both editions pause the scene clock and show native video controls. Tap Play on the video to resume. The optional `finn_message_poster.jpg` in that directory shows a frame before playback. For a hosted preview, transfer these three ignored files directly to its curated directory and enable `--show-approved-fann-message` only on a preview protected by authentication or an SSH tunnel. The flag enables only the message media.

To check the fallback in iPhone Simulator, open the message in a fresh Safari tab with sound enabled before the transition. When autoplay is blocked, tap the native Play icon once. Verify that the video advances from the beginning, the scene clock resumes and only one seek bar appears. Repeat with sound off and verify muted playback. Test each edition with its own approved clip before publishing. Existing invitations keep the player bundled with their approved release.

Sound starts off. The speaker control remembers the viewer’s choice. Tracks continue across adjacent scenes that share a cue. The cabin chime precedes the adventure music. Mechanical sounds and interaction cues are synthesized in the browser. Maybe plays during the Top 1% reveal, pauses for the video’s original audio, and resumes in the Finnale. The localhost server looks for the processed MP3 cues in the ignored `../assets/curated/audio/` directory. An authenticated hosted preview or SSH tunnel can serve them with `--show-approved-audio`.

| File | Placement |
| --- | --- |
| `opening.mp3` | The Happy Song from the cover through photography |
| `closing.mp3` | Maybe during the Top 1% reveal and the Finnale |
| `upside-down.mp3` or `send-me-on-my-way.mp3` | Travel and dining, following the cabin chime. Upside Down takes priority when both files are present. |
| `shushing.mp3` | Over the lullaby during Dream Dial |
| `lullabies.mp3` | From Dream Dial through the rest of the sleep chapter |
| `you-are-the-best-thing.mp3` | From the night shift at 0:02 through the final chapter until the Top 1% reveal, with a break for pumping |
| `pump-up-the-jam.mp3` | Music override during Milk in the making |
| `pump-from-22s.mp3` | Pump recording layered over the music override |

Trim Pump Up the Jam from 0:15.92 in the original music video. Export the separate pump recording from 0:22 onward. For the lullaby, start about 13 seconds into the source and reduce background noise. Strip source metadata before copying the processed files into the curated directory. Keep source recordings and the ZIP outside the checkout.

Open `/?demo=1` for the interactive demo. It uses synthetic fixtures by default. Run with `--show-approved-demo-stats` to load the separately prepared `../data/approved-demo-stats.json` snapshot on an authenticated preview. The separate `--show-approved-demo-rhythm` flag loads only the prepared monthly aggregate file when approved for that destination. The full local snapshot and original rhythm file stay on the localhost-only route.

Finn Standard Time opens with a story that reveals sleep, milk and solids, then plays the approved monthly records in order. Explore adds a month scrubber, a draggable and keyboard-operable clock hand, and optional sleep coverage details. The sleep readout uses recorded sleep minutes divided by eligible minutes for the selected quarter-hour. Marker size increases with the recorded feed count in that slot.

Finn Dining presents the total number of foods tried separately from Flavor Universe. Flavor Universe opens in Explore with the first category selected. Choose a planet or category to see foods and recorded category totals where available. Categories without verified totals show examples drawn from the food snapshot. The most-served ranking and reaction game each keep their own scenes.

Dream Dial and Moon Chaser use the private snapshot’s `sleep.lifetimeEstimateHours` and `sleep.lifetimeEstimateAsOf`. The dial compares the estimate with elapsed time from `birthStats.birthAt`; Moon Chaser also shows the longest continuous nighttime stretch when available. Generate the estimate with the Finn MCP query in `shared/pipeline/huckleberry/lifetime_sleep.sql`.

Finn’s Sleep Eras reads `../data/sleep-styles.json` locally. Use an array of groups with `title`, optional `caption`, and a `photos` array of `{src, alt, width, height, position?}` objects. Order curated photos by preference. The grid shows up to six square tiles or up to four landscape tiles, using the source dimensions to prefer landscape photos for the four-tile layout. Use private, metadata-stripped image data URLs for `src`. Use `position` for an optional crop position. To display the montage on an authorized hosted preview, add the array as `sleepStyles` to the ignored approved demo snapshot.

Flavor Universe reads the optional transparent `../assets/curated/sun-face.webp` for local previews. The opening Unwrap scene reads the optional `../assets/curated/wrapping-photo.webp` photo strip. For an authorized hosted preview, store the corresponding image data URLs under `photography.sunFace` and `photography.wrappingPhoto` in the ignored approved demo snapshot.

Bottle Service estimates a harp seal pup’s total nursing intake at roughly 48 L. The calculation extrapolates a mean intake of 3.7 kg/day over a typical 13-day nursing period and assumes about 1 kg/L for this comparison. [Harp seal lactation study](https://doi.org/10.1086/physzool.69.3.30164220)

The diaper stack starts with the logged total. When the snapshot specifies a home wet-diaper logging cutoff, the reel adds an estimated two wet-only diapers per weekday and 4.5 per weekend day for the complete days after that cutoff. Weekdays use assumed daycare attendance. The stack assumes a stacked thickness of 0.45 inches per diaper. The dome of San Francisco’s Conservatory of Flowers is nearly 60 feet tall. The diaper collectible divides the total by the calendar days from birth through the diaper snapshot date for its daily average. [Conservatory of Flowers](https://en.wikipedia.org/wiki/Conservatory_of_Flowers)

The milestone scene uses the ignored `../data/finnbook-milestones.json` with `source` set to `Finnbook` and an `items` array of verified `date` and `title` values. Use the event date when the post identifies one and keep raw captions local. Mark milestones supplied directly by the family with `evidence: "family"`. These display alongside selected Finnbook milestone entries.

The media scenes accept verified counts in `photography.withPeople` (`mom`, `dad`, `babka`) and photo-only counts in `photography.byPhotographerPhotos` (`mom`, `dad`, optional `through` cutoff date). Count a group shot once for each listed person it features with Finn. Behind the camera compares the counts reported separately in each contributor’s Google Photos Recap. Everybody loves Finn and In Focus both use the sum of those Recap counts. In Focus uses the parents’ video count from `takenByBothParents.videos`. Set `photography.finnVideoRuntimeSeconds` to the runtime of the verified footage featuring Finn. Leave unknown counts unset so the reel displays them as pending.

For both the photographed-day count and the percentage of life photographed, use the scan’s `nonDaycarePhotographedDays`. It counts dates with at least one dated photo after removing daycare-marked media. The lifetime percentage divides by the calendar days from birth through the photo scan cutoff, inclusive. Rerun older scans to obtain that field. An older `photographedDays` total includes daycare and cannot establish the adjusted total.

The scanner supplies `takenByBothParents` for the parents’ media counts and video runtime in minutes, `appearsWithFinn` for per-person photo and video counts, and `appearsWithBabka` for Babka’s photo and video counts when cat detection runs. The reel recognizes the scanner’s `me` and `adam` keys. Set `appearanceRoles` to map display roles to other analysis keys when needed. Keep excerpts and aliases in ignored `data/photo-analysis.json` for local use. The scanner summary takes precedence when it has the same fields. These figures describe their source subsets and stay separate from the overall dated export count and the Recap quiz.

The localhost reel reads `finn_and_mom.jpg`, `finn_and_dad.jpg`, `finn_and_babka.jpg`, and `finn_and_family.jpg` from the ignored `assets/curated/` directory. The authenticated demo accepts embedded thumbnails under `photography.castPhotos`, keyed by display role. Mom’s and Dad’s photos also appear on their quiz choices. The family photo appears in Everybody loves Finn.

To illustrate a milestone with a photo from its Finnbook post or a curated family asset, store an embedded thumbnail in `milestonePhotos` in the ignored `data/photo-analysis.json`. Key the map by event date (`YYYY-MM-DD`), then the exact timeline title. Use an object with `src` and `alt` if the photo needs a more specific description than the title provides. The authenticated demo uses the same map under `photography.milestonePhotos` in the approved snapshot. General portraits belong in `castPhotos`. Use `quizPhotos` for the separate Mom and Dad button images, and arrays of `{src, alt}` objects in `familyPhotos` and `offMenuPhotos` for the swipeable photo spreads. Export preview thumbnails without image metadata.

The optional `../data/finnart-gallery.json` uses `source: "FinnArt"` and a `works` array with `title`, `alt`, the recorded drawing date in `createdOn`, the thumbnail dimensions in `width` and `height`, and a local image data URL in `src`. Use only curated imports and keep image files and manifests out of Git. For an authenticated demo, include only the reviewable milestone entries and gallery thumbnails in the ignored `approved-demo-stats.json`.

# Finn Unwrapped design decisions

Finn Unwrapped is a private, mobile-first year-in-review. This document records the reasoning behind the current design. The project Pages remain the living specification, and the [edition inventory](editions/2026/stats_inventory.yaml) tracks approved metrics. The inventory can include metrics that are still awaiting evidence or a scene.

## How the story is told

The reel follows chapters about arrival, family and photography, adventures, food, daily rhythm, caregiving, and milestones. Grouping related scenes makes it easier to follow the story. A first-food quiz leads into food rankings. The demo moves the busiest camera day, first-flight destination, food variety, and busiest diaper day into collectibles. The daycare camera roll and separate feeding recap are hidden in the demo so those chapters move more quickly.

Travel miles get a route map on a cloud backdrop. The receipt and collectibles bring selected highlights back at the end. The overnight feed chart sits in the caregiving chapter and uses its coral palette.

Learning to Sleep charts the monthly median of each night’s longest continuous stretch. It uses a consistent overnight window and merges overlapping or touching records while preserving gaps. Nights without logged sleep and incomplete overnight windows stay out of the calculation. This shows how a typical long stretch changes over time. The longest nap has its own flip clock that starts slowing about three quarters of the way to the final duration.

A Day on Repeat lets viewers sweep directly around the clock by touch or mouse, with arrow keys available when the clock has focus. The hand moves continuously while the readout follows the nearest recorded quarter-hour bin. Keeping the control on the clock makes the time and the highlighted rings easier to read together.

Milk in the Making uses one switcher for recorded hours, equivalent days, and pumped volume in US gallons. The views keep time and volume easy to compare without crowding the scene. Pumped volume comes from pumping sessions. Bottle Service uses the volume logged as fed.

The reel uses chapter-specific colors, original iridescent illustrations, and recurring background shapes that carry across adjacent scenes. Layout follows the content. The birth scene uses a letterboard, the gallery uses a pannable wall with frames sized to the artwork, and the collectibles use a browsable stack. Swipe, keyboard, and visible controls provide ways to navigate, and reduced-motion preferences limit animation. Numeric quiz choices stay sorted for easy comparison. The record-side quiz uses the natural choices for that question.

Film grain and haze belong to the scene background so text, artwork, and controls stay crisp. Collectibles also have a separate grain layer clipped to each card. The texture moves with the card as it flips or slides, giving each card a printed finish.

Illustrations follow the story each scene tells. Moon Chaser uses the moon and shares the lifetime sleep estimate with Dream Dial. It also retains the longest continuous nighttime stretch. The estimate merges overlapping sleep intervals and fills periods with no entries using the median sleep fraction for the corresponding time of day in the same month, or the nearest month with coverage. Periods with recorded sleep keep their measured time. The reel labels the result as an estimate because gaps may include either sleep or awake time. Finn’s Sleep Eras groups curated family photos by pose or setting and presents each group in a short montage. The number of photos in a group reflects the selection and does not measure how often the style occurred. Bottle Service appears as a collectible with the original foil bottle. In Focus uses a vintage still camera to represent photography. Finn in Motion uses the pink movie camera, with only its two reels rotating in opposite directions. The camera stays static in reduced-motion mode. Feathered edges blend artwork from the illustration sheet into the background and hide the tile boundaries.

Behind the Camera uses photo counts reported separately by each contributor. After the viewer guesses, bars grow from a shared baseline in proportion to each count. The separate counts preserve what each account’s recap actually reported. [Google Photos Recap](https://photos.app.goo.gl/recap)

Chapter tiles crop square artwork within their bounds as the layout changes. Keeping the source proportions prevents illustrations from stretching on wider screens.

## Watching and exploring

The viewer starts the reel and unwraps the gift before timed playback begins. Watch scenes allow time to read. Explore scenes demonstrate the interaction, then hand control to the viewer on touch, click or keyboard input. Play scenes wait for a response so autoplay never guesses on anyone’s behalf. The food game reveals its score after the last choice.

A single clock drives scene changes and the active segment in the chapter progress bar. Opening Chapters or leaving the tab suspends the clock. Exploring freezes the bar and turns Pause into Resume while the music continues. Resume picks up from the viewer’s selection. The message follows the video’s own playback position.

The passive route aims for three to five minutes plus time spent answering questions. Photos and charts run in sequence. The timeline and flavor universe preview selected entries. Collectibles flips the first card to demonstrate the gesture, then shows every remaining front within the same time budget. Finn Standard Time waits for Continue after each new ring so viewers can learn the three layers before the months play through December. All entries remain available to browse. Temporary hints teach gestures, while persistent dots, markers and expand icons show what can still be done.

## How sound supports the story

Each viewing starts muted. A title-screen hint invites viewers to turn on sound, and the speaker control keeps their choice for the rest of that viewing. The approved direction is continuous chapter-level music with short cues for individual scenes. Music continues across related scenes so scrolling within a chapter does not restart the track. The Happy Song opens the reel and fades out before the travel chapter’s cabin chime. The lullaby starts at the sleep quiz and continues through the sleep chapter. The shushing recording plays over it during the quiz. The pump recording plays over a brief music change. The caregiving track starts partway into the recording and runs through the final chapter until the Top 1% reveal. Maybe starts at that reveal and resumes for the recap cards after the original video audio. Scene changes and muting stop active effects and cancel scheduled ones. The visuals, labels, captions, and quiz feedback also work with sound off.

Film and propeller sounds establish the photography and travel scenes. A pitched tone marks each planet selection, and different sounds distinguish left and right swipes in the food game. The nap clock ticks as the digits flip and slows with the animation. In the nursing quiz, the selection click and the record scratch mark separate moments, with the scratch timed to the winning record’s motion. Hours with Mom has a soft sparkle cue. A short cue marks milestone changes. Card navigation stays quiet.

The browser synthesizes the mechanical and interaction effects using Web Audio, which keeps them reusable and easy to time to interactions. The soundtrack uses separately curated music and recordings for moments that benefit from the real sound. The preview plays processed copies with matched levels and short fades. The lullaby starts about 13 seconds into the source and uses noise reduction. Pump Up the Jam starts at 0:15.92 in the original music video. The separate pump recording starts at 0:22. Source recordings and processed copies stay in private storage outside Git. The preview server serves only the curated cues, with explicit approval required for hosted playback.

## How the evidence is gathered

| Source | Automated processing | Manual review |
| --- | --- | --- |
| Care logs via Finn MCP | Aggregate timestamped sleep, feeding, diaper, and pumping records at a snapshot cutoff. Normalize food labels and count distinct meals when ranking foods. Retrieve measurements from the first growth entry on the birth day. | Review coverage and confirm how logging habits changed. Define what counts as a nap, an overnight feed, or active nursing. Confirm separately that the growth entry timestamp matches the birth time. |
| TripIt calendar export | Parse trip headers, exclude cancellations, separate completed and future trips, and calculate distances from confirmed flown segments. | Verify which trips the child joined, which segments were flown, and any trips missing from the calendar. |
| Local media export | Scan a curated folder in place. Deduplicate exact file copies and read capture dates from sidecars or embedded metadata. Read video duration when the tools and metadata are available. | Review the folder’s scope, resolve questionable dates, and verify who appears, who took the media, and which footage belongs in the subject-specific runtime. |
| Finnbook and family input | Sort selected milestone entries by event date and display them in sequence. | Confirm the event date, choose milestones relevant to the story, and explicitly mark family-supplied additions. |
| FinnArt | Lay out curated thumbnails using their original proportions. | Select the artwork and confirm its titles and dates for the gallery. |

## How incomplete records are handled

- **Coverage comes with the figure.** Use the edition’s local calendar for daily and monthly groupings, account for daylight saving in rhythm calculations, and use the relevant denominator for rates and percentages. Preserve how many sessions contribute to each pumping total since a session may have volume, duration, or both. Flag missing or conflicting media dates separately from dated counts. An opt-in local report lists date checks and relative paths for undated files, including duplicate copies. The aggregate format omits filenames.
- **Unknown values stay visible as unknown when the scene calls for them.** Photo attribution and subject-specific runtime can appear as pending. Verified zeroes can appear as zero. A group image can count toward several people featured, while each file can have at most one credited photographer. Demo fixtures are labeled as test data.
- **Estimates are labeled where they appear.** When home diaper logging changed, the reel kept the logged baseline and estimated missing wet-only changes for complete days after the cutoff using separate weekday and weekend assumptions. The receipt and daily average carry the estimate label. The diaper collectible gives one recorded peak date, its logged count, and the estimated daily average to put the peak in context.
- **Travel status controls inclusion.** Only completed trips count toward the completed total, and only confirmed flown segments contribute air miles. Road trips can contribute destinations. Upcoming and in-progress travel stay separate.

## Why this stack

The reel uses HTML, CSS, and native JavaScript modules for scenes, navigation, and motion. The Python standard-library preview server serves an explicit set of assets and approved data endpoints. This keeps the preview easy to run locally and avoids a frontend build step. Python also handles local import scripts, with optional media tools for additional metadata and video duration.

Edition-specific configuration, inventory, story, and theme live under `editions/`. The player, reusable interactions, and pipeline code live under `shared/`. That split keeps future editions free to choose their own sources and visual identity. The reel loads aggregate JSON snapshots so a particular review can be reproduced without querying live services.

Private inputs and generated family data stay in ignored directories, with credentials in local secret storage. The hosted preview uses sign-in and separately approved aggregates and thumbnails. The full local snapshot is available through the localhost preview. Git tracks code, documentation, and original illustrations.

## Design decisions — December 10–11, 2026

These entries record design intent, not verification that the implementation matches it. The living design spec contains the current plan only.

| Area | Selected direction | Alternatives not selected / deferred | Reason |
| --- | --- | --- | --- |
| Visual identity | Iridescent Wrapped Remix, Anton, Special Gothic Expanded One, DM Sans | Scrapbook styling, dominant topographic lines, Fira as display face | Match the chosen optical, hazy reference aesthetic while retaining readable labels. |
| Food variety | Flavor Universe, category planets with optional exploration | Tasting Menu, Edible Rainbow, Culinary Passport, festival lineup, expanding plate | Make variety explorable without conflating it with frequency or preference. |
| Food preference | Swipe left/right guessing game, reveal recorded verdict | Michelin guide, vinyl bangers, split-screen awards, fictional reviews, separate loved/meh montage | Make the audience participate; keep recorded preference distinct from serving frequency. |
| Daily rhythm | Circular clock with sleep intensity, milk and solids; progressive story then optional exploration | Horizontal strips, sleep-only clock, permanent mode toggle, dense simultaneous controls | Preserve the circular metaphor and all three data layers while reducing initial cognitive load. |
| Lifetime sleep | Dream Dial quiz followed by real sleeping-photo montage | Day vs Night, Sleeping Planet, Life on Vinyl, Sleep Receipt | Make the estimate a reveal and follow it with a personal payoff. |
| Sleeping montage | Group curated photos by pose or setting | Treating photo counts as sleep-style frequency; awards format not selected | Show personality without inventing rankings. Exact names and pacing remain flexible. |
| Audio | Continuous chapter-level soundtrack; isolated shushing before lullaby; duck music for real audio | Sparse isolated music, restarting on each scene, competing songs | Cohesive emotional arc; retain recognizable everyday sounds. |
| Finnale | Four share cards: food, sleep, photography, milestones, after the exclusive message | Eight chapter cards plus overall summary; other cards deferred | Prioritize the most interesting and shareable highlights; reduce scope. |

Preferred soundtrack: The Happy Song (Imogen Heap), Upside Down (Jack Johnson), familiar device lullaby, You Are the Best Thing (Ray LaMontagne), Maybe (John Legend). Alternate candidates considered: Send Me on My Way, Walking on a Dream, Best Day of My Life, Le Festin, Here Comes the Sun, Lean on Me, Under Pressure, instrumental Isn't She Lovely. Pump Up the Jam is an optional cue, not a requirement. Track versions, rights and clip boundaries remain open; no media assets belong in Git.

The four-card plan uses a real portrait per card, meaningful ranked lists where appropriate, and chronological milestones. The photobooth strip is a recommended photography-card treatment, not a locked decision. Export layout and exact stats remain implementation choices. Keep private images, personal statistics and recordings outside the repository.

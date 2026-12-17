# Finn Unwrapped

[![Finn Unwrapped 2026. A smiling, multicolored hood beside the title on a dark purple background.](editions/2026/theme/finn-unwrapped-social.png)](https://finn-unwrapped-2026.vibrantiris3.chatgpt.site)

**[Play Finn Unwrapped](https://finn-unwrapped-2026.vibrantiris3.chatgpt.site)** · [Run locally](#run-the-demo-locally)

Finn released no albums in 2026. He did have a breakout year in solid foods and a substantial body of work recorded at 3 a.m.

*Small Human, Big World* gives his first year the Spotify Wrapped treatment, complete with rankings, quizzes and an artist thank-you translated from fluent baby. The demo includes all 32 scenes with invented stats, illustrated postcards and a captioned stand-in for the family video.

[How the friends edition handles private links, viewing progress and social previews](FRIENDS.md)

## Take a spin

Choose **Start reel** and pull the corner up and left, or focus the wrapping and press Enter. Autoplay waits for quiz answers. Exploring pauses the timer while the music continues. Choose **Resume** when ready.

Swipe vertically or use ↑ ↓ to change scenes and ← → to browse within one. The top segments track chapter progress. Watch the first collectible flip itself for a hint. The player respects reduced motion.

| Jump to a chapter | What to try |
| --- | --- |
| [Hello, world](https://finn-unwrapped-2026.vibrantiris3.chatgpt.site/#hello) | Unwrap the birth announcement. |
| [Everybody loves Finn](https://finn-unwrapped-2026.vibrantiris3.chatgpt.site/#paparazzi) | Guess who took more photos. Meet the supporting cast. |
| [Little legs, big adventures](https://finn-unwrapped-2026.vibrantiris3.chatgpt.site/#travel) | Trace the flights on the map. |
| [A taste of everything](https://finn-unwrapped-2026.vibrantiris3.chatgpt.site/#first-food) | Explore Flavor Universe and swipe to guess Finn’s verdicts. |
| [Around the clock](https://finn-unwrapped-2026.vibrantiris3.chatgpt.site/#longest-sleep) | Set the Dream Dial and spin through a day of sleep and feeds. |
| [Made with love](https://finn-unwrapped-2026.vibrantiris3.chatgpt.site/#overnight) | Pick a side on the nursing record. Admire the diaper tower. |
| [Look at Finn now](https://finn-unwrapped-2026.vibrantiris3.chatgpt.site/#milestones) | Tour the gallery, flip collectibles and hear from the artist. |
| [The Finnale](https://finn-unwrapped-2026.vibrantiris3.chatgpt.site/#finnale) | Save four cards covering food, sleep, photos and firsts. |

## Look and sound

| Visual identity | Favicon |
| --- | ---: |
| The favicon borrows Finn the Human's two-eared hood from *Adventure Time*. The [social preview](editions/2026/theme/finn-unwrapped-social.png) pairs it with the slanted wordmark. | ![Finn Unwrapped hood favicon](editions/2026/theme/finn-unwrapped.svg) |

Spotify Wrapped's 2026 look inspired the spectral haze, grain and [foil illustrations](editions/2026/theme/foil.webp).

[Coral, periwinkle and acid lime](editions/2026/theme/tokens.css) mark chapters against carbon black. Anton carries the big numbers, Special Gothic Expanded One the headings and DM Sans the small print. Permanent Marker signs the nursing record.

Sound starts muted. Turn it on for Web Audio effects, from the projector whir to the slowing ticks of the nap clock. The private soundtrack runs across scenes, mixing *The Happy Song*, a recorded shush over a lullaby and a breast pump's duet with *Pump Up the Jam*. *Maybe* pauses for Finn's message and returns for the cards.

## Where the numbers come from

- **Huckleberry** supplies growth, sleep, feeding, pumping and diaper logs. Food rankings count distinct meals per ingredient. Reactions get a separate vote. Lifetime sleep and missing wet diapers are estimates.
- **TripIt** supplies itineraries. Only confirmed flights count toward great-circle miles. Road trips count toward overnight trips.
- **Google Photos** Recaps settle the camera quiz. A local export supplies dates, video lengths and appearances. Photographed days exclude daycare images and use the full birth-to-cutoff calendar as the denominator.
- **Finnbook, FinnArt and family notes** supply artwork and firsts, dated by when they happened.

## Who's in the frame?

The [local scanner](shared/pipeline/photos/summarize_takeout.py) starts with a reviewed album of Finn and removes byte-identical duplicates. It assumes Finn is present. The question is who joined him.

**Mom and Dad.** The [face matcher](shared/pipeline/photos/appearances.py) corrects photo orientation, scales the long edge to at most 1,600 pixels and uses `face_recognition` to turn each detected face into a 128-number vector. Each reference portrait must contain exactly one face.

For each face, the scanner takes the shortest Euclidean distance to each parent's reference portraits. Lower means closer. The 2026 cutoffs were **0.488 for Mom** and **0.50 for Dad**. If both qualify, the face goes unassigned. Two distinct faces can give both parents credit in one photo.

**Babka.** The [cat detector](shared/pipeline/photos/babka.py) uses pretrained models. YOLOv8n finds candidate cats at 0.25 confidence or higher. OpenCLIP ViT-B/32 encodes three to five reference photos, normalizes each vector, averages them and normalizes again. This builds a Babka signature without retraining either model.

A cat crop counts at **0.84 cosine similarity** or higher by default. If Babka is the only cat in the album, a simpler mode accepts any cat detection at 0.5 confidence. Human corrections override predictions by file hash, even after a rename.

**Video.** FFmpeg samples up to 12 frames per clip. Each subject counts once per clip, so a brief cameo can slip through.

### What to improve next time

The [detector tests](shared/pipeline/photos/test_babka.py) cover threshold boundaries, saved corrections and failed frames using simulated predictions. Accuracy on the family album remains unmeasured.

- Label a separate set of group shots, profiles, dim rooms and similar-looking cats. Measure false matches and missed appearances for each subject before changing thresholds.
- Review ambiguous faces and near-threshold cat crops. Save parent corrections by hash too.
- Sample long clips more densely around scene changes and check whether the extra frames recover enough cameos to justify the processing time.

## Technical design

Python and [SQL](shared/pipeline/) turn private exports into a fixed snapshot. The family player loads it through Finnbook's PocketBase sign-in. HTML, CSS and [native JavaScript modules](shared/scenes/) handle playback. Canvas draws maps, charts and share cards. One clock drives autoplay and progress until video takes over.

The [42 candidate stats](editions/2026/stats_inventory.yaml) ranged from favorite books to flight miles. Each needed evidence, coverage and a meaningful denominator where applicable. Monthly sleep trends earned a chart. Peak photo day fit on a collectible. A separate daycare recap slowed the story and was cut.

**Spot checks.** Overlapping sleep logs merged into a four-hour stretch. A 15-minute gap ended it. With a second six-hour night, the query returned a five-hour median. A travel fixture with a duplicate, an unflown booking and a flight after cutoff counted just one Denver–Chicago leg, 886 miles.

## Repository layout

| Inside `unwrapped/` | What lives there |
| --- | --- |
| [shared/pipeline/](shared/pipeline/) | Huckleberry queries, photo analysis and travel imports |
| [shared/scenes/](shared/scenes/) | Reusable player, gestures and charts |
| [editions/2026/](editions/2026/) | Source settings, stats inventory and storyboard |
| [editions/2026/reel/](editions/2026/reel/) · [theme/](editions/2026/theme/) | Scene order, sound cues, illustrations, fonts and colors |
| [demo/](demo/) | Static demo builder and fictional records |
| [decisions.md](decisions.md) | Design choices and alternatives considered |

## Run the demo locally

From the repository root, with Python 3 and FFmpeg installed, run

```sh
python3 unwrapped/demo/build.py
python3 -m http.server 8767 --bind 127.0.0.1 --directory unwrapped/demo/dist
```

Open [the local demo](http://127.0.0.1:8767/). The [builder](demo/build.py) uses [fictional records](demo/sample.js) and requires no account or database.

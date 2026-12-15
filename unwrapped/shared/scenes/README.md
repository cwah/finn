# Shared scene components

Keep reusable scene components independent of edition content, providers, and theme. The edition supplies copy, tokens, selected media, and verified data. Scenes with unavailable metrics should omit the value or remain outside the edition's reel.

## Playback

Each scene gets a reading time in milliseconds (`readMs`). Use `wait` for participation gates. A quiz or game marks its panel with `data-complete` and dispatches a bubbling `reel:answer` when the result is ready. Clear that attribute and send the same event to wait again on a retry.

Use `sceneTour(panel, times, index, next, hooks)` for multiple beats. Supply a duration for each beat, a function returning the current zero-based beat, and a function that moves forward one beat. Use the same rendering functions for automatic and manual steps so the viewer can resume from a selection. Avoid synthesizing clicks, which pause playback and count as user activity. A timed sequence defaults to Explore. Set `watch` for a purely presentational sequence.

Optional hooks include `start()` on scene entry, `tick(elapsedMs)` for the current beat and `running(isPlaying, elapsedMs)` for synchronizing media or animations with pause and resume.

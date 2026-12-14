export function createReelSoundtrack(paths, playCabin, playbackBlocked, resolveMedia) {
  const available = new Set(Array.isArray(paths) ? paths : []);
  const pathFor = cue => `/reel-audio/${cue}.mp3`;
  const music = new Audio();
  const overlay = new Audio();
  music.preload = overlay.preload = "none";
  overlay.volume = .88;

  let enabled = false;
  let wanted;
  let loaded;
  let activeOverlay;
  let cabinPending = false;
  let changing = false;
  let carePosition = 0;
  let finalePosition = 0;
  let gain;
  let revision = 0;
  let timer;
  let frame;

  function audible() {
    return enabled && !document.hidden;
  }

  function play(audio) {
    if (!audio.hasAttribute("src") || !audio.paused || audio.ended) return;
    const source = audio.src;
    audio.play().then(() => {
      if (audio === music && source === music.src && audible()) playbackBlocked(false);
    }, error => {
      if (audio === music && source === music.src && audible() && error.name === "NotAllowedError") {
        playbackBlocked(true);
      }
    });
  }

  function setVolume(value) {
    if (gain) gain.value = value;
    else music.volume = value;
  }

  function fade(volume, duration, done) {
    cancelAnimationFrame(frame);
    const initial = gain?.value ?? music.volume;
    if (initial === volume) {
      done?.();
      return;
    }
    const started = performance.now();
    function tick(now) {
      const progress = Math.max(0, Math.min(1, (now - started) / duration));
      setVolume(initial + (volume - initial) * progress);
      if (progress < 1) frame = requestAnimationFrame(tick);
      else done?.();
    }
    frame = requestAnimationFrame(tick);
  }

  function level() {
    if (loaded === "pump-music") return .46;
    if (loaded === "lullabies") return activeOverlay === "shushing" && overlay.hasAttribute("src") ? .45 : .9;
    return .74;
  }

  function refreshPlayback() {
    if (!audible() || changing) return;
    play(music);
    play(overlay);
  }

  function cancelTransition() {
    revision++;
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    changing = false;
  }

  function transition() {
    cancelTransition();
    const transitionRevision = revision;
    if (loaded === wanted && !cabinPending) {
      refreshPlayback();
      fade(level(), 330);
      return;
    }
    changing = true;
    async function startTrack() {
      const next = wanted;
      const path = pathFor(next);
      const url = available.has(path) ? (resolveMedia ? await resolveMedia(path) : path) : null;
      if (transitionRevision !== revision) return;
      if (next !== wanted) return transition();
      changing = false;
      if (!audible()) return;
      playbackBlocked(false);
      if (loaded !== wanted) {
        const previous = loaded;
        if (previous === "care" && wanted === "pump-music") carePosition = music.currentTime;
        if (wanted === "message") finalePosition = previous === "maybe" ? music.currentTime : 0;
        loaded = wanted;
        if (url) {
          music.src = url;
          music.loop = loaded !== "pump-music";
          if (loaded === "care") music.currentTime = previous === "pump-music" ? carePosition : 2;
          if (loaded === "maybe" && previous === "message") music.currentTime = finalePosition;
        } else {
          music.removeAttribute("src");
          music.load();
        }
      }
      setVolume(0);
      refreshPlayback();
      fade(level(), loaded === "pump-music" ? 25 : loaded === "care" ? 260 : 480);
    }

    async function finishFadeOut() {
      music.pause();
      let cabinSeconds = 0;
      if (cabinPending) {
        const stillCurrent = () => transitionRevision === revision && audible();
        cabinPending = false;
        cabinSeconds = await playCabin(stillCurrent);
        if (!stillCurrent()) return;
      }
      if (cabinSeconds) timer = setTimeout(startTrack, cabinSeconds * 1000);
      else startTrack();
    }

    if (music.paused || wanted === "message") finishFadeOut();
    else fade(0, cabinPending || wanted === "pump-music" ? 25 : 650, finishFadeOut);
  }

  function refresh() {
    if (!audible()) {
      cancelTransition();
      music.pause();
      overlay.pause();
    } else if (!changing) {
      if (loaded !== wanted || cabinPending) transition();
      else {
        refreshPlayback();
        fade(level(), 330);
      }
    }
  }

  function select(cue, options) {
    const cueChanged = cue !== wanted;
    wanted = cue;
    if (cueChanged || options.cabin) cabinPending = options.cabin;
    const overlayChanged = activeOverlay !== options.overlay;
    if (overlayChanged) {
      activeOverlay = options.overlay;
      overlay.pause();
      const path = pathFor(activeOverlay);
      if (available.has(path) && resolveMedia) {
        overlay.removeAttribute("src");
        resolveMedia(path).then(url => {
          if (url && pathFor(activeOverlay) === path) {
            overlay.src = url;
            refresh();
          }
        });
      } else if (available.has(path)) overlay.src = path;
      else {
        overlay.removeAttribute("src");
        overlay.load();
      }
    }
    if (!audible()) return;
    if (cueChanged || options.cabin) transition();
    else if (overlayChanged) refresh();
  }

  return {
    select,
    refresh,
    retry: refreshPlayback,
    connect(connectMedia) {
      if (gain) return;
      gain = connectMedia(music);
      if (gain) connectMedia(overlay);
    },
    setEnabled(value) {
      enabled = value;
      refresh();
    },
  };
}

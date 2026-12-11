export function createReelSoundtrack(paths, playCabin, playbackBlocked) {
  const available = new Set(Array.isArray(paths) ? paths : []);
  const pathFor = cue => `/reel-audio/${cue}.mp3`;
  const music = new Audio();
  const pump = new Audio();
  music.preload = pump.preload = "none";
  pump.volume = .88;
  if (available.has(pathFor("pumping"))) pump.src = pathFor("pumping");

  let enabled = false;
  let wanted;
  let loaded;
  let pumping = false;
  let cabinPending = false;
  let changing = false;
  let carePosition = 0;
  let happyPosition = 0;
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
    return ["shushing", "lullabies"].includes(loaded) ? .9 : .74;
  }

  function refreshPlayback() {
    if (!audible() || changing) return;
    play(music);
    if (pumping) play(pump);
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
    function startTrack() {
      changing = false;
      if (!audible()) return;
      playbackBlocked(false);
      if (loaded !== wanted) {
        const previous = loaded;
        if (previous === "care" && wanted === "pump-music") carePosition = music.currentTime;
        if (wanted === "message") happyPosition = previous === "opening" ? music.currentTime : 0;
        loaded = wanted;
        const path = pathFor(loaded);
        if (available.has(path)) {
          music.src = path;
          music.loop = !["shushing", "pump-music"].includes(loaded);
          if (loaded === "care") music.currentTime = previous === "pump-music" ? carePosition : 2;
          if (loaded === "opening" && previous === "message") music.currentTime = happyPosition;
        } else {
          music.removeAttribute("src");
          music.load();
        }
      }
      setVolume(0);
      refreshPlayback();
      fade(level(), loaded === "care" ? 260 : 480);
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
    else fade(0, 650, finishFadeOut);
  }

  function refresh() {
    if (!audible()) {
      cancelTransition();
      music.pause();
      pump.pause();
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
    if (pumping && !options.pumping) {
      pump.pause();
      if (pump.hasAttribute("src")) pump.currentTime = 0;
    }
    pumping = options.pumping;
    if (!audible()) return;
    if (cueChanged || options.cabin) transition();
  }

  return {
    select,
    refresh,
    retry: refreshPlayback,
    connect(connectMedia) {
      if (gain) return;
      gain = connectMedia(music);
      if (gain) connectMedia(pump);
    },
    setEnabled(value) {
      enabled = value;
      refresh();
    },
  };
}

const tau = Math.PI * 2;
const effectsLevel = .9;
const tone = cycles => Math.sin(tau * cycles);
const decay = (time, rate) => time < 0 ? 0 : Math.exp(-time * rate);

function envelope(time, duration, attack = .025, release = .06) {
  return Math.min(1, time / attack, (duration - time) / release);
}

// Original sound effects, synthesized locally without any family recordings.
const sounds = {
  cabin: {
    duration: 1.04,
    gain: .16,
    sample(time) {
      const chime = (elapsed, pitch) => {
        if (elapsed < 0) return 0;
        const strike = 1 - Math.exp(-elapsed * 190);
        return strike * (tone(pitch * elapsed) * decay(elapsed, 6) +
          .22 * tone(pitch * 2.76 * elapsed) * decay(elapsed, 16) +
          .08 * tone(pitch * 4.1 * elapsed) * decay(elapsed, 28));
      };
      return .75 * chime(time, 783.99) + .89 * chime(time - .285, 659.25) +
        .09 * (chime(time - .066, 783.99) + chime(time - .351, 659.25));
    },
  },
  film: {
    duration: 4,
    gain: .19,
    sample(time, grit, air) {
      const frame = (time * 25.5 + .18 * tone(time * .8)) % 1;
      const rattle = Math.exp(-11 * frame);
      return (.4 * air + .6 * grit * rattle + .16 * tone(92 * time)) *
        envelope(time, 4, .18, .55);
    },
  },
  propellers: {
    duration: 3.3,
    gain: .24,
    sample(time, grit, air) {
      const blades = 18 * time - .75 * time ** 2;
      const pulses = ((1 + tone(blades)) * .5) ** 4;
      const motor = .48 * tone(3 * blades) + .24 * tone(6 * blades) + .12 * tone(9 * blades);
      return (motor * (.54 + .46 * pulses) + (.75 * air + .08 * grit) * pulses) *
        envelope(time, 3.3, .65, 1.2);
    },
  },
  planet: {
    duration: .28,
    gain: .1,
    sample(time) {
      return (tone(570 * time - 180 * time ** 2) + .3 * tone(1143 * time)) *
        Math.exp(-12 * time);
    },
  },
  "swipe-left": {
    duration: .22,
    gain: .13,
    sample(time, grit, air) {
      return (.7 * air + .16 * grit + .38 * tone(320 * time - 570 * time ** 2)) *
        envelope(time, .22, .025, .12);
    },
  },
  "swipe-right": {
    duration: .29,
    gain: .13,
    sample(time, grit, air) {
      const lift = Math.max(0, time - .095);
      return (.3 * air * decay(time, 12) + .07 * grit * decay(time, 12) +
        .35 * tone(530 * time + 300 * time ** 2) * decay(time, 6) +
        .4 * tone(850 * lift) * decay(lift, 11)) * envelope(time, .29);
    },
  },
  "clock-flip": {
    duration: .075,
    gain: .18,
    sample(time, grit) {
      return (.57 * grit + .38 * tone(230 * time)) * decay(time, 115) +
        (.45 * grit + .51 * tone(153 * time)) * decay(time - .023, 92);
    },
  },
  "record-select": {
    duration: .12,
    gain: .13,
    sample(time, grit) {
      return (.42 * grit * decay(time, 88) + .48 * tone(290 * time) * decay(time, 36));
    },
  },
  "record-scratch": {
    duration: .56,
    gain: .15,
    sample(time, grit, air) {
      const drag = (1 + tone(time * 4.1)) * .5;
      const pitch = 45 * time + 1.5 * tone(4.1 * time);
      return (.65 * grit + .5 * air + .32 * tone(pitch) + .22 * tone(3 * pitch)) *
        (.22 + .78 * drag) * envelope(time, .56, .02, .13);
    },
  },
  milestone: {
    duration: .22,
    gain: .105,
    sample(time, grit) {
      return .25 * grit * decay(time, 90) + (.65 * tone(660 * time) + .24 * tone(991 * time)) *
        decay(time, 18);
    },
  },
  sparkle: {
    duration: 1.04,
    gain: .085,
    sample(time) {
      const note = (elapsed, pitch) => (tone(pitch * elapsed) + .23 * tone(pitch * 2.02 * elapsed)) *
        decay(elapsed, 10);
      return note(time, 784) + .55 * note(time - .11, 987.77) +
        .74 * note(time - .42, 1174.66) + .46 * note(time - .54, 1567.98);
    },
  },
};

export function createReelEffects() {
  let context;
  const buffers = new Map();
  const playing = new Set();
  const AudioContext = window.AudioContext || window.webkitAudioContext;

  function resume() {
    if (!AudioContext) return Promise.resolve();
    context ??= new AudioContext();
    if (context.state === "suspended" || context.state === "interrupted") {
      return context.resume().catch(() => {});
    }
    return Promise.resolve();
  }

  function play(name, { delay = 0, rate = 1 } = {}) {
    if (context?.state !== "running" || !Object.hasOwn(sounds, name)) return;
    if (!buffers.has(name)) {
      const sound = sounds[name];
      const sampleRate = 24000;
      const buffer = context.createBuffer(1, Math.ceil(sound.duration * sampleRate), sampleRate);
      const samples = buffer.getChannelData(0);
      let air = 0;
      for (let index = 0; index < samples.length; index++) {
        const time = index / sampleRate;
        const grit = Math.random() * 2 - 1;
        air += .14 * (grit - air);
        samples[index] = effectsLevel * sound.gain * sound.sample(time, grit, air) *
          envelope(time, sound.duration, .003, .013);
      }
      buffers.set(name, buffer);
    }
    return playBuffer(buffers.get(name), { delay, rate });
  }

  async function playRecording(path, stillCurrent) {
    if (!stillCurrent() || context?.state !== "running") return;
    if (!buffers.has(path)) {
      try {
        const response = await fetch(path);
        if (!response.ok) return;
        buffers.set(path, await context.decodeAudioData(await response.arrayBuffer()));
      } catch {
        return;
      }
    }
    if (stillCurrent() && context.state === "running") {
      return playBuffer(buffers.get(path), { volume: .7 });
    }
  }

  function playBuffer(buffer, { delay = 0, rate = 1, volume = 1 } = {}) {
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    const gain = context.createGain();
    gain.gain.value = volume;
    source.connect(gain).connect(context.destination);
    source.addEventListener("ended", () => {
      playing.delete(source);
      source.disconnect();
      gain.disconnect();
    }, { once: true });
    playing.add(source);
    source.start(context.currentTime + delay);
    return source.buffer.duration / rate;
  }

  function stop() {
    for (const source of playing) source.stop();
    playing.clear();
  }

  function connectMedia(media) {
    if (!context?.createMediaElementSource) return null;
    const gain = context.createGain();
    gain.gain.value = media.volume;
    context.createMediaElementSource(media).connect(gain).connect(context.destination);
    media.volume = 1;
    return gain.gain;
  }

  return { resume, play, playRecording, stop, connectMedia, get ready() { return context?.state === "running"; } };
}

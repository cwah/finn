import { photoCountBars } from "/shared/reel-charts.js";
import { heartIcon, familyPhotoTiles, interactionHint, pinnedPhotoChoices, statTiles } from "/shared/reel-interactions.js";
import { createReelEffects } from "/reel-effects.js";
import { createReelSoundtrack } from "/reel-soundtrack.js";

const foodIcons = {
  banana: "🍌", bread: "🍞", beet: "🫜", chicken: "🍗", pumpkin: "🎃", sesame: "🌱", pear: "🍐", rice: "🍚",
  carrot: "🥕", peas: "🫛", yogurt: "🥣", "greek yogurt": "🥣", cucumber: "🥒", egg: "🥚", nori: "🌿",
  tofu: "🫘", turkey: "🦃", basil: "🌿", celery: "🥬", garlic: "🧄", lemon: "🍋", onion: "🧅", sardine: "🐟",
  shrimp: "🦐", tomato: "🍅", "peanut butter": "🥜", "almond butter": "🌰", wheat: "🌾", salmon: "🐟", soybean: "🫘",
  bison: "🦬", sorghum: "🌾", apple: "🍎", coconut: "🥥", mango: "🥭", "butternut squash": "🎃",
  ginger: "🫚", cinnamon: "🌿", blueberry: "🫐", broccoli: "🥦", strawberry: "🍓", avocado: "🥑",
  corn: "🌽", mushroom: "🍄", peach: "🍑", orange: "🍊", grapes: "🍇", peanut: "🥜",
  almond: "🌰", cashew: "🌰", hazelnut: "🌰", oats: "🌾", quinoa: "🌾", "sweet potato": "🍠",
};
export const foodLabel = name => (foodIcons[name.toLowerCase()] ?? "🍽️") + " " + name[0].toUpperCase() + name.slice(1);

const reactionArt = new Map([
  ["banana", "/theme/food/banana.webp"],
  ["bread", "/theme/food/bread.webp"],
  ["cucumber", "/theme/food/cucumber.webp"],
  ["egg", "/theme/food/egg.webp"],
  ["nori", "/theme/food/nori.webp"],
  ["pumpkin", "/theme/food/pumpkin.webp"],
  ["sesame", "/theme/food/sesame.webp"],
  ["tofu", "/theme/food/tofu.webp"],
  ["turkey", "/theme/food/turkey.webp"],
]);

export function reactions(food) {
  const lovedFoods = new Set(food?.loved ?? []);
  const mehFoods = new Set(food?.meh ?? []);
  return [...new Set([...lovedFoods, ...mehFoods])]
    .filter(name => lovedFoods.has(name) !== mehFoods.has(name))
    .sort((a, b) => a.localeCompare(b))
    .map(name => {
      const [icon, ...words] = foodLabel(name).split(" ");
      return { name: words.join(" "), icon, artwork: reactionArt.get(name.toLowerCase()), loved: lovedFoods.has(name) };
    });
}

export function reelSound(paths, edition, mediaUrl) {
  const toggle = document.querySelector(".sound-toggle");
  if (!toggle) return;

  const effects = createReelEffects();
  const cabinPath = "/reel-audio/cabin.mp3";
  const entryEffects = { "finn-in-motion": "film", airtime: "propellers", "nursing-total": "sparkle" };
  const musicByChapter = {
    intro: "opening", rose: "opening", blue: "adventure", green: "adventure",
    midnight: "lullabies", burgundy: "care", violet: "care",
  };
  const musicByScene = {
    pumping: "pump-music",
    "top-finn-fanns": "maybe", "fann-message": "message", finnale: "maybe",
  };
  let enabled = false;
  let playbackBlocked = false;
  let video;
  let activeSection;
  const hint = toggle.querySelector("#sound-hint");
  let activeChapter;
  let entryEffect;
  let entryPlayed = false;
  let unlocking = Promise.resolve();
  const soundtrack = createReelSoundtrack(paths, async stillCurrent => {
    await unlocking;
    const onTravel = () => stillCurrent() && activeSection?.id === "travel";
    if (!onTravel()) return;
    if (paths.includes(cabinPath)) {
      const url = await mediaUrl(cabinPath);
      const duration = url && onTravel() && await effects.playRecording(url, onTravel);
      if (duration) return duration;
    }
    if (onTravel()) return effects.play("cabin");
  }, blocked => {
    playbackBlocked = blocked;
    updateButton();
  }, edition ? mediaUrl : null);
  soundtrack.setEnabled(enabled);

  function updateButton() {
    toggle.title = playbackBlocked ? "Play sound" : enabled ? "Sound on" : "Sound off";
    const playing = enabled && !playbackBlocked;
    toggle.setAttribute("aria-pressed", String(playing));
    hint.hidden = activeSection?.id !== "hello" || playing;
    if (hint.hidden) toggle.removeAttribute("aria-describedby");
    else toggle.setAttribute("aria-describedby", hint.id);
  }

  function playEntryEffect() {
    if (!enabled || document.hidden || !effects.ready || !entryEffect || entryPlayed) return;
    entryPlayed = true;
    effects.play(entryEffect, { delay: entryEffect === "sparkle" ? .18 : 0 });
  }

  function unlockEffects() {
    if (!enabled) return;
    if (effects.ready) soundtrack.connect(effects.connectMedia);
    else unlocking = effects.resume().then(() => {
      if (effects.ready) soundtrack.connect(effects.connectMedia);
      playEntryEffect();
    });
  }

  toggle.hidden = false;
  updateButton();
  toggle.addEventListener("click", () => {
    enabled = playbackBlocked || !enabled;
    updateButton();
    if (video) video.muted = !enabled;
    else if (enabled) {
      // WebKit can grant playback per element. Request it during the sound
      // gesture, before the private clip is fetched. Pause in the same task
      // so the message stays at its start and never plays over the intro.
      const message = document.querySelector(".fann-video-frame video");
      if (message && !message.currentSrc && !message.hasAttribute("src")) {
        message.muted = false;
        message.play().catch(() => {}); // Immediate pause normally aborts play.
        message.pause();
      }
    }
    if (enabled) {
      unlockEffects();
      playEntryEffect();
    } else effects.stop();
    soundtrack.setEnabled(enabled);
  });
  function retrySound(event) {
    if (toggle.contains(event.target)) return;
    unlockEffects();
    soundtrack.retry();
  }
  document.addEventListener("pointerup", retrySound, true);
  document.addEventListener("keydown", retrySound, true);
  document.addEventListener("click", retrySound);
  document.addEventListener("reel:effect", event => {
    if (!enabled || document.hidden || !activeSection?.contains(event.target)) return;
    const { name, ...options } = event.detail;
    effects.play(name, options);
  });
  document.addEventListener("visibilitychange", () => {
    soundtrack.refresh();
    if (document.hidden) effects.stop();
    else playEntryEffect();
  });

  return (scene, section) => {
    const chapter = section.parentElement.dataset.backdrop;
    const cabin = scene === "travel" && chapter !== activeChapter;
    activeChapter = chapter;
    activeSection = section;
    updateButton();
    effects.stop();
    entryEffect = entryEffects[scene];
    entryPlayed = false;
    video = section.querySelector("video");
    if (video) video.muted = !enabled;
    playEntryEffect();
    const cue = musicByScene[scene] ?? musicByChapter[chapter];
    // The private player fetches whole authenticated blobs. Warm the next
    // immediate cue while the preceding scene is on screen.
    if (edition && enabled) {
      if (chapter === "rose") mediaUrl(cabinPath);
      if (scene === "nursing-total") mediaUrl("/reel-audio/pump-music.mp3");
    }
    soundtrack.select(cue, {
      cabin, overlay: scene === "pumping" ? "pumping" : scene === "longest-sleep" ? "shushing" : null,
    });
  };
}

// The shared observer separately redacts diagnostics before sending them.
function playbackError(error) {
  const reason = ["Unknown", "Aborted", "Network failure", "Decode failure", "Source not supported"];
  const name = error?.name || (error?.code ? "MediaError" : "Error");
  const label = name === "MediaError" && error.code
    ? name + " " + error.code + " · " + (reason[error.code] || "Unknown") : name;
  const message = error?.message?.trim() || "The browser provided no further details.";
  return (label + " — " + message)
    .replace(/(?:blob:|https?:|file:|data:)\S+/gi, "[URL]")
    .replace(/[a-z0-9_-]{40,}(?:\.[a-z0-9_-]+)*/gi, "[redacted]").slice(0, 500);
}

export function fannMessage(mediaUrl, preloadSource = false) {
  const messageVideo = "/fann-message.mp4";
  const message = document.createElement("div");
  message.className = "fann-message";
  message.dataset.scenePlayback = "";
  message.dataset.sceneInteraction = "";
  message.innerHTML = `
    <div class="fann-video-frame">
      <video playsinline preload="none" tabindex="0" aria-label="Finn’s exclusive Fann message. Press Enter to play or pause." data-scene-interaction>
        <track kind="captions" srclang="en" label="English" default>
      </video>
      <input class="fann-seek" type="range" min="0" max="1" step="0.05" value="0" aria-label="Video playback position" disabled>
    </div>
    <div class="fann-status" role="status" hidden>
      <span></span> <button type="button" hidden>Retry video</button>
    </div>
    <div class="fann-artist">
      <span class="fann-avatar" aria-hidden="true">F</span>
      <div>
        <span class="fann-name">
          <strong>Finn</strong>
          <svg class="fann-verified" viewBox="0 0 24 24" role="img" aria-label="Verified artist">
            <path fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"
              d="M12 1 14.5 3 17.5 2.5 18.6 5.4 21.5 6.5 21 9.5 23 12 21 14.5 21.5 17.5 18.6 18.6 17.5 21.5 14.5 21 12 23 9.5 21 6.5 21.5 5.4 18.6 2.5 17.5 3 14.5 1 12 3 9.5 2.5 6.5 5.4 5.4 6.5 2.5 9.5 3Z"/>
            <path d="m7.7 12.4 2.9 2.9 5.9-6" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="square"/>
          </svg>
        </span>
        <span class="fann-artist-label">Exclusive Fann message</span></div>
      <button class="fann-heart" type="button" aria-label="Heart Finn’s message" aria-pressed="false"></button>
    </div>
    <details class="fann-errors" data-scene-interaction hidden>
      <summary>Playback details</summary>
      <div role="status" tabindex="0"></div>
    </details>
    <p class="fann-credit">Translated from fluent baby.<span hidden>Recorded exclusively for Finn Unwrapped 2026.</span></p>
  `;
  const video = message.querySelector("video");
  const captions = video.querySelector("track");
  captions.addEventListener("load", async () => {
    const measure = document.createElement("canvas").getContext("2d");
    const font = '700 75px "DM Sans"';
    await document.fonts.load(font).catch(() => {});
    measure.font = font;
    for (const cue of Array.from(captions.track.cues ?? [])) {
      // Native cue layout may keep its original line breaks after ::cue enlarges the text.
      const lines = [""];
      for (const word of cue.text.trim().split(/\s+/)) {
        const line = lines.at(-1);
        const next = line ? line + " " + word : word;
        if (line && measure.measureText(next).width > 870) lines.push(word);
        else lines[lines.length - 1] = next;
      }
      cue.text = lines.join("\n");
      cue.size = 92;
      cue.snapToLines = false;
      cue.line = 89 - lines.length * 5;
      cue.lineAlign = "end";
    }
  });
  const seek = message.querySelector(".fann-seek");
  const credit = message.querySelector(".fann-credit span");
  const heart = message.querySelector(".fann-heart");
  heart.append(heartIcon());
  let active = false;
  function updateSeek() {
    if (!Number.isFinite(video.duration) || video.duration <= 0) return;
    seek.disabled = false;
    seek.max = video.duration;
    seek.value = video.currentTime;
    seek.style.setProperty("--fann-progress", (video.currentTime / video.duration) * 100 + "%");
  }
  for (const event of ["loadedmetadata", "durationchange", "timeupdate"]) video.addEventListener(event, updateSeek);
  seek.addEventListener("input", () => {
    if (seek.disabled) return;
    video.currentTime = seek.valueAsNumber;
    updateSeek();
  });
  const status = message.querySelector(".fann-status");
  const retry = status.querySelector("button");
  const errors = message.querySelector(".fann-errors");
  const history = errors.querySelector("div");
  function reportError(stage, error) {
    const text = stage + " · " + video.currentTime.toFixed(2) + " s · " + playbackError(error);
    if (history.firstElementChild?.textContent !== text) {
      const line = document.createElement("div");
      line.textContent = text;
      history.prepend(line);
      if (history.childElementCount > 4) history.lastElementChild.remove();
    }
    errors.hidden = false;
    errors.open = true;
    history.scrollTop = 0;
  }
  video.addEventListener("playing", () => { errors.open = false; });
  let attempt = 0;
  let alternate = false;
  function showStatus(text, failed = false) {
    status.hidden = false;
    status.querySelector("span").textContent = text;
    retry.hidden = !failed;
    retry.disabled = !failed;
    message.dispatchEvent(new CustomEvent("reel:blocked", { bubbles: true, detail: "source" }));
  }
  function failed() {
    if (!active) return;
    if (!alternate) return loadClip(true);
    showStatus("Video unavailable.", true);
  }
  // iOS can reject an object URL even after displaying the separate poster.
  // Try the approved MP4 as an inline source once, then offer an explicit retry.
  async function loadClip(fallback) {
    const current = ++attempt;
    alternate = fallback;
    if (fallback) {
      message.dispatchEvent(new Event("fann:retry"));
      showStatus("Retrying video…");
    }
    let url, loadError;
    try { url = await mediaUrl(messageVideo, fallback); } catch (error) { loadError = error; }
    if (!active || current !== attempt) return;
    if (!url) {
      reportError(fallback ? "Retry" : "Load", loadError ?? new Error("No video source was available."));
      message.dispatchEvent(new CustomEvent("fann:missing", { detail: loadError }));
      return failed();
    }
    if (fallback) {
      video.controls = true;
      seek.hidden = true;
      status.hidden = true;
    }
    video.src = url;
    video.preload = "metadata";
    if (fallback) {
      video.load();
      return;
    }
    await startClip(current);
  }
  retry.addEventListener("click", () => loadClip(true));
  video.addEventListener("error", () => {
    if (!video.hasAttribute("src")) return;
    reportError(alternate ? "Retry" : "Video", video.error);
    failed();
  });
  // Give the next gesture directly to the browser. Repeating play() from
  // a custom button can leave Safari showing the same prompt after every tap.
  function useNativeControls(error) {
    if (!active || video.error || error?.name === "AbortError") return;
    reportError("Play", error);
    video.controls = true;
    seek.hidden = true;
    message.dispatchEvent(new CustomEvent("reel:blocked", { bubbles: true, detail: error }));
  }
  video.addEventListener("reel:play-error", event => useNativeControls(event.detail));
  // After switching apps WebKit can fire "playing" with a full buffer
  // while both frames and the timeline stay frozen. Re-seek in place once
  // per return, without overriding a deliberate pause or a user seek.
  let resumeCheck;
  let checkReturn = false;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      clearTimeout(resumeCheck);
      checkReturn = active && !video.ended;
    }
  });
  video.addEventListener("playing", () => {
    if (!active || !checkReturn || document.hidden) return;
    clearTimeout(resumeCheck);
    const before = video.currentTime;
    resumeCheck = setTimeout(() => {
      checkReturn = false;
      if (!active || document.hidden || video.paused || video.ended || video.error ||
          video.seeking || video.readyState < 3 || video.playbackRate <= 0 ||
          Math.abs(video.currentTime - before) > 0.1) return;
      message.dispatchEvent(new Event("fann:frozen"));
      const position = video.currentTime;
      video.pause();
      video.currentTime = position;
      video.play().catch(useNativeControls);
    }, 4500);
  });
  function toggleVideo() {
    if (video.controls || !status.hidden || !video.hasAttribute("src")) return;
    if (video.paused) video.play().catch(useNativeControls);
    else video.pause();
  }
  video.addEventListener("click", toggleVideo);
  video.addEventListener("keydown", event => {
    if (video.controls || (event.key !== "Enter" && event.key !== " ")) return;
    event.preventDefault();
    toggleVideo();
  });
  heart.addEventListener("click", () => {
    heart.setAttribute("aria-pressed", String(heart.getAttribute("aria-pressed") === "false"));
  });
  for (const [node, field, path] of [[video, "poster", "/fann-message.jpg"], [captions, "src", "/fann-message.vtt"]]) {
    Promise.resolve(mediaUrl(path)).then(url => { if (url) node[field] = url; });
  }
  if (preloadSource) video.src = messageVideo;
  message.addEventListener("reel:enter", async () => {
    active = true;
    if (!video.hasAttribute("src") || video.error || !status.hidden) return loadClip(false);
    await startClip(++attempt);
  });
  async function startClip(current) {
    video.preload = "metadata";
    // Give WebKit time to open the authenticated blob before starting it.
    if (video.readyState === 0 && !video.error) {
      await new Promise(resolve => {
        // Low Power Mode may defer metadata until play() is requested.
        const timeout = setTimeout(ready, 2000);
        function ready() {
          clearTimeout(timeout);
          video.removeEventListener("loadedmetadata", ready);
          video.removeEventListener("error", ready);
          resolve();
        }
        video.addEventListener("loadedmetadata", ready);
        video.addEventListener("error", ready);
      });
    }
    if (!active || current !== attempt || video.error) return;
    if (video.ended) video.currentTime = 0;
    if (!message.closest("[data-playing]")) return;
    try {
      await video.play();
    } catch (error) {
      if (!active || current !== attempt || error.name === "AbortError") return;
      // Safari can allow music but require a fresh gesture for this video.
      // Preserve the viewer's sound choice and the first word of the message.
      useNativeControls(error);
    }
  }
  message.addEventListener("reel:leave", () => {
    clearTimeout(resumeCheck);
    checkReturn = false;
    ++attempt;
    status.hidden = true;
    active = false;
  });
  video.addEventListener("ended", () => { credit.hidden = false; });
  video.addEventListener("play", () => { credit.hidden = true; });
  return message;
}

export function flavors(food, firstFood) {
  const knownFoods = new Set([
    firstFood, ...(food?.adventureFoods ?? []), ...(food?.mostNamedFoodsMeal?.foods ?? []),
    ...(food?.loved ?? []), ...(food?.meh ?? []), ...(food?.topFoods ?? []).map(([name]) => name),
  ].filter(Boolean).map(name => name.trim().toLowerCase()));
  const flavorCategories = [
    ["fruit", "Fruit", "🍐", "#ff968b", ["pear", "banana", "mango", "apple", "blueberry"]],
    ["vegetables", "Vegetables", "🥕", "#d0f477", ["carrot", "pumpkin", "peas", "beet", "sweet potato"]],
    ["grains", "Grains", "🌾", "#e9b875", ["bread", "rice", "sorghum", "oats", "quinoa"]],
    ["protein", "Protein", "🥚", "#a7a1fa", ["chicken", "bison", "tofu", "egg", "turkey", "black bean"]],
    ["seafood", "Seafood", "🐟", "#c5ffff", ["sardine", "shrimp", "salmon"]],
    ["nutsAndSeeds", "Nuts & seeds", "🥜", "#e8a8d7", ["sesame", "almond", "peanut butter", "hazelnut", "cashew", "chia seed"]],
    ["herbsAndSpices", "Herbs & spices", "🌿", "#e98e60", ["basil", "ginger", "allspice", "cinnamon"]],
  ].map(([key, label, icon, color, candidates]) => {
    const aggregate = food?.flavorCategories?.[key];
    return {
      label,
      icon,
      color,
      meals: aggregate?.meals,
      scale: aggregate?.scale,
      foods: (aggregate?.foods ?? food?.categoryTopFoods?.[key])?.slice(0, 8).map(([name]) => name)
        ?? candidates.filter(name => knownFoods.has(name)),
    };
  }).filter(group => group.foods.length || Number.isFinite(group.meals))
    .map(group => ({ ...group, foods: group.foods.map(foodLabel) }));
  return flavorCategories;
}

export function orderSleepEras(sleepStyles) {
  // Match earlier snapshots by their original titles and keep the story order.
  const sleepEras = [
    { title: "The tiny burrito", caption: "Freshly wrapped. Served sleepy." },
    { title: "The starfish", caption: "Tiny human. Maximum surface area." },
    { title: "The barnacle", previous: "Velcro baby", caption: "Once attached, difficult to remove." },
    { title: "The Leaning Tower of Finn", previous: "The head tilt", caption: "A marvel of sleepy engineering." },
    { title: "The stroller coaster", previous: "Frequent snoozer", caption: "What a ride. Slept through it all." },
    { title: "The downward Finn", previous: "Downward Finn", caption: "His go-to pose for achieving inner peace." },
  ];

  function sleepEra(group) {
    const name = group?.title?.toLowerCase();
    const era = sleepEras.find(item => item.title.toLowerCase() === name ||
      (item.previous && item.previous.toLowerCase() === name));
    if (!era) return group;
    const updated = { ...group, title: era.title, caption: era.caption };
    if (era.title === "The downward Finn") {
      updated.photos = group.photos?.map(photo => photo && ({
        ...photo, alt: photo.alt?.replace(/ face down,? butt up/i, ""),
      }));
    }
    return updated;
  }

  const sleepEraOrder = new Map(sleepEras.map(({ title }, index) => [title, index]));
  const sleepEraRank = group => sleepEraOrder.get(group?.title) ?? sleepEras.length;
  const orderedSleepEras = Array.isArray(sleepStyles)
    ? sleepStyles.map(sleepEra).sort((a, b) => sleepEraRank(a) - sleepEraRank(b)) : sleepStyles;
  return orderedSleepEras;
}

export function milkMetrics(gallons, hours, days, recordedSessions) {
  const decimal = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
  return [
    Number.isFinite(gallons) && {
      label: "Milk pumped", value: decimal.format(gallons),
      caption: "US gallons of milk pumped" + (recordedSessions != null
        ? " across " + decimal.format(recordedSessions) + " sessions with a recorded volume" : ""),
    },
    Number.isFinite(hours) && { label: "Hours", value: decimal.format(hours), caption: "recorded hours pumping" },
    Number.isFinite(days) && { label: "Days", value: decimal.format(days), caption: "days of pumping, back to back" },
  ].filter(Boolean);
}

export function diaperStack(diaperTotal, estimateDiapers) {
  const format = value => value.toLocaleString("en-US");
  const diaperStackFeet = Math.round(diaperTotal * 0.45 / 12);
  const diaperStackStories = Math.round(diaperStackFeet / 10);
  const diaperStackComparison = Math.abs(diaperStackFeet - 60) <= 5
    ? " feet tall, about as high as the dome of San Francisco’s Conservatory of Flowers."
    : diaperStackStories > 1
    ? " feet tall, about the height of a " + diaperStackStories + "-story building." : " feet tall.";
  return {
    id: "diaper-stack", readMs: 5000, kind: "comparison-scene diaper-stack-scene", backdrop: "conservatory",
    heading: "The diaper|stack.", value: format(diaperTotal),
    copy: (estimateDiapers ? "diapers Finn went through (estimated)." : "diapers Finn went through (recorded).") +
      " Stacked flat, they’d be roughly " + format(diaperStackFeet) + diaperStackComparison,
  };
}

export function cameraScenes(appearances, photographerCounts, castPhotos, quizPhotos) {
  const photographerNames = photographerCounts.map(([name]) => name);
  const [[mom, momCount], [dad, dadCount]] = photographerCounts;
  const photoQuizWinner = [momCount, dadCount].every(n => Number.isInteger(n) && n >= 0) && momCount !== dadCount
    ? (momCount > dadCount ? mom : dad) : null;
  const mediaCount = count => Number.isFinite(count) ? count.toLocaleString("en-US") : "Pending";
  const hasAppearanceCounts = appearances.some(({ breakdown, total }) => breakdown.length || Number.isFinite(total));
  return [
    {
      id: "in-the-frame", readMs: 5200, aliases: ["photo-company"], kind: "plate-scene photo-breakdown", heading: "In the|frame.",
      label: "The supporting cast",
      copy: hasAppearanceCounts
        ? "Photos and videos with Finn."
        : "Counts are pending review of who appears with Finn in each photo or video.",
      interaction: () => familyPhotoTiles(appearances, castPhotos),
    },
    {
      id: "behind-the-camera", aliases: ["photo-credit"], kind: photoQuizWinner ? "question photo-quiz" : "plate-scene photo-breakdown",
      heading: "Behind|the camera.",
      label: "The family camera roll",
      copy: photoQuizWinner ? "Who took more photos of Finn?" : "Photos taken by Mom and Dad.",
      quiz: photoQuizWinner ? {
        answers: photographerNames,
        correct: photoQuizWinner,
        visual: {
          ...photoCountBars(photographerCounts),
          choices: pinnedPhotoChoices(photographerNames, quizPhotos),
          hint: interactionHint("Tap your pick."),
        },
        stableFeedback: true,
      } : undefined,
      interaction: photoQuizWinner ? undefined : () => statTiles(photographerCounts.map(([name, count]) => [
        "Taken by " + name, mediaCount(count),
      ])),
    },
  ];
}

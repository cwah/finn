const BINS = 96;
const CENTER = 160;
const SLICE = 2 * Math.PI / BINS;
const ANGLE_ORIGIN = -Math.PI / 2;

function element(tag, text) {
  const item = document.createElement(tag);
  if (text != null) item.textContent = text;
  return item;
}

function button(text, action) {
  const item = element("button", text);
  item.type = "button";
  item.addEventListener("click", action);
  return item;
}

function timeLabel(index) {
  const hour = Math.floor(index / 4);
  const minute = String(index % 4 * 15).padStart(2, "0");
  return (hour % 12 || 12) + ":" + minute + (hour < 12 ? " AM" : " PM");
}

function drawClock(canvas, bins, hand, lanes, feedMax, newestOpacity = 1) {
  const context = canvas.getContext("2d");
  const opacity = lane => lane === lanes ? newestOpacity : 1;
  context.setTransform(2, 0, 0, 2, 0, 0);
  context.clearRect(0, 0, CENTER * 2, CENTER * 2);

  for (const [index, [radius, color]] of [[105, "#322638"], [84, "#52313f"], [65, "#344333"]].slice(0, lanes).entries()) {
    context.globalAlpha = opacity(index + 1);
    context.beginPath();
    context.arc(CENTER, CENTER, radius, 0, 2 * Math.PI);
    context.lineWidth = radius === 105 ? 19 : 1;
    context.strokeStyle = color;
    context.stroke();
  }

  bins.forEach((bin, index) => {
    const angle = ANGLE_ORIGIN + index * SLICE;
    const coverage = bin.eligibleMinutes ?? bin.observedDays;
    const asleep = bin.recordedSleepMinutes ?? bin.sleepDays;
    const fraction = coverage ? Math.min(asleep / coverage, 1) : 0;
    context.globalAlpha = opacity(1);
    context.beginPath();
    context.arc(CENTER, CENTER, 105, angle - SLICE / 2 + .004, angle + SLICE / 2 - .004);
    context.lineWidth = 19;
    context.strokeStyle = coverage ? "hsl(" + (285 - 105 * fraction) + " 65% " + (14 + 72 * fraction) + "%)" : "#504658";
    context.stroke();
    if (!coverage) {
      context.beginPath();
      context.arc(CENTER, CENTER, 105, angle - .009, angle + .009);
      context.lineWidth = 5;
      context.strokeStyle = "#b9b0c4";
      context.stroke();
    }

    if (lanes >= 2 && bin.milk > 0) {
      context.globalAlpha = opacity(2);
      const size = 1.1 + 1.7 * Math.sqrt(bin.milk / feedMax.milk);
      context.beginPath();
      context.arc(CENTER + Math.cos(angle) * 84, CENTER + Math.sin(angle) * 84, size, 0, 2 * Math.PI);
      context.fillStyle = "#ff968b";
      context.fill();
    }
    if (lanes >= 3 && bin.solids > 0) {
      context.globalAlpha = opacity(3);
      const size = 2 + 2.4 * Math.sqrt(bin.solids / feedMax.solids);
      context.fillStyle = "#d0f477";
      context.fillRect(CENTER + Math.cos(angle) * 65 - size / 2, CENTER + Math.sin(angle) * 65 - size / 2, size, size);
    }
  });

  context.globalAlpha = 1;
  if (hand !== null) {
    const angle = ANGLE_ORIGIN + hand * SLICE;
    context.beginPath();
    context.moveTo(CENTER + Math.cos(angle) * 54, CENTER + Math.sin(angle) * 54);
    context.lineTo(CENTER + Math.cos(angle) * 123, CENTER + Math.sin(angle) * 123);
    context.lineWidth = 2;
    context.strokeStyle = "#fff9ec";
    context.stroke();
  }

  context.fillStyle = "#f5f0e8";
  context.font = "600 10px sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  for (const [text, x, y] of [["MIDNIGHT", 160, 27], ["6 AM", 298, 160], ["NOON", 160, 294], ["6 PM", 22, 160]]) {
    context.fillText(text, x, y);
  }
}

function continueReel(panel) {
  panel.dispatchEvent(new Event("reel:continue", { bubbles: true }));
}

export function rhythmExplorer(months, { demo = false } = {}) {
  const panel = element("div");
  panel.className = "rhythm-panel";
  panel.dataset.sceneInteraction = "";
  panel.dataset.scenePlayback = "";
  const clock = element("div");
  clock.className = "rhythm-clock";
  const chart = element("canvas");
  chart.width = chart.height = CENTER * 4;
  const face = element("div");
  face.className = "rhythm-face";
  face.setAttribute("aria-hidden", "true");
  const timeValue = element("strong");
  const faceLabel = element("small");
  face.append(timeValue, faceLabel);
  clock.append(chart, face);

  const legend = element("ul");
  legend.className = "rhythm-legend";
  const keys = [
    ["sleep", "Sleep"], ["milk", "Milk feeds"], ["solids", "Solids"], ["missing", "No sleep coverage"],
  ].map(([kind, label]) => {
    const item = element("li", label);
    item.dataset.ring = kind;
    legend.append(item);
    return item;
  });

  const narrative = element("p");
  narrative.className = "rhythm-narrative";
  const storyActions = element("div");
  storyActions.className = "story-actions rhythm-story-actions";
  const nextStep = button("Continue", advance);
  const pause = button("Pause", () => {
    paused = !paused;
    updateStoryControls();
    schedule();
  });
  const skip = button("Skip to the end", finish);
  const continueStory = button("Continue story", () => continueReel(panel));
  const exploreButton = button("Explore Finn’s daily rhythm", explore);
  const replay = button("Replay", () => {
    mode = "story";
    step = 0;
    paused = false;
    fadeElapsed = 0;
    render();
    (reducedMotion.matches ? nextStep : pause).focus({ preventScroll: true });
    schedule();
  });
  nextStep.className = continueStory.className = "story-primary";
  storyActions.append(nextStep, pause, skip, continueStory, exploreButton, replay);

  const exploration = element("div");
  exploration.className = "rhythm-exploration";
  const scrubberLabel = element("label");
  const monthValue = element("strong");
  const month = element("input");
  month.type = "range";
  month.min = "0";
  month.max = String(months.length - 1);
  month.setAttribute("aria-label", "Month");
  scrubberLabel.append(monthValue, month);
  const readout = element("output");
  readout.className = "rhythm-readout";
  readout.setAttribute("aria-live", "polite");
  const coverageDetails = element("details");
  coverageDetails.className = "rhythm-coverage";
  const coverageCopy = element("p");
  coverageDetails.append(element("summary", "How to read the clock"), coverageCopy);
  const done = button("Done exploring", () => {
    finish();
    exploreButton.focus({ preventScroll: true });
  });
  done.className = "story-secondary";
  const exploreActions = element("div");
  exploreActions.className = "rhythm-explore-actions";
  exploreActions.append(coverageDetails, done);
  exploration.append(scrubberLabel, readout, exploreActions);
  const storyPanel = element("div");
  storyPanel.className = "rhythm-story";
  storyPanel.append(narrative, storyActions);
  const modeSlot = element("div");
  modeSlot.className = "rhythm-mode-slot";
  modeSlot.append(storyPanel, exploration);

  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const firstSleep = Math.max(0, months.findIndex(entry => entry.bins.some(bin => (bin.eligibleMinutes ?? bin.observedDays) > 0)));
  const firstSolids = months.findIndex(entry => entry.bins.some(bin => bin.solids > 0));
  const feedMax = {
    milk: Math.max(1, ...months.flatMap(entry => entry.bins.map(bin => bin.milk))),
    solids: Math.max(1, ...months.flatMap(entry => entry.bins.map(bin => bin.solids))),
  };
  const beats = [
    { index: firstSleep, lanes: 1, copy: "Finn slept. Brighter cyan means more time asleep." },
    { index: firstSleep, lanes: 2, copy: "Finn drank. Coral dots show recorded milk feeds." },
    { index: firstSolids < 0 ? firstSleep : firstSolids, lanes: 3,
      copy: firstSolids < 0 ? "The lime ring is for solids." : "Finn dined. Lime squares show recorded solids." },
    ...months.map((entry, index) => ({ index, lanes: 3, copy: "Look how Finn’s days changed." })),
  ];
  const last = months.length - 1;
  const monthDelay = 1450;
  const fadeDuration = 1700;
  let mode = "story";
  let step = 0;
  let selectedMonth = last;
  let selectedBin = 24;
  let hand = selectedBin;
  let pointerId = null;
  let pendingHand = hand;
  let frame = 0;
  let timer;
  let active = false;
  let paused = false;
  let fadeElapsed = 0;
  let fadeFrame = 0;

  panel.append(clock, legend, modeSlot);

  function laneOpacity() {
    return mode === "story" && step < 3 && !reducedMotion.matches ? fadeElapsed / fadeDuration : 1;
  }

  function updateStoryControls() {
    const story = mode === "story";
    const ready = laneOpacity() === 1;
    nextStep.hidden = !story || !(reducedMotion.matches || (step < 3 && ready));
    pause.hidden = !story || reducedMotion.matches || (step < 3 && ready);
    pause.textContent = paused ? "Resume" : "Pause";
  }

  function render() {
    const exploring = mode === "explore";
    const story = mode === "story";
    const end = mode === "end";
    const beat = story ? beats[step] : { index: exploring ? selectedMonth : last, lanes: 3 };
    const entry = months[beat.index];
    panel.dataset.mode = mode;
    panel.dataset.lanes = beat.lanes;
    panel.dataset.month = entry.name;
    exploration.inert = !exploring;
    storyPanel.inert = exploring;
    updateStoryControls();
    skip.hidden = !story;
    continueStory.hidden = exploreButton.hidden = replay.hidden = !end;
    keys[1].inert = beat.lanes < 2;
    keys[2].inert = beat.lanes < 3;
    narrative.textContent = story ? beat.copy : "Finn’s days in one spin. Want a closer look?";
    chart.tabIndex = exploring ? 0 : -1;
    chart.setAttribute("role", exploring ? "slider" : "img");
    chart.setAttribute("aria-label", exploring ? "Time of day on a 24-hour clock" : entry.name + " daily rhythm");
    timeValue.textContent = exploring ? timeLabel(selectedBin) : entry.name;
    faceLabel.textContent = exploring ? entry.name : "24 hours";
    monthValue.textContent = months[selectedMonth].name;
    if (exploring) {
      chart.setAttribute("aria-valuemin", "0");
      chart.setAttribute("aria-valuemax", String(BINS - 1));
      month.value = selectedMonth;
      month.setAttribute("aria-valuetext", entry.name);
      updateReadout();
    } else {
      for (const attribute of ["aria-valuemin", "aria-valuemax", "aria-valuenow", "aria-valuetext"]) chart.removeAttribute(attribute);
    }
    drawClock(chart, entry.bins, exploring ? hand : null, beat.lanes, feedMax, laneOpacity());
  }

  function updateReadout() {
    const bin = months[selectedMonth].bins[selectedBin];
    const label = timeLabel(selectedBin);
    chart.setAttribute("aria-valuetext", label);
    chart.setAttribute("aria-valuenow", String(selectedBin));
    timeValue.textContent = label;
    const total = demo ? bin.observedDays : bin.eligibleMinutes;
    const asleep = demo ? bin.sleepDays : bin.recordedSleepMinutes;
    const sleep = total ? Math.round(Math.min(asleep / total, 1) * 100) + "% of covered time asleep" : "No sleep coverage";
    readout.textContent = label + " · " + sleep + " · " + bin.milk + " milk · " + bin.solids + " solids";
    const detail = total
      ? (demo ? bin.sleepDays + " of " + bin.observedDays + " sample days asleep."
        : Math.round(asleep) + " of " + Math.round(total) + " min asleep across " + bin.eligibleDays + " covered days.")
      : "No sleep recordings cover this slot.";
    coverageCopy.textContent = detail + " Larger dots and squares mean more feeds recorded in the same 15-minute slot across the month.";
  }

  function stopPlayback() {
    clearTimeout(timer);
    cancelAnimationFrame(fadeFrame);
  }
  function schedule() {
    stopPlayback();
    if (!active || mode !== "story" || paused || reducedMotion.matches) return;
    if (step >= 3) {
      timer = setTimeout(advance, monthDelay);
    } else if (fadeElapsed < fadeDuration) {
      const beat = beats[step];
      let start;
      function fade(now) {
        start ??= now - fadeElapsed;
        fadeElapsed = Math.min(fadeDuration, now - start);
        drawClock(chart, months[beat.index].bins, null, beat.lanes, feedMax, laneOpacity());
        if (fadeElapsed < fadeDuration) {
          fadeFrame = requestAnimationFrame(fade);
        } else {
          const usedPause = document.activeElement === pause;
          updateStoryControls();
          if (usedPause) nextStep.focus({ preventScroll: true });
        }
      }
      fadeFrame = requestAnimationFrame(fade);
    }
  }
  function advance() {
    const restoreFocus = document.activeElement === nextStep;
    if (++step >= beats.length) {
      finish();
      return;
    }
    paused = false;
    fadeElapsed = 0;
    render();
    if (restoreFocus && nextStep.hidden) pause.focus({ preventScroll: true });
    schedule();
  }
  function finish() {
    stopPlayback();
    const restoreFocus = storyActions.contains(document.activeElement);
    mode = "end";
    render();
    if (restoreFocus) continueStory.focus({ preventScroll: true });
  }
  function explore() {
    mode = "explore";
    selectedMonth = last;
    render();
    month.focus({ preventScroll: true });
  }
  panel.addEventListener("reel:enter", () => { active = true; schedule(); });
  panel.addEventListener("reel:leave", () => { active = false; stopPlayback(); });
  reducedMotion.addEventListener("change", () => { render(); schedule(); });
  month.addEventListener("input", () => { selectedMonth = Number(month.value); render(); });

  function clockPoint(event) {
    const rect = chart.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    return { radius: Math.hypot(x, y), position: ((Math.atan2(y, x) - ANGLE_ORIGIN) / SLICE + BINS) % BINS };
  }
  function moveHand(position) {
    pendingHand = position;
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (mode !== "explore") return;
      hand = pendingHand;
      const bin = Math.round(hand) % BINS;
      if (selectedBin !== bin) {
        selectedBin = bin;
        updateReadout();
      }
      drawClock(chart, months[selectedMonth].bins, hand, 3, feedMax);
    });
  }

  chart.addEventListener("pointerdown", event => {
    if (mode !== "explore" || !event.isPrimary || event.button !== 0) return;
    const { radius, position } = clockPoint(event);
    if (radius < 0.15 || radius > 0.41) return;
    pointerId = event.pointerId;
    chart.setPointerCapture(pointerId);
    chart.classList.add("sweeping");
    moveHand(position);
  });
  chart.addEventListener("pointermove", event => {
    if (event.pointerId !== pointerId) return;
    const { radius, position } = clockPoint(event);
    if (radius >= .1) moveHand(position);
  });
  chart.addEventListener("lostpointercapture", () => {
    pointerId = null;
    chart.classList.remove("sweeping");
  });
  chart.addEventListener("keydown", event => {
    if (mode !== "explore") return;
    const moves = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -4, PageUp: 4,
      Home: -BINS, End: BINS };
    if (!Object.hasOwn(moves, event.key)) return;
    event.preventDefault();
    selectedBin = Math.max(0, Math.min(BINS - 1, selectedBin + moves[event.key]));
    hand = selectedBin;
    render();
  });
  render();
  return panel;
}

export function collectibleCarousel(cards, year) {
  const panel = element("div");
  panel.className = "collectibles";
  panel.dataset.sceneInteraction = "";
  let selected = 0;
  let flipped = false;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const stack = element("div");
  stack.className = "collectible-stack";
  stack.dataset.layered = String(cards.length > 1);

  const card = element("div");
  card.className = "collectible-card";
  card.tabIndex = 0;
  card.setAttribute("role", "button");
  const artwork = element("div");
  artwork.className = "collectible-art";
  artwork.setAttribute("aria-hidden", "true");
  const name = element("p");
  name.className = "collectible-name";
  const body = element("p");
  body.className = "collectible-body";
  card.append(artwork, name, body);
  if (year != null) {
    const edition = element("span", year);
    edition.className = "collectible-year";
    card.append(edition);
  }
  const status = element("p");
  status.className = "collectible-status";
  status.setAttribute("role", "status");

  const controls = element("div");
  controls.className = "collectible-controls";
  const previous = button("Previous card", () => move(-1));
  const flip = button("Flip card", flipCard);
  function flipCard() {
    const outgoing = takeCurrentCard();
    flipped = !flipped;
    update();
    if (outgoing) {
      animateOutgoing(outgoing, [
        { transform: "rotateY(0deg)" },
        { transform: "rotateY(90deg)" },
      ], { duration: 170, easing: "ease-in" });
      card.animate([
        { transform: "rotateY(-90deg)" },
        { transform: "rotateY(0deg)" },
      ], { duration: 200, delay: 170, fill: "backwards", easing: "ease-out" });
    }
  }
  flip.setAttribute("aria-pressed", "false");
  const next = button("Next card", () => move(1));
  controls.append(previous, flip, next);
  previous.disabled = next.disabled = cards.length < 2;
  stack.append(card);
  panel.append(stack, controls, status);
  card.addEventListener("click", flipCard);
  card.addEventListener("keydown", event => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    flipCard();
  });
  if (cards.length > 1) {
    horizontalDrag(card, {
      move: dx => card.style.setProperty("--collectible-drag", dx + "px"),
      release: dx => {
        card.style.removeProperty("--collectible-drag");
        if (!dx) return;
        move(-Math.sign(dx), dx);
      },
    });
    horizontalWheel(stack, move);
  }

  function takeCurrentCard() {
    stack.querySelector(".collectible-outgoing")?.remove();
    card.getAnimations().forEach(animation => animation.cancel());
    if (reducedMotion.matches) return null;
    const outgoing = card.cloneNode(true);
    outgoing.classList.add("collectible-outgoing");
    outgoing.setAttribute("aria-hidden", "true");
    outgoing.removeAttribute("tabindex");
    stack.append(outgoing);
    return outgoing;
  }

  function animateOutgoing(outgoing, frames, options) {
    const animation = outgoing.animate(frames, options);
    animation.onfinish = () => outgoing.remove();
  }

  function move(offset, dx = 0) {
    const outgoing = takeCurrentCard();
    selected = (selected + offset + cards.length) % cards.length;
    flipped = false;
    update();
    if (outgoing) {
      animateOutgoing(outgoing, [
        { transform: `translateX(${dx}px) rotate(0)`, opacity: 1 },
        { transform: `translateX(${offset * -49}%) rotate(${offset * -13}deg)`, opacity: 0 },
      ], { duration: 320, easing: "ease-in" });
      card.animate([
        { transform: `translateX(${offset * 12}px) translateY(10px) rotate(${offset * 4}deg) scale(.96)` },
        { transform: "none" },
      ], { duration: 330, easing: "ease-out" });
    }
  }

  function update() {
    const current = cards[selected];
    card.dataset.scene = current.art;
    card.classList.toggle("flipped", flipped);
    flip.setAttribute("aria-pressed", String(flipped));
    card.setAttribute("aria-pressed", String(flipped));
    card.setAttribute("aria-label", current.title + ", flip card");
    name.textContent = current.title;
    body.textContent = flipped ? current.detail : current.caption;
    status.textContent = "Card " + (selected + 1) + " of " + cards.length;
  }
  update();
  return panel;
}

function sequenceControls(panel, count, label, interval, render) {
  panel.dataset.sceneInteraction = "";
  let index = 0;
  let timer;
  let started = false;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const controls = element("div");
  controls.className = "collectible-controls";
  const previous = button("Previous", () => { pause(); show(index - 1); });
  const play = button("Play " + label, () => {
    if (timer) pause();
    else {
      if (index === count - 1) show(0);
      start();
    }
  });
  const next = button("Next", () => { pause(); show(index + 1); });
  controls.append(previous, play, next);

  function show(position) {
    index = Math.max(0, Math.min(position, count - 1));
    render(index, !reducedMotion.matches);
    previous.disabled = index === 0;
    next.disabled = index === count - 1;
    if (next.disabled) pause();
  }

  function start() {
    started = true;
    timer = setInterval(() => show(index + 1), interval);
    play.textContent = "Pause " + label;
  }

  function pause() {
    clearInterval(timer);
    timer = undefined;
    play.textContent = index === count - 1 ? "Replay " + label : "Play " + label;
  }

  show(0);
  if (count > 1) {
    new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio < 0.85) pause();
      else if (!started && !reducedMotion.matches) start();
    }, { threshold: 0.85 }).observe(panel);
    reducedMotion.addEventListener("change", () => { if (reducedMotion.matches) pause(); });
  } else {
    controls.hidden = true;
  }
  return controls;
}

function flipClock() {
  const clock = element("div");
  clock.className = "flip-clock";
  clock.setAttribute("aria-hidden", "true");
  const tiles = Array.from({ length: 4 }, () => {
    const tile = element("span");
    tile.className = "flip-digit";
    return tile;
  });
  clock.append(tiles[0], tiles[1], element("span", ":"), tiles[2], tiles[3]);
  function show(hours, minutes, animate) {
    const digits = String(hours).padStart(2, "0") + String(minutes).padStart(2, "0");
    tiles.forEach((tile, offset) => {
      const before = tile.dataset.digit;
      const digit = digits[offset];
      if (digit === before) return;
      tile.dataset.digit = digit;
      const face = element("span", digit);
      face.className = "flip-face";
      tile.replaceChildren(face);
      if (animate && before !== undefined) {
        for (const [name, value] of [["flip-old-bottom", before], ["flip-away", before], ["flip-in", digit]]) {
          const flap = element("span", value);
          flap.className = "flip-face " + name;
          tile.append(flap);
          flap.addEventListener("animationend", () => flap.remove(), { once: true });
        }
      }
    });
  }
  return { clock, show };
}

export function napFlipClock(total, date) {
  const panel = element("div");
  panel.className = "nap-clock";
  const { clock, show } = flipClock();
  const status = element("p");
  status.className = "nap-clock-status";
  status.setAttribute("role", "status");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const slowAt = Math.min(total - 1, Math.round(total * .75));
  const fastStep = Math.max(1, Math.ceil(slowAt / 15));
  let minutes = 0;
  let timer;
  let visible = false;
  panel.append(clock, status);

  function render(animate) {
    const hours = Math.floor(minutes / 60);
    const remainder = minutes % 60;
    show(hours, remainder, animate);
    status.textContent = minutes === total
      ? hours + (hours === 1 ? " hour " : " hours ") + remainder + (remainder === 1 ? " minute" : " minutes") +
        (date ? " · " + date : "")
      : "Hours and minutes";
  }

  function pause() {
    clearTimeout(timer);
    timer = undefined;
  }

  function tick() {
    const slowing = Math.max(0, (minutes - slowAt) / (total - slowAt));
    minutes = minutes < slowAt ? Math.min(slowAt, minutes + fastStep)
      : Math.min(total, minutes + Math.max(1, Math.round(fastStep * (1 - slowing))));
    const progress = Math.max(0, (minutes - slowAt) / (total - slowAt));
    const pace = Math.round(85 + 570 * progress ** 2);
    clock.style.setProperty("--flip-half", Math.floor(pace * .4) + "ms");
    render(true);
    if (minutes === total) pause();
    else timer = setTimeout(tick, pace);
  }

  function updatePlayback() {
    if (!visible || motion.matches || minutes === total) pause();
    else if (timer === undefined) timer = setTimeout(tick, 200);
  }

  function setMotion() {
    if (motion.matches) {
      minutes = total;
    }
    render(false);
    updatePlayback();
  }
  setMotion();
  motion.addEventListener("change", setMotion);
  new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio >= .85;
    updatePlayback();
  }, { threshold: .85 }).observe(panel);
  return panel;
}

export function milestoneTimeline(milestones, formatDate, photos) {
  const panel = element("div");
  panel.className = "milestone-panel";
  const route = element("div");
  route.className = "milestone-route";
  route.setAttribute("aria-hidden", "true");
  const path = element("div");
  path.className = "milestone-path";
  const dates = milestones.map(item => Date.parse(item.date));
  const span = dates.at(-1) - dates[0] || 1;
  const markers = dates.map(date => {
    const marker = element("i");
    marker.style.left = (date - dates[0]) / span * 100 + "%";
    path.append(marker);
    return marker;
  });
  const endpoints = element("div");
  endpoints.className = "milestone-endpoints";
  endpoints.append(element("span", formatDate(milestones[0].date)), element("span", formatDate(milestones.at(-1).date)));
  route.append(path, endpoints);
  const viewport = element("div");
  viewport.className = "milestone-viewport";
  const timeline = element("ol");
  timeline.className = "milestone-timeline";
  const rows = milestones.map(({ date, title }) => {
    const row = element("li");
    const stamp = element("time", formatDate(date));
    stamp.dateTime = date;
    const heading = element("div");
    heading.append(stamp, element("h3", title));
    row.append(heading);
    const image = photos?.[date]?.[title];
    const photo = photoFrame(image?.src ?? image, image?.alt ?? title, "milestone-photo");
    if (photo) {
      row.classList.add("with-photo");
      if (image.caption) photo.append(element("small", image.caption));
      row.append(photo);
    }
    timeline.append(row);
    return row;
  });
  viewport.append(timeline);
  const status = element("p");
  status.className = "milestone-status";
  status.setAttribute("role", "status");
  const controls = sequenceControls(panel, rows.length, "timeline", 2700, index => {
    path.style.setProperty("--progress", (dates[index] - dates[0]) / span * 100 + "%");
    markers.forEach((marker, offset) => {
      marker.classList.toggle("reached", offset <= index);
      marker.classList.toggle("current", offset === index);
    });
    rows.forEach((row, offset) => row.setAttribute("aria-hidden", String(offset !== index)));
    status.textContent = "Milestone " + (index + 1) + " of " + rows.length;
  });
  panel.append(route, viewport, controls, status);
  return panel;
}

export function artworkGallery(works, formatDate) {
  const panel = element("div");
  panel.className = "artwork-gallery";
  panel.dataset.sceneInteraction = "";
  const hint = element("p", "Drag to explore. Tap a frame for a closer look.");
  hint.className = "artwork-hint";
  const viewport = element("div");
  viewport.className = "artwork-viewport";
  viewport.tabIndex = 0;
  viewport.setAttribute("role", "group");
  viewport.setAttribute("aria-label", "Artwork wall. Use arrow keys to pan.");
  const wall = element("div");
  wall.className = "artwork-wall";
  viewport.append(wall);

  const dialog = element("dialog");
  dialog.className = "artwork-viewer";
  dialog.setAttribute("aria-labelledby", "artwork-viewer-title");
  const close = button("Close artwork", () => dialog.close());
  close.autofocus = true;
  const image = element("img");
  const title = element("h3");
  title.id = "artwork-viewer-title";
  const date = element("time");
  dialog.append(close, image, title, date);
  dialog.addEventListener("click", event => { if (event.target === dialog) dialog.close(); });

  const finishes = ["brass", "ebony", "oak", "pearl", "rose"];
  function fitRow(row) {
    row.style.gridTemplateColumns = [...row.children].map(frame =>
      "minmax(0, " + frame.style.getPropertyValue("--artwork-ratio") + "fr)"
    ).join(" ");
  }

  const frames = works.map((work, index) => {
    const frame = button("", () => {
      image.src = work.src;
      image.alt = work.alt;
      title.textContent = work.title;
      date.hidden = !work.createdOn;
      if (work.createdOn) {
        date.dateTime = work.createdOn;
        date.textContent = formatDate(work.createdOn);
      }
      dialog.showModal();
    });
    frame.className = "artwork-frame";
    frame.dataset.finish = finishes[index % finishes.length];
    frame.setAttribute("aria-label", work.title);
    const thumbnail = element("img");
    const hasSize = work.width > 0 && work.height > 0;
    frame.style.setProperty("--artwork-ratio", hasSize ? work.width / work.height : 1);
    if (!hasSize) {
      thumbnail.addEventListener("load", () => {
        frame.style.setProperty("--artwork-ratio", thumbnail.naturalWidth / thumbnail.naturalHeight);
        fitRow(frame.parentElement);
      }, { once: true });
    }
    thumbnail.src = work.src;
    thumbnail.alt = "";
    thumbnail.draggable = false;
    frame.append(thumbnail);
    return frame;
  });
  const rowCount = Math.ceil(frames.length / 4);
  for (let index = 0; index < rowCount; index += 1) {
    const row = element("div");
    row.className = "artwork-row";
    const start = Math.round(index * frames.length / rowCount);
    const end = Math.round((index + 1) * frames.length / rowCount);
    row.append(...frames.slice(start, end));
    fitRow(row);
    wall.append(row);
  }

  let drag;
  let suppressClick = false;
  viewport.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0) return;
    suppressClick = false;
    drag = {
      id: event.pointerId, x: event.clientX, y: event.clientY,
      left: viewport.scrollLeft, top: viewport.scrollTop, moved: false,
    };
  });
  viewport.addEventListener("pointermove", event => {
    if (drag?.id !== event.pointerId) return;
    const x = event.clientX - drag.x;
    const y = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(x, y) < 6) return;
    if (!drag.moved) {
      drag.moved = true;
      suppressClick = true;
      viewport.setPointerCapture(event.pointerId);
      viewport.classList.add("dragging");
    }
    viewport.scrollLeft = drag.left - x;
    viewport.scrollTop = drag.top - y;
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    viewport.addEventListener(type, event => {
      if (drag?.id !== event.pointerId) return;
      if (type === "lostpointercapture" && event.target !== viewport) return;
      drag = undefined;
      viewport.classList.remove("dragging");
    });
  }
  viewport.addEventListener("click", event => {
    if (!suppressClick || event.detail === 0) return;
    event.stopPropagation();
    suppressClick = false;
  }, true);
  viewport.addEventListener("keydown", event => {
    const arrows = { ArrowLeft: [-100, 0], ArrowRight: [100, 0], ArrowUp: [0, -100], ArrowDown: [0, 100] };
    const distance = arrows[event.key];
    if (!distance) return;
    event.preventDefault();
    viewport.scrollBy(...distance);
  });
  panel.append(hint, viewport, dialog);
  return panel;
}

export function yearReceipt(rows, asOf, { title = "Finn Unwrapped", shareScene, copyReceipt = !shareScene } = {}) {
  const panel = element("div");
  panel.className = "receipt-panel";
  panel.dataset.sceneInteraction = "";
  const receipt = element("article");
  receipt.className = "year-receipt";
  const heading = element("h3", title);
  receipt.append(heading);
  if (asOf) receipt.append(element("p", "Through " + asOf));

  const items = element("dl");
  for (const [label, value] of rows) {
    const item = element("div");
    item.append(element("dt", label), element("dd", value));
    items.append(item);
  }
  const barcode = element("div");
  barcode.className = "receipt-barcode";
  barcode.setAttribute("aria-hidden", "true");
  receipt.append(items, barcode);

  const status = element("p");
  status.className = "receipt-status";
  status.setAttribute("role", "status");
  async function copyText(text, label) {
    try {
      await navigator.clipboard.writeText(text);
      status.textContent = label + " copied.";
    } catch {
      status.textContent = "Couldn’t copy the " + label.toLowerCase() + ".";
    }
  }
  const actions = element("div");
  actions.className = "receipt-actions";
  if (copyReceipt) actions.append(button("Copy receipt", () => {
    const lines = [title, asOf && "Through " + asOf, ...rows.map(([label, value]) => label + ": " + value)];
    return copyText(lines.filter(Boolean).join("\n"), "Receipt");
  }));
  if (shareScene) actions.append(button("Copy share link", () => {
    const link = new URL(location.href);
    link.hash = shareScene;
    return copyText(link.href, "Link");
  }));
  for (const action of actions.children) action.className = "receipt-copy";
  panel.append(receipt, actions, status);
  if (shareScene) {
    const access = element("p", "The link requires access to this reel.");
    access.className = "receipt-access";
    panel.append(access);
  }
  return panel;
}

export function nursingRecord(leftPercent, { nursingLeftHours, nursingRightHours }) {
  const choices = new Map();
  const hours = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
  const revealSides = [
    ["Left", leftPercent, nursingLeftHours],
    ["Right", 100 - leftPercent, nursingRightHours],
  ].map(([side, share, time]) => {
    const label = "Side " + side;
    const record = element("button");
    record.className = "answer record-choice";
    record.setAttribute("aria-label", label);
    const disc = element("span");
    disc.className = "record-disc";
    disc.dataset.side = side.toLowerCase();
    const center = element("span", side);
    center.className = "record-center";
    disc.append(center);
    const caption = element("span", label);
    caption.className = "record-caption";
    const detail = element("span");
    detail.className = "record-hours";
    detail.textContent = Number.isFinite(time) ? hours.format(time) + " hours" : "";
    detail.classList.add("pending-hours");
    detail.setAttribute("aria-hidden", "true");
    caption.append(detail);
    record.append(disc, caption);
    choices.set(label, record);
    return () => {
      center.textContent = share.toFixed(1) + "%";
      record.setAttribute("aria-label", label + ", " + center.textContent +
        (Number.isFinite(time) ? ", " + hours.format(time) + " hours" : ""));
      detail.classList.remove("pending-hours");
      detail.removeAttribute("aria-hidden");
    };
  });
  return {
    choices,
    reveal: () => revealSides.forEach(reveal => reveal()),
  };
}

export function metricSwitcher(options, initial = 0) {
  const panel = element("div");
  panel.className = "metric-switcher";
  panel.dataset.sceneInteraction = "";
  const value = element("p");
  value.className = "switcher-value";
  const caption = element("p");
  caption.className = "switcher-caption";
  const reading = element("div");
  reading.setAttribute("aria-live", "polite");
  reading.append(value, caption);
  const controls = element("div");
  controls.className = "collectible-controls";
  const buttons = options.map((option, index) => button(option.label, () => show(index)));
  controls.append(...buttons);
  panel.append(reading, controls);

  function show(index) {
    value.textContent = options[index].value;
    caption.textContent = options[index].caption;
    buttons.forEach((choice, position) => choice.setAttribute("aria-pressed", String(position === index)));
  }
  show(initial);
  return panel;
}

export function foodRanking(foods) {
  const panel = element("div");
  panel.className = "food-ranking";
  panel.dataset.sceneInteraction = "";
  const list = element("ul");
  list.className = "ranking-list";
  const max = Math.max(1, ...foods.map(([, meals]) => meals));
  const rows = foods.map(([name, meals]) => {
    const row = element("li");
    row.append(element("span", name), element("strong", String(meals)));
    const bar = element("div");
    bar.className = "food-ranking-bar";
    bar.setAttribute("role", "meter");
    bar.setAttribute("aria-valuemin", "0");
    bar.setAttribute("aria-valuemax", String(max));
    bar.setAttribute("aria-valuenow", String(meals));
    bar.setAttribute("aria-label", name + " meals");
    const fill = element("i");
    fill.style.width = (meals / max * 100) + "%";
    bar.append(fill);
    row.append(bar);
    return row;
  });
  list.append(...rows);
  panel.append(list);
  return panel;
}

export function statTiles(values) {
  const list = element("dl");
  list.className = "stat-tiles";
  for (const [label, value] of values) {
    const tile = element("div");
    tile.append(element("dt", label), element("dd", value));
    list.append(tile);
  }
  return list;
}

function photoFrame(source, alt, className) {
  if (typeof source !== "string" || !/^data:image\/(jpeg|png|webp|avif);base64,/.test(source)) return null;
  const picture = element("span");
  picture.className = "polaroid " + className;
  const image = element("img");
  image.loading = "lazy";
  image.draggable = false;
  image.alt = alt;
  image.src = source;
  picture.append(image);
  return picture;
}

function horizontalDrag(target, { enabled = () => true, move, release }) {
  let drag;
  let suppressClick = false;
  target.addEventListener("click", event => {
    if (!suppressClick || event.detail === 0) return;
    suppressClick = false;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, { capture: true });
  target.addEventListener("pointerdown", event => {
    if (!enabled() || !event.isPrimary || event.button !== 0) return;
    suppressClick = false;
    drag = {
      id: event.pointerId, x: event.clientX, y: event.clientY,
      startedAt: event.timeStamp, horizontal: false,
    };
  });
  target.addEventListener("pointermove", event => {
    if (drag?.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.horizontal) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return;
      if (Math.abs(dx) <= Math.abs(dy) * 1.25) {
        drag = null;
        return;
      }
      drag.horizontal = true;
      target.setPointerCapture(event.pointerId);
    }
    move(dx);
  });
  for (const type of ["pointercancel", "lostpointercapture", "pointerleave"]) {
    target.addEventListener(type, event => {
      if (type === "lostpointercapture" && event.target !== target) return;
      if (event.pointerId !== drag?.id || (type === "pointerleave" && drag.horizontal)) return;
      const { horizontal } = drag;
      drag = null;
      if (horizontal) release(0);
    });
  }
  target.addEventListener("pointerup", event => {
    if (event.pointerId !== drag?.id) return;
    const { horizontal, x, startedAt } = drag;
    drag = null;
    if (!horizontal) return;
    suppressClick = true;
    const dx = event.clientX - x;
    const speed = Math.abs(dx) / Math.max(1, event.timeStamp - startedAt);
    const committed = Math.abs(dx) >= 42 || (Math.abs(dx) >= 22 && speed >= .45);
    release(committed ? dx : 0);
  });
}

function horizontalWheel(target, change) {
  let distance = 0;
  let lastEvent = -Infinity;
  let handled = false;
  target.addEventListener("wheel", event => {
    const shifted = event.shiftKey && !event.deltaX;
    const dx = shifted ? event.deltaY : event.deltaX;
    if (!dx || (!shifted && Math.abs(dx) <= Math.abs(event.deltaY)) || event.ctrlKey) return;
    event.preventDefault();
    if (event.timeStamp - lastEvent > 160) {
      distance = 0;
      handled = false;
    }
    lastEvent = event.timeStamp;
    if (handled) return;
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? target.clientWidth : 1;
    distance += dx * unit;
    if (Math.abs(distance) >= 32) {
      handled = true;
      change(Math.sign(distance));
    }
  }, { passive: false });
}

export function polaroidSpread(photos, label) {
  const panel = element("div");
  panel.className = "polaroid-spread";
  panel.dataset.sceneInteraction = "";
  panel.setAttribute("role", "group");
  panel.setAttribute("aria-label", label);
  const surface = element("div");
  surface.className = "polaroid-surface";
  const status = element("span");
  status.className = "photo-position";
  status.setAttribute("aria-live", "polite");
  const frames = photos.map(photo => photoFrame(photo.src, photo.alt, "spread-photo")).filter(Boolean);
  surface.append(...frames);
  let current = 0;
  function selectPhoto(offset) {
    current = (current + frames.length + offset) % frames.length;
    frames.forEach((frame, index) => {
      const forward = (index - current + frames.length) % frames.length;
      const position = forward <= frames.length / 2 ? forward : forward - frames.length;
      frame.dataset.position = position;
      frame.dataset.side = position < 0 ? "left" : "right";
      frame.setAttribute("aria-hidden", String(position !== 0));
    });
    status.textContent = (current + 1) + " / " + frames.length;
  }
  const controls = element("div");
  controls.className = "collectible-controls photo-controls";
  const previous = button("‹", () => selectPhoto(-1));
  const next = button("›", () => selectPhoto(1));
  previous.setAttribute("aria-label", "Previous photo");
  next.setAttribute("aria-label", "Next photo");
  controls.append(previous, status, next);
  controls.hidden = frames.length < 2;
  if (frames.length > 1) {
    horizontalDrag(surface, {
      move: dx => {
        surface.dataset.dragging = "";
        surface.style.setProperty("--photo-drag", dx + "px");
      },
      release: dx => {
        delete surface.dataset.dragging;
        surface.style.removeProperty("--photo-drag");
        if (dx) selectPhoto(-Math.sign(dx));
      },
    });
    horizontalWheel(surface, selectPhoto);
    panel.addEventListener("keydown", event => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      selectPhoto(event.key === "ArrowLeft" ? -1 : 1);
    });
  }
  panel.append(surface, controls);
  if (frames.length) selectPhoto(0);
  return panel;
}

export function polaroidPile(photos, label) {
  const pile = element("div");
  pile.className = "polaroid-pile";
  pile.dataset.sceneInteraction = "";
  pile.setAttribute("role", "group");
  pile.setAttribute("aria-label", label);
  let foreground;
  function raise(photo) {
    foreground?.setAttribute("aria-pressed", "false");
    photo.setAttribute("aria-pressed", "true");
    foreground = photo;
  }
  for (const photo of photos) {
    const frame = photoFrame(photo.src, "", "pile-photo");
    if (!frame) continue;
    const print = button("", () => raise(print));
    print.className = "pile-print";
    print.setAttribute("aria-label", photo.alt);
    print.setAttribute("aria-pressed", "false");
    print.append(frame);
    pile.append(print);
  }
  if (pile.firstElementChild) raise(pile.firstElementChild);
  return pile;
}

export function foodReactionGame(rounds) {
  const panel = element("div");
  panel.className = "food-reaction";
  panel.dataset.sceneInteraction = "";
  const progress = element("p");
  progress.className = "reaction-progress";
  const stack = element("div");
  stack.className = "reaction-stack";
  const card = element("div");
  card.className = "reaction-card";
  const artwork = element("div");
  artwork.className = "reaction-art";
  artwork.setAttribute("aria-hidden", "true");
  const title = element("p");
  title.className = "reaction-name";
  const stamp = element("span");
  stamp.className = "reaction-stamp";
  stamp.setAttribute("aria-hidden", "true");
  card.append(artwork, title, stamp);
  const feedback = element("div");
  feedback.className = "reaction-feedback";
  feedback.setAttribute("role", "status");
  stack.append(card, feedback);

  function choiceButton(label, symbol, isLoved) {
    const control = button("", () => guess(isLoved));
    control.className = "reaction-option";
    control.dataset.verdict = isLoved ? "loved" : "meh";
    const mark = element("span", symbol);
    mark.setAttribute("aria-hidden", "true");
    const hint = element("span", isLoved ? "Swipe right" : "Swipe left");
    hint.className = "reaction-direction";
    control.setAttribute("aria-label", label);
    control.append(mark, element("span", label), hint);
    return control;
  }
  const options = element("div");
  options.className = "reaction-options";
  const meh = choiceButton("Meh", "×", false);
  const loved = choiceButton("Loved", "♥", true);
  options.append(meh, loved);
  const advance = button("Next food", next);
  panel.append(progress, stack, options, advance);
  let index = 0;
  let scored = 0;
  let answered = false;
  let toss;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

  function clearDrag() {
    card.style.removeProperty("--reaction-drag");
    card.style.removeProperty("--reaction-angle");
    stamp.style.removeProperty("--stamp-opacity");
    delete card.dataset.dragging;
  }

  function render() {
    toss?.cancel();
    delete panel.dataset.finished;
    delete stack.dataset.revealed;
    const round = rounds[index];
    progress.textContent = "Food " + (index + 1) + " of " + rounds.length;
    title.textContent = round.name;
    artwork.dataset.illustrated = String(round.artwork >= 0);
    artwork.textContent = round.artwork >= 0 ? "" : round.icon;
    if (round.artwork >= 0) {
      artwork.style.backgroundPosition = (round.artwork % 3 * 50) + "% " + (Math.floor(round.artwork / 3) * 50) + "%";
    }
    feedback.replaceChildren();
    meh.disabled = loved.disabled = answered = false;
    advance.hidden = true;
  }

  function guess(choice, dx = 0) {
    if (answered) return;
    const round = rounds[index];
    const correct = choice === round.loved;
    if (correct) scored++;
    answered = meh.disabled = loved.disabled = true;

    function showVerdict() {
      stack.dataset.revealed = "";
      const heading = element("strong", correct
        ? round.loved ? "It’s a match!" : "You know his type"
        : "Plot twist");
      heading.dataset.verdict = round.loved ? "loved" : "meh";
      feedback.append(heading, element("p", "Finn’s verdict on " + round.name.toLowerCase() + (round.loved ? " was loved." : " was meh.")));
      advance.hidden = false;
      advance.textContent = index === rounds.length - 1 ? "See your score" : "Next food";
      advance.focus({ preventScroll: true });
    }

    if (reducedMotion.matches) {
      showVerdict();
      return;
    }
    const direction = choice ? 1 : -1;
    toss = card.animate([
      { transform: `translateX(${dx}px) rotate(${dx / 14}deg)`, opacity: 1 },
      { transform: `translateX(${direction * (panel.offsetWidth + Math.abs(dx))}px) rotate(${direction * 24}deg)`, opacity: 0 },
    ], { duration: 260, easing: "ease-out", fill: "forwards" });
    toss.finished.then(showVerdict, () => {});
  }

  function next() {
    if (panel.hasAttribute("data-finished")) {
      index = scored = 0;
      render();
      meh.focus({ preventScroll: true });
    } else if (index < rounds.length - 1) {
      index++;
      render();
      meh.focus({ preventScroll: true });
    } else {
      toss?.cancel();
      panel.dataset.finished = "";
      progress.textContent = "All foods guessed";
      feedback.replaceChildren(element("strong", Math.round(100 * scored / rounds.length) + "%"),
        element("p", "Taste compatibility"));
      advance.textContent = "Play again";
    }
  }

  horizontalDrag(card, {
    enabled: () => !answered,
    move: dx => {
      card.dataset.dragging = "";
      card.style.setProperty("--reaction-drag", dx + "px");
      card.style.setProperty("--reaction-angle", dx / 14 + "deg");
      stamp.style.setProperty("--stamp-opacity", Math.min(1, Math.abs(dx) / 58));
      stamp.dataset.verdict = dx > 0 ? "loved" : "meh";
      stamp.textContent = dx > 0 ? "Loved" : "Meh";
    },
    release: dx => {
      clearDrag();
      if (dx) guess(dx > 0, dx);
    },
  });
  panel.addEventListener("keydown", event => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    guess(event.key === "ArrowRight");
  });
  render();
  return panel;
}

export function pinnedPhotoChoices(names, photos) {
  return new Map(names.map(name => {
    const choice = element("button");
    choice.className = "answer photo-answer polaroid";
    const photo = photoFrame(photos?.[name.toLowerCase()], "", "photo-answer-image");
    const placeholder = element("span", name[0]);
    placeholder.className = "photo-answer-placeholder";
    placeholder.setAttribute("aria-hidden", "true");
    choice.append(photo ?? placeholder, element("span", name));
    return [name, choice];
  }));
}

export function familyPhotoTiles(appearances, photos) {
  const list = statTiles(appearances.map(({ name, breakdown, total }) => [
    "With " + name,
    breakdown.length ? breakdown.join(" · ") : Number.isFinite(total) ? total.toLocaleString("en-US") : "Pending",
  ]));
  appearances.forEach(({ role, name }, index) => {
    const picture = photoFrame(photos?.[role], "Finn with " + name, "cast-photo");
    if (!picture) return;
    const row = list.children[index];
    row.classList.add("with-portrait");
    row.firstElementChild.prepend(picture);
  });
  if (list.querySelectorAll(".cast-photo").length === appearances.length) list.classList.add("cast-polaroids");
  return list;
}

export function flavorUniverse(groups) {
  const panel = element("div");
  panel.className = "flavor-universe";
  panel.dataset.sceneInteraction = "";
  const sky = element("div");
  sky.className = "flavor-sky";
  const orbit = element("div");
  orbit.className = "flavor-orbit";
  const center = element("span");
  center.className = "flavor-center";
  center.setAttribute("aria-hidden", "true");
  sky.append(center, orbit);

  const filters = element("div");
  filters.className = "flavor-filters";
  filters.setAttribute("role", "group");
  filters.setAttribute("aria-label", "Food categories");
  const detail = element("div");
  detail.className = "flavor-detail";
  detail.setAttribute("aria-live", "polite");
  const portions = groups.map(group => {
    const portion = element("div");
    portion.className = "flavor-detail-page";
    if (Number.isFinite(group.meals)) {
      const frequency = element("p", group.meals + (group.meals === 1 ? " meal" : " meals"));
      frequency.className = "flavor-frequency";
      portion.append(frequency);
    }
    if (group.foods.length) {
      portion.append(element("p", group.foods.join(" · ")));
    }
    detail.append(portion);
    return portion;
  });

  const largest = Math.max(1, ...groups.map(group => group.meals ?? 0));
  const planets = groups.map((group, index) => {
    const angle = index * 2 * Math.PI / groups.length;
    const planet = button("", () => select(index));
    planet.className = "flavor-planet";
    const icon = element("span", group.icon);
    icon.setAttribute("aria-hidden", "true");
    planet.append(icon);
    planet.style.setProperty("--planet-color", group.color);
    if (Number.isFinite(group.meals)) {
      planet.style.setProperty("--planet-scale", Math.max(.43, Math.sqrt(group.meals / largest)));
    }
    planet.style.left = (50 + Math.sin(angle) * 36) + "%";
    planet.style.top = (50 - Math.cos(angle) * 36) + "%";
    planet.title = group.label;
    planet.setAttribute("aria-label", "Explore " + group.label.toLowerCase());
    orbit.append(planet);
    return planet;
  });
  const chips = groups.map(({ label, color }, index) => {
    const chip = button(label, () => select(index));
    chip.style.setProperty("--planet-color", color);
    filters.append(chip);
    return chip;
  });
  panel.append(sky, filters, detail);

  function select(index) {
    planets.forEach((planet, i) => planet.setAttribute("aria-pressed", String(i === index)));
    chips.forEach((chip, i) => chip.setAttribute("aria-pressed", String(i === index)));
    portions.forEach((portion, i) => {
      portion.dataset.selected = String(i === index);
      portion.setAttribute("aria-hidden", String(i !== index));
    });
  }

  select(0);
  return panel;
}

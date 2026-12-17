const BINS = 96;
const CENTER = 160;
const SLICE = 2 * Math.PI / BINS;
const ANGLE_ORIGIN = -Math.PI / 2;

export { horizontalDrag, horizontalWheel, sceneSteps };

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

export function shareButton(label, action) {
  const item = button("", action);
  item.classList.add("share-button");
  const namespace = "http://www.w3.org/2000/svg";
  const icon = document.createElementNS(namespace, "svg");
  icon.setAttribute("viewBox", "0 0 24 24");
  icon.setAttribute("aria-hidden", "true");
  const mark = document.createElementNS(namespace, "path");
  mark.setAttribute("d", "M12 16V3m-4 4 4-4 4 4M7 10H5v11h14V10h-2");
  icon.append(mark);
  item.append(icon, element("span", label));
  return item;
}

function reactionIcon(pathData) {
  const namespace = "http://www.w3.org/2000/svg";
  const icon = document.createElementNS(namespace, "svg");
  icon.setAttribute("viewBox", "0 0 32 28");
  icon.setAttribute("aria-hidden", "true");
  icon.setAttribute("focusable", "false");
  const path = document.createElementNS(namespace, "path");
  path.setAttribute("d", pathData);
  icon.append(path);
  return icon;
}

export function heartIcon() {
  return reactionIcon("M16 25C13.5 23.6 2.5 17.5 2.5 10.2 2.5 3.2 11.2.7 16 6.6 20.8.7 29.5 3.2 29.5 10.2 29.5 17.5 18.5 23.6 16 25Z");
}

function playEffect(panel, name, options) {
  panel.dispatchEvent(new CustomEvent("reel:effect", { bubbles: true, detail: { name, ...options } }));
}

// Scene positions are shared by direct manipulation and the player clock.
export function sceneTour(panel, times, index, next, hooks = {}) {
  panel.dataset.tour = "";
  panel.reelTour = { times, index, next, ...hooks };
}

function sceneSteps(panel, label, step, options = {}) {
  panel.dataset.sceneStep = "";
  panel.sceneNavigation = { label, step, ...options };
}

// Scrolling past a scene should not consume its introduction. Count only
// visible time during this visit, even if the viewer backgrounds the app.
function entryCue(panel, start = () => {}, stop = () => {}) {
  panel.dataset.scenePlayback = "";
  let since, visibleMs;
  function visibility() {
    const now = performance.now();
    if (since != null) visibleMs += now - since;
    since = document.hidden ? null : now;
  }
  function dismiss() {
    if (!panel.hasAttribute("data-cue")) return;
    delete panel.dataset.cue;
    stop();
  }
  function enter() {
    since = null;
    visibleMs = 0;
    visibility();
    document.addEventListener("visibilitychange", visibility);
    panel.dataset.cue = "";
    start();
    panel.addEventListener("reel:leave", () => {
      visibility();
      document.removeEventListener("visibilitychange", visibility);
      dismiss();
      if (visibleMs >= 1000) panel.removeEventListener("reel:enter", enter);
    }, { once: true });
  }
  panel.addEventListener("reel:enter", enter);
  return dismiss;
}

const expandPath = "M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6";
function annotationIcon(path, viewBox = "0 0 24 24") {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", viewBox);
  svg.setAttribute("aria-hidden", "true");
  const stroke = document.createElementNS(svg.namespaceURI, "path");
  stroke.setAttribute("d", path);
  svg.append(stroke);
  return svg;
}

export function interactionHint(text, action = "tap") {
  const paths = {
    tap: "M8 10V7a2 2 0 0 1 4 0v6-2q1-2 3 0 2-1 3 1 3-1 3 3l-2 6H9l-6-7q1-3 5 0v-4M4 8a6 6 0 1 1 12 0",
    swipe: "M2 8h20m-5-5 5 5-5 5M7 3 2 8l5 5m2 4h6m-4 4h2",
    expand: expandPath,
  };
  const hint = element("span");
  hint.className = "interaction-hint";
  const arrow = annotationIcon("M2 20Q23 24 32 3M22 9 32 2l1 11", "0 0 36 24");
  hint.append(annotationIcon(paths[action]), element("span", text), arrow);
  return hint;
}

function timeLabel(index) {
  const hour = Math.floor(index / 4);
  const minute = String(index % 4 * 15).padStart(2, "0");
  return (hour % 12 || 12) + ":" + minute + (hour < 12 ? " AM" : " PM");
}

function drawClock(canvas, bins, hand, lanes, feedMax, newestOpacity = 1, sleepDelays = null) {
  const context = canvas.getContext("2d");
  const opacity = lane => lane === lanes ? newestOpacity : 1;
  context.setTransform(2, 0, 0, 2, 0, 0);
  context.clearRect(0, 0, CENTER * 2, CENTER * 2);
  context.save();
  context.translate(CENTER, CENTER);
  context.scale(.92, .92);
  context.translate(-CENTER, -CENTER);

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
    context.globalAlpha = sleepDelays
      ? Math.max(0, Math.min(1, (newestOpacity - sleepDelays[index]) / .22))
      : opacity(1);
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

  context.restore();
  context.fillStyle = "#f5f0e8";
  context.font = "750 21px sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  for (const [text, x, y] of [
    ["MIDNIGHT", 160, 26], ["NOON", 160, 294],
  ]) {
    context.fillText(text, x, y);
  }
  context.font = "750 18px sans-serif";
  context.fillText("6 AM", 295, 160);
  context.fillText("6 PM", 25, 160);
}

export function rhythmExplorer(months, { storyOnly = false, demo = false } = {}) {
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
  const ringHint = element("span");
  ringHint.className = "ring-hint";
  ringHint.setAttribute("aria-hidden", "true");
  clock.append(ringHint);
  const nextStep = button("Continue", advance);
  const skip = button("Skip to the end", finish);
  const exploreButton = button("Explore Finn’s daily rhythm", explore);
  const replay = button("Replay", () => {
    mode = "story";
    step = 0;
    setMontage(false);
    fadeElapsed = fadeDuration;
    sleepDelays = randomSleepDelays();
    render();
    nextStep.focus({ preventScroll: true });
  });
  nextStep.className = "story-primary";
  storyActions.append(nextStep, skip, exploreButton, replay);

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
  modeSlot.append(storyPanel);
  if (storyOnly) exploreButton.remove();
  else modeSlot.append(exploration);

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
  let ringFrame;
  const fadeDuration = 1700;
  let mode = "story";
  let step = 0;
  let selectedMonth = last;
  let selectedBin = 24;
  let hand = selectedBin;
  let pointerId = null;
  let pendingHand = hand;
  let frame = 0;
  let fadeElapsed = 0;
  let sleepDelays = randomSleepDelays();

  panel.append(clock, legend, modeSlot);

  function laneOpacity() {
    return mode === "story" && step < 3 && !reducedMotion.matches ? fadeElapsed / fadeDuration : 1;
  }

  function randomSleepDelays() {
    return Array.from({ length: BINS }, () => Math.random() * .78);
  }

  function drawBeat(beat) {
    const exploring = mode === "explore";
    const staggerSleep = mode === "story" && step === 0 && !reducedMotion.matches;
    drawClock(chart, months[beat.index].bins, exploring ? hand : null, beat.lanes, feedMax,
      laneOpacity(), staggerSleep ? sleepDelays : null);
  }

  function updateStoryControls() {
    const teaching = mode === "story" && step < 3;
    nextStep.hidden = !teaching || laneOpacity() < 1;
    ringHint.hidden = !teaching;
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
    if (story && step < 3) {
      // The clock uses a 320-unit view with rings scaled to 92%.
      const x = Math.round(CENTER + [105, 84, 65][step] * .92 / Math.SQRT2);
      const y = CENTER * 2 - x;
      ringHint.replaceChildren(element("span", ["Sleep", "Milk", "Solids"][step]),
        annotationIcon(`M266 46 Q268 69 ${x} ${y} l5 -13 M${x} ${y} l14 1`, "0 0 320 320"));
    }
    exploration.inert = !exploring;
    storyPanel.inert = exploring;
    updateStoryControls();
    skip.hidden = !story;
    exploreButton.hidden = replay.hidden = !end;
    keys[1].inert = beat.lanes < 2;
    keys[2].inert = beat.lanes < 3;
    narrative.textContent = story ? beat.copy : storyOnly ? "Finn’s days in one spin." : "Finn’s days in one spin. Want a closer look?";
    chart.tabIndex = exploring ? 0 : -1;
    chart.toggleAttribute("data-local-touch", exploring);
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
    drawBeat(beat);
    panel.sceneNavigation.label = exploring ? "month" : "rhythm step";
    panel.dispatchEvent(new Event("reel:options", { bubbles: true }));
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

  function advance() {
    if (++step === 3) {
      render();
      setMontage(true);
      return;
    }
    fadeElapsed = 0;
    render();
    fadeRing();
  }
  // Only the month montage runs on the shared playback clock.
  function setMontage(playing) {
    if (panel.hasAttribute("data-complete") === playing) return;
    panel.toggleAttribute("data-complete", playing);
    panel.dispatchEvent(new Event("reel:answer", { bubbles: true }));
  }
  sceneTour(panel, months.map((_, i) => i === last ? 3000 : 950),
    () => mode === "story" ? Math.max(0, step - 3) : last,
    () => {
      if (++step === beats.length - 1) finish();
      else render();
    });
  function finish() {
    const restoreFocus = storyActions.contains(document.activeElement);
    mode = "end";
    render();
    setMontage(true);
    if (restoreFocus) (storyOnly ? replay : exploreButton).focus({ preventScroll: true });
  }
  function explore() {
    mode = "explore";
    selectedMonth = last;
    render();
    month.focus({ preventScroll: true });
  }
  // Animate only the current ring. Continue and the local arrows own the story.
  function fadeRing() {
    cancelAnimationFrame(ringFrame);
    const start = performance.now() - fadeElapsed;
    function draw(now) {
      if (laneOpacity() >= 1) return;
      fadeElapsed = Math.min(fadeDuration, Math.max(0, now - start));
      drawBeat(beats[step]);
      updateStoryControls();
      if (fadeElapsed < fadeDuration) ringFrame = requestAnimationFrame(draw);
    }
    ringFrame = requestAnimationFrame(draw);
  }
  panel.addEventListener("reel:enter", fadeRing);
  panel.addEventListener("reel:leave", () => cancelAnimationFrame(ringFrame));
  reducedMotion.addEventListener("change", render);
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
  sceneSteps(panel, "rhythm step", direction => {
    if (mode === "explore") {
      selectedMonth = Math.max(0, Math.min(last, selectedMonth + direction));
      render();
    } else if (mode === "end" ? direction < 0 : step + direction >= 0) {
      const next = mode === "end" ? beats.length - 1 : step + direction;
      if (next === beats.length) {
        finish();
        return;
      }
      mode = "story";
      step = next;
      setMontage(step >= 3);
      fadeElapsed = fadeDuration;
      render();
    }
  }, { anchor: clock, atStart: () => mode === "explore" ? selectedMonth === 0 : mode === "story" && step === 0,
    atEnd: () => mode === "explore" ? selectedMonth === last : mode === "end" });
  render();
  return panel;
}

export function collectibleCarousel(cards, year, { frontMs = Math.max(1400, 14400 / cards.length), backMs = 2600 } = {}) {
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
  const flipIcon = annotationIcon("M3 8h13a5 5 0 0 1 0 10H8m0-15L3 8l5 5");
  flipIcon.classList.add("flip-icon");
  card.append(artwork, name, body, flipIcon);
  if (year != null) {
    const edition = element("span", year);
    edition.className = "collectible-year";
    card.append(edition);
  }
  const status = element("p");
  status.className = "collectible-status";
  status.setAttribute("role", "status");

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
  // Demonstrate the flip once, then show every remaining front.
  sceneTour(panel, [frontMs, backMs, ...cards.slice(1).map(() => frontMs)],
    () => selected === 0 ? Number(flipped) : selected + 1,
    () => selected === 0 && !flipped ? flipCard() : move(1),
    { start() { selected = 0; flipped = false; update(); } });
  stack.append(card);
  panel.append(stack, status);
  card.addEventListener("click", flipCard);
  card.addEventListener("keydown", event => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    flipCard();
  });
  if (cards.length > 1) {
    sceneSteps(panel, "card", move, { anchor: stack });
    card.dataset.localTouch = "";
    horizontalDrag(card, {
      move: dx => card.style.setProperty("--collectible-drag", dx + "px"),
      release: dx => {
        if (dx) move(-Math.sign(dx), dx);
        else card.style.removeProperty("--collectible-drag");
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
    card.style.removeProperty("--collectible-drag");
    selected = (selected + offset + cards.length) % cards.length;
    flipped = false;
    update();
    if (outgoing) {
      animateOutgoing(outgoing, [
        { transform: `translateX(${dx}px) rotate(0)`, opacity: 1 },
        { transform: `translateX(${-offset * (card.offsetWidth + Math.abs(dx))}px) rotate(${-offset * 13}deg)`, opacity: 0 },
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
    card.setAttribute("aria-pressed", String(flipped));
    card.setAttribute("aria-label", current.title + ", flip card");
    name.textContent = current.title;
    body.textContent = flipped ? current.detail : current.caption;
    status.textContent = "Card " + (selected + 1) + " of " + cards.length;
  }
  update();
  return panel;
}

export function dreamDial(answer, hours, weeks) {
  const panel = element("div");
  panel.className = "dream-dial";
  panel.dataset.sceneInteraction = panel.dataset.scenePlayback = "";
  const ring = element("div");
  ring.className = "dream-ring";
  ring.tabIndex = 0;
  ring.setAttribute("role", "slider");
  ring.setAttribute("aria-label", "Your guess");
  ring.setAttribute("aria-valuemin", "0");
  ring.setAttribute("aria-valuemax", "100");
  ring.innerHTML = `
    <svg viewBox="0 0 200 200" aria-hidden="true" focusable="false">
      <defs><linearGradient id="dream-progress-color" x1="0" y1="0" x2="1" y2="1">
        <stop stop-color="#bdffff"/><stop offset=".52" stop-color="#9da6ff"/><stop offset="1" stop-color="#ecb9fa"/>
      </linearGradient></defs>
      <circle class="dream-track" cx="100" cy="100" r="88"/>
      <circle class="dream-progress" cx="100" cy="100" r="88" pathLength="100" transform="rotate(-90 100 100)"/>
      <circle class="dream-handle" r="6"/>
      <path class="dream-guess-marker" d="M0 -7 7 0 0 7 -7 0Z"/>
    </svg>`;
  const progress = ring.querySelector(".dream-progress");
  const handle = ring.querySelector(".dream-handle");
  const guessMarker = ring.querySelector(".dream-guess-marker");
  const readout = element("span", "0%");
  readout.setAttribute("aria-hidden", "true");
  ring.append(readout);
  const markers = element("div");
  markers.className = "dream-markers";
  const guessLabel = element("span");
  guessLabel.className = "dream-guess-label";
  guessLabel.hidden = true;
  markers.append(guessLabel);
  const hint = interactionHint("Drag around the dial to guess.", "swipe");
  hint.classList.add("dream-hint");
  const reveal = element("div");
  reveal.className = "dream-reveal";
  reveal.setAttribute("role", "status");
  const title = element("strong", "Living the dream. Literally.");
  const result = element("p");
  reveal.append(title, result);
  const lock = button("Lock in your guess", submit);
  lock.className = "dream-lock";
  let animation = 0;
  let guess;
  let selection = 0;
  let drag;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

  let preview;
  const dismissDial = entryCue(panel, () => {
    if (reducedMotion.matches) return;
    const start = performance.now() + 650;
    function bump(now) {
      const t = Math.max(0, (now - start) / 2050);
      if (t >= 2 || reducedMotion.matches) return show(selection);
      show(8 * Math.sin(Math.PI * t) ** 2, true);
      preview = requestAnimationFrame(bump);
    }
    preview = requestAnimationFrame(bump);
  }, () => {
    cancelAnimationFrame(preview);
    show(selection);
  });

  function show(value, previewOnly = false) {
    const whole = Math.round(value);
    const theta = value * Math.PI / 50;
    progress.setAttribute("stroke-dasharray", value + " 100");
    handle.setAttribute("cx", 100 + 88 * Math.sin(theta));
    handle.setAttribute("cy", 100 - 88 * Math.cos(theta));
    readout.textContent = whole + "%";
    if (previewOnly) return;
    ring.setAttribute("aria-valuenow", whole);
    ring.setAttribute("aria-valuetext", whole + " percent");
  }

  function finish() {
    cancelAnimationFrame(animation);
    animation = 0;
    show(answer);
    result.textContent = "Finn spent an estimated " + answer + "% of his life asleep.";
    if (hours != null && weeks != null) result.append(" " + hours + " hours, or " + weeks + " weeks.");
    panel.dataset.phase = "revealed";
    panel.dataset.complete = "";
    panel.dispatchEvent(new Event("reel:answer", { bubbles: true }));
  }

  function submit() {
    if (guess !== undefined) return;
    dismissDial();
    guess = Math.round(selection);
    const theta = guess * Math.PI / 50;
    guessMarker.setAttribute("transform", `translate(${100 + 88 * Math.sin(theta)} ${100 - 88 * Math.cos(theta)})`);
    guessLabel.textContent = "Your guess: " + guess + "%";
    guessLabel.hidden = false;
    panel.dataset.phase = "revealing";
    lock.disabled = true;
    ring.tabIndex = -1;
    ring.setAttribute("aria-disabled", "true");
    ring.setAttribute("aria-label", "Estimated share of life asleep");
    if (reducedMotion.matches) {
      finish();
      return;
    }
    const start = performance.now();
    show(0);
    function grow(now) {
      const elapsed = now - start;
      const value = answer > 50
        ? (elapsed < 650 ? 50 * elapsed / 650 : 50 + (answer - 50) * Math.max(0, (elapsed - 950) / 450))
        : answer * elapsed / 850;
      if (value >= answer) finish();
      else {
        show(Math.max(0, value));
        animation = requestAnimationFrame(grow);
      }
    }
    animation = requestAnimationFrame(grow);
  }

  function update(value) {
    dismissDial();
    selection = Math.max(0, Math.min(100, value));
    show(selection);
  }

  function point(event) {
    const rect = ring.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - .5;
    const y = (event.clientY - rect.top) / rect.height - .5;
    return { angle: (Math.atan2(x, -y) * 50 / Math.PI + 100) % 100, radius: Math.hypot(x, y) };
  }

  ring.addEventListener("pointerdown", event => {
    if (guess !== undefined || !event.isPrimary || event.button !== 0) return;
    const { angle, radius } = point(event);
    if (radius < .25 || radius > .53) return;
    drag = { id: event.pointerId, angle };
    ring.focus({ preventScroll: true });
    ring.setPointerCapture(event.pointerId);
    update(angle < 1 && selection > 50 ? 100 : angle);
  });
  ring.addEventListener("pointermove", event => {
    if (drag?.id !== event.pointerId || guess !== undefined) return;
    const { angle, radius } = point(event);
    if (radius < .18) return;
    const delta = (angle - drag.angle + 150) % 100 - 50;
    drag.angle = angle;
    update(selection + delta);
  });
  ring.addEventListener("lostpointercapture", () => { drag = undefined; });
  ring.addEventListener("keydown", event => {
    if (guess !== undefined) return;
    const steps = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 };
    if (!Object.hasOwn(steps, event.key) && event.key !== "Home" && event.key !== "End") return;
    event.preventDefault();
    update(event.key === "Home" ? 0 : event.key === "End" ? 100 : Math.round(selection) + steps[event.key]);
  });
  sceneSteps(panel, "guess", direction => {
    if (guess === undefined) update(Math.round(selection) + direction);
  }, { keyboardOnly: true });
  panel.addEventListener("reel:leave", () => { if (animation) finish(); });
  reducedMotion.addEventListener("change", () => { if (animation && reducedMotion.matches) finish(); });
  show(selection);
  panel.append(ring, markers, hint, lock, reveal);
  return panel;
}

export function signatureSleepStyles(collection) {
  const panel = element("div");
  panel.className = "sleep-styles";
  const groups = Array.isArray(collection) ? collection.filter(group =>
    group?.title && Array.isArray(group.photos) && group.photos.some(photo => photo?.src)) : [];
  if (!groups.length) {
    panel.append(element("p", "Finn’s sleeping-photo collection is coming soon."));
    return panel;
  }
  const slides = element("div");
  slides.className = "sleep-styles-slides";
  const viewport = element("div");
  viewport.className = "sleep-styles-viewport";
  viewport.dataset.localTouch = "";
  viewport.append(slides);
  const dialog = element("dialog");
  dialog.className = "artwork-viewer sleep-photo-viewer";
  dialog.setAttribute("aria-label", "Sleep photo");
  const close = button("Close photo", () => dialog.close());
  close.autofocus = true;
  const enlarged = element("img");
  dialog.append(close, enlarged);
  dialog.addEventListener("click", event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener("close", () => enlarged.removeAttribute("src"));

  function thumbnail(photo, title, index) {
    const description = photo.alt ?? title;
    const tile = button("", () => {
      delete mosaic.dataset.cue;
      enlarged.src = photo.src;
      enlarged.alt = description;
      dialog.showModal();
    });
    tile.className = "sleep-photo-tile";
    tile.setAttribute("aria-label", "Enlarge photo " + (index + 1) + ": " + description);
    const image = element("img");
    image.src = photo.src;
    image.alt = "";
    image.draggable = false;
    image.decoding = "async";
    if (photo.position) image.style.objectPosition = photo.position;
    tile.append(image);
    return tile;
  }

  const photoGroups = groups.map(group => {
    const slide = element("figure");
    slide.className = "sleep-styles-slide";
    const photos = element("div");
    photos.className = "sleep-styles-photos";
    const available = group.photos.filter(photo => photo?.src && !photo.mosaicOnly);
    const square = available.length >= 6;
    const isLandscape = photo => photo.width > photo.height;
    const selected = square ? available.slice(0, 6)
      : [...available.filter(isLandscape), ...available.filter(photo => !isLandscape(photo))].slice(0, 4);
    photos.dataset.layout = square ? "square" : "landscape";
    photos.append(...selected.map((photo, index) => thumbnail(photo, group.title, index)));
    const caption = element("figcaption");
    caption.append(element("strong", group.title));
    if (group.caption) caption.append(element("span", group.caption));
    slide.append(photos, caption);
    return slide;
  });
  const mosaic = element("figure");
  mosaic.className = "sleep-styles-slide";
  const grid = element("div");
  grid.className = "sleep-styles-mosaic";
  const allPhotos = groups.flatMap(group => group.photos.filter(photo => photo?.src)
    .map(photo => ({ photo, title: group.title })));
  grid.append(...allPhotos.map(({ photo, title }, index) => thumbnail(photo, title, index)));
  mosaic.dataset.cue = "";
  mosaic.append(grid, interactionHint("Tap a photo to zoom.", "expand"),
    element("figcaption", "Anywhere. Anytime. Any position."));
  const pages = [...photoGroups, mosaic];
  slides.append(...pages);
  panel.dataset.sceneInteraction = "";
  let index = 0;
  function move(delta) {
    index = Math.max(0, Math.min(pages.length - 1, index + delta));
    slides.style.setProperty("--sleep-slide", index);
    pages.forEach((page, position) => {
      const selected = index === position;
      page.dataset.selected = String(selected);
      page.inert = !selected;
    });
    panel.dispatchEvent(new Event("reel:options", { bubbles: true }));
  }
  move(0);
  sceneTour(panel, pages.map(() => 2500), () => index, () => move(1));
  sceneSteps(panel, "sleep style", move, {
    anchor: () => slides.querySelector('[data-selected="true"] > div'),
    atStart: () => index === 0, atEnd: () => index === pages.length - 1,
  });
  horizontalDrag(viewport, {
    move: dx => {
      slides.dataset.dragging = "";
      slides.style.setProperty("--sleep-drag", Math.max(-72, Math.min(72, dx)) + "px");
    },
    release: dx => {
      delete slides.dataset.dragging;
      slides.style.removeProperty("--sleep-drag");
      if (dx) move(-Math.sign(dx));
    },
  });
  horizontalWheel(viewport, move);
  panel.append(viewport, dialog);
  return panel;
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
    const half = Math.floor(pace * .4);
    clock.style.setProperty("--flip-half", half + "ms");
    render(true);
    playEffect(panel, "clock-flip", { delay: half / 1000 });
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
  sceneTour(panel, [9300], () => 0, null, {
    running(playing) { visible = playing; updatePlayback(); },
  });
  panel.addEventListener("reel:leave", () => { visible = false; pause(); });
  panel.dataset.scenePlayback = "";
  return panel;
}

export function milestoneTimeline(milestones, formatDate, photos) {
  const panel = element("div");
  const viewer = mediaViewer("photo");
  panel.className = "milestone-panel";
  const route = element("div");
  route.className = "milestone-route";
  const path = element("div");
  path.className = "milestone-path";
  path.tabIndex = 0;
  path.setAttribute("role", "slider");
  path.setAttribute("aria-label", "Milestone timeline");
  path.setAttribute("aria-valuemin", "1");
  path.setAttribute("aria-valuemax", String(milestones.length));
  // Preserve calendar spacing except where adjacent markers would overlap.
  const dates = milestones.map(item => item.months ?? Date.parse(item.date));
  const span = dates.at(-1) - dates[0];
  const last = dates.length - 1;
  const gap = Math.min(.032, 1 / Math.max(1, last));
  const positions = [];
  dates.forEach((date, i) => {
    const time = span > 0 ? (date - dates[0]) / span : i / Math.max(1, last);
    const minimum = i ? positions[i - 1] + gap : 0;
    positions.push(Math.min(1 - (last - i) * gap, Math.max(minimum, time)));
  });
  const dismissTimeline = entryCue(panel);
  const markers = positions.map(position => {
    const marker = element("i");
    marker.style.left = position * 100 + "%";
    path.append(marker);
    return marker;
  });
  const endpoints = element("div");
  endpoints.className = "milestone-endpoints";
  endpoints.append(element("span", formatDate(milestones[0].date)), element("span", formatDate(milestones.at(-1).date)));
  if (milestones.length > 1) route.append(interactionHint("Tap a dot to jump in time."));
  route.append(path, endpoints);
  const viewport = element("div");
  viewport.className = "milestone-viewport";
  const timeline = element("ol");
  timeline.className = "milestone-timeline";
  const rows = milestones.map(({ date, title }) => {
    const row = element("li");
    const stamp = element("time", formatDate(date));
    if (typeof date === "string") stamp.dateTime = date;
    const heading = element("div");
    heading.append(stamp, element("h3", title));
    row.append(heading);
    const image = photos?.[date]?.[title];
    const caption = image?.alt ?? title;
    const photo = photoFrame(image?.src ?? image, caption, "milestone-photo",
      () => viewer.show(image?.src ?? image, caption, image?.date));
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
  let selected = 0;
  function show(index, automatic = false) {
    const next = Math.max(0, Math.min(rows.length - 1, index));
    if (next !== selected) {
      if (!automatic || next >= 2) dismissTimeline();
      playEffect(panel, "milestone");
    }
    selected = next;
    const { date, title } = milestones[selected];
    path.setAttribute("aria-valuenow", String(selected + 1));
    path.setAttribute("aria-valuetext", formatDate(date) + ", " + title);
    path.style.setProperty("--progress", positions[selected] * 100 + "%");
    markers.forEach((marker, offset) => {
      marker.classList.toggle("reached", offset <= selected);
      marker.classList.toggle("current", offset === selected);
      marker.classList.toggle("upcoming", offset === selected + 1);
    });
    rows.forEach((row, offset) => {
      row.inert = offset !== selected;
      row.setAttribute("aria-hidden", String(row.inert));
    });
    status.textContent = "Milestone " + (selected + 1) + " of " + rows.length;
    panel.dispatchEvent(new Event("reel:options", { bubbles: true }));
  }
  path.addEventListener("click", event => {
    const bounds = path.getBoundingClientRect();
    const point = (event.clientX - bounds.left) / bounds.width;
    const nearest = positions.reduce((closest, position, index) =>
      Math.abs(position - point) < Math.abs(positions[closest] - point) ? index : closest, 0);
    show(nearest);
  });
  path.addEventListener("keydown", event => {
    const targets = { Home: 0, End: rows.length - 1, ArrowDown: selected - 1, ArrowUp: selected + 1 };
    if (!Object.hasOwn(targets, event.key)) return;
    event.preventDefault();
    show(targets[event.key]);
  });
  if (rows.length > 1) sceneSteps(panel, "milestone", direction => show(selected + direction), {
    anchor: viewport, atStart: () => selected === 0, atEnd: () => selected === rows.length - 1,
  });
  show(0);
  // Keep the first two beats together, then sample through the last milestone.
  const stops = rows.length <= 8 ? rows.map((_, i) => i)
    : [0, ...Array.from({ length: 7 }, (_, i) => 1 + Math.round(i * (rows.length - 2) / 6))];
  sceneTour(panel, stops.map(() => 2200), () => stops.findLastIndex(i => i <= selected),
    () => show(stops.find(i => i > selected), true));
  panel.append(route, viewport, status, viewer.dialog);
  return panel;
}

function mediaViewer(kind, formatDate = value => new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium", timeZone: "UTC",
}).format(new Date(value))) {
  const dialog = element("dialog");
  dialog.className = "artwork-viewer";
  dialog.setAttribute("aria-label", kind === "photo" ? "Enlarged photo" : "Enlarged artwork");
  const close = button("Close " + kind, () => dialog.close());
  close.autofocus = true;
  const image = element("img");
  const title = element("h3");
  const date = element("time");
  dialog.append(close, image, title, date);
  dialog.addEventListener("click", event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener("close", () => image.removeAttribute("src"));
  function show(source, label, day, alt = label) {
    image.src = source;
    image.alt = alt;
    title.hidden = !label;
    title.textContent = label;
    date.hidden = !day || !Number.isFinite(Date.parse(day));
    if (!date.hidden) {
      date.dateTime = day;
      date.textContent = formatDate(day);
    }
    dialog.showModal();
  }
  return { dialog, show };
}

export function artworkGallery(works, formatDate) {
  const panel = element("div");
  panel.className = "artwork-gallery";
  panel.dataset.sceneInteraction = "";
  const hint = interactionHint("Drag to explore. Tap a frame to zoom.", "swipe");
  hint.classList.add("artwork-hint");
  // The wall is draggable on every visit, even when the tour has finished.
  panel.dataset.scenePlayback = "";
  panel.addEventListener("reel:enter", () => panel.dataset.cue = "");
  const dismissWall = () => delete panel.dataset.cue;
  const viewport = element("div");
  viewport.className = "artwork-viewport";
  viewport.setAttribute("role", "group");
  viewport.setAttribute("aria-label", "Artwork wall");
  const wall = element("div");
  wall.className = "artwork-wall";
  viewport.append(wall);

  const viewer = mediaViewer("artwork", formatDate);

  const finishes = ["brass", "ebony", "oak", "pearl", "rose"];
  function fitRow(row) {
    row.style.gridTemplateColumns = [...row.children].map(frame =>
      "minmax(0, " + frame.style.getPropertyValue("--artwork-ratio") + "fr)"
    ).join(" ");
  }

  const frames = works.map((work, index) => {
    const frame = button("", () => {
      dismissWall();
      viewer.show(work.src, work.title, work.createdOn, work.alt);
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
      dismissWall();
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
  // A slow diagonal pass shows the scale of the wall; dragging takes over.
  if (works.length) {
    let left, top, origin;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    sceneTour(panel, [8000], () => 0, null, {
      running(playing, ms) {
        if (!playing) return;
        left = viewport.scrollLeft;
        top = viewport.scrollTop;
        origin = ms;
      },
      tick(ms) {
        if (reduced.matches) return;
        const t = Math.max(0, Math.min(1, (ms - origin - 500) / Math.max(1, 6900 - origin)));
        const ease = (1 - Math.cos(t * Math.PI)) / 2;
        viewport.scrollLeft = left + (viewport.scrollWidth - viewport.clientWidth - left) * ease;
        viewport.scrollTop = top + (viewport.scrollHeight - viewport.clientHeight - top) * ease;
      },
    });
  }
  panel.append(hint, viewport, viewer.dialog);
  return panel;
}

export function yearReceipt(rows, asOf, { title = "Finn Unwrapped", shareScene } = {}) {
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
  async function shareReceipt() {
    const link = new URL(location.href);
    link.hash = shareScene;
    if (navigator.share) {
      try {
        await navigator.share({ title, url: link.href });
        return;
      } catch (error) {
        if (error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(link.href);
      status.textContent = "Link copied.";
    } catch {
      status.textContent = "Couldn’t copy the link.";
    }
  }
  panel.append(receipt);
  if (shareScene) {
    const actions = element("div");
    actions.className = "receipt-actions";
    const action = shareButton("Share", shareReceipt);
    action.classList.add("receipt-copy");
    actions.append(action);
    panel.append(actions, status);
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
  let selected = initial;
  if (options.length > 1) sceneSteps(panel, "metric", direction => show((selected + direction + options.length) % options.length),
    { anchor: reading });

  function show(index) {
    selected = index;
    value.textContent = options[index].value;
    caption.textContent = options[index].caption;
    buttons.forEach((choice, position) => choice.setAttribute("aria-pressed", String(position === index)));
  }
  show(initial);
  sceneTour(panel, options.map(() => 2600), () => selected, () => show(selected + 1));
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

function hasPhotoSource(source) {
  return typeof source === "string" && /^data:image\/(jpeg|png|webp|avif);base64,/.test(source);
}

function photoFrame(source, alt, className, open) {
  if (!hasPhotoSource(source)) return null;
  const picture = open ? button("", open) : element("span");
  picture.className = "polaroid " + className;
  if (open) picture.setAttribute("aria-label", "Enlarge photo" + (alt ? ": " + alt : ""));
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

export function polaroidSpread(photos, label, photoMs = 2500) {
  const panel = element("div");
  const viewer = mediaViewer("photo");
  panel.className = "polaroid-spread";
  panel.dataset.sceneInteraction = "";
  panel.setAttribute("role", "group");
  panel.setAttribute("aria-label", label);
  const surface = element("div");
  surface.className = "polaroid-surface";
  const status = element("span");
  status.className = "photo-position";
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  const pictures = photos.filter(photo => hasPhotoSource(photo?.src));
  if (!pictures.length) return panel;
  const dismissSwipe = entryCue(panel);
  const dots = pictures.map(() => element("i"));
  status.append(...dots);
  let current = 0;
  const front = photoFrame(pictures[0].src, pictures[0].alt, "spread-photo", () => {
    const photo = pictures[current];
    viewer.show(photo.src, photo.alt ?? label, photo.date);
  });
  front.dataset.position = "0";
  const slots = [{ offset: 0, frame: front }];
  for (const offset of pictures.length > 2 ? [-1, 1] : pictures.length === 2 ? [1] : []) {
    const frame = photoFrame(pictures[0].src, "", "spread-photo");
    frame.dataset.position = offset;
    frame.setAttribute("aria-hidden", "true");
    slots.push({ offset, frame });
    surface.append(frame);
  }
  surface.append(front);
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const wrapIndex = index => (index + pictures.length) % pictures.length;
  function selectPhoto(offset, automatic = false) {
    if (offset && (!automatic || current > 0)) dismissSwipe();
    const animate = offset && !reducedMotion.matches;
    const next = wrapIndex(current + offset);
    const motion = { duration: 380, easing: "cubic-bezier(.22,.7,.24,1)" };
    const previous = new Map();
    if (animate) {
      const visible = new Set(slots.map(slot => wrapIndex(next + slot.offset)));
      for (const { frame, offset: position } of slots) {
        const index = wrapIndex(current + position);
        const transform = getComputedStyle(frame).transform;
        previous.set(index, transform);
        if (!visible.has(index)) {
          const leaving = frame.cloneNode(true);
          surface.prepend(leaving);
          leaving.animate([
            { transform, opacity: 1 },
            { transform: `translateX(${-offset * 56}px) ${transform}`, opacity: 0 },
          ], motion).finished.then(() => leaving.remove());
        }
      }
    }
    surface.style.removeProperty("--photo-drag");
    current = next;
    const photo = pictures[current];
    front.firstElementChild.alt = photo.alt ?? "";
    front.setAttribute("aria-label", "Enlarge photo: " + (photo.alt ?? label));
    for (const slot of slots) {
      slot.animation?.cancel();
      const index = wrapIndex(current + slot.offset);
      slot.frame.firstElementChild.src = pictures[index].src;
      if (animate) {
        const target = getComputedStyle(slot.frame).transform;
        const origin = previous.get(index);
        slot.animation = slot.frame.animate([
          { transform: origin ?? `translateX(${offset * 56}px) ${target}`, opacity: origin ? 1 : 0 },
          { transform: target, opacity: 1 },
        ], motion);
      }
    }
    status.setAttribute("aria-label", "Photo " + (current + 1) + " of " + pictures.length);
    dots.forEach((dot, i) => dot.classList.toggle("selected", i === current));
  }
  const controls = element("div");
  controls.className = "collectible-controls photo-controls";
  const swipeHint = element("span", "← Swipe to browse →");
  swipeHint.className = "interaction-hint";
  controls.append(status, swipeHint);
  controls.hidden = pictures.length < 2;
  if (pictures.length > 1) {
    sceneTour(panel, pictures.map(() => photoMs), () => current, () => selectPhoto(1, true));
    sceneSteps(panel, "photo", selectPhoto, { anchor: surface });
    surface.dataset.localTouch = "";
    horizontalDrag(surface, {
      move: dx => {
        dismissSwipe();
        surface.dataset.dragging = "";
        surface.style.setProperty("--photo-drag", dx + "px");
      },
      release: dx => {
        if (dx) selectPhoto(-Math.sign(dx));
        delete surface.dataset.dragging;
        surface.style.removeProperty("--photo-drag");
      },
    });
    horizontalWheel(surface, selectPhoto);
  }
  panel.append(surface, controls, viewer.dialog);
  selectPhoto(0);
  return panel;
}

export function polaroidPile(photos, label, { captions = true } = {}) {
  const panel = element("div");
  const pile = element("div");
  const viewer = mediaViewer("photo");
  pile.className = "polaroid-pile";
  pile.dataset.sceneInteraction = "";
  pile.setAttribute("role", "group");
  pile.setAttribute("aria-label", label);
  let foreground;
  panel.className = "off-menu-pile";
  const hints = element("div");
  hints.className = "pile-hints";
  hints.append(interactionHint("Tap a photo to bring it forward"), interactionHint("Tap again to zoom.", "expand"));
  const dismissPile = entryCue(panel);
  let raisedByViewer = false;
  function choose(print) {
    raise(print);
    raisedByViewer = true;
    panel.dataset.selected = "";
  }
  function raise(photo) {
    foreground?.setAttribute("aria-pressed", "false");
    photo.setAttribute("aria-pressed", "true");
    foreground = photo;
  }
  for (const photo of photos) {
    const frame = photoFrame(photo.src, "", "pile-photo");
    if (!frame) continue;
    const print = button("", () => {
      if (foreground === print && raisedByViewer) {
        dismissPile();
        viewer.show(photo.src, captions ? photo.alt ?? label : "", captions ? photo.date : null, photo.alt ?? label);
      } else choose(print);
    });
    print.className = "pile-print";
    print.setAttribute("aria-label", photo.alt ?? label);
    print.setAttribute("aria-pressed", "false");
    print.append(frame, annotationIcon(expandPath));
    pile.append(print);
  }
  if (pile.firstElementChild) raise(pile.firstElementChild);
  const prints = [...pile.children];
  if (prints.length > 1) sceneSteps(pile, "photo", direction => {
    choose(prints[(prints.indexOf(foreground) + direction + prints.length) % prints.length]);
  }, { anchor: pile });
  if (prints.length) sceneTour(panel, prints.map(() => 2000), () => prints.indexOf(foreground), () => {
    if (raisedByViewer) dismissPile();
    raisedByViewer = false;
    delete panel.dataset.selected;
    raise(prints[prints.indexOf(foreground) + 1]);
  });
  panel.append(pile, hints, viewer.dialog);
  return panel;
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
  title.setAttribute("aria-live", "polite");
  const stamp = element("span");
  stamp.className = "reaction-stamp";
  stamp.setAttribute("aria-hidden", "true");
  card.append(artwork, title, stamp);
  const feedback = element("div");
  feedback.className = "reaction-feedback";
  feedback.setAttribute("role", "status");
  const upcoming = card.cloneNode(true);
  upcoming.classList.add("reaction-upcoming");
  upcoming.setAttribute("aria-hidden", "true");
  upcoming.querySelector(".reaction-name").removeAttribute("aria-live");
  stack.append(upcoming, card, feedback);

  function choiceButton(label, isLoved) {
    const control = button("", () => guess(isLoved));
    control.className = "reaction-option";
    control.dataset.verdict = isLoved ? "loved" : "meh";
    const mark = element("span");
    mark.append(isLoved ? heartIcon() : reactionIcon("M5 3 27 25M27 3 5 25"));
    mark.setAttribute("aria-hidden", "true");
    const hint = element("span", isLoved ? "Swipe right" : "Swipe left");
    hint.className = "reaction-direction";
    control.setAttribute("aria-label", label);
    control.append(mark, element("span", label), hint);
    return control;
  }
  const options = element("div");
  options.className = "reaction-options";
  const meh = choiceButton("Meh", false);
  const loved = choiceButton("Loved", true);
  options.append(meh, loved);
  const replay = button("Play again", () => {
    delete panel.dataset.complete;
    panel.dispatchEvent(new Event("reel:answer", { bubbles: true }));
    index = scored = 0;
    render();
    meh.focus({ preventScroll: true });
  });
  replay.className = "reaction-replay";
  panel.append(progress, stack, options);
  let index = 0;
  let scored = 0;
  let answered = false;
  let toss;
  let restoreFocus = false;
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
    progress.textContent = "Food " + (index + 1) + " of " + rounds.length;
    stamp.textContent = "";
    delete stamp.dataset.verdict;
    fillCard(card, rounds[index]);
    upcoming.hidden = index + 1 >= rounds.length;
    if (!upcoming.hidden) fillCard(upcoming, rounds[index + 1]);
    stack.style.removeProperty("--reveal");
    feedback.replaceChildren();
    meh.disabled = loved.disabled = answered = false;
    meh.removeAttribute("data-chosen");
    loved.removeAttribute("data-chosen");
  }

  function fillCard(target, round) {
    const art = target.querySelector(".reaction-art");
    target.querySelector(".reaction-name").textContent = round.name;
    // Use an ordinary transparent image so WebKit need not composite a masked sprite.
    art.textContent = round.icon;
    if (!round.artwork) return;
    const image = new Image();
    image.alt = "";
    image.draggable = false;
    image.addEventListener("error", () => image.replaceWith(round.icon), { once: true });
    image.src = round.artwork;
    art.replaceChildren(image);
  }

  function guess(choice, dx = 0) {
    if (answered) return;
    playEffect(panel, choice ? "swipe-right" : "swipe-left");
    const round = rounds[index];
    const correct = choice === round.loved;
    if (correct) scored++;
    restoreFocus = options.contains(document.activeElement);
    answered = meh.disabled = loved.disabled = true;
    (choice ? loved : meh).setAttribute("data-chosen", "");

    if (reducedMotion.matches) return next();
    stack.style.setProperty("--reveal", 1);
    const direction = choice ? 1 : -1;
    toss = card.animate([
      { transform: `translateX(${dx}px) rotate(${dx / 14}deg)`, opacity: 1 },
      { transform: `translateX(${direction * (panel.offsetWidth + Math.abs(dx))}px) rotate(${direction * 24}deg)`, opacity: 0 },
    ], { duration: 260, easing: "ease-out", fill: "forwards" });
    toss.finished.then(next, () => {});
  }

  function next() {
    const keepFocus = restoreFocus && document.activeElement === document.body && panel.closest(".active");
    if (index < rounds.length - 1) {
      index++;
      render();
      if (keepFocus) meh.focus({ preventScroll: true });
    } else {
      toss?.cancel();
      stack.dataset.revealed = "";
      panel.dataset.finished = "";
      panel.dataset.complete = "";
      panel.dispatchEvent(new Event("reel:answer", { bubbles: true }));
      progress.textContent = "All foods guessed";
      feedback.replaceChildren(element("strong", Math.round(100 * scored / rounds.length) + "%"),
        element("p", scored + " of " + rounds.length + " correct"), replay);
      if (keepFocus) replay.focus({ preventScroll: true });
    }
  }

  horizontalDrag(card, {
    enabled: () => !answered,
    move: dx => {
      card.dataset.dragging = "";
      stack.style.setProperty("--reveal", Math.min(1, Math.abs(dx) / 130));
      card.style.setProperty("--reaction-drag", dx + "px");
      card.style.setProperty("--reaction-angle", dx / 14 + "deg");
      stamp.style.setProperty("--stamp-opacity", Math.min(1, Math.abs(dx) / 58));
      stamp.dataset.verdict = dx > 0 ? "loved" : "meh";
      stamp.textContent = dx > 0 ? "Loved" : "Meh";
    },
    release: dx => {
      clearDrag();
      if (dx) guess(dx > 0, dx);
      else stack.style.removeProperty("--reveal");
    },
  });
  sceneSteps(panel, "reaction", direction => guess(direction > 0), { keyboardOnly: true });
  render();
  return panel;
}

export function pinnedPhotoChoices(names, photos) {
  return new Map(names.map(name => {
    const choice = element("button");
    choice.className = "answer photo-answer polaroid";
    const entry = photos?.[name.toLowerCase()];
    const source = entry?.src ?? entry;
    const photo = photoFrame(source, "", "photo-answer-image");
    const placeholder = element("span", name[0]);
    placeholder.className = "photo-answer-placeholder";
    placeholder.setAttribute("aria-hidden", "true");
    choice.append(photo ?? placeholder, element("span", name));
    return [name, choice];
  }));
}

export function familyPhotoTiles(appearances, photos) {
  const panel = element("div");
  panel.dataset.sceneInteraction = "";
  const viewer = mediaViewer("photo");
  const list = statTiles(appearances.map(({ name, breakdown, total }) => [
    "With " + name,
    breakdown.length ? breakdown.join(" · ") : Number.isFinite(total) ? total.toLocaleString("en-US") : "Pending",
  ]));
  appearances.forEach(({ role, name }, index) => {
    const entry = photos?.[role];
    const source = entry?.src ?? entry;
    const label = entry?.alt ?? "Finn with " + name;
    const picture = photoFrame(source, label, "cast-photo", () => {
      viewer.dialog.dataset.cast = role;
      viewer.show(source, label, entry?.date);
    });
    if (!picture) return;
    picture.dataset.cast = role;
    picture.append(annotationIcon(expandPath));
    const row = list.children[index];
    row.classList.add("with-portrait");
    row.firstElementChild.prepend(picture);
  });
  if (list.querySelectorAll(".cast-photo").length === appearances.length) list.classList.add("cast-polaroids");
  panel.append(list, viewer.dialog);
  return panel;
}

export function flavorUniverse(groups, { portrait, cutout } = {}) {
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
  if (portrait) {
    const face = element("img");
    face.className = "flavor-sun-face";
    if (cutout) face.classList.add("flavor-sun-cutout");
    face.src = portrait;
    face.alt = "";
    center.append(face);
  }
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
    const planet = button("", () => explore(index));
    planet.className = "flavor-planet";
    const icon = element("span", group.icon);
    icon.setAttribute("aria-hidden", "true");
    planet.append(icon);
    planet.style.setProperty("--planet-color", group.color);
    if (Number.isFinite(group.scale)) {
      planet.style.setProperty("--planet-scale", group.scale);
    } else if (Number.isFinite(group.meals)) {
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
    const chip = button(label, () => explore(index));
    chip.style.setProperty("--planet-color", color);
    filters.append(chip);
    return chip;
  });
  const dismissPlanets = entryCue(panel);
  panel.append(sky, interactionHint("Tap a planet."), filters, detail);
  let selected = 0;
  if (groups.length > 1) sceneSteps(panel, "food category", direction => explore((selected + direction + groups.length) % groups.length),
    { anchor: sky });

  function explore(index) {
    dismissPlanets();
    select(index);
    playEffect(panel, "planet", { rate: 2 ** ([0, 2, 4, 7, 9][index % 5] / 12) });
  }

  function select(index) {
    selected = index;
    planets.forEach((planet, i) => planet.setAttribute("aria-pressed", String(i === index)));
    chips.forEach((chip, i) => chip.setAttribute("aria-pressed", String(i === index)));
    portions.forEach((portion, i) => {
      portion.dataset.selected = String(i === index);
      portion.setAttribute("aria-hidden", String(i !== index));
    });
  }

  select(0);
  const samples = [...new Set([0, Math.floor(groups.length / 2), groups.length - 1])];
  // A revisit can start on the final planet, so give each stop a full read.
  sceneTour(panel, samples.map(() => 3000), () => samples.findLastIndex(i => i <= selected), () => {
    select(samples.find(i => i > selected));
  });
  return panel;
}

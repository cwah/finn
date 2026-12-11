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

function drawClock(canvas, bins, selected) {
  const context = canvas.getContext("2d");
  context.setTransform(2, 0, 0, 2, 0, 0);
  context.clearRect(0, 0, CENTER * 2, CENTER * 2);
  context.lineCap = "butt";
  bins.forEach((bin, index) => {
    const { milk, solids } = bin;
    const start = ANGLE_ORIGIN + (index - 0.5) * SLICE;
    const drawRing = (radius, width, color) => {
      context.beginPath();
      context.arc(CENTER, CENTER, radius, start + 0.004, start + SLICE - 0.004);
      context.lineWidth = width;
      context.strokeStyle = color;
      context.stroke();
    };
    const coverage = bin.eligibleMinutes ?? bin.observedDays;
    const recorded = bin.recordedSleepMinutes ?? bin.sleepDays;
    const fraction = coverage ? recorded / coverage : 0;
    const sleepColor = coverage ? "hsl(182 64% " + (16 + Math.min(fraction, 1) * 65) + "%)" : "#28252e";
    drawRing(105, 20, sleepColor);
    drawRing(86, 10, milk ? "rgba(255,150,139," + Math.min(0.99, 0.38 + milk / 18) + ")" : "#35272b");
    drawRing(73, 9, solids ? "rgba(208,244,119," + Math.min(0.99, 0.4 + solids / 14) + ")" : "#303426");
  });

  const angle = ANGLE_ORIGIN + selected * SLICE;
  context.beginPath();
  context.moveTo(CENTER + Math.cos(angle) * 63, CENTER + Math.sin(angle) * 63);
  context.lineTo(CENTER + Math.cos(angle) * 124, CENTER + Math.sin(angle) * 124);
  context.lineWidth = 2;
  context.strokeStyle = "#fff9ec";
  context.stroke();

  context.fillStyle = "#f5f0e8";
  context.font = "600 10px sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  for (const [text, x, y] of [["MIDNIGHT", 160, 29], ["6 AM", 298, 160], ["NOON", 160, 291], ["6 PM", 22, 160]]) {
    context.fillText(text, x, y);
  }
}

export function rhythmExplorer(months, { demo = false } = {}) {
  const panel = element("div");
  panel.className = "rhythm-panel";
  panel.dataset.sceneInteraction = "";
  let selectedMonth = demo ? 0 : months.length - 1;
  let selectedBin = 24;
  let handPosition = selectedBin;
  let pointerId = null;
  let pendingHand = handPosition;
  let frame = 0;

  const chart = element("canvas");
  chart.width = 640;
  chart.height = 640;
  chart.tabIndex = 0;
  chart.setAttribute("role", "slider");
  chart.setAttribute("aria-label", "Time of day on a 24-hour clock");
  chart.setAttribute("aria-valuemin", "0");
  chart.setAttribute("aria-valuemax", String(BINS - 1));

  const legend = element("ul");
  legend.className = "rhythm-legend";
  for (const [kind, label] of [
    ["sleep", "Brighter teal = more time asleep that month"], ["milk", "Milk feeds"], ["solids", "Solids"], ["missing", "No sleep coverage"],
  ]) {
    const item = element("li", label);
    item.dataset.ring = kind;
    legend.append(item);
  }

  const controls = element("div");
  controls.className = "rhythm-controls";
  const month = element("select");
  for (const [index, entry] of months.entries()) {
    const option = element("option", entry.name);
    option.value = index;
    month.append(option);
  }
  month.value = selectedMonth;
  const monthLabel = element("label", "Month");
  monthLabel.append(month);

  controls.append(monthLabel);

  const timeValue = element("strong");
  timeValue.className = "rhythm-time";
  timeValue.setAttribute("aria-hidden", "true");
  const clock = element("div");
  clock.className = "rhythm-clock";
  clock.append(chart, timeValue);

  const readout = element("output");
  readout.className = "rhythm-readout";
  readout.setAttribute("aria-live", "polite");
  panel.append(clock, legend, controls, readout);
  if (!demo) {
    const coverage = element("p", "Periods without recordings may include sleep or awake time.");
    coverage.className = "rhythm-coverage";
    panel.append(coverage);
  }

  function update() {
    const bins = months[selectedMonth].bins;
    const bin = bins[selectedBin];
    const label = timeLabel(selectedBin);
    chart.setAttribute("aria-valuetext", label);
    chart.setAttribute("aria-valuenow", String(selectedBin));
    timeValue.textContent = label;
    if (demo) {
      readout.textContent = bin.observedDays
        ? label + " · Sleep on " + bin.sleepDays + " of " + bin.observedDays + " sample days · " + bin.milk + " milk, " + bin.solids + " solids"
        : label + " · No sample observations";
    } else {
      const sleep = bin.eligibleMinutes
        ? Math.round(bin.recordedSleepMinutes) + " of " + Math.round(bin.eligibleMinutes) + " min asleep across " + bin.eligibleDays + " days with sleep recordings"
        : "No sleep coverage";
      readout.textContent = label + " · " + sleep + " · " + bin.milk + " milk, " + bin.solids + " solids";
    }
    drawClock(chart, bins, handPosition);
  }

  month.addEventListener("change", () => {
    selectedMonth = Number(month.value);
    update();
  });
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
      handPosition = pendingHand;
      const bin = Math.round(handPosition) % BINS;
      if (bin === selectedBin) {
        drawClock(chart, months[selectedMonth].bins, handPosition);
        return;
      }
      selectedBin = bin;
      update();
    });
  }

  chart.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0) return;
    const { radius, position } = clockPoint(event);
    if (radius < 0.18 || radius > 0.405) return;
    pointerId = event.pointerId;
    chart.setPointerCapture(pointerId);
    chart.classList.add("sweeping");
    moveHand(position);
  });
  chart.addEventListener("pointermove", event => {
    if (event.pointerId !== pointerId) return;
    const { radius, position } = clockPoint(event);
    if (radius >= 0.1) moveHand(position);
  });
  chart.addEventListener("lostpointercapture", () => {
    pointerId = null;
    chart.classList.remove("sweeping");
  });
  chart.addEventListener("keydown", event => {
    const moves = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -4, PageUp: 4,
      Home: -BINS, End: BINS };
    if (!Object.hasOwn(moves, event.key)) return;
    event.preventDefault();
    selectedBin = Math.max(0, Math.min(BINS - 1, selectedBin + moves[event.key]));
    handPosition = selectedBin;
    update();
  });
  update();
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
  const flip = button("Flip card", () => {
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
  });
  flip.setAttribute("aria-pressed", "false");
  const next = button("Next card", () => move(1));
  controls.append(previous, flip, next);
  previous.disabled = next.disabled = cards.length < 2;
  stack.append(card);
  panel.append(stack, controls, status);

  function takeCurrentCard() {
    stack.querySelector(".collectible-outgoing")?.remove();
    card.getAnimations().forEach(animation => animation.cancel());
    if (reducedMotion.matches) return null;
    const outgoing = card.cloneNode(true);
    outgoing.classList.add("collectible-outgoing");
    outgoing.setAttribute("aria-hidden", "true");
    stack.append(outgoing);
    return outgoing;
  }

  function animateOutgoing(outgoing, frames, options) {
    const animation = outgoing.animate(frames, options);
    animation.onfinish = () => outgoing.remove();
  }

  function move(offset) {
    const outgoing = takeCurrentCard();
    selected = (selected + offset + cards.length) % cards.length;
    flipped = false;
    update();
    if (outgoing) {
      animateOutgoing(outgoing, [
        { transform: "translateX(0) rotate(0)", opacity: 1 },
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
    name.textContent = current.title;
    body.textContent = flipped ? current.detail : current.caption;
    status.textContent = "Card " + (selected + 1) + " of " + cards.length + " · " + current.title + (flipped ? " · " + current.detail : "");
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
    detail.hidden = true;
    caption.append(detail);
    record.append(disc, caption);
    choices.set(label, record);
    return () => {
      center.textContent = share.toFixed(1) + "%";
      record.setAttribute("aria-label", label + ", " + center.textContent +
        (Number.isFinite(time) ? ", " + hours.format(time) + " hours" : ""));
      if (Number.isFinite(time)) {
        detail.textContent = hours.format(time) + " hours";
        detail.hidden = false;
      }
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
  const rows = foods.map(([name, meals]) => {
    const row = element("li");
    row.append(element("span", name), element("strong", String(meals)));
    const bar = element("meter");
    bar.max = foods[0][1];
    bar.value = meals;
    bar.setAttribute("aria-label", name + " meals");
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
  let start;
  target.addEventListener("pointerdown", event => {
    if (!enabled() || !event.isPrimary || event.button !== 0) return;
    start = { x: event.clientX, y: event.clientY };
    target.setPointerCapture(event.pointerId);
  });
  target.addEventListener("pointermove", event => {
    if (!event.isPrimary || !start) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    move(Math.abs(dx) > Math.abs(dy) ? dx : 0);
  });
  target.addEventListener("pointercancel", cancel);
  target.addEventListener("lostpointercapture", cancel);
  function cancel() {
    if (!start) return;
    start = null;
    release(0);
  }
  target.addEventListener("pointerup", event => {
    if (!event.isPrimary || !start) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    start = null;
    release(Math.abs(dx) >= 42 && Math.abs(dx) > Math.abs(dy) * 1.25 ? dx : 0);
  });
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
  const card = element("p");
  card.className = "reaction-card";
  const progress = element("p");
  progress.className = "reaction-progress";
  const feedback = element("p");
  feedback.className = "reaction-feedback";
  feedback.setAttribute("role", "status");
  const options = element("div");
  options.className = "collectible-controls";
  const meh = button("← Meh", () => guess(false));
  const loved = button("Loved →", () => guess(true));
  const advance = button("Next food", next);
  options.append(meh, loved);
  panel.append(progress, card, options, feedback, advance);
  let index = 0;
  let scored = 0;
  let answered = false;
  let toss;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

  function clearDrag() {
    card.style.removeProperty("--reaction-drag");
    card.style.removeProperty("--reaction-angle");
    delete card.dataset.dragging;
  }

  function render() {
    toss?.cancel();
    const round = rounds[index];
    progress.textContent = "Food " + (index + 1) + " of " + rounds.length;
    card.textContent = round.label;
    feedback.textContent = "";
    meh.disabled = loved.disabled = answered = false;
    advance.hidden = true;
  }
  function guess(choice, dx = 0) {
    if (answered) return;
    const round = rounds[index];
    const correct = choice === round.loved;
    if (correct) scored++;
    answered = meh.disabled = loved.disabled = true;
    feedback.textContent = (correct ? "You got it. " : "") + (round.loved ? "Finn loved it." : "Finn thought it was meh.");
    advance.hidden = false;
    advance.textContent = index === rounds.length - 1 ? "See your score" : "Next food";
    if (!reducedMotion.matches) {
      const direction = choice ? 1 : -1;
      toss = card.animate([
        { transform: `translateX(${dx}px) rotate(${dx / 14}deg)`, opacity: 1 },
        { transform: `translateX(${direction * (panel.offsetWidth + Math.abs(dx))}px) rotate(${direction * 24}deg)`, opacity: 0 },
      ], { duration: 260, easing: "ease-out", fill: "forwards" });
    }
    advance.focus({ preventScroll: true });
  }
  function next() {
    if (advance.textContent === "Play again") {
      index = scored = 0;
      render();
      meh.focus({ preventScroll: true });
    } else if (index < rounds.length - 1) {
      index++;
      render();
      meh.focus({ preventScroll: true });
    } else {
      toss?.cancel();
      progress.textContent = "All foods guessed";
      card.textContent = scored + " / " + rounds.length + " correct";
      feedback.textContent = "";
      advance.textContent = "Play again";
    }
  }
  horizontalDrag(card, {
    enabled: () => !answered,
    move: dx => {
      card.dataset.dragging = "";
      card.style.setProperty("--reaction-drag", dx + "px");
      card.style.setProperty("--reaction-angle", dx / 14 + "deg");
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

export function gardenFoodSummary(categories) {
  const list = element("dl");
  list.className = "garden-foods";
  const format = new Intl.NumberFormat("en-US");
  for (const [label, count, rankedItems] of categories) {
    const category = element("div");
    const heading = element("dt", label);
    if (Number.isFinite(count)) {
      const total = element("span", format.format(count) + " tried");
      total.className = "garden-count";
      heading.append(total);
    }
    category.append(heading);
    if (rankedItems?.length) {
      const details = element("dd");
      const cloud = element("ul");
      cloud.setAttribute("role", "list");
      cloud.className = "garden-cloud";
      const topMeals = Math.max(...rankedItems.map(([, meals]) => meals));
      for (const [name, meals] of rankedItems) {
        const item = element("li", name);
        const countLabel = format.format(meals) + (meals === 1 ? " meal" : " meals");
        item.title = countLabel;
        item.setAttribute("aria-label", name + " · " + countLabel);
        item.style.setProperty("--word-scale", String(0.88 + 0.45 * meals / topMeals));
        cloud.append(item);
      }
      details.append(cloud);
      category.append(details);
    }
    list.append(category);
  }
  return list;
}

import { sceneTour, horizontalDrag, horizontalWheel, sceneSteps, shareButton } from "/shared/reel-interactions.js";

const width = 1080;
const height = 1350;
const palette = {
  dining: ["#d0f477", "#18251a", "#90bc36", "#4bc8a0"],
  dreamland: ["#c5ffff", "#251c3b", "#6054b4", "#64dce1"],
  paparazzi: ["#ff968b", "#321c2b", "#c76182", "#f3a364"],
  "time-machine": ["#bfb9ff", "#211e3c", "#807de9", "#e29dcb"],
};
const headingFont = '"Special Gothic Expanded One", sans-serif';
const bodyFont = '"DM Sans", sans-serif';
const statFont = "Anton, sans-serif";
const featureStatFont = "183px " + statFont;

function text(ctx, value, x, y, font, color, maxWidth = width - 144) {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.fillText(value, x, y, maxWidth);
}

function photo(ctx, image, x, y, w, h, position = "50% 50%", border = 2, zoom = 1) {
  const [px, py = 50] = String(position).match(/\d+(?:\.\d+)?(?=%)/g)?.map(Number) ?? [50, 50];
  const scale = zoom * Math.max(w / image.naturalWidth, h / image.naturalHeight);
  const dw = image.naturalWidth * scale;
  const dh = image.naturalHeight * scale;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, w === h ? 8 : 22);
  ctx.clip();
  ctx.drawImage(image, x + (w - dw) * px / 100, y + (h - dh) * py / 100, dw, dh);
  ctx.restore();
  ctx.strokeStyle = "#fff7df92";
  ctx.lineWidth = border;
  ctx.stroke();
}

function albumCover(ctx, image, x, y, size, accent, position, zoom = 1) {
  const rim = 13;
  ctx.save();
  const finish = ctx.createLinearGradient(x, y, x + size, y + size);
  finish.addColorStop(0, accent);
  finish.addColorStop(.33, "#544961");
  finish.addColorStop(.7, "#292338");
  finish.addColorStop(1, accent + "a6");
  ctx.shadowColor = "#120d20b8";
  ctx.shadowBlur = 21;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = finish;
  ctx.beginPath();
  ctx.roundRect(x, y, size, size, 9);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = "#fff4ee78";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x + 2, y + 2, size - 4, size - 4, 7);
  ctx.stroke();
  photo(ctx, image, x + rim, y + rim, size - rim * 2, size - rim * 2, position, 1, zoom);
  ctx.fillStyle = "#140f2273";
  ctx.fillRect(x + 5, y + 8, 4, size - 16);
  ctx.fillStyle = "#fff5ed91";
  ctx.fillRect(x + 9, y + 8, 1, size - 16);
}

function background(ctx, base, glow, highlight) {
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, width, height);
  for (const [x, y, rx, ry, color] of [
    [width * .97, 20, 700, 410, glow],
    [30, height * .97, 660, 470, highlight],
  ]) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(rx, ry);
    const flare = ctx.createRadialGradient(0, 0, .04, 0, 0, 1);
    flare.addColorStop(0, color + "97");
    flare.addColorStop(.45, color + "42");
    flare.addColorStop(1, color + "00");
    ctx.fillStyle = flare;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  ctx.strokeStyle = "#fdf0ff52";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(30, 30, width - 60, height - 60, 27);
  ctx.stroke();
}

function hero(ctx, card, accent, y, maxWidth, lines = [card.caption], font = featureStatFont) {
  text(ctx, card.value, 72, y, font, accent, maxWidth);
  lines.forEach((line, index) => text(ctx, line, 75, y + 92 + index * 62,
    "600 54px " + bodyFont, "#fff5f4", maxWidth));
}

function rows(ctx, card, accent, { x = 72, y, size = 68, w = 936 }) {
  card.rows.forEach(({ label, value }, index) => {
    const line = y + index * size;
    ctx.fillStyle = "#fff8ee38";
    ctx.fillRect(x, line - 60, w, 2);
    if (card.key === "time-machine") {
      text(ctx, value, x, line, "650 48px " + bodyFont, accent, 190);
      text(ctx, label, x + 213, line, "600 57px " + bodyFont, "#fff5f4", w - 213);
    } else {
      text(ctx, label, x, line, "600 55.5px " + bodyFont, "#fff5f4", w * .69);
      ctx.textAlign = "right";
      text(ctx, value, x + w, line, "700 55.5px " + bodyFont, accent, w * .28);
      ctx.textAlign = "left";
    }
  });
}

function filmstrip(ctx, image, w, h) {
  const edge = 40, inset = 16, gap = 16;
  const frame = (h - 2 * inset - gap) / 2;
  ctx.fillStyle = "#141118";
  ctx.strokeStyle = "#ffdcc178";
  ctx.lineWidth = 2;
  ctx.shadowColor = "#10071288";
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 12;
  ctx.beginPath();
  ctx.roundRect(0, 0, w, h, 7);
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.stroke();
  ctx.fillStyle = "#ffecd6";
  for (let i = 0; i < 24; i++) {
    const y = (i + .5) * h / 24;
    for (const x of [edge / 2, w - edge / 2]) {
      ctx.beginPath();
      ctx.roundRect(x - 10, y - 7, 20, 14, 3);
      ctx.fill();
    }
  }
  const half = image.naturalHeight / 2;
  for (let i = 0; i < 2; i++) {
    ctx.drawImage(image, 0, i * half, image.naturalWidth, half,
      edge, inset + i * (frame + gap), w - 2 * edge, frame);
  }
}

function drawCard(canvas, card, images, index, count) {
  const ctx = canvas.getContext("2d");
  const [accent, base, glow, highlight] = palette[card.key];
  background(ctx, base, glow, highlight);
  text(ctx, "Finn Unwrapped 2026", 72, 107, "700 40.5px " + bodyFont, accent);
  ctx.textAlign = "right";
  text(ctx, [index + 1, count].map(n => String(n).padStart(2, "0")).join("/"), 1008, 107,
    "700 40.5px " + bodyFont, accent);
  ctx.textAlign = "left";
  text(ctx, card.title, 72, 224, "93px " + headingFont, "#fff5f4");
  const [first, second] = images;
  const position = card.photos[0].position;

  switch (card.key) {
    case "dining":
      albumCover(ctx, first, 612, 276, 396, accent, position, card.photos[0].zoom ?? 1.08);
      hero(ctx, card, accent, 525, 501, ["different foods", "tried"]);
      text(ctx, "MOST SERVED FOODS", 72, 788, "750 43.5px " + bodyFont, accent);
      rows(ctx, card, accent, { y: 880, size: 95 });
      break;
    case "dreamland":
      if (!card.rows.length) {
        albumCover(ctx, first, 174, 274, 732, accent, position);
        ctx.textAlign = "center";
        text(ctx, card.value, width / 2, 1182, "161px " + statFont, accent);
        text(ctx, card.caption, width / 2, 1256, "600 52px " + bodyFont, "#fff5f4");
        ctx.textAlign = "left";
        break;
      }
      albumCover(ctx, first, 578, 290, 430, accent, position);
      hero(ctx, card, accent, 552, 465, ["of his life asleep", "(estimated)"]);
      rows(ctx, card, accent, { y: 938, size: 109 });
      break;
    case "paparazzi": {
      const aspect = first.naturalWidth / first.naturalHeight;
      const photoWidth = card.filmstrip ? 414 : Math.min(292, 945 * aspect);
      const photoHeight = card.filmstrip ? 940 : photoWidth / aspect;
      const photoLeft = 1008 - photoWidth;
      const columnWidth = photoLeft - 72 - 44;
      ctx.save();
      ctx.translate(photoLeft + photoWidth / 2, 285 + photoHeight / 2);
      ctx.rotate(Math.PI / 60);
      if (card.filmstrip) {
        ctx.translate(-photoWidth / 2, -photoHeight / 2);
        filmstrip(ctx, first, photoWidth, photoHeight);
      } else {
        photo(ctx, first, -photoWidth / 2, -photoHeight / 2, photoWidth, photoHeight);
      }
      ctx.restore();
      text(ctx, card.value, 72, 514, featureStatFont, accent, columnWidth);
      text(ctx, card.caption.replace(/ by parents$/, ""), 75, 607, "650 59px " + bodyFont, "#fff5f4", columnWidth - 3);
      text(ctx, "by parents", 75, 670, "600 48px " + bodyFont, "#fff5f4", columnWidth - 3);
      card.rows.forEach(({ label, value }, index) => {
        const y = 775 + index * 161;
        ctx.fillStyle = "#fff8ee38";
        ctx.fillRect(72, y - 55, columnWidth, 2);
        text(ctx, label, 72, y, "600 49px " + bodyFont, "#fff5f4", columnWidth);
        text(ctx, value, 72, y + 72, "750 68px " + bodyFont, accent, columnWidth);
      });
      break;
    }
    case "time-machine":
      if (second) {
        albumCover(ctx, first, 515, 270, 269, accent, position);
        albumCover(ctx, second, 699, 326, 309, accent, card.photos[1].position);
      } else {
        albumCover(ctx, first, 659, 285, 349, accent, position);
      }
      hero(ctx, card, accent, 540, 432);
      rows(ctx, card, accent, { y: 773, size: Math.min(88, 450 / Math.max(1, card.rows.length - 1)) });
      break;
  }
}

function png(canvas, name) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => {
      if (blob) resolve(new File([blob], name + ".png", { type: "image/png" }));
      else reject(new Error("Could not create a card image"));
    }, "image/png");
  });
}

function download(file) {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

async function share(files, fallback, report) {
  if (navigator.canShare?.({ files })) {
    try {
      await navigator.share({ files, title: "Finn Unwrapped 2026" });
      report("share-completed");
      return;
    } catch (error) {
      if (error.name === "AbortError") {
        report("share-canceled");
        return;
      }
      report("share-failed");
    }
  }
  download(fallback);
  report("download-requested");
}

export function finnaleDeck(cards, log) {
  const panel = document.createElement("div");
  panel.className = "finnale-deck";
  panel.dataset.sceneInteraction = panel.dataset.scenePlayback = "";
  const stage = document.createElement("div");
  stage.className = "finnale-stage";
  stage.dataset.localTouch = "";
  stage.tabIndex = 0;
  stage.setAttribute("role", "group");
  stage.setAttribute("aria-label", "Recap cards. Swipe or use the left and right arrow keys.");
  const strip = document.createElement("div");
  strip.className = "finnale-strip";
  stage.append(strip);
  const actions = document.createElement("div");
  actions.className = "finnale-actions";
  const feedback = document.createElement("p");
  feedback.className = "finnale-feedback";
  feedback.setAttribute("role", "status");
  const files = [];
  let collection;
  let active = 0;
  // Capture the target before opening the share sheet, which can suspend playback.
  function shareTarget(target, images, fallback) {
    return share(images, fallback, outcome => {
      log?.({ scene: "finnale", action: outcome + "-" + target });
    });
  }
  const cardAction = shareButton("Save card", async () => {
    const file = files[active];
    if (file) await shareTarget(cards[active].key, [file], file);
  });
  const collectionAction = shareButton("Save collection", async () => {
    if (collection) await shareTarget("collection", files, collection);
  });
  actions.append(cardAction, collectionAction);
  const canvases = cards.map(card => {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", [card.title, card.value + " " + card.caption,
      ...card.photos.map(item => item.alt), ...card.rows.map(({ label, value }) => label + " " + value)].join(". "));
    strip.append(canvas);
    return canvas;
  });
  function updateControls() {
    const file = files[active];
    cardAction.dataset.action = "card-button-" + cards[active].key;
    collectionAction.dataset.action = "collection-button";
    cardAction.disabled = !file;
    cardAction.lastElementChild.textContent = file && navigator.canShare?.({ files: [file] }) ? "Share card" : "Save card";
    collectionAction.disabled = !collection;
    collectionAction.lastElementChild.textContent = collection && navigator.canShare?.({ files }) ? "Share collection" : "Save collection";
  }

  function select(index) {
    active = Math.max(0, Math.min(cards.length - 1, index));
    strip.style.setProperty("--finnale-index", active);
    canvases.forEach((canvas, position) => canvas.setAttribute("aria-hidden", String(position !== active)));
    updateControls();
  }

  const move = delta => select(active + delta);
  sceneTour(panel, cards.map(() => 4000), () => active, () => move(1));
  sceneSteps(panel, "recap card", move, {
    anchor: stage, atStart: () => active === 0, atEnd: () => active === cards.length - 1,
  });
  horizontalDrag(stage, {
    enabled: () => cards.length > 1,
    move: dx => {
      const boundary = (active === 0 && dx > 0) || (active === cards.length - 1 && dx < 0);
      const cap = stage.clientWidth * (boundary ? .12 : .8);
      strip.dataset.dragging = "";
      strip.style.setProperty("--finnale-drag", `${Math.sign(dx) * Math.min(cap, Math.abs(dx))}px`);
    },
    release: dx => {
      delete strip.dataset.dragging;
      strip.style.removeProperty("--finnale-drag");
      if (dx) move(-Math.sign(dx));
    },
  });
  horizontalWheel(stage, move);
  panel.append(stage, actions, feedback);
  select(0);

  async function prepare() {
    feedback.textContent = "Preparing cards…";
    await Promise.allSettled([headingFont, bodyFont, statFont].map(font => document.fonts.load("40px " + font)));
    const results = await Promise.allSettled(cards.map(async (card, index) => {
      const images = await Promise.all(card.photos.map(async ({ src }) => {
        const image = new Image();
        image.src = src;
        await image.decode();
        return image;
      }));
      drawCard(canvases[index], card, images, index, cards.length);
      files[index] = await png(canvases[index], "finn-unwrapped-2026-" + card.key);
      updateControls();
    }));
    if (results.some(result => result.status === "rejected")) {
      feedback.textContent = "Some cards couldn’t be prepared.";
      return;
    }
    try {
      const sheet = document.createElement("canvas");
      sheet.width = width * 2;
      sheet.height = height * Math.ceil(cards.length / 2);
      const ctx = sheet.getContext("2d");
      canvases.forEach((canvas, index) => ctx.drawImage(canvas, (index % 2) * width, Math.floor(index / 2) * height));
      collection = await png(sheet, "finn-unwrapped-2026-finnale");
      feedback.textContent = "";
    } catch {
      feedback.textContent = "The collection couldn’t be prepared.";
    }
    updateControls();
  }
  panel.addEventListener("reel:enter", prepare, { once: true });
  return panel;
}

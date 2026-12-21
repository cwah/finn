function element(tag, className, text) {
  const result = document.createElement(tag);
  if (className) result.className = className;
  if (text != null) result.textContent = text;
  return result;
}

function makeQuiz({ answers, correct, alsoCorrect = [], explanation, visual, stableFeedback = false, effects = [] }) {
  const quiz = element("div", "scene-quiz");
  quiz.dataset.sceneInteraction = "";
  const choices = element("div", "quiz-answers");
  const result = element("p", "quiz-feedback");
  result.setAttribute("role", "status");
  const success = "That’s right." + (explanation ? " " + explanation : "");
  const correction = "Answer: " + correct + "." + (explanation ? " " + explanation : "");
  let feedback = result;
  if (stableFeedback) {
    feedback = element("div", "quiz-feedback-slot");
    for (const text of [success, correction]) {
      const spacer = element("p", "quiz-feedback feedback-spacer", text);
      spacer.setAttribute("aria-hidden", "true");
      feedback.append(spacer);
    }
    if (visual?.hint) feedback.append(visual.hint);
    feedback.append(result);
  }
  if (visual?.node && !visual.afterAnswers) quiz.append(visual.node);
  const accepted = new Set([correct, ...alsoCorrect]);

  for (const option of answers) {
    const answer = visual?.choices?.get(option) ?? element("button", "answer", option);
    answer.type = "button";
    answer.setAttribute("aria-pressed", "false");
    answer.addEventListener("click", () => {
      if (quiz.classList.contains("answered")) return;
      quiz.classList.add("answered");
      answer.setAttribute("aria-pressed", "true");
      for (const choice of choices.children) choice.setAttribute("aria-disabled", "true");
      function showAnswer() {
        for (const choice of choices.children) {
          choice.classList.toggle("correct-answer", accepted.has(choice.dataset.answer));
        }
        quiz.dataset.complete = "";
        quiz.dispatchEvent(new Event("reel:answer", { bubbles: true }));
        result.textContent = accepted.has(option) ? success : correction;
      }
      if (!visual?.delayFeedback) showAnswer();
      const reveal = visual?.reveal();
      for (const detail of effects) {
        quiz.dispatchEvent(new CustomEvent("reel:effect", { bubbles: true, detail }));
      }
      if (visual?.delayFeedback) Promise.resolve(reveal).then(showAnswer);
    });
    answer.dataset.answer = option;
    choices.append(answer);
  }
  quiz.append(choices, feedback);
  if (visual?.node && visual.afterAnswers) quiz.append(visual.node);
  quiz.dataset.sceneStep = "";
  quiz.sceneNavigation = {
    keyboardOnly: true,
    step(direction) {
      if (quiz.classList.contains("answered")) return;
      const buttons = [...choices.children];
      const current = buttons.indexOf(document.activeElement);
      const index = current < 0 ? (direction < 0 ? buttons.length - 1 : 0)
        : (current + direction + buttons.length) % buttons.length;
      buttons[index]?.focus({ preventScroll: true });
    },
  };
  return quiz;
}

function wrappingPaper(section, copy, photo) {
  const wrap = element("button", "wrapping-paper");
  wrap.type = "button";
  wrap.setAttribute("aria-label", "Unwrap Hello, Finn");
  wrap.dataset.scenePlayback = "";
  wrap.dataset.reelUnwrap = "";
  wrap.dataset.sceneInteraction = "";
  wrap.style.setProperty("--wrap-image", `url("${photo}")`);
  const sheet = element("span", "wrapping-sheet");
  const fold = element("span", "wrapping-fold");
  sheet.setAttribute("aria-hidden", "true");
  fold.setAttribute("aria-hidden", "true");
  const tab = element("span", "wrapping-tab", "Pull corner ↖");
  wrap.append(sheet, fold, tab);
  section.removeAttribute("aria-labelledby");
  section.setAttribute("aria-label", "Unwrap Hello, Finn");
  section.dataset.reelWrapped = "";
  copy.inert = true;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let frame = 0;
  let grip = { x: 0, y: 0 };
  let drag;
  let confettiStart;

  function tilePaper() {
    const width = wrap.clientWidth;
    const height = wrap.clientHeight;
    if (!width || !height || wrap.dataset.state) return;
    const angle = Math.PI / 6;
    const stripWidth = Math.max(74, Math.min(118, Math.round(width * .25)));
    const stripHeight = (stripWidth + 1) * 2697 / 809;
    const columns = Math.ceil(((width * Math.cos(angle) + height * Math.sin(angle)) / stripWidth - 1) / 2);
    const lineHeight = Math.ceil(height * Math.cos(angle) + width * Math.sin(angle)) + 2;
    const paper = element("span", "wrapping-sheets");
    paper.style.setProperty("--strip-width", stripWidth + "px");
    paper.style.setProperty("--line-height", lineHeight + "px");
    for (let column = -columns; column <= columns; column++) {
      const line = element("span", "wrapping-line");
      line.style.left = `calc(50% + ${stripWidth * column}px)`;
      line.style.setProperty("--strip-offset", (column % 2 === 0 ? 0 : stripHeight / 2) + "px");
      paper.append(line);
    }
    sheet.replaceChildren(paper);
  }

  function draw(x, y) {
    grip = { x, y };
    const width = wrap.clientWidth;
    const height = wrap.clientHeight;
    if (!width || !height) return;
    // The crease bisects the line between the original corner and the grip.
    const distance = Math.hypot(x, y);
    const nx = distance ? -x / distance : Math.SQRT1_2;
    const ny = distance ? -y / distance : Math.SQRT1_2;
    const extent = width * nx + height * ny;
    const crease = extent - distance / 2;
    const corners = [[0, 0], [width, 0], [width, height], [0, height]];
    const flat = [];
    const lifted = [];
    for (const [index, point] of corners.entries()) {
      const next = corners[(index + 1) % corners.length];
      const offset = point[0] * nx + point[1] * ny - crease;
      const nextOffset = next[0] * nx + next[1] * ny - crease;
      if (offset <= 0) flat.push(point);
      else lifted.push([point[0] - 2 * offset * nx, point[1] - 2 * offset * ny]);
      if ((offset > 0) !== (nextOffset > 0)) {
        const ratio = offset / (offset - nextOffset);
        const intersection = point.map((coordinate, axis) => coordinate + (next[axis] - coordinate) * ratio);
        flat.push(intersection);
        lifted.push(intersection);
      }
    }
    const polygon = points => `polygon(${points.map(([px, py]) => `${px}px ${py}px`).join(",")})`;
    sheet.hidden = flat.length < 3;
    if (!sheet.hidden) sheet.style.clipPath = polygon(flat);
    fold.hidden = lifted.length < 3;
    if (!fold.hidden) fold.style.clipPath = polygon(lifted);
    fold.style.setProperty("--crease", crease + "px");
    fold.style.setProperty("--fold-angle", Math.atan2(nx, -ny) + "rad");
  }

  function startConfetti() {
    confettiStart ??= performance.now();
    section.dataset.unwrapping = "";
  }

  function finish() {
    wrap.dataset.state = "revealed";
    wrap.dispatchEvent(new CustomEvent("reel:continue", {
      bubbles: true, detail: { jump: true, confettiElapsed: performance.now() - confettiStart },
    }));
  }

  function settle(open) {
    // Fullscreen needs the user gesture while the pull or keyboard event is still active.
    if (open) wrap.dispatchEvent(new Event("reel:unwrap", { bubbles: true }));
    wrap.dataset.state = open ? "tearing" : "returning";
    if (reducedMotion.matches) {
      if (open) finish();
      else reset();
      return;
    }
    const startGrip = grip;
    const distance = Math.hypot(startGrip.x, startGrip.y);
    const nx = distance ? -startGrip.x / distance : Math.SQRT1_2;
    const ny = distance ? -startGrip.y / distance : Math.SQRT1_2;
    const extent = open ? 2 * (wrap.clientWidth * nx + wrap.clientHeight * ny) + 1 : 0;
    const start = performance.now();
    const duration = open ? 560 : 250;
    function move(now) {
      const time = Math.max(0, Math.min(1, (now - start) / duration));
      const eased = open ? time * time * (3 - 2 * time) : 1 - (1 - time) ** 3;
      draw(startGrip.x + (-extent * nx - startGrip.x) * eased,
        startGrip.y + (-extent * ny - startGrip.y) * eased);
      if (time < 1) frame = requestAnimationFrame(move);
      else if (open) finish();
      else reset();
    }
    frame = requestAnimationFrame(move);
  }

  function reset() {
    cancelAnimationFrame(frame);
    delete wrap.dataset.state;
    delete section.dataset.unwrapping;
    confettiStart = undefined;
    drag = undefined;
    draw(0, 0);
    tilePaper();
  }

  new ResizeObserver(tilePaper).observe(wrap);
  wrap.addEventListener("pointerdown", event => {
    if (wrap.dataset.state || !event.isPrimary || event.button !== 0 || !tab.contains(event.target)) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    wrap.setPointerCapture(event.pointerId);
  });
  wrap.addEventListener("pointermove", event => {
    if (event.pointerId !== drag?.id) return;
    const x = Math.min(0, event.clientX - drag.x);
    const y = Math.min(0, event.clientY - drag.y);
    const distance = Math.hypot(x, y);
    if (distance < 5 && !wrap.dataset.state) return;
    if (!wrap.dataset.state) {
      wrap.dataset.state = "grabbing";
      startConfetti();
    }
    draw(x, y);
  });
  function release(event) {
    if (event.pointerId !== drag?.id) return;
    drag = undefined;
    if (wrap.dataset.state !== "grabbing") return;
    settle(event.type === "pointerup" && Math.hypot(grip.x, grip.y) >= wrap.clientWidth * .15);
  }
  wrap.addEventListener("pointerup", release);
  wrap.addEventListener("pointercancel", release);
  wrap.addEventListener("lostpointercapture", release);
  wrap.addEventListener("click", event => {
    if (event.detail !== 0 || wrap.dataset.state) return;
    startConfetti();
    settle(true);
  });
  wrap.addEventListener("reel:enter", reset);
  wrap.addEventListener("reel:leave", () => { if (wrap.dataset.state !== "revealed") reset(); });
  return wrap;
}

function makeScene(scene) {
  const section = element("section", "scene " + scene.kind);
  section.id = scene.id;
  section.dataset.accent = scene.accent;
  if (scene.backdrop) section.dataset.backdrop = scene.backdrop;
  section.setAttribute("aria-labelledby", scene.id + "-heading");

  if (scene.art !== false) {
    const art = element("div", "scene-art");
    art.setAttribute("aria-hidden", "true");
    if (scene.art) art.dataset.scene = scene.art;
    art.append(element("i", "prism"), element("i", "flare"), element("i", "foil-object"));
    if (scene.artworkText) art.append(element("span", "cover-year", scene.artworkText));
    section.append(art);
  }

  const copy = element("div", "scene-copy");
  const heading = element(scene.kind === "cover" ? "h1" : "h2", "scene-title");
  heading.id = scene.id + "-heading";
  for (const line of scene.heading.split("|")) heading.append(element("span", "", line));
  copy.append(element("p", "scene-label", scene.label), heading);
  if (scene.graphic) {
    const graphic = element("img", "scene-graphic");
    graphic.src = scene.graphic;
    graphic.alt = "";
    graphic.loading = "lazy";
    graphic.width = graphic.height = 512;
    if (scene.graphicEffect === "film-reels") {
      const camera = element("div", "scene-graphic film-camera");
      graphic.className = "";
      camera.style.setProperty("--camera-image", `url("${scene.graphic}")`);
      camera.append(graphic, element("span", "film-reel film-reel-left"), element("span", "film-reel film-reel-right"));
      copy.append(camera);
    } else {
      copy.append(graphic);
    }
  }
  if (scene.value != null) copy.append(element("p", "stat-value", scene.value));
  if (scene.copy) copy.append(element("p", "scene-description", scene.copy));

  if (scene.interaction) copy.append(scene.interaction());

  if (scene.quiz) copy.append(makeQuiz(scene.quiz));
  if (scene.footnote) copy.append(element("p", "scene-footnote", scene.footnote));
  section.append(copy);
  if (scene.wrapPhoto) section.append(wrappingPaper(section, copy, scene.wrapPhoto));
  if (scene.confetti) {
    const confetti = element("div", "scene-confetti");
    confetti.setAttribute("aria-hidden", "true");
    for (let index = 0; index < 42; index += 1) {
      const piece = element("i");
      piece.style.setProperty("--left", (index * 37 % 100) + "%");
      piece.style.setProperty("--delay", (index * 17 % 29 - 17) / 10 + "s");
      piece.style.setProperty("--fall-time", (24 + index * 7 % 21) / 10 + "s");
      piece.style.setProperty("--drift", (index * 23 % 81 - 40) + "px");
      confetti.append(piece);
    }
    section.append(confetti);
  }
  return section;
}

// Time belongs to the player. A scene supplies its sequence and the position
// the viewer is exploring, so resuming never rewinds a manual choice.
function playback(player, track, segments, advance) {
  const toggle = player.querySelector(".playback-toggle");
  const picker = document.querySelector(".chapter-dialog");
  let section, bar, tour, video, waiting, paused, done;
  let elapsed, previous, frame, position, fraction, base, remaining;

  function paint(value) {
    fraction = Math.min(1, value);
    bar.style.setProperty("--played", fraction);
  }
  function measure() {
    position = tour.index();
    elapsed = 0;
    base = fraction;
    remaining = tour.times.slice(position).reduce((a, b) => a + b, 0);
  }
  function visible() {
    return !document.hidden && !document.querySelector("dialog[open]");
  }
  function sync() {
    cancelAnimationFrame(frame);
    previous = null;
    toggle.hidden = waiting || done;
    toggle.classList.toggle("paused", paused);
    toggle.setAttribute("aria-label", paused ? "Resume autoplay" : "Pause autoplay");
    const running = !waiting && !paused && !done && visible();
    section.toggleAttribute("data-playing", running);
    tour.running?.(running, elapsed);
    if (video && !running && !video.paused) video.pause();
    if (running) frame = requestAnimationFrame(tick);
  }
  function pause() {
    if (paused || waiting || done) return;
    paused = true;
    sync();
  }
  function playVideo() {
    const current = video;
    current.play().catch(error => {
      if (current !== video || error.name === "AbortError") return;
      current.dispatchEvent(new CustomEvent("reel:play-error", { detail: error }));
      pause();
    });
  }
  function resume() {
    paused = false;
    if (position !== tour.index()) measure();
    sync();
    if (video && video.paused && !video.ended && video.src) playVideo();
  }
  function tick(now) {
    const delta = previous === null ? 0 : Math.min(now - previous, 250);
    previous = now;
    if (video && !video.ended && !video.error && !section.hasAttribute("data-unavailable")) {
      if (Number.isFinite(video.duration) && video.duration > 0) paint(.95 * video.currentTime / video.duration);
    } else {
      if (video && base === 0 && fraction > 0) base = fraction;
      elapsed += delta;
      tour.tick?.(elapsed);
      paint(base + (1 - base) * elapsed / remaining);
      if (elapsed >= tour.times[position]) {
        if (position + 1 === tour.times.length) {
          done = true;
          paint(1);
          sync();
          advance();
          return;
        }
        tour.next();
        measure();
      }
    }
    frame = requestAnimationFrame(tick);
  }
  toggle.addEventListener("click", () => paused ? resume() : pause());
  // Native events only. Automatic flips, highlights and photo changes never
  // synthesize a click or count as viewer activity.
  function takeOver(event) {
    if (!section?.contains(event.target) || video || event.target.closest("dialog")) return;
    if (event.type === "keydown" && !["Enter", " ", "Home", "End"].includes(event.key) &&
        !(event.key.startsWith("Arrow") && event.target.closest("[role=slider],input,select"))) return;
    if (event.type === "wheel" && Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
    if (event.target.closest("button,input,select,summary,canvas,[role=slider],[role=button],[data-scene-interaction],.polaroid-surface")) pause();
  }
  for (const name of ["pointerdown", "click", "input", "change", "wheel", "keydown"]) {
    track.addEventListener(name, takeOver, { capture: true, passive: true });
  }
  track.addEventListener("reel:answer", event => {
    if (!section.contains(event.target)) return;
    waiting = !event.target.hasAttribute("data-complete");
    paused = done = false;
    paint(0);
    measure();
    sync();
  });
  function refresh() {
    if (!section) return;
    sync();
    if (video && visible() && !paused && !done && video.paused && !video.ended && video.src) {
      playVideo();
    }
  }
  document.addEventListener("visibilitychange", refresh);
  new MutationObserver(refresh).observe(picker, { attributes: true, attributeFilter: ["open"] });
  track.addEventListener("reel:blocked", event => {
    if (section.contains(event.target)) pause();
  });
  track.addEventListener("pause", event => {
    if (event.target === video && !video.ended && visible() && video.paused) pause();
  }, true);
  track.addEventListener("play", event => {
    if (event.target === video && paused) resume();
  }, true);
  return {
    pause,
    enter(scene, node, chapter, index) {
      section?.removeAttribute("data-playing");
      section = node;
      video = node.querySelector("video");
      const steps = chapter.scenes.map((_, i) => element("span", i < index ? "filled" : ""));
      segments.replaceChildren(...steps);
      bar = steps[index];
      bar.className = "current";
      const sequence = node.querySelector("[data-tour]")?.reelTour;
      tour = sequence ?? { times: [scene.readMs ?? 3700], index: () => 0 };
      const play = scene.quiz || scene.wait;
      node.dataset.behavior = play ? "play" : sequence && !scene.watch ? "explore" : "watch";
      waiting = Boolean(play && !node.querySelector("[data-complete]"));
      paused = done = false;
      paint(0);
      tour.start?.();
      measure();
      sync();
    },
  };
}

export function mountReel(chapters, { onSceneChange, initialScene } = {}) {
  const scenes = chapters.flatMap((chapter, chapterIndex) => chapter.scenes.map(scene => ({ ...scene, chapterIndex })));
  const starts = chapters.map((_, index) => scenes.findIndex(scene => scene.chapterIndex === index));
  const track = document.querySelector(".track");
  const player = track.parentElement;
  const count = document.querySelector("#scene-count");
  const segments = document.querySelector(".segments");
  const previous = document.querySelector(".previous");
  const next = document.querySelector(".next");
  const footer = next.parentElement;
  const edgePrevious = document.querySelector(".edge-previous");
  const edgeNext = document.querySelector(".edge-next");
  const chapterToggle = document.querySelector(".chapter-toggle");
  const dialog = document.querySelector(".chapter-dialog");
  const lists = [...document.querySelectorAll(".chapter-list")];
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const sections = scenes.map(makeScene);
  const clock = playback(player, track, segments, () => {
    if (active < scenes.length - 1) goTo(active + 1);
  });
  const visited = new Set();
  let active = -1;
  let startTouch = null;
  let focusAfterUnwrap = false;
  let edgeAnchor;
  const edgeResize = new ResizeObserver(positionEdges);
  edgeResize.observe(player);

  const chapterPanels = chapters.map((chapter, index) => {
    const panel = element("div", "reel-chapter");
    panel.dataset.backdrop = chapter.backdrop;
    panel.append(...sections.slice(starts[index], starts[index] + chapter.scenes.length));
    return panel;
  });
  track.replaceChildren(...chapterPanels);

  const links = lists.map(list => chapters.map((chapter, index) => {
    const button = element("button", "chapter");
    button.type = "button";
    button.dataset.scene = chapter.art;
    button.dataset.action = "chapter-" + scenes[starts[index]].id;
    button.dataset.accent = chapter.scenes[0].accent;
    button.append(
      element("span", "chapter-number", String(index + 1).padStart(2, "0")),
      element("span", "chapter-name", chapter.title),
      element("span", "chapter-state"),
    );
    button.addEventListener("click", () => {
      if (dialog.open) dialog.close();
      goTo(starts[index], { jump: true });
    });
    list.append(button);
    return button;
  }));

  function select(index) {
    const hash = "#" + scenes[index].id;
    if (location.href !== "about:srcdoc" && location.hash !== hash) history.replaceState(history.state, "", hash);
    if (index === active) return;
    clearEdgeHover();
    sections[active]?.querySelector("[data-scene-playback]")?.dispatchEvent(new Event("reel:leave"));
    sections[active]?.querySelector("video")?.pause();
    sections[active]?.style.removeProperty("--confetti-elapsed");
    active = index;
    visited.add(index);
    const { chapterIndex } = scenes[index];
    const chapter = chapters[chapterIndex];
    count.textContent = chapter.title + " · " + (index - starts[chapterIndex] + 1) + " of " + chapter.scenes.length;
    clock.enter(scenes[index], sections[index], chapter, index - starts[chapterIndex]);
    previous.disabled = index === 0;
    next.textContent = index === 0 ? "Start reel ↓" : index === scenes.length - 1 ? "Replay ↺" : "Next scene ↓";
    sections.forEach((section, position) => section.classList.toggle("active", position === index));
    onSceneChange?.(scenes[index].id, sections[index]);
    sections[index].querySelector("[data-scene-playback]")?.dispatchEvent(new Event("reel:enter"));
    syncNavigation();
    if (focusAfterUnwrap) {
      focusAfterUnwrap = false;
      next.focus({ preventScroll: true });
    }
    for (const row of links) {
      row.forEach((button, position) => {
        const total = chapters[position].scenes.length;
        const viewed = Array.from({ length: total }, (_, offset) => visited.has(starts[position] + offset)).filter(Boolean).length;
        button.querySelector(".chapter-state").textContent = viewed === total ? "Viewed" : viewed + " of " + total + " viewed";
        if (position === chapterIndex) button.setAttribute("aria-current", "step");
        else button.removeAttribute("aria-current");
      });
    }
  }

  let settling = 0;
  function endResize() {
    clearTimeout(settling);
    settling = 0;
  }
  function goTo(index, { jump = false } = {}) {
    if (!sections[index]) return;
    endResize();
    track.scrollTo({
      top: sections[index].offsetTop,
      behavior: jump || reducedMotion.matches ? "instant" : "smooth",
    });
  }

  // Rotation can dispatch scroll before resize (and before the browser
  // re-snaps). Never turn the old pixel offset into a different scene.
  // A counter-rotated iframe can keep exactly the same dimensions while
  // WebKit adjusts its scroll offset during the outer viewport rotation.
  const outer = window.frameElement?.ownerDocument.defaultView;
  const sideways = outer?.matchMedia("(orientation: landscape) and (pointer: coarse)");
  let landscape = sideways?.matches;
  let width = track.clientWidth;
  let height = track.clientHeight;
  function anchorScene() {
    if (active < 0 || !track.clientHeight || !track.clientWidth) return;
    width = track.clientWidth;
    height = track.clientHeight;
    startTouch = null;
    track.scrollTo({ top: sections[active].offsetTop, behavior: "instant" });
    positionEdges();
  }
  function resizeTrack() {
    if (landscape === sideways?.matches && width === track.clientWidth && height === track.clientHeight) return;
    landscape = sideways?.matches;
    clearTimeout(settling);
    anchorScene();
    // Mobile browsers can apply deferred snap adjustments several frames
    // after the viewport changes. Check alignment again after layout settles.
    settling = setTimeout(() => {
      anchorScene();
      settling = 0;
    }, 300);
  }
  new ResizeObserver(resizeTrack).observe(track);
  sideways?.addEventListener("change", resizeTrack);
  window.addEventListener("pagehide", () => sideways?.removeEventListener("change", resizeTrack), { once: true });
  // A new gesture takes precedence over pending layout corrections.
  track.addEventListener("pointerdown", endResize, { passive: true });
  track.addEventListener("wheel", endResize, { passive: true });

  let frame = 0;
  track.addEventListener("scroll", () => {
    clearEdgeHover();
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      resizeTrack();
      if (settling) {
        if (active >= 0 && track.scrollTop !== sections[active].offsetTop) anchorScene();
        return;
      }
      if (!track.clientHeight) return;
      const center = track.scrollTop + track.clientHeight / 2;
      const index = sections.findIndex(section => center < section.offsetTop + section.offsetHeight);
      select(index === -1 ? sections.length - 1 : index);
      positionEdges();
    });
  }, { passive: true });

  previous.addEventListener("click", () => goTo(active - 1));
  function advance() {
    const wrap = sections[active]?.querySelector("[data-reel-unwrap]");
    if (wrap) wrap.click();
    else goTo(active === scenes.length - 1 ? 0 : active + 1);
  }
  next.addEventListener("click", advance);

  function localNavigation() {
    return sections[active]?.querySelector("[data-scene-step]")?.sceneNavigation;
  }

  function positionEdges() {
    if (!edgeAnchor) return;
    const rect = edgeAnchor.getBoundingClientRect();
    const bounds = player.getBoundingClientRect();
    const center = rect.top + rect.height / 2 - bounds.top - player.clientTop;
    const limit = footer.getBoundingClientRect().top - bounds.top - player.clientTop - 22;
    player.style.setProperty("--edge-y", Math.max(64, Math.min(center, limit)) + "px");
  }

  function syncNavigation() {
    const options = localNavigation();
    const localEdges = scenes[active].edgeArrows && options && !options.keyboardOnly;
    footer.hidden = Boolean(scenes[active].wrapPhoto);
    previous.hidden = active === 0;
    edgePrevious.hidden = edgeNext.hidden = !localEdges;
    const anchor = localEdges && (typeof options.anchor === "function" ? options.anchor() : options.anchor);
    const target = anchor || undefined;
    if (target !== edgeAnchor) {
      if (edgeAnchor) edgeResize.unobserve(edgeAnchor);
      edgeAnchor = target;
      if (edgeAnchor) edgeResize.observe(edgeAnchor);
    }
    if (!localEdges) return;
    edgePrevious.setAttribute("aria-label", "Previous " + options.label);
    edgeNext.setAttribute("aria-label", "Next " + options.label);
    edgePrevious.setAttribute("aria-disabled", String(Boolean(options.atStart?.())));
    edgeNext.setAttribute("aria-disabled", String(Boolean(options.atEnd?.())));
    positionEdges();
  }

  function horizontalMove(direction, keyboard = false) {
    const options = localNavigation();
    if (options && (keyboard || !options.keyboardOnly)) {
      if (direction < 0 ? options.atStart?.() : options.atEnd?.()) return;
      clock.pause();
      options.step(direction);
    }
    else if (!keyboard) {
      if (direction < 0) goTo(active - 1);
      else if (active < scenes.length - 1) advance();
    }
    syncNavigation();
  }
  function clearEdgeHover() {
    delete edgePrevious.dataset.near;
    delete edgeNext.dataset.near;
  }
  player.addEventListener("pointermove", event => {
    if (event.pointerType === "touch" || edgePrevious.hidden) return;
    for (const edge of [edgePrevious, edgeNext]) {
      const rect = edge.getBoundingClientRect();
      const near = event.clientX >= rect.left - 18 && event.clientX <= rect.right + 18 &&
        event.clientY >= rect.top - 20 && event.clientY <= rect.bottom + 20;
      edge.toggleAttribute("data-near", near);
    }
  });
  player.addEventListener("pointerleave", clearEdgeHover);
  edgePrevious.addEventListener("click", () => horizontalMove(-1));
  edgeNext.addEventListener("click", () => horizontalMove(1));
  track.addEventListener("reel:options", event => {
    if (sections[active]?.contains(event.target)) syncNavigation();
  });
  track.addEventListener("reel:continue", event => {
    if (!sections[active]?.contains(event.target)) return;
    focusAfterUnwrap = event.target === document.activeElement && event.detail?.jump;
    if (Number.isFinite(event.detail?.confettiElapsed)) {
      sections[active + 1]?.style.setProperty("--confetti-elapsed", event.detail.confettiElapsed + "ms");
    }
    goTo(active + 1, { jump: event.detail?.jump });
  });
  chapterToggle.addEventListener("click", () => dialog.showModal());

  document.addEventListener("keydown", event => {
    if (event.defaultPrevented || document.querySelector("dialog[open]") ||
        event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.target.closest?.("input, textarea, [contenteditable], video")) return;
    const key = event.key;
    if (key === "ArrowLeft" || key === "ArrowRight") {
      event.preventDefault();
      if (scenes[active].dragOnly) return;
      horizontalMove(key === "ArrowLeft" ? -1 : 1, true);
      return;
    }
    if (event.target.closest?.("select") && key !== "PageUp" && key !== "PageDown") return;
    if (["ArrowDown", "PageDown", "ArrowUp", "PageUp", "Home", "End"].includes(key)) {
      event.preventDefault();
      if (key === "Home") goTo(0, { jump: true });
      else if (key === "End") goTo(sections.length - 1, { jump: true });
      else if (["ArrowDown", "PageDown"].includes(key) && active < scenes.length - 1) advance();
      else if (["ArrowUp", "PageUp"].includes(key)) goTo(active - 1);
    }
  });

  track.addEventListener("touchstart", event => {
    const scene = scenes[active];
    const onInteraction = scene.edgeArrows
      ? event.target.closest("[data-local-touch], input, select, dialog")
      : event.target.closest("[data-scene-interaction]");
    startTouch = !scene.dragOnly && !onInteraction && event.touches.length === 1
      ? { point: event.touches[0], scene: active } : null;
  }, { passive: true });
  track.addEventListener("touchcancel", () => { startTouch = null; }, { passive: true });
  track.addEventListener("touchend", event => {
    if (!startTouch || startTouch.scene !== active) return;
    const point = startTouch.point;
    const end = Array.from(event.changedTouches).find(touch => touch.identifier === point.identifier);
    if (!end) return;
    const x = end.clientX - point.clientX;
    const y = end.clientY - point.clientY;
    startTouch = null;
    if (Math.abs(x) > 55 && Math.abs(x) > Math.abs(y) * 1.5) {
      horizontalMove(x < 0 ? 1 : -1);
    }
  }, { passive: true });

  function openHash() {
    const hash = location.hash.slice(1) || initialScene;
    const entry = scenes.findIndex(scene => scene.id === hash || scene.aliases?.includes(hash));
    const index = Math.max(0, entry);
    select(index);
    goTo(index, { jump: true });
  }
  window.addEventListener("hashchange", openHash);
  openHash();
}

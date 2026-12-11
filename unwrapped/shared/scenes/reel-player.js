function element(tag, className, text) {
  const result = document.createElement(tag);
  if (className) result.className = className;
  if (text != null) result.textContent = text;
  return result;
}

function makeQuiz({ answers, correct, alsoCorrect = [], explanation, visual, stableFeedback = false }) {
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
      for (const choice of choices.children) {
        choice.classList.toggle("correct-answer", accepted.has(choice.dataset.answer));
        choice.setAttribute("aria-disabled", "true");
      }
      const message = accepted.has(option) ? success : correction;
      const reveal = visual?.reveal();
      if (visual?.delayFeedback) Promise.resolve(reveal).then(() => { result.textContent = message; });
      else result.textContent = message;
    });
    answer.dataset.answer = option;
    choices.append(answer);
  }
  quiz.append(choices, feedback);
  if (visual?.node && visual.afterAnswers) quiz.append(visual.node);
  return quiz;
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

export function mountReel(chapters) {
  const scenes = chapters.flatMap((chapter, chapterIndex) => chapter.scenes.map(scene => ({ ...scene, chapterIndex })));
  const starts = chapters.map((_, index) => scenes.findIndex(scene => scene.chapterIndex === index));
  const track = document.querySelector(".track");
  const count = document.querySelector("#scene-count");
  const segments = document.querySelector(".segments");
  const previous = document.querySelector(".previous");
  const next = document.querySelector(".next");
  const chapterToggle = document.querySelector(".chapter-toggle");
  const dialog = document.querySelector(".chapter-dialog");
  const lists = [...document.querySelectorAll(".chapter-list")];
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const sections = scenes.map(makeScene);
  const bars = scenes.map((_, index) => element("span", starts.includes(index) ? "section-start" : ""));
  const visited = new Set();
  let active = -1;
  let startTouch = null;

  const chapterPanels = chapters.map((chapter, index) => {
    const panel = element("div", "reel-chapter");
    panel.dataset.backdrop = chapter.backdrop;
    panel.append(...sections.slice(starts[index], starts[index] + chapter.scenes.length));
    return panel;
  });
  track.replaceChildren(...chapterPanels);
  segments.replaceChildren(...bars);
  const links = lists.map(list => chapters.map((chapter, index) => {
    const button = element("button", "chapter");
    button.type = "button";
    button.dataset.scene = chapter.art;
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
    if (index === active) return;
    sections[active]?.querySelector("[data-scene-playback]")?.dispatchEvent(new Event("reel:leave"));
    sections[active]?.querySelector("video")?.pause();
    active = index;
    visited.add(index);
    const { chapterIndex } = scenes[index];
    const chapter = chapters[chapterIndex];
    count.textContent = chapter.title + " · " + (index - starts[chapterIndex] + 1) + " of " + chapter.scenes.length;
    bars.forEach((bar, position) => bar.classList.toggle("filled", position <= index));
    previous.disabled = index === 0;
    next.textContent = index === 0 ? "Start reel ↓" : index === scenes.length - 1 ? "Replay ↺" : "Next scene ↓";
    sections.forEach((section, position) => section.classList.toggle("active", position === index));
    sections[index].querySelector("[data-scene-playback]")?.dispatchEvent(new Event("reel:enter"));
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

  function goTo(index, { jump = false } = {}) {
    if (!sections[index]) return;
    track.scrollTo({
      top: sections[index].offsetTop,
      behavior: jump || reducedMotion.matches ? "instant" : "smooth",
    });
  }

  let frame = 0;
  track.addEventListener("scroll", () => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      const center = track.scrollTop + track.clientHeight / 2;
      const index = sections.findIndex(section => center < section.offsetTop + section.offsetHeight);
      select(index === -1 ? sections.length - 1 : index);
      frame = 0;
    });
  }, { passive: true });

  previous.addEventListener("click", () => goTo(active - 1));
  next.addEventListener("click", () => goTo(active === scenes.length - 1 ? 0 : active + 1));
  track.addEventListener("reel:continue", event => {
    if (sections[active]?.contains(event.target)) goTo(active + 1);
  });
  chapterToggle.addEventListener("click", () => dialog.showModal());

  document.addEventListener("keydown", event => {
    if (dialog.open || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.target.closest?.("input, select, textarea, [contenteditable], [data-scene-interaction]")) return;
    const key = event.key;
    if (["ArrowDown", "ArrowRight", "PageDown", "ArrowUp", "ArrowLeft", "PageUp", "Home", "End"].includes(key)) {
      event.preventDefault();
      if (key === "Home") goTo(0, { jump: true });
      else if (key === "End") goTo(sections.length - 1, { jump: true });
      else goTo(active + (["ArrowDown", "ArrowRight", "PageDown"].includes(key) ? 1 : -1));
    }
  });

  track.addEventListener("touchstart", event => {
    const onInteraction = event.target.closest("[data-scene-interaction]");
    startTouch = !onInteraction && event.touches.length === 1 ? event.touches[0] : null;
  }, { passive: true });
  track.addEventListener("touchcancel", () => { startTouch = null; }, { passive: true });
  track.addEventListener("touchend", event => {
    if (!startTouch) return;
    const end = Array.from(event.changedTouches).find(touch => touch.identifier === startTouch.identifier);
    if (!end) return;
    const x = end.clientX - startTouch.clientX;
    const y = end.clientY - startTouch.clientY;
    startTouch = null;
    if (Math.abs(x) > 55 && Math.abs(x) > Math.abs(y) * 1.5) goTo(active + (x < 0 ? 1 : -1));
  }, { passive: true });

  const entry = scenes.findIndex(scene => "#" + scene.id === location.hash);
  select(Math.max(0, entry));
  if (entry > 0) goTo(entry, { jump: true });
}

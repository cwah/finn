function element(tag, className, text) {
  const result = document.createElement(tag);
  if (className) result.className = className;
  if (text != null) result.textContent = text;
  return result;
}

function makeScene(scene) {
  const section = element("section", "scene " + scene.kind);
  section.id = scene.id;
  section.dataset.accent = scene.accent;
  section.setAttribute("aria-labelledby", scene.id + "-heading");

  const art = element("div", "scene-art");
  art.setAttribute("aria-hidden", "true");
  art.append(element("i", "prism"), element("i", "flare"), element("i", "foil-object"));
  if (scene.artworkText) art.append(element("span", "cover-year", scene.artworkText));
  section.append(art);

  const copy = element("div", "scene-copy");
  const heading = element(scene.kind === "cover" ? "h1" : "h2", "scene-title");
  heading.id = scene.id + "-heading";
  for (const line of scene.heading.split("|")) heading.append(element("span", "", line));
  copy.append(element("p", "scene-label", scene.label), heading);
  if (scene.value != null) copy.append(element("p", "stat-value", scene.value));
  copy.append(element("p", "scene-description", scene.copy));

  if (scene.items?.length) {
    const ranking = element("ol", "ranking-list");
    for (const [label, amount] of scene.items) {
      const item = element("li");
      item.append(element("span", "", label), element("strong", "", amount));
      ranking.append(item);
    }
    copy.append(ranking);
  }

  if (scene.detail) {
    const details = element("details");
    details.append(element("summary", "", "Details"), element("p", "", scene.detail));
    copy.append(details);
  }

  if (scene.answers && scene.correct) {
    const answers = element("div", "quiz-answers");
    const feedback = element("p", "quiz-feedback");
    feedback.setAttribute("role", "status");
    for (const option of scene.answers) {
      const button = element("button", "answer", option);
      button.type = "button";
      button.addEventListener("click", () => {
        feedback.textContent = option === scene.correct ? "That’s right!" : "Try again.";
      });
      answers.append(button);
    }
    copy.append(answers, feedback);
  }
  section.append(copy);
  return section;
}

export function mountReel(scenes) {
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
  const bars = scenes.map(() => element("span"));
  const visited = new Set();
  let active = -1;
  let startTouch = null;

  track.replaceChildren(...sections);
  segments.replaceChildren(...bars);
  const links = lists.map(list => scenes.map((scene, index) => {
    const button = element("button", "chapter");
    button.type = "button";
    button.dataset.scene = scene.id;
    button.dataset.accent = scene.accent;
    button.append(
      element("span", "chapter-number", String(index + 1).padStart(2, "0")),
      element("span", "chapter-name", scene.title),
      element("span", "chapter-state"),
    );
    button.addEventListener("click", () => {
      if (dialog.open) dialog.close();
      goTo(index, { jump: true });
    });
    list.append(button);
    return button;
  }));

  function select(index) {
    if (index === active) return;
    active = index;
    visited.add(index);
    count.textContent = "Scene " + (index + 1) + " of " + scenes.length;
    bars.forEach((bar, position) => bar.classList.toggle("filled", position <= index));
    previous.disabled = index === 0;
    next.textContent = index === 0 ? "Start reel ↓" : index === scenes.length - 1 ? "Replay ↺" : "Next scene ↓";
    sections.forEach((section, position) => section.classList.toggle("active", position === index));
    for (const row of links) {
      row.forEach((button, position) => {
        const state = position === index ? "Playing" : visited.has(position) ? "Viewed" : "";
        button.querySelector(".chapter-state").textContent = state;
        if (position === index) button.setAttribute("aria-current", "step");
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
  chapterToggle.addEventListener("click", () => dialog.showModal());

  document.addEventListener("keydown", event => {
    if (dialog.open || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const key = event.key;
    if (["ArrowDown", "ArrowRight", "PageDown", "ArrowUp", "ArrowLeft", "PageUp", "Home", "End"].includes(key)) {
      event.preventDefault();
      if (key === "Home") goTo(0, { jump: true });
      else if (key === "End") goTo(sections.length - 1, { jump: true });
      else goTo(active + (["ArrowDown", "ArrowRight", "PageDown"].includes(key) ? 1 : -1));
    }
  });

  track.addEventListener("touchstart", event => {
    startTouch = event.touches.length === 1 ? event.touches[0] : null;
  }, { passive: true });
  track.addEventListener("touchcancel", () => { startTouch = null; }, { passive: true });
  track.addEventListener("touchend", event => {
    if (!startTouch) return;
    const end = event.changedTouches[0];
    const x = end.clientX - startTouch.clientX;
    const y = end.clientY - startTouch.clientY;
    startTouch = null;
    if (Math.abs(x) > 55 && Math.abs(x) > Math.abs(y) * 1.5) goTo(active + (x < 0 ? 1 : -1));
  }, { passive: true });

  select(0);
}

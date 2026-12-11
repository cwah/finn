function create(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function canvasGraph(width, height, description) {
  const canvas = create("canvas", "reel-chart");
  canvas.width = width * 2;
  canvas.height = height * 2;
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", description);
  const ctx = canvas.getContext("2d");
  ctx.scale(2, 2);
  return { canvas, ctx };
}

export function photoCountBars(counts) {
  const chart = create("dl", "photo-count-bars");
  chart.setAttribute("aria-hidden", "true");
  const totals = counts.map(([, count]) => count);
  const max = Math.max(...totals);
  const firstFinish = Math.min(...totals);
  const togetherMs = firstFinish > 0 ? 1600 : 0;
  const sprintMs = 600;
  const number = new Intl.NumberFormat("en-US");
  const bars = counts.map(([label, count]) => {
    const row = create("div", "photo-count-row");
    const name = create("dt", "", label);
    const value = create("dd", "photo-count-number", number.format(count) + " photos");
    value.setAttribute("aria-hidden", "true");
    const track = create("div", "photo-count-track");
    track.setAttribute("aria-hidden", "true");
    const bar = create("span", "photo-count-fill");
    bar.style.width = (count / max * 100) + "%";
    track.append(bar);
    row.append(name, value, track);
    chart.append(row);
    return { bar, count, value };
  });
  async function reveal() {
    chart.classList.add("bars-revealed");
    chart.removeAttribute("aria-hidden");
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const animations = [];
    for (const { bar, count } of bars) {
      if (!count || reducedMotion) continue;
      const duration = count === firstFinish ? togetherMs : togetherMs + sprintMs;
      const frames = [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }];
      if (count > firstFinish && togetherMs > 0) frames.splice(1, 0, {
        offset: togetherMs / duration,
        transform: "scaleX(" + firstFinish / count + ")",
      });
      animations.push(bar.animate(frames, { duration, easing: "linear" }).finished);
    }
    if (animations.length) await Promise.allSettled(animations);
    chart.classList.add("counts-revealed");
    for (const { value } of bars) value.removeAttribute("aria-hidden");
  }
  return { node: chart, afterAnswers: true, reveal, delayFeedback: true };
}

function controls(choices, onChange) {
  const row = create("div", "collectible-controls");
  const items = choices.map(([label, value]) => {
    const button = create("button", "", label);
    button.type = "button";
    button.addEventListener("click", () => {
      mark(value);
      onChange(value);
    });
    row.append(button);
    return [button, value];
  });
  function mark(value) {
    for (const [button, item] of items) button.setAttribute("aria-pressed", String(item === value));
  }
  mark(choices[0][1]);
  return row;
}

function sphericalArc(origin, destination) {
  const radians = Math.PI / 180;
  const vector = ([lat, lon]) => [Math.cos(lat * radians) * Math.cos(lon * radians), Math.cos(lat * radians) * Math.sin(lon * radians), Math.sin(lat * radians)];
  const start = vector(origin), stop = vector(destination);
  const angle = Math.acos(Math.max(-1, Math.min(1, start.reduce((total, value, i) => total + value * stop[i], 0))));
  return Array.from({ length: 33 }, (_, i) => {
    const fraction = i / 32;
    if (angle < 1e-9) return origin;
    const [x, y, z] = start.map((value, j) => (value * Math.sin((1 - fraction) * angle) + stop[j] * Math.sin(fraction * angle)) / Math.sin(angle));
    return [Math.atan2(z, Math.hypot(x, y)) / radians, Math.atan2(y, x) / radians];
  });
}

export function flightMap(map, outlines) {
  const panel = create("div", "flight-map");
  panel.dataset.sceneInteraction = "";
  const width = 360, height = 184;
  const { canvas, ctx } = canvasGraph(width, height, "Flight routes linking San Francisco, Vancouver and Chicago.");
  const label = create("p", "chart-readout");
  label.setAttribute("role", "status");
  const routes = map.routes.map(route => {
    const names = route.endpoints.map(code => map.airports[code].name);
    const caption = names.includes("San Francisco") ? names.find(name => name !== "San Francisco") : names.join(" and ");
    return { ...route, caption, arc: sphericalArc(...route.endpoints.map(code => map.airports[code].coordinates)) };
  });
  const points = ([lat, lon]) => [(lon + 132) * width / 51, (54 - lat) * height / 21];
  function path(pointsOnMap) {
    ctx.beginPath();
    pointsOnMap.forEach((point, i) => {
      const [x, y] = points(point);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
  }

  function draw(selected) {
    ctx.fillStyle = "#141827";
    ctx.fillRect(0, 0, width, height);
    for (const ring of outlines) {
      path(ring.map(([longitude, latitude]) => [latitude, longitude]));
      ctx.closePath();
      ctx.fillStyle = "#272744";
      ctx.fill();
      ctx.strokeStyle = "#8586aa70";
      ctx.lineWidth = 0.75;
      ctx.stroke();
    }
    routes.forEach((route, i) => {
      path(route.arc);
      ctx.lineWidth = selected === i ? 3.5 : 2;
      ctx.strokeStyle = i === 0 ? "#c5ffff" : "#ff968b";
      ctx.globalAlpha = selected === -1 || selected === i ? 1 : 0.22;
      ctx.stroke();
    });
    ctx.globalAlpha = 1;
    for (const { name, coordinates } of Object.values(map.airports)) {
      const [x, y] = points(coordinates);
      ctx.beginPath();
      ctx.arc(x, y, 3.5, 0, 2 * Math.PI);
      ctx.fillStyle = "#fff9f2";
      ctx.fill();
      ctx.font = "700 11px sans-serif";
      ctx.textAlign = name === "Chicago" ? "right" : "left";
      ctx.fillText(name, x + (name === "Chicago" ? -7 : 7), y - 8);
    }
    if (selected === -1) {
      label.textContent = routes.length === 1 ? "One route" : routes.length + " routes";
    } else {
      const route = routes[selected];
      label.textContent = route.endpoints.map(code => map.airports[code].name).join(" ↔ ") + " · " + route.flights + (route.flights === 1 ? " flight" : " flights");
    }
  }
  panel.append(canvas, controls([["All routes", -1], ...routes.map(({ caption }, i) => [caption, i])], draw), label);
  draw(-1);
  return panel;
}

const monthName = new Intl.DateTimeFormat("en-US", { month: "long", timeZone: "UTC" });
const shortMonth = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });
const rate = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

export function overnightTrend(months) {
  return monthlyBars(months, {
    description: "Monthly overnight milk feeds per day. Select a month to hear the value.",
    metric: month => month.feeds / month.loggedDays,
    detail: month => {
      const feeds = month.feeds === 1 ? " overnight feed across " : " overnight feeds across ";
      return rate.format(month.feeds / month.loggedDays) + " per day. " + month.feeds + feeds + month.loggedDays + " days.";
    },
    initial: Math.max(0, months.length - 2),
    barColors: { selected: "#ff968b", regular: "#ff968b8c" },
  });
}

export function nighttimeSleepTrend(months) {
  return monthlyBars(months, {
    description: "Monthly median of the longest continuous sleep stretch per night. Select a month to hear the value.",
    metric: month => month.medianLongestHours,
    detail: month => rate.format(month.medianLongestHours) + " hours median · " + month.loggedNights +
      (month.loggedNights === 1 ? " recorded night" : " recorded nights"),
    axisLabel: value => value + "h",
    initial: months.length - 1,
  });
}

function monthlyBars(months, {
  description, metric, detail, axisLabel = String, initial,
  barColors = { selected: "#c5ffff", regular: "#a7a1faa0" },
}) {
  const panel = create("div", "monthly-trend");
  panel.dataset.sceneInteraction = "";
  panel.dataset.scenePlayback = "";
  const width = 360, height = 136;
  const { canvas, ctx } = canvasGraph(width, height, description);
  const outcome = create("p", "chart-readout");
  outcome.setAttribute("role", "status");
  const select = create("select", "");
  const picker = create("label", "", "Month");
  picker.append(select);
  const ceiling = Math.max(1, Math.ceil(Math.max(...months.map(metric))));
  const baseline = height - 20;
  const plot = { left: 27, right: 350, top: 8 };
  const step = (plot.right - plot.left) / months.length;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let selected = initial;
  let progress = 1;
  let frame = 0;
  let startedAt;
  months.forEach((row, index) => {
    const prettyMonth = monthName.format(new Date(row.month + "-15T12:00:00Z"));
    const option = create("option", "", prettyMonth);
    option.value = index;
    select.append(option);
  });

  function draw() {
    ctx.clearRect(0, 0, width, height);
    ctx.font = "11px sans-serif";
    ctx.fillStyle = "#d8d2eb";
    ctx.strokeStyle = "#8f89ab50";
    ctx.textAlign = "left";
    for (const level of [0, ceiling / 2, ceiling]) {
      const y = baseline - (baseline - plot.top) * level / ceiling;
      ctx.beginPath();
      ctx.moveTo(plot.left, y);
      ctx.lineTo(plot.right, y);
      ctx.stroke();
      ctx.fillText(axisLabel(level), 2, y + 4);
    }
    months.forEach((row, i) => {
      const value = metric(row);
      const h = Math.max(2, value / ceiling * (baseline - plot.top)) * progress;
      const x = plot.left + step * i + step * 0.17;
      ctx.fillStyle = i === selected ? barColors.selected : barColors.regular;
      ctx.fillRect(x, baseline - h, step * 0.66, h);
      if (i % 3 === 0 || i === months.length - 1) {
        ctx.fillStyle = "#d8d2eb";
        ctx.fillText(shortMonth.format(new Date(row.month + "-15T12:00:00Z")), x, height - 4);
      }
    });
  }
  function selectMonth(index) {
    selected = index;
    outcome.textContent = select.options[index].textContent + " · " + detail(months[index]);
    select.value = index;
    draw();
  }
  function grow(now) {
    startedAt ??= now;
    const elapsed = Math.min(1, (now - startedAt) / 850);
    progress = 1 - (1 - elapsed) ** 3;
    draw();
    frame = elapsed < 1 ? requestAnimationFrame(grow) : 0;
  }
  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    progress = 1;
    draw();
  }
  panel.addEventListener("reel:enter", () => {
    if (reducedMotion.matches) return;
    startedAt = undefined;
    progress = 0;
    draw();
    frame = requestAnimationFrame(grow);
  });
  panel.addEventListener("reel:leave", stop);
  reducedMotion.addEventListener("change", () => { if (reducedMotion.matches) stop(); });
  select.addEventListener("change", () => selectMonth(Number(select.value)));
  canvas.addEventListener("click", event => {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width * width;
    const index = Math.floor((x - plot.left) / step);
    if (months[index]) selectMonth(index);
  });
  panel.append(canvas, picker, outcome);
  selectMonth(initial);
  return panel;
}

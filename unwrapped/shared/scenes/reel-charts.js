import { sceneTour } from "/shared/reel-interactions.js";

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

function albers(latitude, longitude) {
  // Standard parallels for the contiguous U.S. keep the map familiar at this scale.
  const radians = Math.PI / 180;
  const first = 29.5 * radians;
  const n = (Math.sin(first) + Math.sin(45.5 * radians)) / 2;
  const c = Math.cos(first) ** 2 + 2 * n * Math.sin(first);
  const radius = Math.sqrt(c - 2 * n * Math.sin(latitude * radians)) / n;
  const angle = n * (longitude + 96) * radians;
  return [radius * Math.sin(angle), radius * Math.cos(angle)];
}

export function flightMap(map, geography) {
  const panel = create("div", "flight-map");
  const width = 380, height = 226;
  const routeNames = map.routes.map(route => route.endpoints.map(code => map.airports[code].name).join(" and "));
  const { canvas, ctx } = canvasGraph(width, height, "Map of the contiguous United States and neighboring areas. Flight routes between " +
    routeNames.join("; ") + ".");
  const project = ([longitude, latitude]) => albers(latitude, longitude);
  const airports = Object.values(map.airports);
  const routes = map.routes.map(route =>
    sphericalArc(...route.endpoints.map(code => map.airports[code].coordinates)).map(([lat, lon]) => albers(lat, lon)));
  const fit = [
    ...geography.countries.USA.flatMap(([outer]) => outer.map(project)),
    ...routes.flat(),
    ...airports.map(({ coordinates }) => albers(...coordinates)),
  ];
  const xs = fit.map(([x]) => x);
  const ys = fit.map(([, y]) => y);
  const xMin = Math.min(...xs), xMax = Math.max(...xs);
  const yMin = Math.min(...ys), yMax = Math.max(...ys);
  const topPadding = 32;
  const bottomPadding = 12;
  const scale = Math.min((width - 34) / (xMax - xMin), (height - topPadding - bottomPadding) / (yMax - yMin));
  const mapCenterY = (height + topPadding - bottomPadding) / 2;
  const points = ([x, y]) => [
    width / 2 + (x - (xMin + xMax) / 2) * scale,
    mapCenterY + (y - (yMin + yMax) / 2) * scale,
  ];
  function trace(line) {
    line.forEach((point, i) => {
      const [x, y] = points(point);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
  }
  function polygons(shapes, fill, stroke) {
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = .75;
    for (const rings of shapes) {
      ctx.beginPath();
      for (const ring of rings) {
        trace(ring.map(project));
        ctx.closePath();
      }
      ctx.fill("evenodd");
      ctx.stroke();
    }
  }

  function draw() {
    ctx.fillStyle = "#141827";
    ctx.fillRect(0, 0, width, height);
    for (const [code, shapes] of Object.entries(geography.countries)) {
      if (code !== "USA") polygons(shapes, "#202136", "#8586aa58");
    }
    polygons(geography.countries.USA, "#303053", "#9597bc92");
    ctx.beginPath();
    for (const line of geography.states) trace(line.map(project));
    ctx.strokeStyle = "#9597bc6b";
    ctx.lineWidth = .65;
    ctx.stroke();
    polygons(geography.lakes, "#141827", "#8586aa70");
    routes.forEach((route, i) => {
      ctx.beginPath();
      trace(route);
      ctx.lineWidth = 2;
      ctx.strokeStyle = i === 0 ? "#c5ffff" : "#ff968b";
      ctx.stroke();
    });
    for (const { name, coordinates } of airports) {
      const [x, y] = points(albers(...coordinates));
      ctx.beginPath();
      ctx.arc(x, y, 3.5, 0, 2 * Math.PI);
      ctx.fillStyle = "#fff9f2";
      ctx.fill();
      ctx.font = "700 11px sans-serif";
      const alignRight = name === "Chicago" || x + ctx.measureText(name).width + 8 > width;
      ctx.textAlign = alignRight ? "right" : "left";
      ctx.fillText(name, x + (alignRight ? -7 : 7), y - 8);
    }
  }
  panel.append(canvas);
  draw();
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
  });
}

// Guests receive relative bar heights and month names only.
export function visualTrend(months, description, coral = false) {
  return monthlyBars(months, {
    description, metric: month => month.height, axisLabel: () => "",
    barColors: coral ? { selected: "#ff968b", regular: "#ff968b8c" } : undefined,
  });
}

function monthlyBars(months, {
  description, metric, detail, axisLabel = String,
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
  const plot = { left: 27, right: 350, top: 16 };
  const step = (plot.right - plot.left) / months.length;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let selected = 0;
  let progress = 1;
  let ripple = 1;
  months.forEach((row, index) => {
    const prettyMonth = row.name ?? monthName.format(new Date(row.month + "-15T12:00:00Z"));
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
      if (i === selected) {
        const center = x + step * .33;
        const y = baseline - h - 5;
        ctx.beginPath();
        ctx.moveTo(center, y);
        ctx.lineTo(center - 4, y - 6);
        ctx.lineTo(center + 4, y - 6);
        ctx.fill();
        if (ripple < 1) {
          ctx.save();
          ctx.globalAlpha = 1 - ripple;
          ctx.strokeStyle = barColors.selected;
          const edge = ripple * 7;
          ctx.strokeRect(x - edge, baseline - h - edge, step * .66 + 2 * edge, h + edge * 2);
          ctx.restore();
        }
      }
      if (i % 3 === 0 || i === months.length - 1) {
        ctx.fillStyle = "#d8d2eb";
        ctx.fillText(row.name?.slice(0, 3) ?? shortMonth.format(new Date(row.month + "-15T12:00:00Z")), x, height - 4);
      }
    });
  }
  function displayMonth(index) {
    selected = index;
    outcome.textContent = select.options[index].textContent + (detail ? " · " + detail(months[index]) : "");
    select.value = index;
    draw();
    panel.dispatchEvent(new Event("reel:options", { bubbles: true }));
  }
  function selectMonth(index) {
    progress = ripple = 1;
    displayMonth(index);
  }
  if (months.length > 1) {
    panel.dataset.sceneStep = "";
    panel.sceneNavigation = {
      label: "month",
      anchor: canvas,
      step: direction => selectMonth(Math.max(0, Math.min(months.length - 1, selected + direction))),
      atStart: () => selected === 0,
      atEnd: () => selected === months.length - 1,
    };
  }
  const times = months.map((_, i) => (i === 0 ? 850 : 0) + (i === months.length - 1 ? 2200 : 850));
  sceneTour(panel, times, () => selected, () => selectMonth(selected + 1), {
    start() {
      progress = ripple = reducedMotion.matches ? 1 : 0;
      displayMonth(0);
    },
    tick(ms) {
      if (ripple === 1) return;
      progress = 1 - (1 - Math.min(1, ms / 850)) ** 3;
      ripple = Math.min(1, Math.max(0, (ms - 850) / 850));
      draw();
    },
  });
  select.addEventListener("change", () => selectMonth(Number(select.value)));
  canvas.addEventListener("click", event => {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width * width;
    const index = Math.floor((x - plot.left) / step);
    if (months[index]) selectMonth(index);
  });
  panel.append(canvas);
  if (detail) panel.append(picker);
  panel.append(outcome);
  selectMonth(0);
  return panel;
}

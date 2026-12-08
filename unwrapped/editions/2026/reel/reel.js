import { mountReel } from "/shared/reel-player.js";
import {
  rhythmExplorer, collectibleCarousel, milestoneTimeline, diaperFlipClock, artworkGallery, yearReceipt, nursingRecord,
  metricSwitcher, foodRanking, statTiles,
} from "/shared/reel-interactions.js";
import { flightMap, overnightTrend } from "/shared/reel-charts.js";
import { northAmerica } from "/north-america.js";

const number = new Intl.NumberFormat("en-US");
const decimal = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
const answerOrder = new Intl.Collator("en-US", { numeric: true });
const percent = new Intl.NumberFormat("en-US", { style: "percent" });
const format = value => Number.isFinite(value) ? number.format(value) : null;
const demo = new URLSearchParams(location.search).get("demo") === "1";
const fixtures = demo ? await import("/demo-data.js") : null;
const responseData = await fetch(demo ? "/demo-stats.json" : "/preview-data.json", { cache: "no-store" })
  .then(response => response.ok ? response.json() : null)
  .catch(() => null);
const sample = demo && !responseData?.snapshot;
const { snapshot, tripit, rhythm, milestones, photography, artwork } = (sample ? fixtures.demoData : responseData) ?? {};
const dateLabel = iso => new Intl.DateTimeFormat("en-US", {
  timeZone: snapshot?.timezone ?? "America/Los_Angeles", dateStyle: "medium",
}).format(new Date(iso));
const calendarDate = day => dateLabel(day + "T12:00:00Z");
const shortDate = day => calendarDate(day).replace(/, \d{4}$/, "");
const photoScanLabel = photography?.through ? "Photo scan through " + calendarDate(photography.through) : "Photography & supporting cast";
const photoAttribution = photography?.byPhotographer;
const attributedTotal = Number.isFinite(photoAttribution?.mom) && Number.isFinite(photoAttribution?.dad)
  ? photoAttribution.mom + photoAttribution.dad : null;
const mediaCount = value => format(value) ?? "Pending";
const videoSeconds = photography?.finnVideoRuntimeSeconds;
const source = sample ? "Test data" : snapshot?.asOf
  ? "Recorded through " + dateLabel(snapshot.asOf)
  : "Recorded snapshot";

const { food, sleep, care } = snapshot ?? {};
const firstFood = food?.first?.split(" · ")[0];
const foodGuesses = ["Pumpkin", "Yogurt", "Carrot", "Banana"]
  .filter(name => name.toLowerCase() !== firstFood?.toLowerCase()).slice(0, 3);
const longest = sleep?.longest?.split(" on ")[0];
const sleepGuesses = ["9h 40m", "11h 30m", "15h 5m", "17h 20m"].filter(value => value !== longest).slice(0, 3);
const napMinutes = sleep?.longestNap?.minutes;
const napDate = sleep?.longestNap?.date;
const duration = minutes => Math.floor(minutes / 60) + "h " + minutes % 60 + "m";
const runtime = seconds => seconds >= 3600 ? duration(Math.round(seconds / 60)) : decimal.format(seconds / 60) + " min";
const foodIcons = {
  banana: "🍌", bread: "🍞", beet: "🫜", chicken: "🍗", pumpkin: "🎃", sesame: "🌱", pear: "🍐", rice: "🍚",
  carrot: "🥕", peas: "🫛", yogurt: "🥣", "greek yogurt": "🥣", cucumber: "🥒", egg: "🥚", nori: "🌿",
  tofu: "🫘", turkey: "🦃", basil: "🌿", celery: "🥬", garlic: "🧄", lemon: "🍋", onion: "🧅", sardine: "🐟",
  shrimp: "🦐", tomato: "🍅", "peanut butter": "🥜", "almond butter": "🌰", wheat: "🌾", salmon: "🐟", soybean: "🫘",
  bison: "🦬", sorghum: "🌾", apple: "🍎", coconut: "🥥", mango: "🥭", "butternut squash": "🎃",
  ginger: "🫚", cinnamon: "🌿",
};
const foodLabel = name => (foodIcons[name.toLowerCase()] ?? "🍽️") + " " + name[0].toUpperCase() + name.slice(1);
const gardenCategories = [
  ["fruit", "🍎 Fruits"], ["vegetables", "🥕 Vegetables"], ["herbsAndSpices", "🌿 Herbs & spices"],
];
const nursingTotal = care?.nursingLeftHours + care?.nursingRightHours;
const nursingLeft = care?.nursingLeftPercent ?? (nursingTotal > 0 ? Math.round(1000 * care.nursingLeftHours / nursingTotal) / 10 : null);
const nursingHours = care?.nursingHours;
const nursingLifeCopy = Number.isFinite(care?.nursingLifeShare)
  ? "About " + percent.format(care.nursingLifeShare) + " of Finn’s life so far." : "";
const bottleGallons = care?.bottleLiters / 3.785411784;
const pumping = care?.pumping;
const pumpingMetrics = [
  Number.isFinite(pumping?.volumeMl) && {
    label: "Milk pumped", value: decimal.format(pumping.volumeMl / 3785.411784),
    caption: "US gallons of milk pumped" + (pumping.sessionsWithVolume < pumping.sessions
      ? " across " + format(pumping.sessionsWithVolume) + " sessions with a recorded volume" : ""),
  },
  Number.isFinite(pumping?.durationSeconds) && {
    label: "Time pumping", value: decimal.format(pumping.durationSeconds / 3600),
    caption: "hours pumping across " + format(pumping.sessionsWithDuration) + " timed sessions",
  },
].filter(Boolean);
// Extrapolate the measured 3.7 kg/day over 13 nursing days and use about 1 kg/L.
const harpSealNursingLiters = 3.7 * 13;
const sealMilkComparison = "That’s roughly " + decimal.format(care?.bottleLiters / harpSealNursingLiters) +
  " times the milk a harp seal pup drinks before weaning.";
const peakDiaperDates = care?.peakDiaperDates ?? [];
const peakDiaperCopy = care?.peakDiapers == null ? "" : " Peak of " + format(care.peakDiapers) +
  (peakDiaperDates.length ? " on " + new Intl.ListFormat("en-US").format(peakDiaperDates.map(shortDate)) + "." : " in a single day.");
const diaperPeakDay = care?.diaperPeakDay;
const diaperLoggingNote = care?.diaperWetLoggingChange
  ? "Home stopped logging wet-only diapers after " + shortDate(care.diaperWetLoggingChange) + ". Daycare kept logging them." : "";
const diapersLogged = care?.diapers;
const snapshotDay = snapshot?.asOf && new Intl.DateTimeFormat("en-CA", {
  timeZone: snapshot.timezone ?? "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit",
}).format(new Date(snapshot.asOf));
let missingWetDiapers = 0;
if (diaperLoggingNote && snapshotDay) {
  // Count complete local calendar days. UTC keeps this date-only loop independent of DST.
  const cutoff = new Date(care.diaperWetLoggingChange + "T00:00:00Z");
  const through = new Date(snapshotDay + "T00:00:00Z");
  for (cutoff.setUTCDate(cutoff.getUTCDate() + 1); cutoff < through; cutoff.setUTCDate(cutoff.getUTCDate() + 1)) {
    const day = cutoff.getUTCDay();
    missingWetDiapers += day === 0 || day === 6 ? 4.5 : 2;
  }
}
const diaperTotal = Number.isFinite(diapersLogged) ? Math.round(diapersLogged + missingWetDiapers) : null;
const diaperStackFeet = Math.round(diaperTotal * 0.2 / 12);
const diaperStackComparison = diaperStackFeet >= 22 && diaperStackFeet <= 30
  ? " feet tall, about the height of a two-story house." : " feet tall.";
const recordedRhythm = Boolean(rhythm?.months?.length);
const rhythmMonths = recordedRhythm ? rhythm.months : fixtures?.demoMonths;
const flightDetails = Number.isFinite(tripit?.flownSegments)
  ? format(tripit.flownSegments) + " flights"
  : "";
const feedingModes = [
  ["Nursing", format(care?.nursingSessions)], ["Bottles", format(care?.bottles)], ["Solids", format(food?.solidMeals)],
].filter(([, value]) => value != null);
const developmentalMilestones = [
  "Birth", "First bath", "First swim class", "100 days", "First day at daycare",
  "First solid food", "First foot in mouth", "First crawl",
];
const datedItems = milestones?.source === "Finnbook"
  ? (milestones.items ?? []).filter(item => item.evidence === "family"
    || (item.evidence === "milestone" && developmentalMilestones.includes(item.title)))
    .sort((a, b) => a.date.localeCompare(b.date))
  : [];
const birthDate = datedItems.find(item => item.title === "Birth")?.date;
const birthMeasurements = [
  ["Weight", snapshot?.birthStats?.weight], ["Length", snapshot?.birthStats?.length],
  ["Head circumference", snapshot?.birthStats?.headCircumference], ["Time", snapshot?.birthStats?.time],
].filter(([, value]) => value);

const cards = [];
if (tripit?.completedTrips != null) cards.push({
  title: "Little Voyager", art: "travel", caption: format(tripit.completedTrips) + " completed trips",
  detail: flightDetails || "Upcoming trips are counted separately.",
});
if (firstFood) cards.push({
  title: "Tiny Taster", art: "food", caption: food.first,
  detail: "First food in the log.",
});
if (longest) cards.push({
  title: "Moon Chaser", art: "sleep", caption: sleep.longest,
  detail: "Longest recorded sleep.",
});
if (tripit?.greatCircleMiles != null) cards.push({
  title: "Frequent Flyer", art: "travel", caption: format(tripit.greatCircleMiles) + " miles in the air",
  detail: flightDetails + " through this snapshot.",
});
if (napMinutes != null) cards.push({
  title: "Nap Champion", art: "sleep", caption: duration(napMinutes),
  detail: "Longest recorded nap within the 9 a.m. to 7 p.m. window.",
});
if (food?.mostNamedFoodsMeal) cards.push({
  title: "Little Explorer", art: "star", caption: format(food.mostNamedFoodsMeal.count) + " foods in one meal",
  detail: "The most distinct named foods in any logged meal.",
});
if (Number.isFinite(nursingHours)) cards.push({
  title: "Hours with Mom", art: "mom", caption: decimal.format(nursingHours) + " hours of active nursing",
  detail: nursingLifeCopy || "All the recorded active nursing time.",
});
if (care?.peakDiapers != null || (care?.diapers != null && !diaperLoggingNote)) cards.push({
  title: "Quick Change", art: "hello", caption: care.peakDiapers != null
    ? format(care.peakDiapers) + " changes on a peak day" : format(care.diapers) + " logged diaper changes",
  detail: diaperLoggingNote || "From the diaper log.",
});
if (Number.isFinite(bottleGallons)) cards.push({
  title: "Bottle Service", art: "seal", caption: decimal.format(bottleGallons) + " US gallons logged in bottles",
  detail: sealMilkComparison,
});
const artworkCount = artwork?.source === "FinnArt"
  ? artwork.works?.filter(work => work.createdOn?.startsWith("2026-")).length : 0;
if (artworkCount > 0) cards.push({
  title: "Little Artist", art: "artist", caption: format(artworkCount) + " artworks this year",
  detail: "The pieces Finn created in 2026 and added to FinnArt.",
});
const receiptRows = [
  ["Sleep", sleep?.hours, "h"], ["Feeds", care?.feeds, ""], ["Nursing", nursingHours, "h"],
  [diaperLoggingNote ? "Estimated diaper changes" : "Logged diaper changes", diaperTotal, ""],
  ["Solids meals", food?.solidMeals, ""],
  ["Completed trips", tripit?.completedTrips, ""],
].filter(([, value]) => Number.isFinite(value))
  .map(([label, value, unit]) => [label, decimal.format(value) + (unit ? " " + unit : "")]);

const chapters = [];
function addChapter(title, accent, art, backdrop, scenes) {
  const available = scenes.filter(Boolean);
  if (available.length) chapters.push({
    title, art, backdrop,
    scenes: available.map(scene => ({ label: source, art: false, accent, ...scene })),
  });
}

addChapter("Hello, world", "coral", "hello", "intro", [
  {
    id: "hello", kind: "cover", art: "hello", artworkText: "2026",
    heading: "Small human,|big year.", label: demo ? "Interactive demo" : "Finn Unwrapped",
  },
  {
    id: "birth", kind: "birth-scene", confetti: true,
    heading: "Hello, Finn.", label: "",
    copy: birthDate ? calendarDate(birthDate) : undefined,
    interaction: birthMeasurements.length ? () => statTiles(birthMeasurements) : undefined,
  },
]);

addChapter("Everybody loves Finn", "coral", "star", "rose", [
  {
    id: "paparazzi", kind: "photo-scene",
    heading: "Everybody|loves Finn.", label: photoScanLabel,
    copy: photography ? (
      photography.undatedMedia > 0 ? format(photography.undatedMedia) + " files without a readable date were left out of these totals." : null
    ) : "Photo stats are waiting for the local photo scan.",
    interaction: photography ? () => statTiles([
      ["Dated photos", format(photography.photos)],
      ["Days photographed", format(photography.photographedDays)],
      ["Calendar days photographed", decimal.format(photography.photographedDayPercent) + "%"],
      ...(photography.videos > 0 ? [["Dated videos", format(photography.videos)]] : []),
    ]) : undefined,
  },
  photography?.mostPhotographedDay && {
    id: "photo-peak", kind: "stamp-stat", heading: "The busiest|camera day.",
    value: format(photography.mostPhotographedDay.count), copy: "photos taken on the busiest recorded day",
    label: new Intl.ListFormat("en-US").format(photography.mostPhotographedDay.dates.map(calendarDate)),
  },
  {
    id: "photo-company", kind: "plate-scene photo-breakdown", heading: "In the|frame.",
    label: "The supporting cast",
    copy: "Photos and videos with Finn. A group shot can count for more than one person.",
    interaction: () => statTiles([
      ["With Mom", mediaCount(photography?.withPeople?.mom)],
      ["With Dad", mediaCount(photography?.withPeople?.dad)],
      ["With Babka", mediaCount(photography?.withPeople?.babka)],
    ]),
  },
  {
    id: "photo-credit", kind: "plate-scene photo-breakdown", heading: "Behind|the camera.",
    label: "The family camera roll",
    copy: "Photos and videos taken by Mom and Dad.",
    interaction: () => statTiles([
      ["Taken by Mom", mediaCount(photoAttribution?.mom)],
      ["Taken by Dad", mediaCount(photoAttribution?.dad)],
      ["Mom + Dad total", mediaCount(attributedTotal)],
    ]),
  },
  {
    id: "video-runtime", kind: "photo-scene film-scene", heading: "Finn in|motion.",
    label: Number.isFinite(videoSeconds) ? photoScanLabel : "Runtime pending",
    graphic: "/theme/vintage-film-camera.webp",
    value: Number.isFinite(videoSeconds) ? runtime(videoSeconds) : undefined,
    copy: Number.isFinite(videoSeconds) ? "of video footage featuring Finn." : "Total runtime awaits a scan of the videos featuring Finn.",
    interaction: !Number.isFinite(videoSeconds) && Number.isFinite(photography?.videoRuntimeSeconds)
      ? () => statTiles([["Exported video runtime", runtime(photography.videoRuntimeSeconds)]]) : undefined,
  },
  photography?.daycarePhotos > 0 && {
    id: "daycare-photos", kind: "stamp-stat", heading: "The daycare|camera roll.",
    label: photoScanLabel,
    value: format(photography.daycarePhotos), copy: "photos identified by the daycare filename marker",
  },
]);

addChapter("Little legs, big adventures", "periwinkle", "travel", "blue", [
  tripit && {
    id: "travel", kind: "split-stat", art: "travel",
    heading: "Little legs,|big adventures.", label: sample ? source : "Year in travel",
    value: format(tripit.completedTrips), copy: "completed trips",
  },
  flightDetails && {
    id: "flight-miles", kind: "map-scene",
    heading: "Miles in|the air.", value: format(tripit.greatCircleMiles),
    copy: "miles across " + flightDetails + " · " + Math.round(tripit.greatCircleMiles / 24901 * 100) + "% of the way around Earth",
    interaction: tripit.map?.routes?.length ? () => flightMap(tripit.map, northAmerica) : undefined,
  },
  tripit?.firstFlight && {
    id: "first-flight", kind: "split-stat", backdrop: "clouds",
    heading: "First logged|takeoff.", label: dateLabel(tripit.firstFlight.date + "T12:00:00Z"),
    copy: tripit.firstFlight.route,
  },
]);

addChapter("A taste of everything", "lime", "food", "green", [
  firstFood && {
    id: "first-food", kind: "question",
    heading: "What was Finn’s|first food?", label: sample ? source : "Food quiz",
    quiz: {
      answers: [firstFood, ...foodGuesses].sort(answerOrder.compare).map(foodLabel),
      correct: foodLabel(firstFood),
      explanation: (sample ? "First in the sample log: " : "First in the log: ") + food.first + ".",
    },
  },
  food?.topFoods?.length && {
    id: "food", kind: "editorial-ranking",
    heading: "On repeat.", copy: "Foods logged in the most meals.",
    interaction: () => foodRanking(food.topFoods.map(([name, meals]) => [foodLabel(name), meals])),
  },
  food?.namedLabels != null && {
    id: "food-passport", kind: "stamp-stat",
    heading: "A taste of|everything.", value: format(food.namedLabels), copy: "different named foods in the log",
  },
  food?.categories && {
    id: "food-garden", kind: "tile-scene", heading: "From the|garden.",
    copy: food.categoryTopFoods ? "The foods that appeared in the most meals." : "Distinct food labels grouped by culinary use.",
    interaction: () => statTiles(gardenCategories.map(([category, label]) => [
      label, format(food.categories[category]),
      food.categoryTopFoods?.[category]?.map(([name, meals]) => [foodLabel(name), format(meals)]),
    ])),
  },
  food?.loved?.length && {
    id: "food-awards", kind: "plate-scene", heading: "Loved or|meh?",
    copy: "Finn’s recorded reactions.",
    interaction: () => statTiles([
      ["❤️ Loved", food.loved.map(foodLabel).join(" · ")], ["😐 Meh", food.meh.map(foodLabel).join(" · ")],
    ]),
  },
  food?.adventureFoods?.length && {
    id: "food-adventures", kind: "plate-scene", heading: "A little|adventurous.",
    copy: "A few unexpected foods from the log.",
    interaction: () => statTiles(food.adventureFoods.map(name => [foodLabel(name), ""])),
  },
  food?.mostNamedFoodsMeal && {
    id: "food-mixed-meal", kind: "plate-scene",
    heading: "A very full|plate.", copy: format(food.mostNamedFoodsMeal.count) + " named foods in one logged meal.",
    interaction: () => statTiles(food.mostNamedFoodsMeal.foods.map(name => [foodLabel(name), ""])),
  },
  food?.allergenEntries?.length && {
    id: "food-intros", kind: "plate-scene", heading: "First tastes|on record.",
    copy: "First named entries for common allergen foods.",
    interaction: () => statTiles(food.allergenEntries.map(({ food, date }) => [foodLabel(food), dateLabel(date + "T12:00:00Z").replace(/, \d{4}$/, "")])),
  },
]);

addChapter("Around the Clock", "periwinkle", "sleep", "midnight", [
  longest && {
    id: "longest-sleep", kind: "question",
    heading: "How long was|the longest sleep?", label: sample ? source : "Sleep quiz",
    quiz: {
      answers: [...sleepGuesses, longest].sort(answerOrder.compare),
      correct: longest,
      explanation: "Longest recorded stretch: " + sleep.longest + ".",
    },
  },
  sleep?.hours != null && {
    id: "sleep", kind: "comparison-scene",
    heading: "All that sleep|adds up.",
    interaction: () => metricSwitcher([
      { label: "Hours", value: format(sleep.hours), caption: "hours of recorded sleep" },
      { label: "Days", value: decimal.format(sleep.hours / 24), caption: "full days of sleep, back to back" },
      { label: "Weeks", value: decimal.format(sleep.hours / (24 * 7)), caption: "weeks of sleep, back to back" },
    ], 1),
  },
  napMinutes != null && {
    id: "longest-nap", kind: "question",
    heading: "How long was|Finn’s longest nap?", label: sample ? source : "The long nap",
    copy: "Counting naps that started and ended between 9 a.m. and 7 p.m.",
    quiz: {
      answers: [napMinutes > 49 ? napMinutes - 49 : napMinutes + 19, napMinutes, napMinutes + 47, napMinutes + 74]
        .sort((a, b) => a - b).map(duration),
      correct: duration(napMinutes),
      explanation: napDate ? "Finn took that nap on " + calendarDate(napDate) + "." : undefined,
    },
  },
  sleep?.overnightByMonth?.length && {
    id: "overnight", kind: "night-scene", art: "sleep",
    heading: "The night|shift.",
    copy: "Milk feeds from midnight to 4:59 a.m., per day with a milk entry.",
    interaction: () => overnightTrend(sleep.overnightByMonth),
  },
  sleep?.firstThresholds && {
    id: "sleep-steps", kind: "plate-scene", heading: "Learning|to sleep.",
    copy: "The first recorded sleeps to reach each length.",
    interaction: () => statTiles(Object.entries(sleep.firstThresholds).filter(([, date]) => date)
      .map(([length, date]) => [length.replace("h", " hours"), dateLabel(date + "T12:00:00Z").replace(/, \d{4}$/, "")])),
  },
  rhythmMonths?.length && {
    id: "rhythm", kind: "interactive-scene",
    heading: "A day|on repeat.", label: recordedRhythm ? source : "Test data",
    copy: "Pick a month. Tap the clock to explore.",
    interaction: () => rhythmExplorer(rhythmMonths, { demo: !recordedRhythm }),
  },
]);

addChapter("Made with Love", "coral", "care", "burgundy", [
  Number.isFinite(nursingLeft) && {
    id: "nursing", kind: "question nursing-quiz",
    heading: "Side A|or Side B?", copy: "Which side logged more active nursing time?",
    quiz: {
      answers: ["Side A · Left", "Side B · Right", "A tie"],
      correct: nursingLeft === 50 ? "A tie" : nursingLeft > 50 ? "Side A · Left" : "Side B · Right",
      visual: nursingRecord(nursingLeft, care),
    },
  },
  Number.isFinite(nursingHours) && {
    id: "nursing-total", kind: "comparison-scene",
    heading: "Hours|with Mom.",
    value: decimal.format(nursingHours),
    copy: "hours of active nursing time." + (nursingLifeCopy ? " " + nursingLifeCopy : ""),
  },
  pumpingMetrics.length && {
    id: "pumping", kind: "comparison-scene",
    heading: "Milk in|the making.",
    graphic: "/theme/breast-pump.webp",
    copy: format(pumping.sessions) + " logged pumping sessions",
    interaction: () => metricSwitcher(pumpingMetrics),
  },
  care?.feeds != null && {
    id: "feed-mix", kind: "interactive-scene",
    heading: "Feeding|recap.",
    interaction: () => yearReceipt([["Logged feeds", format(care.feeds)], ...feedingModes], snapshot?.asOf ? dateLabel(snapshot.asOf) : null,
      { title: "On the Menu", shareScene: "feed-mix" }),
  },
  Number.isFinite(bottleGallons) && {
    id: "bottles", kind: "split-stat", art: "seal",
    heading: "Bottle|service.", value: decimal.format(bottleGallons),
    copy: "US gallons logged in bottles. " + sealMilkComparison,
  },
  diaperTotal > 0 && {
    id: "diaper-stack", kind: "comparison-scene diaper-stack-scene",
    heading: "The diaper|stack.", value: format(diaperTotal),
    copy: (diaperLoggingNote ? "diapers Finn went through (estimated)." : "diapers Finn went through (logged).") +
      " Stacked flat, they’d be roughly " + format(diaperStackFeet) + diaperStackComparison,
    interaction: () => {
      const details = document.createElement("p");
      details.className = "diaper-stack-method";
      details.textContent = "Assumes 0.2 inches per folded diaper." + (diaperLoggingNote ? " " +
        format(diapersLogged) + " logged, plus an estimate for wet-only changes at home after " +
        shortDate(care.diaperWetLoggingChange) + ". The estimate assumes weekday daycare attendance." : "");
      return details;
    },
  },
  diaperPeakDay?.times?.length ? {
    id: "care", kind: "interactive-scene diaper-day-scene",
    heading: "Change|of plans.", label: calendarDate(diaperPeakDay.date),
    copy: format(diaperPeakDay.times.length) + " logged changes on a day tied for the busiest.",
    interaction: () => {
      const panel = diaperFlipClock(diaperPeakDay.times);
      if (diaperLoggingNote) {
        const note = document.createElement("p");
        note.className = "diaper-coverage";
        note.textContent = diaperLoggingNote;
        panel.append(note);
      }
      return panel;
    },
  } : care?.diapers != null && {
    id: "care", kind: "comparison-scene",
    heading: "Change|of plans.", value: diaperLoggingNote ? null : format(care.diapers),
    copy: diaperLoggingNote || ("logged diaper changes." + peakDiaperCopy),
  },
]);

addChapter("Look at you now", "periwinkle", "star", "violet", [
  datedItems.length && {
    id: "milestones", kind: "interactive-scene",
    heading: "Little|firsts.", label: datedItems.some(item => item.evidence === "family") ? "Finnbook + family" : "From Finnbook",
    interaction: () => milestoneTimeline(datedItems, calendarDate),
  },
  artwork?.source === "FinnArt" && artwork.works?.length && {
    id: "art-gallery", kind: "interactive-scene", heading: "Finn’s|art gallery.", label: "From FinnArt",
    interaction: () => artworkGallery(artwork.works, calendarDate),
  },
  cards.length && {
    id: "cards", kind: "interactive-scene",
    heading: "Little|collectibles.", copy: "Flip a card to see the back.",
    interaction: () => collectibleCarousel(cards, 2026),
  },
  receiptRows.length && {
    id: "receipt", kind: "interactive-scene",
    heading: "The year,|itemized.", accent: "lime",
    interaction: () => yearReceipt(receiptRows, snapshot?.asOf ? dateLabel(snapshot.asOf) : null,
      { shareScene: "receipt", copyReceipt: true }),
  },
]);

mountReel(chapters);

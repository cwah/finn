import { mountReel } from "/shared/reel-player.js";
import {
  rhythmExplorer, collectibleCarousel, milestoneTimeline, yearReceipt, nursingRecord,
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
const { snapshot, tripit, rhythm, milestones, photography } = (sample ? fixtures.demoData : responseData) ?? {};
const dateLabel = iso => new Intl.DateTimeFormat("en-US", {
  timeZone: snapshot?.timezone ?? "America/Los_Angeles", dateStyle: "medium",
}).format(new Date(iso));
const calendarDate = day => dateLabel(day + "T12:00:00Z");
const shortDate = day => calendarDate(day).replace(/, \d{4}$/, "");
const photoScanLabel = photography?.through ? "Photo scan through " + calendarDate(photography.through) : "Photography & supporting cast";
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
const recordedRhythm = Boolean(rhythm?.months?.length);
const rhythmMonths = recordedRhythm ? rhythm.months : fixtures?.demoMonths;
const flightDetails = Number.isFinite(tripit?.flownSegments)
  ? format(tripit.flownSegments) + " flights"
  : "";
const feedingModes = [
  ["Nursing", format(care?.nursingSessions)], ["Bottles", format(care?.bottles)], ["Solids", format(food?.solidMeals)],
].filter(([, value]) => value != null);
const datedItems = milestones?.source === "Finnbook"
  ? [...(milestones.items ?? [])].sort((a, b) => a.date.localeCompare(b.date))
  : [];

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
if (care?.diapers != null) cards.push({
  title: "Quick Change", art: "hello", caption: format(care.diapers) + " diaper changes",
  detail: care.peakDiapers != null ? care.peakDiapers + " changes on the busiest day." : "Total logged diaper changes.",
});
if (Number.isFinite(bottleGallons)) cards.push({
  title: "Bottle Service", art: "seal", caption: decimal.format(bottleGallons) + " US gallons logged in bottles",
  detail: sealMilkComparison,
});
const receiptRows = [
  ["Sleep", sleep?.hours, "h"], ["Feeds", care?.feeds, ""], ["Nursing", nursingHours, "h"],
  ["Diaper changes", care?.diapers, ""], ["Solids meals", food?.solidMeals, ""], ["Completed trips", tripit?.completedTrips, ""],
].filter(([, value]) => Number.isFinite(value))
  .map(([label, value, unit]) => [label, decimal.format(value) + (unit ? " " + unit : "")]);

const chapters = [];
function addChapter(title, accent, art, backdrop, scenes) {
  const available = scenes.filter(Boolean);
  if (available.length) chapters.push({
    title, art,
    scenes: available.map(scene => ({ label: source, art: false, accent, backdrop, ...scene })),
  });
}

addChapter("Hello, world", "coral", "hello", "", [
  {
    id: "hello", kind: "cover", art: "hello", artworkText: "2026",
    heading: "Small human,|big world.", label: demo ? "Interactive demo" : "Finn Unwrapped",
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
  photography?.videoRuntimeSeconds != null && {
    id: "video-runtime", kind: "stamp-stat", heading: "Finn in|motion.",
    label: photoScanLabel,
    value: duration(Math.round(photography.videoRuntimeSeconds / 60)),
    copy: "Runtime across " + format(photography.videosWithDuration) + " of " + format(photography.videos) + " exported videos",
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
    id: "longest-nap", kind: "question", backdrop: "daybreak",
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
    id: "bottles", kind: "split-stat", art: "seal", backdrop: "",
    heading: "Bottle|service.", value: decimal.format(bottleGallons),
    copy: "US gallons logged in bottles. " + sealMilkComparison,
  },
  care?.diapers != null && {
    id: "care", kind: "comparison-scene",
    heading: "Change|of plans.", value: format(care.diapers),
    copy: "logged diaper changes." + peakDiaperCopy,
  },
]);

addChapter("Look at you now", "periwinkle", "star", "violet", [
  datedItems.length && {
    id: "milestones", kind: "interactive-scene",
    heading: "Little|firsts.", label: datedItems.some(item => item.evidence === "family") ? "Finnbook + family" : "From Finnbook",
    interaction: () => milestoneTimeline(datedItems, date => dateLabel(date + "T12:00:00Z")),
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

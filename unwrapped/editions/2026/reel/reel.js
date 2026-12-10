import { mountReel } from "/shared/reel-player.js";
import {
  rhythmExplorer, collectibleCarousel, milestoneTimeline, artworkGallery, yearReceipt, nursingRecord,
  metricSwitcher, foodRanking, napFlipClock, statTiles,
} from "/shared/reel-interactions.js";
import { flightMap, nighttimeSleepTrend, overnightTrend, photoCountBars } from "/shared/reel-charts.js";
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
const photoScanLabel = "Photography & supporting cast";
const hasPhotoScan = Number.isFinite(photography?.photos);
const photoAttribution = photography?.byPhotographerPhotos;
const photographerCounts = [["Mom", photoAttribution?.mom], ["Dad", photoAttribution?.dad]];
const hasPhotographerCounts = photographerCounts.every(([, count]) => Number.isInteger(count) && count >= 0);
const photoQuizWinner = hasPhotographerCounts && photoAttribution.mom !== photoAttribution.dad
  ? (photoAttribution.mom > photoAttribution.dad ? "Mom" : "Dad") : null;
const mediaCount = value => format(value) ?? "Pending";
const videoSeconds = photography?.finnVideoRuntimeSeconds;
const familyPhotoCounts = [["Mom", photography?.withPeople?.mom], ["Dad", photography?.withPeople?.dad],
  ["Babka", photography?.withPeople?.babka]];
const source = sample ? "Test data" : "";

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
const nursingAnswers = ["Side A · Left", "Side B · Right", "A tie"];
const nursingWinner = nursingAnswers[nursingLeft === 50 ? 2 : nursingLeft > 50 ? 0 : 1];
const nearlyTied = nursingLeft !== 50 && Math.abs(nursingLeft - 50) <= 1;
const nursingHours = care?.nursingHours;
const nursingLifeCopy = Number.isFinite(care?.nursingLifeShare)
  ? "About " + percent.format(care.nursingLifeShare) + " of Finn’s life so far." : "";
const litersPerGallon = 3.785411784;
const bottleGallons = care?.bottleLiters / litersPerGallon;
const pumping = care?.pumping;
const pumpingHours = Number.isFinite(pumping?.durationSeconds) ? pumping.durationSeconds / 3600 : null;
const pumpingMetrics = [
  pumpingHours !== null && { label: "Hours", value: decimal.format(pumpingHours), caption: "recorded hours pumping" },
  pumpingHours !== null && { label: "Days", value: decimal.format(pumpingHours / 24), caption: "days of pumping, back to back" },
  Number.isFinite(pumping?.volumeMl) && {
    label: "Milk pumped", value: decimal.format(pumping.volumeMl / (1000 * litersPerGallon)),
    caption: "US gallons of milk pumped" + (pumping.sessionsWithVolume < pumping.sessions
      ? " across " + format(pumping.sessionsWithVolume) + " sessions with a recorded volume" : ""),
  },
].filter(Boolean);
// Extrapolate the measured 3.7 kg/day over 13 nursing days and use about 1 kg/L.
const harpSealNursingLiters = 3.7 * 13;
const sealMilkComparison = "That’s roughly " + decimal.format(care?.bottleLiters / harpSealNursingLiters) +
  " times the milk a harp seal pup drinks before weaning.";
const peakDiaperDates = care?.peakDiaperDates ?? [];
const peakDiaperDay = care?.diaperPeakDay?.date ?? peakDiaperDates[0];
const estimateDiapers = Boolean(care?.diaperWetLoggingChange);
const diapersLogged = care?.diapers;
const diaperAsOf = care?.diaperAsOf ?? snapshot?.asOf;
const snapshotDay = diaperAsOf && new Intl.DateTimeFormat("en-CA", {
  timeZone: snapshot.timezone ?? "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit",
}).format(new Date(diaperAsOf));
let missingWetDiapers = 0;
if (estimateDiapers && snapshotDay) {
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
const firstFlightDestination = tripit?.firstFlight?.route?.split("→").at(-1).trim();
const photoPeak = photography?.mostPhotographedDay;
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
const sleepHours = sleep?.hours;
const sleepCutoff = sleep?.totalAsOf ?? snapshot?.asOf;
const elapsedLifeHours = (Date.parse(sleepCutoff) - Date.parse(snapshot?.birthStats?.birthAt)) / 3600000;
const sleepLifeShare = elapsedLifeHours > 0 ? sleepHours / elapsedLifeHours : null;
const diaperDays = (Date.parse(snapshotDay) - Date.parse(birthDate)) / 86400000 + 1;
const diaperAverage = diaperTotal != null && diaperDays > 0 ? decimal.format(diaperTotal / diaperDays) : null;
const birthMeasurements = [
  ["Weight", snapshot?.birthStats?.weight], ["Length", snapshot?.birthStats?.length],
  ["Head circumference", snapshot?.birthStats?.headCircumference], ["Time", snapshot?.birthStats?.time],
].filter(([, value]) => value);

const cards = [];
if (tripit?.completedTrips != null) cards.push({
  title: "Little Voyager", art: "travel", caption: format(tripit.completedTrips) + " completed trips",
  detail: [firstFlightDestination && "First flight to " + firstFlightDestination + ".", flightDetails && flightDetails + " in total."]
    .filter(Boolean).join(" ") || "Trips completed this year.",
});
if (photoPeak) cards.push({
  title: "In Focus", art: "camera", caption: format(photoPeak.count) + " photos in one day",
  detail: [
    "Dated photos: " + mediaCount(photography.photos),
    "Video runtime: " + (Number.isFinite(videoSeconds) ? runtime(videoSeconds) : "pending"),
  ].join("\n"),
});
if (firstFood) cards.push({
  title: "Tiny Taster", art: "food",
  caption: Number.isFinite(food.namedLabels) ? format(food.namedLabels) + " different foods tried" : food.first,
  detail: "First food: " + food.first + ".",
});
if (Number.isFinite(sleepHours)) cards.push({
  title: "Moon Chaser", art: "sleep", caption: format(sleepHours) + " hours of sleep logged",
  detail: [
    "Equivalent to " + decimal.format(sleepHours / (24 * 7)) + " weeks of sleep.",
    Number.isFinite(sleepLifeShare) && "About " + percent.format(sleepLifeShare) + " of Finn’s life spent asleep, based on the sleep log.",
  ].filter(Boolean).join("\n"),
});
if (food?.mostNamedFoodsMeal) cards.push({
  title: "Little Explorer", art: "star", caption: format(food.mostNamedFoodsMeal.count) + " foods in one meal",
  detail: "The most distinct named foods in any logged meal.",
});
if (Number.isFinite(nursingHours)) cards.push({
  title: "Hours with Mom", art: "mom", caption: decimal.format(nursingHours) + " hours of active nursing",
  detail: nursingLifeCopy || "All the recorded active nursing time.",
});
if (care?.peakDiapers != null || (care?.diapers != null && !estimateDiapers)) cards.push({
  title: "Diaper Duty", art: "hello", caption: care.peakDiapers != null
    ? format(care.peakDiapers) + " diaper changes on a peak day" : format(care.diapers) + " logged diaper changes",
  detail: [
    peakDiaperDay && "Peak day: " + calendarDate(peakDiaperDay) + ".",
    diaperAverage && (estimateDiapers ? "Estimated average: " : "Average: ") + diaperAverage + " changes per day.",
  ].filter(Boolean).join("\n") || "From the diaper log.",
});
if (Number.isFinite(bottleGallons)) cards.push({
  title: "Bottle Service", art: "foil-bottle", caption: decimal.format(bottleGallons) + " US gallons of milk Finn drank from bottles",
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
  [estimateDiapers ? "Estimated diaper changes" : "Logged diaper changes", diaperTotal, ""],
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
    copy: hasPhotoScan ? (
      photography.undatedMedia > 0 ? format(photography.undatedMedia) + " unique items without a readable date were left out of these totals." : null
    ) : "Photo stats are waiting for the local photo scan.",
    interaction: hasPhotoScan ? () => statTiles([
      ["Dated photos", format(photography.photos)],
      ["Days photographed", format(photography.photographedDays)],
      ["Calendar days photographed", decimal.format(photography.photographedDayPercent) + "%"],
      ...(photography.videos > 0 ? [["Dated videos", format(photography.videos)]] : []),
    ]) : undefined,
  },
  !demo && photoPeak && {
    id: "photo-peak", kind: "stamp-stat", heading: "The busiest|camera day.",
    value: format(photoPeak.count), copy: "photos taken on the busiest recorded day",
    label: new Intl.ListFormat("en-US").format(photoPeak.dates.map(calendarDate)),
  },
  {
    id: "photo-company", kind: "plate-scene photo-breakdown", heading: "In the|frame.",
    label: "The supporting cast",
    copy: familyPhotoCounts.some(([, count]) => Number.isFinite(count))
      ? "Photos and videos with Finn. A group shot can count for more than one person."
      : "Counts are pending review of who appears with Finn in each photo or video.",
    interaction: () => statTiles(familyPhotoCounts.map(([name, count]) => ["With " + name, mediaCount(count)])),
  },
  {
    id: "photo-credit", kind: photoQuizWinner ? "question photo-quiz" : "plate-scene photo-breakdown",
    heading: "Behind|the camera.",
    label: "The family camera roll",
    copy: photoQuizWinner ? "Who took more photos of Finn?" : "Photos taken by Mom and Dad.",
    quiz: photoQuizWinner ? {
      answers: photographerCounts.map(([name]) => name),
      correct: photoQuizWinner,
      visual: photoCountBars(photographerCounts),
    } : undefined,
    interaction: photoQuizWinner ? undefined : () => statTiles(photographerCounts.map(([name, count]) => [
      "Taken by " + name, mediaCount(count),
    ])),
  },
  {
    id: "video-runtime", kind: "photo-scene film-scene", heading: "Finn in|motion.",
    label: Number.isFinite(videoSeconds) ? photoScanLabel : "Runtime pending",
    graphic: "/theme/vintage-film-camera.webp",
    graphicEffect: "film-reels",
    value: Number.isFinite(videoSeconds) ? runtime(videoSeconds) : undefined,
    copy: Number.isFinite(videoSeconds) ? "of video footage featuring Finn."
      : photography?.videos === 0 ? "The local scan found no dated videos. Finn’s total video runtime is still pending."
        : "Total runtime awaits a review of the videos featuring Finn.",
    interaction: !Number.isFinite(videoSeconds) && Number.isFinite(photography?.videoRuntimeSeconds)
      ? () => statTiles([["Exported video runtime", runtime(photography.videoRuntimeSeconds)]]) : undefined,
  },
  !demo && photography?.daycarePhotos > 0 && {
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
    id: "flight-miles", kind: "map-scene", backdrop: "clouds",
    heading: "Miles in|the air.", value: format(tripit.greatCircleMiles),
    copy: "miles across " + flightDetails + " · " + Math.round(tripit.greatCircleMiles / 24901 * 100) + "% of the way around Earth",
    interaction: tripit.map?.routes?.length ? () => flightMap(tripit.map, northAmerica) : undefined,
  },
  !demo && tripit?.firstFlight && {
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
  !demo && food?.namedLabels != null && {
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
  !demo && food?.mostNamedFoodsMeal && {
    id: "food-mixed-meal", kind: "plate-scene",
    heading: "A very full|plate.", copy: format(food.mostNamedFoodsMeal.count) + " named foods in one logged meal.",
    interaction: () => statTiles(food.mostNamedFoodsMeal.foods.map(name => [foodLabel(name), ""])),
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
  napMinutes != null && {
    id: "longest-nap", kind: "comparison-scene",
    heading: "Finn’s|longest nap.",
    copy: "Counting naps that started and ended between 9 a.m. and 7 p.m.",
    interaction: () => napFlipClock(napMinutes, napDate ? calendarDate(napDate) : null),
  },
  sleep?.longestNighttimeByMonth?.length && {
    id: "sleep-steps", kind: "comparison-scene", heading: "Learning|to sleep.",
    copy: "The monthly median of each night’s longest sleep stretch, from 7 p.m. to 9 a.m.",
    interaction: () => nighttimeSleepTrend(sleep.longestNighttimeByMonth),
  },
  rhythmMonths?.length && {
    id: "rhythm", kind: "interactive-scene",
    heading: "A day|on repeat.", label: recordedRhythm ? source : "Test data",
    copy: "Pick a month. Drag the hand around the clock.",
    interaction: () => rhythmExplorer(rhythmMonths, { demo: !recordedRhythm }),
  },
]);

addChapter("Made with Love", "coral", "care", "burgundy", [
  sleep?.overnightByMonth?.length && {
    id: "overnight", kind: "comparison-scene",
    heading: "The night|shift.",
    copy: "Milk feeds from midnight to 4:59 a.m., per day with a milk entry.",
    interaction: () => overnightTrend(sleep.overnightByMonth),
  },
  Number.isFinite(nursingLeft) && {
    id: "nursing", kind: "question nursing-quiz",
    heading: "Side A|or Side B?", copy: "Which side logged more active nursing time?",
    quiz: {
      answers: nursingAnswers,
      correct: nursingWinner,
      alsoCorrect: nearlyTied ? ["A tie"] : [],
      explanation: nearlyTied ? "It was within one percentage point of an even split." : undefined,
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
    interaction: () => metricSwitcher(pumpingMetrics),
  },
  !demo && care?.feeds != null && {
    id: "feed-mix", kind: "interactive-scene",
    heading: "Feeding|recap.",
    interaction: () => yearReceipt([["Logged feeds", format(care.feeds)], ...feedingModes], null,
      { title: "On the Menu", shareScene: "feed-mix" }),
  },
  diaperTotal > 0 && {
    id: "diaper-stack", kind: "comparison-scene diaper-stack-scene",
    heading: "The diaper|stack.", value: format(diaperTotal),
    copy: (estimateDiapers ? "diapers Finn went through (estimated)." : "diapers Finn went through (logged).") +
      " Stacked flat, they’d be roughly " + format(diaperStackFeet) + diaperStackComparison,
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
    interaction: () => yearReceipt(receiptRows, null,
      { shareScene: "receipt", copyReceipt: true }),
  },
]);

mountReel(chapters);

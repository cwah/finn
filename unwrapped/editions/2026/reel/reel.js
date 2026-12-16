import { mountReel } from "/shared/reel-player.js";
import {
  rhythmExplorer, collectibleCarousel, milestoneTimeline, artworkGallery, yearReceipt, nursingRecord,
  metricSwitcher, foodRanking, flavorUniverse, dreamDial, signatureSleepStyles, napFlipClock, familyPhotoTiles, statTiles,
  interactionHint, pinnedPhotoChoices, polaroidSpread, polaroidPile, foodReactionGame,
} from "/shared/reel-interactions.js";
import { flightMap, nighttimeSleepTrend, overnightTrend, photoCountBars } from "/shared/reel-charts.js";
import { northAmerica } from "/north-america.js";
import { diaperStack, milkMetrics, flavors, orderSleepEras, foodLabel, reactions, reelSound, fannMessage } from "/reel-common.js";
import { finnaleDeck } from "/finnale.js";

const number = new Intl.NumberFormat("en-US");
const decimal = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
const answerOrder = new Intl.Collator("en-US", { numeric: true });
const percent = new Intl.NumberFormat("en-US", { style: "percent" });
const format = value => Number.isFinite(value) ? number.format(value) : null;
const embedded = document.head.hasAttribute("data-finnbook");
if (embedded) {
  const exit = document.createElement("button");
  exit.className = "exit-reel";
  exit.type = "button";
  exit.textContent = "×";
  exit.setAttribute("aria-label", "Return to Finnbook");
  exit.onclick = () => window.frameElement.exitReview();
  document.querySelector(".player-options").append(exit);
}
const edition = embedded && window.frameElement?.review;
const staticDemo = document.head.hasAttribute("data-static-demo");
const demo = embedded ? !edition : staticDemo || new URLSearchParams(location.search).get("demo") === "1";
const media = new Map();
function mediaUrl(path) {
  if (!edition) return path;
  const name = path.split("/").pop();
  if (!edition.files.includes(name)) return null;
  if (!media.has(name)) {
    // Object URLs live only as long as the player document.
    media.set(name, edition.load(name).then(blob => URL.createObjectURL(blob)).catch(() => {
      media.delete(name);
      return null;
    }));
  }
  return media.get(name);
}
const fixtures = demo ? await import("/demo-data.js") : null;
const messageVideo = "/fann-message.mp4";
const [responseData, hasFannMessage, soundPaths] = staticDemo ? [
  (await import("/sample.js")).sampleData, true, [],
] : embedded ? [
  edition?.data, edition?.files.includes("fann-message.mp4"),
  (edition?.files ?? []).filter(name => name.endsWith(".mp3")).map(name => "/reel-audio/" + name),
] : await Promise.all([
  fetch(demo ? "/demo-stats.json" : "/preview-data.json", { cache: "no-store" })
    .then(response => response.ok ? response.json() : null)
    .catch(() => null),
  fetch(messageVideo, { method: "HEAD", cache: "no-store" })
    .then(response => response.ok && response.headers.get("Content-Type") === "video/mp4")
    .catch(() => false),
  fetch("/reel-audio.json", { cache: "no-store" })
    .then(response => response.ok ? response.json() : null)
    .catch(() => null),
]);
const sample = demo && !responseData?.snapshot;
const { snapshot, tripit, rhythm, milestones, photography, artwork, sleepStyles } = (sample ? fixtures.demoData : responseData) ?? {};
const dateLabel = iso => new Intl.DateTimeFormat("en-US", {
  timeZone: snapshot?.timezone ?? "America/Los_Angeles", dateStyle: "medium",
}).format(new Date(iso));
const calendarDate = day => dateLabel(day + "T12:00:00Z");
const photoScanLabel = "Photography & supporting cast";
const hasPhotoScan = Number.isFinite(photography?.photos);
const photoAttribution = photography?.byPhotographerPhotos;
const photographerCounts = [["Mom", photoAttribution?.mom], ["Dad", photoAttribution?.dad]];
const photographerNames = photographerCounts.map(([name]) => name);
const hasPhotographerCounts = photographerCounts.every(([, count]) => Number.isInteger(count) && count >= 0);
const parentPhotoTotal = hasPhotographerCounts ? photoAttribution.mom + photoAttribution.dad : null;
const castPhotos = photography?.castPhotos;
const familyPhotos = photography?.familyPhotos ?? [];
const photoQuizWinner = hasPhotographerCounts && photoAttribution.mom !== photoAttribution.dad
  ? (photoAttribution.mom > photoAttribution.dad ? "Mom" : "Dad") : null;
const mediaCount = value => format(value) ?? "Pending";
const videoSeconds = photography?.finnVideoRuntimeSeconds;
const parentMedia = photography?.takenByBothParents;
const parentVideoSeconds = Number.isFinite(parentMedia?.videoRuntimeMinutes) ? parentMedia.videoRuntimeMinutes * 60 : null;
const shownVideoSeconds = videoSeconds ?? parentVideoSeconds;
const parentVideoOnly = !Number.isFinite(videoSeconds) && Number.isFinite(parentVideoSeconds);
const appearances = [["Mom", "mom", "me"], ["Dad", "dad", "adam"], ["Babka", "babka", "babka"]].map(([name, role, scannerRole]) => {
  const people = photography?.appearsWithFinn;
  const legacyCounts = people?.[photography?.appearanceRoles?.[role] ?? role] ?? people?.[scannerRole];
  const counts = role === "babka" ? photography?.appearsWithBabka ?? legacyCounts : legacyCounts;
  const breakdown = [
    Number.isFinite(counts?.photos) && format(counts.photos) + " photos",
    Number.isFinite(counts?.videos) && format(counts.videos) + " videos",
  ].filter(Boolean);
  const total = photography?.withPeople?.[role];
  return { name, role, breakdown, total };
});
const hasAppearanceBreakdown = appearances.some(({ breakdown }) => breakdown.length > 0);
const hasAppearanceCounts = hasAppearanceBreakdown || appearances.some(({ total }) => Number.isFinite(total));
const source = sample ? "Test data" : "";

const { food, sleep, care } = snapshot ?? {};
const firstFood = food?.first?.split(" · ")[0];
const firstFoodDate = food?.first?.split(" · ")[1];
const foodGuesses = ["Pumpkin", "Yogurt", "Carrot", "Banana"]
  .filter(name => name.toLowerCase() !== firstFood?.toLowerCase()).slice(0, 3);
const longestNighttime = sleep?.longestNighttime;
const [longest, longestNightDate] = (longestNighttime ?? (sample ? sleep?.longest : null) ?? "").split(" on ");
const napMinutes = sleep?.longestNap?.minutes;
const napDate = sleep?.longestNap?.date;
const duration = minutes => Math.floor(minutes / 60) + "h " + minutes % 60 + "m";
const runtime = seconds => seconds >= 3600 ? duration(Math.round(seconds / 60)) : decimal.format(seconds / 60) + " min";
const reactionRounds = reactions(food);
const flavorCategories = flavors(food, firstFood);
const nursingTotal = care?.nursingLeftHours + care?.nursingRightHours;
const nursingLeft = care?.nursingLeftPercent ?? (nursingTotal > 0 ? Math.round(1000 * care.nursingLeftHours / nursingTotal) / 10 : null);
const nursingAnswers = ["Side Left", "Side Right"];
const nursingWinner = nursingAnswers[nursingLeft >= 50 ? 0 : 1];
const nursingHours = care?.nursingHours;
const nursingLifeCopy = Number.isFinite(care?.nursingLifeShare)
  ? "About " + percent.format(care.nursingLifeShare) + " of Finn’s life so far." : "";
const litersPerGallon = 3.785411784;
const bottleGallons = care?.bottleLiters / litersPerGallon;
const pumping = care?.pumping;
const pumpingHours = Number.isFinite(pumping?.durationSeconds) ? pumping.durationSeconds / 3600 : null;
const pumpingMetrics = milkMetrics(
  pumping?.volumeMl / (1000 * litersPerGallon), pumpingHours, pumpingHours == null ? null : pumpingHours / 24,
  pumping?.sessionsWithVolume < pumping?.sessions ? pumping.sessionsWithVolume : null,
);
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
const recordedRhythm = Boolean(rhythm?.months?.length);
const rhythmMonths = recordedRhythm ? rhythm.months : fixtures?.demoMonths;
const flightDetails = Number.isFinite(tripit?.flownSegments)
  ? format(tripit.flownSegments) + " flights"
  : "";
const roundtripDetails = Number.isInteger(tripit?.roundTrips) && tripit.roundTrips > 0
  ? "miles across " + format(tripit.roundTrips) + (tripit.roundTrips === 1 ? " roundtrip" : " roundtrips")
  : "miles flown";
const firstFlightDestination = tripit?.firstFlight?.route?.split("→").at(-1).trim();
const photoPeak = photography?.mostPhotographedDay;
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
const daysAliveAtPhotoCutoff = (Date.parse(photography?.through) - Date.parse(birthDate)) / 86400000 + 1;
const photographedDays = photography?.nonDaycarePhotographedDays;
const lifePhotographed = daysAliveAtPhotoCutoff > 0 && photographedDays >= 0 && photographedDays <= daysAliveAtPhotoCutoff
  ? photographedDays / daysAliveAtPhotoCutoff : null;
const sleepHours = sleep?.lifetimeEstimateHours;
const sleepCutoff = sleep?.lifetimeEstimateAsOf;
const elapsedLifeHours = (Date.parse(sleepCutoff) - Date.parse(snapshot?.birthStats?.birthAt)) / 3600000;
const sleepLifeShare = Number.isFinite(sleepHours) && sleepHours >= 0 && sleepHours <= elapsedLifeHours && elapsedLifeHours > 0
  ? Math.round(100 * sleepHours / elapsedLifeHours) : null;
const estimatedSleepHours = format(Math.round(sleepHours));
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
    parentPhotoTotal !== null && format(parentPhotoTotal) + " photos by Mom and Dad",
    Number.isFinite(parentMedia?.videos) && format(parentMedia.videos) + " videos by Mom and Dad",
  ].filter(Boolean).join("\n"),
});
if (firstFood) cards.push({
  title: "Tiny Taster", art: "food",
  caption: Number.isFinite(food.namedLabels) ? format(food.namedLabels) + " different foods tried" : food.first,
  detail: "First food: " + food.first + ".",
});
if (sleepLifeShare !== null || longest) cards.push({
  title: "Moon Chaser", art: "sleep",
  caption: sleepLifeShare !== null ? estimatedSleepHours + " hours asleep (estimated)" : longest + " of continuous nighttime sleep",
  detail: [
    sleepLifeShare !== null && "About " + sleepLifeShare + "% of Finn’s life, or " + decimal.format(sleepHours / (24 * 7)) + " weeks asleep.",
    longest && "Longest night: " + longest + (longestNightDate ? " on " + longestNightDate : "") + ".",
  ].filter(Boolean).join(" "),
});
if (food?.mostNamedFoodsMeal) cards.push({
  title: "Little Explorer", art: "star", caption: format(food.mostNamedFoodsMeal.count) + " foods in one meal",
  detail: "The most distinct named foods in any recorded meal.",
});
if (Number.isFinite(nursingHours)) cards.push({
  title: "Hours with Mom", art: "mom", caption: decimal.format(nursingHours) + " hours of active nursing",
  detail: ("Equivalent to " + decimal.format(nursingHours / (24 * 7)) + " weeks of active nursing." +
    (nursingLifeCopy ? " " + nursingLifeCopy : "")),
});
if (care?.peakDiapers != null || (care?.diapers != null && !estimateDiapers)) cards.push({
  title: "Diaper Duty", art: "hello", caption: care.peakDiapers != null
    ? format(care.peakDiapers) + " diaper changes on a peak day" : format(care.diapers) + " recorded diaper changes",
  detail: [
    peakDiaperDay && "Peak day: " + calendarDate(peakDiaperDay) + ".",
    diaperAverage && (estimateDiapers ? "Estimated average: " : "Average: ") + diaperAverage + " changes per day.",
  ].filter(Boolean).join("\n") || "From recorded diaper changes.",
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
  [estimateDiapers ? "Estimated diaper changes" : "Recorded diaper changes", diaperTotal, ""],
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

const birthScene = {
  id: "birth", readMs: 5200, kind: "birth-scene", confetti: true,
  heading: "Hello, Finn.", label: "",
  copy: birthDate ? calendarDate(birthDate) : undefined,
  interaction: birthMeasurements.length ? () => statTiles(birthMeasurements) : undefined,
};

addChapter("Hello, world", "coral", "hello", "intro", [
  {
    id: "hello", wait: true, kind: "cover", art: "hello", artworkText: "2026",
    heading: "Small human,|big year.", label: staticDemo || (embedded && sample) ? "Preview · Sample data" : demo ? "" : "Finn Unwrapped",
  },
  photography?.wrappingPhoto && {
    ...birthScene, id: "unwrap", wait: true, wrapPhoto: photography.wrappingPhoto,
  },
  birthScene,
]);

addChapter("Everybody loves Finn", "coral", "star", "rose", [
  {
    id: "paparazzi", kind: "photo-scene", edgeArrows: true,
    heading: "Everybody|loves Finn.", label: photoScanLabel,
    copy: !hasPhotoScan && parentPhotoTotal === null ? "Photo stats are waiting for the local photo scan." : undefined,
    interaction: () => {
      const content = document.createElement("div");
      if (familyPhotos.length) content.append(polaroidSpread(familyPhotos, "Family photos"));
      const stats = [
        ["Photos", format(parentPhotoTotal)],
        ["Days photographed", format(photographedDays)],
        ["Days of Finn’s life photographed", lifePhotographed === null ? null : percent.format(lifePhotographed)],
      ].filter(([, value]) => value !== null);
      if (stats.length) content.append(statTiles(stats));
      return content;
    },
  },
  {
    id: "in-the-frame", readMs: 5200, aliases: ["photo-company"], kind: "plate-scene photo-breakdown", heading: "In the|frame.",
    label: "The supporting cast",
    copy: hasAppearanceCounts
      ? "Photos and videos with Finn."
      : "Counts are pending review of who appears with Finn in each photo or video.",
    interaction: () => familyPhotoTiles(appearances, castPhotos),
  },
  {
    id: "behind-the-camera", aliases: ["photo-credit"], kind: photoQuizWinner ? "question photo-quiz" : "plate-scene photo-breakdown",
    heading: "Behind|the camera.",
    label: "The family camera roll",
    copy: photoQuizWinner ? "Who took more photos of Finn?" : "Photos taken by Mom and Dad.",
    quiz: photoQuizWinner ? {
      answers: photographerNames,
      correct: photoQuizWinner,
      visual: {
        ...photoCountBars(photographerCounts),
        choices: pinnedPhotoChoices(photographerNames, photography?.quizPhotos),
        hint: interactionHint("Tap your pick."),
      },
      stableFeedback: true,
    } : undefined,
    interaction: photoQuizWinner ? undefined : () => statTiles(photographerCounts.map(([name, count]) => [
      "Taken by " + name, mediaCount(count),
    ])),
  },
  {
    id: "finn-in-motion", aliases: ["video-runtime"], kind: "photo-scene film-scene", heading: "Finn in|motion.",
    label: parentVideoOnly ? "Mom and Dad’s videos" : Number.isFinite(videoSeconds) ? photoScanLabel : "Runtime pending",
    graphic: "/theme/vintage-film-camera.webp",
    graphicEffect: "film-reels",
    value: Number.isFinite(shownVideoSeconds) ? runtime(shownVideoSeconds) : undefined,
    copy: Number.isFinite(videoSeconds) ? "of video footage featuring Finn."
      : parentVideoOnly ? (Number.isFinite(parentMedia.videosWithDuration)
        ? "Total runtime across " + format(parentMedia.videosWithDuration) + " videos."
        : "Total video runtime.")
      : photography?.videos === 0 ? "The local scan found no dated videos. Finn’s total video runtime is still pending."
        : "Total runtime awaits a review of the videos featuring Finn.",
    interaction: !Number.isFinite(shownVideoSeconds) && Number.isFinite(photography?.videoRuntimeSeconds)
      ? () => statTiles([["Exported video runtime", runtime(photography.videoRuntimeSeconds)]]) : undefined,
    footnote: Math.abs(shownVideoSeconds / 60 - 238) <= 15
      ? "About as long as Gone with the Wind (1939), just under four hours with its roadshow music and intermission." : undefined,
  },
]);

addChapter("Little legs, big adventures", "periwinkle", "travel", "blue", [
  tripit && {
    id: "travel", kind: "split-stat", art: "travel",
    heading: "Little legs,|big adventures.", label: sample ? source : "Year in travel",
    value: format(tripit.completedTrips), copy: "completed overnight trips\nby car and plane",
  },
  flightDetails && {
    id: "airtime", readMs: 5000, aliases: ["flight-miles"], kind: "map-scene", backdrop: "clouds",
    heading: "Getting|airtime.", value: format(tripit.greatCircleMiles),
    copy: roundtripDetails + " · " + Math.round(tripit.greatCircleMiles / 24901 * 100) + "% of the way around Earth",
    interaction: tripit.map?.routes?.length ? () => flightMap(tripit.map, northAmerica) : undefined,
  },
]);

addChapter("A taste of everything", "lime", "food", "green", [
  firstFood && {
    id: "first-food", kind: "question",
    heading: "What was Finn’s|first food?", label: sample ? source : "Food quiz",
    quiz: {
      answers: [firstFood, ...foodGuesses].sort(answerOrder.compare).map(foodLabel),
      correct: foodLabel(firstFood),
      explanation: firstFoodDate ? "First recorded " + firstFoodDate + "." : undefined,
      stableFeedback: true,
    },
  },
  Number.isFinite(food?.namedLabels) && {
    id: "food-passport", kind: "comparison-scene",
    heading: firstFood?.toLowerCase() === "banana" ? "Finn didn’t stop|at banana." : "A taste of|everything.",
    label: sample ? source : "Finn Dining",
    value: format(food.namedLabels), copy: "different foods Finn tried",
  },
  flavorCategories.length > 0 && {
    id: "flavor-universe", aliases: ["food-garden"], kind: "interactive-scene", heading: "A whole universe|of flavor.",
    label: sample ? source : "Finn Dining",
    interaction: () => flavorUniverse(flavorCategories, {
      portrait: photography?.sunFace ?? castPhotos?.mom,
      cutout: Boolean(photography?.sunFace),
    }),
  },
  {
    id: "off-the-menu", kind: "photo-scene",
    heading: "Off menu.",
    copy: "Whatever’s on someone else’s plate is usually what Finn wants most.",
    interaction: photography?.offMenuPhotos?.length
      ? () => polaroidPile(photography.offMenuPhotos, "Finn at the table") : undefined,
  },
  food?.topFoods?.length && {
    id: "food", kind: "editorial-ranking",
    heading: "On repeat.", copy: "Foods that appeared in the most meals.",
    interaction: () => foodRanking(food.topFoods.map(([name, meals]) => [foodLabel(name), meals])),
  },
  reactionRounds.length > 0 && {
    id: "food-match", wait: true, aliases: ["food-awards"], kind: "plate-scene food-info", heading: "Love at|first bite.",
    copy: "Can you guess Finn's type?",
    interaction: () => foodReactionGame(reactionRounds),
  },
]);

const orderedSleepEras = orderSleepEras(sleepStyles);
addChapter("Around the clock", "periwinkle", "sleep", "midnight", [
  sleepLifeShare !== null && {
    id: "longest-sleep", readMs: 5400, wait: true, kind: "interactive-scene dream-scene",
    heading: "How much has|Finn slept?", label: sample ? source : "Dream Dial",
    interaction: () => dreamDial(sleepLifeShare, estimatedSleepHours, decimal.format(sleepHours / (24 * 7))),
  },
  (sleepLifeShare !== null || sleepStyles?.length) && {
    id: "sleep-eras", aliases: ["signature-sleep-styles"], kind: "interactive-scene sleep-styles-scene", edgeArrows: true,
    heading: "Finn’s sleep eras.",
    interaction: () => signatureSleepStyles(orderedSleepEras),
  },
  rhythmMonths?.length && {
    id: "rhythm", wait: true, kind: "interactive-scene", edgeArrows: true,
    heading: "Finn Standard|Time.", label: recordedRhythm ? source : "Test data",
    copy: "How Finn's daily routine has changed through the year.",
    interaction: () => rhythmExplorer(rhythmMonths, { demo: !recordedRhythm }),
  },
  napMinutes != null && {
    id: "longest-nap", watch: true, kind: "comparison-scene",
    heading: "Finn’s|longest nap.",
    interaction: () => napFlipClock(napMinutes, napDate ? calendarDate(napDate) : null),
  },
  sleep?.longestNighttimeByMonth?.length && {
    id: "sleep-steps", kind: "comparison-scene", heading: "Learning|to sleep.",
    copy: "Finn’s typical longest stretch of sleep each night, by month.",
    interaction: () => nighttimeSleepTrend(sleep.longestNighttimeByMonth),
  },
]);

addChapter("Made with love", "coral", "care", "burgundy", [
  sleep?.overnightByMonth?.length && {
    id: "overnight", kind: "comparison-scene",
    heading: "The night|shift.",
    copy: "Average daily overnight milk feeds",
    interaction: () => overnightTrend(sleep.overnightByMonth),
  },
  Number.isFinite(nursingLeft) && {
    id: "nursing", kind: "question nursing-quiz",
    heading: "Thanks for the|mammaries.", copy: "Which side topped Finn’s nursing charts?",
    quiz: {
      answers: nursingAnswers,
      correct: nursingWinner,
      alsoCorrect: nursingLeft === 50 ? ["Side Right"] : [],
      explanation: nursingLeft === 50 ? "Both sides had the same amount of nursing time." : undefined,
      visual: nursingRecord(nursingLeft, care),
      stableFeedback: true,
      effects: [{ name: "record-select" }, { name: "record-scratch", delay: .12 }],
    },
  },
  Number.isFinite(nursingHours) && {
    id: "nursing-total", kind: "comparison-scene",
    heading: "Hours|with mom.",
    value: decimal.format(nursingHours),
    copy: "hours of active nursing time." + (nursingLifeCopy ? " " + nursingLifeCopy : ""),
  },
  pumpingMetrics.length && {
    id: "pumping", watch: true, kind: "comparison-scene",
    heading: "Milk in|the making.",
    graphic: "/theme/breast-pump.webp",
    interaction: () => metricSwitcher(pumpingMetrics),
    footnote: care?.milkFeedsBreastMilkOnly ? "Finn’s milk feeds are exclusively breast milk (no formula)." : undefined,
  },
  diaperTotal > 0 && diaperStack(diaperTotal, estimateDiapers),
]);

function finnaleCards() {
  const row = (label, value) => ({ label, value });
  const foodPhoto = photography?.finnaleDining
    ? { src: photography.finnaleDining, alt: "The Life of a Showbaby cover featuring Finn", zoom: 1 }
    : photography?.offMenuPhotos?.find(photo => photo.src);
  const dreamlandPhoto = photography?.finnaleDreamland
    ? { src: photography.finnaleDreamland, alt: "Dreamland cover with Finn floating above a pool" }
    : (sleepStyles ?? []).flatMap(group => group.photos ?? []).find(photo => photo.src);
  const strip = photography?.wrappingPhoto
    ? { src: photography.wrappingPhoto, alt: "Finn and his parents in a photobooth" }
    : familyPhotos.find(photo => photo.src);
  const milestonePhoto = title => {
    const item = datedItems.find(entry => entry.title === title);
    const photo = item && photography?.milestonePhotos?.[item.date]?.[title];
    return typeof photo === "string" ? { src: photo, alt: title } : photo;
  };
  const recent = photography?.finnaleNow
    ? { src: photography.finnaleNow, alt: "Finn with his parents in November", position: "50% 14%" }
    : familyPhotos.find(photo => photo.src);
  const portraits = [milestonePhoto("Birth"), recent]
    .filter(photo => photo?.src);
  const mostServed = (food?.topFoods ?? []).filter(([name, times]) => name && Number.isFinite(times))
    .sort((a, b) => b[1] - a[1]);
  const tiedFoods = new Map();
  for (const [name, times] of mostServed) {
    if (times < (mostServed[4]?.[1] ?? 0)) break;
    if (!tiedFoods.has(times)) tiedFoods.set(times, []);
    tiedFoods.get(times).push(name);
  }
  const mediaTotal = [parentMedia?.photos, parentMedia?.videos].every(Number.isFinite)
    ? format(parentMedia.photos + parentMedia.videos) : null;
  const keyMilestones = new Set(["Birth", "Starting to smile", "First roll from front to back",
    "First solid food", "First crawl", "First tooth"]);
  const shortDate = day => new Intl.DateTimeFormat("en-US", {
    month: "short", day: "numeric", timeZone: "UTC",
  }).format(new Date(day + "T12:00:00Z"));
  return [
    {
      key: "dining", title: "Finn Dining", value: format(food?.namedLabels),
      caption: "different foods tried", photos: [foodPhoto],
      rows: [...tiedFoods].map(([times, names]) => row(names.join(" · "), format(times) + "×")),
    },
    {
      key: "dreamland", title: "Dreamland",
      value: sleepLifeShare === null ? null : sleepLifeShare + "%",
      caption: "of his life asleep (estimated)", photos: [dreamlandPhoto],
      rows: [
        row("Estimated hours asleep", estimatedSleepHours),
        row("Longest nighttime sleep", longest || null),
        row("Longest nap", Number.isFinite(napMinutes) ? duration(napMinutes) : null),
      ],
    },
    {
      key: "paparazzi", title: "Paparazzi",
      value: mediaTotal ?? format(parentPhotoTotal), caption: mediaTotal ? "photos and videos by parents" : "photos by parents",
      photos: [strip],
      rows: [
        row("Life in photos", lifePhotographed === null ? null : percent.format(lifePhotographed)),
        row("Most snapped day", format(photoPeak?.count)),
        row("Film runtime", Number.isFinite(shownVideoSeconds) ? runtime(shownVideoSeconds) : null),
      ],
    },
    {
      key: "time-machine", title: "Time Machine", value: datedItems.length ? "2026" : null,
      caption: "a year of firsts", photos: portraits,
      rows: datedItems.filter(item => keyMilestones.has(item.title)).map(item => row(item.title, shortDate(item.date))),
    },
  ].filter(card => card.value !== null && card.photos[0]?.src)
    .map(card => ({ ...card, rows: card.rows.filter(item => item.value !== null) }));
}

const finale = sample ? [] : finnaleCards();

addChapter("Look at Finn now", "periwinkle", "star", "violet", [
  datedItems.length && {
    id: "milestones", kind: "interactive-scene", edgeArrows: true,
    heading: "Little|firsts.", label: datedItems.some(item => item.evidence === "family") ? "Finnbook + family" : "From Finnbook",
    interaction: () => milestoneTimeline(datedItems, calendarDate, photography?.milestonePhotos),
  },
  artwork?.source === "FinnArt" && artwork.works?.length && {
    id: "art-gallery", kind: "interactive-scene", heading: "Finn’s|art gallery.", label: "From FinnArt", dragOnly: true,
    interaction: () => artworkGallery(artwork.works, calendarDate),
  },
  cards.length && {
    id: "cards", kind: "interactive-scene", edgeArrows: true,
    heading: "Little|collectibles.", copy: "Swipe for the next card. Tap a card to flip it.",
    interaction: () => collectibleCarousel(cards, 2026),
  },
  receiptRows.length && {
    id: "receipt", readMs: 6000, kind: "interactive-scene",
    heading: "The year,|itemized.", accent: "lime",
    interaction: () => yearReceipt(receiptRows, null, { shareScene: embedded ? null : "receipt" }),
  },
  hasFannMessage && {
    id: "top-finn-fanns", kind: "fann-reveal", accent: "lime", art: false,
    label: "Finn Unwrapped 2026", heading: "You're officially in the|1%|of Finn Fanns.",
    copy: "That's some serious dedication.", footnote: "And someone wants to thank you.",
  },
  hasFannMessage && {
    id: "fann-message", readMs: 1900, kind: "fann-message-scene", art: false,
    heading: "Exclusive Fann message", interaction: () => fannMessage(mediaUrl, !edition),
  },
]);

addChapter("The Finnale", "periwinkle", "seal-plush", "violet", [
  finale.length && {
    id: "finnale", kind: "interactive-scene finnale-scene",
    heading: "The Finnale", interaction: () => finnaleDeck(finale, edition?.log),
  },
]);

function trackPlayback(log) {
  let scene;
  let started;
  const chapters = document.querySelector(".chapter-dialog");
  function finish() {
    if (started == null) return;
    const durationMs = Math.round(performance.now() - started);
    started = null;
    log({ scene, action: "scene-time", durationMs });
  }
  function resume() {
    if (scene && !document.hidden && !chapters.open && started == null) started = performance.now();
  }
  document.addEventListener("visibilitychange", () => document.hidden ? finish() : resume());
  window.addEventListener("pagehide", finish);
  window.addEventListener("pageshow", resume);
  window.addEventListener("review-close", () => {
    finish();
    scene = null;
    clearInterval(checkpoint);
  });
  new MutationObserver(() => chapters.open ? finish() : resume())
    .observe(chapters, { attributes: true, attributeFilter: ["open"] });
  // Bound the loss of visible time if a mobile browser kills the tab.
  const checkpoint = setInterval(() => {
    finish();
    resume();
  }, 30000);
  document.addEventListener("click", event => {
    const control = event.target.closest("button, video, summary");
    if (!control || !scene) return;
    let action;
    if (control.matches("video")) action = control.paused ? "video-play" : "video-pause";
    else if (control.matches(".playback-toggle")) action = control.classList.contains("paused") ? "resume-autoplay" : "pause-autoplay";
    else if (control.matches(".sound-toggle")) action = control.getAttribute("aria-pressed") === "true" ? "mute" : "unmute";
    else if (control.matches(".fann-heart")) action = control.getAttribute("aria-pressed") === "true" ? "unheart" : "heart";
    else if (control.matches(".chapter-dialog form button")) action = "close-chapters";
    else if (control.dataset.action) action = control.dataset.action;
    else if (control.matches(".reaction-option")) action = "guess-" + control.dataset.verdict;
    else if (control.matches(".record-choice")) action = "record-" + control.querySelector(".record-disc").dataset.side;
    else {
      const group = control.closest("section, .player-top, .controls") ?? document;
      const index = [...group.querySelectorAll("button, summary")].indexOf(control);
      action = control.classList.item(1) || control.classList.item(0) || control.localName;
      if (group.matches?.("section")) action += "-" + index;
    }
    log({ scene, action });
  }, true);
  return id => {
    if (id === scene) return;
    finish();
    scene = id;
    log({ scene, action: "scene-enter" });
    resume();
  };
}

const trackScene = edition?.log && trackPlayback(edition.log);
// Supply artwork from the same frame as the playing audio and video.
if ("mediaSession" in navigator && "MediaMetadata" in window) {
  navigator.mediaSession.metadata = new MediaMetadata({
    title: "Finn Unwrapped 2026",
    artwork: [{ src: new URL("/assets/finn-unwrapped-social.png", document.baseURI).href,
      sizes: "1200x630", type: "image/png" }],
  });
}
const soundScene = reelSound(soundPaths, edition, mediaUrl);
mountReel(chapters, {
  initialScene: embedded ? window.frameElement.initialScene : undefined,
  onSceneChange(id, section) {
    if (embedded) window.frameElement.rememberScene?.(id);
    trackScene?.(id);
    soundScene?.(id, section);
  },
});

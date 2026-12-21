// Standalone entry point. No account, private data loader, fallback fixtures or tracking.
import { mountReel } from "/shared/reel-player.js";
import { visualTrend } from "/shared/reel-charts.js";
import { collectibleCarousel, flavorUniverse, nursingRecord, metricSwitcher, rhythmExplorer, milestoneTimeline, artworkGallery, foodRanking, dreamDial,
  signatureSleepStyles, statTiles, polaroidSpread, polaroidPile, foodReactionGame } from "/shared/reel-interactions.js";
import { cameraScenes, diaperStack, milkMetrics, flavors, orderSleepEras, foodLabel, reactions, reelSound, fannMessage } from "/reel-common.js";
import { finnaleDeck } from "/finnale.js";

const { covers, care, portrait, highlights, food, sleep, travel, camera, milestones, works, months, audio, message } =
  JSON.parse(document.querySelector("#friends")?.textContent ?? window.frameElement?.payload);
document.querySelector("#friends")?.remove();
if (window.frameElement) delete window.frameElement.payload;

// Use seekable media URLs like the family player. Decode the video only when
// entering its scene, without making a network request for private media.
const originalClip = message["/fann-message.mp4"];
function messageUrl(path, retry = false) {
  if (retry && path === "/fann-message.mp4") return originalClip;
  const source = message[path];
  if (!source?.startsWith("data:")) return source;
  const comma = source.indexOf(",");
  const binary = atob(source.slice(comma + 1));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < bytes.length; i++) bytes[i] = binary.charCodeAt(i);
  const type = source.slice(5, source.indexOf(";"));
  return message[path] = URL.createObjectURL(new Blob([bytes], { type }));
}
const format = n => n.toLocaleString("en-US");
const age = n => "About " + n + (n === 1 ? " month" : " months");
const runtime = Math.floor(camera.minutes / 60) + "h " + camera.minutes % 60 + "m";
const flavorCategories = Object.fromEntries(Object.entries(food.categories)
  .map(([key, foods]) => [key, { scale: food.planetScales[key], foods: foods.map(name => [name]) }]));
const chapters = [];
function chapter(title, accent, art, backdrop, ...scenes) {
  chapters.push({ title, art, backdrop, scenes: scenes.map(scene => ({ art: false, accent, label: "", ...scene })) });
}

const hello = {
  id: "birth", readMs: 2800, kind: "birth-scene", heading: "Hello, Finn.", confetti: true,
  interaction() {
    const photo = new Image();
    photo.className = "friends-portrait";
    photo.src = portrait.src;
    photo.alt = portrait.alt;
    return photo;
  },
};
chapter("Hello, world", "coral", "hello", "intro",
  { id: "hello", wait: true, kind: "cover", art: "hello", artworkText: "2026", heading: "Small human,|big year.", label: "Finn Unwrapped" },
  { ...hello, id: "unwrap", wait: true, wrapPhoto: covers.strip }, hello);

document.documentElement.classList.add("friends-edition");
const appearances = ["Mom", "Dad", "Babka"].map(name => {
  const role = name.toLowerCase();
  const { photos, videos } = camera.appearances[role];
  return { name, role, breakdown: [format(photos) + " photos", format(videos) + " videos"] };
});
const photographerCounts = [["Mom", camera.byParent.mom], ["Dad", camera.byParent.dad]];
chapter("Everybody loves Finn", "coral", "star", "rose",
  { id: "paparazzi", kind: "photo-scene", edgeArrows: true, heading: "Everybody|loves Finn.",
    interaction() {
      const panel = document.createElement("div");
      panel.append(polaroidSpread(highlights, "Finn’s highlights", 1600),
        statTiles([["Photos", format(camera.photos)], ["Videos", format(camera.videos)], ["Life in photos", camera.percent + "%"]]));
      return panel;
    } },
  ...cameraScenes(appearances, photographerCounts, camera.drawings, camera.quizDrawings ?? camera.drawings),
  { id: "finn-in-motion", kind: "photo-scene film-scene", heading: "Finn in|motion.",
    graphic: "/theme/vintage-film-camera.webp", graphicEffect: "film-reels",
    label: "Mom and Dad’s videos", value: runtime,
    copy: "Total runtime across " + format(camera.timed) + " videos.",
    footnote: Math.abs(camera.minutes - 238) <= 15
      ? "About as long as Gone with the Wind (1939), just under four hours with its roadshow music and intermission." : undefined });

chapter("Little legs, big adventures", "periwinkle", "travel", "blue",
  { id: "travel", kind: "split-stat", art: "travel", heading: "Little legs,|big adventures.",
    value: format(travel.trips), copy: "overnight trips by car and plane" },
  { id: "airtime", readMs: 5000, kind: "comparison-scene", backdrop: "clouds", heading: "Getting|airtime.",
    label: travel.destinations.join(" · "), value: "~" + format(travel.miles), copy: "miles flown. That’s about " +
      Math.round(travel.miles / 24901 * 100) + "% of the way around Earth." });

chapter("A taste of everything", "lime", "food", "green",
  { id: "first-food", kind: "question", heading: "What was Finn’s|first food?",
    quiz: { answers: [...new Set([food.first, "Pumpkin", "Yogurt", "Carrot", "Banana"])].sort().map(foodLabel),
      correct: foodLabel(food.first), stableFeedback: true } },
  { id: "food-passport", kind: "comparison-scene", heading: "A taste of|everything.",
    value: format(food.count), copy: "different foods Finn tried" },
  { id: "flavor-universe", kind: "interactive-scene", heading: "A whole universe|of flavor.", label: "Finn Dining",
    interaction: () => flavorUniverse(flavors({ flavorCategories }), { portrait: covers.sun, cutout: true }) },
  { id: "off-the-menu", kind: "photo-scene", heading: "Off menu.",
    copy: "Whatever’s on someone else’s plate is usually what Finn wants most.",
    interaction: () => polaroidPile(food.photos, "Finn at the table", { captions: false }) },
  { id: "food", kind: "editorial-ranking", heading: "On repeat.", copy: "Foods that appeared in the most meals.",
    interaction: () => foodRanking(food.top.map(([name, count]) => [foodLabel(name), count])) },
  { id: "food-match", wait: true, kind: "plate-scene food-info", heading: "Love at|first bite.",
    copy: "Can you guess Finn's type?", interaction: () => foodReactionGame(reactions(food)) });

chapter("Around the clock", "periwinkle", "sleep", "midnight",
  { id: "longest-sleep", readMs: 5400, wait: true, kind: "interactive-scene dream-scene",
    heading: "How much has|Finn slept?", label: "Dream Dial",
    interaction: () => dreamDial(sleep.percent) },
  { id: "sleep-eras", kind: "interactive-scene sleep-styles-scene", edgeArrows: true, heading: "Finn’s sleep eras.",
    interaction: () => signatureSleepStyles(orderSleepEras(sleep.eras)) },
  { id: "rhythm", wait: true, kind: "interactive-scene", edgeArrows: true, heading: "Finn Standard|Time.",
    copy: "How Finn's daily routine has changed through the year.",
    interaction: () => rhythmExplorer(months.map(({ name, sectors }) => ({
      name, bins: sectors.map(([shade, milk, solids]) => ({
        observedDays: shade === null ? 0 : 100, sleepDays: shade, milk, solids,
      })),
    })), { storyOnly: true }) },
  { id: "sleep-steps", kind: "comparison-scene", heading: "Learning|to sleep.",
    copy: "Finn’s typical longest stretch of sleep each night, by month.",
    interaction: () => visualTrend(sleep.learning, "Relative length of Finn’s longest nighttime sleep by month") });

chapter("Made with love", "coral", "care", "burgundy",
  { id: "overnight", kind: "comparison-scene", heading: "The night|shift.",
    copy: "Average daily overnight milk feeds",
    interaction: () => visualTrend(sleep.night, "Relative frequency of overnight milk feeds by month", true) },
  { id: "nursing", kind: "question nursing-quiz", heading: "Thanks for the|mammaries.",
    copy: "Which side topped Finn’s nursing charts?",
    quiz: {
      answers: ["Side Left", "Side Right"], correct: care.left >= 50 ? "Side Left" : "Side Right",
      alsoCorrect: care.left === 50 ? ["Side Right"] : [], visual: nursingRecord(care.left, {}),
      stableFeedback: true, effects: [{ name: "record-select" }, { name: "record-scratch", delay: .12 }],
    } },
  { id: "nursing-total", kind: "comparison-scene", heading: "Hours|with mom.",
    value: format(care.hours), copy: "hours of active nursing time." },
  { id: "pumping", watch: true, kind: "comparison-scene", heading: "Milk in|the making.",
    graphic: "/theme/breast-pump.webp",
    interaction: () => metricSwitcher(milkMetrics(care.gallons, care.pumpHours, care.pumpDays)) },
  diaperStack(care.diapers, true));

const collectibles = [
  { title: "Little Voyager", art: "travel", caption: travel.trips + " trips", detail: travel.destinations.join(" · ") },
  { title: "In Focus", art: "camera", caption: format(camera.photos) + " photos", detail: "A camera roll full of Finn." },
  { title: "Tiny Taster", art: "food", caption: food.count + " different foods tried", detail: "It all started with " + food.first.toLowerCase() + "." },
  { title: "Moon Chaser", art: "sleep", caption: sleep.percent + "% of his life asleep (estimated)", detail: "From tiny burrito to downward Finn." },
  { title: "Little Artist", art: "artist", caption: works.length + " works of art", detail: "A whole gallery of little masterpieces." },
];
chapter("Look at Finn now", "periwinkle", "star", "violet",
  { id: "milestones", kind: "interactive-scene", edgeArrows: true, heading: "Little|firsts.",
    interaction: () => milestoneTimeline(milestones.map(item => ({ ...item, date: item.months })), age,
      Object.fromEntries(milestones.map(item => [item.months, { [item.title]: item.photo }]))) },
  { id: "art-gallery", kind: "interactive-scene", heading: "Finn’s|art gallery.", dragOnly: true,
    interaction: () => artworkGallery(works) },
  { id: "cards", kind: "interactive-scene", edgeArrows: true, heading: "Little|collectibles.",
    copy: "Swipe for the next card. Tap a card to flip it.", interaction: () => collectibleCarousel(collectibles, 2026, { frontMs: 1650, backMs: 1750 }) },
  { id: "top-finn-fanns", accent: "lime", kind: "fann-reveal friends-thanks", label: "Finn Unwrapped 2026",
    heading: "You're one of Finn's|biggest|Fanns", footnote: "And someone wants to thank you." },
  { id: "fann-message", readMs: 1900, kind: "fann-message-scene", heading: "Exclusive Fann message",
    interaction: () => fannMessage(messageUrl) });

const row = (label, value) => ({ label, value });
const cards = [
  { key: "dining", title: "Finn Dining", value: format(food.count), caption: "different foods tried",
    photos: [{ src: covers.dining, alt: "The Life of a Showbaby", zoom: 1 }], rows: food.top.slice(0, 5).map(([name, count]) => row(name, count + "×")) },
  { key: "dreamland", title: "Dreamland", value: sleep.percent + "%", caption: "of his life asleep (estimated)",
    photos: [{ src: covers.dreamland, alt: "Dreamland" }], rows: [] },
  { key: "paparazzi", title: "Paparazzi", value: format(camera.mediaTotal),
    caption: "photos and videos by parents", filmstrip: true, photos: [{ src: covers.paparazzi, alt: "Two close-ups of Finn" }],
    rows: [row("Life in photos", camera.percent + "%"), row("Videos", format(camera.videos)), row("Film runtime", runtime)] },
  { key: "time-machine", title: "Time Machine", value: "2026", caption: "a year of firsts",
    photos: [portrait, highlights.at(-1)], rows: milestones.map(item => row(item.title, "~" + item.months + "mo")) },
];
chapter("The Finnale", "periwinkle", "seal-plush", "violet",
  { id: "finnale", kind: "interactive-scene finnale-scene", heading: "The Finnale", interaction: () => finnaleDeck(cards) });

const sound = reelSound(Object.keys(audio), true, async path => audio[path]);
mountReel(chapters, {
  initialScene: window.frameElement?.initialScene,
  onSceneChange(id, section) {
    sound(id, section);
    window.frameElement?.rememberScene?.(id);
  },
});

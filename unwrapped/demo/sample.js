// Standalone edition. Use only invented records and the project's own Finn icon.
import { demoData, demoMonths } from "/demo-data.js";

const icon = new Image();
icon.src = "/portrait.svg";
await icon.decode();
const colors = ["#ff968b", "#a7a1fa", "#d0f477", "#7099ff", "#c5ffff", "#f76257"];
function postcard(index, alt, prop, night = false) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 480;
  const ctx = canvas.getContext("2d");
  const color = offset => colors[(index + offset) % colors.length];
  ctx.fillStyle = night ? "#30205b" : color(0);
  ctx.fillRect(0, 0, 480, 480);
  ctx.fillStyle = night ? "#7461cf" : color(2);
  ctx.beginPath();
  ctx.arc(index % 2 ? 80 : 400, 540, 315, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fff8df";
  for (let i = 0; i < 16; i++) {
    ctx.beginPath();
    ctx.arc((i * 113 + index * 34) % 480, (i * 79 + 32) % 480, i % 6 + 2, 0, 7);
    ctx.fill();
  }
  ctx.save();
  ctx.translate(215, 236);
  ctx.rotate((index % 5 - 2) * .15);
  ctx.drawImage(icon, -144, -144, 288, 288);
  ctx.restore();
  ctx.font = "140px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(prop, 365, night ? 148 : 417);
  return { src: canvas.toDataURL("image/png"), alt, width: 480, height: 480 };
}

const familyPhotos = ["🌷", "🎸", "🐈", "🎈", "🛩️", "🏖️"].map((prop, i) =>
  postcard(i, "Finn with " + prop, prop));
const [mom, dad, babka] = familyPhotos;
const castPhotos = { mom, dad, babka };
const offMenuPhotos = ["🍐", "🥕", "🥞", "🍚", "🍌"].map((prop, i) =>
  postcard(i + 2, "Finn tries " + prop, prop));
const sleepStyles = ["Moonlight", "Counting sheep", "Out like a light"].map((title, i) => ({
  title, caption: ["One more bedtime story.", "Lost count at two.", "Do not disturb."][i],
  photos: Array.from({ length: 4 }, (_, j) => postcard(i * 4 + j, title, ["🌙", "🐑", "💤"][i], true)),
}));
const items = [
  ["2026-01-01", "Birth"], ["2026-01-08", "First bath"], ["2026-02-18", "Starting to smile"],
  ["2026-04-12", "First solid food"], ["2026-08-22", "First crawl"], ["2026-10-10", "First tooth"],
].map(([date, title]) => ({ date, title, evidence: "family" }));
const months = Array.from({ length: 12 }, (_, i) => ({
  month: "2026-" + String(i + 1).padStart(2, "0"),
  loggedDays: 25, feeds: 88 - i * 6, loggedNights: 24, medianLongestHours: 3 + i / 2,
}));
const asOf = "2026-12-31T23:59:00-08:00";
export const sampleData = {
  snapshot: {
    asOf,
    birthStats: { birthAt: "2026-01-01T08:00:00-08:00", weight: "7 lb", length: "20 in", headCircumference: "14 in", time: "8:00 AM" },
    food: {
      ...demoData.snapshot.food, loved: ["banana", "bread", "egg"], meh: ["nori", "pumpkin", "tofu"],
      adventureFoods: ["salmon", "sesame", "cinnamon"],
      mostNamedFoodsMeal: { count: 4, foods: ["rice", "peas", "carrot", "tofu"] },
    },
    sleep: {
      hours: 4120, lifetimeEstimateHours: 4380, lifetimeEstimateAsOf: asOf,
      longestNighttime: "11h 45m on Dec 10", longestNap: { minutes: 147, date: "2026-03-08" },
      longestNighttimeByMonth: months, overnightByMonth: months,
    },
    care: {
      ...demoData.snapshot.care, nursingLifeShare: 210 / 8752, peakDiapers: 11, peakDiaperDates: ["2026-02-05"],
      pumping: { durationSeconds: 270000, volumeMl: 25000, sessions: 250, sessionsWithVolume: 240 },
    },
  },
  tripit: {
    ...demoData.tripit, roundTrips: 2, greatCircleMiles: 2976, firstFlight: { route: "Denver → Chicago" },
    map: {
      airports: {
        DEN: { name: "Denver", coordinates: [39.86, -104.67] },
        ORD: { name: "Chicago", coordinates: [41.98, -87.90] },
        PHX: { name: "Phoenix", coordinates: [33.43, -112.01] },
      },
      routes: [{ endpoints: ["DEN", "ORD"] }, { endpoints: ["DEN", "PHX"] }],
    },
  },
  photography: {
    photos: 1700, byPhotographerPhotos: { mom: 920, dad: 780 }, takenByBothParents: { photos: 1700, videos: 94 },
    withPeople: { mom: 380, dad: 410, babka: 56 }, finnVideoRuntimeSeconds: 7370,
    through: "2026-12-31", nonDaycarePhotographedDays: 313, mostPhotographedDay: { count: 65 },
    familyPhotos, castPhotos, quizPhotos: castPhotos, offMenuPhotos, wrappingPhoto: familyPhotos[3].src,
    milestonePhotos: Object.fromEntries(items.map(({ date, title }, i) => [date, { [title]: familyPhotos[i] }])),
  },
  milestones: { source: "Finnbook", items },
  artwork: { source: "FinnArt", works: familyPhotos.map((photo, i) => ({
    ...photo, title: ["In bloom", "Rock star", "Cat nap", "Up", "Takeoff", "Low tide"][i], createdOn: items[i].date,
  })) },
  sleepStyles, rhythm: { months: demoMonths },
};

import { mountReel } from "/shared/reel-player.js";

const number = new Intl.NumberFormat("en-US");
const format = value => Number.isFinite(value) ? number.format(value) : null;
const preview = await fetch("/preview-data.json", { cache: "no-store" })
  .then(response => response.ok ? response.json() : null)
  .catch(() => null);

const { snapshot, tripit } = preview ?? {};
const source = snapshot ? "Preliminary snapshot · Dec 2, 2026" : "Snapshot unavailable";
const food = snapshot?.food;
const sleep = snapshot?.sleep;
const care = snapshot?.care;

mountReel([
  {
    id: "hello", title: "Hello, world", accent: "coral", kind: "cover",
    heading: "Small human,|big world.", label: "FINN UNWRAPPED",
    copy: "A little life. A very big year.", artworkText: "2026",
  },
  {
    id: "travel", title: "World Tour", accent: "periwinkle", kind: "travel",
    heading: "Little legs,|big adventures.",
    label: tripit ? "TRIPIT · FAMILY CONFIRMED" : "TRAVEL",
    value: format(tripit?.completedTrips),
    copy: tripit
      ? (tripit.completedTrips === 1 ? "completed trip in TripIt" : "completed trips in TripIt")
      : "Trip counts are unavailable in this preview.",
    detail: tripit
      ? tripit.inProgressTrips + " in progress · " + tripit.upcomingTrips + " upcoming. Flight counts and miles need segment-level confirmation."
      : null,
  },
  {
    id: "food", title: "Tasting Menu", accent: "lime", kind: "ranking",
    heading: "A taste of|everything.", label: source,
    copy: food ? "Most frequently logged foods" : "Food rankings are unavailable.",
    items: food?.topFoods,
    detail: food ? "First recorded food: " + food.first + ". These are logged labels. Beet, chicken and pumpkin tied." : null,
  },
  {
    id: "sleep", title: "Around the Clock", accent: "periwinkle", kind: "stat",
    heading: "Around|the clock.", label: source,
    value: format(sleep?.hours), copy: sleep ? "hours of recorded sleep" : "Sleep totals are unavailable.",
    detail: sleep ? "Longest recorded sleep: " + sleep.longest + ". Sleep coverage starts April 13. The time-of-day rhythm needs underlying records." : null,
  },
  {
    id: "care", title: "Made with Love", accent: "coral", kind: "stat",
    heading: "Made|with love.", label: source,
    value: format(care?.diapers), copy: care ? "logged diaper changes" : "Care totals are unavailable.",
    detail: care ? format(care.nursingHours) + " logged nursing hours. Pumping totals need a separate source." : null,
  },
  {
    id: "quiz", title: "Family Quiz", accent: "lime", kind: "quiz",
    heading: "Family|pop quiz.", label: source,
    copy: food ? "What was the first recorded food?" : "The quiz needs the food snapshot.",
    answers: food ? ["Pumpkin", "Banana", "Bread"] : null,
    correct: food?.first?.split(" · ")[0],
  },
]);

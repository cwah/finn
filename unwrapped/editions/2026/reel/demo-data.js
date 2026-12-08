export const demoData = {
  snapshot: {
    food: {
      first: "Pear · Apr 12",
      namedLabels: 28, solidMeals: 40,
      topFoods: [["Pear", 8], ["Rice", 6], ["Carrot", 5], ["Yogurt", 4], ["Peas", 3]],
    },
    sleep: { hours: 1200, longest: "11h 45m", overnightMilkFeeds: 95 },
    care: {
      diapers: 720, peeOnly: 310, pooOnly: 130, both: 280,
      nursingHours: 210, nursingLeftHours: 108, nursingRightHours: 102,
      nursingSessions: 480, bottles: 160, feeds: 680, bottleLiters: 19.5,
    },
  },
  tripit: { completedTrips: 4, inProgressTrips: 0, upcomingTrips: 1, airportCount: 3, flownSegments: 4, greatCircleMiles: 3500 },
};

export const demoMonths = [
  { name: "April", days: 14, sleepStart: 81, sleepEnd: 24, nap: 49, missing: [36, 40] },
  { name: "August", days: 21, sleepStart: 78, sleepEnd: 27, nap: 51, missing: [11, 14] },
  { name: "November", days: 26, sleepStart: 75, sleepEnd: 29, nap: 54, missing: [63, 67] },
].map(({ name, days, sleepStart, sleepEnd, nap, missing }, monthIndex) => ({
  name,
  bins: Array.from({ length: 96 }, (_, index) => {
    const observedDays = index >= missing[0] && index < missing[1] ? 0 : days;
    const atNight = index >= sleepStart || index < sleepEnd;
    const napping = Math.abs(index - nap) < 4;
    return {
      observedDays,
      sleepDays: Math.round(observedDays * (atNight ? 0.76 + 0.02 * (index % 9) : napping ? 0.57 : 0.04)),
      milk: observedDays && (index + 2 * monthIndex) % 12 < 2 ? 5 + index % 7 : 0,
      solids: observedDays && [33 + monthIndex, 48 + monthIndex, 69 - monthIndex].includes(index) ? 4 + index % 5 : 0,
    };
  }),
}));

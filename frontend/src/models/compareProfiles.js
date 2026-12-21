import { activityWeekday, DAY_FULL_LABELS, sortPerformanceCategories } from "./dashboardInsights.js";

function readings(profile, metric) {
  if (metric === "performance") {
    return profile.performance.categories.map(axis => [axis.labelFr, axis.value]);
  }
  if (metric === "calories") {
    return profile.activity.sessions.map(row => [row.day, row.calories]);
  }
  return profile.averageSessions.sessions.map(row => [row.day, row.sessionLength]);
}

// Energy readings are keyed by calendar date, averages by weekday and
// performance by localized axis name, independent of each feed's order.
export function compareProfiles(profiles, metric) {
  const axes = metric === "performance";
  const dated = metric === "calories";
  const values = profiles.map(profile => new Map(readings(profile, metric)));
  const unique = [...new Set(values.flatMap(map => [...map.keys()]))];
  let keys;
  if (axes) {
    keys = sortPerformanceCategories(unique.map(labelFr => ({ labelFr }))).map(axis => axis.labelFr);
  } else {
    keys = dated ? unique.sort() : DAY_FULL_LABELS.map((_, index) => index + 1);
  }
  const rows = keys.map(key => ({
    label: axes ? key : DAY_FULL_LABELS[(dated ? activityWeekday(key) : key) - 1],
    date: dated ? key : null,
    values: values.map(map => map.get(key) ?? null),
  }));
  const maximum = rows.reduce((max, row) => Math.max(max, ...row.values), 1);
  const shared = rows.filter(row => row.values.every(value => value !== null));
  // Scores for different skills do not form an additive quantity.
  const totals = axes ? null : profiles.map((_, index) => shared.length
    ? shared.reduce((sum, row) => sum + row.values[index], 0)
    : null);
  return { rows, maximum, sharedCount: shared.length, totals };
}

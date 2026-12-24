import { axisKey } from "./performanceAdapter.js";
import { activityWeekday, DAY_FULL_LABELS, sortPerformanceCategories } from "./dashboardInsights.js";

function readings(profile, metric, labels) {
  if (metric === "performance") {
    return profile.performance.categories.map(({ labelFr, value }) => {
      const key = axisKey(labelFr);
      if (!labels.has(key)) labels.set(key, labelFr);
      return [key, value];
    });
  }
  if (metric === "calories") {
    return profile.activity.sessions.map(row => [row.day, row.calories]);
  }
  return profile.averageSessions.sessions.map(row => [row.day, row.sessionLength]);
}

// Only compare the two athletes on shared days. Round differences at
// display precision so decimal noise cannot break a tie.
function largestGap(shared) {
  let peak = null;
  for (const row of shared) {
    const gap = Number(Math.abs(row.values[0] - row.values[1]).toFixed(10));
    if (!peak || gap > peak.gap) peak = { gap, first: row, count: 1 };
    else if (gap === peak.gap) peak.count++;
  }
  return peak;
}

// Energy readings are keyed by calendar date, averages by weekday and
// performance by localized axis name, independent of each feed's order.
export function compareProfiles(profiles, metric, requestedMonth) {
  const axes = metric === "performance";
  const dated = metric === "calories";
  const labels = new Map();
  const values = profiles.map(profile => new Map(readings(profile, metric, labels)));
  let keys;
  if (axes) {
    keys = sortPerformanceCategories(Array.from(labels.values(), labelFr => ({ labelFr })))
      .map(axis => axisKey(axis.labelFr));
  } else {
    // Preserve weekday positions for sparse data and CSV labels, but don't
    // manufacture seven empty rows when neither athlete has any readings.
    if (dated) keys = [...new Set(values.flatMap(map => [...map.keys()]))].sort();
    else keys = values.some(map => map.size) ? DAY_FULL_LABELS.map((_, index) => index + 1) : [];
  }
  // Use the union of both calendars. A month with a single athlete still
  // has readings to inspect, even though no shared total can be shown.
  const months = dated ? [...new Set(keys.map(date => date.slice(0, 7)))] : [];
  const month = months.includes(requestedMonth) ? requestedMonth : "";
  if (month) keys = keys.filter(date => date.startsWith(month + "-"));
  const rows = keys.map(key => ({
    label: axes ? labels.get(key) : DAY_FULL_LABELS[(dated ? activityWeekday(key) : key) - 1],
    date: dated ? key : null,
    values: values.map(map => map.get(key) ?? null),
  }));
  const maximum = rows.reduce((max, row) => Math.max(max, ...row.values), 1);
  const shared = rows.filter(row => row.values.every(value => value !== null));
  // Scores for different skills do not form an additive quantity.
  const totals = axes ? null : profiles.map((_, index) => shared.length
    ? shared.reduce((sum, row) => sum + row.values[index], 0)
    : null);
  const peak = !axes && profiles.length === 2 ? largestGap(shared) : null;
  return { rows, maximum, sharedCount: shared.length, totals, months, month, peak };
}

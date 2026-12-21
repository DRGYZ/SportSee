import { activityWeekday, DAY_FULL_LABELS } from "./dashboardInsights.js";

// Session averages have weekday keys. Energy readings describe calendar dates,
// so two Wednesdays a week apart must never be treated as the same observation.
export function compareWeek(profiles, metric) {
  const dated = metric === "calories";
  const values = profiles.map(profile => new Map(dated
    ? profile.activity.sessions.map(row => [row.day, row.calories])
    : profile.averageSessions.sessions.map(row => [row.day, row.sessionLength])));
  const dates = new Set(values.flatMap(map => [...map.keys()]));
  const keys = dated ? [...dates].sort() : DAY_FULL_LABELS.map((_, index) => index + 1);
  const days = keys.map(key => ({
    label: DAY_FULL_LABELS[(dated ? activityWeekday(key) : key) - 1],
    date: dated ? key : null,
    values: values.map(map => map.get(key) ?? null),
  }));
  const maximum = Math.max(1, ...days.flatMap(day => day.values));
  // Totals use identical coverage. Zero is a measured rest day, not a gap.
  const shared = days.filter(day => day.values.every(value => value !== null));
  const totals = profiles.map((_, index) => shared.length
    ? shared.reduce((sum, day) => sum + day.values[index], 0)
    : null);
  return { days, maximum, sharedCount: shared.length, totals };
}

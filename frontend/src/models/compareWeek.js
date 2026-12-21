import { activityWeekday, DAY_FULL_LABELS } from "./dashboardInsights.js";

// Align dated energy readings with the weekday keys used by average sessions.
export function compareWeek(profiles, metric) {
  const values = profiles.map(profile => {
    const rows = metric === "minutes"
      ? profile.averageSessions.sessions.map(row => [row.day, row.sessionLength])
      : profile.activity.sessions.map(row => [activityWeekday(row.day), row.calories]);
    return new Map(rows);
  });
  const days = DAY_FULL_LABELS.map((label, index) => ({
    label,
    values: values.map(map => map.get(index + 1) ?? null),
  }));
  const maximum = Math.max(1, ...days.flatMap(day => day.values));
  return { days, maximum };
}

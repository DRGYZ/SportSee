import { matchWeekdays } from "./dashboardInsights.js";

// Only normalized dates and measurements are included. A missing weekday
// average stays empty so it remains distinguishable from a rest day.
export function activityCsv(activity, averages) {
  const { sessionForActivity } = matchWeekdays(activity, averages);
  const number = value => String(value).replace(".", ",");
  const rows = activity.map(({ day, kilogram, calories }, i) => {
    const average = averages[sessionForActivity[i]];
    return [day, number(kilogram), number(calories), average ? number(average.sessionLength) : ""].join(";");
  });
  return "\uFEFF" + [
    "Date;Poids (kg);Calories brûlées (kcal);Durée moyenne pour ce jour de semaine (min)",
    ...rows,
  ].join("\r\n") + "\r\n";
}

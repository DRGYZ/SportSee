import { matchWeekdays, WEEKDAYS } from "./dashboardInsights.js";

function number(value) {
  return value == null ? "" : String(value).replace(".", ",");
}

function encodeRows(rows) {
  return "\uFEFF" + rows.join("\r\n") + "\r\n";
}

// Only normalized dates and measurements are included. A missing weekday
// average stays empty so it remains distinguishable from a rest day.
export function activityCsv(activity, averages) {
  const { sessionForActivity } = matchWeekdays(activity, averages);
  const rows = activity.map(({ day, kilogram, calories }, i) => {
    const average = averages[sessionForActivity[i]];
    return [day, number(kilogram), number(calories), average ? number(average.sessionLength) : ""].join(";");
  });
  return encodeRows([
    "Date;Poids (kg);Calories brûlées (kcal);Durée moyenne pour ce jour de semaine (min)",
    ...rows,
  ]);
}

// Export the same rows as the table. The final column makes it possible
// to reproduce the shared totals without counting unmatched measurements.
export function comparisonCsv(days, metric, ids) {
  const dated = metric === "calories";
  const unit = dated ? "kcal" : "min";
  return encodeRows([
    [dated ? "Date" : "Jour de semaine", ...ids.map(id => `Profil ${id} (${unit})`), "Jour commun"].join(";"),
    ...days.map(({ date, values }, index) => [
      date ?? WEEKDAYS[index],
      ...values.map(number),
      values.every(value => value != null) ? "Oui" : "Non",
    ].join(";")),
  ]);
}

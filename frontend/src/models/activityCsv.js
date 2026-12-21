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

// Unlike dates and weekdays, custom performance labels originate in the API.
// Keep each label in one text cell even when opened in a spreadsheet.
function axisCell(label) {
  const text = label.replace(/[\r\n]+/g, " ").trim();
  const safe = /^[=+@-]/.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export function comparisonCsv(rows, metric, ids) {
  const dated = metric === "calories";
  const axes = metric === "performance";
  const unit = axes ? "pts" : dated ? "kcal" : "min";
  const key = axes ? "Axe" : dated ? "Date" : "Jour de semaine";
  return encodeRows([
    [key, ...ids.map(id => `Profil ${id} (${unit})`), axes ? "Axe commun" : "Jour commun"].join(";"),
    ...rows.map(({ date, label, values }, index) => [
      axes ? axisCell(label) : date ?? WEEKDAYS[index],
      ...values.map(number),
      values.every(value => value != null) ? "Oui" : "Non",
    ].join(";")),
  ]);
}

import { activityWeekday } from "../models/dashboardInsights.js";
import { adaptUserMainData } from "../models/userAdapter.js";
import { adaptUserActivity } from "../models/activityAdapter.js";
import { adaptUserAverageSessions } from "../models/averageSessionsAdapter.js";
import { adaptUserPerformance, axisKey } from "../models/performanceAdapter.js";

export function profileId(value) {
  if (typeof value === "string" && /^[1-9]\d*$/.test(value)) value = Number(value);
  return Number.isSafeInteger(value) && value > 0 ? value : null;
}

// Validate the whole response before exposing any of the four independent requests.
export function assembleDashboard(userId, user, activity, averages, performance) {
  const expected = profileId(userId);
  const ids = [user?.id, activity?.userId, averages?.userId, performance?.userId];
  if (!expected || ids.some(id => profileId(id) !== expected)) {
    throw new Error("Les données ne correspondent pas au profil demandé.");
  }

  // Number() alone accepts hexadecimal and binary strings. Measurements
  // are decimal, whether the API sends a JSON number or decimal text.
  const validNumber = value =>
    (typeof value === "number" || (typeof value === "string" && /^\d+(?:\.\d+)?$/.test(value.trim()))) &&
    Number.isFinite(Number(value)) && Number(value) >= 0;
  const validRows = (rows, keys) => Array.isArray(rows) &&
    rows.every(row => keys.every(key => validNumber(row?.[key])));

  // Check visible content without stripping joiners from the displayed name.
  const readable = value => typeof value === "string" &&
    /[\p{L}\p{N}\p{P}\p{S}]/u.test(value.replace(/[\p{Default_Ignorable_Code_Point}\u2800]/gu, ""));
  const score = user.todayScore ?? user.score;
  if (!readable(user.userInfos?.firstName) ||
      !validNumber(score) || Number(score) > 1 ||
      !validRows([user.keyData], ["calorieCount", "proteinCount", "carbohydrateCount", "lipidCount"]) ||
      !validRows(activity.sessions, ["kilogram", "calories"]) ||
      activity.sessions.some(row => typeof row.day !== "string") ||
      !validRows(averages.sessions, ["day", "sessionLength"]) ||
      !validRows(performance.data, ["value", "kind"])) {
    throw new Error("Les mesures du profil sont incomplètes ou invalides.");
  }

  // Radar axes and the readings table share labels. Ambiguous axes make
  // both the visual comparison and the per-profile deltas misleading.
  const radar = adaptUserPerformance(performance);
  const labels = radar.categories.map(row => axisKey(row.labelFr));
  if ((radar.data.length && typeof performance.kind !== "object") ||
      radar.data.some(({ kind }) => !Number.isSafeInteger(kind) || kind < 1 ||
      typeof performance.kind?.[kind] !== "string") ||
      !labels.every(readable) || new Set(labels).size !== labels.length) {
    throw new Error("Les axes de performance sont invalides ou dupliqués.");
  }

  // Sort newly adapted rows, leaving the shared fixtures and API payload untouched.
  const dated = adaptUserActivity(activity);
  const weekly = adaptUserAverageSessions(averages);
  const dates = dated.sessions.map(row => row.day);
  const days = weekly.sessions.map(row => row.day);
  if (dates.some(date => activityWeekday(date) === null) ||
      days.some(day => !Number.isInteger(day) || day < 1 || day > 7) ||
      new Set(dates).size !== dates.length || new Set(days).size !== days.length) {
    throw new Error("Les dates ou jours de suivi sont invalides ou dupliqués.");
  }
  dated.sessions.sort((a, b) => a.day.localeCompare(b.day));
  weekly.sessions.sort((a, b) => a.day - b.day);

  return {
    user: adaptUserMainData(user),
    activity: dated,
    averageSessions: weekly,
    performance: radar,
  };
}

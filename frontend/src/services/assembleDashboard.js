import { adaptUserMainData } from "../models/userAdapter.js";
import { adaptUserActivity } from "../models/activityAdapter.js";
import { adaptUserAverageSessions } from "../models/averageSessionsAdapter.js";
import { adaptUserPerformance } from "../models/performanceAdapter.js";

// Validate the whole response before exposing any of the four independent requests.
export function assembleDashboard(userId, user, activity, averages, performance) {
  const expected = Number(userId);
  const ids = [user?.id, activity?.userId, averages?.userId, performance?.userId];
  if (!Number.isSafeInteger(expected) || expected < 1 ||
      ids.some(id => Number(id) !== expected)) {
    throw new Error("Les données ne correspondent pas au profil demandé.");
  }

  const validNumber = value =>
    (typeof value === "number" || (typeof value === "string" && value.trim() !== "")) &&
    Number.isFinite(Number(value)) && Number(value) >= 0;
  const validRows = (rows, keys) => Array.isArray(rows) &&
    rows.every(row => keys.every(key => validNumber(row?.[key])));

  if (!user.userInfos?.firstName || !validNumber(user.todayScore ?? user.score) ||
      !validRows([user.keyData], ["calorieCount", "proteinCount", "carbohydrateCount", "lipidCount"]) ||
      !validRows(activity.sessions, ["kilogram", "calories"]) ||
      !validRows(averages.sessions, ["day", "sessionLength"]) ||
      !validRows(performance.data, ["value", "kind"])) {
    throw new Error("Les mesures du profil sont incomplètes ou invalides.");
  }

  return {
    user: adaptUserMainData(user),
    activity: adaptUserActivity(activity),
    averageSessions: adaptUserAverageSessions(averages),
    performance: adaptUserPerformance(performance),
  };
}

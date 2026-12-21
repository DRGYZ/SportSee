import * as apiService from "./api/sportseeApi.js";
import { mockService } from "./mock/mockService.js";
import { assembleDashboard, profileId } from "./assembleDashboard.js";

export const DATA_SOURCE_MODE = import.meta.env.VITE_DATA_SOURCE === "api" ? "api" : "demo";

const source = DATA_SOURCE_MODE === "api" ? apiService : mockService;

export async function loadDashboard(userId, signal) {
  if (!profileId(userId)) {
    const error = new Error("Profil introuvable.");
    error.status = 404;
    throw error;
  }
  const [user, activity, averageSessions, performance] = await Promise.all([
    source.getUserMainData(userId, signal),
    source.getUserActivity(userId, signal),
    source.getUserAverageSessions(userId, signal),
    source.getUserPerformance(userId, signal),
  ]);

  return assembleDashboard(userId, user.data, activity.data, averageSessions.data, performance.data);
}

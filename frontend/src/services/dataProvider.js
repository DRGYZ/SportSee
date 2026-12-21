import * as apiService from "./api/sportseeApi.js";
import { mockService } from "./mock/mockService.js";
import { requestDashboard } from "./requestDashboard.js";

export const DATA_SOURCE_MODE = import.meta.env.VITE_DATA_SOURCE === "api" ? "api" : "demo";

const source = DATA_SOURCE_MODE === "api" ? apiService : mockService;

export function loadDashboard(userId, signal) {
  return requestDashboard(source, userId, signal);
}

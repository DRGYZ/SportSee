import assert from "node:assert/strict";
import { test } from "node:test";
import fixtures from "./mock/demoData.json" with { type: "json" };
import { assembleDashboard } from "./assembleDashboard.js";

function profile(index = 0) {
  return structuredClone([fixtures.users[index], fixtures.activity[index],
    fixtures.averageSessions[index], fixtures.performance[index]]);
}

test("assembles both demo profiles without treating zero as missing", () => {
  for (const index of [0, 1]) {
    const data = profile(index);
    data[0].todayScore = 0;
    data[1].sessions[0].calories = "0";
    const dashboard = assembleDashboard(String(data[0].id), ...data);
    assert.equal(dashboard.user.score, 0);
    assert.equal(dashboard.activity.sessions[0].calories, 0);
  }
});

test("rejects a mismatched athlete in any of the four responses", () => {
  for (let index = 0; index < 4; index++) {
    const data = profile();
    data[index] = profile(1)[index];
    assert.throws(() => assembleDashboard(12, ...data), /profil demandé/);
  }
});

test("rejects invalid measurements before adapters can turn them into zero or NaN", () => {
  for (const invalid of ["", null, undefined, "oops", -1, Infinity, false]) {
    const data = profile();
    data[2].sessions[0].sessionLength = invalid;
    assert.throws(() => assembleDashboard(12, ...data), /invalides/);
  }
});

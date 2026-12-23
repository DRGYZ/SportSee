import assert from "node:assert/strict";
import { test } from "node:test";
import fixtures from "./mock/demoData.json" with { type: "json" };
import { sortPerformanceCategories } from "../models/dashboardInsights.js";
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

test("keeps optional age separate from required profile measurements", () => {
  const data = profile();
  const info = data[0].userInfos;
  info.firstName = "  Karl  ";
  for (const age of [undefined, -7, "0x12", "Infinity", 0.4, true, [20]]) {
    info.age = age;
    assert.equal(assembleDashboard(12, ...data).user.age, 0);
  }
  info.age = " 31 ";
  const { user } = assembleDashboard(12, ...data);
  assert.equal(user.age, 31);
  assert.equal(user.firstName, "Karl");
});

test("rejects coercible non-decimal readings, wrapped dates and text as an axis map", () => {
  const data = profile();
  const row = data[1].sessions[0];
  for (const invalid of ["0x40", "0b100", "0o20"]) {
    row.kilogram = invalid;
    assert.throws(() => assembleDashboard(12, ...data), /invalides/);
  }
  row.kilogram = " 80.25 ";
  assert.equal(assembleDashboard(12, ...data).activity.sessions[0].kilogram, 80.25);
  row.day = [row.day];
  assert.throws(() => assembleDashboard(12, ...data), /invalides/);
  row.day = row.day[0];
  data[3].kind = "abcdefgh";
  assert.throws(() => assembleDashboard(12, ...data), /axes/);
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

test("orders sparse responses by date and weekday without rewriting source rows", () => {
  const data = profile();
  for (const series of data.slice(1, 3)) {
    series.sessions.splice(2, 1);
    series.sessions.reverse();
  }
  const original = structuredClone(data);
  const { activity, averageSessions } = assembleDashboard(12, ...data);
  assert.deepEqual(averageSessions.sessions.map(row => row.day), [1, 2, 4, 5, 6, 7]);
  assert.equal(activity.sessions[0].day, "2020-07-01");
  assert.equal(activity.sessions.at(-1).day, "2020-07-07");
  assert.deepEqual(data, original);
});

test("rejects impossible dates, duplicate observations and out-of-range scores", () => {
  for (const [series, value] of [[1, "2020-02-30"], [1, "2020-07-02"], [1, null],
    [2, 0], [2, 1.5], [2, "2"], [2, 8]]) {
    const data = profile();
    data[series].sessions[0].day = value;
    assert.throws(() => assembleDashboard(12, ...data), /invalides/);
  }
  const data = profile();
  data[0].todayScore = 12;
  assert.throws(() => assembleDashboard(12, ...data), /invalides/);
});

test("profile identifiers cannot be arrays or non-decimal expressions", () => {
  for (const id of [[12], "0xc", "1.2e1", "12.0", "012"]) {
    const data = profile();
    data[2].userId = id;
    assert.throws(() => assembleDashboard(12, ...data), /profil demandé/);
    assert.throws(() => assembleDashboard(id, ...profile()), /profil demandé/);
  }
});

test("rejects unlabeled or ambiguous radar axes and keeps new named categories", () => {
  const data = profile();
  const radar = data[3];
  radar.data = [{ kind: 1, value: 10 }, { kind: 2, value: 20 }];
  for (const label of [undefined, " ", 7, "Cardio", " cardio ", "\u200b", "Car\u200bdio", "\u0301"]) {
    radar.kind = { 1: "cardio", 2: label };
    assert.throws(() => assembleDashboard(12, ...data), /axes/);
  }
  radar.kind = { 1: "constructor", 2: " Équilibre " };
  assert.deepEqual(assembleDashboard(12, ...data).performance.categories.map(c => c.labelFr),
    ["constructor", "Équilibre"]);
  radar.kind[2] = "cardio";
  const categories = assembleDashboard(12, ...data).performance.categories;
  assert.equal(sortPerformanceCategories(categories)[0].labelFr, "Cardio");
  radar.data = [];
  assert.deepEqual(assembleDashboard(12, ...data).performance.categories, []);
});

test("translate mixed-case API keys and reject visually duplicate axes", () => {
  const data = profile();
  const radar = data[3];
  radar.data = [{ kind: 1, value: 10 }, { kind: 2, value: 20 }];
  radar.kind = { 1: "ENERGY", 2: " Équilibre " };
  assert.equal(assembleDashboard(12, ...data).performance.categories[0].labelFr, "Énergie");
  radar.kind[2] = "E\u0301NERGIE";
  assert.throws(() => assembleDashboard(12, ...data), /axes/);
});

test("a profile needs a visible name but retains meaningful joiners and accents", () => {
  const data = profile();
  for (const blank of ["\u200B", "\u3164", "\u2800", "\u0301"]) {
    data[0].userInfos.firstName = blank;
    assert.throws(() => assembleDashboard(12, ...data), /invalides/);
  }
  const name = "Zoë 👩‍🎨";
  data[0].userInfos.firstName = name;
  assert.equal(assembleDashboard(12, ...data).user.firstName, name);
});

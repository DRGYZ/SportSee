import { test } from "node:test";
import assert from "node:assert/strict";
import { adjacentPeriods, activityMonths, activitySummary, recentWeekStart } from "./dashboardInsights.js";
import { activityCsv, comparisonCsv } from "./activityCsv.js";

test("French CSV aligns weekday averages with dates, preserving rest and unknown values", () => {
  const csv = activityCsv([
    { day: "2020-07-01", kilogram: 70.5, calories: 120 },
    { day: "2020-07-02", kilogram: 71, calories: 0 },
    { day: "2020-07-03", kilogram: 71, calories: 240 },
  ], [{ day: 5, sessionLength: 30 }, { day: 3, sessionLength: 0 }]);
  assert.ok(csv.startsWith("\uFEFFDate;"));
  assert.deepEqual(csv.split("\r\n").slice(1), [
    "2020-07-01;70,5;120;0", "2020-07-02;71;0;", "2020-07-03;71;240;30", "",
  ]);
});

test("comparison export keeps dates, decimal commas, real zeroes and common coverage", () => {
  const csv = comparisonCsv([
    { date: "2020-07-01", values: [0, 120.5] },
    { date: "2020-07-08", values: [null, 200] },
  ], "calories", [12, 18]);
  assert.deepEqual(csv.trim().split("\r\n"), [
    "Date;Profil 12 (kcal);Profil 18 (kcal);Jour commun",
    "2020-07-01;0;120,5;Oui", "2020-07-08;;200;Non",
  ]);
  assert.match(comparisonCsv([{ values: [null, null] }], "minutes", [12, 18]), /Lundi;;;Non/);
});

test("custom axis labels remain single text fields in the score export", () => {
  const csv = comparisonCsv([
    { label: ' =1;"test"\naxe', values: [0, null] },
  ], "performance", [12, 18]);
  assert.deepEqual(csv.trim().split("\r\n"), [
    "Axe;Profil 12 (pts);Profil 18 (pts);Axe commun",
    `"'=1;""test"" axe";0;;Non`,
  ]);
});

test("activity exports distinguish calendar coverage, measured zeros and fractional changes", () => {
  const first = { day: "2024-02-28", kilogram: 70.5, calories: 0 };
  const last = { day: "2024-03-01", kilogram: 70.7, calories: 150.25 };
  assert.equal(activitySummary([]), "");
  assert.equal(activitySummary([first]), "1 relevé · 0 kcal");
  assert.equal(activitySummary([first, last]), "2 relevés sur 3 jours · 150,25 kcal au total · Écart de poids +0,2 kg");
});

test("the recent report covers seven calendar days through the newest measurement", () => {
  const start = (...dates) => recentWeekStart(dates.map(day => ({ day })));
  assert.equal(start(), 0);
  assert.equal(start("2024-02-23", "2024-02-24", "2024-02-29", "2024-03-01"), 1);
  assert.equal(start("2023-12-30", "2024-01-21"), 1);
  assert.equal(start("2023-12-29", "2024-01-04"), 0);
});

test("month shortcuts use recorded bounds and distinguish years", () => {
  const dates = ["2020-02-29", "2020-12-27", "2020-12-31", "2021-02-03"];
  assert.deepEqual(activityMonths([]), []);
  assert.deepEqual(activityMonths(dates.map(day => ({ day }))), [
    { month: "2020-02", start: 0, end: 0 },
    { month: "2020-12", start: 1, end: 2 },
    { month: "2021-02", start: 3, end: 3 },
  ]);
});

test("equal report periods compare totals and closing weights through leap day", () => {
  const rows = ["2024-02-28", "2024-02-29", "2024-03-01", "2024-03-02"].map((day, i) => ({
    day, kilogram: [79, 80.4, 78, 80.2][i], calories: [0, 100.5, 120, 45.25][i],
  }));
  const change = adjacentPeriods(rows, 2, 3);
  assert.equal(change.previous.energy, 100.5);
  assert.equal(change.current.energy, 165.25);
  assert.equal(change.energyChange, "+64,75 kcal");
  assert.equal(change.weightChange, "-0,2 kg");
  assert.equal(adjacentPeriods(rows, 1, 1).previous.energy, 0);
});

test("incomplete or non-adjacent windows never include older substitute readings", () => {
  const rows = ["2023-12-29", "2023-12-30", "2024-01-01", "2024-01-02"].map(day => ({
    day, kilogram: 70, calories: 0,
  }));
  assert.equal(adjacentPeriods(rows, 0, 3), null);
  assert.equal(adjacentPeriods(rows, 2, 3), null);
  assert.equal(adjacentPeriods(rows, 2, 2), null);
  assert.equal(adjacentPeriods(rows, 3, 3).energyChange, "0 kcal");
});

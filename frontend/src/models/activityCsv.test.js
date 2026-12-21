import { test } from "node:test";
import assert from "node:assert/strict";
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

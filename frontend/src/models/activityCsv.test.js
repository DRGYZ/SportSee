import { test } from "node:test";
import assert from "node:assert/strict";
import { activityCsv } from "./activityCsv.js";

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

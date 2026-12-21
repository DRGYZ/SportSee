import assert from "node:assert/strict";
import { test } from "node:test";
import { compareWeek } from "./compareWeek.js";

const profiles = [0, 1].map(index => ({
  activity: { sessions: [{ day: "2020-07-01", calories: 300 * index }] },
  averageSessions: { sessions: [{ day: 1, sessionLength: 25 * index }] },
}));

test("both athletes use one scale and show Wednesday on its actual date", () => {
  const { days, maximum } = compareWeek(profiles, "calories");
  assert.equal(maximum, 300);
  assert.deepEqual(days, [{ label: "Mer.", date: "2020-07-01", values: [0, 300] }]);
});

test("rest and missing averages are distinct", () => {
  const { days, maximum } = compareWeek(profiles, "minutes");
  assert.equal(maximum, 25);
  assert.deepEqual(days[0].values, [0, 25]);
  assert.deepEqual(days[1].values, [null, null]);
  assert.equal(compareWeek([profiles[0]], "minutes").maximum, 1);
});

test("different weeks retain every date and leave missing readings blank", () => {
  const later = { activity: { sessions: [
    { day: "2020-07-15", calories: 0 },
    { day: "2020-07-08", calories: 50 },
  ] } };
  const { days, maximum } = compareWeek([profiles[1], later], "calories");
  assert.deepEqual(days.map(day => day.values), [[300, null], [null, 50], [null, 0]]);
  assert.equal(maximum, 300);
  assert.deepEqual(compareWeek([{ activity: { sessions: [] } }], "calories").days, []);
});

test("totals include only shared dates and count a recorded zero", () => {
  const other = { activity: { sessions: [
    { day: "2020-07-01", calories: 120 },
    { day: "2020-07-08", calories: 300 },
  ] } };
  const shared = compareWeek([profiles[0], other], "calories");
  assert.equal(shared.sharedCount, 1);
  assert.deepEqual(shared.totals, [0, 120]);
  const missing = compareWeek([profiles[1], { activity: { sessions: [] } }], "calories");
  assert.equal(missing.sharedCount, 0);
  assert.deepEqual(missing.totals, [null, null]);
  const averages = compareWeek(profiles, "minutes");
  assert.deepEqual(averages.totals, [0, 25]);
  assert.equal(averages.sharedCount, 1);
});

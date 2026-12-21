import assert from "node:assert/strict";
import { test } from "node:test";
import { compareWeek } from "./compareWeek.js";

const profiles = [0, 1].map(index => ({
  activity: { sessions: [{ day: "2020-07-01", calories: 300 * index }] },
  averageSessions: { sessions: [{ day: 1, sessionLength: 25 * index }] },
}));

test("both athletes use one scale and Wednesday is the third row", () => {
  const { days, maximum } = compareWeek(profiles, "calories");
  assert.equal(maximum, 300);
  assert.deepEqual(days[2].values, [0, 300]);
  assert.deepEqual(days[0].values, [null, null]);
});

test("rest and missing averages are distinct", () => {
  const { days, maximum } = compareWeek(profiles, "minutes");
  assert.equal(maximum, 25);
  assert.deepEqual(days[0].values, [0, 25]);
  assert.deepEqual(days[1].values, [null, null]);
  assert.equal(compareWeek([profiles[0]], "minutes").maximum, 1);
});

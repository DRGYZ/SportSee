import assert from "node:assert/strict";
import { test } from "node:test";
import { computeProfileDelta, performanceScale } from "./dashboardInsights.js";
import { compareProfiles, comparisonForQuery } from "./compareProfiles.js";

const profiles = [0, 1].map(index => ({
  activity: { sessions: [{ day: "2020-07-01", calories: 300 * index }] },
  averageSessions: { sessions: [{ day: 1, sessionLength: 25 * index }] },
}));

test("both athletes use one scale and show Wednesday on its actual date", () => {
  const { rows, maximum } = compareProfiles(profiles, "calories");
  assert.equal(maximum, 300);
  assert.deepEqual(rows, [{ label: "Mer.", date: "2020-07-01", values: [0, 300] }]);
});

test("rest and missing averages are distinct", () => {
  const { rows, maximum } = compareProfiles(profiles, "minutes");
  assert.equal(maximum, 25);
  assert.deepEqual(rows[0].values, [0, 25]);
  assert.deepEqual(rows[1].values, [null, null]);
  assert.equal(compareProfiles([profiles[0]], "minutes").maximum, 1);
});

test("different weeks retain every date and leave missing readings blank", () => {
  const later = { activity: { sessions: [
    { day: "2020-07-15", calories: 0 },
    { day: "2020-07-08", calories: 50 },
  ] } };
  const { rows, maximum } = compareProfiles([profiles[1], later], "calories");
  assert.deepEqual(rows.map(day => day.values), [[300, null], [null, 50], [null, 0]]);
  assert.equal(maximum, 300);
  assert.deepEqual(compareProfiles([{ activity: { sessions: [] } }], "calories").rows, []);
});

test("totals include only shared dates and count a recorded zero", () => {
  const other = { activity: { sessions: [
    { day: "2020-07-01", calories: 120 },
    { day: "2020-07-08", calories: 300 },
  ] } };
  const shared = compareProfiles([profiles[0], other], "calories");
  assert.equal(shared.sharedCount, 1);
  assert.deepEqual(shared.totals, [0, 120]);
  const missing = compareProfiles([profiles[1], { activity: { sessions: [] } }], "calories");
  assert.equal(missing.sharedCount, 0);
  assert.deepEqual(missing.totals, [null, null]);
  const averages = compareProfiles(profiles, "minutes");
  assert.deepEqual(averages.totals, [0, 25]);
  assert.equal(averages.sharedCount, 1);
});

test("performance compares named axes across different orders and preserves missing values", () => {
  const profile = (...entries) => ({
    performance: { categories: entries.map(([labelFr, value]) => ({ labelFr, value })) },
  });
  const result = compareProfiles([
    profile(["Cardio", 0], ["Force", 83]),
    profile(["Force", 120], ["Vitesse", 125], ["Cardio", 60]),
  ], "performance");
  assert.deepEqual(result.rows.map(row => [row.label, ...row.values]), [
    ["Vitesse", null, 125], ["Force", 83, 120], ["Cardio", 0, 60],
  ]);
  assert.equal(result.maximum, 125);
  assert.equal(result.sharedCount, 2);
  assert.equal(result.totals, null);
});

test("comparison and deltas share a Unicode-aware axis key while keeping the first spelling", () => {
  const members = ["Équilibre latéral", "E\u0301QUILIBRE  LATÉRAL"].map((labelFr, id) => ({
    user: { id }, performance: { categories: [{ labelFr, value: id }] },
  }));
  const result = compareProfiles(members, "performance");
  assert.equal(result.sharedCount, 1);
  assert.deepEqual(result.rows[0], { label: "Équilibre latéral", date: null, values: [0, 1] });
  assert.match(computeProfileDelta(...members).burnRadarChip, /Radar/);
  members[1].performance.categories[0].labelFr = "Equilibre lateral";
  assert.equal(compareProfiles(members, "performance").sharedCount, 0);
  assert.equal(computeProfileDelta(...members).burnRadarChip, "");
});

test("empty session feeds offer no export while a single measured zero preserves weekdays", () => {
  const absent = { averageSessions: { sessions: [] } };
  assert.deepEqual(compareProfiles([absent, absent], "minutes").rows, []);
  const { rows, sharedCount } = compareProfiles([absent, profiles[0]], "minutes");
  assert.equal(rows.length, 7);
  assert.deepEqual(rows[0].values, [null, 0]);
  assert.equal(sharedCount, 0);
});

test("monthly comparisons align the union of dates before computing shared totals and scale", () => {
  const members = [0, 1].map(i => ({ activity: { sessions: [
    { day: "2020-02-29", calories: 100 * i },
    { day: i ? "2020-03-01" : "2020-01-31", calories: 560 },
  ] } }));
  const feb = compareProfiles(members, "calories", "2020-02");
  assert.deepEqual(feb.months, ["2020-01", "2020-02", "2020-03"]);
  assert.deepEqual(feb.rows.map(row => row.date), ["2020-02-29"]);
  assert.deepEqual(feb.totals, [0, 100]);
  assert.equal(feb.maximum, 100);
  assert.equal(compareProfiles(members, "calories", "2020-01").sharedCount, 0);
  assert.equal(compareProfiles(members, "calories", "2020-04").rows.length, 3);
});

test("largest shared gap stays in the chosen month and reports decimal ties in date order", () => {
  const members = [[0.3, 0.4, 600, 0], [0.2, 0.3, null, 150]].map(values => ({
    activity: { sessions: values.flatMap((calories, i) => calories === null ? [] : [{
      day: ["2020-02-01", "2020-02-02", "2020-02-03", "2020-03-01"][i], calories,
    }]) },
  }));
  const feb = compareProfiles(members, "calories", "2020-02");
  assert.deepEqual(feb.peak, { gap: 0.1, count: 2, first: feb.rows[0] });
  assert.equal(compareProfiles(members, "calories").peak.gap, 150);
  assert.equal(compareProfiles([members[0]], "calories").peak, null);
  assert.equal(compareProfiles([members[0], members[0]], "calories").peak.gap, 0);
});

test("performance charts share a stable demo scale and grow for higher scores", () => {
  for (const maximum of [0, 200, 240, 250]) assert.equal(performanceScale(maximum), 250);
  assert.equal(performanceScale(250.1), 300);
  assert.equal(performanceScale(730), 750);
});

test("individual cards distinguish zero, missing and unpaired energy in the selected month", () => {
  const members = [[["2020-02-28", 200], ["2020-02-29", 130]], [["2020-02-29", 0], ["2020-03-01", 40]]]
    .map(days => ({ activity: { sessions: days.map(([day, calories]) => ({ day, calories })) } }));
  const view = month => comparisonForQuery(members, new URLSearchParams("mesure=calories&mois=" + month));
  const feb = view("2020-02");
  assert.equal(feb.monthLabel, "février 2020");
  assert.deepEqual(feb.totals, [130, 0]);
  assert.deepEqual(feb.individual, [{ days: 2, energy: 330 }, { days: 1, energy: 0 }]);
  assert.deepEqual(view("2020-03").individual, [{ days: 0, energy: null }, { days: 1, energy: 40 }]);
  assert.equal(view("2020-03&mois=2020-02").individual, null);
  assert.equal(view("2020-04").individual, null);
});

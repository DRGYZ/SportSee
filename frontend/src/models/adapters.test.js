import assert from "node:assert/strict";
import { test } from "node:test";
import fixtures from "../services/mock/demoData.json" with { type: "json" };
import { adaptUserMainData } from "./userAdapter.js";
import { adaptUserActivity } from "./activityAdapter.js";
import { adaptUserAverageSessions } from "./averageSessionsAdapter.js";
import { adaptUserPerformance } from "./performanceAdapter.js";
import {
  activityDifference,
  computeDashboardInsights,
  computeMacroShares,
  macroEnergy,
  computeProfileDelta,
  formatMeasure,
  matchWeekdays,
  linkedActivityIndex,
  initialSelection,
  linkedReading,
  activityPeriod,
  activitySpan,
  weightRuns,
} from "./dashboardInsights.js";

test("normalizes both score fields used by the demo profiles", () => {
  const [karl, cecilia] = fixtures.users.map(adaptUserMainData);
  assert.equal(karl.score, 0.12);
  assert.equal(cecilia.score, 0.3);
  assert.equal(cecilia.keyData.calorieCount, 2500);
  assert.equal(adaptUserMainData({ todayScore: 0, score: 0.3 }).score, 0);
  assert.equal(adaptUserMainData({ score: 1.3 }).score, 1);
});

test("activity preserves dates while converting numeric strings", () => {
  assert.deepEqual(adaptUserActivity({
    userId: "12",
    sessions: [{ day: "2020-07-01", kilogram: "80", calories: "240" }],
  }), {
    userId: 12,
    sessions: [{ day: "2020-07-01", kilogram: 80, calories: 240 }],
  });
});

test("average sessions use weekday numbers and preserve zero minutes", () => {
  assert.deepEqual(adaptUserAverageSessions({
    userId: "18",
    sessions: [{ day: "1", sessionLength: "0" }, { day: "2", sessionLength: "35" }],
  }).sessions, [{ day: 1, sessionLength: 0 }, { day: 2, sessionLength: 35 }]);
});

test("performance labels follow the API's category map and are translated", () => {
  assert.deepEqual(adaptUserPerformance({
    userId: 12,
    kind: { 2: "energy", 4: "strength", 8: "balance" },
    data: [{ kind: 4, value: "70" }, { kind: 2, value: 25 }, { kind: 8, value: 42 }],
  }).categories, [
    { labelFr: "Force", value: 70 },
    { labelFr: "Énergie", value: 25 },
    { labelFr: "balance", value: 42 },
  ]);
});

test("computes weekly synthesis insights, macro shares, and profile deltas from demo profiles", () => {
  const buildDashboard = (index) => ({
    user: adaptUserMainData(fixtures.users[index]),
    activity: adaptUserActivity(fixtures.activity[index]),
    averageSessions: adaptUserAverageSessions(fixtures.averageSessions[index]),
    performance: adaptUserPerformance(fixtures.performance[index]),
  });

  const karl = buildDashboard(0);
  const cecilia = buildDashboard(1);

  const karlInsights = computeDashboardInsights(karl);
  assert.equal(karlInsights.weightDeltaFormatted, "-4 kg");
  assert.equal(karlInsights.burnTotal, 1742);
  assert.equal(karlInsights.sessionTotal, 208);
  assert.equal(karlInsights.activeDaysCount, 5);
  assert.equal(karlInsights.sessionMeanLabel, "41,6 min / jour actif");
  assert.equal(karlInsights.peakBurnCalories, 390);
  assert.equal(karl.activity.sessions[karlInsights.peakBurnIndex].day, "2020-07-07");
  assert.equal(karlInsights.peakBurnDayName, "Mar.");
  assert.equal(karlInsights.scorePercent, 12);
  assert.equal(karlInsights.radarTopLabel, "Pic · Vitesse 200");
  assert.deepEqual(computeMacroShares(karl.user.keyData), {
    proteinShare: 28,
    carbShare: 52,
    lipidShare: 20,
  });

  const ceciliaInsights = computeDashboardInsights(cecilia);
  assert.equal(ceciliaInsights.weightDeltaFormatted, "-1 kg");
  assert.equal(ceciliaInsights.burnTotal, 1952);
  assert.equal(ceciliaInsights.sessionTotal, 280);
  assert.equal(ceciliaInsights.activeDaysCount, 7);
  assert.equal(ceciliaInsights.scorePercent, 30);
  assert.equal(ceciliaInsights.peakBurnCalories, 500);
  assert.equal(ceciliaInsights.peakBurnIndex, 3);
  assert.equal(cecilia.activity.sessions[ceciliaInsights.peakBurnIndex].day, "2020-07-04");
  assert.equal(ceciliaInsights.peakBurnDayName, "Sam.");
  assert.equal(ceciliaInsights.radarMean, 155);

  const delta = computeProfileDelta(karl, cecilia);
  assert.equal(delta.fromLabel, "Karl (#12)");
  assert.equal(delta.toLabel, "Cecilia (#18)");
  assert.equal(delta.scoreChip, "Objectif +18 pts (12% → 30%)");
  assert.equal(delta.volumeChip, "Volume +72 min (208 → 280 min)");
  assert.equal(delta.burnRadarChip, "Dépense +210 kcal · Radar +41,7 pts");
  assert.equal(computeProfileDelta(karl, karl), null);

  const reverseDelta = computeProfileDelta(cecilia, karl);
  assert.equal(reverseDelta.scoreChip, "Objectif -18 pts (30% → 12%)");
  assert.equal(reverseDelta.volumeChip, "Volume -72 min (280 → 208 min)");
  assert.equal(reverseDelta.burnRadarChip, "Dépense -210 kcal · Radar -41,7 pts");

  assert.equal(formatMeasure(0), "0");
  assert.equal(formatMeasure(-0), "0");
  assert.equal(formatMeasure(1930), "1\u202F930");
  assert.deepEqual(computeMacroShares({}), {
    proteinShare: 0,
    carbShare: 0,
    lipidShare: 0,
  });

  const emptyInsights = computeDashboardInsights({});
  assert.equal(emptyInsights.burnTotal, 0);
  assert.equal(emptyInsights.sessionTotal, 0);
  assert.equal(emptyInsights.scorePercent, 0);
  assert.equal(emptyInsights.peakBurnDayName, "—");
});

test("uses the peak record's date when activity is unsorted", () => {
  const activity = adaptUserActivity({ sessions: [
    { day: "2020-07-07", calories: 390 },
    { day: "2020-07-04", calories: 240 },
    { day: "2020-07-06", calories: 310 },
  ] });
  const insights = computeDashboardInsights({ activity });

  assert.equal(insights.peakBurnDayName, "Mar.");
  assert.equal(insights.defaultDayIndex, 0);
});

test("uses the recorded weekday when activity starts midweek", () => {
  const activity = adaptUserActivity({ sessions: [
    { day: "2020-07-01", calories: 200 },
    { day: "2020-07-02", calories: 350 },
  ] });
  const insights = computeDashboardInsights({ activity });

  assert.equal(insights.peakBurnDayName, "Jeu.");
  assert.equal(insights.defaultDayIndex, 1);
});

test("keeps the peak value and shows an unknown weekday for missing or invalid dates", () => {
  for (const day of [undefined, "", "not-a-date", "2020-02-30"]) {
    const activity = adaptUserActivity({ sessions: [
      { day: "2020-07-01", calories: 200 },
      { day, calories: 350 },
    ] });
    const insights = computeDashboardInsights({ activity });

    assert.equal(insights.peakBurnDayName, "—", `weekday for ${JSON.stringify(day)}`);
    assert.equal(insights.peakBurnCalories, 350);
    assert.equal(insights.defaultDayIndex, 1);
  }
});

test("links Wednesday through Tuesday measurements to Monday-first averages", () => {
  const activity = fixtures.activity[0].sessions;
  const averages = fixtures.averageSessions[0].sessions;
  const links = matchWeekdays(activity, averages);
  assert.deepEqual(links.sessionForActivity, [2, 3, 4, 5, 6, 0, 1]);
  assert.deepEqual(links.activityForSession, [5, 6, 0, 1, 2, 3, 4]);
  assert.equal(averages[links.sessionForActivity[0]].sessionLength, 45);
});

test("supports incomplete or unordered records without inventing matches", () => {
  const activity = [{ day: "2020-07-01" }, { day: "2020-02-31" }, { day: "2020-07-03" }];
  const averages = [{ day: 7 }, { day: 3 }];
  assert.deepEqual(matchWeekdays(activity, averages), {
    sessionForActivity: [1, -1, -1], activityForSession: [-1, 0],
  });
});

test("derives the displayed period from actual dates, independent of order", () => {
  assert.match(activityPeriod([{ day: "2025-03-01" }, { day: "2024-12-31" }]), /2024.*2025/);
  assert.equal(activityPeriod([{ day: "2026-02-31" }]), "Période inconnue");
});

test("rounded shares never invent a missing macro or exceed 100 percent", () => {
  for (let proteinCount = 0; proteinCount <= 200; proteinCount++) {
    const shares = computeMacroShares({ proteinCount, carbohydrateCount: 200 - proteinCount });
    assert.equal(shares.lipidShare, 0);
    assert.equal(shares.proteinShare + shares.carbShare, 100);
  }
  assert.deepEqual(computeMacroShares({ proteinCount: 9, carbohydrateCount: 9, lipidCount: 4 }),
    { proteinShare: 34, carbShare: 33, lipidShare: 33 });
});

test("missing readings are distinct from a single weigh-in and a measured rest day", () => {
  const absent = computeDashboardInsights({});
  assert.equal(absent.totalDays, 0);
  assert.equal(absent.activeDaysLabel, "—");
  assert.doesNotMatch(absent.heroSubtitle, /kg|min|kcal/);
  const single = computeDashboardInsights({
    activity: { sessions: [{ day: "2020-07-01", kilogram: 70.5, calories: 0 }] },
    averageSessions: { sessions: [{ day: 3, sessionLength: 0 }] },
  });
  assert.equal(single.weightDeltaFormatted, "—");
  assert.match(single.heroSubtitle, /1 jour renseigné · aucune séance/);
  assert.match(single.heroSubtitle, /70,5 kg et 0 kcal/);
  assert.equal(single.activeDaysLabel, "0 / 1 j actifs");
  assert.equal(single.sessionMeanLabel, "");
});

test("the introduction distinguishes a partial sample from a typical week", () => {
  const averageSessions = { sessions: [{ day: 1, sessionLength: 45 }, { day: 2, sessionLength: 0 }] };
  const partial = computeDashboardInsights({ averageSessions });
  assert.equal(partial.heroSubtitle, "2 jours renseignés · 45 min sur 1 jour actif.");
  const week = computeDashboardInsights({ averageSessions: fixtures.averageSessions[0] });
  assert.equal(week.heroSubtitle, "Semaine type · 208 min sur 5 jours actifs.");
});

test("profile changes only compare identical sets of dates, weekdays and axes", () => {
  const a = {
    user: { id: 12, score: 0.1 },
    activity: { sessions: [{ day: "2020-07-01", kilogram: 80, calories: 200 }] },
    averageSessions: { sessions: [{ day: 3, sessionLength: 15 }] },
    performance: { categories: [{ labelFr: "Force", value: 100 }] },
  };
  const b = structuredClone(a);
  b.user.id = 18;
  b.activity.sessions[0].day = "2020-07-08";
  b.averageSessions.sessions[0].day = 1;
  const delta = computeProfileDelta(a, b);
  assert.equal(delta.volumeChip, "");
  assert.equal(delta.burnRadarChip, "Radar 0 pts");
  b.performance.categories = [];
  assert.equal(computeProfileDelta(a, b).burnRadarChip, "");
});

test("community links target a specific reading even across repeated days or incomplete profiles", () => {
  const activity = [{ day: "2020-07-01" }, { day: "2020-07-08" }];
  const averages = [{ day: 1 }, { day: 3 }];
  const select = inspection => initialSelection(activity, averages, matchWeekdays(activity, averages), 0, inspection);
  assert.deepEqual(select({ activityDate: "2020-07-08" }), { activeDayIndex: 1, sessionIndex: 1 });
  assert.deepEqual(select({ sessionDay: 1 }), { activeDayIndex: -1, sessionIndex: 0 });
  assert.deepEqual(select({ activityDate: "2020-07-03" }), { activeDayIndex: -1, sessionIndex: -1 });
  assert.deepEqual(select(null), { activeDayIndex: 0, sessionIndex: 1 });
});

test("a rounded display cannot turn a partial goal into a completed one", () => {
  const progress = score => computeDashboardInsights({ user: { score } });
  assert.equal(progress(0).scoreLabel, "0");
  assert.equal(progress(0.0001).scoreLabel, "< 0,1");
  assert.equal(progress(0.125).scoreLabel, "12,5");
  assert.equal(progress(0.999).remainingLabel, "0,1");
  assert.equal(progress(0.9999).scoreLabel, "> 99,9");
  assert.equal(progress(0.9999).remainingLabel, "< 0,1");
  assert.equal(progress(0.9999).goalStage, "Objectif proche");
  assert.equal(progress(1).goalStage, "Objectif atteint");
  assert.equal(progress(1).remainingLabel, "0");
});

test("averages use unrounded totals and equal scores do not name a weakest axis", () => {
  const stats = computeDashboardInsights({
    activity: { sessions: [{ calories: 1.4 }, { calories: 1.4 }] },
    averageSessions: { sessions: [{ day: 1, sessionLength: 3.2 }, { day: 2, sessionLength: 3.2 }] },
    performance: { categories: ["Cardio", "Vitesse", "Force"].map(labelFr => ({ labelFr, value: 80 })) },
  });
  assert.equal(stats.burnAverage, 1.4);
  assert.equal(stats.sessionMeanLabel, "3,2 min / jour actif");
  assert.equal(stats.radarTopLabel, "Score commun · 80");
  assert.equal(stats.radarLowLabel, "");
});

test("activity and average session highlights describe ties without inventing a unique peak", () => {
  const activity = { sessions: [
    { day: "2020-07-01", calories: 0 },
    { day: "2020-07-08", calories: 0 },
  ] };
  const averageSessions = { sessions: fixtures.averageSessions[1].sessions };
  const flat = computeDashboardInsights({ activity, averageSessions });
  assert.match(flat.heroSubtitle, /0 kcal à chaque relevé/);
  assert.match(flat.sessionExplain, /Mer\., Sam\., Dim\./);
  activity.sessions[1].calories = 180;
  assert.match(computeDashboardInsights({ activity }).weightExplain, /8 juil.*2020/);
  activity.sessions.push({ day: "2020-07-09", calories: 180 });
  assert.match(computeDashboardInsights({ activity }).heroSubtitle, /180 kcal .2 jours/);
});

test("fractional measurements agree across chart summaries and readings", () => {
  const stats = computeDashboardInsights({
    activity: { sessions: [
      { day: "2020-07-01", kilogram: 70.24, calories: 100.1 },
      { day: "2020-07-02", kilogram: 70.26, calories: 210.2 },
    ] },
    averageSessions: { sessions: [{ day: 1, sessionLength: 0.3 }] },
  });
  assert.equal(stats.weightDeltaFormatted, "+0,02 kg");
  assert.equal(formatMeasure(stats.burnTotal), "310,3");
  assert.match(stats.weightExplain, /210,2 kcal/);
  assert.match(stats.sessionExplain, /0,3 min/);
  assert.match(stats.heroSubtitle, /0,3 min/);
  assert.equal(formatMeasure(0.1 + 0.2), "0,3");
});

test("report tied radar extremes and round only after comparing the means", () => {
  const dashboard = (id, values) => ({
    user: { id },
    performance: { categories: values.map((value, i) => ({ labelFr: "A" + i, value })) },
  });
  const a = dashboard(1, [1.49, 1.49, 3.49, 3.49]);
  const b = dashboard(2, [1.51, 1.51, 3.51, 3.51]);
  const stats = computeDashboardInsights(a);
  assert.equal(stats.radarTopLabel, "Pic · A2, A3 3,49");
  assert.equal(stats.radarLowLabel, "Creux · A0, A1 1,49");
  assert.equal(computeProfileDelta(a, b).burnRadarChip, "Radar hausse < 0,1 pt");
  assert.equal(computeProfileDelta(b, a).burnRadarChip, "Radar baisse < 0,1 pt");
});

test("small positive means remain distinct from rest", () => {
  const stats = computeDashboardInsights({
    activity: { sessions: [{ calories: 0 }, { calories: 0.01 }] },
    averageSessions: { sessions: [{ day: 1, sessionLength: 0.01 }] },
  });
  assert.match(stats.weightExplain, /< 0,1 kcal/);
  assert.match(stats.sessionMeanLabel, /< 0,1 min/);
});

test("displayed goal shares remain complementary at every half-tenth boundary", () => {
  for (let i = 0; i < 1000; i++) {
    const score = (i + 0.5) / 1000;
    const { scoreLabel, remainingLabel } = computeDashboardInsights({ user: { score } });
    if (scoreLabel === "> 99,9") {
      assert.equal(remainingLabel, "< 0,1");
      continue;
    }
    const value = label => Number(label.replace(",", "."));
    assert.equal(value(scoreLabel), (i + 1) / 10, String(score));
    assert.equal(value(scoreLabel) + value(remainingLabel), 100, String(score));
  }
});

test("weight runs use calendar offsets, break at gaps and keep isolated readings", () => {
  const rows = ["2020-02-28", "2020-02-29", "2020-03-02", "2020-03-08", "2020-03-09"]
    .map((day, i) => ({ day, kilogram: 70 + i / 2 }));
  assert.equal(activitySpan(rows), 11);
  assert.deepEqual(weightRuns(rows).map(run => run.map(point => point.offset)), [[0, 1], [3], [9, 10]]);
  assert.equal(weightRuns(rows)[1][0].kilogram, 71);
  assert.deepEqual(weightRuns([]), []);
  assert.equal(activitySpan([]), 0);
  assert.equal(activitySpan(rows.slice(0, 1)), 1);
});

test("activity differences use the pinned day as the baseline in either direction", () => {
  const first = { kilogram: 80.25, calories: 240.2 };
  const last = { kilogram: 76, calories: 390.3 };
  assert.equal(activityDifference(first, last), "-4,25 kg · +150,1 kcal");
  assert.equal(activityDifference(last, first), "+4,25 kg · -150,1 kcal");
  assert.equal(activityDifference(first, first), "0 kg · 0 kcal");
});

test("nutrition uses the same energy amounts in the breakdown and rounded shares", () => {
  const data = { proteinCount: 155, carbohydrateCount: 290, lipidCount: 50, calorieCount: 1930 };
  const { parts, total } = macroEnergy(data);
  assert.deepEqual(parts.map(item => item.energy), [620, 1160, 450]);
  assert.equal(total, 2230);
  assert.equal(macroEnergy({ calorieCount: 1930 }).total, 0);
  assert.equal(macroEnergy({ proteinCount: 0.25, lipidCount: 0.5 }).total, 5.5);
});

test("linked readings preserve zeroes, accents and missing days without charts", () => {
  const data = {
    activity: { sessions: [{ day: "2020-07-01", kilogram: 70.5, calories: 0 }] },
    averageSessions: { sessions: [{ day: 3, sessionLength: 0 }] },
    performance: { categories: [{ labelFr: "Énergie", value: 0 }] },
  };
  assert.equal(linkedReading(data, null), "");
  assert.equal(linkedReading(data, { activityDate: "2020-07-01" }), "01/07/2020 · 70,5 kg · 0 kcal");
  assert.match(linkedReading(data, { activityDate: "2020-07-02" }), /Aucun relevé/);
  assert.equal(linkedReading(data, { sessionDay: 3 }), "Mercredi · 0 min en moyenne");
  assert.match(linkedReading(data, { sessionDay: 0 }), /Aucune moyenne/);
  assert.equal(linkedReading(data, { axis: "éNERGIE" }), "Énergie · 0 pts");
  assert.match(linkedReading(data, { axis: "energie" }), /pas disponible/);
});

test("weekday navigation prefers the displayed readings and handles calendar gaps", () => {
  const rows = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].map(day =>
    ({ day: "2020-07-" + String(day).padStart(2, "0") }));
  const averages = [{ day: 3 }, { day: 4 }];
  const { sessionForActivity } = matchWeekdays(rows, averages);
  assert.equal(linkedActivityIndex(rows, sessionForActivity, 13, 0), 7);
  assert.equal(linkedActivityIndex(rows, sessionForActivity, 7, 1), 8);
  assert.equal(linkedActivityIndex(rows, sessionForActivity, 14, 1), 8);
  assert.equal(linkedActivityIndex(rows, sessionForActivity, 14, 2), -1);
  const sparse = [rows[0], rows[7], { day: "2020-09-10" }];
  assert.equal(linkedActivityIndex(sparse, [0, 0, 1], 2, 0), 1);
  assert.equal(linkedActivityIndex([], [], -1, 0), -1);
});

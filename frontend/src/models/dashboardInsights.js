import { axisKey } from "./performanceAdapter.js";

export const WEEKDAYS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];
export const DAY_FULL_LABELS = ["Lun.", "Mar.", "Mer.", "Jeu.", "Ven.", "Sam.", "Dim."];
export const PERFORMANCE_DISPLAY_ORDER = [
  "Intensité",
  "Vitesse",
  "Force",
  "Endurance",
  "Énergie",
  "Cardio",
];

// The two demo profiles should be comparable without fetching the other
// athlete. Leave room for their scores and expand for higher API readings.
// This is a display scale, never a target or a limit on incoming values.
export function performanceScale(highest) {
  return Math.max(250, Math.ceil(highest / 50) * 50);
}

function normalizeOrderKey(label) {
  return String(label ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

const ORDER_MAP = new Map(
  PERFORMANCE_DISPLAY_ORDER.map((label, index) => [normalizeOrderKey(label), index]),
);

/**
 * Sort performance categories using SportSee's canonical 6-axis order.
 * @param {Array<{ labelFr?: string, value?: number }>} categories
 * @returns {Array<{ labelFr: string, value: number }>}
 */
export function sortPerformanceCategories(categories) {
  const safeCategories = Array.isArray(categories) ? categories : [];
  return safeCategories
    .map((item) => ({
      labelFr: String(item?.labelFr ?? ""),
      value: Number(item?.value ?? 0),
    }))
    .sort((leftItem, rightItem) => {
      const leftOrder = ORDER_MAP.get(normalizeOrderKey(leftItem.labelFr)) ?? Number.MAX_SAFE_INTEGER;
      const rightOrder = ORDER_MAP.get(normalizeOrderKey(rightItem.labelFr)) ?? Number.MAX_SAFE_INTEGER;
      return leftOrder - rightOrder;
    });
}

// Keep the same precision in charts, reports and accessible labels.
const measurement = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 10 });
export function formatMeasure(value) {
  return measurement.format(Object.is(value, -0) ? 0 : value);
}

// Energy shares among the reported macros. The API calorie total is a
// separate measurement and supplies no daily target.
const nutrients = [
  { field: "proteinCount", label: "Protéines", factor: 4, type: "proteins" },
  { field: "carbohydrateCount", label: "Glucides", factor: 4, type: "carbs" },
  { field: "lipidCount", label: "Lipides", factor: 9, type: "lipids" },
];

export function macroEnergy(keyData = {}) {
  const parts = nutrients.map(({ field, ...nutrient }) => {
    const grams = Math.max(0, keyData[field] ?? 0);
    return { ...nutrient, grams, energy: grams * nutrient.factor };
  });
  return { parts, total: parts.reduce((sum, part) => sum + part.energy, 0) };
}

export function computeMacroShares(keyData) {
  return roundedShares(macroEnergy(keyData));
}

function roundedShares({ parts, total }) {
  if (!total) return { proteinShare: 0, carbShare: 0, lipidShare: 0 };

  // Largest remainders keep rounded shares at 100 without assigning a
  // rounding correction to a nutrient that isn't present.
  const exact = parts.map(({ energy }) => energy / total * 100);
  const shares = exact.map(Math.floor);
  const remaining = 100 - shares.reduce((sum, value) => sum + value, 0);
  const fractions = exact.map((value, i) => ({ i, fraction: value - shares[i] }));
  fractions.sort((a, b) => b.fraction - a.fraction);
  for (const { i } of fractions.slice(0, remaining)) shares[i]++;
  return { proteinShare: shares[0], carbShare: shares[1], lipidShare: shares[2] };
}

export function activityWeekday(day) {
  // Activity records use YYYY-MM-DD calendar dates. Read them in UTC so the
  // viewer's time zone cannot shift the weekday.
  if (typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day)) {
    return null;
  }

  const date = new Date(`${day}T00:00:00Z`);
  // Reject impossible dates that Date normalizes into the following month.
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== day) {
    return null;
  }

  const mondayFirstIndex = (date.getUTCDay() + 6) % 7;
  return mondayFirstIndex + 1;
}

const frenchPeriod = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
});

export function activityPeriod(sessions) {
  const dates = sessions.map(row => row?.day).filter(day => activityWeekday(day) !== null).sort();
  if (!dates.length) return "Période inconnue";
  return frenchPeriod.formatRange(new Date(dates[0]), new Date(dates.at(-1)));
}

export function formatActivityWeekday(day) {
  return DAY_FULL_LABELS[activityWeekday(day) - 1] ?? "—";
}

// Read the destination athlete's data even before the chart module arrives.
// Never substitute the most recent date for an unavailable one.
export function linkedReading(data, inspection) {
  if (!inspection) return "";
  const { activityDate, sessionDay, axis } = inspection;
  if (activityDate !== undefined) {
    const row = data.activity.sessions.find(item => item.day === activityDate);
    if (!row) return "Aucun relevé pour la date demandée.";
    return row.day.split("-").reverse().join("/") +
      ` · ${formatMeasure(row.kilogram)} kg · ${formatMeasure(row.calories)} kcal`;
  }
  if (sessionDay !== undefined) {
    const row = data.averageSessions.sessions.find(item => item.day === sessionDay);
    return row ? `${WEEKDAYS[row.day - 1]} · ${formatMeasure(row.sessionLength)} min en moyenne`
      : "Aucune moyenne pour le jour demandé.";
  }
  const category = data.performance.categories.find(item => axisKey(item.labelFr) === axisKey(axis));
  return category ? `${category.labelFr} · ${formatMeasure(category.value)} pts`
    : "Cette qualité n’est pas disponible sur ce profil.";
}

// Only carry the chosen row to the destination, never an athlete's values.
export function initialSelection(activity, averages, links, defaultIndex, inspection) {
  if (inspection?.sessionDay != null) {
    const index = averages.findIndex(row => row.day === inspection.sessionDay);
    return { activeDayIndex: links.activityForSession[index] ?? -1, sessionIndex: index };
  }
  const dated = inspection?.activityDate != null;
  const index = dated ? activity.findIndex(row => row.day === inspection.activityDate)
    : activity.length ? defaultIndex : -1;
  return {
    activeDayIndex: index,
    sessionIndex: links.sessionForActivity[index] ?? (dated ? -1 : averages.length - 1),
  };
}

export const ACTIVITY_PAGE_SIZE = 7;

// The weekday curve spans the entire feed. Keep its cursor on the
// inspected chart page whenever possible. On a partial page, choose
// the nearest actual date, measuring gaps in days rather than rows.
export function linkedActivityIndex(activity, sessions, anchor, weekdayIndex) {
  if (weekdayIndex < 0) return -1;
  if (!activity[anchor]) return sessions.indexOf(weekdayIndex);
  // The feed is chronological, so only the neighbours can win.
  const before = sessions.lastIndexOf(weekdayIndex, anchor);
  const after = sessions.indexOf(weekdayIndex, anchor);
  if (before === -1) return after;
  if (after === -1 || before === after) return before;
  const page = i => Math.floor(i / ACTIVITY_PAGE_SIZE);
  if (page(before) === page(anchor) && page(after) !== page(anchor)) return before;
  if (page(after) === page(anchor) && page(before) !== page(anchor)) return after;
  const time = Date.parse(activity[anchor].day);
  return time - Date.parse(activity[before].day) <= Date.parse(activity[after].day) - time
    ? before : after;
}

// Dated measurements and weekday averages may start on different days.
export function matchWeekdays(activity, averages) {
  const weekdays = activity.map(({ day }) => activityWeekday(day));
  return {
    sessionForActivity: weekdays.map(weekday =>
      weekday === null ? -1 : averages.findIndex(row => row.day === weekday)),
    activityForSession: averages.map(({ day }) => weekdays.indexOf(day)),
  };
}

const tenth = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });

function meanLabel(value) {
  const rounded = tenth.format(value);
  return value > 0 && rounded === "0" ? "< 0,1" : rounded;
}

// Round once in tenths of a percentage point. Independently rounded
// halves can otherwise show a completed and remaining sum of 100.1%.
function goalLabels(score) {
  // Remove binary multiplication noise at ties such as 0.5005.
  const done = Math.round(Number((score * 1000).toFixed(10)));
  if (score > 0 && done === 0) return ["< 0,1", "> 99,9"];
  if (score < 1 && done === 1000) return ["> 99,9", "< 0,1"];
  return [tenth.format(done / 10), tenth.format((1000 - done) / 10)];
}

export function sessionCoverage(totalDays) {
  return totalDays === 7 ? "Semaine type"
    : totalDays === 1 ? "1 jour renseigné" : `${totalDays} jours renseignés`;
}

/**
 * Compute weekly synthesis metrics, chart takeaways, and default scrub target.
 * @param {{ user?: object, activity?: { sessions?: Array }, averageSessions?: { sessions?: Array }, performance?: { categories?: Array } }} dashboard
 */
export function computeDashboardInsights(dashboard) {
  const user = dashboard?.user ?? {};
  const activitySessions = Array.isArray(dashboard?.activity?.sessions)
    ? dashboard.activity.sessions
    : [];
  const avgSessions = Array.isArray(dashboard?.averageSessions?.sessions)
    ? dashboard.averageSessions.sessions
    : [];
  const perfCategories = Array.isArray(dashboard?.performance?.categories)
    ? dashboard.performance.categories
    : [];

  // Weight and energy expenditure
  const kilograms = activitySessions.map((s) => Number(s?.kilogram ?? 0));
  const calories = activitySessions.map((s) => Number(s?.calories ?? 0));
  const startKg = kilograms[0] ?? 0;
  const endKg = kilograms[kilograms.length - 1] ?? 0;
  const weightDeltaNum = Number((endKg - startKg).toFixed(10));
  const weightDeltaFormatted = kilograms.length < 2 ? "—" :
    weightDeltaNum > 0 ? `+${formatMeasure(weightDeltaNum)} kg` : `${formatMeasure(weightDeltaNum)} kg`;
  const weightRange = kilograms.length < 2 ? "" : `${formatMeasure(startKg)} → ${formatMeasure(endKg)} kg`;

  const burnTotal = calories.reduce((sum, val) => sum + val, 0);
  const burnAverage = activitySessions.length
    ? burnTotal / activitySessions.length
    : 0;

  let peakBurnIndex = calories.length > 0 ? 0 : -1;
  let minBurnIndex = calories.length > 0 ? 0 : -1;
  for (let i = 1; i < calories.length; i += 1) {
    if (calories[i] >= calories[peakBurnIndex]) {
      peakBurnIndex = i;
    }
    if (calories[i] < calories[minBurnIndex]) {
      minBurnIndex = i;
    }
  }

  const peakBurnCalories = peakBurnIndex >= 0 ? calories[peakBurnIndex] : 0;
  const peakBurnDayName = formatActivityWeekday(activitySessions[peakBurnIndex]?.day);
  const defaultDayIndex =
    peakBurnIndex >= 0
      ? peakBurnIndex
      : Math.max(0, activitySessions.length - 1);

  const peakCount = calories.filter(value => value === calories[peakBurnIndex]).length;
  const peakDate = activitySessions[peakBurnIndex]?.day;
  const repeatedWeekday = peakDate && activitySessions.some((row, i) =>
    i !== peakBurnIndex && formatActivityWeekday(row.day) === peakBurnDayName);
  const when = repeatedWeekday && activityWeekday(peakDate) ? frenchPeriod.format(new Date(peakDate)) : peakBurnDayName;
  const burnHighlight = peakCount === calories.length
    ? `${formatMeasure(peakBurnCalories)} kcal à chaque relevé`
    : `maximum de ${formatMeasure(peakBurnCalories)} kcal (${peakCount > 1 ? peakCount + " jours" : when})`;
  const weightExplain = kilograms.length === 1
    ? "Un second relevé est nécessaire pour calculer l’évolution du poids."
    : activitySessions.length > 0
      ? `Moyenne par relevé · ${meanLabel(burnAverage)} kcal · ${burnHighlight}.`
      : "Aucun relevé de poids ou de dépense disponible.";

  // Session Volume & Rhythm (L–D)
  const lengths = avgSessions.map((s) => Number(s?.sessionLength ?? 0));
  const sessionTotal = lengths.reduce((sum, val) => sum + val, 0);
  const activeDaysCount = lengths.filter((val) => val > 0).length;
  const totalDays = lengths.length;
  const restDaysCount = Math.max(0, totalDays - activeDaysCount);
  const activeDaysLabel = !totalDays ? "—" : `${activeDaysCount} / ${totalDays} j actifs`;
  const activeDaysShort = `${activeDaysCount}/${totalDays} j`;
  const sessionMeanValue =
    activeDaysCount > 0 ? sessionTotal / activeDaysCount : 0;
  const sessionMeanLabel = !activeDaysCount ? "" : `${meanLabel(sessionMeanValue)} min / jour actif`;

  let peakSessionIndex = lengths.length > 0 ? 0 : -1;
  for (let i = 1; i < lengths.length; i += 1) {
    if (lengths[i] >= lengths[peakSessionIndex]) {
      peakSessionIndex = i;
    }
  }
  const peakSessionLength =
    peakSessionIndex >= 0 ? lengths[peakSessionIndex] : 0;
  const peakSessionDayName =
    DAY_FULL_LABELS[avgSessions[peakSessionIndex]?.day - 1] ?? "—";

  let sessionExplain = "Aucune durée moyenne disponible.";
  if (activeDaysCount > 0) {
    const rest = restDaysCount ? `${restDaysCount} j sans séance` : "Tous les jours renseignés sont actifs";
    const longest = avgSessions.filter(row => row.sessionLength === lengths[peakSessionIndex])
      .map(row => DAY_FULL_LABELS[row.day - 1]);
    const days = longest.length === totalDays ? "chaque jour renseigné" : longest.join(", ");
    sessionExplain = `${rest} · durée maximale de ${formatMeasure(peakSessionLength)} min (${days}).`;
  } else if (totalDays) {
    sessionExplain = "Aucune séance sur les jours renseignés.";
  }

  // Goal Progress & Performance Radar
  const clampedScore = Math.max(0, Math.min(1, Number(user.score ?? 0) || 0));
  const scorePercent = clampedScore * 100;
  const [scoreLabel, remainingLabel] = goalLabels(clampedScore);
  const goalStage = clampedScore === 1 ? "Objectif atteint"
    : clampedScore >= 0.7 ? "Objectif proche"
    : clampedScore >= 0.25 ? "En progression" : "Démarrage";

  const sortedCategories = sortPerformanceCategories(perfCategories);

  const radarMean = sortedCategories.length
    ? sortedCategories.reduce((sum, cat) => sum + cat.value, 0) / sortedCategories.length
    : 0;

  const topCategory = sortedCategories.reduce(
    (best, cat) => (!best || cat.value > best.value ? cat : best),
    null,
  );
  const lowCategory = sortedCategories.reduce(
    (worst, cat) => (!worst || cat.value < worst.value ? cat : worst),
    null,
  );

  const uniform = topCategory && topCategory.value === lowCategory.value;
  function describeExtreme(prefix, category) {
    if (!category) return "—";
    const labels = sortedCategories.filter(axis => axis.value === category.value).map(axis => axis.labelFr);
    return `${prefix} · ${labels.join(", ")} ${formatMeasure(category.value)}`;
  }
  const radarTopLabel = uniform ? "Score commun · " + formatMeasure(topCategory.value)
    : describeExtreme("Pic", topCategory);
  const radarLowLabel = uniform ? "" : describeExtreme("Creux", lowCategory);
  const goalExplain = clampedScore === 1
    ? "Vous avez atteint votre objectif du jour."
    : "Le score indique la part réalisée de votre objectif du jour.";

  const summary = [];
  const coverage = sessionCoverage(totalDays);
  if (totalDays) {
    const days = activeDaysCount === 1 ? "1 jour actif" : `${activeDaysCount} jours actifs`;
    const volume = activeDaysCount ? `${formatMeasure(sessionTotal)} min sur ${days}` : "aucune séance";
    summary.push(`${coverage} · ${volume}`);
  }
  if (kilograms.length > 1) summary.push(`Poids · ${weightRange} (${weightDeltaFormatted})`);
  if (kilograms.length === 1) summary.push(`Relevé unique · ${formatMeasure(endKg)} kg et ${formatMeasure(burnTotal)} kcal`);
  if (calories.length > 1) summary.push(burnHighlight);
  const heroSubtitle = summary.length ? summary.join(" · ") + "." : "Aucune donnée d’activité ou de séance disponible.";
  const breakdown = macroEnergy(user.keyData ?? {});
  const macros = roundedShares(breakdown);

  return {
    kilograms,
    startKg,
    endKg,
    weightDeltaNum,
    weightDeltaFormatted,
    weightRange,
    burnTotal,
    burnAverage,
    peakBurnIndex,
    minBurnIndex,
    peakBurnCalories,
    peakBurnDayName,
    defaultDayIndex,
    weightExplain,
    sessionTotal,
    coverage,
    activeDaysCount,
    totalDays,
    restDaysCount,
    activeDaysLabel,
    activeDaysShort,
    sessionMeanValue,
    sessionMeanLabel,
    peakSessionIndex,
    peakSessionLength,
    peakSessionDayName,
    sessionExplain,
    scorePercent,
    scoreLabel,
    remainingLabel,
    goalStage,
    radarMean,
    topCategory,
    lowCategory,
    radarTopLabel,
    radarLowLabel,
    goalExplain,
    heroSubtitle,
    period: activityPeriod(activitySessions),
    macros,
    breakdown,
  };
}

const DAY_MS = 86400000;

export function activitySpan(rows) {
  return rows.length ? (Date.parse(rows.at(-1).day) - Date.parse(rows[0].day)) / DAY_MS + 1 : 0;
}

// Sessions have unique, sorted ISO dates. Start a new line after any
// missing day and keep singleton observations as distinct points.
export function weightRuns(rows) {
  const runs = [];
  if (!rows.length) return runs;
  const start = Date.parse(rows[0].day);
  for (const row of rows) {
    const offset = (Date.parse(row.day) - start) / DAY_MS;
    if (!runs.length || offset !== runs.at(-1).at(-1).offset + 1) runs.push([]);
    runs.at(-1).push({ offset, kilogram: row.kilogram });
  }
  return runs;
}

// The last seven calendar dates end at the newest reading, even if a
// device skipped days or the period crosses a month or year boundary.
export function recentWeekStart(rows) {
  if (!rows.length) return 0;
  const from = Date.parse(rows.at(-1).day) - 6 * DAY_MS;
  return rows.findIndex(row => Date.parse(row.day) >= from);
}

// Endpoints refer to sorted, validated observations. Never fill gaps with
// zeroes or treat a weekday average as an observed session on that date.
export function activitySummary(rows) {
  if (!rows.length) return "";
  const first = rows[0];
  const last = rows.at(-1);
  const energy = rows.reduce((sum, row) => sum + row.calories, 0);
  if (rows.length === 1) return `1 relevé · ${formatMeasure(energy)} kcal`;
  const days = activitySpan(rows);
  return `${rows.length} relevés sur ${days} jours · ${formatMeasure(energy)} kcal au total · ` +
    `Écart de poids ${fmtSigned(last.kilogram - first.kilogram, "kg")}`;
}

// Compare equal calendar windows ending on the selected date. In the
// validated feed each date occurs once, so a shorter run indicates a gap.
export function adjacentPeriods(rows, start, end) {
  const size = end - start + 1;
  if (size < 1 || start < size || end >= rows.length) return null;
  const pair = rows.slice(start - size, end + 1);
  if (activitySpan(pair) !== 2 * size) return null;

  function totals(period) {
    return {
      dates: frenchPeriod.formatRange(new Date(period[0].day), new Date(period.at(-1).day)),
      energy: period.reduce((sum, row) => sum + row.calories, 0),
      weight: period.at(-1).kilogram,
    };
  }
  const previous = totals(pair.slice(0, size));
  const current = totals(pair.slice(size));
  return {
    previous, current,
    energyChange: fmtSigned(current.energy - previous.energy, "kcal"),
    weightChange: fmtSigned(current.weight - previous.weight, "kg"),
  };
}

// The reference can be later than the inspected day. Preserve that
// direction and compare only measurements recorded on those dates.
export function activityDifference(reference, current) {
  return fmtSigned(current.kilogram - reference.kilogram, "kg") + " · " +
    fmtSigned(current.calories - reference.calories, "kcal");
}

function pointGap(difference) {
  const value = Number(difference.toFixed(10));
  if (value !== 0 && tenth.format(Math.abs(value)) === "0") {
    return value > 0 ? "hausse < 0,1 pt" : "baisse < 0,1 pt";
  }
  return `${value > 0 ? "+" : ""}${tenth.format(value)} pts`;
}

function fmtSigned(value, unit) {
  value = Number(value.toFixed(10));
  return `${value > 0 ? "+" : ""}${formatMeasure(value)} ${unit}`;
}

/**
 * Summarize comparative deltas when switching between two athlete profiles.
 * @param {object|null} previousDashboard
 * @param {object|null} currentDashboard
 */
export function computeProfileDelta(previousDashboard, currentDashboard) {
  if (
    !previousDashboard ||
    !currentDashboard ||
    String(previousDashboard.user?.id ?? "") === String(currentDashboard.user?.id ?? "")
  ) {
    return null;
  }

  const prev = computeDashboardInsights(previousDashboard);
  const curr = computeDashboardInsights(currentDashboard);

  const points = pointGap(curr.scorePercent - prev.scorePercent);
  const sessionDiff = curr.sessionTotal - prev.sessionTotal;
  const burnDiff = curr.burnTotal - prev.burnTotal;
  // Round the difference once. Subtracting separately rounded means can
  // exaggerate a tiny gap into a full point.
  const radarGap = pointGap(curr.radarMean - prev.radarMean);

  const fromLabel = `${previousDashboard.user?.firstName ?? "Athlète"} (#${previousDashboard.user?.id ?? "?"})`;
  const toLabel = `${currentDashboard.user?.firstName ?? "Athlète"} (#${currentDashboard.user?.id ?? "?"})`;

  const scoreChip = `Objectif ${points} (${prev.scoreLabel}% → ${curr.scoreLabel}%)`;
  // Only compare like-for-like observations. Missing days aren't days of rest.
  function sameKeys(rows, others, key) {
    if (!rows?.length || rows.length !== others?.length) return false;
    const keys = new Set(others.map(key));
    return rows.every(row => keys.has(key(row)));
  }
  const sameWeekdays = sameKeys(previousDashboard.averageSessions?.sessions,
    currentDashboard.averageSessions?.sessions, row => row.day);
  const sameDates = sameKeys(previousDashboard.activity?.sessions,
    currentDashboard.activity?.sessions, row => row.day);
  const sameAxes = sameKeys(previousDashboard.performance?.categories,
    currentDashboard.performance?.categories, row => axisKey(row.labelFr));
  const volumeChip = !sameWeekdays ? "" : `Volume ${fmtSigned(sessionDiff, "min")} (${formatMeasure(prev.sessionTotal)} → ${formatMeasure(curr.sessionTotal)} min)`;
  const burnRadarChip = [
    sameDates && `Dépense ${fmtSigned(burnDiff, "kcal")}`,
    sameAxes && `Radar ${radarGap}`,
  ].filter(Boolean).join(" · ");

  return {
    fromLabel,
    toLabel,
    scoreChip,
    volumeChip,
    burnRadarChip,
  };
}

// Report bounds are inclusive indices in the sorted activity feed.
// Gaps between readings never create extra dates or empty months.
export function activityMonths(rows) {
  const ranges = [];
  rows.forEach(({ day }, index) => {
    const month = day.slice(0, 7);
    const previous = ranges.at(-1);
    if (previous?.month === month) previous.end = index;
    else ranges.push({ month, start: index, end: index });
  });
  return ranges;
}

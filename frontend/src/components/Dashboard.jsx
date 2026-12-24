import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import PropTypes from "prop-types";
import ActivityChart from "./charts/ActivityChart";
import AverageSessionsChart from "./charts/AverageSessionsChart";
import PerformanceRadar from "./charts/PerformanceRadar";
import ScoreRadial from "./charts/ScoreRadial";
import KeyDataCard from "./ui/KeyDataCard";
import {
  formatMeasure,
  activitySpan,
  weightRuns,
  matchWeekdays,
  initialSelection,
} from "../models/dashboardInsights";

const WeightSparkline = React.memo(function WeightSparkline({ sessions }) {
  const gradId = useId();
  if (sessions.length < 2) return null;
  const runs = weightRuns(sessions);
  const last = activitySpan(sessions) - 1;
  let min = Infinity;
  let max = -Infinity;
  for (const { kilogram } of sessions) {
    min = Math.min(min, kilogram);
    max = Math.max(max, kilogram);
  }
  const span = Math.max(1, max - min);
  const x = offset => 4 + 76 * offset / last;
  const y = kg => 14 - 20 * (kg - (max + min) / 2) / span;

  return (
    <svg className="synth-sparkline" width="84" height="28" viewBox="0 0 84 28" aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#65E2CB" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#65E2CB" stopOpacity="0" />
        </linearGradient>
      </defs>
      {runs.map(run => {
        const first = x(run[0].offset);
        const end = run.at(-1);
        const points = run.map(row => `${x(row.offset).toFixed(2)},${y(row.kilogram).toFixed(2)}`).join(" ");
        return (
          <g key={run[0].offset}>
            {run.length > 1 && <>
              <path d={`M ${first},28 L ${points} L ${x(end.offset)},28 Z`} fill={`url(#${gradId})`} />
              <polyline fill="none" stroke="#65E2CB" strokeWidth="2" strokeLinecap="round"
                strokeLinejoin="round" points={points} />
            </>}
            <circle cx={x(end.offset)} cy={y(end.kilogram)} r={end.offset === last ? 3 : 1.5} fill="#65E2CB" />
          </g>
        );
      })}
    </svg>
  );
});

WeightSparkline.propTypes = {
  sessions: PropTypes.arrayOf(PropTypes.shape({
    day: PropTypes.string.isRequired,
    kilogram: PropTypes.number.isRequired,
  })).isRequired,
};

function Dashboard({
  firstName = "Utilisateur",
  activitySessions = [],
  averageSessions = [],
  performanceCategories = [],
  keyData = {},
  targetInsights: insights,
  profileDelta = null,
  inspection = null,
  activityChart,
  onReportRange,
}) {
  const [expanded, setExpanded] = useState(false);
  // WebKit can dispatch mousemove when a chart scrolls beneath a stationary
  // pointer. Compare viewport coordinates before Recharts receives the event.
  // movementX/Y alone would also exclude the first real move into the window.
  const pointer = useRef({});
  useEffect(() => {
    function remember({ clientX, clientY }) {
      pointer.current.x = clientX;
      pointer.current.y = clientY;
    }
    function forget() { pointer.current = {}; }
    document.addEventListener("mousemove", remember);
    document.addEventListener("mouseleave", forget);
    return () => {
      document.removeEventListener("mousemove", remember);
      document.removeEventListener("mouseleave", forget);
    };
  }, []);
  function ignoreStationary(event) {
    if (event.clientX === pointer.current.x && event.clientY === pointer.current.y) {
      event.stopPropagation();
    }
  }

  const days = activitySpan(activitySessions);
  const peak = Math.max(1, ...averageSessions.map(row => row.sessionLength));

  const { sessionForActivity, activityForSession } = useMemo(
    () => matchWeekdays(activitySessions, averageSessions),
    [activitySessions, averageSessions],
  );
  // The average curve has one point per weekday, but several dates can
  // correspond to it. Return to the last date inspected for that weekday.
  function fromLink() {
    const start = initialSelection(activitySessions, averageSessions, { sessionForActivity, activityForSession },
      insights.defaultDayIndex, inspection);
    const dates = activityForSession.slice();
    if (start.sessionIndex >= 0) dates[start.sessionIndex] = start.activeDayIndex;
    return { ...start, dates };
  }
  const [selection, setSelection] = useState(fromLink);
  // A dated link or weekday is an explicit selection. Ordinary shortcuts
  // only move focus. Keep the chart mounted so its pin and units survive.
  const target = inspection?.activityDate ?? inspection?.sessionDay ?? null;
  const [previousTarget, setPreviousTarget] = useState(target);
  if (target !== previousTarget) {
    setPreviousTarget(target);
    if (target !== null) setSelection(fromLink());
  }
  const { activeDayIndex, sessionIndex } = selection;
  const handleSelectDay = useCallback(index => {
    const session = sessionForActivity[index];
    setSelection(current => {
      const dates = current.dates.slice();
      if (session >= 0) dates[session] = index;
      return { dates, activeDayIndex: index, sessionIndex: session };
    });
  }, [sessionForActivity]);
  const selectSession = useCallback(index => {
    setSelection(current => ({ ...current, activeDayIndex: current.dates[index], sessionIndex: index }));
  }, []);

  const { proteinShare, carbShare, lipidShare } = insights.macros;

  return (
    <>
      {profileDelta && (
        <div className="switch-delta-banner has-delta" role="status">
          <div className="switch-delta-main">
            <span className="switch-delta-tag">Comparaison</span>
            <span>{profileDelta.fromLabel} → {profileDelta.toLabel}</span>
          </div>
          <div className="switch-delta-pills tabular">
            <span className="delta-chip is-accent">{profileDelta.scoreChip}</span>
            {profileDelta.volumeChip && <span className="delta-chip">{profileDelta.volumeChip}</span>}
            {profileDelta.burnRadarChip && <span className="delta-chip">{profileDelta.burnRadarChip}</span>}
          </div>
        </div>
      )}

      <button type="button" className="weekly-toggle" aria-expanded={expanded}
        aria-controls="weekly-details" onClick={() => setExpanded(!expanded)}>
        <span>Poids<strong>{activitySessions.length
          ? formatMeasure(activitySessions.at(-1).kilogram) + " kg" : "—"}</strong></span>
        <span>{insights.coverage}<strong>{averageSessions.length
          ? formatMeasure(insights.sessionTotal) + " min" : "—"}</strong></span>
        <span>Objectif<strong>{insights.scoreLabel} %</strong></span>
        <span className="weekly-action">{expanded ? "Masquer" : "Détail"} <b aria-hidden="true">{expanded ? "−" : "+"}</b></span>
      </button>
      <div className="weekly-strip" id="weekly-details" role="region" aria-label="Synthèse hebdomadaire et objectif">
        <article className="synth-card">
          <div className="synth-top">
            <div>
              <p className="panel-kicker">{activitySessions.length} relevé{activitySessions.length === 1 ? "" : "s"}{days > activitySessions.length && ` sur ${days} jours`}</p>
              <h2 className="panel-title">Poids et dépense</h2>
            </div>
            <WeightSparkline sessions={activitySessions} />
          </div>
          {activitySessions.length > 0 && (
            <div className="synth-value-row tabular">
              <span className="synth-value">
                {activitySessions.length === 1 ? `${formatMeasure(activitySessions[0].kilogram)} kg` : insights.weightDeltaFormatted}
              </span>
              {insights.weightRange && <span className="synth-badge">{insights.weightRange}</span>}
              <span className="synth-badge is-accent">
                {`${formatMeasure(insights.burnTotal)} kcal / ${activitySessions.length} j`}
              </span>
            </div>
          )}
          <p className="synth-detail">{insights.weightExplain}</p>
        </article>

        <article className="synth-card">
          <div className="synth-top">
            <div>
              <p className="panel-kicker">Somme des moyennes</p>
              <h2 className="panel-title">{insights.coverage}</h2>
            </div>
            {averageSessions.length > 0 && <div className="session-split">
              <svg width="74" height="28" viewBox="0 0 74 28" aria-hidden="true">
                {averageSessions.map(({ day, sessionLength }) => {
                  const height = 28 * sessionLength / peak;
                  return <rect key={day} x={(day - 1) * 11} y={28 - Math.max(height, 2)}
                    rx="1" width="7" height={Math.max(height, 2)} fill={height ? "#FF6567" : "#89909B"} />;
                })}
              </svg>
            </div>}
          </div>
          {averageSessions.length > 0 && (
            <div className="synth-value-row tabular">
              <span className="synth-value">{`${formatMeasure(insights.sessionTotal)} min`}</span>
              <span className="synth-badge">{insights.activeDaysLabel}</span>
              {insights.sessionMeanLabel && <span className="synth-badge">{insights.sessionMeanLabel}</span>}
            </div>
          )}
          <p className="synth-detail">{insights.sessionExplain}</p>
        </article>

        <article className="synth-card">
          <div className="synth-top">
            <div>
              <p className="panel-kicker">Progression</p>
              <h2 className="panel-title">Objectif du jour</h2>
            </div>
            <span className="synth-badge is-accent">{insights.goalStage}</span>
          </div>
          <div className="synth-value-row tabular">
            <span className="synth-value">{`${insights.scoreLabel}%`}</span>
            <span className="synth-badge">{`${insights.remainingLabel}% restant`}</span>
          </div>
          <div className="mini-goal-track" aria-hidden="true">
            <div
              className="mini-goal-fill"
              style={{ width: `${insights.scorePercent}%` }}
            />
          </div>
          <p className="synth-detail">{insights.goalExplain}</p>
        </article>
      </div>

      <div className="dashboard-grid">
        <div className="charts-column" onMouseMoveCapture={ignoreStationary}>
          <article tabIndex={-1} id="activity" className="panel panel-activity anchor-section" aria-label="Graphique d’activité quotidienne">
            <ActivityChart
              ref={activityChart}
              firstName={firstName}
              sessions={activitySessions}
              averageMinutes={averageSessions[sessionIndex]?.sessionLength}
              activeDayIndex={activeDayIndex}
              onSelectDay={handleSelectDay}
              onReportRange={onReportRange}
            />
          </article>
          <div className="small-panels-row">
            <article tabIndex={-1} id="sessions" className="panel panel-small panel-sessions anchor-section">
              <AverageSessionsChart
                firstName={firstName}
                sessions={averageSessions}
                activeDayIndex={sessionIndex}
                onSelectDay={selectSession}
                totalMinutes={insights.sessionTotal}
                activeDaysShort={insights.activeDaysShort}
              />
            </article>
            <article tabIndex={-1} id="performance" className="panel panel-small panel-performance anchor-section">
              <PerformanceRadar
                firstName={firstName}
                categories={performanceCategories}
                axis={inspection?.axis}
                topLabel={insights.radarTopLabel}
                lowLabel={insights.radarLowLabel}
              />
            </article>
            <article tabIndex={-1} id="score" className="panel panel-small panel-score anchor-section">
              <ScoreRadial firstName={firstName} percent={insights.scorePercent} label={insights.scoreLabel} remaining={insights.remainingLabel} />
            </article>
          </div>
        </div>

        <aside className="panel keydata-column" aria-label="Bilan nutritionnel quotidien">
          <div className="nutrition-header-card">
            <p className="panel-kicker">Nutrition</p>
            <h2 className="panel-title">Apports quotidiens</h2>
            <p className="chart-adds">
              Parts de l’énergie calculées à partir des protéines, glucides et lipides.
            </p>
            <div className="fuel-split-mini">
              <div className="fuel-split-bar" aria-hidden="true">
                <span className="fuel-seg" style={{ width: `${proteinShare}%`, background: "#3B82F6" }} />
                <span className="fuel-seg" style={{ width: `${carbShare}%`, background: "#EAB308" }} />
                <span className="fuel-seg" style={{ width: `${lipidShare}%`, background: "#EC4899" }} />
              </div>
              <span className="fuel-split-caption tabular">
                {`P ${proteinShare}% · G ${carbShare}% · L ${lipidShare}%`}
              </span>
            </div>
          </div>

          <div className="macro-cards-list">
            <article className="keydata-card">
              <KeyDataCard
                label="Calories"
                value={keyData.calorieCount}
                unit="kcal"
                type="calories"
              />
            </article>
            <article className="keydata-card">
              <KeyDataCard
                label="Protéines"
                value={keyData.proteinCount}
                unit="g"
                type="proteins"
                shareLabel={`${proteinShare}%`}
                barPercent={proteinShare}
              />
            </article>
            <article className="keydata-card">
              <KeyDataCard
                label="Glucides"
                value={keyData.carbohydrateCount}
                unit="g"
                type="carbs"
                shareLabel={`${carbShare}%`}
                barPercent={carbShare}
              />
            </article>
            <article className="keydata-card">
              <KeyDataCard
                label="Lipides"
                value={keyData.lipidCount}
                unit="g"
                type="lipids"
                shareLabel={`${lipidShare}%`}
                barPercent={lipidShare}
              />
            </article>
          </div>
        </aside>
      </div>
    </>
  );
}

Dashboard.propTypes = {
  firstName: PropTypes.string,
  activitySessions: PropTypes.arrayOf(
    PropTypes.shape({
      day: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
      kilogram: PropTypes.number,
      calories: PropTypes.number,
    }),
  ),
  averageSessions: PropTypes.arrayOf(
    PropTypes.shape({
      day: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
      sessionLength: PropTypes.number,
    }),
  ),
  performanceCategories: PropTypes.arrayOf(
    PropTypes.shape({
      labelFr: PropTypes.string,
      value: PropTypes.number,
    }),
  ),
  keyData: PropTypes.shape({
    calorieCount: PropTypes.number,
    proteinCount: PropTypes.number,
    carbohydrateCount: PropTypes.number,
    lipidCount: PropTypes.number,
  }),
  targetInsights: PropTypes.object.isRequired,
  profileDelta: PropTypes.object,
  inspection: PropTypes.object,
  activityChart: PropTypes.object.isRequired,
  onReportRange: PropTypes.func.isRequired,
};

export default Dashboard;

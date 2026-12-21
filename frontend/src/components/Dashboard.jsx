import React, { useCallback, useId, useMemo, useState } from "react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import ActivityChart from "./charts/ActivityChart";
import AverageSessionsChart from "./charts/AverageSessionsChart";
import PerformanceRadar from "./charts/PerformanceRadar";
import ScoreRadial from "./charts/ScoreRadial";
import KeyDataCard from "./ui/KeyDataCard";
import {
  formatMeasure,
  matchWeekdays,
  initialSelection,
} from "../models/dashboardInsights";

function WeightSparkline({ kilograms }) {
  const gradId = useId();

  if (!Array.isArray(kilograms) || kilograms.length < 2) {
    return null;
  }

  const minVal = Math.min(...kilograms);
  const maxVal = Math.max(...kilograms);
  const span = Math.max(1, maxVal - minVal);
  const width = 84;
  const height = 28;
  const padX = 4;
  const padY = 4;

  const points = kilograms.map((val, idx) => {
    const x = padX + (idx / (kilograms.length - 1)) * (width - padX * 2);
    const y = height - padY - ((val - minVal) / span) * (height - padY * 2);
    return { x, y };
  });

  const polylineStr = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const firstPt = points[0];
  const lastPt = points[points.length - 1];
  const areaStr = `M ${firstPt.x.toFixed(1)},${height} L ${points
    .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(" L ")} L ${lastPt.x.toFixed(1)},${height} Z`;

  return (
    <svg
      className="synth-sparkline"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0F766E" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#0F766E" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaStr} fill={`url(#${gradId})`} />
      <polyline
        fill="none"
        stroke="#0F766E"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={polylineStr}
      />
      <circle cx={lastPt.x} cy={lastPt.y} r="3" fill="#0F766E" />
    </svg>
  );
}

WeightSparkline.propTypes = {
  kilograms: PropTypes.arrayOf(PropTypes.number).isRequired,
};

function Dashboard({
  userId = "12",
  firstName = "Utilisateur",
  age = null,
  activitySessions = [],
  averageSessions = [],
  performanceCategories = [],
  keyData = {},
  targetInsights: insights,
  profileDelta = null,
  inspection = null,
}) {
  const normalizedUserId = String(userId ?? "12");

  const { sessionForActivity, activityForSession } = useMemo(
    () => matchWeekdays(activitySessions, averageSessions),
    [activitySessions, averageSessions],
  );
  // The average curve has one point per weekday, but several dates can
  // correspond to it. Return to the last date inspected for that weekday.
  const [{ activeDayIndex, sessionIndex }, setSelection] = useState(() => {
    const start = initialSelection(activitySessions, averageSessions, { sessionForActivity, activityForSession },
      insights.defaultDayIndex, inspection);
    const dates = activityForSession.slice();
    if (start.sessionIndex >= 0) dates[start.sessionIndex] = start.activeDayIndex;
    return { ...start, dates };
  });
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
    <section className="dashboard" aria-label={`Tableau de bord de l’athlète ${normalizedUserId}`}>
      <header className="dashboard-header">
        <div className="dashboard-header-main">
          <div className="athlete-eyebrow">
            <span className="dir-tag">Chronomètre &amp; Piste</span>
            <span className="athlete-meta tabular">
              {age ? `${age} ans · ` : ""}{insights.period}
            </span>
          </div>

          <h1 className="dashboard-title">
            <span className="dashboard-greeting">Bonjour </span>
            <span className="dashboard-first-name">{firstName}</span>
          </h1>
          <p className="dashboard-subtitle">{insights.heroSubtitle}</p>
        </div>

        <div className="athlete-controls">
          <div className="profile-switcher" role="group" aria-label="Changer de profil athlète">
            <Link
              to="/user/12"
              className={`profile-tab${normalizedUserId === "12" ? " is-active" : ""}`}
              aria-current={normalizedUserId === "12" ? "page" : undefined}
            >
              <span>Karl Dovineau</span>
              <span className="profile-tab-badge tabular">#12</span>
            </Link>
            <Link
              to="/user/18"
              className={`profile-tab${normalizedUserId === "18" ? " is-active" : ""}`}
              aria-current={normalizedUserId === "18" ? "page" : undefined}
            >
              <span>Cecilia Ratorez</span>
              <span className="profile-tab-badge tabular">#18</span>
            </Link>
          </div>
        </div>
      </header>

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

      <div className="weekly-strip" aria-label="Synthèse hebdomadaire et objectif">
        <article className="panel synth-card">
          <div className="synth-top">
            <div>
              <p className="panel-kicker">Ce qui a changé · {activitySessions.length} relevé{activitySessions.length === 1 ? "" : "s"}</p>
              <h2 className="panel-title">Poids &amp; Dépense active</h2>
            </div>
            <WeightSparkline kilograms={insights.kilograms} />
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

        <article className="panel synth-card">
          <div className="synth-top">
            <div>
              <p className="panel-kicker">Somme des moyennes</p>
              <h2 className="panel-title">Semaine type</h2>
            </div>
            {averageSessions.length > 0 && <span className="synth-badge tabular">{insights.activeDaysLabel}</span>}
          </div>
          {averageSessions.length > 0 && (
            <div className="synth-value-row tabular">
              <span className="synth-value">{`${formatMeasure(insights.sessionTotal)} min`}</span>
              {insights.sessionMeanLabel && <span className="synth-badge">{insights.sessionMeanLabel}</span>}
            </div>
          )}
          <p className="synth-detail">{insights.sessionExplain}</p>
        </article>

        <article className="panel synth-card">
          <div className="synth-top">
            <div>
              <p className="panel-kicker">Cap quotidien · Score</p>
              <h2 className="panel-title">Avancement objectif</h2>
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
        <div className="charts-column">
          <article tabIndex={-1} id="activity" className="panel panel-activity anchor-section" aria-label="Graphique d’activité quotidienne">
            <ActivityChart
              sessions={activitySessions}
              averageMinutes={averageSessions[sessionIndex]?.sessionLength}
              activeDayIndex={activeDayIndex}
              onSelectDay={handleSelectDay}
            />
          </article>
          <div className="small-panels-row">
            <article tabIndex={-1} id="sessions" className="panel panel-small panel-sessions anchor-section">
              <AverageSessionsChart
                sessions={averageSessions}
                activeDayIndex={sessionIndex}
                onSelectDay={selectSession}
                totalMinutes={insights.sessionTotal}
                activeDaysShort={insights.activeDaysShort}
              />
            </article>
            <article tabIndex={-1} id="performance" className="panel panel-small panel-performance anchor-section">
              <PerformanceRadar
                categories={performanceCategories}
                topLabel={insights.radarTopLabel}
                lowLabel={insights.radarLowLabel}
              />
            </article>
            <article tabIndex={-1} id="score" className="panel panel-small panel-score anchor-section">
              <ScoreRadial percent={insights.scorePercent} label={insights.scoreLabel} remaining={insights.remainingLabel} />
            </article>
          </div>
        </div>

        <aside className="keydata-column" aria-label="Bilan nutritionnel quotidien">
          <div className="panel nutrition-header-card">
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
            <article className="panel keydata-card">
              <KeyDataCard
                label="Calories"
                value={keyData.calorieCount}
                unit="kcal"
                type="calories"
              />
            </article>
            <article className="panel keydata-card">
              <KeyDataCard
                label="Protéines"
                value={keyData.proteinCount}
                unit="g"
                type="proteins"
                shareLabel={`${proteinShare}%`}
                barPercent={proteinShare}
              />
            </article>
            <article className="panel keydata-card">
              <KeyDataCard
                label="Glucides"
                value={keyData.carbohydrateCount}
                unit="g"
                type="carbs"
                shareLabel={`${carbShare}%`}
                barPercent={carbShare}
              />
            </article>
            <article className="panel keydata-card">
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
    </section>
  );
}

Dashboard.propTypes = {
  userId: PropTypes.string,
  firstName: PropTypes.string,
  age: PropTypes.number,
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
};

export default Dashboard;

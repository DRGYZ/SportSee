import DayPicker from "./DayPicker";
import React, { memo } from "react";
import PropTypes from "prop-types";
import { Line, LineChart, ReferenceDot, ResponsiveContainer, XAxis, YAxis } from "recharts";
import { DAY_FULL_LABELS, formatMeasure, sessionCoverage, WEEKDAYS } from "../../models/dashboardInsights";

function toChartData(sessions) {
  return WEEKDAYS.map((weekday, dayIndex) => {
    const index = sessions.findIndex(row => row.day === dayIndex + 1);
    return { dayIndex, weekday, index, sessionLength: sessions[index]?.sessionLength ?? null };
  });
}

function AverageSessionsChart({
  firstName,
  sessions = [],
  activeDayIndex = null,
  onSelectDay = null,
  totalMinutes = null,
  activeDaysShort = "",
}) {
  const safeSessions = Array.isArray(sessions) ? sessions : [];

  if (safeSessions.length === 0) {
    return <p className="average-sessions-empty">Aucune donnée de session disponible.</p>;
  }

  const chartData = toChartData(safeSessions);
  const incomplete = safeSessions.length < WEEKDAYS.length;
  const activeSession = activeDayIndex === -1 ? null
    : chartData.find(row => row.index === activeDayIndex) ?? chartData.findLast(row => row.index >= 0);
  const resolvedDayIndex = activeSession?.dayIndex ?? -1;
  const dayPercentLeft = ((resolvedDayIndex + 0.5) / chartData.length) * 100;

  const computedTotal =
    totalMinutes !== null
      ? totalMinutes
      : safeSessions.reduce((sum, item) => sum + item.sessionLength, 0);
  const computedDaysShort =
    activeDaysShort ||
    `${safeSessions.filter((item) => item.sessionLength > 0).length}/${safeSessions.length} j`;

  function handleMouseMove(chartState) {
    const idx = Number(chartState?.activeTooltipIndex);
    if (
      chartState?.isTooltipActive &&
      Number.isInteger(idx) &&
      idx >= 0 &&
      chartData[idx]?.index >= 0 &&
      (!activeSession || idx !== resolvedDayIndex)
    ) {
      onSelectDay?.(chartData[idx].index);
    }
  }

  return (
    <div className="average-sessions-chart">
      <div
        className="average-sessions-hover-overlay"
        style={{ left: activeSession ? `${dayPercentLeft}%` : "100%" }}
      />
      <div className="average-sessions-inner">
        <div>
          <p className="panel-kicker sessions-kicker">02 · {firstName} · {sessionCoverage(safeSessions.length)}</p>
          <h2 className="average-sessions-title">Durée moyenne des sessions</h2>
          <p className="chart-adds sessions-adds">
            {incomplete
              ? "Un point indique une durée, même nulle. Les jours barrés sont sans relevé."
              : "Sélectionnez un jour pour lire la durée moyenne des séances."}
          </p>
        </div>

        <div className="average-sessions-content">
          {activeSession ? (
            <div
              className="sessions-active-pill tabular"
              style={{ "--position": `${dayPercentLeft}%` }}
              aria-hidden="true"
            >
              {`${formatMeasure(activeSession.sessionLength)} min`}
            </div>
          ) : null}

          <ResponsiveContainer width="100%" height={116}>
            <LineChart
              data={chartData}
              margin={{ top: 32, right: 0, left: 0, bottom: 4 }}
              onMouseMove={handleMouseMove}
              onClick={handleMouseMove}
            >
              {/* Align each point with its button, including sparse weeks. */}
              <XAxis dataKey="dayIndex" scale="band" hide />
              <YAxis hide domain={["dataMin - 10", "dataMax + 14"]} />
              <Line
                type="monotone"
                dataKey="sessionLength"
                stroke={incomplete ? "none" : "#ffffff"}
                strokeOpacity={0.95}
                strokeWidth={2.5}
                dot={incomplete ? { r: 3, fill: "white" } : false}
                activeDot={false}
                isAnimationActive={false}
              />
              {/* A stationary pointer must not override a newer keyboard selection. */}
              {activeSession && (
                <ReferenceDot className="session-point" x={resolvedDayIndex} y={activeSession.sessionLength}
                  r={4} fill="white" stroke="rgba(255,255,255,0.35)" strokeWidth={8} />
              )}
            </LineChart>
          </ResponsiveContainer>
        </div>

        <DayPicker
          label="Choisir le jour des séances avec les flèches gauche et droite"
          className="session-days"
          selected={resolvedDayIndex}
          onSelect={day => onSelectDay?.(chartData[day].index)}
          days={chartData.map(({ weekday, index, sessionLength }) => ({
            key: weekday,
            disabled: index < 0,
            name: weekday + " · " + (index < 0 ? "sans relevé" : formatMeasure(sessionLength) + " min"),
            text: weekday.slice(0, 2),
          }))}
        />
        <div className="sessions-foot tabular">
          <span data-testid="sessions-day-readout">
            {activeSession
              ? `${DAY_FULL_LABELS[resolvedDayIndex] ?? "—"} : ${formatMeasure(activeSession.sessionLength)} min`
              : "Jour sans donnée"}
          </span>
          <span>{`${formatMeasure(computedTotal)} min · ${computedDaysShort}`}</span>
        </div>
      </div>
    </div>
  );
}

AverageSessionsChart.propTypes = {
  firstName: PropTypes.string.isRequired,
  sessions: PropTypes.arrayOf(
    PropTypes.shape({
      day: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
      sessionLength: PropTypes.number,
    }),
  ),
  activeDayIndex: PropTypes.number,
  onSelectDay: PropTypes.func,
  totalMinutes: PropTypes.number,
  activeDaysShort: PropTypes.string,
};

export default memo(AverageSessionsChart);

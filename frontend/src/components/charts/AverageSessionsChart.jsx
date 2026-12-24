import DayPicker from "./DayPicker";
import React, { memo } from "react";
import PropTypes from "prop-types";
import { Line, LineChart, ReferenceDot, ResponsiveContainer, XAxis, YAxis } from "recharts";
import { DAY_FULL_LABELS, formatMeasure, sessionCoverage, WEEKDAYS } from "../../models/dashboardInsights";

function toChartData(sessions) {
  return sessions.map((session, index) => ({
    dayIndex: index,
    weekday: WEEKDAYS[session.day - 1],
    sessionLength: Number(session?.sessionLength ?? 0),
  }));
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
  // Joining Monday directly to Friday suggests a trend through unreported
  // days. Use separate observations when the weekday series has gaps.
  const disconnected = safeSessions.at(-1).day - safeSessions[0].day + 1 !== chartData.length;
  const maxIdx = chartData.length - 1;
  const resolvedDayIndex =
    Number.isInteger(activeDayIndex) && activeDayIndex >= 0 && activeDayIndex <= maxIdx
      ? activeDayIndex
      : maxIdx;
  const activeSession = activeDayIndex === -1 ? null : chartData[resolvedDayIndex];
  const dayPercentLeft = ((resolvedDayIndex + 0.5) / chartData.length) * 100;

  const computedTotal =
    totalMinutes !== null
      ? totalMinutes
      : chartData.reduce((sum, item) => sum + item.sessionLength, 0);
  const computedDaysShort =
    activeDaysShort ||
    `${chartData.filter((item) => item.sessionLength > 0).length}/${chartData.length} j`;

  function handleMouseMove(chartState) {
    const idx = Number(chartState?.activeTooltipIndex);
    if (
      chartState?.isTooltipActive &&
      Number.isInteger(idx) &&
      idx >= 0 &&
      idx < chartData.length &&
      (!activeSession || idx !== resolvedDayIndex)
    ) {
      onSelectDay?.(idx);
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
            {disconnected
              ? "Chaque point représente un jour renseigné. Les jours manquants sont omis."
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
                stroke={disconnected ? "none" : "#ffffff"}
                strokeOpacity={0.95}
                strokeWidth={2.5}
                dot={disconnected || chartData.length === 1 ? { r: 3, fill: "white" } : false}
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
          selected={activeSession ? resolvedDayIndex : -1}
          onSelect={onSelectDay}
          days={safeSessions.map((row, index) => ({
            key: row.day,
            name: `${chartData[index].weekday} · ${formatMeasure(row.sessionLength)} min`,
            text: chartData[index].weekday.slice(0, 2),
          }))}
        />
        <div className="sessions-foot tabular">
          <span data-testid="sessions-day-readout">
            {activeSession
              ? `${DAY_FULL_LABELS[safeSessions[resolvedDayIndex].day - 1] ?? "—"} : ${formatMeasure(activeSession.sessionLength)} min`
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

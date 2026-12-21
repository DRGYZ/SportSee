import DayPicker from "./DayPicker";
import React, { memo } from "react";
import PropTypes from "prop-types";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { activityWeekday, formatActivityWeekday, formatMeasure, WEEKDAYS } from "../../models/dashboardInsights";

const PAGE_SIZE = 7;

function toChartData(sessions) {
  return sessions.map((session, index) => ({
    dayLabel: String(index + 1),
    date: session.day.slice(5).split("-").reverse().join("/"),
    weekday: formatActivityWeekday(session?.day),
    kilogram: Number(session?.kilogram ?? 0),
    calories: Number(session?.calories ?? 0),
  }));
}

function getKilogramScale(chartData) {
  const kilograms = chartData
    .map((session) => Number(session?.kilogram ?? 0))
    .filter((value) => Number.isFinite(value));

  if (kilograms.length === 0) {
    return {
      domain: [0, 3],
      ticks: [0, 1, 2, 3],
    };
  }

  const minValue = Math.min(...kilograms);
  const maxValue = Math.max(...kilograms);
  const startTick = Math.floor(minValue) - 1;
  const endTick = Math.ceil(maxValue) + 1;
  const middleTick = Math.round((startTick + endTick) / 2);
  const ticks = [startTick, middleTick, endTick].filter(
    (value, index, values) => values.indexOf(value) === index,
  );

  return {
    domain: [ticks[0], ticks[ticks.length - 1]],
    ticks,
  };
}

function ActivityTooltip({ active, payload }) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const kilogramValue = payload.find((item) => item.dataKey === "kilogram")?.value;
  const caloriesValue = payload.find((item) => item.dataKey === "calories")?.value ?? 0;

  return (
    <div className="activity-tooltip" aria-hidden="true">
      <p>{`${formatMeasure(kilogramValue)} kg`}</p>
      <p>{`${formatMeasure(caloriesValue)} kcal`}</p>
    </div>
  );
}

ActivityTooltip.propTypes = {
  active: PropTypes.bool,
  payload: PropTypes.arrayOf(PropTypes.shape({ dataKey: PropTypes.string, value: PropTypes.number })),
};

function ActivityChart({ firstName, sessions = [], averageMinutes, activeDayIndex = null, onSelectDay = null }) {
  const safeSessions = Array.isArray(sessions) ? sessions : [];
  if (safeSessions.length === 0) {
    return <p className="activity-chart-empty">Aucune donnée d’activité disponible.</p>;
  }

  const chartData = toChartData(safeSessions);
  const repeated = new Set(chartData.map(row => row.weekday)).size < chartData.length;
  const kilogramScale = getKilogramScale(chartData);
  const maxDayIndex = chartData.length - 1;
  const resolvedDayIndex =
    Number.isInteger(activeDayIndex) && activeDayIndex >= -1 && activeDayIndex <= maxDayIndex
      ? activeDayIndex
      : maxDayIndex;
  const activePoint = chartData[resolvedDayIndex];
  const page = Math.floor(Math.max(0, resolvedDayIndex) / PAGE_SIZE);
  const offset = page * PAGE_SIZE;
  const visible = chartData.slice(offset, offset + PAGE_SIZE);
  const pages = Math.ceil(chartData.length / PAGE_SIZE);
  // A change of page must not change the visual scale of a measurement.
  const calorieCeiling = Math.max(1, ...chartData.map(row => row.calories));
  function handleChartPointer(chartState) {
    const idx = Number(chartState?.activeTooltipIndex);
    if (
      chartState?.isTooltipActive &&
      Number.isInteger(idx) &&
      idx >= 0 &&
      idx < visible.length &&
      offset + idx !== resolvedDayIndex
    ) {
      onSelectDay?.(offset + idx);
    }
  }

  return (
    <div className="activity-chart">
      <div className="activity-chart-header">
        <div>
          <p className="panel-kicker">01 · {firstName} · Poids et calories</p>
          <h2 className="activity-chart-title panel-title">Activité quotidienne</h2>
          <p className="chart-adds">
            Sélectionnez une date pour retrouver le même jour sur la courbe des sessions.
          </p>
        </div>

        <div className="activity-header-right">
          <div className="activity-legend-list" aria-hidden="true">
            <span className="activity-legend-item">
              <span className="activity-legend-dot activity-legend-kg" />
              Poids (kg)
            </span>
            <span className="activity-legend-item">
              <span className="activity-legend-dot activity-legend-kcal" />
              Calories brûlées (0–{formatMeasure(calorieCeiling)} kcal)
            </span>
          </div>

          <div className="activity-scrubber-row">
            {pages > 1 && (
              <label className="activity-period">Relevés
                <select value={page} onChange={event => onSelectDay(Number(event.target.value) * PAGE_SIZE)}>
                  {Array.from({ length: pages }, (_, index) => {
                    const start = index * PAGE_SIZE;
                    const end = Math.min(start + PAGE_SIZE, chartData.length) - 1;
                    const date = i => safeSessions[i].day.split("-").reverse().join("/");
                    return (
                      <option key={start} value={index}>
                        {date(start)}{end !== start && ` – ${date(end)}`}
                      </option>
                    );
                  })}
                </select>
              </label>
            )}
            <DayPicker
              pageSize={PAGE_SIZE}
              className={repeated ? "day-scrubber-group dated-days" : "day-scrubber-group"}
              label="Inspecter un jour avec les flèches gauche et droite"
              selected={resolvedDayIndex}
              onSelect={onSelectDay}
              days={chartData.map((entry, idx) => ({
                key: safeSessions[idx].day,
                name: `${WEEKDAYS[activityWeekday(safeSessions[idx].day) - 1]} ${safeSessions[idx].day.split("-").reverse().join("/")} · ${formatMeasure(entry.kilogram)} kg · ${formatMeasure(entry.calories)} kcal`,
                text: repeated ? entry.date : entry.weekday.slice(0, 3),
              }))}
            />
          </div>
        </div>
      </div>

      <div className="day-summary tabular" data-testid="activity-inspect-pill" role="status">
        {activePoint ? (
          <>
            <strong>{activePoint.weekday} {String(safeSessions[resolvedDayIndex].day).split("-").reverse().join("/")}</strong>
            <span>{formatMeasure(activePoint.kilogram)} kg · {formatMeasure(activePoint.calories)} kcal</span>
            <span>Durée moyenne ce jour de la semaine <b>{averageMinutes == null ? "—" : `${formatMeasure(averageMinutes)} min`}</b></span>
          </>
        ) : "Aucun relevé d’activité pour le jour sélectionné."}
      </div>
      <div className="activity-chart-content">
        <ResponsiveContainer width="100%" height={224}>
          <BarChart
            data={visible}
            barGap={8}
            barCategoryGap="28%"
            margin={{ top: 16, right: 0, left: 2, bottom: 4 }}
            onMouseMove={handleChartPointer}
            onClick={handleChartPointer}
          >
            {activePoint && <ReferenceArea
              yAxisId="kg"
              x1={activePoint.dayLabel}
              x2={activePoint.dayLabel}
              fill="#E11D24"
              fillOpacity={0.07}
              stroke="none"
            />}
            <CartesianGrid stroke="#ECEAE3" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="dayLabel"
              interval={0}
              tickFormatter={value => {
                const row = chartData[Number(value) - 1];
                return repeated ? row.date : row.weekday.slice(0, 3);
              }}
              tickLine={false}
              axisLine={false}
              tick={{ fill: "#596272", fontSize: repeated ? 11 : 12, fontWeight: repeated ? 400 : 600 }}
            />
            <YAxis
              yAxisId="kg"
              orientation="right"
              width={38}
              axisLine={false}
              tickLine={false}
              tick={{ fill: "#596272", fontSize: 12 }}
              allowDecimals={false}
              ticks={kilogramScale.ticks}
              domain={kilogramScale.domain}
            />
            <YAxis yAxisId="kcal" domain={[0, calorieCeiling]} hide />
            <Tooltip content={<ActivityTooltip />} cursor={{ fill: "rgba(17, 19, 23, 0.05)" }} />
            <Bar
              yAxisId="kg"
              dataKey="kilogram"
              name="kilogram"
              className="mass-bars"
              fill="#111317"
              radius={[5, 5, 0, 0]}
              barSize={8}
              isAnimationActive={false}
            />
            <Bar
              yAxisId="kcal"
              dataKey="calories"
              name="calories"
              className="energy-bars"
              fill="#E11D24"
              radius={[5, 5, 0, 0]}
              barSize={8}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

ActivityChart.propTypes = {
  firstName: PropTypes.string.isRequired,
  averageMinutes: PropTypes.number,
  sessions: PropTypes.arrayOf(
    PropTypes.shape({
      day: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
      kilogram: PropTypes.number,
      calories: PropTypes.number,
    }),
  ),
  activeDayIndex: PropTypes.number,
  onSelectDay: PropTypes.func,
};

export default memo(ActivityChart);

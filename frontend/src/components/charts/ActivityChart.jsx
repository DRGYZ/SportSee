import DayPicker from "./DayPicker";
import React, { memo, useImperativeHandle, useMemo, useRef, useState } from "react";
import PropTypes from "prop-types";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { ACTIVITY_PAGE_SIZE as PAGE_SIZE, activityDifference, activitySpan, activityWeekday, formatActivityWeekday, formatMeasure, WEEKDAYS } from "../../models/dashboardInsights";

// Four letters fit under a bar pair at a 320px viewport. Accessible names
// retain the weekday and full date even across a year boundary.
const MONTHS = ["janv", "févr", "mars", "avr", "mai", "juin", "juil", "août", "sept", "oct", "nov", "déc"];

// The series and its scale are independent of pointer and keyboard selection.
function prepareActivity(sessions) {
  if (!Array.isArray(sessions) || !sessions.length) return null;
  const chartData = sessions.map((session, index) => ({
    dayLabel: String(index + 1),
    fullDate: session.day.split("-").reverse().join("/"),
    date: session.day.slice(8) + " " + MONTHS[Number(session.day.slice(5, 7)) - 1],
    weekday: formatActivityWeekday(session?.day),
    kilogram: Number(session?.kilogram ?? 0),
    calories: Number(session?.calories ?? 0),
  }));
  const dated = chartData.length > PAGE_SIZE || activitySpan(sessions) > chartData.length;
  const days = chartData.map((entry, idx) => ({
    key: sessions[idx].day,
    name: `${WEEKDAYS[activityWeekday(sessions[idx].day) - 1]} ${entry.fullDate} · ${formatMeasure(entry.kilogram)} kg · ${formatMeasure(entry.calories)} kcal`,
    text: dated ? entry.date : entry.weekday.slice(0, 3),
  }));
  const ranges = Array.from({ length: Math.ceil(days.length / PAGE_SIZE) }, (_, index) => {
    const start = index * PAGE_SIZE;
    const end = Math.min(start + PAGE_SIZE, days.length) - 1;
    return chartData[start].fullDate + (end === start ? "" : " – " + chartData[end].fullDate);
  });

  return {
    chartData, dated, days, ranges,
    kilogramScale: getKilogramScale(chartData),
    // Keep fractional observations exact and axis labels short on narrow screens.
    calorieCeiling: 2 * Math.ceil(chartData.reduce((max, row) => Math.max(max, row.calories), 1) / 2),
  };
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
  const middleTick = (startTick + endTick) / 2;
  const ticks = [startTick, middleTick, endTick].filter(
    (value, index, values) => values.indexOf(value) === index,
  );

  return {
    domain: [ticks[0], ticks[ticks.length - 1]],
    ticks,
  };
}

function ActivityTooltip({ active, payload, label, selected }) {
  // Hover can outlive a change of day made with the keyboard.
  if (!active || label !== selected || !payload?.length) {
    return null;
  }

  return (
    <div className="activity-tooltip" aria-hidden="true">
      {payload.map(({ dataKey, value }) => (
        <p key={dataKey}>{formatMeasure(value)} {dataKey === "kilogram" ? "kg" : "kcal"}</p>
      ))}
    </div>
  );
}

ActivityTooltip.propTypes = {
  active: PropTypes.bool,
  label: PropTypes.string,
  selected: PropTypes.string,
  payload: PropTypes.arrayOf(PropTypes.shape({ dataKey: PropTypes.string, value: PropTypes.number })),
};

function ActivityChart({ ref, firstName, sessions = [], averageMinutes, activeDayIndex = null, onSelectDay = null, onReportRange }) {
  const chart = useRef(null);
  const [metric, setMetric] = useState("both");
  const [pinnedIndex, setPinnedIndex] = useState(null);
  const [wide, setWide] = useState(false);
  const dual = wide && metric === "both";
  const leftAxis = dual ? 72 : 0;
  const rightAxis = dual ? 72 : 38;
  const series = useMemo(() => prepareActivity(sessions), [sessions]);
  // The report uses the same chronological indices. Keep the chosen unit
  // and focus the end date after its week has mounted.
  useImperativeHandle(ref, () => ({
    inspectRange(first, last) {
      setPinnedIndex(first === last ? null : first);
      onSelectDay(last);
      const source = document.activeElement;
      requestAnimationFrame(() => {
        if (document.activeElement !== source) return;
        const day = chart.current?.querySelector('.day-scrub-btn[tabindex="0"]');
        day?.focus({ preventScroll: true });
        day?.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
      });
    },
  }), [onSelectDay]);

  if (!series) {
    return <p className="activity-chart-empty">Aucune donnée d’activité disponible.</p>;
  }

  const { chartData, dated, days, ranges, kilogramScale, calorieCeiling } = series;
  const maxDayIndex = chartData.length - 1;
  const resolvedDayIndex =
    Number.isInteger(activeDayIndex) && activeDayIndex >= -1 && activeDayIndex <= maxDayIndex
      ? activeDayIndex
      : maxDayIndex;
  const activePoint = chartData[resolvedDayIndex];
  const pinned = chartData[pinnedIndex];
  // A single guide on two independent scales would imply a false equivalence.
  const reference = pinned && metric !== "both"
    ? (metric === "kg" ? pinned.kilogram : pinned.calories)
    : null;
  const page = Math.floor(Math.max(0, resolvedDayIndex) / PAGE_SIZE);
  const offset = page * PAGE_SIZE;
  const visible = chartData.slice(offset, offset + PAGE_SIZE);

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
    <div ref={chart} className="activity-chart">
      <div className="activity-chart-header">
        <div>
          <p className="panel-kicker">01 · {firstName} · Poids et calories</p>
          <h2 className="activity-chart-title panel-title">Activité quotidienne</h2>
          <p className="chart-adds">
            Choisissez un jour sous les barres pour le suivre sur les deux graphiques.
          </p>
        </div>

        <div className="activity-header-right">
          <div className="activity-legend-list" role="group" aria-label="Mesures du graphique">
            <button type="button" aria-pressed={metric === "both"} onClick={() => setMetric("both")}>
              Les deux
            </button>
            <button type="button" aria-pressed={metric === "kg"} onClick={() => setMetric("kg")}>
              <span className="activity-legend-dot activity-legend-kg" /> Poids<span className="legend-unit"> (kg)</span>
            </button>
            <button type="button" aria-pressed={metric === "kcal"} onClick={() => setMetric("kcal")}>
              <span className="activity-legend-dot activity-legend-kcal" /> Calories<span className="legend-unit"> (kcal)</span>
            </button>
          </div>
          <div className="activity-scale tabular">
            {metric !== "kcal" && <span>Poids · {kilogramScale.domain.join("–")} kg</span>}
            {metric !== "kg" && <span>Calories · 0–{formatMeasure(calorieCeiling)} kcal</span>}
            {reference !== null && (
              <span className={"activity-reference reference-" + metric}>
                {pinned.fullDate} · {formatMeasure(reference)} {metric}
              </span>
            )}
          </div>
          {ranges.length > 1 && (
            <label className="activity-period">Relevés
              <select value={page} onChange={event => onSelectDay(Number(event.target.value) * PAGE_SIZE)}>
                {ranges.map((range, index) => (
                  <option key={range} value={index}>{range}</option>
                ))}
              </select>
            </label>
          )}
        </div>
      </div>

      <div className="activity-plot">
        <div className="activity-chart-content">
          <ResponsiveContainer width="100%" height="100%" onResize={width => setWide(width >= 500)}>
            <BarChart
              data={visible}
              barGap={8}
              barCategoryGap="28%"
              margin={{ top: 16, right: 0, left: 2, bottom: 10 }}
              onMouseMove={handleChartPointer}
              onClick={handleChartPointer}
            >
              {activePoint && <ReferenceArea
                yAxisId={metric === "kcal" ? "kcal" : "kg"}
                x1={activePoint.dayLabel}
                x2={activePoint.dayLabel}
                fill="#E11D24"
                fillOpacity={0.07}
                stroke="none"
              />}
              <CartesianGrid stroke="#ECEAE3" strokeDasharray="3 3" vertical={false} />
              {/* The date buttons below form the horizontal axis, including
                  on phones where a second row of dates would misalign. */}
              <XAxis dataKey="dayLabel" hide />
              <YAxis
                yAxisId="kg"
                orientation={dual ? "left" : "right"}
                width={dual ? leftAxis : metric === "kcal" ? 0 : rightAxis}
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#596272", fontSize: 12 }}
                tickFormatter={value => dual ? formatMeasure(value) + " kg" : formatMeasure(value)}
                hide={metric === "kcal"}
                ticks={kilogramScale.ticks}
                domain={kilogramScale.domain}
              />
              <YAxis
                yAxisId="kcal"
                orientation="right"
                width={dual || metric === "kcal" ? rightAxis : 0}
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#B91C1C", fontSize: 12 }}
                ticks={[0, calorieCeiling / 2, calorieCeiling]}
                tickFormatter={value => dual ? formatMeasure(value) + " kcal" : formatMeasure(value)}
                domain={[0, calorieCeiling]}
                hide={!dual && metric !== "kcal"}
              />
              <Tooltip content={<ActivityTooltip selected={activePoint?.dayLabel} />} cursor={false} />
              <Bar
                yAxisId="kg"
                hide={metric === "kcal"}
                dataKey="kilogram"
                name="kilogram"
                className="mass-bars"
                fill="#111317"
                radius={[5, 5, 0, 0]}
                barSize={metric === "both" ? 8 : 16}
                isAnimationActive={false}
              />
              <Bar
                yAxisId="kcal"
                hide={metric === "kg"}
                dataKey="calories"
                name="calories"
                className="energy-bars"
                fill="#E11D24"
                radius={[5, 5, 0, 0]}
                barSize={metric === "both" ? 8 : 16}
                isAnimationActive={false}
              />
              {reference !== null && (
                <ReferenceLine className="pinned-level" yAxisId={metric} y={reference}
                  stroke={metric === "kg" ? "#111317" : "#B91C1C"}
                  strokeWidth={2} strokeDasharray="6 4" />
              )}
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="activity-scrubber-row" style={{ paddingLeft: leftAxis + 2, paddingRight: rightAxis }}>
          <DayPicker
            pageSize={PAGE_SIZE}
            className={dated ? "day-scrubber-group dated-days" : "day-scrubber-group"}
            label="Inspecter un jour avec les flèches gauche et droite"
            selected={resolvedDayIndex}
            pinned={pinnedIndex}
            onSelect={onSelectDay}
            days={days}
          />
        </div>
      </div>
      <div className="day-summary tabular" data-testid="activity-inspect-pill" role="status">
        {activePoint ? (
          <>
            <strong>{activePoint.weekday} {activePoint.fullDate}</strong>
            <span>{formatMeasure(activePoint.kilogram)} kg · {formatMeasure(activePoint.calories)} kcal</span>
            <span>Durée moyenne ce jour de la semaine <b>{averageMinutes == null ? "—" : `${formatMeasure(averageMinutes)} min`}</b></span>
          </>
        ) : "Aucun relevé d’activité pour le jour sélectionné."}
        {pinned && activePoint && (
          <span className="activity-difference">
            {pinned === activePoint ? "Choisissez un autre jour pour voir les écarts." : (
              <>
                <span>Le {pinned.fullDate} · {formatMeasure(pinned.kilogram)} kg · {formatMeasure(pinned.calories)} kcal</span>
                <b>Écart · {activityDifference(pinned, activePoint)}</b>
              </>
            )}
          </span>
        )}
      </div>
      {chartData.length > 1 && (
        <div className="activity-actions">
          <button type="button" className="activity-pin" disabled={!activePoint && !pinned}
            onClick={event => {
              setPinnedIndex(pinned ? null : resolvedDayIndex);
              if (!pinned) {
                event.currentTarget.closest(".activity-chart").querySelector('.day-scrub-btn[tabindex="0"]').focus();
              }
            }}>
            {pinned ? "Détacher le " + pinned.fullDate : "Épingler ce jour pour comparer"}
          </button>
          {pinned && activePoint && pinned !== activePoint && (
            <button type="button" className="activity-report"
              onClick={() => onReportRange(pinnedIndex, resolvedDayIndex)}>
              Voir le bilan entre ces dates ↓
            </button>
          )}
        </div>
      )}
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
  onReportRange: PropTypes.func.isRequired,
};

export default memo(ActivityChart);

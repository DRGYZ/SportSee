import React, { memo } from "react";
import PropTypes from "prop-types";
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
} from "recharts";
import { formatMeasure, performanceScale, PERFORMANCE_DISPLAY_ORDER, sortPerformanceCategories } from "../../models/dashboardInsights";
import { axisKey } from "../../models/performanceAdapter";

function PerformanceRadar({ firstName, axis, categories = [], topLabel = "", lowLabel = "" }) {
  const chartData = sortPerformanceCategories(categories);
  const [radius, setRadius] = React.useState(58);

  if (chartData.length === 0) {
    return <p className="performance-radar-empty">Aucune donnée de performance disponible.</p>;
  }

  const maximum = performanceScale(chartData.reduce((high, item) => Math.max(high, item.value), 0));
  const scale = <p className="chart-adds perf-adds">Échelle de 0 à {formatMeasure(maximum)} pts</p>;
  const selected = axis === undefined ? null : chartData.find(item => axisKey(item.labelFr) === axisKey(axis));
  const notice = axis !== undefined && (
    <p className="axis-notice tabular">
      {selected ? <>{selected.labelFr} · {formatMeasure(selected.value)} pts</> : "Cette qualité n’est pas disponible sur ce profil."}
    </p>
  );

  // Label slots are sized for SportSee's axes. Custom API names can
  // exceed those slots even when short, so let them wrap in a bar list.
  if (chartData.length < 3 || chartData.some(item =>
    !PERFORMANCE_DISPLAY_ORDER.includes(item.labelFr) || formatMeasure(item.value).length > 6)) {
    return (
      <div className="performance-radar-panel">
        <p className="panel-kicker perf-kicker">03 · {firstName}</p>
        <h2 className="panel-title perf-title">Profil de performance</h2>
        {scale}
        {notice}
        <dl className="performance-list tabular">
          {chartData.map(({ labelFr, value }) => (
            <div key={labelFr} data-selected={labelFr === selected?.labelFr || undefined}>
              <dt>{labelFr}</dt>
              <dd>{formatMeasure(value)}</dd>
              <span aria-hidden="true" style={{ width: `${100 * value / maximum}%` }} />
            </div>
          ))}
        </dl>
      </div>
    );
  }

  // Reserve a full line between a vertical axis tip and its score.
  // An odd number of axes has a top label but no centred bottom label.
  function scoreTick({ x, y, textAnchor, index }) {
    const row = chartData[index];
    const top = textAnchor === "middle" ? (index === 0 ? y - 11 : y + 9) : y - 3;
    return (
      <text data-selected={row === selected || undefined} x={x} y={top} textAnchor={textAnchor} fill="#CBD5E1" fontSize={11} fontWeight={600}>
        {row.labelFr}
        <tspan className="tabular" x={x} dy={15} fontSize={13} fontWeight={700} fill="#fff">
          {formatMeasure(row.value)}
        </tspan>
      </text>
    );
  }

  return (
    <div className="performance-radar-panel">
      <div>
        <p className="panel-kicker perf-kicker">03 · {firstName} · {chartData.length} qualités</p>
        <h2 className="panel-title perf-title">Profil de performance</h2>
        {scale}
        {notice}
      </div>

      <div className="performance-radar-chart" role="img"
        aria-label={chartData.map(item => item.labelFr + " " + formatMeasure(item.value)).join(", ")}>
        <ResponsiveContainer width="100%" height={192}
          onResize={width => setRadius(Math.max(28, Math.min(58, width / 2 - 60)))}>
          <RadarChart
            data={chartData}
            cx="50%"
            cy="50%"
            outerRadius={radius}
            accessibilityLayer={false}
            startAngle={90}
            endAngle={-270}
          >
            <PolarGrid radialLines={false} stroke="rgba(255,255,255,0.18)" />
            <PolarRadiusAxis domain={[0, maximum]} tickCount={6} axisLine={false} tick={false} />
            <PolarAngleAxis
              dataKey="labelFr"
              tickLine={false}
              tick={scoreTick}
            />
            <Radar
              dataKey="value"
              fill="#E11D24"
              fillOpacity={0.62}
              dot={{ r: 2.5, fill: "#fff", stroke: "#E11D24", strokeWidth: 1.5 }}
              stroke="#FF3B30"
              strokeWidth={2}
              isAnimationActive={false}
            />
          </RadarChart>
        </ResponsiveContainer>
      </div>

      <div className="radar-foot tabular">
        <span>{topLabel}</span>
        {lowLabel && <span>{lowLabel}</span>}
      </div>
    </div>
  );
}

PerformanceRadar.propTypes = {
  firstName: PropTypes.string.isRequired,
  axis: PropTypes.string,
  categories: PropTypes.arrayOf(
    PropTypes.shape({
      labelFr: PropTypes.string,
      value: PropTypes.number,
    }),
  ),
  topLabel: PropTypes.string,
  lowLabel: PropTypes.string,
};

export default memo(PerformanceRadar);

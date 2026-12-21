import React, { memo } from "react";
import PropTypes from "prop-types";
import {
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
} from "recharts";
import { formatMeasure, sortPerformanceCategories } from "../../models/dashboardInsights";

function PerformanceRadar({ firstName, categories = [], topLabel = "", lowLabel = "" }) {
  const chartData = sortPerformanceCategories(categories);

  if (chartData.length === 0) {
    return <p className="performance-radar-empty">Aucune donnée de performance disponible.</p>;
  }

  // One or two points cannot form a radar polygon. A list also keeps
  // additional API categories and longer labels readable on small screens.
  if (chartData.length < 3 || chartData.length > 6 || chartData.some(item => item.labelFr.length > 10)) {
    const maximum = Math.max(1, ...chartData.map(item => item.value));
    return (
      <div className="performance-radar-panel">
        <p className="panel-kicker perf-kicker">03 · {firstName}</p>
        <h2 className="panel-title perf-title">Profil de performance</h2>
        <dl className="performance-list tabular">
          {chartData.map(({ labelFr, value }) => (
            <div key={labelFr}>
              <dt>{labelFr}</dt>
              <dd>{formatMeasure(value)}</dd>
              <span aria-hidden="true" style={{ width: `${100 * value / maximum}%` }} />
            </div>
          ))}
        </dl>
      </div>
    );
  }

  return (
    <div className="performance-radar-panel">
      <div>
        <p className="panel-kicker perf-kicker">03 · {firstName} · {chartData.length} qualités</p>
        <h2 className="panel-title perf-title">Profil de performance</h2>
        <p className="chart-adds perf-adds">
          Plus un point est éloigné du centre, plus le score est élevé.
        </p>
      </div>

      <div className="performance-radar-chart">
        <ResponsiveContainer width="100%" height={192}>
          <RadarChart
            data={chartData}
            cx="50%"
            cy="52%"
            outerRadius="63%"
            startAngle={90}
            endAngle={-270}
          >
            <PolarGrid radialLines={false} stroke="rgba(255,255,255,0.18)" />
            <PolarAngleAxis
              dataKey="labelFr"
              tickLine={false}
              tick={{ fontSize: 11, fill: "#E2E8F0", fontWeight: 600 }}
            />
            <Radar
              dataKey="value"
              fill="#E11D24"
              fillOpacity={0.62}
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

import React, { memo } from "react";
import PropTypes from "prop-types";

const RADIUS = 68;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

function ScoreRadial({ firstName, percent, label, remaining }) {
  const dashOffset = CIRCUMFERENCE * (1 - percent / 100);

  return (
    <div className="score-radial-chart">
      <div>
        <p className="panel-kicker">04 · {firstName} · Cap du jour</p>
        <h2 className="score-radial-title panel-title">Score d’objectif</h2>
        <p className="chart-adds">
          L’anneau indique la part de votre objectif atteinte aujourd’hui.
        </p>
      </div>

      <div className="score-radial-content">
        <svg
          className="score-radial-svg"
          width="158"
          height="158"
          viewBox="0 0 180 180"
          role="img"
          aria-label={`Score d'objectif : ${label}% réalisé`}
        >
          <circle cx="90" cy="90" r={RADIUS} fill="none" stroke="#ECEAE3" strokeWidth="13" />
          <circle
            cx="90"
            cy="90"
            r={RADIUS}
            fill="none"
            stroke={percent > 0 ? "#E11D24" : "transparent"}
            strokeWidth="13"
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={dashOffset}
            transform="rotate(-90 90 90)"
          />
        </svg>
        <div className="score-radial-center">
          <p className={`score-radial-percent tabular${label.length > 4 ? " precise" : ""}`}>{`${label}%`}</p>
          <p className="score-radial-label">de votre objectif</p>
        </div>
      </div>

      <div className="score-foot tabular">
        <span>{`${label}% réalisé`}</span>
        <span>{`${remaining}% restant`}</span>
      </div>
    </div>
  );
}

ScoreRadial.propTypes = {
  firstName: PropTypes.string.isRequired,
  percent: PropTypes.number.isRequired,
  label: PropTypes.string.isRequired,
  remaining: PropTypes.string.isRequired,
};

export default memo(ScoreRadial);

import React, { memo, useState } from "react";
import { activityCsv } from "../models/activityCsv";
import { WEEKDAYS, activitySummary, formatMeasure } from "../models/dashboardInsights";

function Measures({ title, rows }) {
  return (
    <table>
      <caption>{title}</caption>
      <tbody>
        {!rows.length && <tr><td colSpan={2}>Aucun relevé</td></tr>}
        {rows.map(([label, value, unit]) => (
          <tr key={label}>
            <th scope="row">{label}</th>
            <td>{formatMeasure(value)}{unit && " " + unit}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// This report stays in the entry bundle so reading, printing and export
// work even when the optional chart bundle cannot be downloaded.
function Readings({ data, scoreLabel, open }) {
  const { sessions } = data.activity;
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(sessions.length - 1);
  const filtered = start !== 0 || end !== sessions.length - 1;
  const activity = filtered ? sessions.slice(start, end + 1) : sessions;
  const suffix = filtered ? `_${activity.at(-1).day}` : "";
  const { sessions: averages } = data.averageSessions;
  const nutrition = data.user.keyData;

  return (
    <details className="page-card readings tabular" open={open}>
      <summary>Consulter les chiffres des graphiques</summary>
      {sessions.length > 1 && (
        <div className="report-range" role="group" aria-label="Période de l’activité quotidienne">
          <strong>Activité à imprimer ou télécharger</strong>
          <div className="report-period">
            <label>Du
              <select value={start} onChange={event => {
                const index = Number(event.target.value);
                setStart(index);
                if (index > end) setEnd(index);
              }}>
                {sessions.map(({ day }, i) => <option key={day} value={i}>{day.split("-").reverse().join("/")}</option>)}
              </select>
            </label>
            <label>Au
              <select value={end} onChange={event => setEnd(Number(event.target.value))}>
                {sessions.slice(start).map(({ day }, i) =>
                  <option key={day} value={start + i}>{day.split("-").reverse().join("/")}</option>)}
              </select>
            </label>
            <button type="button" className="page-link page-link-secondary"
              onClick={() => { setStart(0); setEnd(sessions.length - 1); }}>
              Toute la période
            </button>
          </div>
          <p>Les moyennes par jour, les performances et la nutrition restent inchangées.</p>
        </div>
      )}
      <div className="reading-actions">
        <button type="button" className="page-link page-link-secondary" onClick={() => window.print()}>
          Imprimer le bilan
        </button>
        {activity.length > 0 && (
          <a className="page-link page-link-secondary"
            href={`data:text/csv;charset=utf-8,${encodeURIComponent(activityCsv(activity, averages))}`}
            download={`sportsee-${data.user.id}-${activity[0].day}${suffix}.csv`}>
            Télécharger l’activité (CSV)
          </a>
        )}
      </div>
      <div className="report-heading">
        <h1>SportSee · Bilan individuel</h1>
        <p>Objectif du jour atteint à {scoreLabel} %</p>
      </div>
      <div className="reading-grid">
        <table>
          <caption>Activité quotidienne
            <span className="report-total" role="status">{activitySummary(activity)}</span>
          </caption>
          <thead>
            <tr><th scope="col">Date</th><th scope="col">kg</th><th scope="col">kcal</th></tr>
          </thead>
          <tbody>
            {!activity.length && <tr><td colSpan={3}>Aucun relevé</td></tr>}
            {activity.map(row => (
              <tr key={row.day}>
                <th scope="row"><time dateTime={row.day}>{row.day.split("-").reverse().join("/")}</time></th>
                <td>{formatMeasure(row.kilogram)}</td>
                <td>{formatMeasure(row.calories)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <Measures title="Séances · moyennes par jour"
          rows={averages.map(row => [WEEKDAYS[row.day - 1], row.sessionLength, "min"])} />
        <Measures title="Performances"
          rows={data.performance.categories.map(row => [row.labelFr, row.value])} />
        <Measures title="Nutrition" rows={[
          ["Énergie", nutrition.calorieCount, "kcal"],
          ["Protéines", nutrition.proteinCount, "g"],
          ["Glucides", nutrition.carbohydrateCount, "g"],
          ["Lipides", nutrition.lipidCount, "g"],
        ]} />
      </div>
      <p className="reading-note">Les durées sont des moyennes par jour de semaine.
        Leur somme décrit une semaine type, sans mesurer la durée réelle des séances aux dates affichées.</p>
    </details>
  );
}

export default memo(Readings);

import React, { useEffect, useRef } from "react";
import { Link, useLocation, useOutletContext } from "react-router-dom";
import { formatMonth } from "../models/compareProfiles";
import { comparisonCsv } from "../models/activityCsv";
import { formatMeasure, performanceScale, WEEKDAYS } from "../models/dashboardInsights";
import { measures } from "../models/measures";

const calendarDate = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
});

// Keep native links and Tab order. Vertical moves stay with one athlete
// even when the other profile is the only one with a reading on a date.
function navigateReading(event) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const cell = event.currentTarget.closest("td");
  const row = cell.parentElement;
  const rows = row.parentElement.rows;
  const column = cell.cellIndex;
  let target;
  if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
    const offset = event.key === "ArrowLeft" ? -1 : 1;
    target = row.cells[column + offset]?.querySelector("a");
  } else {
    let index, step;
    switch (event.key) {
      case "Home": index = 0; step = 1; break;
      case "End": index = rows.length - 1; step = -1; break;
      case "ArrowUp": index = row.sectionRowIndex - 1; step = -1; break;
      case "ArrowDown": index = row.sectionRowIndex + 1; step = 1; break;
      default: return;
    }
    for (; rows[index] && !target; index += step) {
      target = rows[index].cells[column].querySelector("a");
    }
  }
  event.preventDefault();
  if (!target) return;
  target.focus({ preventScroll: true });
  // Keep the date and paired bars in view too, unless the row itself
  // would take up most of a short viewport at large text sizes.
  const line = target.closest("tr");
  const visible = line.offsetHeight > window.innerHeight / 2 ? target : line;
  visible.scrollIntoView({ block: "nearest", behavior: "instant" });
}

export default function ProfileComparison({ profiles, numbered, comparison, query }) {
  const labels = profiles.map(({ user }) => numbered ? `Profil ${user.id}` : user.firstName);
  const { params, update, flush } = query;
  const skipTable = useRef(null);
  const csvLink = useRef(null);
  const peakLink = useRef(null);
  const { comparisonReturn } = useOutletContext();
  const { key, state } = useLocation();

  // The comparison mounts after both feeds resolve. Restore the exact
  // measurement on Back unless the visitor has already moved elsewhere.
  useEffect(() => {
    const saved = comparisonReturn.current;
    if (saved?.key !== key || document.activeElement !== document.querySelector("main")) return;
    const link = document.getElementById(saved.id);
    link?.focus({ preventScroll: true });
    link?.scrollIntoView({ block: "center" });
  }, [key, comparisonReturn]);
  const { metric, invalidMeasure, rows, maximum, sharedCount, totals, months, month, peak, monthLabel } = comparison;
  const { unit, title, column, exportLabel } = measures[metric];
  const axes = metric === "performance";
  // Keep the period on this history entry while viewing undated metrics.
  const rememberedMonth = metric === "calories" ? month : state?.comparisonMonth;
  function setMetric(nextMetric, selectedMonth) {
    const period = selectedMonth ?? (nextMetric === "calories" ? rememberedMonth : "");
    const next = new URLSearchParams(params);
    if (nextMetric !== "minutes") next.set("mesure", nextMetric);
    else next.delete("mesure");
    if (period) next.set("mois", period);
    else next.delete("mois");
    const comparisonMonth = nextMetric === "calories" ? period : rememberedMonth;
    update(next, { replace: true, state: { ...state, comparisonMonth } }, selectedMonth !== undefined);
  }
  const requestedMonths = params.getAll("mois");
  const scale = axes ? performanceScale(maximum) : maximum;
  const dated = metric === "calories";
  const longTable = dated && rows.length > 7;
  const coverage = sharedCount === 1 ? "jour commun" : "jours communs";
  return (
    <section className="week-compare" aria-label={axes ? title : dated ? "Comparaison par date" : "Comparaison par jour de semaine"}>
      <div className="report-heading">
        <h1>SportSee · {title}{month && " · " + monthLabel}</h1>
      </div>
      {invalidMeasure && (
        <p className="week-help" role="status">
          Mesure inconnue ou répétée dans le lien. Les durées moyennes sont affichées.
          Choisissez une mesure pour corriger le lien.
        </p>
      )}
      <div className="week-toolbar">
        <h2 className="panel-title">{axes ? "Axe par axe" : "Jour par jour"}</h2>
        <div className="profile-switcher" role="group" aria-label="Mesure">
          {Object.entries(measures).map(([key, { label }]) => (
            <button type="button" className={`profile-tab${metric === key ? " is-active" : ""}`}
              key={key} aria-pressed={metric === key} onClick={() => setMetric(key)}>
              {label}
            </button>
          ))}
        </div>
        {dated && (months.length > 1 || requestedMonths.length > 0) && (
          <label className="comparison-period">Période comparée
            <select value={month} onBlur={flush} onChange={event => setMetric(metric, event.target.value)}>
              <option value="">Toute la période</option>
              {months.map(value => (
                <option key={value} value={value}>{formatMonth(value)}</option>
              ))}
            </select>
          </label>
        )}
        {longTable && (
          <button type="button" ref={skipTable} className="table-jump" onClick={() => csvLink.current.focus()}>
            Aller au CSV et à l’impression ↓
          </button>
        )}
        {longTable && (
          <p className="reading-keys">Sur une valeur, utilisez ↑ ↓ pour suivre un profil, ← → pour changer de profil et Début ou Fin pour rejoindre les extrémités.</p>
        )}
        {dated && requestedMonths.length > 0 && !month && (
          <p role="status">Mois indisponible ou répété. Toute la période est affichée.</p>
        )}
      </div>
      {peak && sharedCount > 1 && (
        <div className="comparison-gap tabular">
          {peak.gap === 0 ? <strong>Valeurs identiques sur les {sharedCount} jours communs.</strong> : (
            <>
              <strong>Plus grand écart · {formatMeasure(peak.gap)} {unit}</strong>
              <span>{peak.first.date ? calendarDate.format(new Date(peak.first.date)) : WEEKDAYS[rows.indexOf(peak.first)]}
                {peak.count > 1 && ` · premier de ${peak.count} jours à égalité`}</span>
              <button type="button" className="table-jump" onClick={() => {
                peakLink.current.focus({ preventScroll: true });
                peakLink.current.scrollIntoView({ block: "center" });
              }}>Voir les deux valeurs ↓</button>
            </>
          )}
        </div>
      )}
      {!rows.length ? <p role="status">{axes ? "Aucun score enregistré." : dated ? "Aucune dépense enregistrée." : "Aucune durée enregistrée."}</p> : (
        <table className={`week-table tabular${longTable ? " long-calendar" : ""}`} data-measure={metric}>
          <caption>
            {axes ? (
              <strong>{sharedCount} {sharedCount === 1 ? "axe commun" : "axes communs"}. </strong>
            ) : sharedCount ? (
              <strong>{dated ? "Total des dépenses" : "Somme des moyennes"} sur {sharedCount} {coverage}. </strong>
            ) : <strong>Aucun jour en commun. </strong>}
            Échelle commune de 0 à {formatMeasure(scale)} {unit}. Un tiret indique une donnée absente.
            <span className="week-help">{axes ? " Ouvrez un score pour le repérer sur le profil." : " Ouvrez une valeur pour la retrouver sur le graphique."}</span>
          </caption>
          <thead><tr>
            <th scope="col">{column}</th>
            {profiles.map(({ user }, index) => <th scope="col" key={user.id}>{labels[index]}</th>)}
          </tr></thead>
          <tbody>
            {rows.map((row, indexInWeek) => (
              <tr key={row.date ?? row.label}>
                <th scope="row">
                  <span>
                    {row.label}
                    {totals && sharedCount > 0 && row.values.includes(null) && !row.values.every(value => value === null) && (
                      <small className="outside-total">Hors total</small>
                    )}
                    {row.date && <time dateTime={row.date}>{calendarDate.format(new Date(row.date))}</time>}
                  </span>
                </th>
                {row.values.map((value, index) => (
                  <td key={profiles[index].user.id}>
                    {value === null ? "—" : (
                      <Link
                        ref={row === peak?.first && index === 0 ? peakLink : undefined}
                        tabIndex={0}
                        className="reading-link"
                        onKeyDown={navigateReading}
                        id={`reading-${profiles[index].user.id}-${row.date ?? encodeURIComponent(row.label)}`}
                        onClick={event => {
                          if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
                          // Blur may just have committed a month before React renders the new key.
                          comparisonReturn.current = { key: window.history.state?.key ?? key, id: event.currentTarget.id };
                        }}
                        to={`/user/${profiles[index].user.id}/#${axes ? "performance:" + encodeURIComponent(row.label) : row.date ? "activity:" + row.date : "sessions:" + (indexInWeek + 1)}`}
                        aria-label={`${formatMeasure(value)} ${unit} · ${labels[index]} · ${row.date || row.label}`}
                      >
                        {formatMeasure(value)} {unit}
                      </Link>
                    )}
                    <span className={value === null ? "week-track is-missing" : "week-track"} aria-hidden="true">
                      <span style={{ width: `${100 * value / scale}%` }} />
                    </span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          {totals && sharedCount > 0 && (
            <tfoot><tr>
              <th scope="row">Total</th>
              {totals.map((total, index) => (
                <td key={profiles[index].user.id}>{formatMeasure(total)} {unit}</td>
              ))}
            </tr></tfoot>
          )}
        </table>
      )}
      {rows.length > 0 && (
        <div className="reading-actions">
          <a ref={csvLink} className="page-link page-link-secondary"
            href={`data:text/csv;charset=utf-8,${encodeURIComponent(comparisonCsv(rows, metric, profiles.map(profile => profile.user.id)))}`}
            download={`sportsee-comparatif-${metric}${month ? "-" + month : ""}.csv`}>
            Télécharger {exportLabel} (CSV)
          </a>
          <button type="button" className="page-link page-link-secondary" onClick={() => window.print()}>
            Imprimer le comparatif
          </button>
          {longTable && (
            <button type="button" className="table-jump" onClick={() => skipTable.current.focus()}>
              Retour au début du tableau ↑
            </button>
          )}
        </div>
      )}
    </section>
  );
}

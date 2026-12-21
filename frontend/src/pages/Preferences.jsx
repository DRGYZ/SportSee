import React, { useEffect, useState } from "react";
import { Link, useOutletContext, useSearchParams } from "react-router-dom";
import { loadDashboard } from "../services/dataProvider";
import { comparisonCsv } from "../models/activityCsv";
import { compareWeek } from "../models/compareWeek";
import { computeDashboardInsights, formatMeasure } from "../models/dashboardInsights";

export function Settings() {
  const { preferences, update, temporary } = useOutletContext();
  return (
    <section className="page-card">
      <title>Réglages · SportSee</title>
      <h1 className="page-title">Réglages</h1>
      <p className="page-subtitle" role="status">
        {temporary ? "Choix temporaires, stockage indisponible." : "Vos choix sont enregistrés dans ce navigateur."}
      </p>
      <label className="view-choice">Profil à l’ouverture et pour les raccourcis
        <select value={preferences.profile} onChange={event => update({ ...preferences, profile: event.target.value })}>
          <option value="12">Karl</option>
          <option value="18">Cecilia</option>
        </select>
      </label>
      <label className="view-choice">
        <input type="checkbox" checked={preferences.tables}
          onChange={event => update({ ...preferences, tables: event.target.checked })} />
        Ouvrir les tableaux de données sous les graphiques
      </label>
      <Link className="page-link" to={`/user/${preferences.profile}`}>Voir mon profil</Link>
    </section>
  );
}

function useMember(id) {
  const [data, setData] = useState(null);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    loadDashboard(id, controller.signal).then(
      result => { if (!controller.signal.aborted) setData(result); },
      () => { if (!controller.signal.aborted) setData(false); },
    );
    return () => controller.abort();
  }, [id, attempt]);

  return { id, data, reload: () => {
    setData(null);
    retry(count => count + 1);
  } };
}

function Member({ id, data, reload }) {
  if (data === false) return <button className="page-link" onClick={reload}>Profil {id} indisponible · Réessayer</button>;
  if (!data) return <p role="status">Chargement du profil {id}…</p>;
  const stats = computeDashboardInsights(data);
  return (
    <article className="profile-tile">
      <h2 className="profile-tile-title">{data.user.firstName}</h2>
      <dl className="member-stats tabular">
        <dt>Objectif du jour</dt><dd>{stats.scoreLabel} %</dd>
        <dt>Jours actifs</dt><dd>{stats.activeDaysLabel}</dd>
        <dt>Semaine type</dt><dd>{stats.totalDays ? `${formatMeasure(stats.sessionTotal)} min` : "—"}</dd>
        <dt>Dépense</dt><dd>{stats.kilograms.length ? `${formatMeasure(stats.burnTotal)} kcal` : "—"}</dd>
      </dl>
      <Link className="page-link" to={`/user/${id}`}>Voir le profil de {data.user.firstName}</Link>
    </article>
  );
}

const calendarDate = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
});

function WeekChart({ profiles }) {
  const [params, setParams] = useSearchParams();
  const metric = params.get("mesure") === "calories" ? "calories" : "minutes";
  function setMetric(nextMetric) {
    const next = new URLSearchParams(params);
    if (nextMetric === "calories") next.set("mesure", "calories");
    else next.delete("mesure");
    setParams(next, { replace: true });
  }
  const unit = metric === "minutes" ? "min" : "kcal";
  const { days, maximum, sharedCount, totals } = compareWeek(profiles, metric);
  const dated = metric === "calories";
  const coverage = sharedCount === 1 ? "jour commun" : "jours communs";
  return (
    <section className="week-compare" aria-label={dated ? "Comparaison par date" : "Comparaison par jour de semaine"}>
      <div className="report-heading">
        <h1>SportSee · {dated ? "Calories brûlées par date" : "Durée moyenne par jour de semaine"}</h1>
      </div>
      <div className="week-toolbar">
        <h2 className="panel-title">Jour par jour</h2>
        <div className="profile-switcher" role="group" aria-label="Mesure">
          {[["minutes", "Durée moyenne"], ["calories", "Calories brûlées"]].map(([key, label]) => (
            <button type="button" className={`profile-tab${metric === key ? " is-active" : ""}`}
              key={key} aria-pressed={metric === key} onClick={() => setMetric(key)}>
              {label}
            </button>
          ))}
        </div>
      </div>
      {!days.length ? <p role="status">Aucune dépense enregistrée.</p> : (
        <table className="week-table tabular">
          <caption>
            {sharedCount ? (
              <strong>{dated ? "Total des dépenses" : "Somme des moyennes"} sur {sharedCount} {coverage}. </strong>
            ) : <strong>Aucun jour en commun. </strong>}
            Échelle commune de 0 à {formatMeasure(maximum)} {unit}. Un tiret indique une donnée absente.
            <span className="week-help"> Ouvrez une valeur pour la retrouver sur le graphique.</span>
          </caption>
          <thead><tr>
            <th scope="col">{metric === "minutes" ? "Jour" : "Date"}</th>
            {profiles.map(({ user }) => <th scope="col" key={user.id}>{user.firstName}</th>)}
          </tr></thead>
          <tbody>
            {days.map((day, row) => (
              <tr key={day.date ?? day.label}>
                <th scope="row">
                  {day.label}
                  {day.date && <time dateTime={day.date}>{calendarDate.format(new Date(day.date))}</time>}
                </th>
                {day.values.map((value, index) => (
                  <td key={profiles[index].user.id}>
                    {value === null ? "—" : (
                      <Link
                        className="reading-link"
                        to={`/user/${profiles[index].user.id}/#${day.date ? "activity:" + day.date : "sessions:" + (row + 1)}`}
                        aria-label={`${formatMeasure(value)} ${unit} · ${profiles[index].user.firstName} · ${day.date || day.label}`}
                      >
                        {formatMeasure(value)} {unit}
                      </Link>
                    )}
                    <span className="week-track" aria-hidden="true">
                      <span style={{ width: `${100 * value / maximum}%` }} />
                    </span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          {sharedCount > 0 && (
            <tfoot><tr>
              <th scope="row">Total</th>
              {totals.map((total, index) => (
                <td key={profiles[index].user.id}>{formatMeasure(total)} {unit}</td>
              ))}
            </tr></tfoot>
          )}
        </table>
      )}
      {days.length > 0 && (
        <div className="reading-actions">
          <a className="page-link page-link-secondary"
            href={`data:text/csv;charset=utf-8,${encodeURIComponent(comparisonCsv(days, metric, profiles.map(profile => profile.user.id)))}`}
            download={`sportsee-comparatif-${metric}.csv`}>
            Télécharger les {dated ? "calories" : "durées"} (CSV)
          </a>
          <button type="button" className="page-link page-link-secondary" onClick={() => window.print()}>
            Imprimer le comparatif
          </button>
        </div>
      )}
    </section>
  );
}

export function Community() {
  const first = useMember("12");
  const second = useMember("18");
  return (
    <section className="page-card">
      <title>Communauté · SportSee</title>
      <p className="page-kicker">Communauté</p>
      <h1 className="page-title">La semaine des athlètes</h1>
      <p className="page-subtitle">Comparez les durées moyennes par jour de semaine et les calories brûlées à chaque date.</p>
      {first.data && second.data && <WeekChart profiles={[first.data, second.data]} />}
      <div className="profile-picker"><Member {...first} /><Member {...second} /></div>
    </section>
  );
}

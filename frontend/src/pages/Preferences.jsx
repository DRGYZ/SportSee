import { measures } from "../models/measures";
import React, { useEffect, useRef, useState } from "react";
import { Link, useLocation, useOutletContext, useSearchParams } from "react-router-dom";
import { loadDashboard } from "../services/dataProvider";
import { comparisonCsv } from "../models/activityCsv";
import { compareProfiles } from "../models/compareProfiles";
import { computeDashboardInsights, formatMeasure, performanceScale, WEEKDAYS } from "../models/dashboardInsights";

import Jersey from "../components/Jersey";
import { AVAILABLE_USERS } from "../models/profiles";

export function Settings() {
  const { preferences, update, temporary, automaticLight } = useOutletContext();
  return (
    <section className="page-card settings">
      <title>Réglages · SportSee</title>
      <h1 className="page-title">Réglages</h1>
      <p className="page-subtitle" role="status">
        {temporary ? "Choix temporaires, stockage indisponible." : "Vos choix sont enregistrés dans ce navigateur."}
      </p>
      <label className="profile-choice">
        <Jersey number={preferences.profile} />
        <span>Profil par défaut</span>
        <select value={preferences.profile} onChange={event => update({ profile: event.target.value })}>
          {AVAILABLE_USERS.map(user => (
            <option key={user.id} value={user.id}>{user.name}</option>
          ))}
        </select>
      </label>
      <h2>Affichage du bilan</h2>
      <label className="view-choice">
        <input type="checkbox" checked={preferences.tables}
          onChange={event => update({ tables: event.target.checked })} />
        <span>Ouvrir les tableaux
          <small>Afficher les données sous les graphiques dès l’ouverture.</small>
        </span>
      </label>
      <label className="view-choice">
        <input id="light-mode" aria-describedby="light-source" type="checkbox" checked={preferences.light}
          onChange={event => update({ light: event.target.checked })} />
        <span>Mode léger
          <small>Afficher les tableaux seuls. Charger les graphiques sur demande.</small>
        </span>
      </label>
      <div className="light-source">
        <p id="light-source" role="status">{automaticLight
          ? `Choix automatique · Économie de données ${preferences.light ? "activée" : "non signalée"} par le navigateur.`
          : "Choix manuel"}</p>
        <button type="button" hidden={automaticLight} onClick={() => {
          document.getElementById("light-mode").focus();
          update({ light: undefined });
        }}>
          Suivre le navigateur
        </button>
      </div>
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
  if (data === false) return (
    <button className="page-link" type="button" onClick={event => {
      // The comparison appears above both profiles when the retry succeeds.
      event.currentTarget.closest("main")?.focus();
      reload();
    }}>Profil {id} indisponible · Réessayer</button>
  );
  if (!data) return <p role="status">Chargement du profil {id}…</p>;
  const stats = computeDashboardInsights(data);
  return (
    <article className="profile-tile">
      <h2 className="profile-tile-title">{data.user.firstName}</h2>
      <dl className="member-stats tabular">
        <dt>Objectif du jour</dt><dd>{stats.scoreLabel} %</dd>
        <dt>Jours actifs</dt><dd>{stats.activeDaysLabel}</dd>
        <dt>{stats.totalDays ? stats.coverage : 'Durées'}</dt><dd>{stats.totalDays ? `${formatMeasure(stats.sessionTotal)} min` : "—"}</dd>
        <dt>Dépense{stats.kilograms.length > 0 && ` · ${stats.kilograms.length} j`}</dt><dd>{stats.kilograms.length ? `${formatMeasure(stats.burnTotal)} kcal` : "—"}</dd>
      </dl>
      <Link className="page-link" to={`/user/${id}`}>Voir le profil de {data.user.firstName}</Link>
    </article>
  );
}

const calendarDate = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
});

const monthName = new Intl.DateTimeFormat("fr-FR", {
  month: "long", year: "numeric", timeZone: "UTC",
});

function ProfileComparison({ profiles }) {
  const [params, setParams] = useSearchParams();
  const skipTable = useRef(null);
  const csvLink = useRef(null);
  const peakLink = useRef(null);
  const { comparisonReturn } = useOutletContext();
  const { key } = useLocation();

  // The comparison mounts after both feeds resolve. Restore the exact
  // measurement on Back unless the visitor has already moved elsewhere.
  useEffect(() => {
    const saved = comparisonReturn.current;
    if (saved?.key !== key || document.activeElement !== document.querySelector("main")) return;
    const link = document.getElementById(saved.id);
    link?.focus({ preventScroll: true });
    link?.scrollIntoView({ block: "center" });
  }, [key, comparisonReturn]);
  const requested = params.getAll("mesure");
  const invalidMeasure = requested.length > 1 || (requested.length === 1 && !Object.hasOwn(measures, requested[0]));
  const metric = invalidMeasure ? "minutes" : requested[0] ?? "minutes";
  const { unit, title, column, exportLabel } = measures[metric];
  const axes = metric === "performance";
  function setMetric(nextMetric, month = "") {
    const next = new URLSearchParams(params);
    if (nextMetric !== "minutes") next.set("mesure", nextMetric);
    else next.delete("mesure");
    if (month) next.set("mois", month);
    else next.delete("mois");
    setParams(next, { replace: true });
  }
  const requestedMonths = params.getAll("mois");
  const { rows, maximum, sharedCount, totals, months, month, peak } = compareProfiles(
    profiles, metric, requestedMonths.length === 1 ? requestedMonths[0] : undefined,
  );
  const scale = axes ? performanceScale(maximum) : maximum;
  const dated = metric === "calories";
  const longTable = dated && rows.length > 7;
  const coverage = sharedCount === 1 ? "jour commun" : "jours communs";
  return (
    <section className="week-compare" aria-label={axes ? title : dated ? "Comparaison par date" : "Comparaison par jour de semaine"}>
      <div className="report-heading">
        <h1>SportSee · {title}{month && " · " + monthName.format(new Date(month + "-01"))}</h1>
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
              key={key} aria-pressed={metric === key} onClick={() => setMetric(key, key === metric ? month : "")}>
              {label}
            </button>
          ))}
        </div>
        {dated && (months.length > 1 || requestedMonths.length > 0) && (
          <label className="comparison-period">Période comparée
            <select value={month} onChange={event => setMetric(metric, event.target.value)}>
              <option value="">Toute la période</option>
              {months.map(value => (
                <option key={value} value={value}>{monthName.format(new Date(value + "-01"))}</option>
              ))}
            </select>
          </label>
        )}
        {longTable && (
          <button type="button" ref={skipTable} className="table-jump" onClick={() => csvLink.current.focus()}>
            Aller au CSV et à l’impression ↓
          </button>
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
        <table className="week-table tabular" data-measure={metric}>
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
            {profiles.map(({ user }) => <th scope="col" key={user.id}>{user.firstName}</th>)}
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
                        id={`reading-${profiles[index].user.id}-${row.date ?? encodeURIComponent(row.label)}`}
                        onClick={event => {
                          if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
                          comparisonReturn.current = { key, id: event.currentTarget.id };
                        }}
                        to={`/user/${profiles[index].user.id}/#${axes ? "performance:" + encodeURIComponent(row.label) : row.date ? "activity:" + row.date : "sessions:" + (indexInWeek + 1)}`}
                        aria-label={`${formatMeasure(value)} ${unit} · ${profiles[index].user.firstName} · ${row.date || row.label}`}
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

export function Community() {
  const first = useMember(AVAILABLE_USERS[0].id);
  const second = useMember(AVAILABLE_USERS[1].id);
  return (
    <section className="page-card">
      <title>Communauté · SportSee</title>
      <p className="page-kicker">Communauté</p>
      <h1 className="page-title">Comparer les athlètes</h1>
      <p className="page-subtitle">Comparez les durées moyennes par jour de semaine, les calories brûlées à chaque date et les scores par axe.</p>
      {first.data && second.data && <ProfileComparison profiles={[first.data, second.data]} />}
      <div className="profile-picker"><Member {...first} /><Member {...second} /></div>
    </section>
  );
}

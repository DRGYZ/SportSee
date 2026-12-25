import React, { useCallback, useEffect, useState } from "react";
import { comparisonForQuery } from "../models/compareProfiles";
import { Link, useLocation, useOutletContext, useSearchParams } from "react-router-dom";
import ProfileComparison from "../components/ProfileComparison";
import { computeDashboardInsights, formatMeasure } from "../models/dashboardInsights";
import { AVAILABLE_USERS } from "../models/profiles";
import { loadDashboard } from "../services/dataProvider";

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

function Member({ id, data, reload, month, period, rememberLink, individual, numbered }) {
  if (data === false) return (
    <button className="page-link" type="button" onClick={event => {
      // The comparison appears above both profiles when the retry succeeds.
      event.currentTarget.closest("main")?.focus();
      reload();
    }}>Profil {id} indisponible · Réessayer</button>
  );
  if (!data) return <p role="status">Chargement du profil {id}…</p>;
  const stats = computeDashboardInsights(data);
  const days = individual?.days ?? stats.kilograms.length;
  const energy = individual ? individual.energy : stats.burnTotal;
  return (
    <article className="profile-tile">
      <h2 className="profile-tile-title">{numbered ? `Profil ${id}` : data.user.firstName}</h2>
      <dl className="member-stats tabular">
        <dt>Objectif du jour</dt><dd>{stats.scoreLabel} %</dd>
        <dt>Jours actifs</dt><dd>{stats.activeDaysLabel}</dd>
        <dt>{stats.totalDays ? stats.coverage : 'Durées'}</dt><dd>{stats.totalDays ? `${formatMeasure(stats.sessionTotal)} min` : "—"}</dd>
        <dt>Dépense{month && " · " + month}{days > 0 && ` · ${days} j`}</dt>
        <dd>{days ? `${formatMeasure(energy)} kcal` : "—"}</dd>
      </dl>
      {period && days > 0 && (
        <Link className="reading-link monthly-report" id={`report-${id}`} onClick={rememberLink}
          aria-label={`Bilan · ${month} · ${numbered ? "Profil " + id : data.user.firstName}`}
          to={`/user/${id}/#bilan:${period}`}>
          Bilan · {month}
        </Link>
      )}
      <Link className="page-link" to={`/user/${id}`}>{numbered ? `Voir le profil ${id}` : `Voir le profil de ${data.user.firstName}`}</Link>
    </article>
  );
}

// Render the selected month immediately, including the cards and downloads.
// WebKit limits history writes during rapid changes. Group only the address
// updates and never apply a pending selection to a different history entry.
function useComparisonQuery() {
  const [params, replace] = useSearchParams();
  const { key } = useLocation();
  const [pending, setPending] = useState(null);
  if (pending && pending.key !== key) setPending(null);
  const draft = pending?.key === key ? pending : null;
  const flush = useCallback(() => {
    if (draft && (window.history.state?.key ?? "default") === key) replace(draft.params, draft.options);
  }, [draft, key, replace]);

  useEffect(() => {
    if (!draft) return;
    // A native picker may change without taking focus. Save the month
    // before a link leaves this entry, even when there is no blur.
    function beforeLink(event) {
      if (event.target.closest("a[href]")) flush();
    }
    const timer = setTimeout(flush, 200);
    document.addEventListener("click", beforeLink, true);
    window.addEventListener("pagehide", flush);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("click", beforeLink, true);
      window.removeEventListener("pagehide", flush);
    };
  }, [draft, flush]);

  function update(next, options, changingMonth) {
    if (changingMonth) setPending({ key, params: next, options });
    else replace(next, options);
  }
  return { params: draft?.params ?? params, update, flush };
}

export default function Community() {
  const query = useComparisonQuery();
  const first = useMember(AVAILABLE_USERS[0].id);
  const second = useMember(AVAILABLE_USERS[1].id);
  const profiles = [first.data, second.data];
  const { comparisonNumbers: [numbers, setNumbers], comparisonReturn } = useOutletContext();
  const { key } = useLocation();
  function rememberLink(event) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    // Blur may just have committed a month before React renders the new key.
    comparisonReturn.current = { key: window.history.state?.key ?? key, id: event.currentTarget.id };
  }
  const comparison = profiles.every(Boolean) ? comparisonForQuery(profiles, query.params) : null;
  return (
    <section className="page-card">
      <title>Communauté · SportSee</title>
      <p className="page-kicker">Communauté</p>
      <h1 className="page-title">Comparer les athlètes</h1>
      <p className="page-subtitle">Comparez les durées moyennes par jour de semaine, les calories brûlées à chaque date et les scores par axe.</p>
      {comparison && (
        <label className="comparison-numbers">
          <input type="checkbox" checked={numbers} onChange={event => setNumbers(event.target.checked)} />
          Remplacer les prénoms par les numéros du CSV
        </label>
      )}
      {comparison && <ProfileComparison rememberLink={rememberLink} numbered={numbers} profiles={profiles} comparison={comparison} query={query} />}
      {comparison?.metric === "calories" && comparison.sharedCount < comparison.rows.length && (
        <p className="week-help">La dépense individuelle inclut aussi les dates sans relevé de l’autre athlète.</p>
      )}
      <div className="profile-picker">
        {[first, second].map((member, index) => (
          <Member period={comparison?.month} rememberLink={rememberLink} numbered={numbers} key={member.id} {...member} month={comparison?.monthLabel} individual={comparison?.individual?.[index]} />
        ))}
      </div>
    </section>
  );
}

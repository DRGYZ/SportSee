import React, { useEffect, useState } from "react";
import { comparisonForQuery } from "../models/compareProfiles";
import { Link, useSearchParams } from "react-router-dom";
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

function Member({ id, data, reload, month, individual }) {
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
      <h2 className="profile-tile-title">{data.user.firstName}</h2>
      <dl className="member-stats tabular">
        <dt>Objectif du jour</dt><dd>{stats.scoreLabel} %</dd>
        <dt>Jours actifs</dt><dd>{stats.activeDaysLabel}</dd>
        <dt>{stats.totalDays ? stats.coverage : 'Durées'}</dt><dd>{stats.totalDays ? `${formatMeasure(stats.sessionTotal)} min` : "—"}</dd>
        <dt>Dépense{month && " · " + month}{days > 0 && ` · ${days} j`}</dt>
        <dd>{days ? `${formatMeasure(energy)} kcal` : "—"}</dd>
      </dl>
      <Link className="page-link" to={`/user/${id}`}>Voir le profil de {data.user.firstName}</Link>
    </article>
  );
}

export default function Community() {
  const [params] = useSearchParams();
  const first = useMember(AVAILABLE_USERS[0].id);
  const second = useMember(AVAILABLE_USERS[1].id);
  const profiles = [first.data, second.data];
  const comparison = profiles.every(Boolean) ? comparisonForQuery(profiles, params) : null;
  return (
    <section className="page-card">
      <title>Communauté · SportSee</title>
      <p className="page-kicker">Communauté</p>
      <h1 className="page-title">Comparer les athlètes</h1>
      <p className="page-subtitle">Comparez les durées moyennes par jour de semaine, les calories brûlées à chaque date et les scores par axe.</p>
      {comparison && <ProfileComparison profiles={profiles} comparison={comparison} />}
      {comparison?.metric === "calories" && comparison.sharedCount < comparison.rows.length && (
        <p className="week-help">La dépense individuelle inclut aussi les dates sans relevé de l’autre athlète.</p>
      )}
      <div className="profile-picker">
        {[first, second].map((member, index) => (
          <Member key={member.id} {...member} month={comparison?.monthLabel} individual={comparison?.individual?.[index]} />
        ))}
      </div>
    </section>
  );
}

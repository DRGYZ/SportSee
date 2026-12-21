import React, { useEffect, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { loadDashboard } from "../services/dataProvider";
import { computeDashboardInsights } from "../models/dashboardInsights";

export function Settings() {
  const { preferences, update, temporary } = useOutletContext();
  return (
    <section className="page-card">
      <h1 className="page-title">Réglages</h1>
      <p className="page-subtitle" role="status">
        {temporary ? "Choix temporaires, stockage indisponible." : "Vos choix sont enregistrés dans ce navigateur."}
      </p>
      <label className="view-choice">Profil des raccourcis hors tableau de bord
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

function Member({ id }) {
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

  if (data === false) return <button className="page-link" onClick={() => {
    setData(null);
    retry(attempt + 1);
  }}>Profil {id} indisponible · Réessayer</button>;
  if (!data) return <p role="status">Chargement du profil {id}…</p>;
  const stats = computeDashboardInsights(data);
  return (
    <article className="profile-tile">
      <h2 className="profile-tile-title">{data.user.firstName}</h2>
      <dl className="member-stats tabular">
        <dt>Objectif du jour</dt><dd>{stats.scorePercent} %</dd>
        <dt>Jours actifs</dt><dd>{stats.activeDaysLabel}</dd>
        <dt>Sessions</dt><dd>{stats.sessionTotal} min</dd>
        <dt>Dépense</dt><dd>{stats.burnTotal.toLocaleString("fr-FR")} kcal</dd>
      </dl>
      <Link className="page-link" to={`/user/${id}`}>Voir le profil de {data.user.firstName}</Link>
    </article>
  );
}

export function Community() {
  return (
    <section className="page-card">
      <p className="page-kicker">Communauté</p>
      <h1 className="page-title">La semaine des athlètes</h1>
      <p className="page-subtitle">Comparez les deux profils de démonstration sur leurs sept jours de suivi.</p>
      <div className="profile-picker"><Member id="12" /><Member id="18" /></div>
    </section>
  );
}

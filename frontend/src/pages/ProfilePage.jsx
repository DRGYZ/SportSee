import React, { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useOutletContext, useParams } from "react-router-dom";
import {
  computeDashboardInsights,
  computeProfileDelta,
} from "../models/dashboardInsights";
import { activityCsv } from "../models/activityCsv";
import { loadDashboard } from "../services/dataProvider";

const isDebugEnabled = import.meta.env.VITE_DEBUG === "true";
function ProfileDashboard({ id }) {
  const { preferences } = useOutletContext();
  // Fetch charts and readings independently. A missing chart bundle should
  // not prevent the visitor from reading, printing or exporting the data.
  const [charts, setCharts] = useState(undefined);
  useEffect(() => {
    let active = true;
    import("../components/DashboardSkeleton").then(
      module => { if (active) setCharts(module); },
      () => { if (active) setCharts(null); },
    );
    return () => { active = false; };
  }, []);
  const Dashboard = charts?.default;
  const [dashState, setDashState] = useState({ current: null, previous: null });
  const [errorState, setErrorState] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    loadDashboard(id, controller.signal).then(
      (dashboard) => {
        if (!controller.signal.aborted) {
          setErrorState(null);
          setDashState((prev) => {
            const nextPrevious =
              prev.current && String(prev.current.user?.id) !== String(dashboard.user?.id)
                ? prev.current
                : prev.previous;
            return { current: dashboard, previous: nextPrevious };
          });
        }
      },
      (failure) => {
        if (!controller.signal.aborted) {
          setErrorState({ failure, failedId: id });
        }
      },
    );
    return () => controller.abort();
  }, [id, attempt]);

  const targetData = dashState.current;
  const nutrition = targetData?.user.keyData;

  const profileDelta = useMemo(
    () => computeProfileDelta(dashState.previous, targetData),
    [dashState.previous, targetData],
  );
  const targetInsights = useMemo(
    () => (targetData ? computeDashboardInsights(targetData) : null),
    [targetData],
  );

  const activeError = errorState && errorState.failedId === id ? errorState.failure : null;

  // Run only after the requested profile has mounted, including after a retry.
  const location = useLocation();
  // A fragment survives a new tab without sending the reading to the server.
  const [section, day] = location.hash.slice(1).split(":");
  const inspection = section === "activity" && /^\d{4}-\d{2}-\d{2}$/.test(day)
    ? { activityDate: day }
    : section === "sessions" && /^[1-7]$/.test(day) ? { sessionDay: Number(day) } : null;
  const ready = !activeError && targetData?.user.id === Number(id);
  useEffect(() => {
    if (!ready || !location.hash || charts === undefined) return;
    const target = document.getElementById(charts ? section : "chart-error");
    if (!target?.classList.contains("anchor-section")) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  }, [location, ready, charts, section]);

  if (activeError) {
    const isMissing = activeError.status === 404;
    return (
      <section className="page-card">
        <title>{isMissing ? "Profil introuvable · SportSee" : "Profil indisponible · SportSee"}</title>
        <h1 className="page-title">{isMissing ? "Profil introuvable" : "Tableau de bord indisponible"}</h1>
        <p className="page-subtitle" role="alert">
          {isMissing ? "Choisissez un profil depuis l’accueil." : "Les données n’ont pas pu être chargées."}
        </p>
        {isMissing ? <Link className="page-link" to="/home">Voir les profils</Link> : (
          <button className="page-link" type="button" onClick={() => {
            setErrorState(null);
            setAttempt((count) => count + 1);
          }}>Réessayer</button>
        )}
        {isDebugEnabled ? <p className="debug-error">{activeError.message}</p> : null}
      </section>
    );
  }

  if (!ready || charts === undefined) return <><title>Profil · SportSee</title><p role="status">Chargement…</p></>;

  return (
    <>
      <title>{`${targetData.user.firstName} · SportSee`}</title>
      {Dashboard ? <Dashboard
        key={inspection ? id + location.hash : id}
        inspection={inspection}
        userId={String(targetData.user?.id ?? id)}
        firstName={targetData.user.firstName}
        age={targetData.user.age}
        activitySessions={targetData.activity.sessions}
        averageSessions={targetData.averageSessions.sessions}
        performanceCategories={targetData.performance.categories}
        score={targetData.user.score}
        keyData={targetData.user.keyData}
        targetInsights={targetInsights}
        profileDelta={profileDelta}
      /> : (
        <section id="chart-error" tabIndex={-1} className="page-card anchor-section">
          <h1 className="page-title">Bilan de {targetData.user.firstName}</h1>
          <p>Objectif du jour atteint à {targetInsights.scorePercent} %</p>
          <p className="page-subtitle" role="alert">
            Graphiques indisponibles. Retrouvez les chiffres dans les tableaux ci-dessous.
          </p>
          <button className="page-link" type="button" onClick={() => window.location.reload()}>
            Recharger la page
          </button>
        </section>
      )}
      <details className="page-card readings tabular" key={id} open={!Dashboard || preferences.tables}>
        <summary>Consulter les chiffres des graphiques</summary>
        <div className="reading-actions">
          <button type="button" className="page-link page-link-secondary" onClick={() => window.print()}>
            Imprimer le bilan
          </button>
          {targetData.activity.sessions.length > 0 && (
            <a className="page-link page-link-secondary"
              href={`data:text/csv;charset=utf-8,${encodeURIComponent(activityCsv(
                targetData.activity.sessions, targetData.averageSessions.sessions,
              ))}`}
              download={`sportsee-${targetData.user.id}-${targetData.activity.sessions[0].day}.csv`}>
              Télécharger l’activité (CSV)
            </a>
          )}
        </div>
        <div className="report-heading">
          <h1>SportSee · Bilan individuel</h1>
          <p>Objectif du jour atteint à {targetInsights.scorePercent} %</p>
        </div>
        <div className="reading-grid">
          <table>
            <caption>Activité quotidienne</caption>
            <thead><tr><th>Date</th><th>kg</th><th>kcal</th></tr></thead>
            <tbody>{!targetData.activity.sessions.length ? <tr><td colSpan={3}>Aucun relevé</td></tr> : targetData.activity.sessions.map(row => (
              <tr key={row.day}><th scope="row">{row.day.split("-").reverse().join("/")}</th>
                <td>{row.kilogram}</td><td>{row.calories}</td></tr>
            ))}</tbody>
          </table>
          <table>
            <caption>Séances · moyennes par jour</caption>
            <tbody>{!targetData.averageSessions.sessions.length ? <tr><td colSpan={2}>Aucun relevé</td></tr> : targetData.averageSessions.sessions.map(row => (
              <tr key={row.day}><th scope="row">{["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"][row.day - 1]}</th>
                <td>{row.sessionLength} min</td></tr>
            ))}</tbody>
          </table>
          <table>
            <caption>Performances</caption>
            <tbody>{!targetData.performance.categories.length ? <tr><td colSpan={2}>Aucun relevé</td></tr> : targetData.performance.categories.map(row => (
              <tr key={row.labelFr}><th scope="row">{row.labelFr}</th><td>{row.value}</td></tr>
            ))}</tbody>
          </table>
          <table>
            <caption>Nutrition</caption>
            <tbody>
              <tr><th scope="row">Énergie</th><td>{nutrition.calorieCount} kcal</td></tr>
              <tr><th scope="row">Protéines</th><td>{nutrition.proteinCount} g</td></tr>
              <tr><th scope="row">Glucides</th><td>{nutrition.carbohydrateCount} g</td></tr>
              <tr><th scope="row">Lipides</th><td>{nutrition.lipidCount} g</td></tr>
            </tbody>
          </table>
        </div>
        <p className="reading-note">Les durées sont des moyennes par jour de semaine.
          Leur somme décrit une semaine type, sans mesurer la durée réelle des séances aux dates affichées.</p>
      </details>
      {isDebugEnabled ? (
        <details className="debug-panel">
          <summary>Données du profil</summary>
          <pre className="debug-json">{JSON.stringify(targetData, null, 2)}</pre>
        </details>
      ) : null}
    </>
  );
}

export default function ProfilePage() {
  const { id } = useParams();
  return <ProfileDashboard id={id} />;
}

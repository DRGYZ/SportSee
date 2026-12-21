import React, { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useOutletContext, useParams } from "react-router-dom";
import DashboardSkeleton from "../components/DashboardSkeleton";
import {
  computeDashboardInsights,
  computeProfileDelta,
} from "../models/dashboardInsights";
import { activityCsv } from "../models/activityCsv";
import { loadDashboard } from "../services/dataProvider";

const isDebugEnabled = import.meta.env.VITE_DEBUG === "true";
function ProfileDashboard({ id }) {
  const { preferences } = useOutletContext();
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
  const ready = !activeError && targetData?.user.id === Number(id);
  useEffect(() => {
    if (!ready || !location.hash) return;
    const target = document.getElementById(location.hash.slice(1));
    if (!target?.classList.contains("anchor-section")) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  }, [location, ready]);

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

  if (!ready) return <><title>Profil · SportSee</title><p role="status">Chargement…</p></>;

  return (
    <>
      <title>{`${targetData.user.firstName} · SportSee`}</title>
      <DashboardSkeleton
        key={targetData.user.id}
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
      />
      <details className="page-card readings tabular" key={id} open={preferences.tables}>
        <summary>Consulter les chiffres des graphiques</summary>
        {targetData.activity.sessions.length > 0 && (
          <a className="page-link page-link-secondary"
            href={`data:text/csv;charset=utf-8,${encodeURIComponent(activityCsv(
              targetData.activity.sessions, targetData.averageSessions.sessions,
            ))}`}
            download={`sportsee-${targetData.user.id}-${targetData.activity.sessions[0].day}.csv`}>
            Télécharger l’activité (CSV)
          </a>
        )}
        <div className="reading-grid">
          <table>
            <caption>Activité quotidienne</caption>
            <thead><tr><th>Date</th><th>kg</th><th>kcal</th></tr></thead>
            <tbody>{targetData.activity.sessions.map(row => (
              <tr key={row.day}><th scope="row">{row.day.split("-").reverse().join("/")}</th>
                <td>{row.kilogram}</td><td>{row.calories}</td></tr>
            ))}</tbody>
          </table>
          <table>
            <caption>Durée moyenne</caption>
            <tbody>{targetData.averageSessions.sessions.map(row => (
              <tr key={row.day}><th scope="row">{["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"][row.day - 1]}</th>
                <td>{row.sessionLength} min</td></tr>
            ))}</tbody>
          </table>
          <table>
            <caption>Performances</caption>
            <tbody>{targetData.performance.categories.map(row => (
              <tr key={row.labelFr}><th scope="row">{row.labelFr}</th><td>{row.value}</td></tr>
            ))}</tbody>
          </table>
        </div>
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

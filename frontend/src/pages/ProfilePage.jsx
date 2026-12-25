import ProfileSwitcher from "../components/ProfileSwitcher";
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useOutletContext, useParams } from "react-router-dom";
import {
  computeDashboardInsights,
  computeProfileDelta,
  linkedReading,
} from "../models/dashboardInsights";
import Readings from "../components/Readings";
import { loadDashboard } from "../services/dataProvider";

const isDebugEnabled = import.meta.env.VITE_DEBUG === "true";
function ProfileDashboard({ id }) {
  const { preferences, setMissingId } = useOutletContext();
  // Fetch charts and readings independently. A missing chart bundle should
  // not prevent the visitor from reading, printing or exporting the data.
  const location = useLocation();
  const [requestedKey, setRequestedKey] = useState(null);
  const fragment = location.hash.slice(1);
  const [section] = fragment.split(":");
  const chartLink = ["activity", "sessions", "performance", "score"].includes(section);
  const reportLink = section === "bilan" && requestedKey !== location.key;
  // Sample once per athlete. Network changes must never dismiss an open chart.
  const [network, setNetwork] = useState(() => ({ id, saving: navigator.connection?.saveData === true }));
  if (network.id !== id) setNetwork({ id, saving: navigator.connection?.saveData === true });
  const light = ((preferences.light ?? network.saving) || reportLink) && !chartLink && requestedKey !== location.key;
  const [charts, setCharts] = useState(undefined);
  useEffect(() => {
    if (light) return;
    let active = true;
    import("../components/Dashboard").then(
      module => { if (active) setCharts(module); },
      () => { if (active) setCharts(null); },
    );
    return () => { active = false; };
  }, [light]);
  // Once someone starts reading, a late bundle must not move their tables
  // or steal focus. Offer the charts when they are ready.
  const report = useRef(null);
  const activityChart = useRef(null);
  const [readingKey, setReadingKey] = useState(null);
  const reading = readingKey === location.key;
  const Dashboard = light || reading ? null : charts?.default;
  // A → B → Back can revisit A before B responds. Keep the last athlete
  // for comparisons, but never mount charts or date controls with a prior
  // response. The new feed may contain a different number of readings.
  const [request, setRequest] = useState({ id });
  if (request.id !== id) setRequest({ id });
  const [dashState, setDashState] = useState({});

  useEffect(() => {
    const controller = new AbortController();
    loadDashboard(request.id, controller.signal).then(
      (dashboard) => {
        if (controller.signal.aborted) return;
        setMissingId(null);
        setDashState(({ current, previous }) => ({
          request,
          current: dashboard,
          previous: current && current.user.id !== dashboard.user.id ? current : previous,
        }));
      },
      (failure) => {
        if (controller.signal.aborted) return;
        setMissingId(failure.status === 404 ? request.id : null);
        setDashState(previous => ({ ...previous, request, failure }));
      },
    );
    return () => controller.abort();
  }, [request, setMissingId]);

  const settled = dashState.request === request;
  const activeError = settled ? dashState.failure : null;
  const targetData = settled && !activeError ? dashState.current : null;

  const profileDelta = useMemo(
    () => computeProfileDelta(dashState.previous, targetData),
    [dashState.previous, targetData],
  );
  const targetInsights = useMemo(
    () => (targetData ? computeDashboardInsights(targetData) : null),
    [targetData],
  );

  // Run only after the requested profile has mounted, including after a retry.
  // A fragment survives a new tab without sending the reading to the server.
  // A malformed inspection must never silently select the latest reading.
  let inspection = null;
  if (fragment.startsWith("performance:")) {
    let axis = "";
    try {
      axis = decodeURIComponent(fragment.slice("performance:".length));
    } catch {
      // A broken escape sequence should show an unavailable axis, not crash the profile.
    }
    inspection = { axis };
  } else if (fragment.startsWith("activity:")) {
    inspection = { activityDate: fragment.slice("activity:".length) };
  } else if (fragment.startsWith("sessions:")) {
    const day = fragment.slice("sessions:".length);
    inspection = { sessionDay: /^[1-7]$/.test(day) ? Number(day) : 0 };
  }
  const ready = !activeError && targetData?.user.id === Number(id);
  // Delayed data or charts must not interrupt someone already navigating.
  // A new shortcut, retry or explicit return from the tables can still focus.
  const movedFocus = useRef(null);
  useLayoutEffect(() => {
    if (reading || activeError) return;
    if (reportLink ? ready : !chartLink || (ready && charts !== undefined)) return;
    function rememberFocus(event) {
      movedFocus.current = { location, element: event.target };
    }
    document.addEventListener("focusin", rememberFocus);
    return () => document.removeEventListener("focusin", rememberFocus);
  }, [location, reading, activeError, ready, charts, chartLink, reportLink]);

  useEffect(() => {
    if (!ready || reading) return;
    if (movedFocus.current?.location === location && movedFocus.current.element === document.activeElement) return;
    if (reportLink) {
      const summary = document.querySelector(".readings summary");
      summary?.focus({ preventScroll: true });
      summary?.parentElement.scrollIntoView({ block: "start" });
      return;
    }
    if (!chartLink || charts === undefined) return;
    const target = document.getElementById(charts ? section : "chart-error");
    if (!target?.classList.contains("anchor-section")) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  }, [location, ready, charts, section, reading, chartLink, reportLink]);

  useEffect(() => {
    if (reading && ready) document.querySelector(".readings summary")?.focus();
  }, [reading, ready]);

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
          <button className="page-link" type="button" onClick={event => {
            // The retry button disappears during the request. Start the next
            // Tab inside the dashboard, even without a chart fragment.
            event.currentTarget.closest("main")?.focus();
            setRequest({ id });
          }}>Réessayer</button>
        )}
        {isDebugEnabled ? <p className="debug-error">{activeError.message}</p> : null}
      </section>
    );
  }

  if (!ready) return <><title>Profil · SportSee</title><p role="status">Chargement…</p></>;
  const pending = charts === undefined && !reading && !light && requestedKey !== location.key;
  const { age, firstName } = targetData.user;
  const linked = !Dashboard && inspection ? (
    <p className="linked-reading tabular">{linkedReading(targetData, inspection)}</p>
  ) : null;

  return (
    <>
      <title>{`${firstName} · SportSee`}</title>
      {pending || Dashboard ? (
        <section className="dashboard" aria-label={`Tableau de bord de l’athlète ${id}`}>
          <header className="dashboard-header">
            <div className="dashboard-header-main">
              <div className="athlete-eyebrow">
                <span className="athlete-meta tabular">
                  {age ? `${age} ans · ` : ""}{targetInsights.period}
                </span>
              </div>

              <h1 className="dashboard-title">
                <span className="dashboard-greeting">Bonjour </span>
                <span className="dashboard-first-name">{firstName}</span>
              </h1>
              <p className="sr-only">{targetInsights.heroSubtitle}</p>
            </div>

            <ProfileSwitcher userId={id} />
          </header>
          {pending ? (
            <div className="page-card">
              {linked}
              <p className="page-subtitle" role="status">Chargement des graphiques…</p>
              <button className="page-link" type="button" onClick={() => setReadingKey(location.key)}>
                Lire les chiffres sans attendre
              </button>
            </div>
          ) : (
            <Dashboard
              key={id}
              inspection={inspection}
              activityChart={activityChart}
              onReportRange={(first, last) => report.current.openRange(first, last)}
              firstName={firstName}
              activitySessions={targetData.activity.sessions}
              averageSessions={targetData.averageSessions.sessions}
              performanceCategories={targetData.performance.categories}
              keyData={targetData.user.keyData}
              targetInsights={targetInsights}
              profileDelta={profileDelta}
            />
          )}
        </section>
      ) : (
        <section id="chart-error" tabIndex={-1} className="page-card anchor-section">
          <h1 className="page-title">Bilan de {targetData.user.firstName}</h1>
          <p>Objectif du jour atteint à {targetInsights.scoreLabel} %</p>
          {linked}
          <ProfileSwitcher userId={id} />
          {light ? (
            <>
              <p className="page-subtitle">Mode léger · Les tableaux sont ouverts. Les graphiques restent disponibles sur demande.</p>
              <button className="page-link" type="button" onClick={() => {
                setReadingKey(null);
                setRequestedKey(location.key);
                document.querySelector("main")?.focus({ preventScroll: true });
                // At a nonzero offset, scroll anchoring can keep the tables
                // in view when the dashboard mounts above them.
                window.scrollTo({ top: 0, behavior: "instant" });
              }}>Afficher les graphiques</button>
            </>
          ) : charts === null ? (
            <>
              <p className="page-subtitle" role="alert">
                Graphiques indisponibles. Retrouvez les chiffres dans les tableaux ci-dessous.
              </p>
              <button className="page-link" type="button" onClick={() => window.location.reload()}>
                Recharger la page
              </button>
            </>
          ) : (
            <>
              <p role="status">{charts ? "Graphiques prêts" : "Chargement des graphiques…"}</p>
              <button className="page-link" type="button" disabled={!charts} onClick={() => {
                setReadingKey(null);
                if (!chartLink) document.querySelector("main")?.focus();
              }}>Afficher les graphiques</button>
            </>
          )}
        </section>
      )}
      <Readings
        pending={pending}
        ref={report}
        activityChart={Dashboard ? activityChart : null}
        key={id}
        data={targetData}
        scoreLabel={targetInsights.scoreLabel}
        open={!pending && (!Dashboard || preferences.tables)}
      />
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

import React, { memo, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useLocation, useNavigationType } from "react-router-dom";
import { activityCsv } from "../models/activityCsv";
import { WEEKDAYS, adjacentPeriods, activityMonths, activitySummary, formatMeasure, recentWeekStart } from "../models/dashboardInsights";

const monthName = new Intl.DateTimeFormat("fr-FR", {
  month: "long", year: "numeric", timeZone: "UTC",
});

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

// Only restore a range whose actual bounds are still in this athlete’s feed.
// A monthly shortcut sets the initial bounds. Back restores later edits.
function reportRange(id, sessions, hash) {
  const saved = window.history.state?.report;
  // An athlete switch uses the router, so the document's navigation timing
  // cannot distinguish Back from the original page load. The range already
  // belongs to this history entry and is never part of a shared URL.
  if (saved?.id === id) {
    const start = sessions.findIndex(row => row.day === saved.from);
    const end = sessions.findIndex(row => row.day === saved.to);
    if (start >= 0 && end >= start) return { start, end };
  }
  if (hash.startsWith("#bilan:")) {
    return activityMonths(sessions).find(range => range.month === hash.slice(7)) ?? { start: 0, end: sessions.length - 1, missing: true };
  }
  return null;
}

// This report stays in the entry bundle so reading, printing and export
// work even when the optional chart bundle cannot be downloaded.
function Readings({ ref, activityChart, data, scoreLabel, open, pending }) {
  const { sessions } = data.activity;
  const id = data.user.id;
  const details = useRef(null);
  const nextWrite = useRef(0);
  const { key, hash } = useLocation();
  const action = useNavigationType();
  const [visit, setVisit] = useState(() => ({ key, saved: reportRange(id, sessions, hash), revision: 0 }));
  const [start, setStart] = useState(visit.saved?.start ?? 0);
  const [end, setEnd] = useState(visit.saved?.end ?? sessions.length - 1);
  // A chart shortcut keeps the current report. Back and Forward can reuse
  // this component for the same athlete. Restore the destination before
  // the history effect can write the outgoing range into that entry.
  if (visit.key !== key) {
    if (action === "POP" || hash.startsWith("#bilan:")) {
      const saved = reportRange(id, sessions, hash);
      setVisit({ key, saved, revision: visit.revision + 1 });
      setStart(saved?.start ?? 0);
      setEnd(saved?.end ?? sessions.length - 1);
    } else {
      setVisit({ ...visit, key });
    }
  }
  // A year-long report can outweigh the charts by thousands of DOM nodes.
  // Leave short reports searchable with Find, and retain a long report after
  // its first opening so folding it cannot lose the chosen range.
  const expanded = open || Boolean(visit.saved);
  const [visited, setVisited] = useState(expanded || sessions.length <= 31);
  useLayoutEffect(() => {
    if (!hash.startsWith("#bilan:")) return;
    const panel = details.current;
    panel.querySelector("summary").focus({ preventScroll: true });
    panel.scrollIntoView({ block: "start" });
  }, [key, hash]);
  // The graph uses the same chronological readings, but either endpoint
  // can be pinned first. Keep ownership of the range and export here.
  useImperativeHandle(ref, () => ({
    openRange(first, last) {
      setStart(Math.min(first, last));
      setEnd(Math.max(first, last));
      setVisited(true);
      const panel = details.current;
      panel.open = true;
      const summary = panel.querySelector("summary");
      summary.focus({ preventScroll: true });
      // Long reports have no rows until React commits the first opening.
      requestAnimationFrame(() => {
        if (document.activeElement === summary && panel.open) panel.scrollIntoView({ block: "start" });
      });
    },
  }), []);
  const filtered = start !== 0 || end !== sessions.length - 1;
  useEffect(() => {
    function rememberReport() {
      // A native details toggle can fire after Back has already moved the
      // address, but before React has removed the outgoing athlete.
      if ((window.history.state?.key ?? "default") !== key) return;
      const report = details.current?.open && sessions.length
        ? { id, from: sessions[start].day, to: sessions[end].day }
        : null;
      const previous = window.history.state?.report;
      if (!report && !previous) return;
      if (report && previous?.id === id && previous.from === report.from && previous.to === report.to) return;
      try {
        window.history.replaceState({ ...window.history.state, report }, "");
      } catch {
        // Restricting history should never stop the report or CSV download.
      }
    }
    function handleToggle() {
      if (details.current?.open) setVisited(true);
      rememberReport();
    }
    const panel = details.current;
    panel.addEventListener("toggle", handleToggle);
    // A held arrow can change a year-long report faster than WebKit
    // permits history writes. Keep the table and export synchronous.
    let pending;
    if (filtered || window.history.state?.report) {
      const now = performance.now();
      if (nextWrite.current > now + 2400) {
        pending = setTimeout(rememberReport, 180);
        panel.addEventListener("focusout", rememberReport, { once: true });
        window.addEventListener("pagehide", rememberReport, { once: true });
      } else {
        nextWrite.current = Math.max(now, nextWrite.current) + 400;
        rememberReport();
      }
    }
    return () => {
      clearTimeout(pending);
      panel.removeEventListener("toggle", handleToggle);
      panel.removeEventListener("focusout", rememberReport);
      window.removeEventListener("pagehide", rememberReport);
    };
  }, [key, id, sessions, start, end, filtered]);
  // Native printing also runs before someone opens the report. Build a
  // paper copy synchronously, without toggling details or changing history.
  const [paper, setPaper] = useState(false);
  useLayoutEffect(() => {
    // PDF exporters can use the document title for metadata and filenames.
    const printTitle = "Bilan individuel · SportSee";
    let screenTitle;
    let rowOffset;
    function prepare() {
      rowOffset ??= details.current?.querySelector(".reading-history")?.scrollTop;
      if (!details.current?.open) flushSync(() => setPaper(true));
      screenTitle ??= document.title;
      document.title = printTitle;
    }
    function restoreTitle() {
      if (screenTitle !== undefined && document.title === printTitle) document.title = screenTitle;
      screenTitle = undefined;
    }
    function finish() {
      restoreTitle();
      setPaper(false);
      const panel = details.current?.querySelector(".reading-history");
      if (panel && rowOffset !== undefined) panel.scrollTop = rowOffset;
      rowOffset = undefined;
    }
    window.addEventListener("beforeprint", prepare);
    window.addEventListener("afterprint", finish);
    return () => {
      restoreTitle();
      window.removeEventListener("beforeprint", prepare);
      window.removeEventListener("afterprint", finish);
    };
  }, []);
  return (
    <>
      <details key={visit.revision} className="page-card readings tabular" ref={details} open={expanded} hidden={pending}>
        <summary>{hash.startsWith("#bilan:") ? `Bilan de ${data.user.firstName}` : "Consulter les chiffres des graphiques"}</summary>
        {visit.saved?.missing && <p role="status">Mois indisponible. Vérifiez la période avant d’imprimer ou de télécharger.</p>}
        {(expanded || visited) && <ReportContent
          data={data} scoreLabel={scoreLabel}
          activityChart={activityChart}
          start={start} end={end} setStart={setStart} setEnd={setEnd}
        />}
      </details>
      {paper && <section className="page-card readings tabular print-report">
        <ReportTables data={data} scoreLabel={scoreLabel} activity={sessions.slice(start, end + 1)} />
      </section>}
    </>
  );
}

function PreviousPeriod({ sessions, start, end }) {
  const [shown, setShown] = useState(false);
  const comparison = adjacentPeriods(sessions, start, end);
  if (!comparison) return null;
  const { previous, current, energyChange, weightChange } = comparison;
  const scale = Math.max(1, previous.energy, current.energy);
  return (
    <div className="period-comparison">
      <button type="button" className="page-link page-link-secondary"
        aria-expanded={shown} aria-controls="period-pair" onClick={() => setShown(!shown)}>
        {shown ? "Masquer la comparaison" : "Comparer à la période précédente"}
      </button>
      <div id="period-pair" hidden={!shown}>
        <p>Écart de dépense totale <strong>{energyChange}</strong> · Écart de poids en fin de période <strong>{weightChange}</strong></p>
        <div className="period-pair">
          {[previous, current].map(period => (
            <div key={period.dates}>
              <span>{period === previous ? "Avant" : "Sélection"} · {period.dates}</span>
              <strong>{formatMeasure(period.energy)} kcal</strong>
              <div className="period-track" aria-hidden="true"><span style={{ width: `${100 * period.energy / scale}%` }} /></div>
              <span>Dernier poids · {formatMeasure(period.weight)} kg</span>
            </div>
          ))}
        </div>
        <p>Seule la sélection figure dans le CSV et le bilan imprimé.</p>
      </div>
    </div>
  );
}

function ReportContent({ activityChart, data, scoreLabel, start, end, setStart, setEnd }) {
  const { sessions } = data.activity;
  const filtered = start !== 0 || end !== sessions.length - 1;
  const recent = recentWeekStart(sessions);
  const months = activityMonths(sessions);
  const selectedMonth = months.find(range => range.start === start && range.end === end);
  const activity = filtered ? sessions.slice(start, end + 1) : sessions;
  const suffix = filtered ? `_${activity.at(-1).day}` : "";
  const { sessions: averages } = data.averageSessions;

  return (
    <>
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
            {months.length > 1 && (
              <label>Par mois
                <select value={selectedMonth?.month ?? ""} onChange={event => {
                  const range = months.find(item => item.month === event.target.value);
                  if (!range) return;
                  setStart(range.start);
                  setEnd(range.end);
                }}>
                  <option value="" disabled>Choisir un mois</option>
                  {months.map(({ month, start }) =>
                    <option key={month} value={month}>{monthName.format(new Date(sessions[start].day))}</option>)}
                </select>
              </label>
            )}
            {recent > 0 && (
              <button type="button" className="page-link page-link-secondary"
                onClick={() => { setStart(recent); setEnd(sessions.length - 1); }}>
                7 jours au {sessions.at(-1).day.split("-").reverse().join("/")}
              </button>
            )}
            <button type="button" className="page-link page-link-secondary"
              onClick={() => { setStart(0); setEnd(sessions.length - 1); }}>
              Toute la période
            </button>
          </div>
          {activityChart && (
            <button type="button" className="page-link page-link-secondary inspect-range"
              onClick={() => activityChart.current.inspectRange(start, end)}>
              {start === end ? "Voir ce jour sur le graphique ↑" : "Épingler le début et voir la fin sur le graphique ↑"}
            </button>
          )}
          <p>Les moyennes par jour, les performances et la nutrition restent inchangées.</p>
          {filtered && <PreviousPeriod sessions={sessions} start={start} end={end} />}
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
      <ReportTables data={data} scoreLabel={scoreLabel} activity={activity} start={start} end={end} />
    </>
  );
}

function ReportTables({ data, scoreLabel, activity, start, end }) {
  const { sessions: averages } = data.averageSessions;
  const nutrition = data.user.keyData;
  const historyPanel = useRef(null);
  const longHistory = activity.length > 14;
  useLayoutEffect(() => {
    historyPanel.current.scrollTop = 0;
  }, [start, end]);

  return (
    <>
      <div className="report-heading">
        <h1>SportSee · Bilan individuel</h1>
        <p>Objectif du jour atteint à {scoreLabel} %</p>
      </div>
      <div className="reading-grid">
        <div ref={historyPanel} className={longHistory ? "reading-history" : undefined}
          role={longHistory ? "region" : undefined}
          aria-label={longHistory ? "Faire défiler les relevés d’activité" : undefined}
          tabIndex={longHistory ? 0 : undefined}>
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
        </div>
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
        Leur somme couvre uniquement les jours renseignés. Elle ne mesure pas la durée réelle des séances aux dates affichées.</p>
    </>
  );
}

export default memo(Readings);

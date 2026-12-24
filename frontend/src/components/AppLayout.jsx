import React, { useEffect, useRef, useState } from "react";
import { Outlet, useLocation, useMatch } from "react-router-dom";
import { AVAILABLE_USERS } from "../models/profiles";
import Header from "./Header";
import Sidebar from "./Sidebar";

const preferencesKey = "sportsee-view";
function readPreferences() {
  let stored;
  try {
    stored = localStorage.getItem(preferencesKey);
  } catch {
    return { profile: "12", tables: false, temporary: true };
  }
  let saved;
  try {
    saved = JSON.parse(stored);
  } catch {
    // Invalid settings can be replaced on the next change.
  }
  return {
    tables: saved?.tables === true,
    light: typeof saved?.light === "boolean" ? saved.light : undefined,
    profile: saved?.profile === "18" ? "18" : "12",
    temporary: false,
  };
}

function AppLayout() {
  const location = useLocation();
  const main = useRef(null);
  const comparisonReturn = useRef(null);
  // Stay consistent on Back without saving the choice in links or local storage.
  const comparisonNumbers = useState(false);
  const lastPath = useRef(location.pathname);
  useEffect(() => {
    const changed = lastPath.current !== location.pathname;
    lastPath.current = location.pathname;
    if (location.hash || !changed) return;
    main.current.focus({ preventScroll: true });
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [location]);
  // Both reports shorten the page on paper. Keep the viewport with
  // the current visit, even when printing from a browser shortcut.
  useEffect(() => {
    let top;
    function remember() {
      top ??= window.scrollY;
    }
    function restore() {
      if (top !== undefined) window.scrollTo({ top, behavior: "instant" });
      top = undefined;
    }
    window.addEventListener("beforeprint", remember);
    window.addEventListener("afterprint", restore);
    return () => {
      window.removeEventListener("beforeprint", remember);
      window.removeEventListener("afterprint", restore);
    };
  }, [location.key]);
  const [settings, setSettings] = useState(readPreferences);
  const { temporary, ...saved } = settings;
  // Read once per page load so a network change cannot displace a chart
  // someone is inspecting. Never persist an inferred choice.
  const [saveData] = useState(() => navigator.connection?.saveData === true);
  const preferences = { ...saved, light: saved.light ?? saveData };
  useEffect(() => {
    function refresh(event) {
      if (event.key === preferencesKey || event.key === null) setSettings(readPreferences());
    }
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, []);

  function update(change) {
    const next = { ...saved, ...change };
    try {
      localStorage.setItem(preferencesKey, JSON.stringify(next));
      setSettings({ ...next, temporary: false });
    } catch {
      setSettings({ ...next, temporary: true });
    }
  }
  const [missingId, setMissingId] = useState(null);
  const routeId = useMatch("/user/:id")?.params.id;
  // Keep the failed URL visible, but offer a working route out of a 404.
  const currentUserId = routeId && routeId === missingId
    ? (preferences.profile === routeId ? AVAILABLE_USERS.find(user => user.id !== routeId).id : preferences.profile)
    : routeId ?? preferences.profile;
  return (
    <div className="app-shell">
      <button type="button" className="skip-link" onClick={() => main.current.focus()}>
        Aller au contenu
      </button>
      <Header userId={currentUserId} />
      <div className="body-shell">
        <Sidebar userId={currentUserId} />
        <main className="main-content" ref={main} tabIndex={-1}>
          <Outlet context={{ preferences, update, temporary, comparisonReturn, comparisonNumbers, setMissingId, automaticLight: saved.light === undefined }} />
        </main>
      </div>
    </div>
  );
}

export default AppLayout;

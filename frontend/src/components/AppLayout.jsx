import React, { useEffect, useState } from "react";
import { Outlet, useLocation, useMatch } from "react-router-dom";
import Header from "./Header";
import Sidebar from "./Sidebar";

function HashScrollManager() {
  const location = useLocation();

  useEffect(() => {
    if (!location.hash) {
      window.scrollTo({ top: 0, left: 0, behavior: "auto" });
      return undefined;
    }

    const targetId = location.hash.slice(1);
    let attemptCount = 0;
    let timeoutId = 0;

    function scrollToTarget() {
      const targetElement = document.getElementById(targetId);

      if (targetElement) {
        const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        targetElement.focus({ preventScroll: true });
        targetElement.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
        return;
      }

      if (attemptCount >= 20) {
        return;
      }

      attemptCount += 1;
      timeoutId = window.setTimeout(scrollToTarget, 100);
    }

    scrollToTarget();

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [location.hash, location.pathname, location.key]);

  return null;
}

function AppLayout() {
  const [preferences, setPreferences] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("sportsee-view"));
      return { tables: saved?.tables === true, profile: saved?.profile === "18" ? "18" : "12" };
    } catch {
      return { tables: false, profile: "12" };
    }
  });
  const [temporary, setTemporary] = useState(false);
  function update(next) {
    setPreferences(next);
    try {
      localStorage.setItem("sportsee-view", JSON.stringify(next));
      setTemporary(false);
    } catch {
      setTemporary(true);
    }
  }
  const currentUserId = useMatch("/user/:id")?.params.id ?? preferences.profile;
  return (
    <div className="app-shell">
      <Header userId={currentUserId} />
      <div className="body-shell">
        <Sidebar userId={currentUserId} />
        <main className="main-content">
          <HashScrollManager />
          <Outlet context={{ preferences, update, temporary }} />
        </main>
      </div>
    </div>
  );
}

export default AppLayout;

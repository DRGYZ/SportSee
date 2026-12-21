import React, { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import AppLayout from "./components/AppLayout";
import HomePage from "./pages/HomePage";
import { Community, Settings } from "./pages/Preferences";

// A stale tab may request an old chunk after a new build. Reload only on
// request so a persistent network failure cannot cause a refresh loop.
function ProfileUnavailable() {
  return (
    <section className="page-card">
      <title>Graphiques indisponibles · SportSee</title>
      <h1 className="page-title">Graphiques indisponibles</h1>
      <p className="page-subtitle" role="alert">
        Le module des graphiques n’a pas pu être chargé. Vérifiez votre connexion et rechargez la page.
      </p>
      <button className="page-link" type="button" onClick={() => window.location.reload()}>
        Recharger la page
      </button>
    </section>
  );
}

const ProfilePage = lazy(() =>
  import("./pages/ProfilePage").catch(() => ({ default: ProfileUnavailable })),
);

function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<Navigate to="/user/12" replace />} />
        <Route path="/home" element={<HomePage />} />
        <Route path="/user/:id" element={
          <Suspense fallback={<><title>Profil · SportSee</title><p role="status">Chargement…</p></>}>
            <ProfilePage />
          </Suspense>
        } />
        <Route path="/settings" element={<Settings />} />
        <Route path="/community" element={<Community />} />
        <Route path="*" element={<Navigate to="/user/12" replace />} />
      </Route>
    </Routes>
  );
}

export default App;

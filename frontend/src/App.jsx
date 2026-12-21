import React, { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import AppLayout from "./components/AppLayout";
import HomePage from "./pages/HomePage";
import { Community, Settings } from "./pages/Preferences";

const ProfilePage = lazy(() => import("./pages/ProfilePage"));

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

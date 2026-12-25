import React from "react";
import { Navigate, Route, Routes, useOutletContext } from "react-router-dom";
import AppLayout from "./components/AppLayout";
import HomePage from "./pages/HomePage";
import Community from "./pages/Community";
import Settings from "./pages/Settings";
import ProfilePage from "./pages/ProfilePage";

function DefaultProfile() {
  const { preferences } = useOutletContext();
  return <Navigate to={`/user/${preferences.profile}/`} replace />;
}

function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<DefaultProfile />} />
        <Route path="/home" element={<HomePage />} />
        <Route path="/user/:id" element={<ProfilePage />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/community" element={<Community />} />
        <Route path="*" element={<DefaultProfile />} />
      </Route>
    </Routes>
  );
}

export default App;

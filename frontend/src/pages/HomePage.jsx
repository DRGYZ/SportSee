import React from "react";
import { Link, useOutletContext } from "react-router-dom";
import { AVAILABLE_USERS } from "../models/profiles";
import { measures } from "../models/measures";
import Jersey from "../components/Jersey";

export default function HomePage() {
  const { preferences } = useOutletContext();
  return (
    <section className="page-card roster">
      <title>Accueil · SportSee</title>
      <p className="page-kicker">SportSee · Accueil</p>
      <h1 className="page-title">Choisissez un profil</h1>
      <p className="page-subtitle">Retrouvez l’activité, les séances et les objectifs de chaque athlète.</p>
      <div className="profile-picker">
        {AVAILABLE_USERS.map(user => (
          <Link key={user.id} className="roster-link" to={`/user/${user.id}`}>
            <Jersey number={user.id} />
            <span>
              <span className="roster-id">N° {user.id}{preferences.profile === user.id && " · Par défaut"}</span>
              <strong>{user.name}</strong>
              Ouvrir le profil <span aria-hidden="true">→</span>
            </span>
          </Link>
        ))}
      </div>
      <nav className="roster-compare" aria-label="Comparer les profils">
        <h2>Comparer les profils</h2>
        {Object.entries(measures).map(([metric, { label }]) => (
          <Link className="page-link page-link-secondary" key={metric}
            to={metric === "minutes" ? "/community" : "/community/?mesure=" + metric}>
            {label} <span aria-hidden="true">↗</span>
          </Link>
        ))}
      </nav>
    </section>
  );
}

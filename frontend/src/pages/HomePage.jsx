import React from "react";
import { Link } from "react-router-dom";

const AVAILABLE_USERS = [
  {
    id: "12",
    name: "Karl Dovineau",
    description: "Retrouvez l’activité, les sessions et les performances de Karl.",
  },
  {
    id: "18",
    name: "Cecilia Ratorez",
    description: "Consultez les séances de Cecilia et sa progression vers son objectif.",
  },
];

function HomePage() {
  return (
    <section className="page-card">
      <title>Accueil · SportSee</title>
      <p className="page-kicker">Accueil</p>
      <h1 className="page-title">Bienvenue sur SportSee</h1>
      <p className="page-subtitle">
        Choisissez un profil pour explorer ses graphiques ou ouvrez Communauté pour comparer les deux semaines.
      </p>

      <div className="profile-picker">
        {AVAILABLE_USERS.map((user) => (
          <article key={user.id} className="profile-tile">
            <h2 className="profile-tile-title">{user.name}</h2>
            <p className="profile-tile-description">{user.description}</p>
            <Link className="page-link" aria-label={`Ouvrir le profil de ${user.name}`} to={`/user/${user.id}`}>
              Ouvrir le profil
            </Link>
          </article>
        ))}
      </div>
    </section>
  );
}

export default HomePage;

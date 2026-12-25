import React, { useSyncExternalStore } from "react";
import { Link, useOutletContext } from "react-router-dom";
import Jersey from "../components/Jersey";
import { AVAILABLE_USERS } from "../models/profiles";

function observeDataSaver(refresh) {
  const connection = navigator.connection;
  connection?.addEventListener?.("change", refresh);
  return () => connection?.removeEventListener?.("change", refresh);
}

export default function Settings() {
  const { preferences, update, temporary } = useOutletContext();
  const automaticLight = preferences.light === undefined;
  const saving = useSyncExternalStore(observeDataSaver, () => navigator.connection?.saveData === true);
  return (
    <section className="page-card settings">
      <title>Réglages · SportSee</title>
      <h1 className="page-title">Réglages</h1>
      <p className="page-subtitle" role="status">
        {temporary ? "Choix temporaires, stockage indisponible." : "Vos choix sont enregistrés dans ce navigateur."}
      </p>
      <label className="profile-choice">
        <Jersey number={preferences.profile} />
        <span>Profil par défaut</span>
        <select value={preferences.profile} onChange={event => update({ profile: event.target.value })}>
          {AVAILABLE_USERS.map(user => (
            <option key={user.id} value={user.id}>{user.name}</option>
          ))}
        </select>
      </label>
      <h2>Affichage du bilan</h2>
      <label className="view-choice">
        <input type="checkbox" checked={preferences.tables}
          onChange={event => update({ tables: event.target.checked })} />
        <span>Ouvrir les tableaux
          <small>Afficher les données sous les graphiques dès l’ouverture.</small>
        </span>
      </label>
      <label className="view-choice">
        <input id="light-mode" aria-describedby="light-source" type="checkbox" checked={preferences.light ?? saving}
          onChange={event => update({ light: event.target.checked })} />
        <span>Mode léger
          <small>Afficher les tableaux seuls. Charger les graphiques sur demande.</small>
        </span>
      </label>
      <div className="light-source">
        <p id="light-source" role="status">{automaticLight
          ? `Choix automatique · Économie de données ${saving ? "activée" : "non signalée"} par le navigateur.`
          : "Choix manuel"}</p>
        <button type="button" hidden={automaticLight} onClick={() => {
          document.getElementById("light-mode").focus();
          update({ light: undefined });
        }}>
          Suivre le navigateur
        </button>
      </div>
      <Link className="page-link" to={`/user/${preferences.profile}`}>Voir mon profil</Link>
    </section>
  );
}

import React from "react";
import { Link, useLocation } from "react-router-dom";
import { assetPath } from "../utils/assetPath";

const shortcuts = [
  ["activity", "Activité"],
  ["sessions", "Sessions"],
  ["performance", "Performance"],
  ["score", "Objectif"],
];

export default function Sidebar({ userId = "12" }) {
  const { pathname, hash } = useLocation();
  const profile = `/user/${encodeURIComponent(userId)}`;

  return (
    <nav className="left-sidebar" aria-label="Raccourcis des graphiques">
      {shortcuts.map(([id, label]) => (
        <Link
          key={id}
          to={`${profile}#${id}`}
          className="sidebar-icon-link"
          aria-current={pathname.replace(/\/$/, "") === profile && hash.split(":")[0] === `#${id}` ? "location" : undefined}
        >
          <img className="sidebar-icon-image" src={assetPath(`sidebar-${id}.png`)} alt="" />
          <span className="sidebar-shortcut-label">{label}</span>
        </Link>
      ))}
      <p className="sidebar-copyright">Copyright, SportSee 2020</p>
    </nav>
  );
}

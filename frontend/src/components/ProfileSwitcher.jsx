import React from "react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { AVAILABLE_USERS } from "../models/profiles";

export default function ProfileSwitcher({ userId }) {
  return (
    <div className="athlete-controls">
      <div className="profile-switcher" role="group" aria-label="Changer de profil athlète">
        {AVAILABLE_USERS.map(({ id, name }) => (
          <Link
            key={id}
            to={`/user/${id}`}
            className={`profile-tab${userId === id ? " is-active" : ""}`}
            aria-current={userId === id ? "page" : undefined}
          >
            <span>{name}</span>
            <span className="profile-tab-badge tabular">#{id}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

ProfileSwitcher.propTypes = { userId: PropTypes.string.isRequired };

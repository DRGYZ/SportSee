import React from "react";
import PropTypes from "prop-types";

export default function DayPicker({ label, days, selected, onSelect, className }) {
  function navigate(event, index) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const next = {
      ArrowLeft: (index + days.length - 1) % days.length,
      ArrowRight: (index + 1) % days.length,
      Home: 0,
      End: days.length - 1,
    }[event.key];
    if (!Number.isInteger(next)) return;
    event.preventDefault();
    event.currentTarget.parentElement.children[next].focus();
    onSelect?.(next);
  }

  return (
    <div className={className} role="group" aria-label={label}>
      {days.map(({ key, name, text }, index) => (
        <button
          key={key}
          type="button"
          className={`day-scrub-btn${index === selected ? " is-active" : ""}`}
          tabIndex={index === Math.max(0, selected) ? 0 : -1}
          aria-label={name}
          aria-pressed={index === selected}
          onClick={() => onSelect?.(index)}
          onKeyDown={event => navigate(event, index)}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

DayPicker.propTypes = {
  label: PropTypes.string.isRequired,
  days: PropTypes.arrayOf(PropTypes.shape({
    key: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
    name: PropTypes.string.isRequired,
    text: PropTypes.string.isRequired,
  })).isRequired,
  selected: PropTypes.number.isRequired,
  onSelect: PropTypes.func,
  className: PropTypes.string.isRequired,
};

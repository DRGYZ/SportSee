import React, { useLayoutEffect, useRef } from "react";
import PropTypes from "prop-types";

// A newly mounted week may still be outside a horizontally scrolling
// plot after focus() in WebKit. Align only the edges that are clipped.
function focusDay(group) {
  const button = group.querySelector('[tabindex="0"]');
  button?.focus({ preventScroll: true });
  button?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
}

export default function DayPicker({ label, days, selected, pinned, onSelect, className, pageSize = days.length }) {
  const first = days.findIndex(day => !day.disabled);
  const offset = Math.floor(Math.max(first, selected) / pageSize) * pageSize;
  const group = useRef(null);
  const moveFocus = useRef(false);

  // The target may be on another page. Only keyboard navigation requests
  // focus, so pointing at a chart never pulls focus from another control.
  useLayoutEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    focusDay(group.current);
  }, [selected]);

  function navigate(event, index) {
    if (event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return;
    const available = days.flatMap((day, i) => day.disabled ? [] : [i]);
    const position = available.indexOf(index);
    const next = {
      ArrowLeft: available.at(position - 1),
      ArrowRight: available[(position + 1) % available.length],
      Home: first,
      End: available.at(-1),
    }[event.key];
    if (!Number.isInteger(next)) return;
    event.preventDefault();
    if (next === selected) {
      // Hover can change the selection without moving keyboard focus.
      focusDay(group.current);
      return;
    }
    moveFocus.current = true;
    onSelect?.(next);
  }

  return (
    <div ref={group} className={className} role="group" aria-label={label}>
      {days.slice(offset, offset + pageSize).map(({ key, name, text, disabled }, index) => (
        <button
          key={key}
          disabled={disabled}
          type="button"
          className={`day-scrub-btn${offset + index === selected ? " is-active" : ""}`}
          tabIndex={offset + index === Math.max(first, selected) ? 0 : -1}
          data-pinned={offset + index === pinned || undefined}
          aria-label={offset + index === pinned ? name + " · Jour épinglé" : name}
          aria-pressed={offset + index === selected}
          onClick={() => onSelect?.(offset + index)}
          onKeyDown={event => navigate(event, offset + index)}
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
    disabled: PropTypes.bool,
  })).isRequired,
  pageSize: PropTypes.number,
  selected: PropTypes.number.isRequired,
  pinned: PropTypes.number,
  onSelect: PropTypes.func,
  className: PropTypes.string.isRequired,
};

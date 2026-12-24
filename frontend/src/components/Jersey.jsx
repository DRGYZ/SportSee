import React from "react";

export default function Jersey({ number }) {
  return (
    <svg viewBox="0 0 160 148" aria-hidden="true" className="jersey">
      <path fill="currentColor" d="M56 5 Q80 17 104 5 L132 17 158 54 130 74 120 62 V141 Q80 149 40 141 V62 L30 74 2 54 28 17Z" />
      <path fill="#fff" d="M58 5 Q80 15 102 5 Q99 27 80 38 Q61 27 58 5Z" />
      <path fill="none" stroke="#fff" strokeWidth="4" d="M8 48 35 67 M152 48 125 67 M31 22 48 17 M129 22 112 17" />
      <path fill="#000" opacity=".16" d="M40 62 51 84 47 132 120 129V141Q80 149 40 141Z" />
      <text x="79" y="106" textAnchor="middle" fill="#fff">{number}</text>
    </svg>
  );
}

import React from 'react';

export default function GlobeDomain({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 220 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`select-none ${className}`}
    >
      {/* Globe sphere */}
      <circle cx="110" cy="100" r="70" fill="#FFF9F0" stroke="#1C1512" strokeWidth="3.2" />

      {/* Meridian & latitude lines */}
      <ellipse cx="110" cy="100" rx="36" ry="70" stroke="#1C1512" strokeWidth="2.2" strokeDasharray="3 3" />
      <line x1="40" y1="100" x2="180" y2="100" stroke="#1C1512" strokeWidth="2.5" />
      <line x1="48" y1="70" x2="172" y2="70" stroke="#1C1512" strokeWidth="2" strokeDasharray="2 3" />
      <line x1="48" y1="130" x2="172" y2="130" stroke="#1C1512" strokeWidth="2" strokeDasharray="2 3" />

      {/* Orbiting elliptical ring */}
      <ellipse
        cx="110"
        cy="100"
        rx="95"
        ry="36"
        stroke="#B21236"
        strokeWidth="4"
        transform="rotate(-20 110 100)"
        strokeLinecap="round"
      />

      {/* Orbiting @ badge */}
      <g transform="translate(160, 50)">
        <circle cx="16" cy="16" r="18" fill="#F2C14E" stroke="#1C1512" strokeWidth="2.8" />
        <text
          x="16"
          y="23"
          textAnchor="middle"
          fill="#1C1512"
          fontSize="20"
          fontWeight="900"
          fontFamily="sans-serif"
        >
          @
        </text>
      </g>

      {/* Small .in / .com chips */}
      <g transform="translate(24, 130) rotate(-8)">
        <rect x="0" y="0" width="46" height="20" rx="10" fill="#B21236" stroke="#1C1512" strokeWidth="2" />
        <text x="23" y="14" textAnchor="middle" fill="#FFF9F0" fontSize="10" fontWeight="900" fontFamily="sans-serif">
          .IN
        </text>
      </g>
    </svg>
  );
}


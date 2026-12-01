import React from 'react';

export default function CablesIllustration({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 240 180"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`select-none ${className}`}
    >
      {/* Velcro strap band */}
      <rect
        x="95"
        y="45"
        width="50"
        height="90"
        rx="8"
        fill="#1C1512"
        stroke="#1C1512"
        strokeWidth="3"
      />
      <text
        x="120"
        y="94"
        textAnchor="middle"
        fill="#FFF9F0"
        fontSize="10"
        fontWeight="bold"
        fontFamily="sans-serif"
        transform="rotate(-90 120 94)"
      >
        PUKKA STRAP
      </text>

      {/* Cable 1 - Crimson */}
      <path
        d="M20 60 C50 60 70 65 95 65 L145 65 C170 65 190 55 220 55"
        stroke="#B21236"
        strokeWidth="10"
        strokeLinecap="round"
      />
      <path
        d="M20 60 C50 60 70 65 95 65 L145 65 C170 65 190 55 220 55"
        stroke="#1C1512"
        strokeWidth="2.5"
        strokeLinecap="round"
        fill="none"
      />

      {/* Cable 2 - Butter */}
      <path
        d="M20 90 C50 90 70 85 95 85 L145 85 C170 85 190 95 220 95"
        stroke="#F2C14E"
        strokeWidth="10"
        strokeLinecap="round"
      />
      <path
        d="M20 90 C50 90 70 85 95 85 L145 85 C170 85 190 95 220 95"
        stroke="#1C1512"
        strokeWidth="2.5"
        strokeLinecap="round"
        fill="none"
      />

      {/* Cable 3 - Deep Crimson */}
      <path
        d="M20 120 C50 120 70 115 95 115 L145 115 C170 115 190 125 220 125"
        stroke="#8E0E2B"
        strokeWidth="10"
        strokeLinecap="round"
      />
      <path
        d="M20 120 C50 120 70 115 95 115 L145 115 C170 115 190 125 220 125"
        stroke="#1C1512"
        strokeWidth="2.5"
        strokeLinecap="round"
        fill="none"
      />

      {/* Small RJ45 connectors on ends */}
      <rect x="10" y="52" width="14" height="16" rx="3" fill="#FFF9F0" stroke="#1C1512" strokeWidth="2" />
      <rect x="10" y="82" width="14" height="16" rx="3" fill="#FFF9F0" stroke="#1C1512" strokeWidth="2" />
      <rect x="10" y="112" width="14" height="16" rx="3" fill="#FFF9F0" stroke="#1C1512" strokeWidth="2" />

      <rect x="216" y="47" width="14" height="16" rx="3" fill="#FFF9F0" stroke="#1C1512" strokeWidth="2" />
      <rect x="216" y="87" width="14" height="16" rx="3" fill="#FFF9F0" stroke="#1C1512" strokeWidth="2" />
      <rect x="216" y="117" width="14" height="16" rx="3" fill="#FFF9F0" stroke="#1C1512" strokeWidth="2" />
    </svg>
  );
}


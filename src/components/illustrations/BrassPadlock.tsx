import React from 'react';

export default function BrassPadlock({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 200 220"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`select-none ${className}`}
    >
      {/* Heavy Steel Shackle */}
      <path
        d="M60 100 L60 60 C60 38 78 20 100 20 C122 20 140 38 140 60 L140 100"
        stroke="#1C1512"
        strokeWidth="14"
        strokeLinecap="round"
      />
      <path
        d="M60 100 L60 60 C60 38 78 20 100 20 C122 20 140 38 140 60 L140 100"
        stroke="#FFF9F0"
        strokeWidth="6"
        strokeLinecap="round"
      />

      {/* Solid Brass Body */}
      <rect
        x="36"
        y="90"
        width="128"
        height="110"
        rx="22"
        fill="#F2C14E"
        stroke="#1C1512"
        strokeWidth="3.5"
      />

      {/* Lock face plate in Crimson */}
      <rect
        x="50"
        y="104"
        width="100"
        height="82"
        rx="14"
        fill="#B21236"
        stroke="#1C1512"
        strokeWidth="2.5"
      />

      {/* Keyhole */}
      <circle cx="100" cy="136" r="8" fill="#1C1512" />
      <polygon points="96,138 104,138 106,158 94,158" fill="#1C1512" />

      {/* Handwritten SSL stamp badge */}
      <g transform="translate(112, 175) rotate(-6)">
        <rect x="0" y="0" width="70" height="20" rx="10" fill="#FFF9F0" stroke="#1C1512" strokeWidth="2" />
        <text x="35" y="14" textAnchor="middle" fill="#B21236" fontSize="9" fontWeight="900" fontFamily="sans-serif">
          FREE SSL
        </text>
      </g>
    </svg>
  );
}


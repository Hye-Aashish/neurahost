import React from 'react';

export default function SingleServer({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 280 140"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`select-none ${className}`}
    >
      {/* Soft shadow */}
      <ellipse cx="140" cy="128" rx="110" ry="10" fill="#1C1512" fillOpacity="0.1" />

      {/* Main Server 1U Chassis */}
      <rect
        x="20"
        y="30"
        width="240"
        height="76"
        rx="14"
        fill="#FFF9F0"
        stroke="#1C1512"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />

      {/* Left crimson accent panel */}
      <path
        d="M20 44 C20 36 26 30 34 30 L65 30 L65 106 L34 106 C26 106 20 100 20 92 Z"
        fill="#B21236"
        stroke="#1C1512"
        strokeWidth="3"
      />

      {/* Power switch toggle */}
      <rect x="36" y="56" width="16" height="24" rx="4" fill="#F2C14E" stroke="#1C1512" strokeWidth="2" />
      <circle cx="44" cy="68" r="3.5" fill="#1C1512" />

      {/* Drive bays */}
      <rect x="80" y="44" width="28" height="48" rx="4" fill="#F5EDE0" stroke="#1C1512" strokeWidth="2" />
      <line x1="86" y1="82" x2="102" y2="82" stroke="#B21236" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="94" cy="54" r="3" fill="#1E7B4F" />

      <rect x="116" y="44" width="28" height="48" rx="4" fill="#F5EDE0" stroke="#1C1512" strokeWidth="2" />
      <line x1="122" y1="82" x2="138" y2="82" stroke="#B21236" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="130" cy="54" r="3" fill="#1E7B4F" />

      {/* Air vents */}
      <line x1="160" y1="52" x2="200" y2="52" stroke="#1C1512" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="160" y1="64" x2="200" y2="64" stroke="#1C1512" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="160" y1="76" x2="200" y2="76" stroke="#1C1512" strokeWidth="2.5" strokeLinecap="round" />

      {/* Pulsing LED status */}
      <circle cx="225" cy="54" r="5" fill="#1E7B4F" stroke="#1C1512" strokeWidth="1.8" />
      <circle cx="242" cy="54" r="5" fill="#F2C14E" stroke="#1C1512" strokeWidth="1.8" />
      
      {/* Node label */}
      <text x="233" y="78" textAnchor="middle" fill="#1C1512" fontSize="9" fontWeight="900" fontFamily="monospace">
        BOM-01
      </text>
    </svg>
  );
}


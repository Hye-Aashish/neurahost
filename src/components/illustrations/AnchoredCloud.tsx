import React from 'react';

export default function AnchoredCloud({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 240 210"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`select-none ${className}`}
    >
      {/* Cloud body */}
      <path
        d="M60 90 C45 90 32 102 32 118 C32 134 45 146 62 146 L178 146 C195 146 208 132 208 116 C208 101 197 88 182 86 C180 62 160 42 135 42 C115 42 98 54 91 72 C82 66 70 68 62 76 C55 83 56 88 60 90 Z"
        fill="#FFF9F0"
        stroke="#1C1512"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />

      {/* Cloud eyes (cute human face touch) */}
      <circle cx="95" cy="105" r="3.5" fill="#1C1512" />
      <circle cx="145" cy="105" r="3.5" fill="#1C1512" />
      {/* Friendly little smile */}
      <path d="M114 116 C118 122 122 122 126 116" stroke="#1C1512" strokeWidth="2.5" strokeLinecap="round" />

      {/* Heavy chain links anchoring the cloud */}
      <g stroke="#1C1512" strokeWidth="3" fill="#B21236">
        <rect x="112" y="146" width="16" height="12" rx="4" />
        <rect x="114" y="156" width="12" height="14" rx="3" fill="#FFF9F0" />
        <rect x="112" y="168" width="16" height="12" rx="4" />
        <rect x="114" y="178" width="12" height="14" rx="3" fill="#FFF9F0" />
      </g>

      {/* Heavy iron anchor base */}
      <rect x="70" y="190" width="100" height="14" rx="4" fill="#1C1512" stroke="#1C1512" strokeWidth="2" />
      <text x="120" y="200" textAnchor="middle" fill="#F2C14E" fontSize="8" fontWeight="900" fontFamily="sans-serif">
        IRON BEDROCK
      </text>
    </svg>
  );
}


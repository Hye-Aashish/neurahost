import React from 'react';

export default function EngineerHands({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 280 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`select-none ${className}`}
    >
      {/* Laptop Screen outer bezel */}
      <rect
        x="50"
        y="30"
        width="180"
        height="115"
        rx="12"
        fill="#1C1512"
        stroke="#1C1512"
        strokeWidth="3.2"
      />

      {/* Screen display inner (Warm Cream terminal) */}
      <rect
        x="60"
        y="40"
        width="160"
        height="95"
        rx="6"
        fill="#FFF9F0"
        stroke="#1C1512"
        strokeWidth="2"
      />

      {/* Terminal traffic light dots */}
      <circle cx="72" cy="50" r="3" fill="#B21236" />
      <circle cx="82" cy="50" r="3" fill="#F2C14E" />
      <circle cx="92" cy="50" r="3" fill="#1E7B4F" />

      {/* Terminal prompt lines */}
      <text x="70" y="68" fill="#1C1512" fontSize="9" fontFamily="monospace" fontWeight="bold">
        $ ping bom-1.neurahost.in
      </text>
      <text x="70" y="82" fill="#1E7B4F" fontSize="9" fontFamily="monospace" fontWeight="bold">
        64 bytes: time=0.8ms
      </text>
      <text x="70" y="96" fill="#1C1512" fontSize="9" fontFamily="monospace">
        0 packets dropped
      </text>
      <text x="70" y="110" fill="#B21236" fontSize="9" fontFamily="monospace" fontWeight="bold">
        status: 100% HEALTHY
      </text>

      {/* Laptop Keyboard Deck base */}
      <path
        d="M30 145 L250 145 L235 170 L45 170 Z"
        fill="#F5EDE0"
        stroke="#1C1512"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      {/* Trackpad */}
      <rect x="120" y="150" width="40" height="15" rx="3" fill="#FFF9F0" stroke="#1C1512" strokeWidth="1.5" />

      {/* Left Human Hand holding laptop edge */}
      <g stroke="#1C1512" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" fill="#F2C14E">
        <path d="M22 135 C15 145 15 160 25 172 C32 178 40 178 48 170 L48 145 Z" />
        {/* Thumb touching chassis */}
        <path d="M42 138 C42 130 35 130 32 138" fill="#FFF9F0" />
      </g>

      {/* Right Human Hand holding laptop edge */}
      <g stroke="#1C1512" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" fill="#F2C14E">
        <path d="M258 135 C265 145 265 160 255 172 C248 178 240 178 232 170 L232 145 Z" />
        {/* Thumb touching chassis */}
        <path d="M238 138 C238 130 245 130 248 138" fill="#FFF9F0" />
      </g>
    </svg>
  );
}


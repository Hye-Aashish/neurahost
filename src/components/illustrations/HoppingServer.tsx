import React from 'react';

export default function HoppingServer({ className = '' }: { className?: string }) {
  return (
    <div className={`inline-block ${className}`}>
      <svg
        viewBox="0 0 160 140"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-auto animate-hop"
      >
        {/* Shadow under feet that scales */}
        <ellipse cx="80" cy="132" rx="45" ry="7" fill="#1C1512" fillOpacity="0.25" />

        {/* Server Box Body */}
        <rect
          x="25"
          y="35"
          width="110"
          height="65"
          rx="14"
          fill="#FFF9F0"
          stroke="#1C1512"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />

        {/* Top Handle */}
        <path
          d="M60 35 L60 22 C60 18 66 14 80 14 C94 14 100 18 100 22 L100 35"
          stroke="#1C1512"
          strokeWidth="3.2"
          strokeLinecap="round"
          fill="none"
        />

        {/* Cute Face Features */}
        {/* Left eye blinking */}
        <circle cx="62" cy="62" r="4.5" fill="#1C1512" />
        {/* Right eye friendly wink */}
        <circle cx="98" cy="62" r="4.5" fill="#1C1512" />
        {/* Big confident smile */}
        <path
          d="M72 74 C76 80 84 80 88 74"
          stroke="#B21236"
          strokeWidth="3"
          strokeLinecap="round"
          fill="none"
        />

        {/* Cheerful blush spots */}
        <circle cx="50" cy="72" r="4" fill="#F2C14E" fillOpacity="0.8" />
        <circle cx="110" cy="72" r="4" fill="#F2C14E" fillOpacity="0.8" />

        {/* Two little running feet */}
        <rect x="52" y="100" width="14" height="24" rx="7" fill="#B21236" stroke="#1C1512" strokeWidth="2.5" />
        <rect x="94" y="100" width="14" height="24" rx="7" fill="#B21236" stroke="#1C1512" strokeWidth="2.5" />

        {/* Tiny blinking green LED on forehead */}
        <circle cx="80" cy="45" r="3.5" fill="#1E7B4F" className="animate-pulse" />
      </svg>
    </div>
  );
}


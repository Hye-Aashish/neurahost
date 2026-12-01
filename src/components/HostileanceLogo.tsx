'use client';

import React from 'react';

interface LogoProps {
  className?: string;
  height?: number;
  light?: boolean;
}

export default function HostileanceLogo({
  className = '',
  height = 36,
  light = true,
}: LogoProps) {
  const iconSize = Math.round(height * 0.95);

  return (
    <div className={`inline-flex items-center gap-3 select-none ${className}`}>
      {/* 3D Isometric Folded Tech Hexagon Icon matching Image 2 */}
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0 drop-shadow-[0_0_12px_rgba(0,162,255,0.45)]"
      >
        {/* Left vertical facet */}
        <path
          d="M12 6L4 14V34L12 42V31L8 27V21L12 17V6Z"
          fill="url(#host-grad-left)"
        />
        {/* Right vertical facet */}
        <path
          d="M36 6L44 14V34L36 42V31L40 27V21L36 17V6Z"
          fill="url(#host-grad-right)"
        />
        {/* Center top angled crossbar */}
        <path
          d="M12 17L24 7L36 17L31 22L24 16L17 22L12 17Z"
          fill="url(#host-grad-top)"
        />
        {/* Center bottom angled crossbar */}
        <path
          d="M12 31L24 41L36 31L31 26L24 32L17 26L12 31Z"
          fill="url(#host-grad-bot)"
        />
        {/* Center core highlight */}
        <rect
          x="18"
          y="21"
          width="12"
          height="6"
          rx="1"
          fill="#00E5FF"
          className="animate-pulse"
        />

        <defs>
          <linearGradient id="host-grad-left" x1="4" y1="6" x2="12" y2="42" gradientUnits="userSpaceOnUse">
            <stop stopColor="#0052FF" />
            <stop offset="1" stopColor="#0035A8" />
          </linearGradient>
          <linearGradient id="host-grad-right" x1="44" y1="6" x2="36" y2="42" gradientUnits="userSpaceOnUse">
            <stop stopColor="#00D2FF" />
            <stop offset="1" stopColor="#0066FF" />
          </linearGradient>
          <linearGradient id="host-grad-top" x1="12" y1="7" x2="36" y2="22" gradientUnits="userSpaceOnUse">
            <stop stopColor="#38BDF8" />
            <stop offset="1" stopColor="#0070F3" />
          </linearGradient>
          <linearGradient id="host-grad-bot" x1="12" y1="26" x2="36" y2="41" gradientUnits="userSpaceOnUse">
            <stop stopColor="#0070F3" />
            <stop offset="1" stopColor="#0040C8" />
          </linearGradient>
        </defs>
      </svg>

      {/* Brand Typography */}
      <div className="flex flex-col">
        <span
          className={`font-display font-black tracking-[0.06em] uppercase leading-none ${
            light ? 'text-white' : 'text-ink'
          }`}
          style={{ fontSize: `${Math.round(height * 0.52)}px` }}
        >
          HOSTILEANCE
        </span>
        <span
          className={`font-body text-[10px] tracking-wider leading-none mt-1 font-medium ${
            light ? 'text-cyan-300/80' : 'text-ink-muted'
          }`}
        >
          Powering Your Ideas
        </span>
      </div>
    </div>
  );
}


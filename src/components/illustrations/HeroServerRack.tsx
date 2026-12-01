'use client';

import React, { useState } from 'react';
import { useAppStore } from '@/lib/store';
import confetti from 'canvas-confetti';

interface HeroServerRackProps {
  className?: string;
}

export default function HeroServerRack({ className = '' }: HeroServerRackProps) {
  const [isHovered, setIsHovered] = useState(false);
  const [doorOpen, setDoorOpen] = useState(false);
  const [ledPhase, setLedPhase] = useState(0);
  const triggerEasterEgg = useAppStore((s) => s.triggerEasterEgg);

  const handleChaiClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    triggerEasterEgg();
    
    try {
      confetti({
        particleCount: 50,
        spread: 70,
        origin: { y: 0.35 },
        colors: ['#B21236', '#F2C14E', '#1C1512', '#FFF9F0', '#1E7B4F'],
      });
    } catch {}
  };

  const handleRackClick = () => {
    setDoorOpen(!doorOpen);
    setLedPhase((prev) => (prev + 1) % 4);
  };

  return (
    <div className={`relative flex flex-col items-center select-none ${className}`}>
      <div
        className="relative w-full cursor-pointer group"
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        onClick={handleRackClick}
        title="Click rack chassis to inspect server blades • Click chai glass for easter egg"
      >
        <svg
          viewBox="0 0 540 480"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={`w-full h-auto drop-shadow-2xl transition-all duration-300 ${
            isHovered ? 'scale-[1.015]' : ''
          }`}
        >
          {/* Shadow Base */}
          <ellipse cx="270" cy="458" rx="220" ry="16" fill="#1C1512" fillOpacity="0.14" />

          {/* RACK MAIN CHASSIS (Industrial 4U Cabinet) */}
          <g id="rack-cabinet">
            {/* Outer Heavy Steel Casing */}
            <rect
              x="70"
              y="75"
              width="400"
              height="365"
              rx="18"
              fill="#FFF9F0"
              stroke="#1C1512"
              strokeWidth="2.8"
            />

            {/* Left Mounting Rail (Blackened Steel) */}
            <path
              d="M70 85 C70 79 75 75 81 75 L110 75 L110 440 L81 440 C75 440 70 436 70 430 Z"
              fill="#1C1512"
            />

            {/* Right Mounting Rail */}
            <path
              d="M430 75 L459 75 C465 75 470 79 470 85 L470 430 C470 436 465 440 459 440 L430 440 Z"
              fill="#1C1512"
            />

            {/* Precision Rack Mount Holes Left */}
            {[110, 155, 200, 245, 290, 335, 380, 415].map((y, i) => (
              <circle key={`hole-l-${i}`} cx="90" cy={y} r="3.5" fill="#FFF9F0" />
            ))}

            {/* Precision Rack Mount Holes Right */}
            {[110, 155, 200, 245, 290, 335, 380, 415].map((y, i) => (
              <circle key={`hole-r-${i}`} cx="450" cy={y} r="3.5" fill="#FFF9F0" />
            ))}

            {/* Top Bezel Header Plate */}
            <path
              d="M70 90 C70 82 76 75 84 75 L456 75 C464 75 470 82 470 90 L470 108 L70 108 Z"
              fill="#B21236"
              stroke="#1C1512"
              strokeWidth="2.5"
            />

            {/* Center Header Badge */}
            <rect x="170" y="82" width="200" height="20" rx="6" fill="#F2C14E" stroke="#1C1512" strokeWidth="2" />
            <text x="270" y="96" textAnchor="middle" fill="#1C1512" fontSize="10" fontWeight="900" fontFamily="monospace" letterSpacing="1.5">
              NEURAHOST • BOM-1 TIER-4
            </text>
          </g>

          {/* 4 HIGH-DENSITY SERVER BLADES */}
          
          {/* BLADE 1: Edge Compute & Load Balancer */}
          <g id="blade-1" transform="translate(122, 118)">
            <rect x="0" y="0" width="296" height="68" rx="8" fill="#FFF9F0" stroke="#1C1512" strokeWidth="2.2" />
            
            {/* 3 Hot-Swap Drive Trays */}
            {[12, 54, 96].map((x, i) => (
              <g key={`drive-1-${i}`}>
                <rect x={x} y="14" width="36" height="40" rx="4" fill="#F5EDE0" stroke="#1C1512" strokeWidth="1.6" />
                <rect x={x + 6} y="44" width="24" height="4" rx="2" fill="#B21236" />
                <circle cx={x + 18} cy="24" r="2.5" fill="#1E7B4F" className="animate-pulse" />
              </g>
            ))}

            {/* Air Intake Honeycomb Slits */}
            {[146, 160, 174, 188, 202].map((x) => (
              <line key={x} x1={x} y1="18" x2={x} y2="50" stroke="#1C1512" strokeWidth="1.8" strokeLinecap="round" />
            ))}

            {/* Diagnostic LED cluster */}
            <circle cx="230" cy="24" r="4" fill="#1E7B4F" />
            <circle cx="244" cy="24" r="4" fill="#F2C14E" />
            <circle cx="258" cy="24" r="4" fill={isHovered ? '#1E7B4F' : '#B21236'} />
            <circle cx="272" cy="24" r="4" fill="#1E7B4F" />

            {/* Status read out */}
            <rect x="226" y="36" width="54" height="18" rx="4" fill="#1C1512" />
            <text x="253" y="49" textAnchor="middle" fill="#FFF9F0" fontSize="9" fontWeight="bold" fontFamily="monospace">
              99.99%
            </text>
          </g>

          {/* BLADE 2: Gen4 NVMe All-Flash Array */}
          <g id="blade-2" transform="translate(122, 194)">
            <rect x="0" y="0" width="296" height="68" rx="8" fill="#FFF9F0" stroke="#1C1512" strokeWidth="2.2" />
            
            {/* 8 NVMe Drive Bays */}
            {[10, 36, 62, 88, 114, 140, 166, 192].map((x, i) => (
              <g key={`nvme-${i}`}>
                <rect x={x} y="12" width="20" height="44" rx="3" fill="#F5EDE0" stroke="#1C1512" strokeWidth="1.5" />
                <circle cx={x + 10} cy="20" r="2" fill={i % 2 === (ledPhase % 2) ? '#1E7B4F' : '#F2C14E'} />
                <line x1={x + 4} y1="46" x2={x + 16} y2="46" stroke="#B21236" strokeWidth="1.8" strokeLinecap="round" />
              </g>
            ))}

            {/* Digital IOPS Display */}
            <rect x="224" y="16" width="60" height="36" rx="6" fill="#1C1512" />
            <text x="254" y="30" textAnchor="middle" fill="#F2C14E" fontSize="9" fontWeight="900" fontFamily="monospace">
              385K IOPS
            </text>
            <text x="254" y="44" textAnchor="middle" fill="#1E7B4F" fontSize="8" fontWeight="bold" fontFamily="monospace">
              0.8ms PING
            </text>
          </g>

          {/* BLADE 3: Bare Metal AMD EPYC Host */}
          <g id="blade-3" transform="translate(122, 270)">
            <rect x="0" y="0" width="296" height="68" rx="8" fill="#B21236" stroke="#1C1512" strokeWidth="2.2" />
            
            {/* Dual High-Static Pressure Fans */}
            <circle cx="45" cy="34" r="22" fill="#FFF9F0" stroke="#1C1512" strokeWidth="2" />
            <circle cx="45" cy="34" r="7" fill="#1C1512" />
            <path
              d="M45 16 L45 52 M27 34 L63 34"
              stroke="#1C1512"
              strokeWidth="2"
              className={isHovered ? 'animate-spin' : ''}
              style={{ transformOrigin: '45px 34px' }}
            />

            <circle cx="105" cy="34" r="22" fill="#FFF9F0" stroke="#1C1512" strokeWidth="2" />
            <circle cx="105" cy="34" r="7" fill="#1C1512" />
            <path
              d="M105 16 L105 52 M87 34 L123 34"
              stroke="#1C1512"
              strokeWidth="2"
              className={isHovered ? 'animate-spin' : ''}
              style={{ transformOrigin: '105px 34px' }}
            />

            {/* Specs Plaque */}
            <rect x="150" y="18" width="134" height="32" rx="6" fill="#F2C14E" stroke="#1C1512" strokeWidth="2" />
            <text x="217" y="38" textAnchor="middle" fill="#1C1512" fontSize="11" fontWeight="900" fontFamily="monospace">
              128c • 512GB ECC
            </text>
          </g>

          {/* BLADE 4: Redundant 100Gbps Network Core */}
          <g id="blade-4" transform="translate(122, 346)">
            <rect x="0" y="0" width="296" height="68" rx="8" fill="#FFF9F0" stroke="#1C1512" strokeWidth="2.2" />
            
            {/* Heavy Power Toggle */}
            <rect x="16" y="20" width="24" height="28" rx="4" fill="#B21236" stroke="#1C1512" strokeWidth="1.8" />
            <circle cx="28" cy="34" r="5" fill="#F2C14E" />

            {/* SFP28 100Gbps Fiber Ports */}
            {[58, 80, 102, 124, 146, 168].map((x, i) => (
              <g key={`port-${i}`}>
                <rect x={x} y="24" width="16" height="20" rx="3" fill="#1C1512" />
                <circle cx={x + 8} cy="18" r="2" fill="#1E7B4F" className="animate-pulse" />
              </g>
            ))}

            {/* Live Uplink readout */}
            <text x="240" y="40" textAnchor="middle" fill="#1E7B4F" fontSize="12" fontWeight="900" fontFamily="monospace">
              ● 100 Gbps
            </text>
          </g>

          {/* NEAT DRAPING FIBER CABLES */}
          <path
            d="M198 386 C198 420 170 432 150 442 C135 448 110 446 95 438"
            stroke="#F2C14E"
            strokeWidth="5"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M198 386 C198 420 170 432 150 442 C135 448 110 446 95 438"
            stroke="#1C1512"
            strokeWidth="1.8"
            strokeLinecap="round"
            fill="none"
          />

          <path
            d="M218 386 C218 424 250 435 280 444 C310 450 350 448 380 440"
            stroke="#B21236"
            strokeWidth="5"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M218 386 C218 424 250 435 280 444 C310 450 350 448 380 440"
            stroke="#1C1512"
            strokeWidth="1.8"
            strokeLinecap="round"
            fill="none"
          />

          {/* FRONT PERFORATED MESH DOOR */}
          <g
            id="mesh-door"
            className="transition-all duration-500 origin-left"
            style={{
              transform: doorOpen ? 'rotateY(-78deg) scaleX(0.18)' : 'rotateY(0deg)',
              opacity: doorOpen ? 0.25 : 0.95,
            }}
          >
            <rect
              x="115"
              y="112"
              width="310"
              height="308"
              rx="8"
              fill="#B21236"
              fillOpacity="0.06"
              stroke="#B21236"
              strokeWidth="2"
              strokeDasharray="4 4"
            />
            {/* Flush Recessed Door Handle */}
            <rect x="408" y="235" width="10" height="60" rx="5" fill="#1C1512" stroke="#FFF9F0" strokeWidth="2" />
          </g>

          {/* REFINED CUTTING CHAI GLASS (SUBTLE EASTER EGG) */}
          <g
            id="chai-cup"
            className="transition-transform duration-200 hover:scale-110 cursor-pointer"
            onClick={handleChaiClick}
            transform="translate(365, 14)"
          >
            {/* Gentle steam wisps */}
            <path
              d="M18 16 C16 10 22 6 20 0 M26 16 C24 10 30 6 28 0"
              stroke="#B21236"
              strokeWidth="2.2"
              strokeLinecap="round"
              className="animate-pulse"
            />

            {/* Glass body */}
            <polygon
              points="10,18 34,18 30,60 14,60"
              fill="#FFF9F0"
              stroke="#1C1512"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />

            {/* Chai amber tea level */}
            <polygon
              points="12,28 32,28 29,57 15,57"
              fill="#F2C14E"
              stroke="#1C1512"
              strokeWidth="1.2"
            />

            {/* Subtle Pill Tag */}
            <g transform="translate(40, 26) rotate(-4)">
              <rect x="0" y="0" width="76" height="18" rx="9" fill="#F2C14E" stroke="#1C1512" strokeWidth="1.8" />
              <text x="38" y="12" textAnchor="middle" fill="#1C1512" fontSize="8.5" fontWeight="900" fontFamily="sans-serif">
                CHAI READY ☕
              </text>
            </g>
          </g>
        </svg>
      </div>

      {/* REFINED HARDWARE TELEMETRY BADGE */}
      <div className="flex items-center gap-3 mt-3 font-mono text-xs">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-paper border border-ink text-ink shadow-sm">
          <span className="w-2 h-2 rounded-full bg-success animate-pulse" />
          <span>{doorOpen ? 'Chassis Bays Exposed' : 'Rack 04 Sealed & Cooled (18.2°C)'}</span>
        </div>
        <button
          onClick={handleRackClick}
          className="text-crimson hover:underline font-bold text-xs"
        >
          {doorOpen ? 'Close Door' : 'Inspect Racks →'}
        </button>
      </div>
    </div>
  );
}

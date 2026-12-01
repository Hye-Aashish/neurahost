import React from 'react';
import Link from 'next/link';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { ArrowLeft, Home, Search } from 'lucide-react';

function LostServerIllustration() {
  return (
    <svg viewBox="0 0 320 220" className="w-full max-w-sm mx-auto select-none">
      {/* Server box tilted */}
      <g transform="rotate(-6 160 110)">
        <rect
          x="40"
          y="50"
          width="240"
          height="110"
          rx="18"
          fill="#FFF9F0"
          stroke="#1C1512"
          strokeWidth="3.5"
        />
        {/* Confused face */}
        <circle cx="110" cy="100" r="5" fill="#1C1512" />
        <circle cx="170" cy="100" r="5" fill="#1C1512" />
        <ellipse cx="140" cy="125" rx="14" ry="8" fill="#B21236" />
        {/* Blinking amber LED */}
        <circle cx="240" cy="80" r="6" fill="#F2C14E" className="animate-ping" />
        <circle cx="240" cy="80" r="6" fill="#F2C14E" />

        {/* Loose disconnected unplugged cable */}
        <path
          d="M260 140 C280 150 290 170 270 190"
          stroke="#B21236"
          strokeWidth="6"
          strokeLinecap="round"
          fill="none"
        />
        <path
          d="M260 140 C280 150 290 170 270 190"
          stroke="#1C1512"
          strokeWidth="2"
          strokeLinecap="round"
          fill="none"
        />
        <rect x="264" y="185" width="16" height="12" rx="3" fill="#1C1512" />
      </g>
    </svg>
  );
}

export default function NotFound() {
  return (
    <div className="min-h-screen bg-white text-ink flex flex-col justify-between">
      <Navbar />

      <main className="py-20 px-4 sm:px-6 lg:px-8 text-center my-auto">
        <div className="max-w-xl mx-auto card-pukka p-8 sm:p-12 bg-white border border-hairline">
          <LostServerIllustration />

          <span className="inline-block px-3 py-1 rounded-full bg-crimson text-paper font-mono text-xs font-bold my-4">
            ERROR 404: PACKET DROPPED
          </span>

          <h1 className="font-display font-black text-4xl sm:text-5xl text-ink uppercase tracking-tight mb-3">
            THIS RACK DOES NOT EXIST<span className="text-crimson">.</span>
          </h1>

          <p className="font-body text-base text-ink-muted leading-relaxed mb-8">
            Lagta hai packet galat switch port pe chala gaya. The page or node you requested has been moved, unplugged, or never existed in this rack.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link href="/" className="btn-pukka w-full sm:w-auto text-xs py-3 px-6 flex items-center justify-center gap-2">
              <Home className="w-4 h-4" />
              <span>Back to Safe Ground (Home)</span>
            </Link>
            <Link href="/pricing" className="btn-paper w-full sm:w-auto text-xs py-3 px-6 flex items-center justify-center gap-2">
              <Search className="w-4 h-4" />
              <span>Browse Hosting Plans</span>
            </Link>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}


'use client';

import React from 'react';
import Image from 'next/image';

interface NeuraHostLogoProps {
  className?: string;
  variant?: 'dark' | 'light';
  height?: number;
}

export default function NeuraHostLogo({
  className = '',
  variant = 'dark',
  height = 36,
}: NeuraHostLogoProps) {
  const src = variant === 'light' ? '/logo-light.png' : '/logo.png';

  return (
    <div className={`inline-flex items-center select-none ${className}`}>
      <Image
        src={src}
        alt="NEURAHOST — Serious Infrastructure"
        width={Math.round(height * 5.2)}
        height={height}
        className="h-auto w-auto object-contain"
        style={{ maxHeight: `${height}px` }}
        priority
      />
    </div>
  );
}

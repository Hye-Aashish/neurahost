'use client';

import Image from 'next/image';
import { useBranding } from './BrandingProvider';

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

  const { logoUrl, platformName } = useBranding();

  if (logoUrl) {
    return (
      <div className={`inline-flex items-center select-none ${className}`}>
        {/* A custom logo can live on any host, which next/image does not allow. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logoUrl} alt={platformName || 'Logo'} className="w-auto object-contain" style={{ height, maxWidth: height * 6 }} />
      </div>
    );
  }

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

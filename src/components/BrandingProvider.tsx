'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import type { NxBrandingSettings } from '@/lib/nexdeploy/types';

type Branding = Pick<
  NxBrandingSettings,
  | 'platformName'
  | 'companyName'
  | 'companyAddress'
  | 'gstin'
  | 'logoUrl'
  | 'faviconUrl'
  | 'primaryColor'
  | 'secondaryColor'
  | 'loginHeadline'
  | 'loginSubheadline'
  | 'footerText'
  | 'supportPhone'
  | 'supportEmail'
  | 'supportWhatsapp'
>;

const CACHE_KEY = 'nh-branding';
const DEFAULT_NAME = 'NeuraHost';
const BrandingContext = createContext<Partial<Branding>>({});

/** Saved white-label settings. Empty until loaded, so always provide a fallback. */
export const useBranding = () => useContext(BrandingContext);

function channels(hex: string, mix = 0, target = 0): string {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255].map((c) => Math.round(c + (target - c) * mix)).join(' ');
}

function applyTheme(b: Partial<Branding>) {
  const root = document.documentElement.style;
  const isHex = (v?: string): v is string => /^#[0-9a-fA-F]{6}$/.test(v || '');
  if (isHex(b.primaryColor) && b.primaryColor.toUpperCase() !== '#B21236') {
    root.setProperty('--crimson-rgb', channels(b.primaryColor));
    root.setProperty('--crimson-hover-rgb', channels(b.primaryColor, 0.2, 0));
    root.setProperty('--crimson-tint-rgb', channels(b.primaryColor, 0.92, 255));
  } else {
    ['--crimson-rgb', '--crimson-hover-rgb', '--crimson-tint-rgb'].forEach((v) => root.removeProperty(v));
  }
  if (isHex(b.secondaryColor)) root.setProperty('--ink-rgb', channels(b.secondaryColor));

  if (b.faviconUrl) {
    let link = document.querySelector<HTMLLinkElement>('link[data-brand-icon]');
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      link.dataset.brandIcon = '';
      document.head.appendChild(link);
    }
    link.href = b.faviconUrl;
  }
  if (b.platformName && b.platformName !== DEFAULT_NAME) {
    document.title = document.title.split(DEFAULT_NAME).join(b.platformName);
  }
}

export default function BrandingProvider({ children }: { children: React.ReactNode }) {
  const [branding, setBranding] = useState<Partial<Branding>>({});

  useEffect(() => {
    try {
      const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
      if (cached) {
        setBranding(cached);
        applyTheme(cached);
      }
    } catch {
      // A damaged cache is replaced by the request below.
    }
    fetch('/api/nexdeploy/branding')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d?.branding) return;
        setBranding(d.branding);
        applyTheme(d.branding);
        localStorage.setItem(CACHE_KEY, JSON.stringify(d.branding));
      })
      .catch(() => {});
  }, []);

  return <BrandingContext.Provider value={branding}>{children}</BrandingContext.Provider>;
}

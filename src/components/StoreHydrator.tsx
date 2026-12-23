'use client';

import { useEffect } from 'react';
import { useAppStore } from '@/lib/store';

/** Restores the saved cart once the page has hydrated. */
export default function StoreHydrator() {
  useEffect(() => {
    void useAppStore.persist.rehydrate();
  }, []);
  return null;
}

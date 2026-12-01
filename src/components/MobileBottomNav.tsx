'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, Server, Headphones, ShoppingBag, User } from 'lucide-react';
import { useAppStore } from '@/lib/store';

export default function MobileBottomNav() {
  const pathname = usePathname();
  const cartItems = useAppStore((s) => s.cartItems);
  const toggleCart = useAppStore((s) => s.toggleCart);

  const isActive = (path: string) => {
    if (path === '/' && pathname === '/') return true;
    if (path !== '/' && pathname.startsWith(path)) return true;
    return false;
  };

  return (
    <nav
      aria-label="Mobile Navigation Bar"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-hairline shadow-[0_-4px_20px_rgba(0,0,0,0.06)] px-2 py-1.5 transition-all"
      style={{ paddingBottom: 'max(6px, env(safe-area-inset-bottom))' }}
    >
      <div className="grid grid-cols-5 items-center justify-around max-w-md mx-auto">
        {/* 1. HOME */}
        <Link
          href="/"
          className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-md transition-colors min-h-[48px] ${
            isActive('/') ? 'text-crimson' : 'text-ink-muted hover:text-ink'
          }`}
        >
          <Home className="w-5 h-5 mb-1 stroke-[1.75]" />
          <span className="text-[10px] font-medium leading-none">Home</span>
        </Link>

        {/* 2. PLANS / SERVERS */}
        <Link
          href="/#products"
          className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-md transition-colors min-h-[48px] ${
            pathname === '/pricing' || pathname === '/vps' || pathname === '/dedicated'
              ? 'text-crimson'
              : 'text-ink-muted hover:text-ink'
          }`}
        >
          <Server className="w-5 h-5 mb-1 stroke-[1.75]" />
          <span className="text-[10px] font-medium leading-none">Plans</span>
        </Link>

        {/* 3. SUPPORT */}
        <Link
          href="/contact"
          className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-md transition-colors min-h-[48px] ${
            isActive('/contact') || isActive('/support')
              ? 'text-crimson'
              : 'text-ink-muted hover:text-ink'
          }`}
        >
          <Headphones className="w-5 h-5 mb-1 stroke-[1.75]" />
          <span className="text-[10px] font-medium leading-none">Support</span>
        </Link>

        {/* 4. CART DRAWER TRIGGER */}
        <button
          type="button"
          onClick={toggleCart}
          className="flex flex-col items-center justify-center py-1.5 px-1 rounded-md text-ink-muted hover:text-crimson transition-colors relative min-h-[48px]"
          aria-label="View Shopping Cart"
        >
          <div className="relative">
            <ShoppingBag className="w-5 h-5 mb-1 stroke-[1.75]" />
            {cartItems.length > 0 && (
              <span className="absolute -top-1 -right-2 flex h-4 min-w-[16px] px-1 items-center justify-center rounded-full bg-crimson text-white font-mono text-[9px] font-bold">
                {cartItems.length}
              </span>
            )}
          </div>
          <span className="text-[10px] font-medium leading-none">Cart</span>
        </button>

        {/* 5. ACCOUNT / LOGIN */}
        <Link
          href="/login"
          className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-md transition-colors min-h-[48px] ${
            isActive('/login') || isActive('/dashboard')
              ? 'text-crimson'
              : 'text-ink-muted hover:text-ink'
          }`}
        >
          <User className="w-5 h-5 mb-1 stroke-[1.75]" />
          <span className="text-[10px] font-medium leading-none">Account</span>
        </Link>
      </div>
    </nav>
  );
}


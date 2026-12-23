'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Server,
  FileText,
  LifeBuoy,
  User,
  LogOut,
  ExternalLink,
  ShoppingBag,
  CreditCard,
  RefreshCw,
  Menu,
  X,
  Rocket,
  Database,
  KeyRound,
  Globe,
} from 'lucide-react';
import NeuraHostLogo from '@/components/NeuraHostLogo';

interface NavItem {
  label: string;
  href: string;
  icon: any;
  badge?: string;
  dynamicBadge?: boolean;
}

const CORE_NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { label: 'Services / My Services', href: '/dashboard/services', icon: Server },
  { label: 'Domains', href: '/dashboard/domains', icon: Globe },
  { label: 'Order / Purchase', href: '/dashboard/purchase', icon: ShoppingBag },
  { label: 'Renewals', href: '/dashboard/renewals', icon: RefreshCw },
  { label: 'Invoices', href: '/dashboard/invoices', icon: FileText },
  { label: 'Billing & Wallet', href: '/dashboard/billing', icon: CreditCard },
  { label: 'Support Tickets', href: '/dashboard/tickets', icon: LifeBuoy, dynamicBadge: true },
  { label: 'Profile', href: '/dashboard/profile', icon: User },
];

export default function ClientDashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openTicketsCount, setOpenTicketsCount] = useState<number | null>(null);
  const [extraNav, setExtraNav] = useState<NavItem[]>([]);
  const [impersonating, setImpersonating] = useState(false);
  const [user, setUser] = useState<{
    name?: string;
    email?: string;
    role?: string;
    walletBalance?: number;
  }>({
    name: 'Client Account',
    email: '',
    walletBalance: 0,
  });

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    fetch('/api/auth/me')
      .then((r) => r.json())
      .then((data) => {
        if (data.authenticated && data.user) {
          setUser(data.user);
          setImpersonating(Boolean(data.impersonating));
        } else {
          router.push('/login');
        }
      })
      .catch(() => {});

    fetch('/api/tickets')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && data.success && Array.isArray(data.tickets)) {
          const openCount = data.tickets.filter(
            (t: any) => t.status === 'open' || t.status === 'in-progress'
          ).length;
          setOpenTicketsCount(openCount);
        }
      })
      .catch(() => {});

    fetch('/api/nexdeploy/client')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data?.success) return;
        const dynamic: NavItem[] = [];
        if (data.filesEnabled || ['applications', 'zones', 'backups'].some((k) => (data[k] || []).length > 0)) {
          dynamic.push({ label: 'My Applications', href: '/dashboard/apps', icon: Rocket });
        }
        if (data.permission?.actions?.canManageDatabases || data.permission?.actions?.canExecuteDbQueries) {
          dynamic.push({ label: 'Databases', href: '/dashboard/databases', icon: Database });
        }
        if ((data.credentials || []).length > 0) {
          dynamic.push({ label: 'Credentials', href: '/dashboard/vault', icon: KeyRound });
        }
        setExtraNav(dynamic);
      })
      .catch(() => {});
  }, [pathname, router]);

  const NAV_ITEMS = [...CORE_NAV_ITEMS.slice(0, 2), ...extraNav, ...CORE_NAV_ITEMS.slice(2)];

  const endImpersonation = async () => {
    const res = await fetch('/api/impersonate', { method: 'DELETE' });
    const data = await res.json().catch(() => ({}));
    window.location.href = data.redirect || '/admin/login';
  };

  const handleSignOut = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {}
    router.push('/login');
    router.refresh();
  };

  const userInitials = (user.name || 'CU')
    .split(' ')
    .filter(Boolean)
    .map((n) => n[0])
    .join('')
    .substring(0, 2)
    .toUpperCase();

  return (
    <div className="portal-shell min-h-screen bg-neutral-surface text-ink flex flex-col lg:flex-row">
      {/* MOBILE TOPBAR */}
      <div className="lg:hidden bg-white border-b border-hairline px-4 py-3 flex items-center justify-between sticky top-0 z-30 shadow-xs">
        <Link href="/">
          <NeuraHostLogo height={24} />
        </Link>

        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded-full bg-crimson-tint text-[10px] font-mono font-bold text-crimson">
            CLIENT PORTAL
          </span>
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Toggle Menu"
            className="p-2 rounded-lg bg-neutral-surface border border-hairline text-ink hover:text-crimson transition-colors"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* MOBILE BACKDROP */}
      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 bg-ink/40 backdrop-blur-xs z-40 lg:hidden"
        />
      )}

      {/* SIDEBAR CONTAINER */}
      <aside
        className={`fixed lg:sticky top-0 left-0 bottom-0 z-50 w-72 bg-white border-r border-hairline flex flex-col justify-between transition-transform duration-200 shadow-sm lg:shadow-none ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="overflow-y-auto flex-1">
          <div className="p-5 border-b border-hairline flex items-center justify-between">
            <Link href="/" className="flex items-center gap-2">
              <NeuraHostLogo height={26} />
            </Link>
            <span className="px-2 py-0.5 rounded-full bg-crimson-tint text-[10px] font-mono font-bold text-crimson border border-crimson/20">
              CLIENT
            </span>
          </div>

          <div className="p-3.5 mx-3.5 my-3.5 rounded-xl bg-neutral-surface border border-hairline">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-crimson text-white flex items-center justify-center font-display font-black text-xs shadow-xs">
                {userInitials || 'CU'}
              </div>
              <div className="overflow-hidden flex-1 min-w-0">
                <div className="font-display font-bold text-xs text-ink truncate">
                  {user.name || 'Loading...'}
                </div>
                <div className="font-mono text-[10px] text-ink-muted truncate">
                  {user.email || ''}
                </div>
              </div>
            </div>

            <div className="mt-3 pt-2.5 border-t border-hairline flex items-center justify-between text-[11px] font-mono">
              <span className="text-ink-muted">Wallet Balance:</span>
              <span className="font-bold text-emerald-700">
                ₹{(user.walletBalance ?? 0).toLocaleString('en-IN')}
              </span>
            </div>
          </div>

          <nav className="px-3 space-y-1 pb-6" aria-label="Customer Navigation">
            <div className="px-3 py-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-ink-muted">
              Customer Portal
            </div>

            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-semibold transition-all ${
                    isActive
                      ? 'bg-crimson text-white shadow-xs font-bold'
                      : 'text-ink hover:bg-neutral-surface hover:text-crimson'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </div>

                  {item.dynamicBadge && openTicketsCount !== null && openTicketsCount > 0 ? (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                        isActive ? 'bg-white text-crimson' : 'bg-crimson text-white'
                      }`}
                    >
                      {openTicketsCount}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="p-3.5 border-t border-hairline space-y-2 bg-white">
          <Link
            href="/"
            className="flex items-center justify-between px-3 py-2 rounded-lg bg-neutral-surface border border-hairline font-mono text-[11px] text-ink hover:text-crimson hover:border-crimson transition-all"
          >
            <span>Return to Website</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>

          <button
            onClick={handleSignOut}
            type="button"
            className="w-full flex items-center justify-between px-3 py-2 rounded-lg font-mono text-[11px] text-ink-muted hover:bg-rose-50 hover:text-rose-700 transition-colors text-left"
          >
            <div className="flex items-center gap-2">
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </div>
            <span className="text-[10px]">Active Session</span>
          </button>
        </div>
      </aside>

      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full min-w-0 overflow-y-auto">
        {impersonating && (
          <div className="mb-5 p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs flex flex-wrap items-center justify-between gap-2">
            <span>
              You are viewing the portal as <strong>{user.name}</strong>. Your actions are recorded in the audit log.
            </span>
            <button type="button" onClick={endImpersonation} className="btn-secondary text-xs py-1.5 px-3">
              Return to admin
            </button>
          </div>
        )}
        {children}
      </main>
    </div>
  );
}

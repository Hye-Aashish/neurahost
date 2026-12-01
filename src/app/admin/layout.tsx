'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Users2,
  ShoppingCart,
  Server,
  LifeBuoy,
  Tag,
  Activity,
  ArrowLeft,
  X,
  Menu,
  ExternalLink,
  LogOut,
  Layers,
  Sparkles,
  Shield,
  TicketPercent,
  ArrowLeftRight,
  Calendar,
  Globe,
} from 'lucide-react';
import NeuraHostLogo from '@/components/NeuraHostLogo';

const NAV_ITEMS = [
  { label: 'Overview', href: '/admin', icon: LayoutDashboard },
  { label: 'Client CRM & Leads', href: '/admin/crm', icon: Users2, badge: 'CRM' },
  { label: 'Vendor & Resale Hub', href: '/admin/reseller', icon: ArrowLeftRight, badge: 'Reseller' },
  { label: 'Renewals & Expiry Calendar', href: '/admin/calendar', icon: Calendar, badge: 'Calendar' },
  { label: 'Domains & DNS Manager', href: '/admin/domains', icon: Globe, badge: 'DNS' },
  { label: 'Orders & GST Invoices', href: '/admin/orders', icon: ShoppingCart },
  { label: 'Services & Pricing', href: '/admin/services', icon: Tag, badge: 'Catalog' },
  { label: 'Coupons & Promos', href: '/admin/coupons', icon: TicketPercent, badge: 'Promo' },
  { label: 'Cloud Servers & Fleet', href: '/admin/servers', icon: Server },
  { label: 'Support Tickets', href: '/admin/tickets', icon: LifeBuoy, dynamicBadge: true },
  { label: 'Engineers & Users', href: '/admin/users', icon: Shield },
  { label: 'Audit Trail & Logs', href: '/admin/logs', icon: Activity },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openTicketsCount, setOpenTicketsCount] = useState<number | null>(null);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (pathname === '/admin/login') return;
    fetch('/api/auth/me')
      .then((r) => r.json())
      .then((data) => {
        if (data.authenticated && data.user?.role !== 'admin') {
          router.push('/admin/login');
        }
      })
      .catch(() => {});
  }, [pathname, router]);

  useEffect(() => {
    const fetchTicketCount = async () => {
      try {
        const res = await fetch('/api/tickets');
        const data = await res.json();
        if (data.success && Array.isArray(data.tickets)) {
          const openCount = data.tickets.filter(
            (t: any) => t.status === 'open' || t.status === 'in-progress'
          ).length;
          setOpenTicketsCount(openCount);
        }
      } catch {}
    };
    fetchTicketCount();
  }, [pathname]);

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/me', { method: 'DELETE' });
      router.push('/admin/login');
    } catch {
      router.push('/admin/login');
    }
  };

  if (pathname === '/admin/login') {
    return <div className="portal-shell">{children}</div>;
  }

  return (
    <div className="portal-shell min-h-screen bg-neutral-surface flex text-ink font-body">
      {/* MOBILE BACKDROP */}
      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 bg-ink/40 backdrop-blur-xs z-40 lg:hidden"
        />
      )}

      {/* SIDEBAR */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 w-72 bg-white border-r border-hairline flex flex-col justify-between transition-transform duration-200 lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
        }`}
      >
        <div>
          {/* LOGO & ADMIN BADGE */}
          <div className="h-16 px-6 border-b border-hairline flex items-center justify-between">
            <Link href="/" className="flex items-center gap-2">
              <NeuraHostLogo height={24} />
            </Link>
            <div className="flex items-center gap-1.5">
              <span className="px-2 py-0.5 rounded bg-crimson-tint text-crimson font-mono text-[10px] font-bold uppercase tracking-wider">
                Admin CRM
              </span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="p-1 rounded-md text-ink-muted hover:text-ink lg:hidden"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* TELEMETRY STATUS PILL */}
          <div className="p-4 mx-4 my-3 rounded-lg bg-neutral-surface border border-hairline flex items-center justify-between text-xs font-mono">
            <div className="flex items-center gap-2">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <span className="font-semibold text-ink">4 Cluster Nodes</span>
            </div>
            <span className="text-[11px] text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded font-bold">
              100% SLA
            </span>
          </div>

          {/* NAVIGATION LINKS */}
          <nav className="px-3 py-2 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center justify-between px-3 py-2.5 rounded-md text-xs font-medium transition-colors ${
                    isActive
                      ? 'bg-crimson text-white font-semibold shadow-xs'
                      : 'text-ink-muted hover:text-ink hover:bg-neutral-surface'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-ink-muted'}`} />
                    <span>{item.label}</span>
                  </div>
                  {item.badge && (
                    <span
                      className={`text-[9px] font-mono px-1.5 py-0.5 rounded uppercase font-bold ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-neutral-surface text-ink-muted border border-hairline'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                  {item.dynamicBadge && openTicketsCount !== null && openTicketsCount > 0 && (
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-bold ${
                        isActive
                          ? 'bg-white text-crimson'
                          : 'bg-crimson text-white animate-pulse'
                      }`}
                    >
                      {openTicketsCount} Open
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* FOOTER ACTIONS */}
        <div className="p-4 border-t border-hairline space-y-2 bg-white">
          <Link
            href="/"
            target="_blank"
            className="w-full flex items-center justify-between px-3 py-2 rounded-md text-xs font-medium text-ink-muted hover:text-ink hover:bg-neutral-surface transition-colors"
          >
            <span className="flex items-center gap-2">
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>View Storefront</span>
            </span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-md text-xs font-medium text-rose-600 hover:bg-rose-50 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign out of console</span>
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT WRAPPER */}
      <div className="flex-1 lg:pl-72 flex flex-col min-w-0">
        {/* TOP BAR */}
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-hairline px-4 sm:px-6 lg:px-8 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="p-2 rounded-md border border-hairline text-ink lg:hidden"
              aria-label="Open Admin Menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 font-mono text-xs text-ink-muted">
              <span>NeuraHost Suite</span>
              <span>/</span>
              <span className="font-semibold text-ink">
                {NAV_ITEMS.find((n) => n.href === pathname)?.label || 'Console'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-md bg-neutral-surface border border-hairline text-xs font-mono">
              <span className="w-2 h-2 rounded-full bg-crimson" />
              <span className="font-medium text-ink">Admin Lead: Aditya Vardhan</span>
              <span className="text-ink-muted">· BOM-1</span>
            </div>

            <Link
              href="/dashboard"
              className="btn-secondary text-xs py-1.5 px-3 hidden md:inline-flex"
            >
              Client View
            </Link>
          </div>
        </header>

        {/* PAGE CONTENT */}
        <main className="p-4 sm:p-6 lg:p-8 flex-1 overflow-x-hidden">
          {children}
        </main>
      </div>
    </div>
  );
}

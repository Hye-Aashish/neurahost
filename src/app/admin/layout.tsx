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
  Shield,
  TicketPercent,
  ArrowLeftRight,
  Calendar,
  Globe,
  HardDrive,
  FolderGit2,
  GitBranch,
  Rocket,
  Cloud,
  Lock,
  Network,
  Database,
  KeyRound,
  FolderOpen,
  Terminal,
  ShieldAlert,
  HardDriveDownload,
  Palette,
  Settings,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import NeuraHostLogo from '@/components/NeuraHostLogo';

interface NavLinkItem {
  label: string;
  href: string;
  icon: any;
  badge?: string;
  dynamicBadge?: boolean;
}

interface NavGroup {
  id: string;
  title: string;
  items: NavLinkItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    id: 'command',
    title: 'Command & Billing',
    items: [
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
    ],
  },
  {
    id: 'deploy',
    title: 'Infrastructure & CI/CD',
    items: [
      { label: 'VPS Fleet & SSH', href: '/admin/infrastructure', icon: HardDrive },
      { label: 'Projects & Apps', href: '/admin/projects', icon: FolderGit2 },
      { label: 'Git & Auto-Deploy', href: '/admin/git', icon: GitBranch },
      { label: 'Deployments Queue', href: '/admin/deployments', icon: Rocket },
      { label: 'Cloudflare DNS', href: '/admin/cloudflare', icon: Cloud },
      { label: 'SSL Certificates', href: '/admin/ssl', icon: Lock },
      { label: 'Port Manager', href: '/admin/ports', icon: Network },
    ],
  },
  {
    id: 'data',
    title: 'Databases & Operations',
    items: [
      { label: 'Universal Databases', href: '/admin/databases', icon: Database },
      { label: 'File Manager (SFTP)', href: '/admin/files', icon: FolderOpen },
      { label: 'SSH Terminal', href: '/admin/terminal', icon: Terminal },
      { label: 'Firewall (UFW)', href: '/admin/firewall', icon: ShieldAlert },
      { label: 'Monitoring & Alerts', href: '/admin/monitoring', icon: Activity },
      { label: 'Backups & Snapshots', href: '/admin/backups', icon: HardDriveDownload },
    ],
  },
  {
    id: 'security',
    title: 'Security & Platform',
    items: [
      { label: 'Credential Vault', href: '/admin/vault', icon: KeyRound },
      { label: 'RBAC & Permissions', href: '/admin/permissions', icon: Shield },
      { label: 'White-Label Branding', href: '/admin/branding', icon: Palette },
      { label: 'Platform Settings', href: '/admin/settings', icon: Settings },
    ],
  },
];

const NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openTicketsCount, setOpenTicketsCount] = useState<number | null>(null);
  const [me, setMe] = useState<{ name: string; roleSlug?: string } | null>(null);
  const [database, setDatabase] = useState<string | null>(null);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    command: true,
    deploy: true,
    data: true,
    security: true,
  });

  const toggleGroup = (id: string) =>
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (pathname === '/admin/login') return;
    fetch('/api/auth/me')
      .then((r) => r.json())
      .then((data) => {
        if (data.user?.role !== 'admin') router.push('/admin/login');
        else setMe(data.user);
      })
      .catch(() => {});
  }, [pathname, router]);

  useEffect(() => {
    if (pathname === '/admin/login') return;
    fetch('/api/status')
      .then((r) => r.json())
      .then((d) => setDatabase(d.database))
      .catch(() => setDatabase('down'));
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
        <div className="flex flex-col min-h-0 flex-1 overflow-hidden">
          {/* LOGO & ADMIN BADGE */}
          <div className="h-16 px-6 border-b border-hairline flex items-center justify-between shrink-0">
            <Link href="/" className="flex items-center gap-2">
              <NeuraHostLogo height={24} />
            </Link>
            <div className="flex items-center gap-1.5">
              <span className="px-2 py-0.5 rounded bg-crimson-tint text-crimson font-mono text-[10px] font-bold uppercase tracking-wider">
                {(me?.roleSlug || 'super_admin').replace(/_/g, ' ')}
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

          {/* DATABASE STATUS */}
          {database && (
            <div className="p-3 mx-4 my-3 rounded-lg bg-neutral-surface border border-hairline flex items-center justify-between text-xs shrink-0">
              <span className="font-semibold text-ink">Database</span>
              <span
                title={database === 'local' ? 'MongoDB cannot be reached. Data is kept in local JSON files on this computer.' : undefined}
                className={`text-[11px] px-1.5 py-0.5 rounded font-bold ${
                  database === 'up' ? 'text-emerald-700 bg-emerald-50' : database === 'local' ? 'text-amber-800 bg-amber-50' : 'text-rose-700 bg-rose-50'
                }`}
              >
                {database === 'up' ? 'Connected' : database === 'local' ? 'Local files' : 'Offline'}
              </span>
            </div>
          )}
          {/* NAVIGATION GROUPS */}
          <nav className="px-3 pb-4 space-y-3 flex-1 overflow-y-auto">
            {NAV_GROUPS.map((group) => {
              const isOpen = openGroups[group.id] !== false;
              return (
                <div key={group.id} className="space-y-1">
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.id)}
                    className="w-full flex items-center justify-between px-2 py-1 text-[10px] font-mono font-bold uppercase tracking-wider text-ink-muted hover:text-ink"
                  >
                    <span>{group.title}</span>
                    {isOpen ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                  </button>
                  {isOpen &&
                    group.items.map((item) => {
                      const Icon = item.icon;
                      const isActive = pathname === item.href;
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          className={`flex items-center justify-between px-3 py-2 rounded-md text-xs font-medium transition-colors ${
                            isActive
                              ? 'bg-crimson text-white font-semibold shadow-xs'
                              : 'text-ink-muted hover:text-ink hover:bg-neutral-surface'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-ink-muted'}`} />
                            <span className="truncate">{item.label}</span>
                          </div>
                          {item.badge && (
                            <span
                              className={`text-[9px] font-mono px-1.5 py-0.5 rounded uppercase font-bold shrink-0 ${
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
                              className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-bold shrink-0 ${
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
                </div>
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
            {me && (
              <span className="hidden sm:inline-block px-3 py-1 rounded-md bg-neutral-surface border border-hairline text-xs font-medium text-ink">
                {me.name}
              </span>
            )}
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

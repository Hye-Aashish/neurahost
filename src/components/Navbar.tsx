'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ShoppingBag,
  Menu,
  X,
  ChevronDown,
  Server,
  Cpu,
  Globe,
  Lock,
  Layers,
  ArrowRight,
  ShieldCheck,
  BookOpen,
  Activity,
  FileText,
  Building2,
  MapPin,
  Phone,
  Zap,
} from 'lucide-react';
import { useAppStore } from '@/lib/store';
import NeuraHostLogo from './NeuraHostLogo';
import MobileBottomNav from './MobileBottomNav';

type MenuKey = 'hosting' | 'servers' | 'domains' | 'resources' | 'company' | null;

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [activeMenu, setActiveMenu] = useState<MenuKey>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileAccordion, setMobileAccordion] = useState<{ [key: string]: boolean }>({});
  const [catStartingPrices, setCatStartingPrices] = useState<Record<string, number>>({});
  const pathname = usePathname();
  const cartItems = useAppStore((s) => s.cartItems);
  const toggleCart = useAppStore((s) => s.toggleCart);

  const hoverTimer = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    fetch('/api/plans')
      .then((r) => r.json())
      .then((data) => {
        if (data.success && Array.isArray(data.plans)) {
          const map: Record<string, number> = {};
          for (const p of data.plans) {
            if (!p.isActive || !p.category) continue;
            const slug = String(p.category).toLowerCase();
            const unit = p.billingInterval === 'one-time' ? p.priceMonthly : (p.priceAnnualMonthly || p.priceMonthly);
            if (typeof unit === 'number' && unit > 0) {
              map[slug] = map[slug] === undefined ? unit : Math.min(map[slug], unit);
            }
          }
          setCatStartingPrices(map);
        }
      })
      .catch(() => {});
  }, []);

  const formatCatPrice = (slug: string) => {
    const val = catStartingPrices[slug];
    return val !== undefined ? `from ₹${val.toLocaleString('en-IN')}/mo` : 'View Plans';
  };

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 15);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Close menus on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveMenu(null);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Close mobile menu on route change
  useEffect(() => {
    setMobileMenuOpen(false);
    setActiveMenu(null);
  }, [pathname]);

  const handleMouseEnter = (key: MenuKey) => {
    if (hoverTimer.current) clearTimeout(hoverTimer.current);
    setActiveMenu(key);
  };

  const handleMouseLeave = () => {
    if (hoverTimer.current) clearTimeout(hoverTimer.current);
    hoverTimer.current = setTimeout(() => {
      setActiveMenu(null);
    }, 150);
  };

  const toggleMobileSection = (key: string) => {
    setMobileAccordion((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  return (
    <>
      {/* MAIN HEADER: Clean white, 72px (64px on scroll), 1px bottom border, sticky */}
      <header
        className={`sticky top-0 z-40 w-full bg-white border-b border-hairline transition-all duration-200 ${
          scrolled ? 'h-16 shadow-xs' : 'h-[72px]'
        }`}
      >
        <div className="max-w-site mx-auto px-4 sm:px-6 lg:px-8 h-full flex items-center justify-between gap-4">
          {/* LEFT: BRAND LOGO */}
          <div className="flex items-center shrink-0">
            <Link
              href="/"
              className="flex items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson rounded-md"
              aria-label="NeuraHost Home"
            >
              <NeuraHostLogo height={28} className="hover:opacity-90 transition-opacity" />
            </Link>
          </div>

          {/* CENTRE: TOP-LEVEL NAVIGATION (15-16px font size, crisp single line) */}
          <nav
            className="hidden lg:flex items-center gap-3.5 xl:gap-8 h-full shrink-0"
            aria-label="Main Navigation"
          >
            {/* 1. HOSTING */}
            <div
              className="relative h-full flex items-center"
              onMouseEnter={() => handleMouseEnter('hosting')}
              onMouseLeave={handleMouseLeave}
            >
              <button
                type="button"
                aria-expanded={activeMenu === 'hosting'}
                onClick={() => setActiveMenu(activeMenu === 'hosting' ? null : 'hosting')}
                className={`flex items-center gap-1.5 whitespace-nowrap text-sm xl:text-[15px] font-medium transition-colors py-2 border-b-2 border-transparent focus-visible:ring-2 focus-visible:ring-crimson rounded-sm ${
                  activeMenu === 'hosting' || ['/shared', '/wordpress', '/managed'].includes(pathname)
                    ? 'text-crimson border-crimson'
                    : 'text-ink hover:text-crimson'
                }`}
              >
                <span>Hosting</span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-150 ${
                    activeMenu === 'hosting' ? 'rotate-180 text-crimson' : 'text-ink-muted'
                  }`}
                />
              </button>

              {/* HOSTING MEGA MENU */}
              {activeMenu === 'hosting' && (
                <div
                  className="absolute top-full left-0 w-[640px] bg-white border border-hairline rounded-lg shadow-dropdown p-6 grid grid-cols-12 gap-6 z-50 animate-in fade-in duration-150"
                  onMouseEnter={() => handleMouseEnter('hosting')}
                  onMouseLeave={handleMouseLeave}
                >
                  <div className="col-span-7 flex flex-col gap-4">
                    <Link
                      href="/shared"
                      className="group flex items-start gap-3 p-2.5 rounded-md hover:bg-neutral-surface transition-colors"
                    >
                      <div className="p-2 rounded-md bg-neutral-surface group-hover:bg-crimson-tint text-crimson shrink-0">
                        <Layers className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-ink group-hover:text-crimson flex items-center justify-between">
                          <span>Web &amp; Cloud Hosting</span>
                          <span className="font-mono text-xs text-crimson font-medium">
                            {formatCatPrice('shared')}
                          </span>
                        </div>
                        <p className="text-xs text-ink-muted leading-relaxed mt-0.5">
                          High-speed NVMe shared storage with cPanel for blogs and startups.
                        </p>
                      </div>
                    </Link>

                    <Link
                      href="/wordpress"
                      className="group flex items-start gap-3 p-2.5 rounded-md hover:bg-neutral-surface transition-colors"
                    >
                      <div className="p-2 rounded-md bg-neutral-surface group-hover:bg-crimson-tint text-crimson shrink-0">
                        <Cpu className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-ink group-hover:text-crimson flex items-center justify-between">
                          <span>Managed WordPress</span>
                          <span className="font-mono text-xs text-crimson font-medium">
                            {formatCatPrice('wordpress')}
                          </span>
                        </div>
                        <p className="text-xs text-ink-muted leading-relaxed mt-0.5">
                          LiteSpeed LSCache, Redis object caching, automated daily backups.
                        </p>
                      </div>
                    </Link>

                    <Link
                      href="/managed"
                      className="group flex items-start gap-3 p-2.5 rounded-md hover:bg-neutral-surface transition-colors"
                    >
                      <div className="p-2 rounded-md bg-neutral-surface group-hover:bg-crimson-tint text-crimson shrink-0">
                        <ShieldCheck className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-ink group-hover:text-crimson flex items-center justify-between">
                          <span>Managed Cloud Infrastructure</span>
                          <span className="font-mono text-xs text-crimson font-medium">
                            {formatCatPrice('managed')}
                          </span>
                        </div>
                        <p className="text-xs text-ink-muted leading-relaxed mt-0.5">
                          White-glove DevOps, custom staging, proactive 24/7 server monitoring.
                        </p>
                      </div>
                    </Link>
                  </div>

                  {/* Promo Panel */}
                  <div className="col-span-5 bg-neutral-surface border border-hairline rounded-md p-4 flex flex-col justify-between">
                    <div>
                      <span className="inline-block px-2 py-0.5 rounded bg-crimson-tint text-crimson font-mono text-[10px] font-bold uppercase tracking-wider mb-2">
                        Infrastructure
                      </span>
                      <h4 className="text-sm font-semibold text-ink mb-1">
                        Mumbai &amp; Bengaluru Datacenters
                      </h4>
                      <p className="text-xs text-ink-muted leading-relaxed">
                        Direct BGP Anycast peering with NIXI Mumbai. Sub-5ms latency across India.
                      </p>
                    </div>
                    <Link
                      href="/datacenters"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-crimson hover:underline mt-4"
                    >
                      <span>Explore Data Centers</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* 2. SERVERS */}
            <div
              className="relative h-full flex items-center"
              onMouseEnter={() => handleMouseEnter('servers')}
              onMouseLeave={handleMouseLeave}
            >
              <button
                type="button"
                aria-expanded={activeMenu === 'servers'}
                onClick={() => setActiveMenu(activeMenu === 'servers' ? null : 'servers')}
                className={`flex items-center gap-1.5 whitespace-nowrap text-sm xl:text-[15px] font-medium transition-colors py-2 border-b-2 border-transparent focus-visible:ring-2 focus-visible:ring-crimson rounded-sm ${
                  activeMenu === 'servers' || ['/vps', '/dedicated'].includes(pathname)
                    ? 'text-crimson border-crimson'
                    : 'text-ink hover:text-crimson'
                }`}
              >
                <span>Servers</span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-150 ${
                    activeMenu === 'servers' ? 'rotate-180 text-crimson' : 'text-ink-muted'
                  }`}
                />
              </button>

              {/* SERVERS MEGA MENU */}
              {activeMenu === 'servers' && (
                <div
                  className="absolute top-full left-0 w-[580px] bg-white border border-hairline rounded-lg shadow-dropdown p-6 grid grid-cols-12 gap-6 z-50 animate-in fade-in duration-150"
                  onMouseEnter={() => handleMouseEnter('servers')}
                  onMouseLeave={handleMouseLeave}
                >
                  <div className="col-span-7 flex flex-col gap-4">
                    <Link
                      href="/vps"
                      className="group flex items-start gap-3 p-2.5 rounded-md hover:bg-neutral-surface transition-colors"
                    >
                      <div className="p-2 rounded-md bg-neutral-surface group-hover:bg-crimson-tint text-crimson shrink-0">
                        <Server className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-ink group-hover:text-crimson flex items-center justify-between">
                          <span>NVMe Cloud VPS</span>
                          <span className="font-mono text-xs text-crimson font-medium">
                            {formatCatPrice('vps')}
                          </span>
                        </div>
                        <p className="text-xs text-ink-muted leading-relaxed mt-0.5">
                          Dedicated vCPU cores, isolated KVM virtualization, and root SSH access.
                        </p>
                      </div>
                    </Link>

                    <Link
                      href="/dedicated"
                      className="group flex items-start gap-3 p-2.5 rounded-md hover:bg-neutral-surface transition-colors"
                    >
                      <div className="p-2 rounded-md bg-neutral-surface group-hover:bg-crimson-tint text-crimson shrink-0">
                        <Cpu className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-ink group-hover:text-crimson flex items-center justify-between">
                          <span>Bare-Metal Dedicated</span>
                          <span className="font-mono text-xs text-crimson font-medium">
                            {formatCatPrice('dedicated')}
                          </span>
                        </div>
                        <p className="text-xs text-ink-muted leading-relaxed mt-0.5">
                          100% dedicated AMD EPYC™ hardware with IPMI/iDRAC console access.
                        </p>
                      </div>
                    </Link>
                  </div>

                  <div className="col-span-5 bg-neutral-surface border border-hairline rounded-md p-4 flex flex-col justify-between">
                    <div>
                      <span className="inline-block px-2 py-0.5 rounded bg-crimson-tint text-crimson font-mono text-[10px] font-bold uppercase tracking-wider mb-2">
                        Fast Setup
                      </span>
                      <h4 className="text-sm font-semibold text-ink mb-1">
                        Mumbai Dedicated Racks
                      </h4>
                      <p className="text-xs text-ink-muted leading-relaxed">
                        Pre-racked servers with instant automated provisioning and IPMI remote control.
                      </p>
                    </div>
                    <Link
                      href="/dedicated"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-crimson hover:underline mt-4"
                    >
                      <span>View Specifications</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* 3. SECURITY & SOLUTIONS */}
            <div
              className="relative h-full flex items-center"
              onMouseEnter={() => handleMouseEnter('domains')}
              onMouseLeave={handleMouseLeave}
            >
              <button
                type="button"
                aria-expanded={activeMenu === 'domains'}
                onClick={() => setActiveMenu(activeMenu === 'domains' ? null : 'domains')}
                className={`flex items-center gap-1.5 whitespace-nowrap text-sm xl:text-[15px] font-medium transition-colors py-2 border-b-2 border-transparent focus-visible:ring-2 focus-visible:ring-crimson rounded-sm ${
                  activeMenu === 'domains' || ['/ssl', '/migration', '/managed'].includes(pathname)
                    ? 'text-crimson border-crimson'
                    : 'text-ink hover:text-crimson'
                }`}
              >
                <span>Security &amp; SSL</span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-150 ${
                    activeMenu === 'domains' ? 'rotate-180 text-crimson' : 'text-ink-muted'
                  }`}
                />
              </button>

              {/* SECURITY & SOLUTIONS MEGA MENU */}
              {activeMenu === 'domains' && (
                <div
                  className="absolute top-full left-0 w-[580px] bg-white border border-hairline rounded-lg shadow-dropdown p-6 grid grid-cols-12 gap-6 z-50 animate-in fade-in duration-150"
                  onMouseEnter={() => handleMouseEnter('domains')}
                  onMouseLeave={handleMouseLeave}
                >
                  <div className="col-span-7 flex flex-col gap-4">
                    <Link
                      href="/ssl"
                      className="group flex items-start gap-3 p-2.5 rounded-md hover:bg-neutral-surface transition-colors"
                    >
                      <div className="p-2 rounded-md bg-neutral-surface group-hover:bg-crimson-tint text-crimson shrink-0">
                        <Lock className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-ink group-hover:text-crimson flex items-center justify-between">
                          <span>SSL Certificates</span>
                          <span className="font-mono text-xs text-success font-medium">
                            Free Included
                          </span>
                        </div>
                        <p className="text-xs text-ink-muted leading-relaxed mt-0.5">
                          Automated 256-bit Let's Encrypt and enterprise Sectigo Wildcard certificates.
                        </p>
                      </div>
                    </Link>

                    <Link
                      href="/migration"
                      className="group flex items-start gap-3 p-2.5 rounded-md hover:bg-neutral-surface transition-colors"
                    >
                      <div className="p-2 rounded-md bg-neutral-surface group-hover:bg-crimson-tint text-crimson shrink-0">
                        <Zap className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-ink group-hover:text-crimson flex items-center justify-between">
                          <span>Free Inbound Migration</span>
                          <span className="font-mono text-xs text-success font-medium">
                            100% Free
                          </span>
                        </div>
                        <p className="text-xs text-ink-muted leading-relaxed mt-0.5">
                          Move from any provider to NeuraHost with zero downtime. Exclusively for NeuraHost customers.
                        </p>
                      </div>
                    </Link>

                    <Link
                      href="/managed"
                      className="group flex items-start gap-3 p-2.5 rounded-md hover:bg-neutral-surface transition-colors"
                    >
                      <div className="p-2 rounded-md bg-neutral-surface group-hover:bg-crimson-tint text-crimson shrink-0">
                        <ShieldCheck className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-ink group-hover:text-crimson flex items-center justify-between">
                          <span>Managed Infrastructure</span>
                          <span className="font-mono text-xs text-crimson font-medium">
                            {formatCatPrice('managed')}
                          </span>
                        </div>
                        <p className="text-xs text-ink-muted leading-relaxed mt-0.5">
                          Proactive 24/7 sysadmin management, staging setups, and performance audits.
                        </p>
                      </div>
                    </Link>
                  </div>

                  <div className="col-span-5 bg-neutral-surface border border-hairline rounded-md p-4 flex flex-col justify-between">
                    <div>
                      <span className="inline-block px-2 py-0.5 rounded bg-crimson-tint text-crimson font-mono text-[10px] font-bold uppercase tracking-wider mb-2">
                        Zero Downtime
                      </span>
                      <h4 className="text-sm font-semibold text-ink mb-1">
                        Switching to NeuraHost?
                      </h4>
                      <p className="text-xs text-ink-muted leading-relaxed">
                        Join NeuraHost and we migrate your site from any external host onto our platform 100% free.
                      </p>
                    </div>
                    <Link
                      href="/migration"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-crimson hover:underline mt-4"
                    >
                      <span>Request Free Migration</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* 4. RESOURCES */}
            <div
              className="relative h-full flex items-center"
              onMouseEnter={() => handleMouseEnter('resources')}
              onMouseLeave={handleMouseLeave}
            >
              <button
                type="button"
                aria-expanded={activeMenu === 'resources'}
                onClick={() => setActiveMenu(activeMenu === 'resources' ? null : 'resources')}
                className={`flex items-center gap-1.5 whitespace-nowrap text-sm xl:text-[15px] font-medium transition-colors py-2 border-b-2 border-transparent focus-visible:ring-2 focus-visible:ring-crimson rounded-sm ${
                  activeMenu === 'resources' || ['/support', '/blog', '/status'].includes(pathname)
                    ? 'text-crimson border-crimson'
                    : 'text-ink hover:text-crimson'
                }`}
              >
                <span>Resources</span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-150 ${
                    activeMenu === 'resources' ? 'rotate-180 text-crimson' : 'text-ink-muted'
                  }`}
                />
              </button>

              {/* RESOURCES DROPDOWN */}
              {activeMenu === 'resources' && (
                <div
                  className="absolute top-full left-0 w-72 bg-white border border-hairline rounded-lg shadow-dropdown p-3 flex flex-col gap-1 z-50 animate-in fade-in duration-150"
                  onMouseEnter={() => handleMouseEnter('resources')}
                  onMouseLeave={handleMouseLeave}
                >
                  <Link
                    href="/status"
                    className="p-2.5 rounded-md hover:bg-neutral-surface transition-colors flex items-start gap-2.5"
                  >
                    <Activity className="w-4 h-4 text-success shrink-0 mt-0.5" />
                    <div>
                      <div className="text-sm font-medium text-ink">System Status</div>
                      <div className="text-xs text-ink-muted">Live network uptime monitors</div>
                    </div>
                  </Link>

                  <Link
                    href="/support"
                    className="p-2.5 rounded-md hover:bg-neutral-surface transition-colors flex items-start gap-2.5"
                  >
                    <BookOpen className="w-4 h-4 text-crimson shrink-0 mt-0.5" />
                    <div>
                      <div className="text-sm font-medium text-ink">Knowledge Base</div>
                      <div className="text-xs text-ink-muted">cPanel, DNS &amp; email setup guides</div>
                    </div>
                  </Link>

                  <Link
                    href="/blog"
                    className="p-2.5 rounded-md hover:bg-neutral-surface transition-colors flex items-start gap-2.5"
                  >
                    <FileText className="w-4 h-4 text-crimson shrink-0 mt-0.5" />
                    <div>
                      <div className="text-sm font-medium text-ink">Engineering Blog</div>
                      <div className="text-xs text-ink-muted">Infrastructure benchmarks &amp; guides</div>
                    </div>
                  </Link>
                </div>
              )}
            </div>

            {/* 5. COMPANY */}
            <div
              className="relative h-full flex items-center"
              onMouseEnter={() => handleMouseEnter('company')}
              onMouseLeave={handleMouseLeave}
            >
              <button
                type="button"
                aria-expanded={activeMenu === 'company'}
                onClick={() => setActiveMenu(activeMenu === 'company' ? null : 'company')}
                className={`flex items-center gap-1.5 whitespace-nowrap text-sm xl:text-[15px] font-medium transition-colors py-2 border-b-2 border-transparent focus-visible:ring-2 focus-visible:ring-crimson rounded-sm ${
                  activeMenu === 'company' || ['/about', '/datacenters', '/pricing', '/contact'].includes(pathname)
                    ? 'text-crimson border-crimson'
                    : 'text-ink hover:text-crimson'
                }`}
              >
                <span>Company</span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-150 ${
                    activeMenu === 'company' ? 'rotate-180 text-crimson' : 'text-ink-muted'
                  }`}
                />
              </button>

              {/* COMPANY DROPDOWN */}
              {activeMenu === 'company' && (
                <div
                  className="absolute top-full left-0 w-72 bg-white border border-hairline rounded-lg shadow-dropdown p-3 flex flex-col gap-1 z-50 animate-in fade-in duration-150"
                  onMouseEnter={() => handleMouseEnter('company')}
                  onMouseLeave={handleMouseLeave}
                >
                  <Link
                    href="/about"
                    className="p-2.5 rounded-md hover:bg-neutral-surface transition-colors flex items-start gap-2.5"
                  >
                    <Building2 className="w-4 h-4 text-crimson shrink-0 mt-0.5" />
                    <div>
                      <div className="text-sm font-medium text-ink">About Us</div>
                      <div className="text-xs text-ink-muted">Infrastructure built for Indian scale</div>
                    </div>
                  </Link>

                  <Link
                    href="/datacenters"
                    className="p-2.5 rounded-md hover:bg-neutral-surface transition-colors flex items-start gap-2.5"
                  >
                    <MapPin className="w-4 h-4 text-crimson shrink-0 mt-0.5" />
                    <div>
                      <div className="text-sm font-medium text-ink">Data Centers</div>
                      <div className="text-xs text-ink-muted">Mumbai, Bengaluru, Delhi &amp; HYD</div>
                    </div>
                  </Link>

                  <Link
                    href="/pricing"
                    className="p-2.5 rounded-md hover:bg-neutral-surface transition-colors flex items-start gap-2.5"
                  >
                    <ShieldCheck className="w-4 h-4 text-crimson shrink-0 mt-0.5" />
                    <div>
                      <div className="text-sm font-medium text-ink">Pricing &amp; SLA</div>
                      <div className="text-xs text-ink-muted">Transparent pricing with no traps</div>
                    </div>
                  </Link>

                  <Link
                    href="/contact"
                    className="p-2.5 rounded-md hover:bg-neutral-surface transition-colors flex items-start gap-2.5"
                  >
                    <Phone className="w-4 h-4 text-crimson shrink-0 mt-0.5" />
                    <div>
                      <div className="text-sm font-medium text-ink">Contact NOC &amp; Sales</div>
                      <div className="text-xs text-ink-muted">24/7 Mumbai response desk</div>
                    </div>
                  </Link>
                </div>
              )}
            </div>
          </nav>

          {/* RIGHT ACTIONS: Cart icon with count, Login link, Primary "Get started" button */}
          <div className="flex items-center gap-3 xl:gap-5 shrink-0">
            {/* Cart Trigger */}
            <button
              onClick={toggleCart}
              aria-label="Shopping Cart"
              className="relative p-2 text-ink hover:text-crimson transition-colors focus-visible:ring-2 focus-visible:ring-crimson rounded-md shrink-0"
            >
              <ShoppingBag className="w-5 h-5" />
              {cartItems.length > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] px-1 items-center justify-center rounded-full bg-crimson text-white font-mono text-[10px] font-bold">
                  {cartItems.length}
                </span>
              )}
            </button>

            {/* Login Link (Desktop) */}
            <Link
              href="/login"
              className="hidden sm:inline-block whitespace-nowrap text-sm xl:text-[15px] font-medium text-ink hover:text-crimson transition-colors"
            >
              Client Login
            </Link>

            {/* Primary Get Started Button */}
            <Link
              href="/pricing"
              className="hidden sm:inline-flex whitespace-nowrap btn-primary h-10 px-4 xl:px-5 rounded-md text-sm font-semibold shadow-none"
            >
              Get started
            </Link>

            {/* Mobile Hamburger Button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 rounded-md text-ink hover:bg-neutral-surface"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </header>

      {/* MOBILE DRAWER */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex flex-col bg-white text-ink">
          <div className="flex items-center justify-between p-4 border-b border-hairline">
            <NeuraHostLogo height={28} />
            <button
              onClick={() => setMobileMenuOpen(false)}
              className="p-2 text-ink hover:text-crimson"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            <div>
              <button
                onClick={() => toggleMobileSection('hosting')}
                className="w-full flex items-center justify-between py-2 text-base font-semibold border-b border-hairline text-ink"
              >
                <span>Hosting</span>
                <ChevronDown className={`w-4 h-4 transition-transform ${mobileAccordion['hosting'] ? 'rotate-180 text-crimson' : ''}`} />
              </button>
              {mobileAccordion['hosting'] && (
                <div className="pl-4 py-2 space-y-2 text-sm text-ink-muted">
                  <Link href="/shared" className="block py-1 hover:text-crimson">Web &amp; Cloud Hosting</Link>
                  <Link href="/wordpress" className="block py-1 hover:text-crimson">Managed WordPress</Link>
                  <Link href="/managed" className="block py-1 hover:text-crimson">Managed Cloud Infrastructure</Link>
                </div>
              )}
            </div>

            <div>
              <button
                onClick={() => toggleMobileSection('servers')}
                className="w-full flex items-center justify-between py-2 text-base font-semibold border-b border-hairline text-ink"
              >
                <span>Servers</span>
                <ChevronDown className={`w-4 h-4 transition-transform ${mobileAccordion['servers'] ? 'rotate-180 text-crimson' : ''}`} />
              </button>
              {mobileAccordion['servers'] && (
                <div className="pl-4 py-2 space-y-2 text-sm text-ink-muted">
                  <Link href="/vps" className="block py-1 hover:text-crimson">NVMe Cloud VPS</Link>
                  <Link href="/dedicated" className="block py-1 hover:text-crimson">Dedicated Bare-Metal</Link>
                </div>
              )}
            </div>

            <div>
              <button
                onClick={() => toggleMobileSection('domains')}
                className="w-full flex items-center justify-between py-2 text-base font-semibold border-b border-hairline text-ink"
              >
                <span>Security &amp; SSL</span>
                <ChevronDown className={`w-4 h-4 transition-transform ${mobileAccordion['domains'] ? 'rotate-180 text-crimson' : ''}`} />
              </button>
              {mobileAccordion['domains'] && (
                <div className="pl-4 py-2 space-y-2 text-sm text-ink-muted">
                  <Link href="/ssl" className="block py-1 hover:text-crimson">SSL Certificates</Link>
                  <Link href="/migration" className="block py-1 hover:text-crimson">Free 24h Site Migration</Link>
                  <Link href="/managed" className="block py-1 hover:text-crimson">Managed Infrastructure</Link>
                </div>
              )}
            </div>

            <Link href="/about" className="block py-2 text-base font-semibold border-b border-hairline text-ink">
              About Us
            </Link>
            <Link href="/status" className="block py-2 text-base font-semibold border-b border-hairline text-ink">
              System Status
            </Link>
            <Link href="/contact" className="block py-2 text-base font-semibold border-b border-hairline text-ink">
              Contact Sales &amp; Support
            </Link>
          </div>

          <div className="p-4 border-t border-hairline flex flex-col gap-3">
            <Link
              href="/login"
              className="w-full h-11 rounded-md border border-hairline flex items-center justify-center font-medium text-sm text-ink hover:bg-neutral-surface"
            >
              Client Login
            </Link>
            <Link
              href="/pricing"
              className="w-full h-11 rounded-md btn-primary flex items-center justify-center font-semibold text-sm"
            >
              Get started
            </Link>
          </div>
        </div>
      )}

      {/* MOBILE BOTTOM NAVIGATION BAR: Pinned at the bottom on mobile devices */}
      <MobileBottomNav />
    </>
  );
}

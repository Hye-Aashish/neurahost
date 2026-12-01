'use client';

import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import CartDrawer from '@/components/CartDrawer';
import { ShieldCheck, Zap, Users, Terminal, Server, CheckCircle2, ArrowRight } from 'lucide-react';

const TEAM = [
  {
    name: 'Arvind Sharma',
    role: 'Chief Systems Architect',
    location: 'Mumbai BOM-1',
    image: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
    desc: '18 years managing FreeBSD kernels and high-concurrency Linux clusters for peak festive traffic.',
  },
  {
    name: 'Pooja Iyer',
    role: 'Lead Network Engineer',
    location: 'Bengaluru BLR-1',
    image: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=400&q=80',
    desc: 'BGP peering specialist; architected direct fiber cross-connects with Tata Communications, Airtel, and NIXI.',
  },
  {
    name: 'Rohan Deshmukh',
    role: 'Head of Customer Reliability',
    location: 'Mumbai NOC',
    image: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=400&q=80',
    desc: 'Senior systems engineer leading 24/7 incident response. Inspects terminal traces and logs directly.',
  },
  {
    name: 'Sneha Patel',
    role: 'Storage & Hardware Lead',
    location: 'Mumbai BOM-1',
    image: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
    desc: 'NVMe thermal dissipation expert. Validates RAID arrays, ECC memory parity, and SAS controller performance.',
  },
];

const PRINCIPLES = [
  {
    num: '01',
    title: 'Physical hardware ownership',
    desc: 'We never resell white-labeled servers from foreign middle-tier hosts. We own and rack our physical Dell PowerEdge and Supermicro hardware inside Tier-4 facilities in Mumbai and Bengaluru.',
  },
  {
    num: '02',
    title: 'Transparent renewal pricing',
    desc: 'No 90% intro bait-and-switch pricing that quadruples on renewal. The price on day one is the transparent fair price on renewal. We believe in earning retention through reliable uptime.',
  },
  {
    num: '03',
    title: 'Senior engineers on first call',
    desc: 'When you call our NOC or submit an urgent escalation, you do not talk to scripted level-1 reps. You speak with systems engineers who can run diagnostics, inspect logs, and fix issues immediately.',
  },
];

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-white text-ink">
      <Navbar />

      {/* HERO SECTION */}
      <section className="py-16 md:py-24 px-4 sm:px-6 lg:px-8 border-b border-hairline bg-white relative overflow-hidden">
        <div className="max-w-site mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-neutral-surface border border-hairline text-xs font-mono text-ink-muted mb-6">
              <span className="w-2 h-2 rounded-full bg-crimson" />
              <span>About NeuraHost • Infrastructure Founded in India</span>
            </div>

            <h1 className="font-display font-extrabold text-3xl sm:text-5xl lg:text-6xl text-ink leading-[1.08] tracking-[-0.03em] mb-6">
              Serious infrastructure with a human face
            </h1>

            <p className="font-body text-base sm:text-lg text-ink-muted leading-relaxed mb-6 max-w-xl">
              We started NeuraHost to solve a fundamental frustration for Indian developers and enterprises: opaque cloud hyper-scalers with astronomical egress fees on one side, and unreliable legacy hosts with fake renewal prices on the other.
            </p>

            <p className="font-body text-base text-ink-muted leading-relaxed mb-8 max-w-xl">
              We operate physical hardware inside premier Tier-4 datacenters in Mumbai and Bengaluru, providing enterprise performance with genuine local support and full 18% GST input tax credit.
            </p>

            <div className="flex flex-wrap items-center gap-4">
              <Link href="/datacenters" className="btn-primary">
                <span>Explore Our Datacenters</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link href="/contact" className="btn-secondary">
                <span>Talk to an Engineer</span>
              </Link>
            </div>
          </div>

          {/* REAL DATACENTER / OPERATIONS IMAGE */}
          <div className="lg:col-span-5">
            <div className="card-clean overflow-hidden rounded-lg border border-hairline relative group shadow-card">
              <div className="relative h-96 w-full bg-neutral-900">
                <Image
                  src="https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?auto=format&fit=crop&w=800&q=80"
                  alt="NeuraHost Senior Systems Engineer inspecting server hardware"
                  fill
                  className="object-cover object-center group-hover:scale-105 transition-transform duration-700"
                  sizes="(max-width: 768px) 100vw, 500px"
                  priority
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
                
                <div className="absolute top-4 left-4 right-4 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md text-[11px] font-mono text-white border border-white/10">
                    <span className="w-1.5 h-1.5 rounded-full bg-success animate-pulse" />
                    BOM-1 NOC Command Center
                  </span>
                </div>

                <div className="absolute bottom-4 left-4 right-4 text-white">
                  <div className="font-mono text-xs font-bold text-white/90">24/7 Network Operations Desk</div>
                  <div className="text-[11px] text-white/70 font-mono mt-0.5">Physical hardware auditing, thermal telemetry, and kernel upgrades.</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CORE PRINCIPLES */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 border-b border-hairline bg-neutral-surface">
        <div className="max-w-site mx-auto">
          <div className="max-w-2xl mb-14">
            <div className="text-xs font-mono font-semibold text-crimson uppercase tracking-wider mb-2">
              Our Principles
            </div>
            <h2 className="font-display font-bold text-2xl sm:text-4xl text-ink tracking-tight mb-3">
              Three non-negotiable commitments to our clients
            </h2>
            <p className="font-body text-base text-ink-muted">
              We structure our architecture and contracts around clarity, uptime, and senior engineering competence.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {PRINCIPLES.map((principle) => (
              <div key={principle.num} className="card-clean p-8 bg-white border border-hairline rounded-lg">
                <div className="font-mono text-xs font-bold text-crimson mb-4 px-2 py-0.5 rounded bg-crimson-tint inline-block">
                  Principle {principle.num}
                </div>
                <h3 className="font-display font-bold text-lg text-ink mb-3">
                  {principle.title}
                </h3>
                <p className="font-body text-sm text-ink-muted leading-relaxed">
                  {principle.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* TEAM SPREAD WITH REAL PHOTOGRAPHY */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 border-b border-hairline bg-white">
        <div className="max-w-site mx-auto">
          <div className="max-w-2xl mb-14">
            <div className="text-xs font-mono font-semibold text-crimson uppercase tracking-wider mb-2">
              Engineering Leadership
            </div>
            <h2 className="font-display font-bold text-2xl sm:text-4xl text-ink tracking-tight mb-3">
              The systems architects behind your uptime
            </h2>
            <p className="font-body text-base text-ink-muted">
              Meet the senior engineers managing high-density server racks and BGP routing across our Indian datacenters.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {TEAM.map((member, i) => (
              <div key={i} className="card-clean bg-white border border-hairline rounded-lg overflow-hidden group">
                <div className="relative h-64 w-full bg-neutral-100 overflow-hidden">
                  <Image
                    src={member.image}
                    alt={member.name}
                    fill
                    className="object-cover object-center group-hover:scale-105 transition-transform duration-500"
                    sizes="(max-width: 640px) 100vw, 300px"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                  <div className="absolute bottom-3 left-3">
                    <span className="px-2 py-0.5 rounded bg-black/60 backdrop-blur-md text-[10px] font-mono text-white">
                      {member.location}
                    </span>
                  </div>
                </div>

                <div className="p-5">
                  <h3 className="font-display font-bold text-base text-ink">
                    {member.name}
                  </h3>
                  <div className="text-xs font-mono text-crimson font-medium mb-3">
                    {member.role}
                  </div>
                  <p className="font-body text-xs text-ink-muted leading-relaxed">
                    {member.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* COMPANY STATS ROW */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 bg-neutral-surface border-b border-hairline">
        <div className="max-w-site mx-auto grid grid-cols-2 lg:grid-cols-4 gap-8">
          <div>
            <div className="font-mono text-2xl sm:text-3xl font-bold text-ink">12,400+</div>
            <div className="font-body text-xs text-ink-muted mt-1">Active Indian Domains & Sites</div>
          </div>
          <div>
            <div className="font-mono text-2xl sm:text-3xl font-bold text-ink">99.99%</div>
            <div className="font-body text-xs text-ink-muted mt-1">Guaranteed Hardware SLA</div>
          </div>
          <div>
            <div className="font-mono text-2xl sm:text-3xl font-bold text-ink">&lt; 15 min</div>
            <div className="font-body text-xs text-ink-muted mt-1">Average NOC Reply Time</div>
          </div>
          <div>
            <div className="font-mono text-2xl sm:text-3xl font-bold text-ink">400 Gbps</div>
            <div className="font-body text-xs text-ink-muted mt-1">Submarine Transit Capacity</div>
          </div>
        </div>
      </section>

      <Footer />
      <CartDrawer />
    </div>
  );
}

'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import CartDrawer from '@/components/CartDrawer';
import { Phone, Mail, MapPin, MessageSquare, Send, CheckCircle2 } from 'lucide-react';
import { useBranding } from '@/components/BrandingProvider';
import { api } from '@/components/portal-ui';

export default function ContactPage() {
  const brand = useBranding();
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [ticketId, setTicketId] = useState('');
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    subject: 'General Technical Query',
    message: '',
  });

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      setTicketId((await api('/api/contact', form)).ticketId);
      setSent(true);
      setForm((f) => ({ ...f, message: '' }));
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };
  return (
    <div className="min-h-screen bg-white text-ink">
      <Navbar />

      {/* HERO SECTION */}
      <section className="py-16 md:py-24 px-4 sm:px-6 lg:px-8 border-b border-hairline bg-white relative overflow-hidden">
        <div className="max-w-site mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-neutral-surface border border-hairline text-xs font-mono text-ink-muted mb-6">
              <span className="w-2 h-2 rounded-full bg-crimson" />
              <span>Contact us</span>
            </div>

            <h1 className="font-display font-extrabold text-3xl sm:text-5xl lg:text-6xl text-ink leading-[1.08] tracking-[-0.03em] mb-6">
              Talk directly with senior systems engineers
            </h1>

            <p className="font-body text-base sm:text-lg text-ink-muted leading-relaxed mb-8 max-w-xl">
              Whether you need architecture sizing for a high-traffic e-commerce launch, help with BGP routing, or Indian GST invoice compliance, our engineering desks in Mumbai and Bengaluru are available 24/7.
            </p>

            <div className="flex flex-wrap items-center gap-4">
              {brand.supportWhatsapp && (
                <a href={`https://wa.me/${brand.supportWhatsapp}`} target="_blank" rel="noreferrer" className="btn-primary">
                  <MessageSquare className="w-4 h-4" />
                  <span>WhatsApp</span>
                </a>
              )}
              {brand.supportPhone && (
                <a href={`tel:${brand.supportPhone.replace(/[^+\d]/g, '')}`} className="btn-secondary">
                  <Phone className="w-4 h-4" />
                  <span>{brand.supportPhone}</span>
                </a>
              )}
            </div>
          </div>

          {/* REAL HEADQUARTERS & NOC IMAGE */}
          <div className="lg:col-span-5">
            <div className="card-clean overflow-hidden rounded-lg border border-hairline relative group shadow-card">
              <div className="relative h-80 w-full bg-neutral-900">
                <Image
                  src="https://images.unsplash.com/photo-1504384308090-c894fdcc538d?auto=format&fit=crop&w=800&q=80"
                  alt="NeuraHost Mumbai NOC Command Desk"
                  fill
                  className="object-cover object-center group-hover:scale-105 transition-transform duration-700"
                  sizes="(max-width: 768px) 100vw, 500px"
                  priority
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CONTACT CHANNELS & FORM */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 border-b border-hairline bg-neutral-surface">
        <div className="max-w-site mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12">
          {/* LEFT: DIRECT CONTACT TILES */}
          <div className="lg:col-span-5 space-y-6">
            {[
              { icon: Phone, title: 'Phone', value: brand.supportPhone },
              { icon: Mail, title: 'Email', value: brand.supportEmail },
              {
                icon: MapPin,
                title: 'Registered office',
                value: [brand.companyName, brand.companyAddress, brand.gstin && `GSTIN: ${brand.gstin}`].filter(Boolean).join('\n'),
              },
            ]
              .filter((c) => c.value)
              .map(({ icon: Icon, title, value }) => (
                <div key={title} className="card-clean p-6 bg-white border border-hairline rounded-lg flex items-start gap-4">
                  <div className="w-10 h-10 rounded-md bg-crimson-tint flex items-center justify-center text-crimson shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display font-bold text-base text-ink">{title}</h3>
                    <p className="text-sm text-ink-muted mt-1 whitespace-pre-line break-words">{value}</p>
                  </div>
                </div>
              ))}
          </div>

          {/* RIGHT: CONTACT FORM */}
          <div className="lg:col-span-7">
            <div className="card-clean p-8 bg-white border border-hairline rounded-lg shadow-sm">
              <h2 className="font-display font-bold text-xl sm:text-2xl text-ink tracking-tight mb-2">
                Send us a message
              </h2>
              <p className="font-body text-sm text-ink-muted mb-6">
                Your message opens a support ticket. You get its number as soon as you send the form.
              </p>

              {sent ? (
                <div className="p-6 rounded-lg bg-neutral-surface border border-hairline text-center space-y-3">
                  <CheckCircle2 className="w-10 h-10 text-success mx-auto" />
                  <h3 className="font-display font-bold text-lg text-ink">
                    Message received
                  </h3>
                  <p className="font-body text-xs sm:text-sm text-ink-muted max-w-md mx-auto">
                    Your ticket number is <strong>{ticketId}</strong>. We will reply to {form.email}.
                  </p>
                  <button
                    onClick={() => setSent(false)}
                    className="btn-secondary h-9 px-4 text-xs mt-2"
                  >
                    Send another query
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSend} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-mono text-ink-muted mb-1.5 uppercase font-medium">
                        Your Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={form.name}
                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                        placeholder="e.g. Vikramaditya Sen"
                        className="w-full h-11 px-3.5 rounded-md border border-hairline bg-white text-sm text-ink focus:outline-none focus:border-crimson focus:ring-1 focus:ring-crimson"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-mono text-ink-muted mb-1.5 uppercase font-medium">
                        Work Email *
                      </label>
                      <input
                        type="email"
                        required
                        value={form.email}
                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                        placeholder="vikram@company.in"
                        className="w-full h-11 px-3.5 rounded-md border border-hairline bg-white text-sm text-ink focus:outline-none focus:border-crimson focus:ring-1 focus:ring-crimson"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-mono text-ink-muted mb-1.5 uppercase font-medium">
                        Phone / WhatsApp
                      </label>
                      <input
                        type="tel"
                        value={form.phone}
                        onChange={(e) => setForm({ ...form, phone: e.target.value })}
                        placeholder="+91 98200 XXXXX"
                        className="w-full h-11 px-3.5 rounded-md border border-hairline bg-white text-sm text-ink focus:outline-none focus:border-crimson focus:ring-1 focus:ring-crimson"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-mono text-ink-muted mb-1.5 uppercase font-medium">
                        Subject
                      </label>
                      <select
                        value={form.subject}
                        onChange={(e) => setForm({ ...form, subject: e.target.value })}
                        className="w-full h-11 px-3.5 rounded-md border border-hairline bg-white text-sm text-ink focus:outline-none focus:border-crimson focus:ring-1 focus:ring-crimson cursor-pointer"
                      >
                        <option value="General Technical Query">General Technical Query</option>
                        <option value="Bare Metal & Custom Specs">Bare Metal &amp; Custom Specs</option>
                        <option value="Free White-Glove Migration">Free White-Glove Migration</option>
                        <option value="GST Tax Invoicing & Credit">GST Tax Invoicing &amp; Credit</option>
                        <option value="Colocation & Private Racks">Colocation &amp; Private Racks</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-mono text-ink-muted mb-1.5 uppercase font-medium">
                      Detailed Requirements *
                    </label>
                    <textarea
                      required
                      rows={4}
                      value={form.message}
                      onChange={(e) => setForm({ ...form, message: e.target.value })}
                      placeholder="Tell us about your application traffic, resource sizing, or specific questions..."
                      className="w-full p-3.5 rounded-md border border-hairline bg-white text-sm text-ink focus:outline-none focus:border-crimson focus:ring-1 focus:ring-crimson resize-none"
                    />
                  </div>

                  {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
                  <button
                    type="submit"
                    disabled={submitting}
                    className="btn-primary w-full h-11 disabled:opacity-60"
                  >
                    <Send className="w-4 h-4" />
                    <span>{submitting ? 'Sending...' : 'Send message'}</span>
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>

      <Footer />
      <CartDrawer />
    </div>
  );
}

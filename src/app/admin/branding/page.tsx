'use client';

import React, { useState, useEffect } from 'react';
import { Palette, Save } from 'lucide-react';

export default function AdminBrandingPage() {
  const [form, setForm] = useState({
    platformName: 'NeuraHost',
    companyName: 'NeuraHost Cloud Networks',
    logoUrl: '',
    faviconUrl: '',
    primaryColor: '#B21236',
    secondaryColor: '#14110F',
    clientPortalDomain: '',
    loginHeadline: '',
    loginSubheadline: '',
    footerText: '',
    supportPhone: '',
    supportEmail: '',
    supportWhatsapp: '',
    invoicePrefix: 'NH-INV-',
    invoiceFooter: '',
    gstin: '',
    companyAddress: '',
  });
  const [toast, setToast] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch('/api/nexdeploy/branding')
      .then((r) => r.json())
      .then((d) => {
        if (d.success && d.branding) setForm((f) => ({ ...f, ...d.branding }));
      });
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const r = await fetch('/api/nexdeploy/branding', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ branding: form }),
      });
      const d = await r.json();
      setToast(d.success ? 'White-label branding saved. Reload to see the new colors and logo.' : d.error || 'Save failed');
      setTimeout(() => setToast(null), 3500);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {toast && <div className="fixed bottom-6 right-6 z-50 bg-ink text-white text-xs px-4 py-3 rounded-lg shadow-lg">{toast}</div>}

      <div>
        <h1 className="font-display text-2xl font-bold text-ink flex items-center gap-2">
          <Palette className="w-6 h-6 text-crimson" /> White-Label Branding
        </h1>
        <p className="text-sm text-ink-muted mt-1">
          Customize platform identity, portal colors, login screen, support contact, and GST invoice branding.
        </p>
      </div>

      <form onSubmit={save} className="bg-white rounded-xl border border-hairline p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <label className="space-y-1">
            <span className="font-semibold">Platform Name</span>
            <input value={form.platformName} onChange={(e) => setForm({ ...form, platformName: e.target.value })} className="w-full rounded border border-hairline px-3 py-2" />
          </label>
          <label className="space-y-1">
            <span className="font-semibold">Company Name</span>
            <input value={form.companyName} onChange={(e) => setForm({ ...form, companyName: e.target.value })} className="w-full rounded border border-hairline px-3 py-2" />
          </label>
          <label className="space-y-1">
            <span className="font-semibold">Primary Color</span>
            <div className="flex gap-2">
              <input type="color" value={form.primaryColor} onChange={(e) => setForm({ ...form, primaryColor: e.target.value })} className="h-9 w-12 rounded border border-hairline" />
              <input value={form.primaryColor} onChange={(e) => setForm({ ...form, primaryColor: e.target.value })} className="flex-1 rounded border border-hairline px-3 py-2 font-code" />
            </div>
          </label>
          <label className="space-y-1">
            <span className="font-semibold">Secondary Color</span>
            <div className="flex gap-2">
              <input type="color" value={form.secondaryColor} onChange={(e) => setForm({ ...form, secondaryColor: e.target.value })} className="h-9 w-12 rounded border border-hairline" />
              <input value={form.secondaryColor} onChange={(e) => setForm({ ...form, secondaryColor: e.target.value })} className="flex-1 rounded border border-hairline px-3 py-2 font-code" />
            </div>
          </label>
          <label className="space-y-1">
            <span className="font-semibold">Logo URL</span>
            <input value={form.logoUrl} onChange={(e) => setForm({ ...form, logoUrl: e.target.value })} placeholder="https://..." className="w-full rounded border border-hairline px-3 py-2" />
          </label>
          <label className="space-y-1">
            <span className="font-semibold">Client Portal Domain</span>
            <input value={form.clientPortalDomain} onChange={(e) => setForm({ ...form, clientPortalDomain: e.target.value })} placeholder="portal.yourdomain.com" className="w-full rounded border border-hairline px-3 py-2 font-code" />
          </label>
          <label className="space-y-1">
            <span className="font-semibold">Support Email</span>
            <input value={form.supportEmail} onChange={(e) => setForm({ ...form, supportEmail: e.target.value })} className="w-full rounded border border-hairline px-3 py-2" />
          </label>
          <label className="space-y-1">
            <span className="font-semibold">Support Phone</span>
            <input value={form.supportPhone} onChange={(e) => setForm({ ...form, supportPhone: e.target.value })} className="w-full rounded border border-hairline px-3 py-2" />
          </label>
          <label className="space-y-1 sm:col-span-2">
            <span className="font-semibold">WhatsApp Number (digits with country code; empty hides the button)</span>
            <input value={form.supportWhatsapp} inputMode="numeric" onChange={(e) => setForm({ ...form, supportWhatsapp: e.target.value.replace(/\D/g, '') })} className="w-full rounded border border-hairline px-3 py-2 font-code" />
          </label>
          <label className="space-y-1 sm:col-span-2">
            <span className="font-semibold">Login Headline</span>
            <input value={form.loginHeadline} onChange={(e) => setForm({ ...form, loginHeadline: e.target.value })} className="w-full rounded border border-hairline px-3 py-2" />
          </label>
          <label className="space-y-1">
            <span className="font-semibold">Invoice Prefix</span>
            <input value={form.invoicePrefix} maxLength={7} onChange={(e) => setForm({ ...form, invoicePrefix: e.target.value })} className="w-full rounded border border-hairline px-3 py-2 font-code" />
          </label>
          <label className="space-y-1">
            <span className="font-semibold">Favicon URL</span>
            <input value={form.faviconUrl} onChange={(e) => setForm({ ...form, faviconUrl: e.target.value })} placeholder="https://..." className="w-full rounded border border-hairline px-3 py-2" />
          </label>
          <label className="space-y-1">
            <span className="font-semibold">Company GSTIN (printed on invoices)</span>
            <input value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })} maxLength={15} className="w-full rounded border border-hairline px-3 py-2 font-code" />
          </label>
          <label className="space-y-1">
            <span className="font-semibold">Company Address (printed on invoices)</span>
            <input value={form.companyAddress} onChange={(e) => setForm({ ...form, companyAddress: e.target.value })} className="w-full rounded border border-hairline px-3 py-2" />
          </label>
          <label className="space-y-1 sm:col-span-2">
            <span className="font-semibold">Login Text</span>
            <input value={form.loginSubheadline} onChange={(e) => setForm({ ...form, loginSubheadline: e.target.value })} className="w-full rounded border border-hairline px-3 py-2" />
          </label>
          <label className="space-y-1 sm:col-span-2">
            <span className="font-semibold">Footer Text</span>
            <input value={form.footerText} onChange={(e) => setForm({ ...form, footerText: e.target.value })} className="w-full rounded border border-hairline px-3 py-2" />
          </label>
          <label className="space-y-1 sm:col-span-2">
            <span className="font-semibold">Invoice Footer</span>
            <input value={form.invoiceFooter} onChange={(e) => setForm({ ...form, invoiceFooter: e.target.value })} className="w-full rounded border border-hairline px-3 py-2" />
          </label>
        </div>

        <div className="flex justify-end pt-3 border-t border-hairline">
          <button disabled={saving} type="submit" className="btn-primary text-xs py-2 px-5 inline-flex items-center gap-1.5">
            <Save className="w-3.5 h-3.5" /> {saving ? 'Saving...' : 'Save Branding'}
          </button>
        </div>
      </form>
    </div>
  );
}

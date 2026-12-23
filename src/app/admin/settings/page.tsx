'use client';

import React, { useState, useEffect } from 'react';
import { Settings, Save, Bell, Shield } from 'lucide-react';
import TwoFactorSettings from '@/components/TwoFactorSettings';

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState({
    publicRegistrationEnabled: true,
    globalAutoDeployEnabled: false,
    requireProdDeployApproval: true,
    defaultDeployUser: 'nexdeploy-app',
    sessionTimeoutHours: 168,
    telegramChatId: '',
    alertEmail: '',
    discordWebhookUrl: '',
    telegramBotToken: '',
    emailWebhookUrl: '',
    hasDiscord: false,
    hasTelegram: false,
    hasEmailWebhook: false,
  });
  const [toast, setToast] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch('/api/nexdeploy/branding')
      .then((r) => r.json())
      .then((d) => {
        if (d.success && d.settings) {
          setSettings((s) => ({ ...s, ...d.settings }));
        }
      });
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload: Record<string, any> = {
        publicRegistrationEnabled: settings.publicRegistrationEnabled,
        globalAutoDeployEnabled: settings.globalAutoDeployEnabled,
        requireProdDeployApproval: settings.requireProdDeployApproval,
        defaultDeployUser: settings.defaultDeployUser,
        sessionTimeoutHours: Number(settings.sessionTimeoutHours),
        telegramChatId: settings.telegramChatId,
        alertEmail: settings.alertEmail,
      };
      if (settings.discordWebhookUrl) payload.discordWebhookUrl = settings.discordWebhookUrl;
      if (settings.telegramBotToken) payload.telegramBotToken = settings.telegramBotToken;
      if (settings.emailWebhookUrl) payload.emailWebhookUrl = settings.emailWebhookUrl;
      const r = await fetch('/api/nexdeploy/branding', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settings: payload }),
      });
      const d = await r.json();
      setToast(d.success ? 'Platform settings saved.' : d.error || 'Save failed');
      if (d.success) {
        setSettings((s) => ({ ...s, ...d.settings, discordWebhookUrl: '', telegramBotToken: '', emailWebhookUrl: '' }));
      }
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
          <Settings className="w-6 h-6 text-crimson" /> Platform Settings
        </h1>
        <p className="text-sm text-ink-muted mt-1">
          Configure global Auto-Deploy kill switch, public registration policy, deploy user, and alert webhooks.
        </p>
      </div>

      <form onSubmit={save} className="space-y-5">
        <div className="bg-white rounded-xl border border-hairline p-6 space-y-4">
          <h2 className="font-display text-sm font-bold text-ink flex items-center gap-2">
            <Shield className="w-4 h-4 text-crimson" /> Deployment & Access Policy
          </h2>
          <label className="flex items-start gap-3 p-3 rounded-lg border border-hairline text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={settings.globalAutoDeployEnabled}
              onChange={(e) => setSettings({ ...settings, globalAutoDeployEnabled: e.target.checked })}
              className="mt-0.5"
            />
            <div>
              <div className="font-semibold text-ink">Global Auto-Deploy Enabled</div>
              <div className="text-ink-muted">Master switch for GitHub webhook auto-deployments. Turning this OFF stops all automatic deployments.</div>
            </div>
          </label>
          <label className="flex items-start gap-3 p-3 rounded-lg border border-hairline text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={settings.publicRegistrationEnabled}
              onChange={(e) => setSettings({ ...settings, publicRegistrationEnabled: e.target.checked })}
              className="mt-0.5"
            />
            <div>
              <div className="font-semibold text-ink">Allow Public Client Registration</div>
              <div className="text-ink-muted">Disable to restrict portal accounts strictly to admin-created credentials.</div>
            </div>
          </label>
          <label className="flex items-start gap-3 p-3 rounded-lg border border-hairline text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={settings.requireProdDeployApproval}
              onChange={(e) => setSettings({ ...settings, requireProdDeployApproval: e.target.checked })}
              className="mt-0.5"
            />
            <div>
              <div className="font-semibold text-ink">Require Approval for Production Deploys</div>
              <div className="text-ink-muted">Holds automated production branch deploys until manually approved.</div>
            </div>
          </label>
          <label className="block text-xs space-y-1 max-w-sm">
            <span className="font-semibold">Default Non-Root Deploy User</span>
            <input
              value={settings.defaultDeployUser}
              onChange={(e) => setSettings({ ...settings, defaultDeployUser: e.target.value })}
              className="w-full rounded border border-hairline px-3 py-2 font-code"
            />
          </label>
          <label className="block text-xs space-y-1 max-w-sm">
            <span className="font-semibold">Sign out after (hours)</span>
            <input
              type="number"
              min={1}
              max={720}
              value={settings.sessionTimeoutHours}
              onChange={(e) => setSettings({ ...settings, sessionTimeoutHours: Number(e.target.value) })}
              className="w-full rounded border border-hairline px-3 py-2 font-code"
            />
          </label>
        </div>

        <div className="bg-white rounded-xl border border-hairline p-6 space-y-4">
          <h2 className="font-display text-sm font-bold text-ink flex items-center gap-2">
            <Bell className="w-4 h-4 text-crimson" /> Notification Channels (Encrypted)
          </h2>
          <div className="grid grid-cols-1 gap-3 text-xs">
            <label className="space-y-1">
              <span className="font-semibold">Discord Webhook URL {settings.hasDiscord && <span className="text-emerald-700 font-normal">(configured)</span>}</span>
              <input type="password" value={settings.discordWebhookUrl} onChange={(e) => setSettings({ ...settings, discordWebhookUrl: e.target.value })} placeholder="Leave blank to keep existing" className="w-full rounded border border-hairline px-3 py-2 font-code" />
            </label>
            <label className="space-y-1">
              <span className="font-semibold">Telegram Bot Token {settings.hasTelegram && <span className="text-emerald-700 font-normal">(configured)</span>}</span>
              <input type="password" value={settings.telegramBotToken} onChange={(e) => setSettings({ ...settings, telegramBotToken: e.target.value })} placeholder="Leave blank to keep existing" className="w-full rounded border border-hairline px-3 py-2 font-code" />
            </label>
            <label className="space-y-1">
              <span className="font-semibold">Telegram Chat ID</span>
              <input value={settings.telegramChatId} onChange={(e) => setSettings({ ...settings, telegramChatId: e.target.value.trim() })} placeholder="-1001234567890 or @channel" className="w-full rounded border border-hairline px-3 py-2 font-code" />
            </label>
            <label className="space-y-1">
              <span className="font-semibold">Alert Email (needs SMTP_URL on the server, or the relay below)</span>
              <input type="email" value={settings.alertEmail} onChange={(e) => setSettings({ ...settings, alertEmail: e.target.value })} className="w-full rounded border border-hairline px-3 py-2" />
            </label>
            <label className="space-y-1">
              <span className="font-semibold">Email Relay Webhook URL {settings.hasEmailWebhook && <span className="text-emerald-700 font-normal">(configured)</span>}</span>
              <input type="password" value={settings.emailWebhookUrl} onChange={(e) => setSettings({ ...settings, emailWebhookUrl: e.target.value })} placeholder="Leave blank to keep existing" className="w-full rounded border border-hairline px-3 py-2 font-code" />
            </label>
          </div>
        </div>

        <div className="flex justify-end">
          <button disabled={saving} type="submit" className="btn-primary text-xs py-2 px-5 inline-flex items-center gap-1.5">
            <Save className="w-3.5 h-3.5" /> {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>

      <TwoFactorSettings />
    </div>
  );
}

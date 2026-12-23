'use client';

import React, { useEffect, useState } from 'react';
import { AlertCircle, ShieldCheck } from 'lucide-react';

/** Turn authenticator-app login on or off for the signed-in account. */
export default function TwoFactorSettings() {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [setup, setSetup] = useState<{ secret: string; qrDataUrl: string } | null>(null);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch('/api/auth/me')
      .then((r) => r.json())
      .then((d) => setEnabled(Boolean(d.user?.twoFactorEnabled)))
      .catch(() => setError('Could not load the two-factor status.'));
  }, []);

  const send = async (body: Record<string, string>) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/2fa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Request failed');
      return data;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
      return null;
    } finally {
      setBusy(false);
    }
  };

  const start = async () => {
    const data = await send({ action: 'setup' });
    if (data) setSetup({ secret: data.secret, qrDataUrl: data.qrDataUrl });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const data = await send(enabled ? { action: 'disable', code, password } : { action: 'enable', code });
    if (!data) return;
    setEnabled(!enabled);
    setSetup(null);
    setCode('');
    setPassword('');
  };

  const input =
    'w-full px-3 py-2 rounded-lg bg-neutral-surface border border-hairline text-ink focus:border-crimson focus:outline-none';

  return (
    <form
      onSubmit={submit}
      className="card-clean p-6 sm:p-8 bg-white border border-hairline rounded-2xl space-y-5 font-mono text-xs shadow-xs"
    >
      <div className="flex items-center gap-2 pb-3 border-b border-hairline">
        <ShieldCheck className="w-4 h-4 text-crimson" />
        <div>
          <h2 className="font-display font-bold text-base text-ink">Two-Factor Login</h2>
          <span className="text-[11px] text-ink-muted">
            {enabled === null ? 'Checking...' : enabled ? 'On. Login needs a code from your authenticator app.' : 'Off'}
          </span>
        </div>
      </div>

      {error && (
        <div role="alert" className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {enabled === false && !setup && (
        <button type="button" onClick={start} disabled={busy} className="btn-primary text-xs py-2 px-4">
          Set up two-factor login
        </button>
      )}

      {setup && (
        <div className="flex flex-col sm:flex-row gap-5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={setup.qrDataUrl} alt="QR code for your authenticator app" width={180} height={180} />
          <p className="font-body text-ink-muted leading-relaxed">
            Scan this with Google Authenticator, Authy or a similar app, then enter the code it shows. If you cannot
            scan it, type this key into the app: <strong className="text-ink break-all">{setup.secret}</strong>
          </p>
        </div>
      )}

      {(setup || enabled) && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <div>
            <label htmlFor="twofa-code" className="block text-ink font-semibold mb-1">Authenticator code</label>
            <input
              id="twofa-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              className={input}
            />
          </div>
          {enabled && (
            <div>
              <label htmlFor="twofa-password" className="block text-ink font-semibold mb-1">Account password</label>
              <input
                id="twofa-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={input}
              />
            </div>
          )}
          <button type="submit" disabled={busy} className="btn-outline-hairline text-xs py-2 px-4 font-semibold">
            {enabled ? 'Turn off' : 'Turn on'}
          </button>
        </div>
      )}
    </form>
  );
}

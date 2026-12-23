'use client';

import React, { useState, useEffect } from 'react';
import { User, CheckCircle2, Save, Lock, RefreshCw, AlertCircle } from 'lucide-react';
import TwoFactorSettings from '@/components/TwoFactorSettings';

const INDIAN_STATES = [
  'Maharashtra',
  'Karnataka',
  'Delhi NCR',
  'Telangana',
  'Tamil Nadu',
  'Gujarat',
  'Uttar Pradesh',
  'West Bengal',
  'Rajasthan',
  'Haryana',
  'Punjab',
  'Madhya Pradesh',
  'Kerala',
  'Andhra Pradesh',
  'Goa',
  'Other',
];

export default function ProfileDashboardPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  // Profile Form Fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [company, setCompany] = useState('');
  const [gstin, setGstin] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('Maharashtra');
  const [pinCode, setPinCode] = useState('');

  // Password Change State
  const [currentPass, setCurrentPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [passSaving, setPassSaving] = useState(false);
  const [passSaved, setPassSaved] = useState(false);
  const [passError, setPassError] = useState<string | null>(null);

  const fetchProfile = async () => {
    try {
      const res = await fetch('/api/auth/me');
      const data = await res.json();
      if (data.authenticated && data.user) {
        const u = data.user;
        setName(u.name || '');
        setEmail(u.email || '');
        setPhone(u.phone || '');
        setCompany(u.company || '');
        setGstin(u.gstin || '');
        setAddress(u.address || '');
        setCity(u.city || '');
        setState(u.state || 'Maharashtra');
        setPinCode(u.pinCode || '');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedSuccess(false);
    setProfileError(null);

    try {
      const res = await fetch('/api/auth/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim(),
          company: company.trim(),
          gstin: gstin.trim().toUpperCase(),
          address: address.trim(),
          city: city.trim(),
          state: state.trim(),
          pinCode: pinCode.trim(),
        }),
      });
      const data = await res.json();

      if (res.ok && data.success) {
        setSavedSuccess(true);
        setTimeout(() => setSavedSuccess(false), 4000);
      } else {
        setProfileError(data.error || 'Failed to update profile details.');
      }
    } catch {
      setProfileError('Network error saving profile.');
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassError(null);
    setPassSaved(false);

    if (!currentPass || !newPass) {
      setPassError('Please enter both your current password and new password.');
      return;
    }

    if (newPass.length < 8) {
      setPassError('New password must be at least 8 characters.');
      return;
    }

    if (newPass !== confirmPass) {
      setPassError('New password confirmation does not match.');
      return;
    }

    setPassSaving(true);
    try {
      const res = await fetch('/api/auth/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword: currentPass,
          newPassword: newPass,
        }),
      });
      const data = await res.json();

      if (res.ok && data.success) {
        setPassSaved(true);
        setCurrentPass('');
        setNewPass('');
        setConfirmPass('');
        setTimeout(() => setPassSaved(false), 5000);
      } else {
        setPassError(data.error || 'Failed to change password.');
      }
    } catch {
      setPassError('Network error updating password.');
    } finally {
      setPassSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono font-semibold text-crimson uppercase tracking-wider mb-1 flex items-center gap-1.5">
            <User className="w-3.5 h-3.5" />
            <span>ACCOUNT SETTINGS</span>
          </div>
          <h1 className="font-display font-black text-2xl sm:text-3xl text-ink tracking-tight">
            Profile
          </h1>
          <p className="font-body text-xs text-ink-muted mt-0.5">
            Update your personal details, billing GST address, and account password securely.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchProfile}
          className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5 self-start sm:self-auto"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      {/* SECTION 1: PERSONAL & BILLING PROFILE */}
      <form
        onSubmit={handleSaveProfile}
        className="card-clean p-6 sm:p-8 bg-white border border-hairline rounded-2xl space-y-6 font-mono text-xs shadow-xs"
      >
        <div className="flex items-center justify-between pb-3 border-b border-hairline">
          <div>
            <h2 className="font-display font-bold text-base text-ink">Personal &amp; Organization Details</h2>
            <span className="text-[11px] text-ink-muted">Used for GST invoices and account correspondence</span>
          </div>
        </div>

        {savedSuccess && (
          <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            <span>Profile details updated successfully!</span>
          </div>
        )}

        {profileError && (
          <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{profileError}</span>
          </div>
        )}

        {loading ? (
          <div className="py-6 text-center text-ink-muted">Loading account details...</div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-ink font-semibold mb-1">Full Contact Name *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-neutral-surface border border-hairline text-ink focus:border-crimson focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-ink font-semibold mb-1">Account Email (Read-only)</label>
              <input
                type="email"
                value={email}
                readOnly
                className="w-full px-3 py-2 rounded-lg bg-neutral-surface border border-hairline text-ink-muted cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block text-ink font-semibold mb-1">Phone Number</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98201 55420"
                className="w-full px-3 py-2 rounded-lg bg-neutral-surface border border-hairline text-ink focus:border-crimson focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-ink font-semibold mb-1">Company / Organization</label>
              <input
                type="text"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-neutral-surface border border-hairline text-ink focus:border-crimson focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-ink font-semibold mb-1">GSTIN (15-Digit Tax ID)</label>
              <input
                type="text"
                value={gstin}
                onChange={(e) => setGstin(e.target.value)}
                placeholder="27AABCV1029K1ZX"
                className="w-full px-3 py-2 rounded-lg bg-neutral-surface border border-hairline text-ink uppercase focus:border-crimson focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-ink font-semibold mb-1">City</label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-neutral-surface border border-hairline text-ink focus:border-crimson focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-ink font-semibold mb-1">Registered Billing Address</label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-neutral-surface border border-hairline text-ink focus:border-crimson focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-ink font-semibold mb-1">State</label>
              <select
                value={state}
                onChange={(e) => setState(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-neutral-surface border border-hairline text-ink focus:border-crimson focus:outline-none"
              >
                {INDIAN_STATES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-ink font-semibold mb-1">PIN Code</label>
              <input
                type="text"
                value={pinCode}
                onChange={(e) => setPinCode(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-neutral-surface border border-hairline text-ink focus:border-crimson focus:outline-none"
              />
            </div>
          </div>
        )}

        <div className="flex justify-end pt-2 border-t border-hairline">
          <button
            type="submit"
            disabled={saving || loading}
            className="btn-primary text-xs py-2.5 px-5 flex items-center gap-1.5"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving...' : 'Save Profile Changes'}</span>
          </button>
        </div>
      </form>

      {/* SECTION 2: CHANGE PASSWORD */}
      <form
        onSubmit={handlePasswordChange}
        className="card-clean p-6 sm:p-8 bg-white border border-hairline rounded-2xl space-y-5 font-mono text-xs shadow-xs"
      >
        <div className="flex items-center gap-2 pb-3 border-b border-hairline">
          <Lock className="w-4 h-4 text-crimson" />
          <div>
            <h2 className="font-display font-bold text-base text-ink">Change Account Password</h2>
            <span className="text-[11px] text-ink-muted">Update your portal login password securely</span>
          </div>
        </div>

        {passSaved && (
          <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            <span>Account password updated securely!</span>
          </div>
        )}

        {passError && (
          <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{passError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-ink font-semibold mb-1">Current Password *</label>
            <input
              type="password"
              required
              value={currentPass}
              onChange={(e) => setCurrentPass(e.target.value)}
              placeholder="Enter current password"
              className="w-full px-3 py-2 rounded-lg bg-neutral-surface border border-hairline text-ink focus:border-crimson focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-ink font-semibold mb-1">New Password *</label>
            <input
              type="password"
              required
              minLength={8}
              value={newPass}
              onChange={(e) => setNewPass(e.target.value)}
              placeholder="Min 8 characters"
              className="w-full px-3 py-2 rounded-lg bg-neutral-surface border border-hairline text-ink focus:border-crimson focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-ink font-semibold mb-1">Confirm New Password *</label>
            <input
              type="password"
              required
              minLength={8}
              value={confirmPass}
              onChange={(e) => setConfirmPass(e.target.value)}
              placeholder="Re-enter new password"
              className="w-full px-3 py-2 rounded-lg bg-neutral-surface border border-hairline text-ink focus:border-crimson focus:outline-none"
            />
          </div>
        </div>

        <div className="flex justify-end pt-2 border-t border-hairline">
          <button
            type="submit"
            disabled={passSaving}
            className="btn-outline-hairline text-xs py-2 px-4 hover:border-crimson hover:text-crimson font-semibold"
          >
            {passSaving ? 'Updating...' : 'Update Password'}
          </button>
        </div>
      </form>

      <TwoFactorSettings />
    </div>
  );
}

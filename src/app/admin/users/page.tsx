'use client';

import React, { useState, useEffect } from 'react';
import { Users, Search, Plus, X, Shield, Mail, Phone, Building2, CheckCircle2, RefreshCw } from 'lucide-react';
import { User } from '@/lib/db';

export default function AdminUsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);

  // Form state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState('');
  const [gstin, setGstin] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<'client' | 'admin'>('client');

  const fetchUsers = async () => {
    try {
      const res = await fetch('/api/users');
      const data = await res.json();
      if (data.success) {
        setUsers(data.users);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !email) return;

    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, company, gstin, phone, role }),
      });
      if (res.ok) {
        setShowAddModal(false);
        setName('');
        setEmail('');
        setCompany('');
        setGstin('');
        setPhone('');
        fetchUsers();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const filteredUsers = users.filter((u) => {
    return (
      u.name.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase()) ||
      (u.company && u.company.toLowerCase().includes(search.toLowerCase())) ||
      (u.gstin && u.gstin.toLowerCase().includes(search.toLowerCase()))
    );
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono font-semibold text-crimson uppercase tracking-wider mb-1">
            Accounts &amp; Access Controls
          </div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-ink tracking-tight">
            Customer Directory &amp; Engineers
          </h1>
          <p className="font-body text-xs sm:text-sm text-ink-muted mt-0.5">
            Manage client identities, B2B company tax records, and admin NOC privileges.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={fetchUsers}
            className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
          <button
            onClick={() => setShowAddModal(true)}
            className="btn-primary text-xs py-2 px-3.5 flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Add User</span>
          </button>
        </div>
      </div>

      {/* SEARCH BAR */}
      <div className="card-clean p-4 bg-white border border-hairline rounded-xl flex items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-ink-muted absolute left-3 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email, company, or GSTIN..."
            className="w-full h-10 pl-9 pr-3 rounded-md bg-neutral-surface border border-hairline font-mono text-xs text-ink focus:border-crimson focus:outline-none"
          />
        </div>
        <div className="font-mono text-xs text-ink-muted hidden sm:block">
          Total: <strong className="text-ink">{filteredUsers.length}</strong> Accounts
        </div>
      </div>

      {/* USERS TABLE */}
      <div className="card-clean bg-white border border-hairline rounded-xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-neutral-surface border-b border-hairline font-mono text-[11px] text-ink-muted uppercase">
              <tr>
                <th className="py-3.5 px-4">User Details</th>
                <th className="py-3.5 px-4">Role</th>
                <th className="py-3.5 px-4">Organization</th>
                <th className="py-3.5 px-4">GSTIN (India)</th>
                <th className="py-3.5 px-4">Phone</th>
                <th className="py-3.5 px-4">Member Since</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {filteredUsers.map((u) => (
                <tr key={u.id} className="hover:bg-neutral-surface/60 transition-colors">
                  <td className="py-3.5 px-4">
                    <div className="font-semibold text-ink text-sm">{u.name}</div>
                    <div className="font-mono text-xs text-ink-muted">{u.email}</div>
                  </td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded text-[10px] font-mono font-bold uppercase ${
                        u.role === 'admin'
                          ? 'bg-crimson text-white'
                          : 'bg-neutral-surface text-ink border border-hairline'
                      }`}
                    >
                      {u.role}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 font-medium text-ink">
                    {u.company || '—'}
                  </td>
                  <td className="py-3.5 px-4 font-mono text-[11px]">
                    {u.gstin ? (
                      <span className="text-crimson font-medium bg-crimson-tint/50 px-1.5 py-0.5 rounded">
                        {u.gstin}
                      </span>
                    ) : (
                      <span className="text-ink-muted">Unregistered (B2C)</span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 font-mono text-ink-muted">
                    {u.phone || '—'}
                  </td>
                  <td className="py-3.5 px-4 font-mono text-[11px] text-ink-muted">
                    {new Date(u.createdAt).toLocaleDateString('en-IN', {
                      month: 'short',
                      year: 'numeric',
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ADD USER MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-ink/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full border border-hairline shadow-2xl overflow-hidden font-body text-xs">
            <div className="p-4 bg-neutral-surface border-b border-hairline flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-crimson" />
                <h3 className="font-mono font-bold text-ink">Add User / Client Account</h3>
              </div>
              <button
                onClick={() => setShowAddModal(false)}
                className="p-1 rounded-md text-ink-muted hover:text-ink"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="p-6 space-y-4 font-mono">
              <div>
                <label className="block text-ink font-semibold mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Vikramaditya Sharma"
                  className="w-full h-10 px-3 rounded-md bg-neutral-surface border border-hairline text-xs text-ink focus:border-crimson focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-ink font-semibold mb-1">Email Address *</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="vikram@company.in"
                  className="w-full h-10 px-3 rounded-md bg-neutral-surface border border-hairline text-xs text-ink focus:border-crimson focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-ink font-semibold mb-1">Company / Org</label>
                  <input
                    type="text"
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="UrbanBazaar Retail Ltd"
                    className="w-full h-10 px-3 rounded-md bg-neutral-surface border border-hairline text-xs text-ink focus:border-crimson focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-ink font-semibold mb-1">GSTIN</label>
                  <input
                    type="text"
                    value={gstin}
                    onChange={(e) => setGstin(e.target.value)}
                    placeholder="27AAACU7843L1ZM"
                    className="w-full h-10 px-3 rounded-md bg-neutral-surface border border-hairline text-xs text-ink focus:border-crimson focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-ink font-semibold mb-1">Phone Number</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98200 00000"
                    className="w-full h-10 px-3 rounded-md bg-neutral-surface border border-hairline text-xs text-ink focus:border-crimson focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-ink font-semibold mb-1">Role Permission</label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as any)}
                    className="w-full h-10 px-3 rounded-md bg-neutral-surface border border-hairline text-xs text-ink focus:border-crimson focus:outline-none"
                  >
                    <option value="client">Client (Client Portal)</option>
                    <option value="admin">Admin (Full NOC Access)</option>
                  </select>
                </div>
              </div>

              <div className="pt-4 border-t border-hairline flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="btn-secondary text-xs py-2 px-3.5"
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary text-xs py-2 px-4">
                  Create Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}


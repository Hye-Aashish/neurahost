'use client';

import React, { useState, useEffect } from 'react';
import { Tag, Edit2, Check, X, ShieldCheck, Zap, RefreshCw } from 'lucide-react';
import { PlanItem } from '@/lib/db';

export default function AdminPlansPage() {
  const [plans, setPlans] = useState<PlanItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<PlanItem>>({});
  const [saveLoading, setSaveLoading] = useState(false);

  const fetchPlans = async () => {
    try {
      const res = await fetch('/api/plans');
      const data = await res.json();
      if (data.success) {
        setPlans(data.plans);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPlans();
  }, []);

  const startEdit = (plan: PlanItem) => {
    setEditingId(plan.id);
    setEditForm({
      priceMonthly: plan.priceMonthly,
      priceAnnualMonthly: plan.priceAnnualMonthly,
      cores: plan.cores,
      ram: plan.ram,
      storage: plan.storage,
      badge: plan.badge,
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditForm({});
  };

  const handleSave = async (id: string) => {
    setSaveLoading(true);
    try {
      const res = await fetch('/api/plans', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...editForm }),
      });
      if (res.ok) {
        setEditingId(null);
        fetchPlans();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSaveLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono font-semibold text-crimson uppercase tracking-wider mb-1">
            Product Catalog &amp; Tariffs
          </div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-ink tracking-tight">
            Hosting Plans &amp; Rates Manager
          </h1>
          <p className="font-body text-xs sm:text-sm text-ink-muted mt-0.5">
            Modify pricing in INR, hardware resource allocations, and promotional tags.
          </p>
        </div>

        <button
          onClick={fetchPlans}
          className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5 self-start sm:self-auto"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      {/* PLANS CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {plans.map((p) => {
          const isEditing = editingId === p.id;

          return (
            <div
              key={p.id}
              className={`card-clean p-6 bg-white rounded-xl border transition-all ${
                isEditing
                  ? 'border-crimson ring-1 ring-crimson/20 shadow-card'
                  : 'border-hairline hover:border-ink/20 shadow-xs'
              }`}
            >
              <div className="flex items-start justify-between gap-4 mb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-display font-bold text-lg text-ink">{p.name}</h3>
                    <span className="font-mono text-[10px] uppercase font-bold text-crimson bg-crimson-tint px-2 py-0.5 rounded">
                      {p.category}
                    </span>
                  </div>
                  <div className="text-xs font-mono text-ink-muted mt-0.5">
                    Plan ID: <code className="text-ink">{p.id}</code>
                  </div>
                </div>

                {!isEditing ? (
                  <button
                    onClick={() => startEdit(p)}
                    className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1.5"
                  >
                    <Edit2 className="w-3 h-3" />
                    <span>Edit Rates</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleSave(p.id)}
                      disabled={saveLoading}
                      className="btn-primary text-xs py-1.5 px-3 flex items-center gap-1"
                    >
                      <Check className="w-3 h-3" />
                      <span>{saveLoading ? 'Saving...' : 'Save'}</span>
                    </button>
                    <button
                      onClick={cancelEdit}
                      className="p-1.5 rounded-md border border-hairline text-ink-muted hover:text-ink"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              {/* PRICING FIELDS */}
              <div className="p-4 rounded-lg bg-neutral-surface border border-hairline mb-5">
                {isEditing ? (
                  <div className="grid grid-cols-2 gap-4 font-mono text-xs">
                    <div>
                      <label className="block text-ink-muted text-[10px] uppercase mb-1">
                        Monthly Price (₹)
                      </label>
                      <input
                        type="number"
                        value={editForm.priceMonthly}
                        onChange={(e) =>
                          setEditForm({ ...editForm, priceMonthly: Number(e.target.value) })
                        }
                        className="w-full h-9 px-2.5 rounded bg-white border border-hairline text-ink font-bold focus:outline-none focus:border-crimson"
                      />
                    </div>
                    <div>
                      <label className="block text-ink-muted text-[10px] uppercase mb-1">
                        Annual Rate/mo (₹)
                      </label>
                      <input
                        type="number"
                        value={editForm.priceAnnualMonthly}
                        onChange={(e) =>
                          setEditForm({ ...editForm, priceAnnualMonthly: Number(e.target.value) })
                        }
                        className="w-full h-9 px-2.5 rounded bg-white border border-hairline text-crimson font-bold focus:outline-none focus:border-crimson"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="flex items-baseline justify-between">
                    <div>
                      <span className="font-mono text-xs text-ink-muted block">Annual Billing:</span>
                      <span className="font-display font-black text-2xl text-ink">
                        ₹{p.priceAnnualMonthly}
                      </span>
                      <span className="text-xs font-mono text-ink-muted"> / month</span>
                    </div>
                    <div className="text-right">
                      <span className="font-mono text-xs text-ink-muted block">Monthly Rate:</span>
                      <span className="font-mono font-semibold text-sm text-ink-muted">
                        ₹{p.priceMonthly} / mo
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* HARDWARE SPECS GRID */}
              <div className="grid grid-cols-3 gap-3 font-mono text-xs">
                {isEditing ? (
                  <>
                    <div>
                      <span className="text-[10px] text-ink-muted block mb-0.5">CPU Cores</span>
                      <input
                        type="text"
                        value={editForm.cores}
                        onChange={(e) => setEditForm({ ...editForm, cores: e.target.value })}
                        className="w-full h-8 px-2 rounded bg-neutral-surface border border-hairline text-ink text-xs focus:outline-none"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] text-ink-muted block mb-0.5">RAM</span>
                      <input
                        type="text"
                        value={editForm.ram}
                        onChange={(e) => setEditForm({ ...editForm, ram: e.target.value })}
                        className="w-full h-8 px-2 rounded bg-neutral-surface border border-hairline text-ink text-xs focus:outline-none"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] text-ink-muted block mb-0.5">Storage</span>
                      <input
                        type="text"
                        value={editForm.storage}
                        onChange={(e) => setEditForm({ ...editForm, storage: e.target.value })}
                        className="w-full h-8 px-2 rounded bg-neutral-surface border border-hairline text-ink text-xs focus:outline-none"
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <div className="p-2.5 rounded bg-neutral-surface border border-hairline/80">
                      <span className="text-[10px] text-ink-muted block">Compute</span>
                      <span className="font-bold text-ink">{p.cores}</span>
                    </div>
                    <div className="p-2.5 rounded bg-neutral-surface border border-hairline/80">
                      <span className="text-[10px] text-ink-muted block">RAM</span>
                      <span className="font-bold text-ink">{p.ram}</span>
                    </div>
                    <div className="p-2.5 rounded bg-neutral-surface border border-hairline/80">
                      <span className="text-[10px] text-ink-muted block">Storage</span>
                      <span className="font-bold text-ink">{p.storage}</span>
                    </div>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}


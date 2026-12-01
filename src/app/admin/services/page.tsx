'use client';

import React, { useState, useEffect } from 'react';
import {
  Tag,
  Plus,
  Edit3,
  Check,
  X,
  Trash2,
  Eye,
  EyeOff,
  Server,
  Cpu,
  HardDrive,
  Network,
  Sparkles,
  ShieldCheck,
  RefreshCw,
  Layers,
  Settings,
  FolderPlus,
  Key,
  Mail,
  Globe,
  Archive,
  CheckCircle2,
  ExternalLink,
  HelpCircle,
  Clock,
  DollarSign,
} from 'lucide-react';
import { PlanItem, ServiceCategory } from '@/lib/db';

export default function AdminServicesPricingPage() {
  const [plans, setPlans] = useState<PlanItem[]>([]);
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<PlanItem> & { featuresText?: string }>({});
  const [saveLoading, setSaveLoading] = useState(false);

  // Modals state
  const [showAddModal, setShowAddModal] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);

  // New Service Form State
  const [serviceType, setServiceType] = useState<'hosting' | 'other_service'>('hosting');
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<string>('shared');
  const [newBillingInterval, setNewBillingInterval] = useState<'monthly' | 'annual' | 'one-time'>('monthly');
  const [newPriceMonthly, setNewPriceMonthly] = useState<number>(499);
  const [newPriceAnnual, setNewPriceAnnual] = useState<number>(399);

  // Specs & Deliverables
  const [newCores, setNewCores] = useState('2 vCPU AMD EPYC');
  const [newRam, setNewRam] = useState('6 GB DDR5 RAM');
  const [newStorage, setNewStorage] = useState('80 GB Enterprise NVMe');
  const [newBandwidth, setNewBandwidth] = useState('1 Gbps Dedicated');
  const [newSuitableFor, setNewSuitableFor] = useState('Fast-growing businesses & e-commerce');
  const [newBadge, setNewBadge] = useState('New Service');
  const [newFeatures, setNewFeatures] = useState(
    'Free 256-bit SSL Certificate\nDaily Offsite Backups\nDirect NIXI Mumbai Peering\n24/7 Senior NOC Support'
  );

  // Category Management Form State
  const [newCatName, setNewCatName] = useState('');
  const [newCatSlug, setNewCatSlug] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [newCatIcon, setNewCatIcon] = useState('Tag');
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editCatForm, setEditCatForm] = useState<Partial<ServiceCategory>>({});
  const [catSaving, setCatSaving] = useState(false);

  // Fetch plans & categories
  const fetchData = async () => {
    try {
      setLoading(true);
      const [plansRes, catsRes] = await Promise.all([
        fetch('/api/plans'),
        fetch('/api/categories'),
      ]);
      const plansData = await plansRes.json();
      const catsData = await catsRes.json();

      if (plansData.success) {
        setPlans(plansData.plans || []);
      }
      if (catsData.success) {
        setCategories(catsData.categories || []);
        if (catsData.categories?.length > 0 && !newCategory) {
          setNewCategory(catsData.categories[0].slug);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const startEdit = (p: PlanItem) => {
    setEditingId(p.id);
    setEditForm({
      name: p.name,
      category: p.category,
      serviceType: p.serviceType || 'hosting',
      billingInterval: p.billingInterval || 'monthly',
      priceMonthly: p.priceMonthly,
      priceAnnualMonthly: p.priceAnnualMonthly,
      cores: p.cores,
      ram: p.ram,
      storage: p.storage,
      bandwidth: p.bandwidth,
      suitableFor: p.suitableFor || '',
      badge: p.badge || '',
      isActive: p.isActive,
      order: p.order ?? 10,
      featuresText: Array.isArray(p.features) ? p.features.join('\n') : '',
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditForm({});
  };

  const handleSaveEdit = async (id: string) => {
    setSaveLoading(true);
    try {
      const { featuresText, ...rest } = editForm;
      const featureList = (featuresText || '')
        .split('\n')
        .map((f) => f.trim())
        .filter((f) => f.length > 0);

      const res = await fetch('/api/plans', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...rest, features: featureList }),
      });
      if (res.ok) {
        setEditingId(null);
        setEditForm({});
        fetchData();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSaveLoading(false);
    }
  };

  const handleToggleActive = async (p: PlanItem) => {
    try {
      const res = await fetch('/api/plans', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: p.id, isActive: !p.isActive }),
      });
      if (res.ok) {
        fetchData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeletePlan = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to remove "${name}" from the website catalog?`)) return;
    try {
      const res = await fetch(`/api/plans?id=${id}`, { method: 'DELETE' });
      if (res.ok) {
        fetchData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName) return;

    const featureList = newFeatures
      .split('\n')
      .map((f) => f.trim())
      .filter((f) => f.length > 0);

    try {
      const res = await fetch('/api/plans', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newName,
          category: newCategory,
          serviceType: serviceType === 'other_service' ? 'other_service' : 'hosting',
          billingInterval: newBillingInterval,
          priceMonthly: Number(newPriceMonthly),
          priceAnnualMonthly: Number(newPriceAnnual),
          cores: newCores,
          ram: newRam,
          storage: newStorage,
          bandwidth: newBandwidth,
          suitableFor: newSuitableFor,
          badge: newBadge,
          features: featureList,
          isActive: true,
        }),
      });

      if (res.ok) {
        setShowAddModal(false);
        setNewName('');
        fetchData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Category management handlers
  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;

    setCatSaving(true);
    try {
      const res = await fetch('/api/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newCatName.trim(),
          slug: newCatSlug.trim() || newCatName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          description: newCatDesc.trim(),
          icon: newCatIcon,
          order: categories.length + 1,
        }),
      });

      if (res.ok) {
        setNewCatName('');
        setNewCatSlug('');
        setNewCatDesc('');
        fetchData();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setCatSaving(false);
    }
  };

  const handleSaveEditCategory = async (id: string) => {
    setCatSaving(true);
    try {
      const res = await fetch('/api/categories', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...editCatForm }),
      });
      if (res.ok) {
        setEditingCatId(null);
        fetchData();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setCatSaving(false);
    }
  };

  const handleDeleteCategory = async (id: string, name: string) => {
    if (!confirm(`Delete category "${name}"? Existing plans in this category will remain intact.`)) return;
    try {
      const res = await fetch(`/api/categories?id=${id}`, { method: 'DELETE' });
      if (res.ok) {
        fetchData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const filteredPlans = plans.filter((p) => {
    if (filterCategory === 'all') return true;
    return p.category === filterCategory;
  });

  // Render contextual icon for categories / services
  const renderCategoryIcon = (catSlug: string) => {
    switch (catSlug) {
      case 'shared':
      case 'vps':
      case 'dedicated':
        return <Server className="w-4 h-4 text-crimson" />;
      case 'wordpress':
        return <Sparkles className="w-4 h-4 text-blue-600" />;
      case 'cloud':
        return <Layers className="w-4 h-4 text-purple-600" />;
      case 'security':
        return <ShieldCheck className="w-4 h-4 text-emerald-600" />;
      case 'domains':
        return <Globe className="w-4 h-4 text-amber-600" />;
      case 'email':
        return <Mail className="w-4 h-4 text-rose-600" />;
      case 'licenses':
        return <Key className="w-4 h-4 text-indigo-600" />;
      case 'backups':
        return <Archive className="w-4 h-4 text-teal-600" />;
      default:
        return <Tag className="w-4 h-4 text-ink-muted" />;
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-hairline bg-white">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-mono font-semibold text-crimson uppercase tracking-wider">
              Product Catalog &amp; Digital Services
            </span>
          </div>
          <h1 className="font-display font-black text-2xl sm:text-3xl text-ink tracking-tight">
            Services, Tariffs &amp; Categories Manager
          </h1>
          <p className="font-body text-xs text-ink-muted mt-0.5 max-w-2xl">
            Manage web hosting plans, control panel licenses, SSL certificates, email services, domain registrations, and catalog categories.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={fetchData}
            className="btn-outline-hairline text-xs py-2 px-3 flex items-center gap-1.5 bg-white"
            title="Refresh catalog"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          {/* MANAGE CATEGORIES BUTTON */}
          <button
            onClick={() => setShowCategoryModal(true)}
            className="btn-outline-hairline text-xs py-2 px-3.5 flex items-center gap-1.5 bg-white text-ink hover:text-crimson border-hairline font-bold"
          >
            <Settings className="w-4 h-4 text-crimson" />
            <span>Manage Categories ({categories.length})</span>
          </button>

          {/* ADD SERVICE BUTTON */}
          <button
            onClick={() => {
              setServiceType('hosting');
              setShowAddModal(true);
            }}
            className="btn-primary text-xs py-2 px-4 flex items-center gap-1.5 shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>+ Add Service / Addon</span>
          </button>
        </div>
      </div>

      {/* DYNAMIC CATEGORY TABS BAR */}
      <div className="p-3 bg-white border border-hairline rounded-xl flex items-center justify-between gap-3 overflow-x-auto shadow-xs">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          <button
            onClick={() => setFilterCategory('all')}
            className={`px-3 py-1.5 rounded-lg font-mono text-xs whitespace-nowrap transition-colors ${
              filterCategory === 'all'
                ? 'bg-ink text-white font-bold shadow-xs'
                : 'bg-neutral-surface text-ink-muted hover:text-ink border border-hairline'
            }`}
          >
            All Services ({plans.length})
          </button>

          {categories.map((cat) => {
            const count = plans.filter((p) => p.category === cat.slug).length;
            return (
              <button
                key={cat.id || cat.slug}
                onClick={() => setFilterCategory(cat.slug)}
                className={`px-3 py-1.5 rounded-lg font-mono text-xs whitespace-nowrap flex items-center gap-1.5 transition-colors ${
                  filterCategory === cat.slug
                    ? 'bg-crimson text-white font-bold shadow-xs'
                    : 'bg-neutral-surface text-ink-muted hover:text-ink border border-hairline'
                }`}
              >
                <span>{cat.name}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                    filterCategory === cat.slug
                      ? 'bg-white/20 text-white'
                      : 'bg-white text-ink-muted'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <button
          onClick={() => setShowCategoryModal(true)}
          className="text-xs font-mono text-crimson hover:underline shrink-0 hidden lg:flex items-center gap-1 font-bold pl-2"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Category</span>
        </button>
      </div>

      {/* SERVICES CARDS GRID */}
      {filteredPlans.length === 0 ? (
        <div className="p-12 text-center rounded-xl bg-white border border-hairline">
          <Tag className="w-10 h-10 text-ink-muted mx-auto mb-3 opacity-40" />
          <h3 className="font-display font-bold text-base text-ink">No Services in this Category</h3>
          <p className="text-xs text-ink-muted font-body mt-1 max-w-sm mx-auto">
            You haven't added any services under "{filterCategory}" yet. Click below to add a service or license.
          </p>
          <button
            onClick={() => {
              setNewCategory(filterCategory !== 'all' ? filterCategory : categories[0]?.slug || 'shared');
              setShowAddModal(true);
            }}
            className="btn-primary text-xs mt-4 py-2 px-4 inline-flex items-center gap-2"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Service to this Category</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredPlans.map((plan) => {
            const isEditing = editingId === plan.id;
            const isOther = plan.serviceType === 'other_service' || plan.serviceType === 'license' || plan.serviceType === 'addon';

            return (
              <div
                key={plan.id}
                className={`card-clean p-6 bg-white rounded-xl border transition-all flex flex-col justify-between ${
                  isEditing
                    ? 'border-crimson ring-1 ring-crimson/20 shadow-card'
                    : 'border-hairline hover:border-ink/20 shadow-xs'
                } ${!plan.isActive ? 'opacity-60 bg-neutral-surface/40' : ''}`}
              >
                <div>
                  {/* TOP BAR: NAME, CATEGORY & BADGE */}
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="p-1.5 rounded-lg bg-neutral-surface border border-hairline">
                          {renderCategoryIcon(plan.category)}
                        </span>
                        <h3 className="font-display font-black text-lg text-ink">{plan.name}</h3>
                        <span className="font-mono text-[10px] uppercase font-bold text-crimson bg-crimson-tint px-2 py-0.5 rounded">
                          {plan.category}
                        </span>
                        {isOther && (
                          <span className="font-mono text-[10px] uppercase font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded">
                            DIGITAL SERVICE
                          </span>
                        )}
                      </div>
                      {plan.suitableFor && (
                        <p className="text-xs font-body text-ink-muted mt-1.5">{plan.suitableFor}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {/* Active toggle */}
                      <button
                        type="button"
                        onClick={() => handleToggleActive(plan)}
                        className={`p-1.5 rounded-md border text-xs font-mono flex items-center gap-1 transition-colors ${
                          plan.isActive
                            ? 'border-emerald-300 text-emerald-700 bg-emerald-50'
                            : 'border-hairline text-ink-muted bg-neutral-surface'
                        }`}
                        title={plan.isActive ? 'Published on website' : 'Hidden from storefront'}
                      >
                        {plan.isActive ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      </button>

                      <button
                        onClick={() => startEdit(plan)}
                        className="btn-secondary text-xs py-1 px-2.5 flex items-center gap-1"
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>Edit Service</span>
                      </button>

                      <button
                        onClick={() => handleDeletePlan(plan.id, plan.name)}
                        className="p-1.5 rounded text-ink-subtle hover:text-rose-600 hover:bg-rose-50"
                        title="Archive service"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* PRICING CONTROL STRIP */}
                  <div className="p-4 rounded-lg bg-neutral-surface border border-hairline mb-4 font-mono">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-[10px] uppercase text-ink-muted block">
                          {plan.billingInterval === 'one-time' ? 'One-Time Fee' : 'Standard Monthly'}
                        </span>
                        <span className="text-xl font-bold text-ink">
                          ₹{plan.priceMonthly.toLocaleString('en-IN')}
                          <span className="text-xs font-normal text-ink-muted">
                            {plan.billingInterval === 'one-time' ? '' : '/mo'}
                          </span>
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] uppercase text-crimson font-bold block">
                          {plan.billingInterval === 'annual' ? 'Annual Prepaid Rate' : 'Annual Plan Rate'}
                        </span>
                        <span className="text-xl font-bold text-crimson">
                          ₹{plan.priceAnnualMonthly.toLocaleString('en-IN')}
                          <span className="text-xs font-normal text-ink-muted">/mo</span>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* HARDWARE SPECS / SERVICE DELIVERABLES GRID */}
                  <div className="grid grid-cols-2 gap-3 text-xs font-mono mb-4">
                    <div className="p-2.5 rounded bg-neutral-surface/60 border border-hairline">
                      <div className="text-[10px] uppercase text-ink-muted mb-0.5">
                        {isOther ? 'Deliverable / Scope' : 'vCPU Cores'}
                      </div>
                      <strong className="text-ink truncate block">{plan.cores}</strong>
                    </div>

                    <div className="p-2.5 rounded bg-neutral-surface/60 border border-hairline">
                      <div className="text-[10px] uppercase text-ink-muted mb-0.5">
                        {isOther ? 'Encryption / App Spec' : 'RAM Memory'}
                      </div>
                      <strong className="text-ink truncate block">{plan.ram}</strong>
                    </div>

                    <div className="p-2.5 rounded bg-neutral-surface/60 border border-hairline">
                      <div className="text-[10px] uppercase text-ink-muted mb-0.5">
                        {isOther ? 'Capacity / Security' : 'NVMe Storage'}
                      </div>
                      <strong className="text-ink truncate block">{plan.storage}</strong>
                    </div>

                    <div className="p-2.5 rounded bg-neutral-surface/60 border border-hairline">
                      <div className="text-[10px] uppercase text-ink-muted mb-0.5">
                        {isOther ? 'Provisioning SLA' : 'Bandwidth'}
                      </div>
                      <strong className="text-ink truncate block">{plan.bandwidth}</strong>
                    </div>
                  </div>

                  {/* FEATURE BULLETS */}
                  <div className="space-y-1.5 text-xs text-ink-muted font-body">
                    {(plan.features || []).slice(0, 4).map((f, i) => (
                      <div key={i} className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-success shrink-0" />
                        <span className="truncate">{f}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* CARD FOOTER */}
                <div className="pt-3 border-t border-hairline flex items-center justify-between text-[11px] font-mono text-ink-muted mt-4">
                  <span>
                    Badge: <strong className="text-ink">{plan.badge || 'None'}</strong>
                  </span>
                  <span className={plan.isActive ? 'text-emerald-700 font-bold' : 'text-ink-muted'}>
                    {plan.isActive ? '● Live on Storefront' : '○ Draft Hidden'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* MODAL 1: ADD NEW SERVICE / OTHER SERVICE / ADDON */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-ink/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full border border-hairline shadow-2xl overflow-hidden font-body text-xs max-h-[92vh] flex flex-col">
            {/* Header */}
            <div className="p-5 bg-white border-b border-hairline flex items-center justify-between">
              <div>
                <span className="px-2 py-0.5 rounded-md bg-crimson-tint text-crimson font-mono text-[10px] font-bold">
                  CATALOG INVENTORY
                </span>
                <h3 className="font-display font-black text-xl text-ink mt-0.5">
                  Launch New Service or Add-on in Catalog
                </h3>
              </div>
              <button
                onClick={() => setShowAddModal(false)}
                className="p-1.5 rounded-md text-ink-muted hover:text-ink hover:bg-neutral-surface"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateService} className="p-6 overflow-y-auto space-y-5 font-mono">
              {/* SERVICE TYPE SELECTOR (HOSTING VS OTHER SERVICE) */}
              <div>
                <label className="block text-ink font-semibold mb-1.5">
                  Service Classification Type *
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setServiceType('hosting');
                      setNewCores('4 vCPU AMD EPYC');
                      setNewRam('16 GB DDR5');
                      setNewStorage('100 GB NVMe');
                      setNewBandwidth('10 Gbps Redundant');
                    }}
                    className={`p-3 rounded-xl border text-left flex items-center gap-3 transition-colors ${
                      serviceType === 'hosting'
                        ? 'border-crimson bg-crimson-tint/30 text-ink'
                        : 'border-hairline bg-white text-ink-muted hover:border-ink/30'
                    }`}
                  >
                    <Server className={`w-5 h-5 ${serviceType === 'hosting' ? 'text-crimson' : 'text-ink-muted'}`} />
                    <div>
                      <strong className="block text-xs font-bold text-ink">Cloud / Server Hosting</strong>
                      <span className="text-[10px] font-normal text-ink-muted">VPS, Dedicated, Shared, WordPress</span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setServiceType('other_service');
                      setNewCores('Validity: 1 Year / Unlimited Accounts');
                      setNewRam('Type: 256-bit SHA-2 Enterprise');
                      setNewStorage('Cloud Vault / Anycast DNS');
                      setNewBandwidth('Instant Auto-Provisioning');
                    }}
                    className={`p-3 rounded-xl border text-left flex items-center gap-3 transition-colors ${
                      serviceType === 'other_service'
                        ? 'border-crimson bg-crimson-tint/30 text-ink'
                        : 'border-hairline bg-white text-ink-muted hover:border-ink/30'
                    }`}
                  >
                    <Key className={`w-5 h-5 ${serviceType === 'other_service' ? 'text-crimson' : 'text-ink-muted'}`} />
                    <div>
                      <strong className="block text-xs font-bold text-ink">Other Service / Add-on / License</strong>
                      <span className="text-[10px] font-normal text-ink-muted">cPanel, SSL, Domain, Email, Backups</span>
                    </div>
                  </button>
                </div>
              </div>

              {/* NAME & DYNAMIC CATEGORY */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-ink font-semibold mb-1">Service / Product Name *</label>
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder={serviceType === 'hosting' ? 'e.g. Enterprise Bare-Metal Pro' : 'e.g. cPanel 100-Account Server License'}
                    className="w-full h-10 px-3 rounded-lg bg-white border border-hairline text-xs text-ink focus:border-crimson focus:outline-none"
                  />
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="block text-ink font-semibold">Catalog Category *</label>
                    <button
                      type="button"
                      onClick={() => setShowCategoryModal(true)}
                      className="text-[10px] text-crimson hover:underline"
                    >
                      + Manage Categories
                    </button>
                  </div>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg bg-white border border-hairline text-xs text-ink focus:border-crimson focus:outline-none"
                  >
                    {categories.map((c) => (
                      <option key={c.id || c.slug} value={c.slug}>
                        {c.name} ({c.slug})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* PRICING IN INR */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-ink font-semibold mb-1">Monthly Rate (₹ INR) *</label>
                  <input
                    type="number"
                    required
                    value={newPriceMonthly}
                    onChange={(e) => setNewPriceMonthly(Number(e.target.value))}
                    className="w-full h-10 px-3 rounded-lg bg-white border border-hairline text-xs text-ink font-bold focus:border-crimson focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-ink font-semibold mb-1">Annual Rate / mo (₹ INR) *</label>
                  <input
                    type="number"
                    required
                    value={newPriceAnnual}
                    onChange={(e) => setNewPriceAnnual(Number(e.target.value))}
                    className="w-full h-10 px-3 rounded-lg bg-white border border-hairline text-xs text-crimson font-bold focus:border-crimson focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-ink font-semibold mb-1">Billing Interval</label>
                  <select
                    value={newBillingInterval}
                    onChange={(e) => setNewBillingInterval(e.target.value as any)}
                    className="w-full h-10 px-3 rounded-lg bg-white border border-hairline text-xs text-ink focus:border-crimson focus:outline-none"
                  >
                    <option value="monthly">Monthly Recurring</option>
                    <option value="annual">Annual Prepaid</option>
                    <option value="one-time">One-Time Fee</option>
                  </select>
                </div>
              </div>

              {/* DELIVERABLES & SPECS */}
              <div className="p-4 rounded-xl bg-neutral-surface border border-hairline space-y-3">
                <span className="text-[11px] font-bold uppercase tracking-wider text-ink block">
                  {serviceType === 'hosting' ? 'Hardware Server Specifications' : 'Service Deliverables & Key Specs'}
                </span>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-ink-muted text-[11px] mb-1">
                      {serviceType === 'hosting' ? 'vCPU Cores' : 'Deliverable 1 / Capacity'}
                    </label>
                    <input
                      type="text"
                      value={newCores}
                      onChange={(e) => setNewCores(e.target.value)}
                      placeholder={serviceType === 'hosting' ? 'e.g. 4 vCPU AMD EPYC' : 'e.g. Validity: 1 Year / 100 Accounts'}
                      className="w-full h-9 px-3 rounded-md bg-white border border-hairline text-xs text-ink focus:border-crimson focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-ink-muted text-[11px] mb-1">
                      {serviceType === 'hosting' ? 'RAM Memory' : 'Deliverable 2 / Technical Spec'}
                    </label>
                    <input
                      type="text"
                      value={newRam}
                      onChange={(e) => setNewRam(e.target.value)}
                      placeholder={serviceType === 'hosting' ? 'e.g. 16 GB DDR5' : 'e.g. Type: 256-Bit SHA-2 / Dedicated IP'}
                      className="w-full h-9 px-3 rounded-md bg-white border border-hairline text-xs text-ink focus:border-crimson focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-ink-muted text-[11px] mb-1">
                      {serviceType === 'hosting' ? 'NVMe Storage' : 'Deliverable 3 / SLA & Security'}
                    </label>
                    <input
                      type="text"
                      value={newStorage}
                      onChange={(e) => setNewStorage(e.target.value)}
                      placeholder={serviceType === 'hosting' ? 'e.g. 100 GB Gen4 NVMe' : 'e.g. Warranty: $10,000 / Anti-DDoS WAF'}
                      className="w-full h-9 px-3 rounded-md bg-white border border-hairline text-xs text-ink focus:border-crimson focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-ink-muted text-[11px] mb-1">
                      {serviceType === 'hosting' ? 'Bandwidth' : 'Deliverable 4 / Provisioning'}
                    </label>
                    <input
                      type="text"
                      value={newBandwidth}
                      onChange={(e) => setNewBandwidth(e.target.value)}
                      placeholder={serviceType === 'hosting' ? 'e.g. 10 Gbps Redundant' : 'e.g. Instant Issuance (5 Mins)'}
                      className="w-full h-9 px-3 rounded-md bg-white border border-hairline text-xs text-ink focus:border-crimson focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* BADGE & AUDIENCE */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-ink font-semibold mb-1">Promotional Badge</label>
                  <input
                    type="text"
                    value={newBadge}
                    onChange={(e) => setNewBadge(e.target.value)}
                    placeholder="e.g. Popular Addon, Official License"
                    className="w-full h-10 px-3 rounded-lg bg-white border border-hairline text-xs text-ink focus:border-crimson focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-ink font-semibold mb-1">Target Audience</label>
                  <input
                    type="text"
                    value={newSuitableFor}
                    onChange={(e) => setNewSuitableFor(e.target.value)}
                    placeholder="e.g. Web agencies & e-commerce"
                    className="w-full h-10 px-3 rounded-lg bg-white border border-hairline text-xs text-ink focus:border-crimson focus:outline-none"
                  />
                </div>
              </div>

              {/* FEATURES BULLETS */}
              <div>
                <label className="block text-ink font-semibold mb-1">
                  Bullet Features (One per line)
                </label>
                <textarea
                  rows={3}
                  value={newFeatures}
                  onChange={(e) => setNewFeatures(e.target.value)}
                  placeholder="Feature 1&#10;Feature 2&#10;Feature 3"
                  className="w-full p-3 rounded-lg bg-white border border-hairline text-xs text-ink focus:border-crimson focus:outline-none resize-none font-body"
                />
              </div>

              <div className="pt-4 border-t border-hairline flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="btn-outline-hairline text-xs py-2 px-4"
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary text-xs py-2 px-6">
                  Publish to Catalog
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 1B: FULL EDIT SERVICE MODAL */}
      {editingId && (
        <div className="fixed inset-0 z-50 bg-ink/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full border border-hairline shadow-2xl overflow-hidden font-body text-xs max-h-[92vh] flex flex-col">
            <div className="p-5 bg-white border-b border-hairline flex items-center justify-between">
              <div>
                <span className="px-2 py-0.5 rounded-md bg-crimson-tint text-crimson font-mono text-[10px] font-bold">
                  FULL CATALOG EDITOR
                </span>
                <h3 className="font-display font-black text-xl text-ink mt-0.5">
                  Edit Service: {editForm.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={cancelEdit}
                className="p-1.5 rounded-md text-ink-muted hover:text-ink hover:bg-neutral-surface"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSaveEdit(editingId);
              }}
              className="p-6 overflow-y-auto space-y-4 font-mono"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-ink font-semibold mb-1">Service Name *</label>
                  <input
                    type="text"
                    required
                    value={editForm.name || ''}
                    onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-white border border-hairline text-xs text-ink focus:border-crimson focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-ink font-semibold mb-1">Category *</label>
                  <select
                    value={editForm.category || ''}
                    onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-white border border-hairline text-xs text-ink focus:border-crimson focus:outline-none"
                  >
                    {categories.map((c) => (
                      <option key={c.id || c.slug} value={c.slug}>
                        {c.name} ({c.slug})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-ink font-semibold mb-1">Monthly Rate (₹) *</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={editForm.priceMonthly ?? 0}
                    onChange={(e) => setEditForm({ ...editForm, priceMonthly: Number(e.target.value) })}
                    className="w-full h-10 px-3 rounded-lg bg-white border border-hairline text-xs text-ink font-bold focus:border-crimson focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-ink font-semibold mb-1">Annual Rate/mo (₹) *</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={editForm.priceAnnualMonthly ?? 0}
                    onChange={(e) => setEditForm({ ...editForm, priceAnnualMonthly: Number(e.target.value) })}
                    className="w-full h-10 px-3 rounded-lg bg-white border border-hairline text-xs text-crimson font-bold focus:border-crimson focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-ink font-semibold mb-1">Billing Interval</label>
                  <select
                    value={editForm.billingInterval || 'monthly'}
                    onChange={(e) => setEditForm({ ...editForm, billingInterval: e.target.value as any })}
                    className="w-full h-10 px-3 rounded-lg bg-white border border-hairline text-xs text-ink focus:border-crimson focus:outline-none"
                  >
                    <option value="monthly">Monthly Recurring</option>
                    <option value="annual">Annual Prepaid</option>
                    <option value="one-time">One-Time Fee</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-ink font-semibold mb-1">Compute / Deliverable 1</label>
                  <input
                    type="text"
                    value={editForm.cores || ''}
                    onChange={(e) => setEditForm({ ...editForm, cores: e.target.value })}
                    className="w-full h-9 px-3 rounded-md bg-white border border-hairline text-xs text-ink focus:border-crimson focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-ink font-semibold mb-1">RAM / Spec 2</label>
                  <input
                    type="text"
                    value={editForm.ram || ''}
                    onChange={(e) => setEditForm({ ...editForm, ram: e.target.value })}
                    className="w-full h-9 px-3 rounded-md bg-white border border-hairline text-xs text-ink focus:border-crimson focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-ink font-semibold mb-1">Storage / Capacity 3</label>
                  <input
                    type="text"
                    value={editForm.storage || ''}
                    onChange={(e) => setEditForm({ ...editForm, storage: e.target.value })}
                    className="w-full h-9 px-3 rounded-md bg-white border border-hairline text-xs text-ink focus:border-crimson focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-ink font-semibold mb-1">Bandwidth / SLA 4</label>
                  <input
                    type="text"
                    value={editForm.bandwidth || ''}
                    onChange={(e) => setEditForm({ ...editForm, bandwidth: e.target.value })}
                    className="w-full h-9 px-3 rounded-md bg-white border border-hairline text-xs text-ink focus:border-crimson focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-ink font-semibold mb-1">Badge</label>
                  <input
                    type="text"
                    value={editForm.badge || ''}
                    onChange={(e) => setEditForm({ ...editForm, badge: e.target.value })}
                    className="w-full h-9 px-3 rounded-md bg-white border border-hairline text-xs text-ink focus:border-crimson focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-ink font-semibold mb-1">Display Order</label>
                  <input
                    type="number"
                    value={editForm.order ?? 10}
                    onChange={(e) => setEditForm({ ...editForm, order: Number(e.target.value) })}
                    className="w-full h-9 px-3 rounded-md bg-white border border-hairline text-xs text-ink focus:border-crimson focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-ink font-semibold mb-1">Storefront Visibility</label>
                  <select
                    value={editForm.isActive ? 'active' : 'hidden'}
                    onChange={(e) => setEditForm({ ...editForm, isActive: e.target.value === 'active' })}
                    className="w-full h-9 px-3 rounded-md bg-white border border-hairline text-xs text-ink focus:border-crimson focus:outline-none"
                  >
                    <option value="active">Live on Storefront</option>
                    <option value="hidden">Draft / Hidden</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-ink font-semibold mb-1">Target Audience / Description</label>
                <input
                  type="text"
                  value={editForm.suitableFor || ''}
                  onChange={(e) => setEditForm({ ...editForm, suitableFor: e.target.value })}
                  className="w-full h-9 px-3 rounded-md bg-white border border-hairline text-xs text-ink focus:border-crimson focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-ink font-semibold mb-1">Bullet Features (One per line)</label>
                <textarea
                  rows={4}
                  value={editForm.featuresText || ''}
                  onChange={(e) => setEditForm({ ...editForm, featuresText: e.target.value })}
                  className="w-full p-3 rounded-lg bg-white border border-hairline text-xs text-ink focus:border-crimson focus:outline-none font-body"
                />
              </div>

              <div className="pt-4 border-t border-hairline flex items-center justify-end gap-3">
                <button type="button" onClick={cancelEdit} className="btn-outline-hairline text-xs py-2 px-4">
                  Cancel
                </button>
                <button type="submit" disabled={saveLoading} className="btn-primary text-xs py-2 px-6">
                  {saveLoading ? 'Saving Changes...' : 'Save Service Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: MANAGE CATEGORIES MODAL */}
      {showCategoryModal && (
        <div className="fixed inset-0 z-50 bg-ink/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full border border-hairline shadow-2xl overflow-hidden font-body text-xs max-h-[92vh] flex flex-col">
            {/* Header */}
            <div className="p-5 bg-white border-b border-hairline flex items-center justify-between">
              <div>
                <span className="px-2 py-0.5 rounded-md bg-crimson-tint text-crimson font-mono text-[10px] font-bold">
                  TAXONOMY ENGINE
                </span>
                <h3 className="font-display font-black text-xl text-ink mt-0.5">
                  Category Management Hub
                </h3>
                <p className="text-xs text-ink-muted font-body mt-0.5">
                  Create custom service categories (e.g. Licenses, Domains, Email, Backups, DevOps), edit names/slugs, or reorder tabs.
                </p>
              </div>
              <button
                onClick={() => setShowCategoryModal(false)}
                className="p-1.5 rounded-md text-ink-muted hover:text-ink hover:bg-neutral-surface"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-6 font-mono">
              {/* ADD NEW CATEGORY FORM */}
              <form
                onSubmit={handleCreateCategory}
                className="p-4 rounded-xl bg-neutral-surface border border-hairline space-y-3"
              >
                <div className="flex items-center gap-2 font-display font-bold text-sm text-ink pb-1 border-b border-hairline">
                  <FolderPlus className="w-4 h-4 text-crimson" />
                  <span>+ Create New Category</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-ink font-semibold mb-1">Category Name *</label>
                    <input
                      type="text"
                      required
                      value={newCatName}
                      onChange={(e) => {
                        setNewCatName(e.target.value);
                        setNewCatSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
                      }}
                      placeholder="e.g. Managed DevOps"
                      className="w-full h-9 px-3 rounded-md bg-white border border-hairline text-xs text-ink focus:border-crimson focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-ink font-semibold mb-1">Slug / Identifier</label>
                    <input
                      type="text"
                      value={newCatSlug}
                      onChange={(e) => setNewCatSlug(e.target.value)}
                      placeholder="e.g. devops"
                      className="w-full h-9 px-3 rounded-md bg-white border border-hairline text-xs text-ink focus:border-crimson focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-ink font-semibold mb-1">Description</label>
                    <input
                      type="text"
                      value={newCatDesc}
                      onChange={(e) => setNewCatDesc(e.target.value)}
                      placeholder="e.g. 24/7 Server Hardening SLA"
                      className="w-full h-9 px-3 rounded-md bg-white border border-hairline text-xs text-ink focus:border-crimson focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={catSaving}
                    className="btn-primary text-xs py-1.5 px-4 flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{catSaving ? 'Saving...' : 'Add Category'}</span>
                  </button>
                </div>
              </form>

              {/* EXISTING CATEGORIES TABLE */}
              <div className="space-y-2">
                <span className="text-xs font-bold text-ink uppercase tracking-wider block">
                  Existing Categories ({categories.length})
                </span>

                <div className="border border-hairline rounded-xl overflow-hidden bg-white">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-neutral-surface border-b border-hairline text-ink-muted">
                      <tr>
                        <th className="py-2.5 px-3">Icon</th>
                        <th className="py-2.5 px-3">Name</th>
                        <th className="py-2.5 px-3">Slug</th>
                        <th className="py-2.5 px-3">Description</th>
                        <th className="py-2.5 px-3">Products</th>
                        <th className="py-2.5 px-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-hairline">
                      {categories.map((cat) => {
                        const isEditingCat = editingCatId === cat.id;
                        const planCount = plans.filter((p) => p.category === cat.slug).length;

                        return (
                          <tr key={cat.id || cat.slug} className="hover:bg-neutral-surface/40">
                            <td className="py-2.5 px-3">
                              {renderCategoryIcon(cat.slug)}
                            </td>

                            <td className="py-2.5 px-3 font-bold text-ink">
                              {isEditingCat ? (
                                <input
                                  type="text"
                                  value={editCatForm.name || ''}
                                  onChange={(e) => setEditCatForm({ ...editCatForm, name: e.target.value })}
                                  className="px-2 py-1 rounded bg-white border border-hairline text-xs w-36"
                                />
                              ) : (
                                <span>{cat.name}</span>
                              )}
                            </td>

                            <td className="py-2.5 px-3 text-ink-muted">
                              {isEditingCat ? (
                                <input
                                  type="text"
                                  value={editCatForm.slug || ''}
                                  onChange={(e) => setEditCatForm({ ...editCatForm, slug: e.target.value })}
                                  className="px-2 py-1 rounded bg-white border border-hairline text-xs w-28"
                                />
                              ) : (
                                <span className="bg-neutral-surface px-1.5 py-0.5 rounded border border-hairline text-[11px]">
                                  {cat.slug}
                                </span>
                              )}
                            </td>

                            <td className="py-2.5 px-3 text-ink-muted truncate max-w-xs">
                              {isEditingCat ? (
                                <input
                                  type="text"
                                  value={editCatForm.description || ''}
                                  onChange={(e) => setEditCatForm({ ...editCatForm, description: e.target.value })}
                                  className="px-2 py-1 rounded bg-white border border-hairline text-xs w-full"
                                />
                              ) : (
                                <span>{cat.description || '—'}</span>
                              )}
                            </td>

                            <td className="py-2.5 px-3">
                              <span className="px-2 py-0.5 rounded-full bg-neutral-surface text-ink text-[10px] font-bold">
                                {planCount} plans
                              </span>
                            </td>

                            <td className="py-2.5 px-3 text-right">
                              {isEditingCat ? (
                                <div className="flex items-center justify-end gap-1">
                                  <button
                                    onClick={() => handleSaveEditCategory(cat.id)}
                                    className="p-1 rounded bg-emerald-600 text-white"
                                  >
                                    <Check className="w-3 h-3" />
                                  </button>
                                  <button
                                    onClick={() => setEditingCatId(null)}
                                    className="p-1 rounded border border-hairline text-ink-muted"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </div>
                              ) : (
                                <div className="flex items-center justify-end gap-1.5">
                                  <button
                                    onClick={() => {
                                      setEditingCatId(cat.id);
                                      setEditCatForm({ name: cat.name, slug: cat.slug, description: cat.description });
                                    }}
                                    className="p-1 rounded hover:bg-neutral-surface text-ink-muted hover:text-ink"
                                    title="Edit category"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </button>

                                  {!cat.isSystem && (
                                    <button
                                      onClick={() => handleDeleteCategory(cat.id, cat.name)}
                                      className="p-1 rounded hover:bg-rose-50 text-ink-muted hover:text-rose-600"
                                      title="Delete category"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className="p-4 bg-neutral-surface border-t border-hairline flex items-center justify-between">
              <span className="text-[11px] font-mono text-ink-muted">
                Updated categories appear immediately on your storefront.
              </span>
              <button
                type="button"
                onClick={() => setShowCategoryModal(false)}
                className="btn-primary text-xs py-2 px-5"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  Server,
  Building2,
  User, CheckCircle2,
  Clock,
  TrendingUp,
  DollarSign,
  Plus,
  Search,
  RefreshCw,
  Trash2, ShieldCheck, X, Copy,
  Check,
  Package, Inbox,
  AlertCircle, UserPlus,
  PauseCircle,
  PlayCircle, BarChart3
} from 'lucide-react';
import type { ResellerAsset, User as PortalUser } from '@/lib/db';
import { addMonthsToDate } from '@/lib/billing-cycle';

const VENDOR_PRESETS = [
  { name: 'Hetzner Online GmbH (Germany)', dc: 'Falkenstein (FSN1), Germany' },
  { name: 'Amazon Web Services (AWS)', dc: 'Mumbai BOM-1 (ap-south-1), India' },
  { name: 'OVHcloud (France)', dc: 'Gravelines (GRA-1), France' },
  { name: 'Airtel Nxtra Data Centers', dc: 'Manesar / Delhi NCR (DEL-1), India' },
  { name: 'DigitalOcean LLC', dc: 'Singapore (SGP1), Asia-Pacific' },
  { name: 'Leaseweb Netherlands', dc: 'Amsterdam (AMS-01), Netherlands' },
  { name: 'Equinix Data Centers', dc: 'Mumbai / Chennai, India' },
];

export default function ResellerManagerPage() {
  const [assets, setAssets] = useState<ResellerAsset[]>([]);
  const [crmClients, setCrmClients] = useState<any[]>([]);
  const [portalUsers, setPortalUsers] = useState<PortalUser[]>([]);
  const [vendorBreakdown, setVendorBreakdown] = useState<any[]>([]);
  const [customerProfitability, setCustomerProfitability] = useState<any[]>([]);
  const [showAnalyticsPanel, setShowAnalyticsPanel] = useState(true);
  const [summary, setSummary] = useState({
    totalAssets: 0,
    allocatedCount: 0,
    totalCostMonthly: 0,
    allocatedCostMonthly: 0,
    stockHoldingCostMonthly: 0,
    totalRevenueMonthly: 0,
    allocatedProfitMonthly: 0,
    netProfitMonthly: 0,
    marginPercent: 0,
    expiringSoonCount: 0,
    unallocatedCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'expiring_soon' | 'unallocated_stock' | 'suspended'>('all');
  const [vendorFilter, setVendorFilter] = useState('all');

  // Modals state
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [createMode, setCreateMode] = useState<'stock' | 'assign'>('stock');
  const [renewModalAsset, setRenewModalAsset] = useState<ResellerAsset | null>(null);
  const [assignModalAsset, setAssignModalAsset] = useState<ResellerAsset | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [assignForm, setAssignForm] = useState({
    userId: '',
    clientName: '',
    clientEmail: '',
    clientCompany: '',
    domain: '',
    node: 'Mumbai BOM-1',
    clientSellingPriceINR: '',
    clientBillingCycle: 'monthly' as ResellerAsset['clientBillingCycle'],
    clientDurationMonths: 1,
    allocationDate: new Date().toISOString().split('T')[0],
    serviceExpiryDate: '',
    rootPassword: '',
    provisionCustomerService: true,
    notes: '',
  });

  // Form states for Create Asset
  const [formData, setFormData] = useState({
    serviceName: '',
    category: 'dedicated' as ResellerAsset['category'],
    vendorName: VENDOR_PRESETS[0].name,
    vendorOrderId: '',
    vendorCostINR: '',
    vendorBillingCycle: 'monthly' as ResellerAsset['vendorBillingCycle'],
    vendorPurchaseDate: new Date().toISOString().split('T')[0],
    vendorRenewalDate: '',
    serverIpOrHost: '',
    datacenterLocation: VENDOR_PRESETS[0].dc,
    cpu: '',
    ram: '',
    storage: '',
    bandwidth: '',
    os: '',
    userId: '',
    domain: '',
    clientId: '',
    clientName: '',
    clientEmail: '',
    clientCompany: '',
    clientSellingPriceINR: '',
    clientBillingCycle: 'monthly' as ResellerAsset['clientBillingCycle'],
    clientDurationMonths: 6,
    allocationDate: new Date().toISOString().split('T')[0],
    serviceExpiryDate: '',
    autoRenew: true,
    provisionCustomerService: true,
    notes: '',
  });

  const [renewMonths, setRenewMonths] = useState(1);
  const [submitting, setSubmitting] = useState(false);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 4000);
  };

  // Fetch initial data
  const fetchData = async () => {
    setLoading(true);
    try {
      const [resellerRes, crmRes, usersRes] = await Promise.all([
        fetch('/api/reseller'),
        fetch('/api/crm/clients'),
        fetch('/api/users'),
      ]);
      const [resellerData, crmData, usersData] = await Promise.all([
        resellerRes.json(),
        crmRes.json(),
        usersRes.json(),
      ]);
      if (resellerData.success) {
        setAssets(resellerData.assets || []);
        if (resellerData.summary) setSummary(resellerData.summary);
        if (resellerData.vendorBreakdown) setVendorBreakdown(resellerData.vendorBreakdown);
        if (resellerData.customerProfitability) setCustomerProfitability(resellerData.customerProfitability);
      }
      if (crmData.clients) {
        setCrmClients(crmData.clients || []);
      }
      if (usersData.success && Array.isArray(usersData.users)) {
        setPortalUsers(usersData.users.filter((u: PortalUser) => u.role === 'client'));
      }
    } catch (err) {
      console.error('Error fetching reseller data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Copy helper
  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Client dropdown change in Create Modal
  const handleSelectCrmClient = (clientId: string) => {
    if (!clientId) {
      setFormData((prev) => ({
        ...prev,
        clientId: '',
        clientName: '',
        clientEmail: '',
        clientCompany: '',
      }));
      return;
    }
    const client = crmClients.find((c) => c.id === clientId);
    if (client) {
      setFormData((prev) => ({
        ...prev,
        clientId: client.id,
        clientName: client.name,
        clientEmail: client.email,
        clientCompany: client.company,
      }));
    }
  };

  // Calculate Days Remaining
  const getDaysRemaining = (expiryDateStr?: string) => {
    if (!expiryDateStr) return null;
    const expiry = new Date(expiryDateStr).getTime();
    const now = Date.now();
    return Math.ceil((expiry - now) / (1000 * 60 * 60 * 24));
  };

  // Live modal math
  const modalProfit = useMemo(() => {
    const cost = Number(formData.vendorCostINR) || 0;
    const sell = Number(formData.clientSellingPriceINR) || 0;
    const profit = sell - cost;
    const margin = sell > 0 ? Math.round((profit / sell) * 100) : 0;
    const totalContract = sell * (Number(formData.clientDurationMonths) || 1);
    return { cost, sell, profit, margin, totalContract };
  }, [formData.vendorCostINR, formData.clientSellingPriceINR, formData.clientDurationMonths]);

  // Handle Create Submit
  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.serviceName.trim() || !formData.vendorName.trim() || !formData.vendorCostINR) {
      alert('Please fill in Service Name, Vendor Name, and Vendor Cost');
      return;
    }

    const saveToStockOnly = createMode === 'stock';
    setSubmitting(true);
    try {
      const res = await fetch('/api/reseller', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          saveToStockOnly,
          serviceName: formData.serviceName,
          category: formData.category,
          vendorName: formData.vendorName,
          vendorOrderId: formData.vendorOrderId,
          vendorCostINR: Number(formData.vendorCostINR),
          vendorBillingCycle: formData.vendorBillingCycle,
          vendorPurchaseDate: formData.vendorPurchaseDate,
          vendorRenewalDate: formData.vendorRenewalDate || formData.serviceExpiryDate,
          serverIpOrHost: formData.serverIpOrHost,
          datacenterLocation: formData.datacenterLocation,
          specs: {
            cpu: formData.cpu,
            ram: formData.ram,
            storage: formData.storage,
            bandwidth: formData.bandwidth,
            os: formData.os,
          },
          userId: saveToStockOnly ? undefined : formData.userId || undefined,
          domain: saveToStockOnly ? undefined : formData.domain.trim(),
          provisionCustomerService: !saveToStockOnly && formData.provisionCustomerService,
          clientId: saveToStockOnly ? undefined : formData.clientId || undefined,
          clientName: saveToStockOnly ? 'Unallocated Inventory' : formData.clientName.trim() || 'Unallocated Inventory',
          clientEmail: saveToStockOnly ? '' : formData.clientEmail.trim(),
          clientCompany: saveToStockOnly ? '' : formData.clientCompany.trim(),
          clientSellingPriceINR: saveToStockOnly ? 0 : Number(formData.clientSellingPriceINR) || 0,
          clientBillingCycle: formData.clientBillingCycle,
          clientDurationMonths: Number(formData.clientDurationMonths) || 1,
          allocationDate: formData.allocationDate,
          serviceExpiryDate: formData.serviceExpiryDate,
          autoRenew: formData.autoRenew,
          notes: formData.notes,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setIsCreateModalOpen(false);
        showToast(
          saveToStockOnly
            ? `Saved "${formData.serviceName}" to Vendor Inventory Pool!`
            : `Procured "${formData.serviceName}" & assigned to ${formData.clientName || 'Customer'}!`
        );
        setFormData({
          serviceName: '',
          category: 'dedicated',
          vendorName: VENDOR_PRESETS[0].name,
          vendorOrderId: '',
          vendorCostINR: '',
          vendorBillingCycle: 'monthly',
          vendorPurchaseDate: new Date().toISOString().split('T')[0],
          vendorRenewalDate: '',
          serverIpOrHost: '',
          datacenterLocation: VENDOR_PRESETS[0].dc,
          cpu: '',
          ram: '',
          storage: '',
          bandwidth: '',
          os: '',
          userId: '',
          domain: '',
          clientId: '',
          clientName: '',
          clientEmail: '',
          clientCompany: '',
          clientSellingPriceINR: '',
          clientBillingCycle: 'monthly',
          clientDurationMonths: 6,
          allocationDate: new Date().toISOString().split('T')[0],
          serviceExpiryDate: '',
          autoRenew: true,
          provisionCustomerService: true,
          notes: '',
        });
        fetchData();
      } else {
        alert(data.error || 'Failed to create asset');
      }
    } catch (err: any) {
      alert('Error: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenAssignModal = (asset: ResellerAsset) => {
    const today = new Date().toISOString().split('T')[0];
    const suggestedPrice = Math.max(asset.clientSellingPriceINR || 0, Math.round((asset.vendorCostINR || 1000) * 1.4));
    setAssignForm({
      userId: '',
      clientName: '',
      clientEmail: '',
      clientCompany: '',
      domain: '',
      node: asset.datacenterLocation || 'Mumbai BOM-1',
      clientSellingPriceINR: String(suggestedPrice),
      clientBillingCycle: 'monthly',
      clientDurationMonths: 1,
      allocationDate: today,
      serviceExpiryDate: addMonthsToDate(today, 1),
      rootPassword: '',
      provisionCustomerService: true,
      notes: asset.notes || '',
    });
    setAssignModalAsset(asset);
  };

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignModalAsset) return;
    if (!assignForm.userId && !assignForm.clientName.trim()) {
      alert('Please select a customer or enter client name.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/reseller', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: assignModalAsset.id,
          action: 'assign',
          userId: assignForm.userId || undefined,
          clientName: assignForm.clientName.trim(),
          clientEmail: assignForm.clientEmail.trim(),
          clientCompany: assignForm.clientCompany.trim(),
          domain: assignForm.domain.trim(),
          node: assignForm.node,
          clientSellingPriceINR: Number(assignForm.clientSellingPriceINR) || 0,
          clientBillingCycle: assignForm.clientBillingCycle,
          clientDurationMonths: Number(assignForm.clientDurationMonths) || 1,
          allocationDate: assignForm.allocationDate,
          serviceExpiryDate: assignForm.serviceExpiryDate,
          rootPassword: assignForm.rootPassword,
          provisionCustomerService: assignForm.provisionCustomerService,
          notes: assignForm.notes,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setAssignModalAsset(null);
        showToast(`Assigned ${assignModalAsset.serviceName} to ${data.asset?.clientName || 'Customer'}!`);
        fetchData();
      } else {
        alert(data.error || 'Failed to assign vendor asset');
      }
    } catch (err: any) {
      alert('Error: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleLifecycleAssetAction = async (
    asset: ResellerAsset,
    action: 'suspend' | 'cancel' | 'reactivate'
  ) => {
    try {
      const res = await fetch('/api/reseller', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: asset.id, action }),
      });
      const data = await res.json();
      showToast(res.ok ? `${asset.serviceName} status updated (${action}).` : data.error || 'The status could not be changed.');
      if (res.ok) fetchData();
    } catch (err) {
      console.error(err);
    }
  };

  // Handle Quick Renew
  const handleRenewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renewModalAsset) return;

    setSubmitting(true);
    try {
      const res = await fetch('/api/reseller', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: renewModalAsset.id,
          action: 'renew',
          months: renewMonths,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setRenewModalAsset(null);
        fetchData();
      } else {
        alert(data.error || 'Failed to renew asset');
      }
    } catch (err: any) {
      alert('Error: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Release to Stock
  const handleRelease = async (asset: ResellerAsset) => {
    if (!confirm(`Are you sure you want to release "${asset.serviceName}" back to Available Stock inventory? The customer's service will be cancelled.`)) {
      return;
    }
    try {
      const res = await fetch('/api/reseller', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: asset.id,
          action: 'release',
        }),
      });
      if (res.ok) fetchData();
      else showToast((await res.json()).error || 'The item could not be released.');
    } catch (err) {
      console.error(err);
    }
  };

  // Handle Delete
  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Permanently delete third-party asset "${name}" (${id})?`)) {
      return;
    }
    try {
      const res = await fetch(`/api/reseller?id=${id}`, {
        method: 'DELETE',
      });
      if (res.ok) fetchData();
      else showToast((await res.json()).error || 'The item could not be deleted.');
    } catch (err) {
      console.error(err);
    }
  };

  // Toggle Auto-renew
  const handleToggleAutoRenew = async (id: string) => {
    try {
      await fetch('/api/reseller', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id,
          action: 'toggle_autorenew',
        }),
      });
      fetchData();
    } catch (err) {
      console.error(err);
    }
  };

  // Unique list of vendors for filter
  const vendorsList = useMemo(() => {
    const set = new Set<string>();
    assets.forEach((a) => {
      if (a.vendorName) set.add(a.vendorName);
    });
    return Array.from(set);
  }, [assets]);

  // Filtered Assets
  const filteredAssets = useMemo(() => {
    return assets.filter((asset) => {
      // Status filter
      if (statusFilter !== 'all' && asset.status !== statusFilter) return false;

      // Vendor filter
      if (vendorFilter !== 'all' && asset.vendorName !== vendorFilter) return false;

      // Search term
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const matchName = asset.serviceName.toLowerCase().includes(q);
        const matchVendor = asset.vendorName.toLowerCase().includes(q);
        const matchClient = (asset.clientName || '').toLowerCase().includes(q);
        const matchCompany = (asset.clientCompany || '').toLowerCase().includes(q);
        const matchIp = (asset.serverIpOrHost || '').toLowerCase().includes(q);
        const matchId = asset.id.toLowerCase().includes(q);
        return matchName || matchVendor || matchClient || matchCompany || matchIp || matchId;
      }

      return true;
    });
  }, [assets, statusFilter, vendorFilter, searchTerm]);

  return (
    <div className="space-y-6">
      {toastMsg && (
        <div className="fixed bottom-6 right-6 z-50 bg-ink text-white font-mono text-xs px-4 py-3 rounded-xl shadow-lg border border-hairline flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* HEADER SECTION */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-6 border-b border-hairline bg-white">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-crimson-tint text-crimson font-mono text-[11px] font-bold tracking-wide">
              <ShieldCheck className="w-3.5 h-3.5" />
              THIRD-PARTY PROCUREMENT &amp; RESALE DESK
            </span>
          </div>
          <h1 className="text-2xl font-display font-black text-ink">
            Vendor Inventory &amp; Client Resale Manager
          </h1>
          <p className="text-xs text-ink-muted font-body max-w-2xl mt-0.5">
            Save upstream vendor services separately in Inventory Stock, assign saved vendor nodes to customers anytime, and track Cost vs Selling Price, stock holding cost, and net profit margins.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowAnalyticsPanel((prev) => !prev)}
            className="btn-outline-hairline text-xs flex items-center gap-1.5 py-2 px-3"
          >
            <BarChart3 className="w-3.5 h-3.5 text-crimson" />
            <span>{showAnalyticsPanel ? 'Hide Analytics' : 'Show Analytics'}</span>
          </button>

          <button
            onClick={fetchData}
            className="btn-outline-hairline text-xs flex items-center gap-1.5 py-2 px-3"
            title="Refresh from database"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Sync</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setCreateMode('stock');
              setIsCreateModalOpen(true);
            }}
            className="btn-secondary text-xs flex items-center gap-1.5 py-2 px-3.5 border-amber-300 bg-amber-50/70 text-amber-900 hover:bg-amber-100"
          >
            <Inbox className="w-4 h-4 text-amber-700" />
            <span>+ Save Vendor Service (Stock)</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setCreateMode('assign');
              setIsCreateModalOpen(true);
            }}
            className="btn-primary text-xs flex items-center gap-2 py-2 px-4 shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>+ Procure &amp; Assign Customer</span>
          </button>
        </div>
      </div>

      {/* EXECUTIVE FINANCIAL KPI BAR */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3.5">
        {/* KPI 1: Sourced Assets */}
        <div className="p-4 rounded-xl bg-white border border-hairline shadow-xs">
          <div className="flex items-center justify-between text-ink-muted mb-1.5">
            <span className="text-[11px] font-mono uppercase tracking-wider font-semibold">Total Sourced Assets</span>
            <Package className="w-4 h-4 text-ink-muted" />
          </div>
          <div className="text-2xl font-display font-black text-ink">
            {summary.totalAssets}
          </div>
          <div className="text-[11px] font-mono text-ink-muted mt-1 flex items-center gap-1">
            <span className="text-emerald-600 font-bold">{summary.totalAssets - summary.unallocatedCount} Allocated</span>
            <span>•</span>
            <span className="text-amber-600">{summary.unallocatedCount} in Stock</span>
          </div>
        </div>

        {/* KPI 2: Monthly Procurement Cost */}
        <div className="p-4 rounded-xl bg-white border border-hairline shadow-xs">
          <div className="flex items-center justify-between text-ink-muted mb-1.5">
            <span className="text-[11px] font-mono uppercase tracking-wider font-semibold">Vendor Cost (CP)</span>
            <Building2 className="w-4 h-4 text-ink-muted" />
          </div>
          <div className="text-2xl font-display font-black text-ink">
            ₹{summary.totalCostMonthly.toLocaleString('en-IN')}
            <span className="text-xs font-mono font-normal text-ink-muted">/mo</span>
          </div>
          <div className="text-[11px] font-mono text-ink-muted mt-1">
            Across {vendorsList.length || 1} upstream vendors
          </div>
        </div>

        {/* KPI 3: Monthly Client Resale Revenue */}
        <div className="p-4 rounded-xl bg-white border border-hairline shadow-xs">
          <div className="flex items-center justify-between text-ink-muted mb-1.5">
            <span className="text-[11px] font-mono uppercase tracking-wider font-semibold">Client Resale (SP)</span>
            <DollarSign className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-display font-black text-ink">
            ₹{summary.totalRevenueMonthly.toLocaleString('en-IN')}
            <span className="text-xs font-mono font-normal text-ink-muted">/mo</span>
          </div>
          <div className="text-[11px] font-mono text-emerald-600 font-semibold mt-1">
            Active billed subscriptions
          </div>
        </div>

        {/* KPI 4: Net Monthly Profit & Margin */}
        <div className={`p-4 rounded-xl border shadow-xs ${summary.netProfitMonthly >= 0 ? 'bg-emerald-50/70 border-emerald-200/80' : 'bg-rose-50/70 border-rose-200'}`}>
          <div className={`flex items-center justify-between mb-1.5 ${summary.netProfitMonthly >= 0 ? 'text-emerald-800' : 'text-rose-800'}`}>
            <span className="text-[11px] font-mono uppercase tracking-wider font-bold">Net Profit (After Stock)</span>
            <TrendingUp className="w-4 h-4" />
          </div>
          <div className={`text-2xl font-display font-black ${summary.netProfitMonthly >= 0 ? 'text-emerald-900' : 'text-rose-900'}`}>
            {summary.netProfitMonthly >= 0 ? '+' : '-'}₹{Math.abs(summary.netProfitMonthly).toLocaleString('en-IN')}
            <span className="text-xs font-mono font-normal opacity-75">/mo</span>
          </div>
          <div className="text-[11px] font-mono font-bold mt-1 text-ink-muted">
            {summary.marginPercent}% Margin • Stock Hold: ₹{summary.stockHoldingCostMonthly.toLocaleString('en-IN')}/mo
          </div>
        </div>

        {/* KPI 5: Expiry Attention Alert */}
        <div
          className={`p-4 rounded-xl border shadow-xs ${summary.expiringSoonCount > 0
            ? 'bg-rose-50 border-rose-300'
            : 'bg-white border-hairline'
            }`}
        >
          <div className="flex items-center justify-between mb-1.5">
            <span
              className={`text-[11px] font-mono uppercase tracking-wider font-bold ${summary.expiringSoonCount > 0 ? 'text-rose-700' : 'text-ink-muted'
                }`}
            >
              Expiring Soon Alert
            </span>
            <Clock
              className={`w-4 h-4 ${summary.expiringSoonCount > 0 ? 'text-rose-600 animate-pulse' : 'text-ink-muted'
                }`}
            />
          </div>
          <div
            className={`text-2xl font-display font-black ${summary.expiringSoonCount > 0 ? 'text-rose-700' : 'text-ink'
              }`}
          >
            {summary.expiringSoonCount}
          </div>
          <div
            className={`text-[11px] font-mono mt-1 ${summary.expiringSoonCount > 0 ? 'text-rose-700 font-bold' : 'text-ink-muted'
              }`}
          >
            {summary.expiringSoonCount > 0
              ? 'Urgent: Action required < 7 days'
              : 'All active leases in healthy state'}
          </div>
        </div>
      </div>

      {/* VENDOR & PROFIT ANALYTICS PANEL */}
      {showAnalyticsPanel && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 p-5 rounded-xl bg-white border border-hairline shadow-xs">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-hairline">
              <div>
                <h2 className="font-display font-bold text-base text-ink flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-crimson" />
                  <span>Vendor-Wise Cost, Resale &amp; Profit Analytics</span>
                </h2>
                <p className="text-[11px] font-mono text-ink-muted">
                  Monthly calculation across allocated services and unallocated vendor inventory stock.
                </p>
              </div>
              <span className="font-mono text-[11px] font-bold px-2.5 py-1 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                Allocated Profit: ₹{summary.allocatedProfitMonthly.toLocaleString('en-IN')}/mo
              </span>
            </div>

            {vendorBreakdown.length === 0 ? (
              <div className="py-6 text-center font-mono text-xs text-ink-muted">
                Add vendor services to view per-vendor cost &amp; profit calculations.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left font-mono text-xs">
                  <thead>
                    <tr className="text-[10px] uppercase text-ink-muted border-b border-hairline">
                      <th className="py-2 pr-3">Vendor</th>
                      <th className="py-2 px-2">Units (Stock / Assigned)</th>
                      <th className="py-2 px-2">Vendor Cost</th>
                      <th className="py-2 px-2">Customer Billing</th>
                      <th className="py-2 pl-2 text-right">Net Profit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline">
                    {vendorBreakdown.map((v) => (
                      <tr key={v.vendorName} className="hover:bg-neutral-surface/50">
                        <td className="py-2.5 pr-3 font-display font-bold text-ink">{v.vendorName}</td>
                        <td className="py-2.5 px-2 text-ink-muted">
                          <span className="font-bold text-ink">{v.totalUnits}</span>{' '}
                          (<span className="text-amber-700">{v.inStockUnits} Stock</span> /{' '}
                          <span className="text-emerald-700">{v.allocatedUnits} Assigned</span>)
                        </td>
                        <td className="py-2.5 px-2 text-ink whitespace-nowrap">₹{v.monthlyCost.toLocaleString('en-IN')}/mo</td>
                        <td className="py-2.5 px-2 text-crimson font-semibold whitespace-nowrap">₹{v.monthlyRevenue.toLocaleString('en-IN')}/mo</td>
                        <td className="py-2.5 pl-2 text-right font-bold whitespace-nowrap">
                          <span className={v.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'}>
                            {v.netProfit >= 0 ? '+' : '-'}₹{Math.abs(v.netProfit).toLocaleString('en-IN')}/mo
                          </span>
                          <span className="text-[10px] text-ink-muted ml-1">({v.marginPercent}%)</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="p-5 rounded-xl bg-white border border-hairline shadow-xs">
            <div className="pb-3 mb-3 border-b border-hairline">
              <h2 className="font-display font-bold text-base text-ink flex items-center gap-2">
                <User className="w-4 h-4 text-crimson" />
                <span>Customer Margin Summary</span>
              </h2>
              <p className="text-[11px] font-mono text-ink-muted">
                Net monthly return per assigned customer
              </p>
            </div>
            {customerProfitability.length === 0 ? (
              <div className="py-6 text-center font-mono text-xs text-ink-muted">
                Assign vendor services to customers to track customer-level profit.
              </div>
            ) : (
              <div className="space-y-2.5 font-mono text-xs">
                {customerProfitability.slice(0, 5).map((c) => (
                  <div key={c.clientName} className="p-2.5 rounded-lg bg-neutral-surface border border-hairline flex items-center justify-between">
                    <div>
                      <div className="font-display font-bold text-ink">{c.clientName}</div>
                      <div className="text-[10px] text-ink-muted">
                        {c.serviceCount} svc • Cost ₹{c.vendorCost.toLocaleString('en-IN')}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-emerald-700">
                        {c.netProfit >= 0 ? '+' : '-'}₹{Math.abs(c.netProfit).toLocaleString('en-IN')}/mo
                      </div>
                      <div className="text-[10px] text-ink-muted">
                        Bill ₹{c.monthlyRevenue.toLocaleString('en-IN')}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* FILTER & SEARCH CONTROLS */}
      <div className="p-3.5 bg-neutral-surface border border-hairline rounded-xl flex flex-col md:flex-row items-center justify-between gap-3">
        {/* Status Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto">
          <button
            onClick={() => setStatusFilter('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-display font-bold transition-colors ${statusFilter === 'all'
              ? 'bg-ink text-white shadow-xs'
              : 'bg-white text-ink-muted hover:text-ink border border-hairline'
              }`}
          >
            All Assets ({assets.length})
          </button>

          <button
            onClick={() => setStatusFilter('active')}
            className={`px-3 py-1.5 rounded-lg text-xs font-display font-bold transition-colors ${statusFilter === 'active'
              ? 'bg-emerald-700 text-white shadow-xs'
              : 'bg-white text-ink-muted hover:text-ink border border-hairline'
              }`}
          >
            Active ({assets.filter((a) => a.status === 'active').length})
          </button>

          <button
            onClick={() => setStatusFilter('expiring_soon')}
            className={`px-3 py-1.5 rounded-lg text-xs font-display font-bold transition-colors flex items-center gap-1.5 ${statusFilter === 'expiring_soon'
              ? 'bg-rose-600 text-white shadow-xs'
              : 'bg-white text-rose-700 hover:text-rose-800 border border-hairline'
              }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
            <span>Expiring Soon ({assets.filter((a) => a.status === 'expiring_soon').length})</span>
          </button>

          <button
            onClick={() => setStatusFilter('unallocated_stock')}
            className={`px-3 py-1.5 rounded-lg text-xs font-display font-bold transition-colors ${statusFilter === 'unallocated_stock'
              ? 'bg-amber-600 text-white shadow-xs'
              : 'bg-white text-amber-700 hover:text-amber-800 border border-hairline'
              }`}
          >
            In-Stock Inventory ({assets.filter((a) => a.status === 'unallocated_stock').length})
          </button>
        </div>

        {/* Search & Vendor Filter */}
        <div className="flex items-center gap-2 w-full md:w-auto">
          {/* Vendor Filter Dropdown */}
          <select
            value={vendorFilter}
            onChange={(e) => setVendorFilter(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-white border border-hairline text-xs font-mono text-ink focus:outline-none focus:border-crimson"
          >
            <option value="all">All Vendors</option>
            {vendorsList.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>

          {/* Search bar */}
          <div className="relative flex-1 md:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search IP, server, client..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-white border border-hairline text-xs font-mono text-ink placeholder:text-ink-muted/60 focus:outline-none focus:border-crimson"
            />
          </div>
        </div>
      </div>

      {/* ASSET CARDS LIST */}
      {filteredAssets.length === 0 ? (
        <div className="p-12 text-center rounded-xl bg-white border border-hairline">
          <Package className="w-10 h-10 text-ink-muted mx-auto mb-3 opacity-40" />
          <h3 className="font-display font-bold text-base text-ink">No Sourced Assets Found</h3>
          <p className="text-xs text-ink-muted font-body mt-1 max-w-sm mx-auto">
            {searchTerm || statusFilter !== 'all' || vendorFilter !== 'all'
              ? 'No assets match your active search filters.'
              : 'You have not procured any third-party servers yet. Click below to add your first asset.'}
          </p>
          <button
            onClick={() => setIsCreateModalOpen(true)}
            className="btn-primary text-xs mt-4 py-2 px-4 inline-flex items-center gap-2"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Procure & Assign Asset</span>
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredAssets.map((asset) => {
            const cost = asset.vendorCostINR || 0;
            const sell = asset.clientSellingPriceINR || 0;
            const profit = sell - cost;
            const margin = sell > 0 ? Math.round((profit / sell) * 100) : 0;
            const daysLeft = getDaysRemaining(asset.serviceExpiryDate);
            const isUnallocated = asset.status === 'unallocated_stock';
            const isExpiringSoon = asset.status === 'expiring_soon' || (daysLeft !== null && daysLeft <= 7 && daysLeft > 0);
            const isExpired = asset.status === 'expired' || (daysLeft !== null && daysLeft <= 0);

            return (
              <div
                key={asset.id}
                className={`rounded-xl border bg-white shadow-xs transition-all hover:shadow-md ${isExpiringSoon
                  ? 'border-rose-300 ring-1 ring-rose-200'
                  : isUnallocated
                    ? 'border-amber-200'
                    : 'border-hairline'
                  }`}
              >
                {/* CARD HEADER */}
                <div className="p-4 border-b border-hairline flex flex-col md:flex-row md:items-center md:justify-between gap-3 bg-neutral-surface/40">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="px-2 py-0.5 rounded-md bg-white border border-hairline font-mono text-[11px] font-bold text-ink">
                      {asset.id}
                    </span>
                    <span className="font-display font-black text-base text-ink">
                      {asset.serviceName}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-crimson-tint text-crimson font-mono text-[10px] font-bold uppercase">
                      {asset.category}
                    </span>

                    {/* IP Badge */}
                    {asset.serverIpOrHost && (
                      <button
                        onClick={() => handleCopy(asset.serverIpOrHost || '', asset.id + '_ip')}
                        className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-white border border-hairline font-mono text-[11px] text-ink hover:border-crimson transition-colors"
                        title="Click to copy IP"
                      >
                        <Server className="w-3 h-3 text-crimson" />
                        <span>{asset.serverIpOrHost}</span>
                        {copiedId === asset.id + '_ip' ? (
                          <Check className="w-3 h-3 text-emerald-600" />
                        ) : (
                          <Copy className="w-3 h-3 text-ink-muted" />
                        )}
                      </button>
                    )}
                  </div>

                  {/* Status & Expiry Banner */}
                  <div className="flex items-center gap-2 shrink-0">
                    {isUnallocated ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-xs font-mono font-bold">
                        <Inbox className="w-3.5 h-3.5 text-amber-600" />
                        In-Stock Inventory (Unallocated)
                      </span>
                    ) : asset.status === 'suspended' || asset.status === 'cancelled' ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-neutral-surface text-ink border border-hairline text-xs font-mono font-bold capitalize">
                        {asset.status}
                      </span>
                    ) : isExpired ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 border border-rose-300 text-xs font-mono font-bold">
                        <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
                        Expired {daysLeft !== null ? Math.abs(daysLeft) : 0} days ago
                      </span>
                    ) : isExpiringSoon ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 border border-rose-300 text-xs font-mono font-bold animate-pulse">
                        <Clock className="w-3.5 h-3.5 text-rose-600" />
                        Expiring Soon: {daysLeft} Days Left!
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-mono font-bold">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        Active • {daysLeft !== null ? `${daysLeft} days left` : 'Healthy'}
                      </span>
                    )}

                    {/* Auto-renew pill */}
                    <button
                      onClick={() => handleToggleAutoRenew(asset.id)}
                      className={`text-[10px] font-mono px-2 py-0.5 rounded-md border transition-colors ${asset.autoRenew
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-800 font-bold'
                        : 'bg-neutral-surface border-hairline text-ink-muted'
                        }`}
                      title="Toggle Auto-renew"
                    >
                      Vendor auto-renew: {asset.autoRenew ? 'ON' : 'OFF'}
                    </button>
                  </div>
                </div>

                {/* 3-COLUMN BENTO GRID */}
                <div className="p-5 grid grid-cols-1 md:grid-cols-3 gap-5">
                  {/* COL 1: UPSTREAM SOURCING (KISSE LIYA) */}
                  <div className="p-3.5 rounded-lg bg-neutral-surface/60 border border-hairline space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-ink-muted flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5 text-crimson" />
                        <span>Upstream Vendor (Sourced From)</span>
                      </div>
                      <span className="text-[10px] font-mono text-ink-muted">
                        Cost Price (CP)
                      </span>
                    </div>

                    <div className="font-display font-bold text-sm text-ink truncate">
                      {asset.vendorName}
                    </div>

                    <div className="flex items-baseline justify-between pt-1 border-t border-hairline">
                      <span className="text-xs font-mono text-ink-muted">Procurement Cost:</span>
                      <span className="font-mono font-bold text-base text-ink">
                        ₹{asset.vendorCostINR.toLocaleString('en-IN')}
                        <span className="text-xs text-ink-muted font-normal">/{asset.vendorBillingCycle}</span>
                      </span>
                    </div>

                    <div className="space-y-1 pt-1 text-[11px] font-mono text-ink-muted">
                      <div className="flex justify-between">
                        <span>Contract / Order:</span>
                        <span className="text-ink font-semibold">{asset.vendorOrderId || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Location:</span>
                        <span className="text-ink truncate max-w-[150px]">{asset.datacenterLocation}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Vendor Renewal:</span>
                        <span className="text-ink font-semibold">{asset.vendorRenewalDate || 'N/A'}</span>
                      </div>
                    </div>
                  </div>

                  {/* COL 2: CLIENT ALLOCATION (KISKO DIYA & KITNE TIME KE LIYE) */}
                  <div className="p-3.5 rounded-lg bg-neutral-surface/60 border border-hairline space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-ink-muted flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5 text-crimson" />
                        <span>Client Allocation & Lease</span>
                      </div>
                      <span className="text-[10px] font-mono text-ink-muted">
                        Selling Price (SP)
                      </span>
                    </div>

                    {isUnallocated ? (
                      <div className="p-3 text-center border border-dashed border-amber-300 rounded-md bg-white space-y-2">
                        <div>
                          <p className="text-xs font-display font-bold text-ink">Saved in Vendor Inventory Stock</p>
                          <p className="text-[11px] font-mono text-ink-muted mt-0.5">
                            Ready to assign when any customer requests this service.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleOpenAssignModal(asset)}
                          className="btn-primary text-[11px] py-1.5 px-3 inline-flex items-center gap-1.5"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>Assign to Customer</span>
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="font-display font-bold text-sm text-ink truncate">
                          {asset.clientName}
                          {asset.clientCompany && (
                            <span className="text-xs font-normal text-ink-muted"> • {asset.clientCompany}</span>
                          )}
                        </div>

                        <div className="flex items-baseline justify-between pt-1 border-t border-hairline">
                          <span className="text-xs font-mono text-ink-muted">Resale Price:</span>
                          <span className="font-mono font-bold text-base text-crimson">
                            ₹{asset.clientSellingPriceINR.toLocaleString('en-IN')}
                            <span className="text-xs text-ink-muted font-normal">/{asset.clientBillingCycle}</span>
                          </span>
                        </div>

                        <div className="space-y-1 pt-1 text-[11px] font-mono text-ink-muted">
                          <div className="flex justify-between">
                            <span>Lease Duration:</span>
                            <span className="text-ink font-semibold">{asset.clientDurationMonths} Months</span>
                          </div>
                          <div className="flex justify-between">
                            <span>Allocated On:</span>
                            <span className="text-ink">{asset.allocationDate || 'N/A'}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="font-bold text-ink">Service Expiry Date:</span>
                            <span
                              className={`font-mono font-bold ${isExpiringSoon ? 'text-rose-600' : 'text-ink'
                                }`}
                            >
                              {asset.serviceExpiryDate || 'N/A'}
                            </span>
                          </div>
                        </div>
                      </>
                    )}
                  </div>

                  {/* COL 3: FINANCIAL RETURN & MARGIN */}
                  <div className="p-3.5 rounded-lg bg-emerald-50/50 border border-emerald-200/80 space-y-2 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between text-emerald-900 mb-1">
                        <span className="text-[11px] font-mono font-bold uppercase tracking-wider flex items-center gap-1.5">
                          <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Profit & Margin Return</span>
                        </span>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">
                          ROI
                        </span>
                      </div>

                      {isUnallocated ? (
                        <div className="pt-2 text-center">
                          <span className="text-xs font-mono text-ink-muted">Holding Cost:</span>
                          <div className="text-lg font-mono font-bold text-ink">
                            -₹{cost.toLocaleString('en-IN')}/mo
                          </div>
                          <p className="text-[10px] font-mono text-ink-muted mt-1">
                            Assign to a CRM client to start generating profit.
                          </p>
                        </div>
                      ) : (
                        <div className="pt-1 space-y-1.5">
                          <div className="flex justify-between items-baseline">
                            <span className="text-xs font-mono text-ink-muted">Net Monthly Profit:</span>
                            <span className="font-mono font-black text-lg text-emerald-800">
                              {profit >= 0 ? '+' : '-'}₹{Math.abs(profit).toLocaleString('en-IN')}/mo
                            </span>
                          </div>

                          <div className="flex justify-between items-center text-xs font-mono">
                            <span className="text-ink-muted">Gross Margin:</span>
                            <span className="font-bold text-emerald-700 bg-white px-2 py-0.5 rounded border border-emerald-200">
                              {margin}%
                            </span>
                          </div>

                          <div className="flex justify-between items-center text-xs font-mono pt-1 border-t border-emerald-200/60">
                            <span className="text-ink-muted">Total Contract Value:</span>
                            <span className="font-bold text-ink">
                              ₹{(sell * (asset.clientDurationMonths || 1)).toLocaleString('en-IN')}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Hardware specs pill summary */}
                    <div className="pt-2 border-t border-emerald-200/60 text-[10px] font-mono text-ink-muted flex items-center gap-2 flex-wrap">
                      <span>{asset.specs?.cpu || 'Multi-core'}</span>
                      <span>•</span>
                      <span>{asset.specs?.ram || 'RAM'}</span>
                      <span>•</span>
                      <span>{asset.specs?.storage || 'NVMe'}</span>
                    </div>
                  </div>
                </div>

                {/* CARD FOOTER ACTIONS */}
                <div className="p-3 px-5 border-t border-hairline bg-neutral-surface/30 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="text-[11px] font-mono text-ink-muted flex items-center gap-2">
                    {asset.notes && (
                      <span className="italic max-w-md truncate">Note: {asset.notes}</span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {isUnallocated && (
                      <button
                        type="button"
                        onClick={() => handleOpenAssignModal(asset)}
                        className="btn-primary text-xs py-1.5 px-3 flex items-center gap-1.5"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>Assign to Customer</span>
                      </button>
                    )}

                    {/* Quick Renew Button */}
                    <button
                      onClick={() => {
                        setRenewModalAsset(asset);
                        setRenewMonths(1);
                      }}
                      className="btn-outline-hairline text-xs py-1.5 px-3 flex items-center gap-1.5 bg-white text-ink hover:text-crimson"
                    >
                      <RefreshCw className="w-3.5 h-3.5 text-crimson" />
                      <span>Extend / Renew</span>
                    </button>

                    {!isUnallocated && (
                      asset.status === 'suspended' || asset.status === 'cancelled' ? (
                        <button
                          type="button"
                          onClick={() => handleLifecycleAssetAction(asset, 'reactivate')}
                          className="btn-outline-hairline text-xs py-1.5 px-3 flex items-center gap-1 bg-blue-50 text-blue-800 border-blue-200 hover:bg-blue-600 hover:text-white"
                        >
                          <PlayCircle className="w-3.5 h-3.5" />
                          <span>Reactivate</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleLifecycleAssetAction(asset, 'suspend')}
                          className="btn-outline-hairline text-xs py-1.5 px-3 flex items-center gap-1 bg-orange-50 text-orange-800 border-orange-200 hover:bg-orange-600 hover:text-white"
                        >
                          <PauseCircle className="w-3.5 h-3.5" />
                          <span>Suspend</span>
                        </button>
                      )
                    )}

                    {/* If assigned, allow releasing to stock */}
                    {!isUnallocated && (
                      <button
                        onClick={() => handleRelease(asset)}
                        className="btn-outline-hairline text-xs py-1.5 px-3 flex items-center gap-1.5 bg-white text-ink-muted hover:text-ink"
                        title="Decouple client and move server back to inventory"
                      >
                        <Inbox className="w-3.5 h-3.5" />
                        <span>Release to Stock</span>
                      </button>
                    )}

                    {/* Delete button */}
                    <button
                      onClick={() => handleDelete(asset.id, asset.serviceName)}
                      className="p-1.5 rounded-md border border-hairline hover:bg-rose-50 hover:border-rose-300 text-ink-muted hover:text-rose-600 transition-colors"
                      title="Delete asset"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* MODAL 1: PROCURE & ASSIGN ASSET */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-ink/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-hairline rounded-2xl max-w-3xl w-full p-6 shadow-2xl relative max-h-[92vh] overflow-y-auto">
            <button
              onClick={() => setIsCreateModalOpen(false)}
              className="absolute top-5 right-5 p-1.5 rounded-md hover:bg-neutral-surface text-ink-muted hover:text-ink"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 mb-2">
              <button
                type="button"
                onClick={() => setCreateMode('stock')}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold border transition-colors ${createMode === 'stock'
                  ? 'bg-amber-600 text-white border-amber-600'
                  : 'bg-neutral-surface text-ink-muted border-hairline hover:text-ink'
                  }`}
              >
                Save to Vendor Inventory Stock
              </button>
              <button
                type="button"
                onClick={() => setCreateMode('assign')}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold border transition-colors ${createMode === 'assign'
                  ? 'bg-crimson text-white border-crimson'
                  : 'bg-neutral-surface text-ink-muted border-hairline hover:text-ink'
                  }`}
              >
                Procure &amp; Assign to Customer Now
              </button>
            </div>
            <h2 className="text-xl font-display font-black text-ink">
              {createMode === 'stock'
                ? 'Save Vendor Service in Inventory Pool'
                : 'Procure Upstream Asset & Assign to Client'}
            </h2>
            <p className="text-xs text-ink-muted font-body mb-6">
              {createMode === 'stock'
                ? 'Store any purchased vendor server/service separately as stock first — you can assign it to any customer later.'
                : 'Enter third-party vendor sourcing details, hardware specs, and immediately assign & provision for a customer.'}
            </p>

            <form onSubmit={handleCreateSubmit} className="space-y-6">
              {/* SECTION 1: VENDOR SOURCING (KISSE LIYA) */}
              <div className="p-4 rounded-xl bg-neutral-surface border border-hairline space-y-4">
                <div className="flex items-center gap-2 font-display font-bold text-sm text-ink pb-2 border-b border-hairline">
                  <Building2 className="w-4 h-4 text-crimson" />
                  <span>1. Upstream Vendor Sourcing Details</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-mono">
                  <div>
                    <label className="block text-ink font-semibold mb-1">
                      Vendor / Provider Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.vendorName}
                      onChange={(e) => setFormData({ ...formData, vendorName: e.target.value })}
                      placeholder="e.g. Hetzner Online, AWS, OVHcloud"
                      className="w-full px-3 py-2 rounded-md bg-white border border-hairline text-ink focus:border-crimson focus:outline-none"
                    />
                    {/* Preset buttons */}
                    <div className="flex items-center gap-1 mt-1.5 flex-wrap">
                      {VENDOR_PRESETS.map((p) => (
                        <button
                          key={p.name}
                          type="button"
                          onClick={() =>
                            setFormData({
                              ...formData,
                              vendorName: p.name,
                              datacenterLocation: p.dc,
                            })
                          }
                          className="px-1.5 py-0.5 rounded bg-white border border-hairline text-[10px] text-ink-muted hover:text-crimson"
                        >
                          {p.name.split(' ')[0]}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-ink font-semibold mb-1">
                      Vendor Cost Price (₹ / Month) *
                    </label>
                    <input
                      type="number"
                      required
                      value={formData.vendorCostINR}
                      onChange={(e) => setFormData({ ...formData, vendorCostINR: e.target.value })}
                      placeholder="e.g. 3400"
                      className="w-full px-3 py-2 rounded-md bg-white border border-hairline text-ink font-bold focus:border-crimson focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-ink font-semibold mb-1">
                      Service / Plan Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.serviceName}
                      onChange={(e) => setFormData({ ...formData, serviceName: e.target.value })}
                      placeholder="e.g. Dedicated AMD EPYC Root Server"
                      className="w-full px-3 py-2 rounded-md bg-white border border-hairline text-ink focus:border-crimson focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-ink font-semibold mb-1">
                      Category
                    </label>
                    <select
                      value={formData.category}
                      onChange={(e) =>
                        setFormData({ ...formData, category: e.target.value as any })
                      }
                      className="w-full px-3 py-2 rounded-md bg-white border border-hairline text-ink focus:border-crimson focus:outline-none"
                    >
                      <option value="dedicated">Dedicated Server</option>
                      <option value="vps">Cloud VPS</option>
                      <option value="cloud">Cloud Compute Node</option>
                      <option value="storage">NVMe Storage Cluster</option>
                      <option value="ip_subnet">Dedicated IPv4 Subnet</option>
                      <option value="license">cPanel / Plesk License</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-ink font-semibold mb-1">
                      Vendor Order / Invoice ID
                    </label>
                    <input
                      type="text"
                      value={formData.vendorOrderId}
                      onChange={(e) => setFormData({ ...formData, vendorOrderId: e.target.value })}
                      placeholder="e.g. HTZ-ORD-883910"
                      className="w-full px-3 py-2 rounded-md bg-white border border-hairline text-ink focus:border-crimson focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-ink font-semibold mb-1">
                      Datacenter Location
                    </label>
                    <input
                      type="text"
                      value={formData.datacenterLocation}
                      onChange={(e) =>
                        setFormData({ ...formData, datacenterLocation: e.target.value })
                      }
                      placeholder="e.g. Falkenstein (FSN1), Germany"
                      className="w-full px-3 py-2 rounded-md bg-white border border-hairline text-ink focus:border-crimson focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* SECTION 2: TECHNICAL HARDWARE SPECS */}
              <div className="p-4 rounded-xl bg-neutral-surface border border-hairline space-y-4">
                <div className="flex items-center gap-2 font-display font-bold text-sm text-ink pb-2 border-b border-hairline">
                  <Server className="w-4 h-4 text-crimson" />
                  <span>2. Hardware & Network Specifications</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs font-mono">
                  <div>
                    <label className="block text-ink font-semibold mb-1">Dedicated Server IP</label>
                    <input
                      type="text"
                      value={formData.serverIpOrHost}
                      onChange={(e) => setFormData({ ...formData, serverIpOrHost: e.target.value })}
                      placeholder="e.g. 195.201.88.140"
                      className="w-full px-3 py-2 rounded-md bg-white border border-hairline text-ink focus:border-crimson focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-ink font-semibold mb-1">CPU Cores</label>
                    <input
                      type="text"
                      value={formData.cpu}
                      onChange={(e) => setFormData({ ...formData, cpu: e.target.value })}
                      placeholder="e.g. AMD Ryzen 5 3600"
                      className="w-full px-3 py-2 rounded-md bg-white border border-hairline text-ink focus:border-crimson focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-ink font-semibold mb-1">RAM Capacity</label>
                    <input
                      type="text"
                      value={formData.ram}
                      onChange={(e) => setFormData({ ...formData, ram: e.target.value })}
                      placeholder="e.g. 64 GB DDR4 ECC"
                      className="w-full px-3 py-2 rounded-md bg-white border border-hairline text-ink focus:border-crimson focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-ink font-semibold mb-1">Storage / NVMe</label>
                    <input
                      type="text"
                      value={formData.storage}
                      onChange={(e) => setFormData({ ...formData, storage: e.target.value })}
                      placeholder="e.g. 2x 1.92TB NVMe"
                      className="w-full px-3 py-2 rounded-md bg-white border border-hairline text-ink focus:border-crimson focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-ink font-semibold mb-1">Port / Uplink</label>
                    <input
                      type="text"
                      value={formData.bandwidth}
                      onChange={(e) => setFormData({ ...formData, bandwidth: e.target.value })}
                      placeholder="e.g. 1 Gbps Unmetered"
                      className="w-full px-3 py-2 rounded-md bg-white border border-hairline text-ink focus:border-crimson focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-ink font-semibold mb-1">Operating System</label>
                    <input
                      type="text"
                      value={formData.os}
                      onChange={(e) => setFormData({ ...formData, os: e.target.value })}
                      placeholder="e.g. Ubuntu 22.04 LTS"
                      className="w-full px-3 py-2 rounded-md bg-white border border-hairline text-ink focus:border-crimson focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* SECTION 3: CLIENT ALLOCATION (ONLY IN ASSIGN MODE) */}
              {createMode === 'assign' && (
                <div className="p-4 rounded-xl bg-neutral-surface border border-hairline space-y-4">
                  <div className="flex items-center gap-2 font-display font-bold text-sm text-ink pb-2 border-b border-hairline">
                    <User className="w-4 h-4 text-crimson" />
                    <span>3. Downstream Client Resale &amp; Lease Terms</span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-mono">
                    <div>
                      <label className="block text-ink font-semibold mb-1">
                        Registered Portal Customer (Recommended)
                      </label>
                      <select
                        value={formData.userId}
                        onChange={(e) => {
                          const uid = e.target.value;
                          const u = portalUsers.find((usr) => usr.id === uid);
                          setFormData((prev) => ({
                            ...prev,
                            userId: uid,
                            clientName: u ? u.name : prev.clientName,
                            clientEmail: u ? u.email : prev.clientEmail,
                            clientCompany: u ? u.company || '' : prev.clientCompany,
                          }));
                        }}
                        className="w-full px-3 py-2 rounded-md bg-white border border-hairline text-ink focus:border-crimson focus:outline-none"
                      >
                        <option value="">-- Optional: Pick registered portal customer --</option>
                        {portalUsers.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.name} ({u.email})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-ink font-semibold mb-1">
                        Or Pick CRM Client Lead
                      </label>
                      <select
                        value={formData.clientId}
                        onChange={(e) => handleSelectCrmClient(e.target.value)}
                        className="w-full px-3 py-2 rounded-md bg-white border border-hairline text-ink focus:border-crimson focus:outline-none"
                      >
                        <option value="">-- Or enter custom client below --</option>
                        {crmClients.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name} ({c.company || c.email})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-ink font-semibold mb-1">
                        Domain / Hostname for Customer
                      </label>
                      <input
                        type="text"
                        value={formData.domain}
                        onChange={(e) => setFormData({ ...formData, domain: e.target.value })}
                        placeholder="e.g. app.customerdomain.in"
                        className="w-full px-3 py-2 rounded-md bg-white border border-hairline text-ink focus:border-crimson focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-ink font-semibold mb-1">
                        Client Resale Price (₹ / Month)
                      </label>
                      <input
                        type="number"
                        value={formData.clientSellingPriceINR}
                        onChange={(e) =>
                          setFormData({ ...formData, clientSellingPriceINR: e.target.value })
                        }
                        placeholder="e.g. 7200"
                        className="w-full px-3 py-2 rounded-md bg-white border border-hairline text-ink font-bold text-crimson focus:border-crimson focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-ink font-semibold mb-1">Client Full Name</label>
                      <input
                        type="text"
                        value={formData.clientName}
                        onChange={(e) => setFormData({ ...formData, clientName: e.target.value })}
                        placeholder="e.g. Customer Name"
                        className="w-full px-3 py-2 rounded-md bg-white border border-hairline text-ink focus:border-crimson focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-ink font-semibold mb-1">Client Email</label>
                      <input
                        type="email"
                        value={formData.clientEmail}
                        onChange={(e) => setFormData({ ...formData, clientEmail: e.target.value })}
                        placeholder="e.g. client@company.in"
                        className="w-full px-3 py-2 rounded-md bg-white border border-hairline text-ink focus:border-crimson focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-ink font-semibold mb-1">Lease Duration</label>
                      <select
                        aria-label="Lease duration"
                        value={formData.clientDurationMonths}
                        onChange={(e) => {
                          const months = Number(e.target.value);
                                          setFormData({
                            ...formData,
                            clientDurationMonths: months,
                            serviceExpiryDate: addMonthsToDate(formData.allocationDate, months),
                          });
                        }}
                        className="w-full px-3 py-2 rounded-md bg-white border border-hairline text-ink focus:border-crimson focus:outline-none"
                      >
                        <option value={1}>1 Month</option>
                        <option value={3}>3 Months (Quarterly)</option>
                        <option value={6}>6 Months (Half-Yearly)</option>
                        <option value={12}>12 Months (1 Year Annual)</option>
                        <option value={24}>24 Months (2 Years)</option>
                        <option value={36}>36 Months (3 Years)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-ink font-semibold mb-1">
                        Service Expiry Date
                      </label>
                      <input
                        type="date"
                        value={formData.serviceExpiryDate}
                        onChange={(e) =>
                          setFormData({ ...formData, serviceExpiryDate: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-md bg-white border border-hairline text-ink focus:border-crimson focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* LIVE PROFIT & MARGIN CALCULATOR PREVIEW */}
                  <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-between flex-wrap gap-2 text-xs font-mono">
                    <div>
                      <span className="text-emerald-800 font-bold">Estimated Net Profit: </span>
                      <span className="text-emerald-950 font-black text-sm">
                        {modalProfit.profit >= 0 ? '+' : '-'}₹{Math.abs(modalProfit.profit).toLocaleString('en-IN')}/mo
                      </span>
                    </div>
                    <div>
                      <span className="text-emerald-800 font-bold">Gross Margin: </span>
                      <span className="text-emerald-950 font-black">{modalProfit.margin}%</span>
                    </div>
                    <div>
                      <span className="text-emerald-800 font-bold">Total Contract: </span>
                      <span className="text-emerald-950 font-black">
                        ₹{modalProfit.totalContract.toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>

                  <div>
                    <label className="block text-ink font-semibold mb-1 text-xs font-mono">
                      Admin Internal Notes
                    </label>
                    <textarea
                      rows={2}
                      value={formData.notes}
                      onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                      placeholder="e.g. Resold to client for WooCommerce cluster. Uplink verified."
                      className="w-full px-3 py-2 rounded-md bg-white border border-hairline text-xs font-mono text-ink focus:border-crimson focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {/* ACTION BUTTONS */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-hairline">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="btn-outline-hairline text-xs py-2 px-4"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-primary text-xs py-2 px-6 flex items-center gap-2"
                >
                  {submitting
                    ? 'Saving...'
                    : createMode === 'stock'
                    ? 'Save in Vendor Inventory Stock'
                    : 'Save & Assign to Customer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: QUICK RENEW / EXTEND ASSET */}
      {renewModalAsset && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-ink/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-hairline rounded-2xl max-w-md w-full p-6 shadow-2xl relative">
            <button
          onClick={() => setRenewModalAsset(null)}
          className="absolute top-5 right-5 p-1.5 rounded-md hover:bg-neutral-surface text-ink-muted hover:text-ink"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 mb-1">
          <span className="px-2 py-0.5 rounded-md bg-crimson-tint text-crimson font-mono text-[11px] font-bold">
            LEASE EXTENSION
          </span>
        </div>
        <h2 className="text-lg font-display font-black text-ink">
          Renew & Extend Service Duration
        </h2>
        <p className="text-xs text-ink-muted font-body mb-4">
          Extend subscription for <strong>{renewModalAsset.serviceName}</strong> (
          {renewModalAsset.clientName || 'In-Stock'}).
        </p>

        <form onSubmit={handleRenewSubmit} className="space-y-4 text-xs font-mono">
          <div className="p-3 rounded-lg bg-neutral-surface border border-hairline space-y-1.5">
            <div className="flex justify-between">
              <span className="text-ink-muted">Current Expiry:</span>
              <span className="font-bold text-ink">{(renewModalAsset.status === 'unallocated_stock' ? renewModalAsset.vendorRenewalDate : renewModalAsset.serviceExpiryDate) || 'Not set'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-muted">Monthly Resale:</span>
              <span className="font-bold text-crimson">
                ₹{renewModalAsset.clientSellingPriceINR.toLocaleString('en-IN')}/mo
              </span>
            </div>
          </div>

          <div>
            <label className="block text-ink font-semibold mb-1">
              Extension Period (Add Months)
            </label>
            <div className="grid grid-cols-4 gap-2">
              {[1, 3, 6, 12].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setRenewMonths(m)}
                  className={`py-2 text-center rounded-lg border font-mono font-bold transition-colors ${renewMonths === m
                    ? 'bg-crimson text-white border-crimson'
                    : 'bg-white text-ink border-hairline hover:bg-neutral-surface'
                    }`}
                >
                  +{m} Mo
                </button>
              ))}
            </div>
          </div>

          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200">
            <span className="text-emerald-800 font-bold block mb-1">Preview New Expiry:</span>
            <span className="text-emerald-950 font-black text-sm">
              {(() => {
                const now = new Date().toISOString().split('T')[0];
                if (renewModalAsset.status === 'unallocated_stock') return addMonthsToDate(renewModalAsset.vendorRenewalDate || now, renewMonths);
                const current = renewModalAsset.serviceExpiryDate;
                return addMonthsToDate(current && current > now ? current : now, renewMonths);
              })()}
            </span>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-hairline">
            <button
              type="button"
              onClick={() => setRenewModalAsset(null)}
              className="btn-outline-hairline text-xs py-2 px-3"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="btn-primary text-xs py-2 px-4"
            >
              {submitting ? 'Extending...' : `Confirm +${renewMonths} Months`}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

{/* MODAL 3: ASSIGN SAVED VENDOR SERVICE TO CUSTOMER */ }
{
  assignModalAsset && (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-ink/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-hairline rounded-2xl max-w-xl w-full p-6 shadow-2xl relative max-h-[92vh] overflow-y-auto">
        <button
          type="button"
          onClick={() => setAssignModalAsset(null)}
          className="absolute top-5 right-5 p-1.5 rounded-md hover:bg-neutral-surface text-ink-muted hover:text-ink"
        >
          <X className="w-5 h-5" />
        </button>

        <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 font-mono text-[11px] font-bold">
          ASSIGN SAVED VENDOR STOCK
        </span>
        <h2 className="text-lg font-display font-black text-ink mt-1">
          Assign &ldquo;{assignModalAsset.serviceName}&rdquo; to Customer
        </h2>
        <p className="text-xs font-mono text-ink-muted mb-4">
          Vendor: <strong>{assignModalAsset.vendorName}</strong> • Cost:{' '}
          <strong>₹{assignModalAsset.vendorCostINR.toLocaleString('en-IN')}/mo</strong> • IP:{' '}
          {assignModalAsset.serverIpOrHost || 'not entered'}
        </p>

        <form onSubmit={handleAssignSubmit} className="space-y-4 text-xs font-mono">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-ink font-semibold mb-1">
                Registered Customer (Portal Account) *
              </label>
              <select
                value={assignForm.userId}
                onChange={(e) => {
                  const uid = e.target.value;
                  const u = portalUsers.find((usr) => usr.id === uid);
                  setAssignForm((prev) => ({
                    ...prev,
                    userId: uid,
                    clientName: u ? u.name : prev.clientName,
                    clientEmail: u ? u.email : prev.clientEmail,
                    clientCompany: u ? u.company || '' : prev.clientCompany,
                    provisionCustomerService: Boolean(uid),
                  }));
                }}
                className="w-full px-3 py-2 rounded-md bg-neutral-surface border border-hairline text-ink focus:border-crimson focus:outline-none"
              >
                <option value="">-- Custom Client Name Only --</option>
                {portalUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.email})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-ink font-semibold mb-1">Client Name *</label>
              <input
                type="text"
                required
                value={assignForm.clientName}
                onChange={(e) => setAssignForm({ ...assignForm, clientName: e.target.value })}
                placeholder="Customer Full Name"
                className="w-full px-3 py-2 rounded-md bg-neutral-surface border border-hairline text-ink focus:border-crimson focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-ink font-semibold mb-1">Domain / FQDN Hostname</label>
              <input
                type="text"
                value={assignForm.domain}
                onChange={(e) => setAssignForm({ ...assignForm, domain: e.target.value })}
                placeholder="e.g. prod.clientbrand.in"
                className="w-full px-3 py-2 rounded-md bg-neutral-surface border border-hairline text-ink focus:border-crimson focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-ink font-semibold mb-1">
                Customer Monthly Price (₹ INR) *
              </label>
              <input
                type="number"
                required
                min={0}
                value={assignForm.clientSellingPriceINR}
                onChange={(e) =>
                  setAssignForm({ ...assignForm, clientSellingPriceINR: e.target.value })
                }
                className="w-full px-3 py-2 rounded-md bg-neutral-surface border border-hairline text-crimson font-bold focus:border-crimson focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-ink font-semibold mb-1">Lease Duration</label>
              <select
                value={assignForm.clientDurationMonths}
                onChange={(e) => {
                  const m = Number(e.target.value);
                  setAssignForm({
                    ...assignForm,
                    clientDurationMonths: m,
                    serviceExpiryDate: addMonthsToDate(assignForm.allocationDate, m),
                  });
                }}
                className="w-full px-3 py-2 rounded-md bg-neutral-surface border border-hairline text-ink focus:border-crimson focus:outline-none"
              >
                <option value={1}>1 Month</option>
                <option value={3}>3 Months</option>
                <option value={6}>6 Months</option>
                <option value={12}>12 Months</option>
              </select>
            </div>

            <div>
              <label className="block text-ink font-semibold mb-1">Service Expiry Date</label>
              <input
                type="date"
                required
                value={assignForm.serviceExpiryDate}
                onChange={(e) =>
                  setAssignForm({ ...assignForm, serviceExpiryDate: e.target.value })
                }
                className="w-full px-3 py-2 rounded-md bg-neutral-surface border border-hairline text-ink focus:border-crimson focus:outline-none"
              />
            </div>
          </div>

          {(() => {
            const sell = Number(assignForm.clientSellingPriceINR) || 0;
            const cost = assignModalAsset.vendorCostINR || 0;
            const net = sell - cost;
            const pct = sell > 0 ? Math.round((net / sell) * 100) : 0;
            return (
              <div
                className={`p-3 rounded-lg border flex items-center justify-between ${net >= 0
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-900'
                  }`}
              >
                <span>
                  Vendor Cost: <strong>₹{cost.toLocaleString('en-IN')}</strong> → Selling:{' '}
                  <strong>₹{sell.toLocaleString('en-IN')}</strong>
                </span>
                <span className="font-bold">
                  Net Margin: {net >= 0 ? '+' : '-'}₹{Math.abs(net).toLocaleString('en-IN')}/mo ({pct}%)
                </span>
              </div>
            );
          })()}

          {assignForm.userId && (
            <label className="flex items-center gap-2 p-3 rounded-lg bg-neutral-surface border border-hairline cursor-pointer">
              <input
                type="checkbox"
                checked={assignForm.provisionCustomerService}
                onChange={(e) =>
                  setAssignForm({ ...assignForm, provisionCustomerService: e.target.checked })
                }
                className="w-4 h-4 rounded text-crimson"
              />
              <span className="text-ink font-medium">
                Also provision in Customer Portal &amp; Cloud Servers Fleet automatically
              </span>
            </label>
          )}

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-hairline">
            <button
              type="button"
              onClick={() => setAssignModalAsset(null)}
              className="btn-outline-hairline text-xs py-2 px-3"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="btn-primary text-xs py-2 px-4 flex items-center gap-1.5"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>{submitting ? 'Assigning...' : 'Assign Vendor Service'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
    </div >
  );
}

'use client';

import React, { useState, useEffect } from 'react';
import {
  Server, RefreshCw,
  Trash2,
  Plus,
  X,
  CheckCircle2, ShieldCheck,
  Search,
  Key,
  Copy,
  Check,
  Eye,
  EyeOff,
  Sparkles, PauseCircle,
  PlayCircle,
  Ban,
  Calendar,
  Building2
} from 'lucide-react';
import type { PlanItem, ServiceNode, User, ResellerAsset } from '@/lib/db';
import { generatePassword } from '@/lib/generate-password';
import { addMonthsToDate } from '@/lib/billing-cycle';

type AdminServiceNode = ServiceNode & { hasCredentials?: boolean };

export default function AdminServersPage() {
  const [services, setServices] = useState<AdminServiceNode[]>([]);
  const [usersList, setUsersList] = useState<User[]>([]);
  const [vendorStock, setVendorStock] = useState<ResellerAsset[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'provisioning' | 'running' | 'suspended' | 'cancelled'>('all');
  const [plans, setPlans] = useState<PlanItem[]>([]);
  const [actionLoading, setActionLoading] = useState<{ [id: string]: boolean }>({});
  const [showProvisionModal, setShowProvisionModal] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Lifecycle Action Modals (Suspend / Cancel / Renew)
  const [lifecycleModal, setLifecycleModal] = useState<{
    mode: 'suspend' | 'cancel';
    service: AdminServiceNode;
  } | null>(null);
  const [lifecycleReason, setLifecycleReason] = useState('');
  const [lifecycleSubmitting, setLifecycleSubmitting] = useState(false);

  const [renewModalService, setRenewModalService] = useState<AdminServiceNode | null>(null);
  const [renewExtendMonths, setRenewExtendMonths] = useState<number>(1);
  const [renewCustomDate, setRenewCustomDate] = useState<string>('');
  const [renewRateInput, setRenewRateInput] = useState<number>(399);
  const [renewReactivate, setRenewReactivate] = useState<boolean>(true);
  const [renewSubmitting, setRenewSubmitting] = useState(false);

  // Form state for new node
  const [provisionSource, setProvisionSource] = useState<'custom' | 'vendor'>('custom');
  const [selectedVendorAssetId, setSelectedVendorAssetId] = useState('');
  const [customSellingPriceINR, setCustomSellingPriceINR] = useState<number>(1499);
  const [customDurationMonths, setCustomDurationMonths] = useState<number>(1);
  const [newPlan, setNewPlan] = useState('');
  const [newIp, setNewIp] = useState('');
  const [newPrice, setNewPrice] = useState<number>(0);
  const [newDomain, setNewDomain] = useState('');
  const [newNode, setNewNode] = useState<ServiceNode['node']>('Mumbai BOM-1');
  const [newUserId, setNewUserId] = useState('');
  const [newRootPassword, setNewRootPassword] = useState('');
  const [newHasBackup, setNewHasBackup] = useState(false);
  const [provisioning, setProvisioning] = useState(false);

  // Configure Root Credentials & Backup Addon Modal
  const [selectedConfigService, setSelectedConfigService] = useState<ServiceNode | null>(null);
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [configIp, setConfigIp] = useState('');
  const [configNode, setConfigNode] = useState('');
  const [configLive, setConfigLive] = useState(false);
  const [configRootUser, setConfigRootUser] = useState('root');
  const [configRootPassword, setConfigRootPassword] = useState('');
  const [configSshPort, setConfigSshPort] = useState(22);
  const [configControlPanelUrl, setConfigControlPanelUrl] = useState('');
  const [configControlPanelUser, setConfigControlPanelUser] = useState('');
  const [configControlPanelPassword, setConfigControlPanelPassword] = useState('');
  const [configHasBackup, setConfigHasBackup] = useState(false);
  const [configBackupDetails, setConfigBackupDetails] = useState('');
  const [savingConfig, setSavingConfig] = useState(false);
  const [showPasswordPlain, setShowPasswordPlain] = useState(false);

  const showNotification = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 4000);
  };

  const handleCopy = (text: string, key: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    showNotification(`${label} copied!`);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const fetchServices = async () => {
    try {
      const [res, usersRes, resellerRes, plansRes] = await Promise.all([
        fetch('/api/services'),
        fetch('/api/users'),
        fetch('/api/reseller'),
        fetch('/api/plans'),
      ]);
      const [data, usersData, resellerData, plansData] = await Promise.all([
        res.json(),
        usersRes.json(),
        resellerRes.json(),
        plansRes.json(),
      ]);
      if (plansData.success) setPlans(plansData.plans.filter((p: PlanItem) => p.isActive));
      if (data.success) {
        setServices(data.services);
      }
      if (usersData.success && Array.isArray(usersData.users)) {
        setUsersList(usersData.users.filter((u: User) => u.role === 'client'));
      }
      if (resellerData.success && Array.isArray(resellerData.assets)) {
        const available = resellerData.assets.filter((a: ResellerAsset) => a.status === 'unallocated_stock');
        setVendorStock(available);
        if (available.length > 0 && !selectedVendorAssetId) {
          setSelectedVendorAssetId(available[0].id);
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchServices();
  }, []);

  const handleOpenConfigModal = async (srv: ServiceNode) => {
    setSelectedConfigService(srv);
    setConfigIp(srv.ip || '');
    setConfigNode(srv.node || '');
    setConfigLive(srv.status === 'provisioning');
    setConfigRootUser(srv.rootUser || 'root');
    setConfigRootPassword('');
    setConfigSshPort(srv.sshPort || 22);
    setConfigControlPanelUrl(srv.controlPanelUrl || '');
    setConfigControlPanelUser(srv.controlPanelUser || '');
    setConfigControlPanelPassword('');
    setConfigHasBackup(Boolean(srv.hasBackupAddon));
    setConfigBackupDetails(srv.backupDetails || '');
    setShowPasswordPlain(false);
    setShowConfigModal(true);

    try {
      const credRes = await fetch(`/api/services/${srv.id}/credentials`);
      const credData = await credRes.json();
      if (credData?.credentials?.password) setConfigRootPassword(credData.credentials.password);
    } catch {
      showNotification('The saved password could not be loaded.');
    }
  };
  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedConfigService) return;
    setSavingConfig(true);

    try {
      const res = await fetch(`/api/services/${selectedConfigService.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ip: configIp.trim(),
          node: configNode.trim() || undefined,
          ...(selectedConfigService.status === 'provisioning' && configLive ? { status: 'running' } : {}),
          rootUser: configRootUser,
          ...(configRootPassword ? { rootPassword: configRootPassword } : {}),
          sshPort: Number(configSshPort) || 22,
          controlPanelUrl: configControlPanelUrl,
          controlPanelUser: configControlPanelUser,
          ...(configControlPanelPassword ? { controlPanelPassword: configControlPanelPassword } : {}),
          hasBackupAddon: configHasBackup,
          backupDetails: configBackupDetails,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        showNotification(data.service?.status === 'running' && selectedConfigService.status === 'provisioning'
          ? `${selectedConfigService.domain} is live for the customer.`
          : `Saved the details of ${selectedConfigService.domain}.`);
        setShowConfigModal(false);
        await fetchServices();
      } else {
        alert(data.error || 'The details could not be saved.');
      }
    } catch (err) {
      console.error(err);
      alert('Error updating server credentials.');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleTerminate = async (serviceId: string, domain: string) => {
    if (!confirm(`Are you sure you want to permanently delete ${domain}? Consider using Cancel instead if you want to preserve records.`)) {
      return;
    }
    try {
      const res = await fetch(`/api/services/${serviceId}`, { method: 'DELETE' });
      if (res.ok) {
        fetchServices();
        showNotification(`Server ${domain} permanently deleted.`);
      } else {
        showNotification((await res.json()).error || 'The service could not be deleted.');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleOpenLifecycleModal = (mode: 'suspend' | 'cancel', srv: AdminServiceNode) => {
    setLifecycleModal({ mode, service: srv });
    setLifecycleReason(
      mode === 'suspend'
        ? 'Pending renewal payment / Administrative hold'
        : 'Service cancelled upon client / admin request'
    );
  };

  const handleConfirmLifecycle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lifecycleModal) return;
    const { mode, service } = lifecycleModal;
    setLifecycleSubmitting(true);
    try {
      const res = await fetch(`/api/services/${service.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: mode,
          reason: lifecycleReason.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        await fetchServices();
        setLifecycleModal(null);
        showNotification(
          mode === 'suspend'
            ? `Service ${service.domain} has been suspended.`
            : `Service ${service.domain} has been cancelled.`
        );
      } else {
        showNotification(data.error || `Failed to ${mode} service.`);
      }
    } catch {
      showNotification(`Network error while updating ${service.domain}.`);
    } finally {
      setLifecycleSubmitting(false);
    }
  };

  const handleReactivate = async (srv: AdminServiceNode) => {
    setActionLoading((prev) => ({ ...prev, [srv.id]: true }));
    try {
      const res = await fetch(`/api/services/${srv.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reactivate' }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        await fetchServices();
        showNotification(`Service ${srv.domain} reactivated and set to RUNNING.`);
      } else {
        showNotification(data.error || 'Failed to reactivate service.');
      }
    } catch {
      showNotification('Network error reactivating service.');
    } finally {
      setActionLoading((prev) => ({ ...prev, [srv.id]: false }));
    }
  };

  const computeExtendedDate = (existingDate: string | undefined, monthsToAdd: number) => {
    const today = new Date().toISOString().split('T')[0];
    return addMonthsToDate(existingDate && existingDate > today ? existingDate : today, monthsToAdd);
  };
  const handleOpenAdminRenewModal = (srv: AdminServiceNode) => {
    setRenewModalService(srv);
    setRenewExtendMonths(1);
    setRenewCustomDate(computeExtendedDate(srv.renewalDate, 1));
    setRenewRateInput(srv.monthlyCost || 0);
    setRenewReactivate(srv.status === 'suspended' || srv.status === 'cancelled');
  };

  const handleAdminRenewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renewModalService) return;
    setRenewSubmitting(true);
    try {
      const res = await fetch(`/api/services/${renewModalService.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'renew',
          extendMonths: renewExtendMonths,
          renewalDate: renewCustomDate || undefined,
          monthlyCost: Number(renewRateInput),
          reactivate: renewReactivate,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        await fetchServices();
        const updatedDate = data.service?.renewalDate || renewCustomDate;
        showNotification(`Service ${renewModalService.domain} renewed until ${updatedDate}.`);
        setRenewModalService(null);
      } else {
        showNotification(data.error || 'Failed to renew service.');
      }
    } catch {
      showNotification('Network error updating renewal.');
    } finally {
      setRenewSubmitting(false);
    }
  };

  const handleProvision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDomain || !newUserId) return;
    const assignedUser = usersList.find((u) => u.id === newUserId);
    const pickedVendor =
      provisionSource === 'vendor'
        ? vendorStock.find((a) => a.id === selectedVendorAssetId)
        : undefined;

    if (provisionSource === 'vendor' && !pickedVendor) {
      showNotification('Please select an available Vendor Inventory item first.');
      return;
    }

    setProvisioning(true);
    try {
      const res = await fetch('/api/services', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          planName: pickedVendor ? pickedVendor.serviceName : newPlan,
          domain: newDomain,
          ip: newIp.trim() || undefined,
          node: pickedVendor ? undefined : newNode,
          userId: newUserId,
          vendorAssetId: pickedVendor?.id,
          durationMonths: customDurationMonths,
          monthlyCost: pickedVendor ? customSellingPriceINR : newPrice,
          rootUser: 'root',
          ...(newRootPassword ? { rootPassword: newRootPassword } : {}),
          hasBackupAddon: newHasBackup,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setShowProvisionModal(false);
        setNewDomain('');
        setNewIp('');
        setNewRootPassword('');
        setSelectedVendorAssetId('');
        fetchServices();
        showNotification(
          data.service.status === 'running'
            ? `${newDomain} was added for ${assignedUser?.name}.`
            : `${newDomain} was added. It stays in setup until you enter its IP address.`
        );
      } else {
        showNotification(data.error || 'The service could not be added.');
      }
    } catch {
      showNotification('Network error. The service was not added.');
    } finally {
      setProvisioning(false);
    }
  };
  const filteredServices = services.filter((s) => {
    const matchesSearch =
      s.domain.toLowerCase().includes(search.toLowerCase()) ||
      s.userName.toLowerCase().includes(search.toLowerCase()) ||
      (s.ip || '').toLowerCase().includes(search.toLowerCase()) ||
      s.node.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === 'all' || s.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* TOAST NOTIFICATION */}
      {toastMsg && (
        <div className="fixed bottom-6 right-6 z-50 bg-ink text-white font-mono text-xs px-4 py-3 rounded-xl shadow-lg border border-hairline flex items-center gap-2 animate-bounce-short">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono font-semibold text-crimson uppercase tracking-wider mb-1">
            Compute &amp; Hypervisor Fleet
          </div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-ink tracking-tight">
            Cloud Servers &amp; Data Center Nodes
          </h1>
          <p className="font-body text-xs sm:text-sm text-ink-muted mt-0.5">
            Paid orders arrive here as &ldquo;provisioning&rdquo;. Enter the server address and login, then mark the service live for the customer.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={fetchServices}
            className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>

          <button
            onClick={() => setShowProvisionModal(true)}
            className="btn-primary text-xs py-2 px-3.5 flex items-center gap-1.5 shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Add Service</span>
          </button>
        </div>
      </div>

      {/* SEARCH BAR & LIFECYCLE FILTER */}
      <div className="card-clean p-4 bg-white border border-hairline rounded-xl flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-ink-muted absolute left-3 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by domain, IP address, customer, or data center node..."
            className="w-full h-10 pl-9 pr-3 rounded-md bg-neutral-surface border border-hairline font-mono text-xs text-ink focus:border-crimson focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
          {(['all', 'provisioning', 'running', 'suspended', 'cancelled'] as const).map((st) => {
            const count = st === 'all' ? services.length : services.filter((s) => s.status === st).length;
            const active = statusFilter === st;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1.5 rounded-md border capitalize transition-colors ${active
                  ? 'bg-crimson text-white border-crimson font-semibold'
                  : 'bg-neutral-surface text-ink-muted border-hairline hover:border-ink hover:text-ink'
                  }`}
              >
                {st} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* SERVERS CARDS GRID */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredServices.map((srv) => {
          const isBusy = actionLoading[srv.id];
          const hasRoot = Boolean(srv.hasCredentials || srv.rootPassword);
          const isSuspended = srv.status === 'suspended';
          const isCancelled = srv.status === 'cancelled';

          return (
            <div
              key={srv.id}
              className={`card-clean p-5 bg-white border rounded-xl hover:shadow-card transition-all flex flex-col justify-between ${isSuspended
                ? 'border-amber-300 bg-amber-50/20'
                : isCancelled
                  ? 'border-rose-200 bg-neutral-surface/40 opacity-90'
                  : 'border-hairline hover:border-crimson/40'
                }`}
            >
              <div>
                {/* NODE HEADER */}
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div>
                    <h3 className="font-semibold text-sm text-ink truncate max-w-[200px]" title={srv.domain}>
                      {srv.domain}
                    </h3>
                    <div className="text-[11px] font-mono text-ink-muted">{srv.planName}</div>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase shrink-0 ${srv.status === 'running'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : srv.status === 'restarting' || srv.status === 'provisioning'
                        ? 'bg-amber-50 text-amber-700 border border-amber-200'
                        : srv.status === 'suspended'
                          ? 'bg-orange-50 text-orange-800 border border-orange-300'
                          : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${srv.status === 'running'
                        ? 'bg-emerald-500'
                        : srv.status === 'restarting' || srv.status === 'provisioning'
                          ? 'bg-amber-500 animate-pulse'
                          : srv.status === 'suspended'
                            ? 'bg-orange-500'
                            : 'bg-rose-500'
                        }`}
                    />
                    <span>{srv.status}</span>
                  </span>
                </div>

                {/* SUSPENSION / CANCELLATION NOTICE */}
                {isSuspended && (
                  <div className="mb-3 p-2.5 rounded-lg bg-orange-50 border border-orange-200 text-orange-900 font-mono text-[11px] flex items-start gap-1.5">
                    <PauseCircle className="w-3.5 h-3.5 text-orange-600 shrink-0 mt-0.5" />
                    <div>
                      <strong className="block">Service Suspended</strong>
                      <span className="text-[10px] text-orange-800">
                        {srv.suspensionReason || 'Suspended by Administrator'}
                      </span>
                    </div>
                  </div>
                )}

                {isCancelled && (
                  <div className="mb-3 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-900 font-mono text-[11px] flex items-start gap-1.5">
                    <Ban className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                    <div>
                      <strong className="block">Service Cancelled</strong>
                      <span className="text-[10px] text-rose-800">
                        {srv.cancellationReason || 'Cancelled by Administrator'}
                      </span>
                    </div>
                  </div>
                )}

                {/* ROOT CREDENTIALS & BACKUP STATUS PILLS */}
                <div className="flex flex-wrap gap-1.5 mb-3 font-mono text-[10px]">
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border ${hasRoot
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                  >
                    <Key className="w-3 h-3" />
                    <span>{hasRoot ? `Root Set (:${srv.sshPort || 22})` : 'Root: Not Set'}</span>
                  </span>

                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border ${srv.hasBackupAddon
                      ? 'bg-purple-50 text-purple-700 border-purple-200'
                      : 'bg-neutral-surface text-ink-muted border-hairline'
                      }`}
                  >
                    <ShieldCheck className="w-3 h-3" />
                    <span>{srv.hasBackupAddon ? 'Backup Addon' : 'No Backup Addon'}</span>
                  </span>

                  {srv.vendorName && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border bg-blue-50 text-blue-800 border-blue-200">
                      <Building2 className="w-3 h-3" />
                      <span>
                        {srv.vendorName} • Cost ₹{(srv.vendorCostINR || 0).toLocaleString('en-IN')} → +₹
                        {Math.max(0, (srv.monthlyCost || 0) - (srv.vendorCostINR || 0)).toLocaleString('en-IN')}/mo
                      </span>
                    </span>
                  )}
                </div>

                {/* METADATA STRIP */}
                <div className="p-3 rounded-lg bg-neutral-surface border border-hairline font-mono text-xs space-y-1.5 mb-4">
                  <div className="flex justify-between text-ink-muted">
                    <span>Assigned IP:</span>
                    <span className="font-bold text-ink">{srv.ip || 'Not entered yet'}</span>
                  </div>
                  <div className="flex justify-between text-ink-muted">
                    <span>Region / Node:</span>
                    <span className="font-semibold text-crimson">{srv.node}</span>
                  </div>
                  <div className="flex justify-between text-ink-muted">
                    <span>Assigned Client:</span>
                    <span className="text-ink font-medium">{srv.userName}</span>
                  </div>
                  <div className="flex justify-between text-ink-muted">
                    <span>Renewal Date:</span>
                    <span className="text-ink font-medium">{srv.renewalDate}</span>
                  </div>
                </div>
              </div>
              {/* ACTION BUTTONS */}
              <div className="pt-3 border-t border-hairline flex flex-col gap-2">
                {/* PRIMARY ROOT & BACKUP CONFIG + DELETE */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleOpenConfigModal(srv)}
                    className="btn-primary text-xs py-2 px-3 flex-1 flex items-center justify-center gap-1.5 shadow-xs"
                  >
                    <Key className="w-3.5 h-3.5" />
                    <span>{srv.status === 'provisioning' ? 'Complete Setup' : 'Edit Server Details'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleTerminate(srv.id, srv.domain)}
                    className="p-2 rounded-md border border-hairline text-ink-subtle hover:text-rose-600 hover:bg-rose-50 hover:border-rose-200 transition-colors shrink-0"
                    title="Permanently Delete Node"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {/* ADMIN LIFECYCLE CONTROLS: RENEW / SUSPEND / REACTIVATE / CANCEL */}
                <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-hairline/70 font-mono text-[11px]">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleOpenAdminRenewModal(srv)}
                    className="py-1.5 px-2 rounded-md border border-emerald-200 bg-emerald-50/70 text-emerald-800 hover:bg-emerald-600 hover:text-white hover:border-emerald-600 font-semibold flex items-center justify-center gap-1 transition-colors"
                    title="Extend Renewal Date / Renew Subscription"
                  >
                    <Calendar className="w-3 h-3" />
                    <span>Renew</span>
                  </button>

                  {isSuspended || isCancelled ? (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleReactivate(srv)}
                      className="py-1.5 px-2 rounded-md border border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-600 hover:text-white hover:border-blue-600 font-semibold flex items-center justify-center gap-1 transition-colors"
                      title="Reactivate service to Running"
                    >
                      <PlayCircle className="w-3 h-3" />
                      <span>Reactivate</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleOpenLifecycleModal('suspend', srv)}
                      className="py-1.5 px-2 rounded-md border border-orange-200 bg-orange-50 text-orange-800 hover:bg-orange-600 hover:text-white hover:border-orange-600 font-semibold flex items-center justify-center gap-1 transition-colors"
                      title="Suspend Customer Service"
                    >
                      <PauseCircle className="w-3 h-3" />
                      <span>Suspend</span>
                    </button>
                  )}

                  {!isCancelled ? (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleOpenLifecycleModal('cancel', srv)}
                      className="py-1.5 px-2 rounded-md border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-600 hover:text-white hover:border-rose-600 font-semibold flex items-center justify-center gap-1 transition-colors"
                      title="Cancel Service (Keep History & Invoices)"
                    >
                      <Ban className="w-3 h-3" />
                      <span>Cancel</span>
                    </button>
                  ) : (
                    <span className="py-1.5 px-2 rounded-md border border-hairline bg-neutral-surface text-ink-muted font-semibold flex items-center justify-center text-[10px]">
                      Cancelled
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* CONFIGURE ROOT CREDENTIALS & BACKUP ADDON MODAL */}
      {showConfigModal && selectedConfigService && (
        <div className="fixed inset-0 z-50 bg-ink/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveConfig}
            className="card-clean p-6 sm:p-8 bg-white border border-hairline rounded-2xl max-w-xl w-full space-y-5 shadow-2xl overflow-y-auto max-h-[92vh]"
          >
            {/* MODAL HEADER */}
            <div className="flex items-start justify-between pb-3 border-b border-hairline">
              <div>
                <span className="text-[10px] font-mono font-bold text-crimson uppercase tracking-wider">
                  ADMIN NOC PROVISIONING
                </span>
                <h3 className="font-display font-bold text-xl text-ink">
                  Server Details &amp; Login
                </h3>
                <p className="text-xs text-ink-muted font-body mt-0.5">
                  Server: <strong className="text-ink">{selectedConfigService.domain}</strong> • Client: <strong className="text-ink">{selectedConfigService.userName}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowConfigModal(false)}
                className="p-1.5 rounded-lg bg-neutral-surface border border-hairline text-ink"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 font-mono text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="cfg-ip" className="block text-ink font-semibold mb-1">IP Address or Host</label>
                  <input
                    id="cfg-ip"
                    type="text"
                    value={configIp}
                    onChange={(e) => setConfigIp(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-white border border-hairline text-ink focus:border-crimson focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="cfg-node" className="block text-ink font-semibold mb-1">Location</label>
                  <input
                    id="cfg-node"
                    type="text"
                    value={configNode}
                    onChange={(e) => setConfigNode(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-white border border-hairline text-ink focus:border-crimson focus:outline-none"
                  />
                </div>
              </div>
              {selectedConfigService.status === 'provisioning' && (
                <label className="flex items-center gap-2.5 p-3 rounded-lg bg-emerald-50 border border-emerald-200 cursor-pointer">
                  <input type="checkbox" checked={configLive} onChange={(e) => setConfigLive(e.target.checked)} className="w-4 h-4" />
                  <span className="text-ink font-medium">Setup is finished: mark the service as running for the customer</span>
                </label>
              )}

              {/* SECTION: ROOT CREDENTIALS */}
              <div className="p-4 rounded-xl bg-neutral-surface border border-hairline space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-ink font-bold text-xs uppercase">
                    <Key className="w-3.5 h-3.5 text-crimson" />
                    <span>Root SSH Credentials</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setConfigRootPassword(generatePassword())}
                    className="text-[10px] font-mono text-crimson hover:underline flex items-center gap-1"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>Generate Password</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-ink font-semibold mb-1">Root Username *</label>
                    <input
                      type="text"
                      required
                      value={configRootUser}
                      onChange={(e) => setConfigRootUser(e.target.value)}
                      placeholder="root"
                      className="w-full px-3 py-2 rounded-lg bg-white border border-hairline text-ink focus:border-crimson focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-ink font-semibold mb-1">SSH Port *</label>
                    <input
                      type="number"
                      required
                      value={configSshPort}
                      onChange={(e) => setConfigSshPort(Number(e.target.value))}
                      placeholder="22"
                      className="w-full px-3 py-2 rounded-lg bg-white border border-hairline text-ink focus:border-crimson focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-ink font-semibold mb-1">Root Password (must be the one set on the server)</label>
                  <div className="relative">
                    <input
                      type={showPasswordPlain ? 'text' : 'password'}
                      value={configRootPassword}
                      onChange={(e) => setConfigRootPassword(e.target.value)}
                      placeholder="Enter strong password for client"
                      className="w-full px-3 py-2 pr-20 rounded-lg bg-white border border-hairline text-ink focus:border-crimson focus:outline-none font-mono tracking-wider"
                    />
                    <div className="absolute right-2 top-2 flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setShowPasswordPlain(!showPasswordPlain)}
                        className="p-1 hover:text-crimson text-ink-muted"
                        title={showPasswordPlain ? 'Hide' : 'Show'}
                      >
                        {showPasswordPlain ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopy(configRootPassword, 'config-pass', 'Password')}
                        className="p-1 hover:text-crimson text-ink-muted"
                        title="Copy"
                      >
                        {copiedKey === 'config-pass' ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="p-2.5 rounded-lg bg-ink text-white text-[11px] flex items-center justify-between">
                  <span className="text-ink-subtle">Client SSH Command:</span>
                  <code className="text-emerald-400">
                    ssh {configRootUser}@{configIp || 'address'} -p {configSshPort}
                  </code>
                </div>
              </div>

              {/* SECTION: CONTROL PANEL (OPTIONAL) */}
              <div className="p-4 rounded-xl bg-neutral-surface border border-hairline space-y-3">
                <div className="flex items-center gap-1.5 text-ink font-bold text-xs uppercase">
                  <Server className="w-3.5 h-3.5 text-blue-600" />
                  <span>Control Panel Access (cPanel / DirectAdmin / Webmin)</span>
                </div>

                <div>
                  <label className="block text-ink font-semibold mb-1">Control Panel URL</label>
                  <input
                    type="text"
                    value={configControlPanelUrl}
                    onChange={(e) => setConfigControlPanelUrl(e.target.value)}
                    placeholder="https://srv1.neurahost.in:2083"
                    className="w-full px-3 py-2 rounded-lg bg-white border border-hairline text-ink focus:border-crimson focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-ink font-semibold mb-1">Panel Username</label>
                    <input
                      type="text"
                      value={configControlPanelUser}
                      onChange={(e) => setConfigControlPanelUser(e.target.value)}
                      placeholder="admin_user"
                      className="w-full px-3 py-2 rounded-lg bg-white border border-hairline text-ink focus:border-crimson focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-ink font-semibold mb-1">Panel Password</label>
                    <input
                      type="text"
                      value={configControlPanelPassword}
                      onChange={(e) => setConfigControlPanelPassword(e.target.value)}
                      placeholder="••••••••••••"
                      className="w-full px-3 py-2 rounded-lg bg-white border border-hairline text-ink focus:border-crimson focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* SECTION: BACKUP ADDON ATTACHMENT */}
              <div className="p-4 rounded-xl bg-purple-50/70 border border-purple-200 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-purple-700" />
                    <div>
                      <span className="font-bold text-purple-950 block text-xs uppercase">
                        Customer has the backup addon
                      </span>
                      <span className="text-[10px] text-purple-800">
                        A note for staff. Schedule real backups under Admin, Backups.
                      </span>
                    </div>
                  </div>

                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={configHasBackup}
                      onChange={(e) => setConfigHasBackup(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-hairline peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-purple-600"></div>
                  </label>
                </div>

                {configHasBackup && (
                  <div>
                    <label className="block text-purple-950 font-semibold mb-1">
                      Backup Policy &amp; Retention Details
                    </label>
                    <input
                      type="text"
                      value={configBackupDetails}
                      onChange={(e) => setConfigBackupDetails(e.target.value)}
                      placeholder="e.g. Daily at 03:00, kept for 7 days"
                      className="w-full px-3 py-2 rounded-lg bg-white border border-purple-300 text-ink focus:border-purple-600 focus:outline-none"
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-hairline">
              <button
                type="button"
                onClick={() => setShowConfigModal(false)}
                className="btn-secondary text-xs py-2 px-3.5"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={savingConfig}
                className="btn-primary text-xs py-2 px-4 flex items-center gap-1.5 shadow-sm"
              >
                {savingConfig ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Save</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* PROVISION NEW NODE MODAL */}
      {showProvisionModal && (
        <div className="fixed inset-0 z-50 bg-ink/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full border border-hairline shadow-2xl overflow-hidden font-body text-xs">
            <div className="p-4 bg-neutral-surface border-b border-hairline flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Server className="w-4 h-4 text-crimson" />
                <h3 className="font-mono font-bold text-ink">
                  Add a Service for a Customer
                </h3>
              </div>
              <button
                onClick={() => setShowProvisionModal(false)}
                className="p-1 rounded-md text-ink-muted hover:text-ink"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleProvision} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
              {/* SERVICE SOURCE TOGGLE: CUSTOM PLAN VS SAVED VENDOR INVENTORY */}
              <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-neutral-surface border border-hairline font-mono text-[11px]">
                <button
                  type="button"
                  onClick={() => setProvisionSource('custom')}
                  className={`py-2 px-3 rounded-md font-semibold transition-colors ${provisionSource === 'custom'
                    ? 'bg-white text-ink shadow-xs border border-hairline'
                    : 'text-ink-muted hover:text-ink'
                    }`}
                >
                  Standard / Custom Plan
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProvisionSource('vendor');
                    const first = vendorStock[0];
                    if (first) {
                      setSelectedVendorAssetId(first.id);
                      setCustomSellingPriceINR(Math.round((first.vendorCostINR || 1000) * 1.4));
                    }
                  }}
                  className={`py-2 px-3 rounded-md font-semibold transition-colors ${provisionSource === 'vendor'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                    }`}
                >
                  From Vendor Stock ({vendorStock.length})
                </button>
              </div>

              <div>
                <label className="block font-mono text-ink font-semibold mb-1">
                  Primary Domain / FQDN Hostname *
                </label>
                <input
                  type="text"
                  required
                  value={newDomain}
                  onChange={(e) => setNewDomain(e.target.value)}
                  placeholder="e.g. staging.clientbrand.in"
                  className="w-full h-10 px-3 rounded-md bg-neutral-surface border border-hairline font-mono text-xs text-ink focus:border-crimson focus:outline-none"
                />
              </div>

              {provisionSource === 'vendor' ? (
                <div className="p-3.5 rounded-lg bg-amber-50/60 border border-amber-200 space-y-3 font-mono text-xs">
                  <div>
                    <label className="block text-ink font-semibold mb-1">
                      Select Saved Vendor Service (Stock Pool) *
                    </label>
                    <select
                      required
                      value={selectedVendorAssetId}
                      onChange={(e) => {
                        const vid = e.target.value;
                        setSelectedVendorAssetId(vid);
                        const item = vendorStock.find((a) => a.id === vid);
                        if (item) {
                          setCustomSellingPriceINR(Math.round((item.vendorCostINR || 1000) * 1.4));
                        }
                      }}
                      className="w-full h-10 px-3 rounded-md bg-white border border-amber-300 text-ink focus:border-crimson focus:outline-none"
                    >
                      {vendorStock.length === 0 ? (
                        <option value="">No unallocated vendor services in stock</option>
                      ) : (
                        vendorStock.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.serviceName} — {v.vendorName} (Cost ₹{v.vendorCostINR.toLocaleString('en-IN')}/mo • {v.serverIpOrHost || v.id})
                          </option>
                        ))
                      )}
                    </select>
                  </div>

                  {(() => {
                    const picked = vendorStock.find((a) => a.id === selectedVendorAssetId);
                    const cost = picked?.vendorCostINR || 0;
                    const sell = Number(customSellingPriceINR) || 0;
                    const profit = sell - cost;
                    const margin = sell > 0 ? Math.round((profit / sell) * 100) : 0;
                    return (
                      <>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-ink font-semibold mb-1">
                              Customer Monthly Price (₹) *
                            </label>
                            <input
                              type="number"
                              required
                              min={0}
                              value={customSellingPriceINR}
                              onChange={(e) => setCustomSellingPriceINR(Number(e.target.value))}
                              className="w-full h-10 px-3 rounded-md bg-white border border-hairline font-bold text-crimson focus:border-crimson focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-ink font-semibold mb-1">
                              Term Duration
                            </label>
                            <select
                              value={customDurationMonths}
                              onChange={(e) => setCustomDurationMonths(Number(e.target.value))}
                              className="w-full h-10 px-3 rounded-md bg-white border border-hairline text-ink focus:border-crimson focus:outline-none"
                            >
                              <option value={1}>1 Month</option>
                              <option value={3}>3 Months</option>
                              <option value={6}>6 Months</option>
                              <option value={12}>12 Months</option>
                            </select>
                          </div>
                        </div>

                        {picked && (
                          <div className="p-2.5 rounded bg-emerald-50 border border-emerald-200 flex items-center justify-between text-[11px] text-emerald-900">
                            <span>Vendor Cost: ₹{cost.toLocaleString('en-IN')}/mo</span>
                            <span className="font-bold">
                              Net Profit: {profit >= 0 ? '+' : '-'}₹{Math.abs(profit).toLocaleString('en-IN')}/mo ({margin}%)
                            </span>
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>
              ) : (
                <div>
                  <label className="block font-mono text-ink font-semibold mb-1">
                    Hosting Plan Tier *
                  </label>
                  <select
                    required
                    value={newPlan}
                    onChange={(e) => {
                      const plan = plans.find((p) => p.name === e.target.value);
                      setNewPlan(e.target.value);
                      if (plan) setNewPrice(plan.priceMonthly);
                    }}
                    className="w-full h-10 px-3 rounded-md bg-neutral-surface border border-hairline font-mono text-xs text-ink focus:border-crimson focus:outline-none"
                  >
                    <option value="">Choose a plan from the catalog</option>
                    {plans.map((p) => (
                      <option key={p.id} value={p.name}>
                        {p.name} (₹{p.priceMonthly.toLocaleString('en-IN')}/mo)
                      </option>
                    ))}
                  </select>
                  <div className="grid grid-cols-2 gap-4 mt-3">
                    <div>
                      <label htmlFor="new-price" className="block font-mono text-ink font-semibold mb-1">Monthly Price (₹) *</label>
                      <input
                        id="new-price"
                        type="number"
                        min={0}
                        required
                        value={newPrice}
                        onChange={(e) => setNewPrice(Number(e.target.value))}
                        className="w-full h-10 px-3 rounded-md bg-neutral-surface border border-hairline font-mono text-xs text-ink focus:border-crimson focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="new-term" className="block font-mono text-ink font-semibold mb-1">Paid Until</label>
                      <select
                        id="new-term"
                        value={customDurationMonths}
                        onChange={(e) => setCustomDurationMonths(Number(e.target.value))}
                        className="w-full h-10 px-3 rounded-md bg-neutral-surface border border-hairline font-mono text-xs text-ink focus:border-crimson focus:outline-none"
                      >
                        <option value={1}>1 month from today</option>
                        <option value={3}>3 months from today</option>
                        <option value={6}>6 months from today</option>
                        <option value={12}>12 months from today</option>
                      </select>
                    </div>
                  </div>                </div>
              )}

              <div>
                <label htmlFor="new-ip" className="block font-mono text-ink font-semibold mb-1">IP Address or Host</label>
                <input
                  id="new-ip"
                  type="text"
                  value={newIp}
                  onChange={(e) => setNewIp(e.target.value)}
                  placeholder={provisionSource === 'vendor' ? 'Leave empty to use the address of the vendor item' : 'Leave empty if the server is not ready yet'}
                  className="w-full h-10 px-3 rounded-md bg-neutral-surface border border-hairline font-mono text-xs text-ink focus:border-crimson focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-mono text-ink font-semibold mb-1">
                    Cluster Region *
                  </label>
                  <select
                    disabled={provisionSource === 'vendor'}
                    value={newNode}
                    onChange={(e) => setNewNode(e.target.value as any)}
                    className="w-full h-10 px-3 rounded-md bg-neutral-surface border border-hairline font-mono text-xs text-ink focus:border-crimson focus:outline-none"
                  >
                    <option value="Mumbai BOM-1">Mumbai BOM-1</option>
                    <option value="Bengaluru BLR-1">Bengaluru BLR-1</option>
                    <option value="Delhi DEL-1">Delhi DEL-1</option>
                    <option value="Hyderabad HYD-1">Hyderabad HYD-1</option>
                  </select>
                </div>

                <div>
                  <label className="block font-mono text-ink font-semibold mb-1">
                    Assign To Client *
                  </label>
                  <select
                    required
                    value={newUserId}
                    onChange={(e) => setNewUserId(e.target.value)}
                    className="w-full h-10 px-3 rounded-md bg-neutral-surface border border-hairline font-mono text-xs text-ink focus:border-crimson focus:outline-none"
                  >
                    <option value="">{usersList.length === 0 ? 'No customers yet' : 'Choose a customer'}</option>
                    {usersList.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.email})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-mono text-ink font-semibold">
                    Root Password set on the server
                  </label>
                  <button
                    type="button"
                    onClick={() => setNewRootPassword(generatePassword())}
                    className="text-[10px] font-mono text-crimson hover:underline"
                  >
                    Generate
                  </button>
                </div>
                <input
                  type="text"
                  value={newRootPassword}
                  onChange={(e) => setNewRootPassword(e.target.value)}
                  className="w-full h-10 px-3 rounded-md bg-neutral-surface border border-hairline font-mono text-xs text-ink focus:border-crimson focus:outline-none"
                />
              </div>

              <div className="p-3 bg-purple-50 rounded-lg border border-purple-200 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-purple-700" />
                  <span className="font-mono text-[11px] font-semibold text-purple-900">
                    Customer has the backup addon
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={newHasBackup}
                  onChange={(e) => setNewHasBackup(e.target.checked)}
                  className="text-purple-600 rounded focus:ring-purple-500 w-4 h-4"
                />
              </div>

              <div className="pt-4 border-t border-hairline flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowProvisionModal(false)}
                  className="btn-secondary text-xs py-2 px-3.5"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={provisioning}
                  className="btn-primary text-xs py-2 px-4"
                >
                  {provisioning ? 'Adding...' : 'Add Service'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SUSPEND / CANCEL SERVICE MODAL */}
      {lifecycleModal && (
        <div className="fixed inset-0 z-50 bg-ink/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmLifecycle}
            className="card-clean p-6 bg-white border border-hairline rounded-2xl max-w-md w-full space-y-5 shadow-2xl"
          >
            <div className="flex items-start justify-between pb-3 border-b border-hairline">
              <div>
                <span
                  className={`text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded ${lifecycleModal.mode === 'suspend'
                    ? 'bg-orange-50 text-orange-800 border border-orange-200'
                    : 'bg-rose-50 text-rose-800 border border-rose-200'
                    }`}
                >
                  {lifecycleModal.mode === 'suspend' ? 'SUSPEND SERVICE ACCESS' : 'CANCEL SERVICE SUBSCRIPTION'}
                </span>
                <h3 className="font-display font-bold text-lg text-ink mt-1.5">
                  {lifecycleModal.service.domain}
                </h3>
                <p className="font-mono text-[11px] text-ink-muted">
                  Client: {lifecycleModal.service.userName} • {lifecycleModal.service.planName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLifecycleModal(null)}
                className="p-1.5 rounded-lg bg-neutral-surface border border-hairline text-ink hover:text-crimson"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div
              className={`p-3 rounded-lg font-body text-xs border ${lifecycleModal.mode === 'suspend'
                ? 'bg-orange-50/70 border-orange-200 text-orange-950'
                : 'bg-rose-50/70 border-rose-200 text-rose-950'
                }`}
            >
              {lifecycleModal.mode === 'suspend'
                ? 'Suspending locks customer server credentials and displays a suspension notice in their portal. You can reactivate or renew anytime.'
                : 'Cancelling marks this service as Cancelled while keeping billing & GST invoice history intact. You can still reactivate it later from Admin.'}
            </div>

            <div>
              <label className="block font-mono text-xs font-semibold text-ink mb-1.5">
                Reason / Admin Note
              </label>
              <input
                type="text"
                value={lifecycleReason}
                onChange={(e) => setLifecycleReason(e.target.value)}
                placeholder="Enter reason visible in audit log & client notice"
                className="w-full h-10 px-3 rounded-lg bg-neutral-surface border border-hairline font-mono text-xs text-ink focus:border-crimson focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-hairline">
              <button
                type="button"
                onClick={() => setLifecycleModal(null)}
                className="btn-secondary text-xs py-2 px-3.5"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={lifecycleSubmitting}
                className={`text-xs py-2 px-4 rounded-lg font-semibold text-white flex items-center gap-1.5 transition-colors ${lifecycleModal.mode === 'suspend'
                  ? 'bg-orange-600 hover:bg-orange-700'
                  : 'bg-rose-600 hover:bg-rose-700'
                  }`}
              >
                {lifecycleModal.mode === 'suspend' ? (
                  <PauseCircle className="w-3.5 h-3.5" />
                ) : (
                  <Ban className="w-3.5 h-3.5" />
                )}
                <span>
                  {lifecycleSubmitting
                    ? 'Updating...'
                    : lifecycleModal.mode === 'suspend'
                      ? 'Confirm Suspend'
                      : 'Confirm Cancel'}
                </span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ADMIN RENEW SERVICE MODAL */}
      {renewModalService && (
        <div className="fixed inset-0 z-50 bg-ink/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleAdminRenewSubmit}
            className="card-clean p-6 bg-white border border-hairline rounded-2xl max-w-md w-full space-y-5 shadow-2xl"
          >
            <div className="flex items-start justify-between pb-3 border-b border-hairline">
              <div>
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                  ADMIN RENEWAL &amp; EXTENSION
                </span>
                <h3 className="font-display font-bold text-lg text-ink mt-1.5">
                  {renewModalService.domain}
                </h3>
                <p className="font-mono text-[11px] text-ink-muted">
                  Current Expiry: <strong>{renewModalService.renewalDate}</strong> • Status: {renewModalService.status}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRenewModalService(null)}
                className="p-1.5 rounded-lg bg-neutral-surface border border-hairline text-ink hover:text-crimson"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 font-mono text-xs">
              <span className="block font-semibold text-ink">1-Click Term Extension</span>
              <div className="grid grid-cols-4 gap-2">
                {[
                  { m: 1, label: '+1 Month' },
                  { m: 3, label: '+3 Months' },
                  { m: 6, label: '+6 Months' },
                  { m: 12, label: '+1 Year' },
                ].map((opt) => (
                  <button
                    key={opt.m}
                    type="button"
                    onClick={() => {
                      setRenewExtendMonths(opt.m);
                      setRenewCustomDate(computeExtendedDate(renewModalService.renewalDate, opt.m));
                    }}
                    className={`py-2 px-2 rounded-lg border text-center font-semibold transition-colors ${renewExtendMonths === opt.m
                      ? 'bg-crimson text-white border-crimson'
                      : 'bg-neutral-surface text-ink border-hairline hover:border-ink'
                      }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 font-mono text-xs">
              <div>
                <label className="block font-semibold text-ink mb-1">New Renewal Date *</label>
                <input
                  type="date"
                  required
                  value={renewCustomDate}
                  onChange={(e) => setRenewCustomDate(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-neutral-surface border border-hairline text-ink font-semibold focus:border-crimson focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-ink mb-1">Monthly Rate (₹ INR)</label>
                <input
                  type="number"
                  min={0}
                  value={renewRateInput}
                  onChange={(e) => setRenewRateInput(Number(e.target.value))}
                  className="w-full h-10 px-3 rounded-lg bg-neutral-surface border border-hairline text-ink font-semibold focus:border-crimson focus:outline-none"
                />
              </div>
            </div>

            <label className="flex items-center gap-2.5 p-3 rounded-lg bg-neutral-surface border border-hairline cursor-pointer font-mono text-xs">
              <input
                type="checkbox"
                checked={renewReactivate}
                onChange={(e) => setRenewReactivate(e.target.checked)}
                className="w-4 h-4 rounded text-crimson"
              />
              <span className="text-ink font-medium">
                Set service status to <strong>Running</strong> (reactivate if suspended/cancelled)
              </span>
            </label>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-hairline">
              <button
                type="button"
                onClick={() => setRenewModalService(null)}
                className="btn-secondary text-xs py-2 px-3.5"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={renewSubmitting}
                className="btn-primary text-xs py-2 px-4 flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${renewSubmitting ? 'animate-spin' : ''}`} />
                <span>{renewSubmitting ? 'Renewing...' : 'Save & Renew Service'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

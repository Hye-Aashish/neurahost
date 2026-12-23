import { addMonths, cycleMonths, toDateOnly } from './billing-cycle';
import crypto from 'crypto';
import path from 'path';
import { checkMongoHealth, withDbFallback } from './mongodb';
import { encryptSecret, decryptSecret, escapeRegex } from './auth';
import { LocalStore, NxRepo, readJsonFile, writeJsonFile } from './mongo/base-repo';
import { repos, DEFAULT_ORG_ID, genId, nextSequence } from './mongo/repositories';

export interface SshKeyItem {
  id: string;
  label: string;
  key: string;
  fingerprint: string;
  createdAt: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'client';
  company: string;
  gstin?: string;
  phone?: string;
  address?: string;
  city?: string;
  state?: string;
  pinCode?: string;
  walletBalance?: number;
  sshKeys?: SshKeyItem[];
  twoFactorEnabled?: boolean;
  /** Encrypted TOTP secret. Two-factor login applies only when this is set and enabled. */
  totpSecretEnc?: string;
  /** Limits an admin account to a staff role. Unset means full access. */
  roleSlug?: string;
  createdAt: string;
  password?: string;
}

export interface DnsRecord {
  id: string;
  type: 'A' | 'AAAA' | 'CNAME' | 'MX' | 'TXT' | 'NS' | 'SRV';
  name: string;
  value: string;
  ttl: number;
  priority?: number;
}

export interface DomainItem {
  id: string;
  userId: string;
  userName: string;
  domain: string;
  status: 'active' | 'pending' | 'expired' | 'suspended';
  registrationDate: string;
  expiryDate: string;
  autoRenew: boolean;
  whoisPrivacy: boolean;
  nameservers: string[];
  dnsRecords: DnsRecord[];
  sslStatus: 'active' | 'provisioning' | 'expired';
  createdAt: string;
}

export interface BackupSnapshot {
  id: string;
  userId: string;
  userName: string;
  serviceId?: string;
  serverName: string;
  domain: string;
  sizeMB: number;
  type: 'automated_daily' | 'manual_snapshot';
  status: 'completed' | 'in_progress' | 'failed';
  datacenter: string;
  createdAt: string;
}

export interface CrmNote {
  id: string;
  text: string;
  author: string;
  timestamp: string;
}

export interface CrmClient {
  id: string;
  name: string;
  email: string;
  phone: string;
  company: string;
  gstin?: string;
  city: string;
  state: string;
  stage: 'lead' | 'contacted' | 'proposal' | 'active' | 'vip' | 'inactive';
  leadSource: string;
  dealValueINR: number;
  totalSpendINR: number;
  activeServicesCount: number;
  assignedRep: string;
  notes: CrmNote[];
  createdAt: string;
  updatedAt: string;
}

export interface OrderItem {
  id: string;
  planId: string;
  planName: string;
  billingCycle: 'monthly' | 'annual' | 'triennial';
  unitPrice: number;
  domain?: string;
  addOns?: {
    dedicatedIP?: boolean;
    prioritySupport?: boolean;
    extraStorageGB?: number;
  };
}

export interface Order {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  company?: string;
  gstin?: string;
  billingAddress?: string;
  billingState?: string;
  items: OrderItem[];
  subtotal: number;
  gst18: number;
  grandTotal: number;
  couponCode?: string;
  discountAmount?: number;
  paymentMethod: 'upi' | 'card' | 'netbanking' | 'wallet';
  paymentStatus: 'paid' | 'pending' | 'failed';
  orderStatus: 'active' | 'provisioning' | 'suspended' | 'cancelled';
  invoiceNumber: string;
  idempotencyKey?: string;
  transactionRef?: string;
  renewalServiceId?: string;
  durationMonths?: number;
  createdAt: string;
}

export interface WalletTransaction {
  id: string;
  userId: string;
  type: 'credit' | 'debit';
  amountINR: number;
  description: string;
  paymentMethod: 'upi' | 'card' | 'netbanking' | 'wallet';
  status: 'completed' | 'failed';
  referenceId?: string;
  idempotencyKey?: string;
  createdAt: string;
}

export interface ServiceNode {
  id: string;
  orderId?: string;
  userId: string;
  userName: string;
  planName: string;
  domain: string;
  ip: string;
  /** One of the Indian regions, or the location of a resold server. */
  node: 'Mumbai BOM-1' | 'Bengaluru BLR-1' | 'Delhi DEL-1' | 'Hyderabad HYD-1' | (string & {});
  status: 'running' | 'restarting' | 'stopped' | 'provisioning' | 'suspended' | 'cancelled';
  cpu: number;
  ram: number;
  storage: number;
  bandwidthGB: number;
  renewalDate: string;
  monthlyCost: number;
  createdAt: string;
  suspensionReason?: string;
  suspendedAt?: string;
  cancelledAt?: string;
  cancellationReason?: string;
  vendorAssetId?: string;
  vendorName?: string;
  vendorCostINR?: number;
  rootUser?: string;
  rootPassword?: string;
  sshPort?: number;
  loginInstructions?: string;
  controlPanelUrl?: string;
  controlPanelUser?: string;
  controlPanelPassword?: string;
  hasBackupAddon?: boolean;
  backupDetails?: string;
  /** Payment that last extended this service, so one payment cannot extend it twice. */
  lastRenewalRef?: string;
  /** The customer agreed to monthly renewal from the wallet. */
  autoRenew?: boolean;
  /** Expiry date for which the customer was told that the wallet balance is too low. */
  autoRenewNotice?: string;
}

export interface TicketMessage {
  id: string;
  sender: 'client' | 'admin';
  senderName: string;
  message: string;
  timestamp: string;
}

export interface Ticket {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  subject: string;
  department: 'Technical NOC' | 'Billing & GST' | 'Site Migration' | 'Sales';
  priority: 'critical' | 'high' | 'medium' | 'low';
  status: 'open' | 'in-progress' | 'resolved' | 'closed';
  createdAt: string;
  updatedAt: string;
  messages: TicketMessage[];
}

export interface ServiceCategory {
  id: string;
  slug: string;
  name: string;
  description?: string;
  icon?: string;
  badge?: string;
  isSystem?: boolean;
  order: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface PlanItem {
  id: string;
  name: string;
  category: string;
  serviceType?: 'hosting' | 'other_service' | 'addon' | 'license' | 'domain' | 'security';
  priceMonthly: number;
  priceAnnualMonthly: number;
  billingInterval?: 'monthly' | 'annual' | 'one-time';
  cores: string;
  ram: string;
  storage: string;
  bandwidth: string;
  features: string[];
  suitableFor?: string;
  badge?: string;
  isActive: boolean;
  order?: number;
  createdAt?: string;
}

export interface Coupon {
  id: string;
  code: string;
  discountType: 'percentage' | 'fixed_inr';
  discountValue: number;
  minOrderValueINR?: number;
  maxUsageLimit?: number;
  timesUsed: number;
  expiryDate?: string;
  isActive: boolean;
  createdAt: string;
}

export interface ResellerAsset {
  id: string;
  serviceName: string;
  category: 'dedicated' | 'vps' | 'cloud' | 'ip_subnet' | 'license' | 'storage';
  vendorName: string;
  vendorOrderId?: string;
  vendorCostINR: number;
  vendorBillingCycle: 'monthly' | 'quarterly' | 'annual' | 'one-time';
  vendorPurchaseDate: string;
  vendorRenewalDate: string;
  serverIpOrHost?: string;
  datacenterLocation: string;
  specs: {
    cpu?: string;
    ram?: string;
    storage?: string;
    bandwidth?: string;
    os?: string;
  };
  clientId?: string;
  clientName: string;
  clientEmail: string;
  clientCompany?: string;
  clientSellingPriceINR: number;
  clientBillingCycle: 'monthly' | 'quarterly' | 'semi-annual' | 'annual';
  clientDurationMonths: number;
  allocationDate: string;
  serviceExpiryDate: string;
  status: 'active' | 'expiring_soon' | 'expired' | 'unallocated_stock' | 'suspended' | 'cancelled';
  /** Whether the vendor renews this by itself. It does not charge the customer. */
  autoRenew: boolean;
  linkedServiceId?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLog {
  id: string;
  type: 'auth' | 'order' | 'server' | 'ticket' | 'crm' | 'plan' | 'system';
  action: string;
  detail: string;
  actor: string;
  timestamp: string;
}

const DB_FILE = path.join(process.cwd(), 'data', 'db.json');

export function computeResellerAnalytics(resellerAssets: ResellerAsset[], services: ServiceNode[] = []) {
  let totalCostMonthly = 0;
  let allocatedCostMonthly = 0;
  let stockHoldingCostMonthly = 0;
  let totalRevenueMonthly = 0;
  let expiringSoonCount = 0;
  let unallocatedCount = 0;
  let allocatedCount = 0;

  const vendorMap = new Map<
    string,
    {
      vendorName: string;
      totalUnits: number;
      inStockUnits: number;
      allocatedUnits: number;
      monthlyCost: number;
      monthlyRevenue: number;
      netProfit: number;
      marginPercent: number;
    }
  >();

  const customerMap = new Map<
    string,
    {
      clientName: string;
      serviceCount: number;
      monthlyRevenue: number;
      vendorCost: number;
      netProfit: number;
    }
  >();

  const trackedServiceIds = new Set<string>();

  for (const a of resellerAssets) {
    if (a.status === 'cancelled') continue;
    const costMo = Number(a.vendorCostINR) || 0;
    const isStock = a.status === 'unallocated_stock';
    const isBilled = a.status === 'active' || a.status === 'expiring_soon';
    const sellMo = isBilled ? Number(a.clientSellingPriceINR) || 0 : 0;

    totalCostMonthly += costMo;
    if (isStock) {
      unallocatedCount++;
      stockHoldingCostMonthly += costMo;
    } else {
      allocatedCount++;
      allocatedCostMonthly += costMo;
    }
    if (isBilled) {
      totalRevenueMonthly += sellMo;
    }
    if (a.status === 'expiring_soon') {
      expiringSoonCount++;
    }
    if (a.linkedServiceId) {
      trackedServiceIds.add(a.linkedServiceId);
    }

    const vKey = a.vendorName?.trim() || 'Other Vendor';
    const vEntry = vendorMap.get(vKey) || {
      vendorName: vKey,
      totalUnits: 0,
      inStockUnits: 0,
      allocatedUnits: 0,
      monthlyCost: 0,
      monthlyRevenue: 0,
      netProfit: 0,
      marginPercent: 0,
    };
    vEntry.totalUnits += 1;
    if (isStock) vEntry.inStockUnits += 1;
    else vEntry.allocatedUnits += 1;
    vEntry.monthlyCost += costMo;
    vEntry.monthlyRevenue += sellMo;
    vendorMap.set(vKey, vEntry);

    if (!isStock && a.clientName && a.clientName !== 'Unallocated Inventory' && isBilled) {
      const cEntry = customerMap.get(a.clientName) || {
        clientName: a.clientName,
        serviceCount: 0,
        monthlyRevenue: 0,
        vendorCost: 0,
        netProfit: 0,
      };
      cEntry.serviceCount += 1;
      cEntry.monthlyRevenue += sellMo;
      cEntry.vendorCost += costMo;
      customerMap.set(a.clientName, cEntry);
    }
  }

  // Include direct active ServiceNodes not already tracked via a linked ResellerAsset
  for (const s of services) {
    if (s.status !== 'running' || trackedServiceIds.has(s.id)) continue;
    const rev = Number(s.monthlyCost) || 0;
    const vCost = Number(s.vendorCostINR) || 0;
    const cName = s.userName || 'Client';
    const cEntry = customerMap.get(cName) || {
      clientName: cName,
      serviceCount: 0,
      monthlyRevenue: 0,
      vendorCost: 0,
      netProfit: 0,
    };
    cEntry.serviceCount += 1;
    cEntry.monthlyRevenue += rev;
    cEntry.vendorCost += vCost;
    customerMap.set(cName, cEntry);
  }

  const allocatedProfitMonthly = totalRevenueMonthly - allocatedCostMonthly;
  const netProfitMonthly = totalRevenueMonthly - totalCostMonthly;
  const marginPercent =
    totalRevenueMonthly > 0 ? Math.round((netProfitMonthly / totalRevenueMonthly) * 100) : 0;

  const vendorBreakdown = Array.from(vendorMap.values())
    .map((v) => {
      const net = v.monthlyRevenue - v.monthlyCost;
      const pct = v.monthlyRevenue > 0 ? Math.round((net / v.monthlyRevenue) * 100) : 0;
      return { ...v, netProfit: net, marginPercent: pct };
    })
    .sort((a, b) => b.netProfit - a.netProfit);

  const customerProfitability = Array.from(customerMap.values())
    .map((c) => ({ ...c, netProfit: c.monthlyRevenue - c.vendorCost }))
    .sort((a, b) => b.netProfit - a.netProfit);

  return {
    totalAssets: resellerAssets.length,
    allocatedCount,
    unallocatedCount,
    expiringSoonCount,
    totalCostMonthly,
    allocatedCostMonthly,
    stockHoldingCostMonthly,
    totalRevenueMonthly,
    allocatedProfitMonthly,
    netProfitMonthly,
    marginPercent,
    vendorBreakdown,
    customerProfitability,
  };
}

// ---------------------------------------------------------------------------
// Storage: MongoDB, or data/db.json in development when MongoDB is unreachable
// ---------------------------------------------------------------------------

function jsonStore<T>(key: string): LocalStore<T> {
  return {
    read: () => readJsonFile<Record<string, any>>(DB_FILE, {})[key] || [],
    write: (rows) => writeJsonFile(DB_FILE, { ...readJsonFile<Record<string, any>>(DB_FILE, {}), [key]: rows }),
  };
}

const store = <T extends { id: string }>(name: string) => new NxRepo<T>(name, jsonStore<T>(name));

const users = store<User>('users');
const crmClients = store<CrmClient>('crmClients');
const orders = store<Order>('orders');
const services = store<ServiceNode>('services');
const walletTransactions = store<WalletTransaction>('walletTransactions');
const tickets = store<Ticket>('tickets');
const plans = store<PlanItem>('plans');
const categories = store<ServiceCategory>('serviceCategories');
const coupons = store<Coupon>('coupons');
const resellerAssets = store<ResellerAsset>('resellerAssets');
const logs = store<AuditLog>('logs');
const domains = store<DomainItem>('domains');
const backups = store<BackupSnapshot>('backups');

const NEWEST_FIRST = { createdAt: -1 } as const;

const DEFAULT_CATEGORIES: ServiceCategory[] = [
  { id: 'cat_shared', slug: 'shared', name: 'Shared NVMe Hosting', description: 'Ultra-fast cPanel/LiteSpeed shared web hosting for blogs & small sites', icon: 'Server', isSystem: true, order: 1 },
  { id: 'cat_wordpress', slug: 'wordpress', name: 'Managed WordPress', description: 'Isolated PHP workers, Redis object caching & staging for WP', icon: 'Sparkles', isSystem: true, order: 2 },
  { id: 'cat_vps', slug: 'vps', name: 'Cloud VPS', description: 'Root-access KVM virtual servers with NVMe RAID-10 in Mumbai', icon: 'Cpu', isSystem: true, order: 3 },
  { id: 'cat_dedicated', slug: 'dedicated', name: 'Bare-Metal Dedicated', description: 'Single-tenant 100% dedicated hardware with 10Gbps unmetered uplink', icon: 'HardDrive', isSystem: true, order: 4 },
  { id: 'cat_managed', slug: 'managed', name: 'Managed Infrastructure', description: '24/7 White-Glove NOC operations, HA clusters, and proactive tuning', icon: 'ShieldCheck', isSystem: false, order: 5 },
  { id: 'cat_cloud', slug: 'cloud', name: 'Cloud & AI Compute', description: 'Scalable GPU/CPU cloud compute clusters with hourly billing', icon: 'Layers', isSystem: true, order: 6 },
  { id: 'cat_security', slug: 'security', name: 'Security & SSL', description: 'Enterprise DDoS mitigation, WAF rules & PositiveSSL certificates', icon: 'ShieldCheck', isSystem: true, order: 7 },
  { id: 'cat_domains', slug: 'domains', name: 'Domain Names & DNS', description: '.IN, .COM registration with global Anycast DNS management', icon: 'Globe', isSystem: false, order: 8 },
  { id: 'cat_email', slug: 'email', name: 'Email & Google Workspace', description: 'Business mailboxes, Google Workspace & Microsoft 365 migration', icon: 'Mail', isSystem: false, order: 9 },
  { id: 'cat_licenses', slug: 'licenses', name: 'Control Panel Licenses', description: 'cPanel/WHM, Plesk, LiteSpeed & CloudLinux official licenses', icon: 'Key', isSystem: false, order: 10 },
  { id: 'cat_backups', slug: 'backups', name: 'Backup & Disaster Recovery', description: 'Acronis Cyber Protect cloud snapshots & bare-metal restore', icon: 'Archive', isSystem: false, order: 11 },
];

const now = () => new Date().toISOString();

/** Human-friendly ID with enough randomness that two of them do not collide. */
const shortId = (prefix: string) =>
  `${prefix}-${Date.now().toString(36).slice(-5)}${crypto.randomBytes(2).toString('hex')}`.toUpperCase();

export { cycleMonths };

export { addMonths, toDateOnly };

/** Renewals extend from the current expiry, or from today when the service already lapsed. */
export function nextRenewalDate(current: string | undefined, months: number): string {
  const existing = current ? new Date(current).getTime() : NaN;
  const base = Number.isFinite(existing) && existing > Date.now() ? existing : Date.now();
  return toDateOnly(addMonths(new Date(base), months));
}

/** Invoice serial numbers run consecutively within an Indian financial year (April to March). */
async function nextInvoiceNumber(): Promise<string> {
  const ist = new Date(Date.now() + 5.5 * 3600 * 1000);
  const startYear = ist.getUTCMonth() >= 3 ? ist.getUTCFullYear() : ist.getUTCFullYear() - 1;
  const fy = `${String(startYear).slice(-2)}${String(startYear + 1).slice(-2)}`;
  const branding = await repos.branding.findOne({ orgId: DEFAULT_ORG_ID });
  const prefix = (branding?.invoicePrefix || 'NH-').slice(0, 7);
  const seq = await nextSequence(`invoice_${fy}`);
  return `${prefix}${fy}-${String(seq).padStart(4, '0')}`; // GST allows at most 16 characters
}

function withExpiryStatus(asset: ResellerAsset): ResellerAsset {
  if (['suspended', 'cancelled', 'unallocated_stock'].includes(asset.status)) return asset;
  if (!asset.clientName || asset.clientName === 'Unallocated Inventory') {
    return { ...asset, status: 'unallocated_stock' };
  }
  if (!asset.serviceExpiryDate) return asset;
  const days = Math.ceil((new Date(asset.serviceExpiryDate).getTime() - Date.now()) / 86_400_000);
  return { ...asset, status: days <= 0 ? 'expired' : days <= 7 ? 'expiring_soon' : 'active' };
}

function encryptServiceSecrets<T extends Partial<ServiceNode>>(data: T): T {
  const out = { ...data };
  if (out.rootPassword !== undefined) out.rootPassword = encryptSecret(out.rootPassword);
  if (out.controlPanelPassword !== undefined) out.controlPanelPassword = encryptSecret(out.controlPanelPassword);
  return out;
}

export const db = {
  // USERS
  getUsers: (): Promise<User[]> => users.listAll(),
  getUserById: async (id: string): Promise<User | undefined> => (await users.getById(id)) || undefined,
  getUserByEmail: async (email: string): Promise<User | undefined> => {
    if (typeof email !== 'string' || !email.trim()) return undefined;
    const clean = email.trim().toLowerCase();
    const exact = await users.findOne({ email: clean });
    if (exact) return exact;
    // Older records may contain mixed-case addresses.
    return withDbFallback(
      async (mdb) => {
        const found = await mdb
          .collection<User>('users')
          .findOne({ email: { $regex: `^${escapeRegex(clean)}$`, $options: 'i' } }, { projection: { _id: 0 } });
        return (found as User | null) || undefined;
      },
      async () => (await users.listAll()).find((u) => u.email.toLowerCase() === clean)
    );
  },
  createUser: async (user: Omit<User, 'id' | 'createdAt'>): Promise<User> => {
    const created = await users.insert({ ...user, id: genId('usr'), createdAt: now() });
    await db.addLog({
      type: 'auth',
      action: 'User Registered',
      detail: `New ${created.role} account ${created.name} (${created.email}) registered.`,
      actor: created.name,
    });
    return created;
  },
  updateUser: (id: string, updates: Partial<User>): Promise<User | null> => users.updateById(id, updates),

  // CRM CLIENTS & LEADS
  getCrmClients: (): Promise<CrmClient[]> => crmClients.listAll({}, NEWEST_FIRST),
  getCrmClientById: async (id: string): Promise<CrmClient | undefined> => (await crmClients.getById(id)) || undefined,
  createCrmClient: async (
    data: Omit<CrmClient, 'id' | 'createdAt' | 'updatedAt' | 'notes' | 'totalSpendINR' | 'activeServicesCount'>
  ): Promise<CrmClient> => {
    const created = await crmClients.insert({
      ...data,
      id: genId('crm'),
      totalSpendINR: 0,
      activeServicesCount: 0,
      notes: [],
      createdAt: now(),
      updatedAt: now(),
    });
    await db.addLog({
      type: 'crm',
      action: 'CRM Client Created',
      detail: `New client/lead ${created.name} (${created.company || created.email}) added to ${created.stage.toUpperCase()}.`,
      actor: 'Admin',
    });
    return created;
  },
  updateCrmClient: (id: string, updates: Partial<CrmClient>): Promise<CrmClient | null> =>
    crmClients.updateById(id, { ...updates, updatedAt: now() }),
  addCrmNote: (clientId: string, text: string, author = 'Admin'): Promise<CrmClient | null> =>
    crmClients.updateOneWhere(
      { id: clientId },
      { updatedAt: now() },
      { unshift: { notes: { id: genId('note'), text, author, timestamp: now() } } }
    ),
  deleteCrmClient: (id: string): Promise<boolean> => crmClients.deleteById(id),

  // ORDERS & GST INVOICING
  getOrders: (): Promise<Order[]> => orders.listAll({}, NEWEST_FIRST),
  getOrderById: async (id: string): Promise<Order | undefined> => (await orders.getById(id)) || undefined,
  getOrderByIdempotencyKey: async (userId: string, idempotencyKey: string): Promise<Order | undefined> =>
    idempotencyKey ? (await orders.findOne({ userId, idempotencyKey })) || undefined : undefined,

  /**
   * Records an order. Call this only once the payment is settled (see lib/payments.ts).
   * Services start in `provisioning`: a real server is assigned by an administrator, so no
   * address or usage figure is invented here.
   */
  createOrder: async (data: {
    userId: string;
    userName: string;
    userEmail: string;
    company?: string;
    gstin?: string;
    billingAddress?: string;
    billingState?: string;
    items: OrderItem[];
    paymentMethod: Order['paymentMethod'];
    paymentStatus: Order['paymentStatus'];
    couponCode?: string;
    discountAmount?: number;
    idempotencyKey?: string;
    transactionRef?: string;
    renewalServiceId?: string;
    durationMonths?: number;
    skipProvision?: boolean;
    node?: ServiceNode['node'];
  }): Promise<Order> => {
    const existing = data.idempotencyKey
      ? await db.getOrderByIdempotencyKey(data.userId, data.idempotencyKey)
      : undefined;

    const isPaid = data.paymentStatus === 'paid';
    const needsProvisioning = isPaid && !data.skipProvision;
    let order = existing;
    if (!order) {
      const raw = data.items.reduce((sum, i) => sum + i.unitPrice * cycleMonths(i.billingCycle), 0);
      const discountAmount = Math.min(raw, Math.max(0, data.discountAmount || 0));
      const subtotal = raw - discountAmount;
      const gst18 = Math.round(subtotal * 0.18);
      order = await orders.insert({
        id: shortId('ORD'),
        userId: data.userId,
        userName: data.userName,
        userEmail: data.userEmail,
        company: data.company,
        gstin: data.gstin,
        billingAddress: data.billingAddress,
        billingState: data.billingState,
        items: data.items,
        subtotal,
        gst18,
        grandTotal: subtotal + gst18,
        couponCode: data.couponCode,
        discountAmount,
        paymentMethod: data.paymentMethod,
        paymentStatus: data.paymentStatus,
        orderStatus: needsProvisioning ? 'provisioning' : isPaid ? 'active' : data.paymentStatus === 'failed' ? 'cancelled' : 'provisioning',
        // A tax invoice number is consumed only by a paid order.
        invoiceNumber: isPaid ? await nextInvoiceNumber() : 'NOT-INVOICED',
        idempotencyKey: data.idempotencyKey,
        transactionRef: data.transactionRef,
        renewalServiceId: data.renewalServiceId,
        durationMonths: data.durationMonths,
        createdAt: now(),
      });
      await db.addLog({
        type: 'order',
        action: isPaid ? 'Order Paid' : 'Order Payment Failed',
        detail: `Order #${order.id} (${order.paymentStatus.toUpperCase()}) by ${order.userName} for ₹${order.grandTotal.toLocaleString('en-IN')}.`,
        actor: order.userName,
      });
    }

    // Re-running after an interruption creates only the services that are still missing.
    if (needsProvisioning) {
      const already = await services.count({ orderId: order.id });
      for (const item of order.items.slice(already)) {
        await db.createService({
          orderId: order.id,
          userId: order.userId,
          userName: order.userName,
          planName: item.planName,
          domain: item.domain || `${item.planId}-${crypto.randomBytes(3).toString('hex')}`,
          ip: '',
          node: data.node || 'Mumbai BOM-1',
          status: 'provisioning',
          cpu: 0,
          ram: 0,
          storage: 0,
          bandwidthGB: 0,
          renewalDate: toDateOnly(addMonths(new Date(), cycleMonths(item.billingCycle))),
          monthlyCost: item.unitPrice,
        });
      }
    }
    return order;
  },
  updateOrderStatus: (orderId: string, status: Order['orderStatus']): Promise<Order | null> =>
    orders.updateById(orderId, { orderStatus: status }),

  /** Marks a provisioning order active once none of its services is still being set up. */
  completeOrderIfProvisioned: async (orderId?: string): Promise<void> => {
    if (!orderId) return;
    if ((await services.count({ orderId, status: 'provisioning' })) > 0) return;
    await orders.updateOneWhere({ id: orderId, orderStatus: 'provisioning' }, { orderStatus: 'active' });
  },

  // SERVICES & FLEET
  getServices: (): Promise<ServiceNode[]> => services.listAll({}, NEWEST_FIRST),
  getServiceById: async (id: string): Promise<ServiceNode | undefined> => (await services.getById(id)) || undefined,
  createService: (service: Omit<ServiceNode, 'id' | 'createdAt'>): Promise<ServiceNode> =>
    services.insert({ ...encryptServiceSecrets(service), id: genId('srv'), createdAt: now() }),
  updateService: (serviceId: string, updates: Partial<ServiceNode>): Promise<ServiceNode | null> =>
    services.updateById(serviceId, encryptServiceSecrets(updates)),
  /** Extends a service once per payment reference, however often it is called. */
  applyRenewal: async (serviceId: string, months: number, paymentRef: string): Promise<ServiceNode | null> => {
    const service = await services.getById(serviceId);
    if (!service || service.lastRenewalRef === paymentRef) return service;
    return services.updateOneWhere(
      { id: serviceId, renewalDate: service.renewalDate },
      {
        renewalDate: nextRenewalDate(service.renewalDate, months),
        lastRenewalRef: paymentRef,
        // A service that is still being set up has not become live because it was renewed.
        status: service.status === 'provisioning' ? 'provisioning' : 'running',
        suspensionReason: '',
        suspendedAt: '',
      }
    );
  },
  getServiceCredentials: async (serviceId: string) => {
    const srv = await db.getServiceById(serviceId);
    if (!srv) return null;
    const password = srv.rootPassword ? decryptSecret(srv.rootPassword) : '';
    const available = Boolean(srv.ip && password);
    const username = srv.rootUser || (available ? 'root' : '');
    const sshPort = srv.sshPort || 22;
    return {
      serviceId: srv.id,
      domain: srv.domain,
      planName: srv.planName,
      ip: srv.ip,
      username,
      password,
      sshPort,
      instructions:
        srv.loginInstructions ||
        (available
          ? `Connect via SSH terminal or SFTP client using Host ${srv.ip}, Port ${sshPort}, and the provided username/password. Command: ssh ${username}@${srv.ip} -p ${sshPort}`
          : ''),
      available,
    };
  },
  updateServiceStatus: (serviceId: string, status: ServiceNode['status']): Promise<ServiceNode | null> =>
    services.updateById(serviceId, { status }),
  deleteService: (serviceId: string): Promise<boolean> => services.deleteById(serviceId),

  // WALLET
  getWalletTransactions: (userId: string): Promise<WalletTransaction[]> =>
    walletTransactions.listAll({ userId }, NEWEST_FIRST),
  /** Takes money only if the balance covers it. The check and the debit are one operation. */
  debitWallet: (userId: string, amountINR: number): Promise<User | null> =>
    users.updateOneWhere({ id: userId, walletBalance: { $gte: amountINR } }, {}, { inc: { walletBalance: -amountINR } }),
  creditWallet: (userId: string, amountINR: number): Promise<User | null> =>
    users.updateOneWhere({ id: userId }, {}, { inc: { walletBalance: amountINR } }),
  getWalletTransactionByKey: (userId: string, idempotencyKey: string): Promise<WalletTransaction | null> =>
    walletTransactions.findOne({ userId, idempotencyKey }),
  addWalletTransaction: (txn: Omit<WalletTransaction, 'id' | 'createdAt'>): Promise<WalletTransaction> =>
    walletTransactions.insert({ ...txn, id: shortId('TXN'), createdAt: now() }),

  // NOC TICKETS
  getTickets: (): Promise<Ticket[]> => tickets.listAll({}, { updatedAt: -1 }),
  getTicketById: async (id: string): Promise<Ticket | undefined> => (await tickets.getById(id)) || undefined,
  createTicket: (data: {
    userId: string;
    userName: string;
    userEmail: string;
    subject: string;
    department: Ticket['department'];
    priority: Ticket['priority'];
    initialMessage: string;
    /** Set when staff open the ticket for a customer. */
    staffName?: string;
  }): Promise<Ticket> => {
    const { initialMessage, staffName, ...rest } = data;
    const ts = now();
    return tickets.insert({
      ...rest,
      id: shortId('TCK'),
      status: 'open',
      createdAt: ts,
      updatedAt: ts,
      messages: [{ id: genId('msg'), sender: staffName ? 'admin' : 'client', senderName: staffName || data.userName, message: initialMessage, timestamp: ts }],
    });
  },
  addTicketMessage: (
    ticketId: string,
    sender: 'client' | 'admin',
    senderName: string,
    message: string
  ): Promise<Ticket | null> =>
    tickets.updateOneWhere(
      { id: ticketId },
      // A client reply reopens the ticket so support sees that it needs attention.
      { updatedAt: now(), status: sender === 'admin' ? 'in-progress' : 'open' },
      { push: { messages: { id: genId('msg'), sender, senderName, message, timestamp: now() } } }
    ),
  updateTicketStatus: (
    ticketId: string,
    status: Ticket['status'],
    priority?: Ticket['priority']
  ): Promise<Ticket | null> =>
    tickets.updateById(ticketId, { status, updatedAt: now(), ...(priority ? { priority } : {}) }),
  deleteTicket: (ticketId: string): Promise<boolean> => tickets.deleteById(ticketId),

  // PLANS & CATALOG SERVICES
  getPlans: (): Promise<PlanItem[]> => plans.listAll({}, { order: 1, priceAnnualMonthly: 1 }),
  getPlanById: async (id: string): Promise<PlanItem | undefined> => (await plans.getById(id)) || undefined,
  createPlan: async (plan: Omit<PlanItem, 'createdAt'>): Promise<PlanItem> => {
    const created = await plans.insert({ ...plan, createdAt: now() });
    await db.addLog({
      type: 'plan',
      action: 'New Service Created',
      detail: `New service "${created.name}" (${created.category}) added at ₹${created.priceAnnualMonthly}/mo.`,
      actor: 'Admin',
    });
    return created;
  },
  updatePlan: (id: string, updates: Partial<PlanItem>): Promise<PlanItem | null> => plans.updateById(id, updates),
  deletePlan: (id: string): Promise<boolean> => plans.deleteById(id),

  // CATEGORIES
  getCategories: async (): Promise<ServiceCategory[]> => {
    const saved = await categories.listAll({}, { order: 1 });
    if (saved.length > 0) return saved;
    // Persist the defaults so that they can be edited and deleted like any other category.
    for (const c of DEFAULT_CATEGORIES) await categories.upsert({ id: c.id }, c);
    return DEFAULT_CATEGORIES;
  },
  getCategoryById: (id: string): Promise<ServiceCategory | null> => categories.findOne({ $or: [{ id }, { slug: id }] }),
  createCategory: async (data: Omit<ServiceCategory, 'id' | 'createdAt' | 'updatedAt'>): Promise<ServiceCategory> => {
    const slug = (data.slug || data.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const created = await categories.insert({ ...data, id: genId(`cat_${slug}`), slug, createdAt: now(), updatedAt: now() });
    await db.addLog({
      type: 'plan',
      action: 'Category Created',
      detail: `New service category "${created.name}" (slug: ${created.slug}) created.`,
      actor: 'Admin',
    });
    return created;
  },
  updateCategory: (id: string, updates: Partial<ServiceCategory>): Promise<ServiceCategory | null> =>
    categories.updateOneWhere({ $or: [{ id }, { slug: id }] }, { ...updates, updatedAt: now() }),
  deleteCategory: async (id: string): Promise<boolean> => {
    const deleted = (await categories.deleteMany({ $or: [{ id }, { slug: id }] })) > 0;
    if (deleted) {
      await db.addLog({
        type: 'plan',
        action: 'Category Deleted',
        detail: `Service category ${id} was deleted from catalog.`,
        actor: 'Admin',
      });
    }
    return deleted;
  },

  // COUPONS & DISCOUNTS
  getCoupons: (): Promise<Coupon[]> => coupons.listAll({}, NEWEST_FIRST),
  getCouponByCode: async (code: string): Promise<Coupon | undefined> =>
    (await coupons.findOne({ code: code.trim().toUpperCase() })) || undefined,
  createCoupon: async (coupon: Omit<Coupon, 'id' | 'timesUsed' | 'createdAt'>): Promise<Coupon> => {
    const created = await coupons.insert({
      ...coupon,
      code: coupon.code.trim().toUpperCase(),
      id: genId('cpn'),
      timesUsed: 0,
      createdAt: now(),
    });
    await db.addLog({
      type: 'system',
      action: 'Coupon Created',
      detail: `Coupon code "${created.code}" created with ${created.discountType === 'percentage' ? `${created.discountValue}%` : `₹${created.discountValue}`} discount.`,
      actor: 'Admin',
    });
    return created;
  },
  updateCoupon: (id: string, updates: Partial<Coupon>): Promise<Coupon | null> =>
    coupons.updateById(id, { ...updates, ...(updates.code ? { code: updates.code.trim().toUpperCase() } : {}) }),
  deleteCoupon: (id: string): Promise<boolean> => coupons.deleteById(id),
  incrementCouponUsage: async (code: string): Promise<void> => {
    await coupons.updateOneWhere({ code: code.trim().toUpperCase() }, {}, { inc: { timesUsed: 1 } });
  },

  // VENDOR PROCUREMENT & CLIENT RESALE HUB
  getResellerAssets: async (): Promise<ResellerAsset[]> => (await resellerAssets.listAll()).map(withExpiryStatus),
  getResellerAssetById: async (id: string): Promise<ResellerAsset | null> => {
    const asset = await resellerAssets.getById(id);
    return asset && withExpiryStatus(asset);
  },
  createResellerAsset: async (data: Omit<ResellerAsset, 'id' | 'createdAt' | 'updatedAt'>): Promise<ResellerAsset> => {
    const asset = await resellerAssets.insert({ ...data, id: shortId('VND'), createdAt: now(), updatedAt: now() });
    await db.addLog({
      type: 'system',
      action: 'reseller_asset_created',
      detail: `Procured ${asset.serviceName} from ${asset.vendorName} (₹${asset.vendorCostINR}) and allocated to ${asset.clientName || 'Inventory'} (₹${asset.clientSellingPriceINR})`,
      actor: 'Admin',
    });
    return asset;
  },
  updateResellerAsset: (id: string, updates: Partial<ResellerAsset>): Promise<ResellerAsset | null> =>
    resellerAssets.updateById(id, { ...updates, updatedAt: now() }),
  deleteResellerAsset: async (id: string): Promise<boolean> => {
    const deleted = await resellerAssets.deleteById(id);
    if (deleted) {
      await db.addLog({
        type: 'system',
        action: 'reseller_asset_deleted',
        detail: `Deleted third-party asset ${id}`,
        actor: 'Admin',
      });
    }
    return deleted;
  },
  renewResellerAsset: async (id: string, monthsToAdd = 1): Promise<ResellerAsset | null> => {
    const asset = await db.getResellerAssetById(id);
    if (!asset) return null;
    const extend = (date?: string) => toDateOnly(addMonths(new Date(date || Date.now()), monthsToAdd));
    const updated = await db.updateResellerAsset(id, {
      vendorRenewalDate: extend(asset.vendorRenewalDate),
      // An item in stock has no customer whose term could be extended.
      ...(asset.status === 'unallocated_stock'
        ? {}
        : {
            serviceExpiryDate: nextRenewalDate(asset.serviceExpiryDate, monthsToAdd),
            clientDurationMonths: (asset.clientDurationMonths || 0) + monthsToAdd,
            status: 'active' as const,
          }),
    });
    await db.addLog({
      type: 'system',
      action: 'reseller_asset_renewed',
      detail: `Renewed asset ${id} (${asset.serviceName}) for +${monthsToAdd} months until ${updated?.serviceExpiryDate || updated?.vendorRenewalDate}`,
      actor: 'Admin',
    });
    return updated;
  },
  releaseResellerAsset: async (id: string): Promise<ResellerAsset | null> => {
    const updated = await db.updateResellerAsset(id, {
      clientId: undefined,
      clientName: 'Unallocated Inventory',
      clientEmail: '',
      clientCompany: '',
      clientSellingPriceINR: 0,
      linkedServiceId: undefined,
      status: 'unallocated_stock',
    });
    if (updated) {
      await db.addLog({
        type: 'system',
        action: 'reseller_asset_released',
        detail: `Released asset ${id} back to stock inventory`,
        actor: 'Admin',
      });
    }
    return updated;
  },

  // AUDIT LOGS
  getLogs: (): Promise<AuditLog[]> => logs.list({}, { limit: 100, sort: { timestamp: -1 } }),
  addLog: async (log: Omit<AuditLog, 'id' | 'timestamp'>): Promise<void> => {
    try {
      await logs.insert({ ...log, id: genId('log'), timestamp: now() });
    } catch (err: any) {
      // The logged action already happened, so report the lost entry without failing the action.
      console.error(`[log] could not record "${log.action}": ${err?.message || err}`);
    }
  },

  // STATS
  getStats: async () => {
    const mongo = await checkMongoHealth();
    const [allOrders, allServices, allTickets, allUsers, allCrm, allPlans, allAssets] = await Promise.all([
      db.getOrders(),
      db.getServices(),
      db.getTickets(),
      db.getUsers(),
      db.getCrmClients(),
      db.getPlans(),
      db.getResellerAssets(),
    ]);
    const running = allServices.filter((s) => s.status === 'running');
    const analytics = computeResellerAnalytics(allAssets, allServices);
    const NODE_NAMES = ['Mumbai BOM-1', 'Bengaluru BLR-1', 'Delhi DEL-1', 'Hyderabad HYD-1'];
    const onNode = (node: ServiceNode['node']) => allServices.filter((s) => s.node === node).length;

    return {
      totalRevenue: allOrders.filter((o) => o.paymentStatus === 'paid').reduce((sum, o) => sum + (o.grandTotal || 0), 0),
      mrr: running.reduce((sum, s) => sum + (s.monthlyCost || 0), 0),
      activeServers: running.length,
      suspendedServers: allServices.filter((s) => s.status === 'suspended').length,
      cancelledServers: allServices.filter((s) => s.status === 'cancelled').length,
      openTickets: allTickets.filter((t) => t.status === 'open' || t.status === 'in-progress').length,
      criticalTickets: allTickets.filter((t) => t.status === 'open' && t.priority === 'critical').length,
      totalUsers: allUsers.length,
      totalOrders: allOrders.length,
      totalCrmLeads: allCrm.length,
      pipelineValue: allCrm.reduce((sum, c) => sum + (c.dealValueINR || 0), 0),
      totalPlans: allPlans.length,
      totalResellerAssets: allAssets.length,
      resellerProfit: analytics.allocatedProfitMonthly,
      totalVendorCostMonthly: analytics.totalCostMonthly,
      allocatedVendorCostMonthly: analytics.allocatedCostMonthly,
      stockHoldingCostMonthly: analytics.stockHoldingCostMonthly,
      resellerRevenueMonthly: analytics.totalRevenueMonthly,
      overallNetProfitMonthly: analytics.netProfitMonthly,
      overallMarginPercent: analytics.marginPercent,
      unallocatedVendorStockCount: analytics.unallocatedCount,
      allocatedVendorCount: analytics.allocatedCount,
      expiringVendorCount: analytics.expiringSoonCount,
      vendorBreakdown: analytics.vendorBreakdown,
      customerProfitability: analytics.customerProfitability,
      nodes: {
        'Mumbai BOM-1': onNode('Mumbai BOM-1'),
        'Bengaluru BLR-1': onNode('Bengaluru BLR-1'),
        'Delhi DEL-1': onNode('Delhi DEL-1'),
        'Hyderabad HYD-1': onNode('Hyderabad HYD-1'),
        Other: allServices.filter((s) => !NODE_NAMES.includes(s.node)).length,
      },
      health: mongo.ok ? 'Operational (MongoDB connected)' : 'Degraded: MongoDB unreachable, using local development data',
      dbEngine: mongo.ok ? 'MongoDB' : 'Local JSON Fallback',
    };
  },

  // DOMAINS & DNS MANAGEMENT
  getDomains: (userId?: string): Promise<DomainItem[]> => domains.listAll(userId ? { userId } : {}, NEWEST_FIRST),
  createDomain: (data: Omit<DomainItem, 'id' | 'createdAt'>): Promise<DomainItem> =>
    domains.insert({ ...data, id: genId('dom'), createdAt: now() }),
  updateDomain: (id: string, updates: Partial<DomainItem>): Promise<DomainItem | null> => domains.updateById(id, updates),
  deleteDomain: (id: string): Promise<boolean> => domains.deleteById(id),
  addDnsRecord: (domainId: string, record: Omit<DnsRecord, 'id'>): Promise<DomainItem | null> =>
    domains.updateOneWhere({ id: domainId }, {}, { push: { dnsRecords: { ...record, id: genId('rec') } } }),
  deleteDnsRecord: (domainId: string, recordId: string): Promise<DomainItem | null> =>
    domains.updateOneWhere({ id: domainId }, {}, { pullById: { dnsRecords: recordId } }),

  // BACKUPS & SNAPSHOTS
  getBackups: (userId?: string): Promise<BackupSnapshot[]> => backups.listAll(userId ? { userId } : {}, NEWEST_FIRST),
  createBackup: (data: Omit<BackupSnapshot, 'id' | 'createdAt'>): Promise<BackupSnapshot> =>
    backups.insert({ ...data, id: genId('snap'), createdAt: now() }),
  deleteBackup: (id: string): Promise<boolean> => backups.deleteById(id),
};

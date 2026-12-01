import { getMongoDb } from './mongodb';
import { encryptSecret, decryptSecret, escapeRegex } from './auth';
import fs from 'fs';
import path from 'path';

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
  node: 'Mumbai BOM-1' | 'Bengaluru BLR-1' | 'Delhi DEL-1' | 'Hyderabad HYD-1';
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

const DATA_DIR = path.join(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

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

// Helper for local file fallback
function readLocalDb(): any {
  try {
    if (fs.existsSync(DB_FILE)) {
      return JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));
    }
  } catch (e) {
    console.error('Local DB read error:', e);
  }
  return {};
}

function writeLocalDb(data: any) {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf-8');
  } catch (e) {
    console.error('Local DB write error:', e);
  }
}

export const db = {
  // USERS
  getUsers: async (): Promise<User[]> => {
    try {
      const mdb = await getMongoDb();
      const users = await mdb.collection<User>('users').find({}).toArray();
      return users.map(({ _id, ...rest }: any) => rest);
    } catch {
      return readLocalDb().users || [];
    }
  },
  getUserById: async (id: string): Promise<User | undefined> => {
    try {
      const mdb = await getMongoDb();
      const user = await mdb.collection<User>('users').findOne({ id });
      if (user) {
        const { _id, ...rest }: any = user;
        return rest;
      }
    } catch {}
    return (readLocalDb().users || []).find((u: User) => u.id === id);
  },
  getUserByEmail: async (email: string): Promise<User | undefined> => {
    if (typeof email !== 'string' || !email.trim()) return undefined;
    const normalized = email.trim();
    try {
      const mdb = await getMongoDb();
      const user = await mdb.collection<User>('users').findOne({
        email: { $regex: new RegExp(`^${escapeRegex(normalized)}$`, 'i') },
      });
      if (user) {
        const { _id, ...rest }: any = user;
        return rest;
      }
    } catch {}
    return (readLocalDb().users || []).find(
      (u: User) => u.email.toLowerCase() === normalized.toLowerCase()
    );
  },
  createUser: async (user: Omit<User, 'id' | 'createdAt'>): Promise<User> => {
    const newUser: User = {
      ...user,
      id: `usr_${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    try {
      const mdb = await getMongoDb();
      await mdb.collection('users').insertOne({ ...newUser });
    } catch {}
    const local = readLocalDb();
    if (!local.users) local.users = [];
    local.users.push(newUser);
    writeLocalDb(local);
    await db.addLog({
      type: 'auth',
      action: 'User Registered',
      detail: `New client ${newUser.name} (${newUser.email}) registered in MongoDB Atlas.`,
      actor: newUser.name,
    });
    return newUser;
  },
  updateUser: async (id: string, updates: Partial<User>): Promise<User | null> => {
    try {
      const mdb = await getMongoDb();
      await mdb.collection('users').updateOne({ id }, { $set: updates });
      const updated = await mdb.collection<User>('users').findOne({ id });
      if (updated) {
        const { _id, ...rest }: any = updated;
        return rest;
      }
    } catch {}
    const local = readLocalDb();
    if (!local.users) local.users = [];
    const idx = local.users.findIndex((u: User) => u.id === id);
    if (idx !== -1) {
      local.users[idx] = { ...local.users[idx], ...updates };
      writeLocalDb(local);
      return local.users[idx];
    }
    return null;
  },

  // CRM CLIENTS & LEADS
  getCrmClients: async (): Promise<CrmClient[]> => {
    try {
      const mdb = await getMongoDb();
      const clients = await mdb.collection<CrmClient>('crmClients').find({}).sort({ createdAt: -1 }).toArray();
      return clients.map(({ _id, ...rest }: any) => rest);
    } catch {
      return readLocalDb().crmClients || [];
    }
  },
  getCrmClientById: async (id: string): Promise<CrmClient | undefined> => {
    try {
      const mdb = await getMongoDb();
      const client = await mdb.collection<CrmClient>('crmClients').findOne({ id });
      if (client) {
        const { _id, ...rest }: any = client;
        return rest;
      }
    } catch {}
    return (readLocalDb().crmClients || []).find((c: CrmClient) => c.id === id);
  },
  createCrmClient: async (
    clientData: Omit<CrmClient, 'id' | 'createdAt' | 'updatedAt' | 'notes' | 'totalSpendINR' | 'activeServicesCount'>
  ): Promise<CrmClient> => {
    const newClient: CrmClient = {
      ...clientData,
      id: `crm_${Date.now()}`,
      totalSpendINR: 0,
      activeServicesCount: 0,
      notes: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    try {
      const mdb = await getMongoDb();
      await mdb.collection('crmClients').insertOne({ ...newClient });
    } catch {}
    const local = readLocalDb();
    if (!local.crmClients) local.crmClients = [];
    local.crmClients.unshift(newClient);
    writeLocalDb(local);
    await db.addLog({
      type: 'crm',
      action: 'CRM Client Created',
      detail: `New client/lead ${newClient.name} (${newClient.company || newClient.email}) added to ${newClient.stage.toUpperCase()} in MongoDB Atlas.`,
      actor: 'Admin',
    });
    return newClient;
  },
  updateCrmClient: async (id: string, updates: Partial<CrmClient>): Promise<CrmClient | null> => {
    const timestamp = new Date().toISOString();
    try {
      const mdb = await getMongoDb();
      await mdb.collection('crmClients').updateOne(
        { id },
        { $set: { ...updates, updatedAt: timestamp } }
      );
      const updated = await mdb.collection<CrmClient>('crmClients').findOne({ id });
      if (updated) {
        const { _id, ...rest }: any = updated;
        return rest;
      }
    } catch {}
    const local = readLocalDb();
    const c = (local.crmClients || []).find((item: CrmClient) => item.id === id);
    if (!c) return null;
    Object.assign(c, updates, { updatedAt: timestamp });
    writeLocalDb(local);
    return c;
  },
  addCrmNote: async (clientId: string, text: string, author = 'Admin'): Promise<CrmClient | null> => {
    const note: CrmNote = {
      id: `note_${Date.now()}`,
      text,
      author,
      timestamp: new Date().toISOString(),
    };
    try {
      const mdb = await getMongoDb();
      await mdb.collection('crmClients').updateOne(
        { id: clientId },
        {
          $push: { notes: { $each: [note], $position: 0 } },
          $set: { updatedAt: new Date().toISOString() },
        } as any
      );
      const updated = await mdb.collection<CrmClient>('crmClients').findOne({ id: clientId });
      if (updated) {
        const { _id, ...rest }: any = updated;
        return rest;
      }
    } catch {}
    const local = readLocalDb();
    const c = (local.crmClients || []).find((item: CrmClient) => item.id === clientId);
    if (!c) return null;
    if (!c.notes) c.notes = [];
    c.notes.unshift(note);
    c.updatedAt = new Date().toISOString();
    writeLocalDb(local);
    return c;
  },
  deleteCrmClient: async (id: string): Promise<boolean> => {
    try {
      const mdb = await getMongoDb();
      const res = await mdb.collection('crmClients').deleteOne({ id });
      return res.deletedCount > 0;
    } catch {
      const local = readLocalDb();
      const idx = (local.crmClients || []).findIndex((c: CrmClient) => c.id === id);
      if (idx !== -1) {
        local.crmClients.splice(idx, 1);
        writeLocalDb(local);
        return true;
      }
      return false;
    }
  },

  // ORDERS & GST INVOICING
  getOrders: async (): Promise<Order[]> => {
    try {
      const mdb = await getMongoDb();
      const orders = await mdb.collection<Order>('orders').find({}).sort({ createdAt: -1 }).toArray();
      return orders.map(({ _id, ...rest }: any) => rest);
    } catch {
      return readLocalDb().orders || [];
    }
  },
  getOrderById: async (id: string): Promise<Order | undefined> => {
    try {
      const mdb = await getMongoDb();
      const order = await mdb.collection<Order>('orders').findOne({ id });
      if (order) {
        const { _id, ...rest }: any = order;
        return rest;
      }
    } catch {}
    return (readLocalDb().orders || []).find((o: Order) => o.id === id);
  },
  getOrderByIdempotencyKey: async (userId: string, idempotencyKey: string): Promise<Order | undefined> => {
    if (!idempotencyKey) return undefined;
    try {
      const mdb = await getMongoDb();
      const order = await mdb.collection<Order>('orders').findOne({ userId, idempotencyKey });
      if (order) {
        const { _id, ...rest }: any = order;
        return rest;
      }
    } catch {}
    return (readLocalDb().orders || []).find(
      (o: Order) => o.userId === userId && o.idempotencyKey === idempotencyKey
    );
  },
  createOrder: async (orderData: {
    userId: string;
    userName: string;
    userEmail: string;
    company?: string;
    gstin?: string;
    billingAddress?: string;
    items: OrderItem[];
    paymentMethod: 'upi' | 'card' | 'netbanking' | 'wallet';
    paymentStatus?: 'paid' | 'pending' | 'failed';
    couponCode?: string;
    discountAmount?: number;
    idempotencyKey?: string;
    transactionRef?: string;
    renewalServiceId?: string;
    durationMonths?: number;
    skipProvision?: boolean;
  }): Promise<Order> => {
    if (orderData.idempotencyKey) {
      const existing = await db.getOrderByIdempotencyKey(orderData.userId, orderData.idempotencyKey);
      if (existing) return existing;
    }

    const rawSubtotal = orderData.items.reduce((acc, item) => {
      const factor = item.billingCycle === 'triennial' ? 36 : item.billingCycle === 'annual' ? 12 : 1;
      return acc + item.unitPrice * factor;
    }, 0);
    const discountAmount = Math.min(rawSubtotal, Math.max(0, orderData.discountAmount || 0));
    const subtotal = Math.max(0, rawSubtotal - discountAmount);
    const gst18 = Math.round(subtotal * 0.18);
    const grandTotal = subtotal + gst18;
    const orderNumber = Math.floor(10000 + Math.random() * 90000);
    const paymentStatus: Order['paymentStatus'] = orderData.paymentStatus || 'paid';
    const orderStatus: Order['orderStatus'] = paymentStatus === 'paid' ? 'active' : paymentStatus === 'failed' ? 'cancelled' : 'provisioning';

    const newOrder: Order = {
      id: `ORD-${orderNumber}-${Date.now().toString().slice(-3)}`,
      userId: orderData.userId,
      userName: orderData.userName,
      userEmail: orderData.userEmail,
      company: orderData.company,
      gstin: orderData.gstin,
      billingAddress: orderData.billingAddress,
      items: orderData.items,
      subtotal,
      gst18,
      grandTotal,
      couponCode: orderData.couponCode,
      discountAmount,
      paymentMethod: orderData.paymentMethod,
      paymentStatus,
      orderStatus,
      invoiceNumber: `NH-2026-${orderNumber}`,
      idempotencyKey: orderData.idempotencyKey,
      transactionRef: orderData.transactionRef,
      renewalServiceId: orderData.renewalServiceId,
      durationMonths: orderData.durationMonths,
      createdAt: new Date().toISOString(),
    };

    try {
      const mdb = await getMongoDb();
      await mdb.collection('orders').insertOne({ ...newOrder });
    } catch {}

    const local = readLocalDb();
    if (!local.orders) local.orders = [];
    local.orders.unshift(newOrder);
    writeLocalDb(local);

    // Auto-provision server node ONLY when payment succeeded and not a renewal invoice
    if (paymentStatus === 'paid' && !orderData.skipProvision) {
      for (let idx = 0; idx < orderData.items.length; idx++) {
        const item = orderData.items[idx];
        const randomNode = ['Mumbai BOM-1', 'Bengaluru BLR-1', 'Delhi DEL-1', 'Hyderabad HYD-1'][
          Math.floor(Math.random() * 4)
        ] as ServiceNode['node'];
        const randomIp = `103.182.${Math.floor(200 + Math.random() * 50)}.${Math.floor(10 + Math.random() * 240)}`;
        const months = item.billingCycle === 'triennial' ? 36 : item.billingCycle === 'annual' ? 12 : 1;
        const renewalDt = new Date();
        renewalDt.setMonth(renewalDt.getMonth() + months);

        await db.createService({
          orderId: newOrder.id,
          userId: newOrder.userId,
          userName: newOrder.userName,
          planName: item.planName,
          domain: item.domain || `${item.planId}-${Date.now().toString().slice(-4)}.cloud`,
          ip: randomIp,
          node: randomNode,
          status: 'running',
          cpu: Math.floor(10 + Math.random() * 25),
          ram: Math.floor(20 + Math.random() * 30),
          storage: Math.floor(15 + Math.random() * 20),
          bandwidthGB: Math.floor(50 + Math.random() * 300),
          renewalDate: renewalDt.toISOString().split('T')[0],
          monthlyCost: item.unitPrice,
        });
      }
    }

    await db.addLog({
      type: 'order',
      action: paymentStatus === 'paid' ? 'Order Placed & Provisioned' : 'Order Payment Failed',
      detail: `Order #${newOrder.id} (${paymentStatus.toUpperCase()}) by ${newOrder.userName} for ₹${grandTotal.toLocaleString('en-IN')}.`,
      actor: newOrder.userName,
    });

    return newOrder;
  },
  updateOrderStatus: async (orderId: string, status: Order['orderStatus']): Promise<Order | null> => {
    try {
      const mdb = await getMongoDb();
      await mdb.collection('orders').updateOne({ id: orderId }, { $set: { orderStatus: status } });
      const updated = await mdb.collection<Order>('orders').findOne({ id: orderId });
      if (updated) {
        const { _id, ...rest }: any = updated;
        return rest;
      }
    } catch {}
    const local = readLocalDb();
    const o = (local.orders || []).find((item: Order) => item.id === orderId);
    if (!o) return null;
    o.orderStatus = status;
    writeLocalDb(local);
    return o;
  },

  // SERVICES & FLEET
  getServices: async (): Promise<ServiceNode[]> => {
    try {
      const mdb = await getMongoDb();
      const services = await mdb.collection<ServiceNode>('services').find({}).sort({ createdAt: -1 }).toArray();
      return services.map(({ _id, ...rest }: any) => rest);
    } catch {
      return readLocalDb().services || [];
    }
  },
  getServiceById: async (id: string): Promise<ServiceNode | undefined> => {
    try {
      const mdb = await getMongoDb();
      const s = await mdb.collection<ServiceNode>('services').findOne({ id });
      if (s) {
        const { _id, ...rest }: any = s;
        return rest;
      }
    } catch {}
    return (readLocalDb().services || []).find((s: ServiceNode) => s.id === id);
  },
  createService: async (service: Omit<ServiceNode, 'id' | 'createdAt'>): Promise<ServiceNode> => {
    const encryptedData: Omit<ServiceNode, 'id' | 'createdAt'> = {
      ...service,
      rootPassword: service.rootPassword ? encryptSecret(service.rootPassword) : undefined,
      controlPanelPassword: service.controlPanelPassword
        ? encryptSecret(service.controlPanelPassword)
        : undefined,
    };
    const newService: ServiceNode = {
      ...encryptedData,
      id: `srv-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      createdAt: new Date().toISOString(),
    };
    try {
      const mdb = await getMongoDb();
      await mdb.collection('services').insertOne({ ...newService });
    } catch {}
    const local = readLocalDb();
    if (!local.services) local.services = [];
    local.services.unshift(newService);
    writeLocalDb(local);
    return newService;
  },
  updateService: async (serviceId: string, updates: Partial<ServiceNode>): Promise<ServiceNode | null> => {
    const safeUpdates: Partial<ServiceNode> = { ...updates };
    if (safeUpdates.rootPassword !== undefined) {
      safeUpdates.rootPassword = safeUpdates.rootPassword ? encryptSecret(safeUpdates.rootPassword) : '';
    }
    if (safeUpdates.controlPanelPassword !== undefined) {
      safeUpdates.controlPanelPassword = safeUpdates.controlPanelPassword
        ? encryptSecret(safeUpdates.controlPanelPassword)
        : '';
    }
    try {
      const mdb = await getMongoDb();
      await mdb.collection('services').updateOne({ id: serviceId }, { $set: safeUpdates });
      const updated = await mdb.collection<ServiceNode>('services').findOne({ id: serviceId });
      if (updated) {
        const { _id, ...rest }: any = updated;
        return rest;
      }
    } catch {}
    const local = readLocalDb();
    const s = (local.services || []).find((item: ServiceNode) => item.id === serviceId);
    if (!s) return null;
    Object.assign(s, safeUpdates);
    writeLocalDb(local);
    return s;
  },
  getServiceCredentials: async (serviceId: string) => {
    const srv = await db.getServiceById(serviceId);
    if (!srv) return null;
    const password = srv.rootPassword ? decryptSecret(srv.rootPassword) : '';
    const available = Boolean(srv.ip && password);
    return {
      serviceId: srv.id,
      domain: srv.domain,
      planName: srv.planName,
      ip: srv.ip,
      username: srv.rootUser || (available ? 'root' : ''),
      password,
      sshPort: srv.sshPort || 22,
      instructions:
        srv.loginInstructions ||
        (available
          ? `Connect via SSH terminal or SFTP client using Host ${srv.ip}, Port ${srv.sshPort || 22}, and the provided username/password. Command: ssh ${srv.rootUser || 'root'}@${srv.ip} -p ${srv.sshPort || 22}`
          : ''),
      available,
    };
  },

  // WALLET TRANSACTIONS & RENEWALS
  getWalletTransactions: async (userId: string): Promise<WalletTransaction[]> => {
    try {
      const mdb = await getMongoDb();
      const txns = await mdb
        .collection<WalletTransaction>('walletTransactions')
        .find({ userId })
        .sort({ createdAt: -1 })
        .toArray();
      return txns.map(({ _id, ...rest }: any) => rest);
    } catch {
      return (readLocalDb().walletTransactions || []).filter((t: WalletTransaction) => t.userId === userId);
    }
  },
  addWalletTransaction: async (
    txn: Omit<WalletTransaction, 'id' | 'createdAt'>
  ): Promise<WalletTransaction> => {
    const entry: WalletTransaction = {
      ...txn,
      id: `TXN-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
      createdAt: new Date().toISOString(),
    };
    try {
      const mdb = await getMongoDb();
      await mdb.collection('walletTransactions').insertOne({ ...entry });
    } catch {}
    const local = readLocalDb();
    if (!local.walletTransactions) local.walletTransactions = [];
    local.walletTransactions.unshift(entry);
    writeLocalDb(local);
    return entry;
  },
  topUpWallet: async (params: {
    userId: string;
    amountINR: number;
    paymentMethod: 'upi' | 'card' | 'netbanking';
    paymentStatus?: 'completed' | 'failed';
    idempotencyKey?: string;
  }): Promise<{ user: User; transaction: WalletTransaction; duplicate?: boolean }> => {
    const user = await db.getUserById(params.userId);
    if (!user) throw new Error('User not found');

    if (params.idempotencyKey) {
      const existingTxns = await db.getWalletTransactions(params.userId);
      const dup = existingTxns.find((t) => t.idempotencyKey === params.idempotencyKey);
      if (dup) {
        return { user, transaction: dup, duplicate: true };
      }
    }

    const status = params.paymentStatus || 'completed';
    const txn = await db.addWalletTransaction({
      userId: params.userId,
      type: 'credit',
      amountINR: params.amountINR,
      description:
        status === 'completed'
          ? `Wallet Top-Up via ${params.paymentMethod.toUpperCase()}`
          : `Failed Wallet Top-Up Attempt (${params.paymentMethod.toUpperCase()})`,
      paymentMethod: params.paymentMethod,
      status,
      referenceId: `PAY-${Date.now().toString().slice(-6)}`,
      idempotencyKey: params.idempotencyKey,
    });

    if (status === 'failed') {
      return { user, transaction: txn };
    }

    const newBalance = (user.walletBalance ?? 0) + params.amountINR;
    const updatedUser = await db.updateUser(params.userId, { walletBalance: newBalance });
    await db.addLog({
      type: 'order',
      action: 'Wallet Credited',
      detail: `Credited ₹${params.amountINR.toLocaleString('en-IN')} to ${user.name}'s wallet via ${params.paymentMethod.toUpperCase()}.`,
      actor: user.name,
    });
    return { user: updatedUser || { ...user, walletBalance: newBalance }, transaction: txn };
  },
  updateServiceStatus: async (serviceId: string, status: ServiceNode['status']): Promise<ServiceNode | null> => {
    try {
      const mdb = await getMongoDb();
      await mdb.collection('services').updateOne({ id: serviceId }, { $set: { status } });
      const updated = await mdb.collection<ServiceNode>('services').findOne({ id: serviceId });
      if (updated) {
        const { _id, ...rest }: any = updated;
        return rest;
      }
    } catch {}
    const local = readLocalDb();
    const s = (local.services || []).find((item: ServiceNode) => item.id === serviceId);
    if (!s) return null;
    s.status = status;
    writeLocalDb(local);
    return s;
  },
  deleteService: async (serviceId: string): Promise<boolean> => {
    try {
      const mdb = await getMongoDb();
      const res = await mdb.collection('services').deleteOne({ id: serviceId });
      return res.deletedCount > 0;
    } catch {
      const local = readLocalDb();
      const idx = (local.services || []).findIndex((s: ServiceNode) => s.id === serviceId);
      if (idx !== -1) {
        local.services.splice(idx, 1);
        writeLocalDb(local);
        return true;
      }
      return false;
    }
  },

  // NOC TICKETS
  getTickets: async (): Promise<Ticket[]> => {
    try {
      const mdb = await getMongoDb();
      const tickets = await mdb.collection<Ticket>('tickets').find({}).sort({ updatedAt: -1 }).toArray();
      return tickets.map(({ _id, ...rest }: any) => rest);
    } catch {
      return readLocalDb().tickets || [];
    }
  },
  getTicketById: async (id: string): Promise<Ticket | undefined> => {
    try {
      const mdb = await getMongoDb();
      const t = await mdb.collection<Ticket>('tickets').findOne({ id });
      if (t) {
        const { _id, ...rest }: any = t;
        return rest;
      }
    } catch {}
    return (readLocalDb().tickets || []).find((t: Ticket) => t.id === id);
  },
  createTicket: async (ticketData: {
    userId: string;
    userName: string;
    userEmail: string;
    subject: string;
    department: Ticket['department'];
    priority: Ticket['priority'];
    initialMessage: string;
  }): Promise<Ticket> => {
    const ticketId = `TCK-${Math.floor(100 + Math.random() * 900)}`;
    const newTicket: Ticket = {
      id: ticketId,
      userId: ticketData.userId,
      userName: ticketData.userName,
      userEmail: ticketData.userEmail,
      subject: ticketData.subject,
      department: ticketData.department,
      priority: ticketData.priority,
      status: 'open',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      messages: [
        {
          id: `msg-${Date.now()}`,
          sender: 'client',
          senderName: ticketData.userName,
          message: ticketData.initialMessage,
          timestamp: new Date().toISOString(),
        },
      ],
    };
    try {
      const mdb = await getMongoDb();
      await mdb.collection('tickets').insertOne({ ...newTicket });
    } catch {}
    const local = readLocalDb();
    if (!local.tickets) local.tickets = [];
    local.tickets.unshift(newTicket);
    writeLocalDb(local);
    return newTicket;
  },
  addTicketMessage: async (
    ticketId: string,
    sender: 'client' | 'admin',
    senderName: string,
    message: string
  ): Promise<Ticket | null> => {
    const msg: TicketMessage = {
      id: `msg-${Date.now()}`,
      sender,
      senderName,
      message,
      timestamp: new Date().toISOString(),
    };
    const newStatus = sender === 'admin' ? 'in-progress' : undefined;
    try {
      const mdb = await getMongoDb();
      const updateDoc: any = {
        $push: { messages: msg },
        $set: { updatedAt: new Date().toISOString() },
      };
      if (newStatus) updateDoc.$set.status = newStatus;
      await mdb.collection('tickets').updateOne({ id: ticketId }, updateDoc);
      const updated = await mdb.collection<Ticket>('tickets').findOne({ id: ticketId });
      if (updated) {
        const { _id, ...rest }: any = updated;
        return rest;
      }
    } catch {}
    const local = readLocalDb();
    const t = (local.tickets || []).find((item: Ticket) => item.id === ticketId);
    if (!t) return null;
    t.messages.push(msg);
    t.updatedAt = new Date().toISOString();
    if (newStatus) t.status = newStatus;
    writeLocalDb(local);
    return t;
  },
  updateTicketStatus: async (
    ticketId: string,
    status: Ticket['status'],
    priority?: Ticket['priority']
  ): Promise<Ticket | null> => {
    const updateFields: any = { status, updatedAt: new Date().toISOString() };
    if (priority) updateFields.priority = priority;

    try {
      const mdb = await getMongoDb();
      await mdb.collection('tickets').updateOne({ id: ticketId }, { $set: updateFields });
      const updated = await mdb.collection<Ticket>('tickets').findOne({ id: ticketId });
      if (updated) {
        const { _id, ...rest }: any = updated;
        return rest;
      }
    } catch {}
    const local = readLocalDb();
    const t = (local.tickets || []).find((item: Ticket) => item.id === ticketId);
    if (!t) return null;
    t.status = status;
    if (priority) t.priority = priority;
    t.updatedAt = new Date().toISOString();
    writeLocalDb(local);
    return t;
  },
  deleteTicket: async (ticketId: string): Promise<boolean> => {
    try {
      const mdb = await getMongoDb();
      await mdb.collection('tickets').deleteOne({ id: ticketId });
    } catch {}
    const local = readLocalDb();
    if (local.tickets) {
      local.tickets = local.tickets.filter((item: Ticket) => item.id !== ticketId);
      writeLocalDb(local);
    }
    return true;
  },

  // PLANS & CATALOG SERVICES
  getPlans: async (): Promise<PlanItem[]> => {
    try {
      const mdb = await getMongoDb();
      const plans = await mdb.collection<PlanItem>('plans').find({}).sort({ order: 1, priceAnnualMonthly: 1 }).toArray();
      return plans.map(({ _id, ...rest }: any) => rest);
    } catch {
      return readLocalDb().plans || [];
    }
  },
  getPlanById: async (id: string): Promise<PlanItem | undefined> => {
    try {
      const mdb = await getMongoDb();
      const p = await mdb.collection<PlanItem>('plans').findOne({ id });
      if (p) {
        const { _id, ...rest }: any = p;
        return rest;
      }
    } catch {}
    return (readLocalDb().plans || []).find((p: PlanItem) => p.id === id);
  },
  createPlan: async (plan: Omit<PlanItem, 'createdAt'>): Promise<PlanItem> => {
    const newPlan: PlanItem = {
      ...plan,
      createdAt: new Date().toISOString(),
    };
    try {
      const mdb = await getMongoDb();
      await mdb.collection('plans').insertOne({ ...newPlan });
    } catch {}
    const local = readLocalDb();
    if (!local.plans) local.plans = [];
    local.plans.push(newPlan);
    writeLocalDb(local);
    await db.addLog({
      type: 'plan',
      action: 'New Service Created in MongoDB Atlas',
      detail: `New service "${newPlan.name}" (${newPlan.category}) added at ₹${newPlan.priceAnnualMonthly}/mo.`,
      actor: 'Admin',
    });
    return newPlan;
  },
  updatePlan: async (id: string, updates: Partial<PlanItem>): Promise<PlanItem | null> => {
    try {
      const mdb = await getMongoDb();
      await mdb.collection('plans').updateOne({ id }, { $set: updates });
      const updated = await mdb.collection<PlanItem>('plans').findOne({ id });
      if (updated) {
        const { _id, ...rest }: any = updated;
        return rest;
      }
    } catch {}
    const local = readLocalDb();
    const p = (local.plans || []).find((item: PlanItem) => item.id === id);
    if (!p) return null;
    Object.assign(p, updates);
    writeLocalDb(local);
    return p;
  },
  deletePlan: async (id: string): Promise<boolean> => {
    let deleted = false;
    try {
      const mdb = await getMongoDb();
      const res = await mdb.collection('plans').deleteOne({ id });
      deleted = res.deletedCount > 0;
    } catch {}
    const local = readLocalDb();
    if (local.plans) {
      const prevLen = local.plans.length;
      local.plans = local.plans.filter((p: PlanItem) => p.id !== id);
      if (local.plans.length !== prevLen) {
        writeLocalDb(local);
        deleted = true;
      }
    }
    return deleted;
  },

  // DYNAMIC CATEGORIES ENGINE
  getCategories: async (): Promise<ServiceCategory[]> => {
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

    let categories: ServiceCategory[] = [];
    try {
      const mdb = await getMongoDb();
      const docs = await mdb.collection<ServiceCategory>('serviceCategories').find({}).sort({ order: 1 }).toArray();
      categories = docs.map(({ _id, ...rest }: any) => rest);
      if (categories.length === 0) {
        const localCats = readLocalDb().serviceCategories;
        const seed = Array.isArray(localCats) && localCats.length > 0 ? localCats : DEFAULT_CATEGORIES;
        await mdb.collection('serviceCategories').insertMany(seed.map((c) => ({ ...c })));
        categories = seed;
      }
    } catch {
      categories = readLocalDb().serviceCategories || [];
      if (categories.length === 0) {
        categories = DEFAULT_CATEGORIES;
      }
    }

    return categories;
  },

  getCategoryById: async (id: string): Promise<ServiceCategory | null> => {
    try {
      const mdb = await getMongoDb();
      const doc = await mdb.collection<ServiceCategory>('serviceCategories').findOne({ $or: [{ id }, { slug: id }] });
      if (doc) {
        const { _id, ...rest }: any = doc;
        return rest;
      }
    } catch {}
    const local = readLocalDb();
    return (local.serviceCategories || []).find((c: ServiceCategory) => c.id === id || c.slug === id) || null;
  },

  createCategory: async (data: Omit<ServiceCategory, 'id' | 'createdAt' | 'updatedAt'>): Promise<ServiceCategory> => {
    const slug = (data.slug || data.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const id = `cat_${slug}_${Date.now().toString().slice(-4)}`;
    const now = new Date().toISOString();
    const newCat: ServiceCategory = {
      ...data,
      id,
      slug,
      createdAt: now,
      updatedAt: now,
    };

    try {
      const mdb = await getMongoDb();
      await mdb.collection('serviceCategories').insertOne({ ...newCat });
    } catch {}

    const local = readLocalDb();
    if (!local.serviceCategories) local.serviceCategories = [];
    local.serviceCategories.push(newCat);
    writeLocalDb(local);

    await db.addLog({
      type: 'plan',
      action: 'Category Created',
      detail: `New service category "${newCat.name}" (slug: ${newCat.slug}) created.`,
      actor: 'Admin',
    });

    return newCat;
  },

  updateCategory: async (id: string, updates: Partial<ServiceCategory>): Promise<ServiceCategory | null> => {
    const now = new Date().toISOString();
    const cleanUpdates = { ...updates, updatedAt: now };
    let mongoUpdated: ServiceCategory | null = null;

    try {
      const mdb = await getMongoDb();
      await mdb.collection('serviceCategories').updateOne({ $or: [{ id }, { slug: id }] }, { $set: cleanUpdates });
      const doc = await mdb.collection<ServiceCategory>('serviceCategories').findOne({ $or: [{ id }, { slug: id }] });
      if (doc) {
        const { _id, ...rest }: any = doc;
        mongoUpdated = rest;
      }
    } catch {}

    const local = readLocalDb();
    if (!local.serviceCategories) local.serviceCategories = [];
    const idx = local.serviceCategories.findIndex((c: ServiceCategory) => c.id === id || c.slug === id);
    if (idx !== -1) {
      local.serviceCategories[idx] = { ...local.serviceCategories[idx], ...cleanUpdates };
      writeLocalDb(local);
      return mongoUpdated || local.serviceCategories[idx];
    }
    return mongoUpdated;
  },

  deleteCategory: async (id: string): Promise<boolean> => {
    try {
      const mdb = await getMongoDb();
      await mdb.collection('serviceCategories').deleteOne({ $or: [{ id }, { slug: id }] });
    } catch {}

    const local = readLocalDb();
    if (local.serviceCategories) {
      local.serviceCategories = local.serviceCategories.filter((c: ServiceCategory) => c.id !== id && c.slug !== id);
      writeLocalDb(local);
    }

    await db.addLog({
      type: 'plan',
      action: 'Category Deleted',
      detail: `Service category ${id} was deleted from catalog.`,
      actor: 'Admin',
    });

    return true;
  },

  // COUPONS & DISCOUNTS
  getCoupons: async (): Promise<Coupon[]> => {
    try {
      const mdb = await getMongoDb();
      const coupons = await mdb.collection<Coupon>('coupons').find({}).sort({ createdAt: -1 }).toArray();
      return coupons.map(({ _id, ...rest }: any) => rest);
    } catch {
      return readLocalDb().coupons || [];
    }
  },
  getCouponByCode: async (code: string): Promise<Coupon | undefined> => {
    const normalized = code.trim().toUpperCase();
    try {
      const mdb = await getMongoDb();
      const cpn = await mdb.collection<Coupon>('coupons').findOne({ code: normalized });
      if (cpn) {
        const { _id, ...rest }: any = cpn;
        return rest;
      }
    } catch {}
    return (readLocalDb().coupons || []).find((c: Coupon) => c.code === normalized);
  },
  createCoupon: async (coupon: Omit<Coupon, 'id' | 'timesUsed' | 'createdAt'>): Promise<Coupon> => {
    const newCoupon: Coupon = {
      ...coupon,
      code: coupon.code.trim().toUpperCase(),
      id: `cpn_${coupon.code.toLowerCase().replace(/[^a-z0-9]/g, '')}_${Date.now().toString().slice(-4)}`,
      timesUsed: 0,
      createdAt: new Date().toISOString(),
    };
    try {
      const mdb = await getMongoDb();
      await mdb.collection('coupons').insertOne({ ...newCoupon });
    } catch {}
    const local = readLocalDb();
    if (!local.coupons) local.coupons = [];
    local.coupons.unshift(newCoupon);
    writeLocalDb(local);
    await db.addLog({
      type: 'system',
      action: 'Coupon Created',
      detail: `Coupon code "${newCoupon.code}" created with ${newCoupon.discountType === 'percentage' ? newCoupon.discountValue + '%' : '₹' + newCoupon.discountValue} discount.`,
      actor: 'Admin',
    });
    return newCoupon;
  },
  updateCoupon: async (id: string, updates: Partial<Coupon>): Promise<Coupon | null> => {
    if (updates.code) updates.code = updates.code.trim().toUpperCase();
    try {
      const mdb = await getMongoDb();
      await mdb.collection('coupons').updateOne({ id }, { $set: updates });
      const updated = await mdb.collection<Coupon>('coupons').findOne({ id });
      if (updated) {
        const { _id, ...rest }: any = updated;
        return rest;
      }
    } catch {}
    const local = readLocalDb();
    const c = (local.coupons || []).find((item: Coupon) => item.id === id);
    if (!c) return null;
    Object.assign(c, updates);
    writeLocalDb(local);
    return c;
  },
  deleteCoupon: async (id: string): Promise<boolean> => {
    try {
      const mdb = await getMongoDb();
      await mdb.collection('coupons').deleteOne({ id });
    } catch {}
    const local = readLocalDb();
    if (local.coupons) {
      local.coupons = local.coupons.filter((c: Coupon) => c.id !== id);
      writeLocalDb(local);
    }
    return true;
  },
  incrementCouponUsage: async (code: string): Promise<void> => {
    const normalized = code.trim().toUpperCase();
    try {
      const mdb = await getMongoDb();
      await mdb.collection('coupons').updateOne({ code: normalized }, { $inc: { timesUsed: 1 } });
    } catch {}
    const local = readLocalDb();
    const c = (local.coupons || []).find((item: Coupon) => item.code === normalized);
    if (c) {
      c.timesUsed = (c.timesUsed || 0) + 1;
      writeLocalDb(local);
    }
  },

  // VENDOR PROCUREMENT & CLIENT RESALE HUB
  getResellerAssets: async (): Promise<ResellerAsset[]> => {
    let assets: ResellerAsset[] = [];
    try {
      const mdb = await getMongoDb();
      const docs = await mdb.collection<ResellerAsset>('resellerAssets').find({}).toArray();
      assets = docs.map(({ _id, ...rest }: any) => rest);
    } catch {
      assets = readLocalDb().resellerAssets || [];
    }

    if (assets.length === 0) {
      assets = readLocalDb().resellerAssets || [];
    }

    // Dynamic expiry calculations
    const now = Date.now();
    return assets.map((asset) => {
      if (asset.status === 'suspended' || asset.status === 'cancelled' || asset.status === 'unallocated_stock') {
        return asset;
      }
      if (!asset.clientName || asset.clientName === 'Unallocated Inventory') {
        return { ...asset, status: 'unallocated_stock' };
      }
      if (asset.serviceExpiryDate) {
        const expiry = new Date(asset.serviceExpiryDate).getTime();
        const diffDays = Math.ceil((expiry - now) / (1000 * 60 * 60 * 24));
        if (diffDays <= 0) {
          return { ...asset, status: 'expired' };
        }
        if (diffDays <= 7) {
          return { ...asset, status: 'expiring_soon' };
        }
        return { ...asset, status: 'active' };
      }
      return asset;
    });
  },

  getResellerAssetById: async (id: string): Promise<ResellerAsset | null> => {
    try {
      const mdb = await getMongoDb();
      const doc = await mdb.collection<ResellerAsset>('resellerAssets').findOne({ id });
      if (doc) {
        const { _id, ...rest }: any = doc;
        return rest;
      }
    } catch {}
    const local = readLocalDb();
    return (local.resellerAssets || []).find((a: ResellerAsset) => a.id === id) || null;
  },

  createResellerAsset: async (data: Omit<ResellerAsset, 'id' | 'createdAt' | 'updatedAt'>): Promise<ResellerAsset> => {
    const id = `VND-${Math.floor(1000 + Math.random() * 9000)}`;
    const now = new Date().toISOString();
    const asset: ResellerAsset = {
      ...data,
      id,
      createdAt: now,
      updatedAt: now,
    };

    try {
      const mdb = await getMongoDb();
      await mdb.collection('resellerAssets').insertOne({ ...asset });
    } catch {}

    const local = readLocalDb();
    if (!local.resellerAssets) local.resellerAssets = [];
    local.resellerAssets.unshift(asset);
    writeLocalDb(local);

    await db.addLog({
      type: 'system',
      action: 'reseller_asset_created',
      detail: `Procured ${asset.serviceName} from ${asset.vendorName} (₹${asset.vendorCostINR}) and allocated to ${asset.clientName || 'Inventory'} (₹${asset.clientSellingPriceINR})`,
      actor: 'Admin',
    });

    return asset;
  },

  updateResellerAsset: async (id: string, updates: Partial<ResellerAsset>): Promise<ResellerAsset | null> => {
    const now = new Date().toISOString();
    const cleanUpdates = { ...updates, updatedAt: now };

    try {
      const mdb = await getMongoDb();
      await mdb.collection('resellerAssets').updateOne({ id }, { $set: cleanUpdates });
    } catch {}

    const local = readLocalDb();
    if (!local.resellerAssets) local.resellerAssets = [];
    const index = local.resellerAssets.findIndex((a: ResellerAsset) => a.id === id);
    if (index !== -1) {
      local.resellerAssets[index] = { ...local.resellerAssets[index], ...cleanUpdates };
      writeLocalDb(local);
      return local.resellerAssets[index];
    }
    return null;
  },

  deleteResellerAsset: async (id: string): Promise<boolean> => {
    try {
      const mdb = await getMongoDb();
      await mdb.collection('resellerAssets').deleteOne({ id });
    } catch {}

    const local = readLocalDb();
    if (local.resellerAssets) {
      local.resellerAssets = local.resellerAssets.filter((a: ResellerAsset) => a.id !== id);
      writeLocalDb(local);
    }

    await db.addLog({
      type: 'system',
      action: 'reseller_asset_deleted',
      detail: `Deleted third-party asset ${id}`,
      actor: 'Admin',
    });

    return true;
  },

  renewResellerAsset: async (id: string, monthsToAdd: number = 1): Promise<ResellerAsset | null> => {
    const asset = await db.getResellerAssetById(id);
    if (!asset) return null;

    const currentExpiry = new Date(asset.serviceExpiryDate || Date.now());
    currentExpiry.setMonth(currentExpiry.getMonth() + monthsToAdd);
    const newExpiry = currentExpiry.toISOString().split('T')[0];

    const currentVendor = new Date(asset.vendorRenewalDate || Date.now());
    currentVendor.setMonth(currentVendor.getMonth() + monthsToAdd);
    const newVendorRenewal = currentVendor.toISOString().split('T')[0];

    const updates: Partial<ResellerAsset> = {
      serviceExpiryDate: newExpiry,
      vendorRenewalDate: newVendorRenewal,
      clientDurationMonths: (asset.clientDurationMonths || 0) + monthsToAdd,
      status: 'active',
      updatedAt: new Date().toISOString(),
    };

    const updated = await db.updateResellerAsset(id, updates);

    await db.addLog({
      type: 'system',
      action: 'reseller_asset_renewed',
      detail: `Renewed asset ${id} (${asset.serviceName}) for +${monthsToAdd} months until ${newExpiry}`,
      actor: 'Admin',
    });

    return updated;
  },

  releaseResellerAsset: async (id: string): Promise<ResellerAsset | null> => {
    const updates: Partial<ResellerAsset> = {
      clientId: undefined,
      clientName: 'Unallocated Inventory',
      clientEmail: '',
      clientCompany: '',
      clientSellingPriceINR: 0,
      linkedServiceId: undefined,
      status: 'unallocated_stock',
      updatedAt: new Date().toISOString(),
    };

    const updated = await db.updateResellerAsset(id, updates);

    await db.addLog({
      type: 'system',
      action: 'reseller_asset_released',
      detail: `Released asset ${id} back to stock inventory`,
      actor: 'Admin',
    });

    return updated;
  },

  // AUDIT LOGS
  getLogs: async (): Promise<AuditLog[]> => {
    try {
      const mdb = await getMongoDb();
      const logs = await mdb.collection<AuditLog>('logs').find({}).sort({ timestamp: -1 }).limit(100).toArray();
      return logs.map(({ _id, ...rest }: any) => rest);
    } catch {
      return readLocalDb().logs || [];
    }
  },
  addLog: async (log: Omit<AuditLog, 'id' | 'timestamp'>): Promise<void> => {
    const entry: AuditLog = {
      ...log,
      id: `log_${Date.now()}`,
      timestamp: new Date().toISOString(),
    };
    try {
      const mdb = await getMongoDb();
      await mdb.collection('logs').insertOne({ ...entry });
    } catch {}
    const local = readLocalDb();
    if (!local.logs) local.logs = [];
    local.logs.unshift(entry);
    writeLocalDb(local);
  },

  // STATS TELEMETRY
  getStats: async () => {
    const buildStats = (
      orders: Order[],
      services: ServiceNode[],
      tickets: Ticket[],
      users: User[],
      crmClients: CrmClient[],
      plans: PlanItem[],
      resellerAssets: ResellerAsset[],
      health: string,
      dbEngine: string
    ) => {
      const totalRevenue = orders
        .filter((o) => o.paymentStatus === 'paid')
        .reduce((sum, o) => sum + (o.grandTotal || 0), 0);
      const runningServices = services.filter((s) => s.status === 'running');
      const mrr = runningServices.reduce((sum, s) => sum + (s.monthlyCost || 0), 0);
      const activeServers = runningServices.length;
      const suspendedServers = services.filter((s) => s.status === 'suspended').length;
      const cancelledServers = services.filter((s) => s.status === 'cancelled').length;
      const openTickets = tickets.filter((t) => t.status === 'open' || t.status === 'in-progress').length;
      const criticalTickets = tickets.filter((t) => t.status === 'open' && t.priority === 'critical').length;
      const totalUsers = users.length;
      const totalOrders = orders.length;
      const totalCrmLeads = crmClients.length;
      const pipelineValue = crmClients.reduce((sum, c) => sum + (c.dealValueINR || 0), 0);
      const totalPlans = plans.length;
      const totalResellerAssets = resellerAssets.length;

      const analytics = computeResellerAnalytics(resellerAssets, services);

      const nodes = {
        'Mumbai BOM-1': services.filter((s) => s.node === 'Mumbai BOM-1').length,
        'Bengaluru BLR-1': services.filter((s) => s.node === 'Bengaluru BLR-1').length,
        'Delhi DEL-1': services.filter((s) => s.node === 'Delhi DEL-1').length,
        'Hyderabad HYD-1': services.filter((s) => s.node === 'Hyderabad HYD-1').length,
      };

      return {
        totalRevenue,
        mrr,
        activeServers,
        suspendedServers,
        cancelledServers,
        openTickets,
        criticalTickets,
        totalUsers,
        totalOrders,
        totalCrmLeads,
        pipelineValue,
        totalPlans,
        totalResellerAssets,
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
        nodes,
        health,
        dbEngine,
      };
    };

    try {
      const mdb = await getMongoDb();
      const [orders, services, tickets, users, crmClients, plans, resellerAssets] = await Promise.all([
        mdb.collection<Order>('orders').find({}).toArray(),
        mdb.collection<ServiceNode>('services').find({}).toArray(),
        mdb.collection<Ticket>('tickets').find({}).toArray(),
        mdb.collection<User>('users').find({}).toArray(),
        mdb.collection<CrmClient>('crmClients').find({}).toArray(),
        mdb.collection<PlanItem>('plans').find({}).toArray(),
        mdb.collection<ResellerAsset>('resellerAssets').find({}).toArray(),
      ]);
      const normalizedAssets = await db.getResellerAssets();
      return buildStats(
        orders,
        services,
        tickets,
        users,
        crmClients,
        plans,
        normalizedAssets.length ? normalizedAssets : resellerAssets,
        '100% Operational (MongoDB Atlas Connected)',
        'MongoDB Atlas'
      );
    } catch {
      const data = readLocalDb();
      const normalizedAssets = await db.getResellerAssets();
      return buildStats(
        data.orders || [],
        data.services || [],
        data.tickets || [],
        data.users || [],
        data.crmClients || [],
        data.plans || [],
        normalizedAssets,
        '100% Operational (Local Cache Active)',
        'Local JSON Fallback'
      );
    }
  },

  // DOMAINS & DNS MANAGEMENT
  getDomains: async (userId?: string): Promise<DomainItem[]> => {
    try {
      const mdb = await getMongoDb();
      let query: any = {};
      if (userId) query = { userId };
      let domains = await mdb.collection<DomainItem>('domains').find(query).sort({ createdAt: -1 }).toArray();
      if (domains.length === 0 && (!userId || userId === 'usr_rahul')) {
        // Seed default initial domains
        const initialDomains: DomainItem[] = [
          {
            id: 'dom-vermatech-in',
            userId: 'usr_rahul',
            userName: 'Rahul Verma',
            domain: 'vermatech.in',
            status: 'active',
            registrationDate: '2023-11-18',
            expiryDate: '2027-11-18',
            autoRenew: true,
            whoisPrivacy: true,
            nameservers: ['ns1.neurahost.in', 'ns2.neurahost.in'],
            sslStatus: 'active',
            createdAt: new Date().toISOString(),
            dnsRecords: [
              { id: 'rec-1', type: 'A', name: '@', value: '103.182.204.14', ttl: 3600 },
              { id: 'rec-2', type: 'CNAME', name: 'www', value: 'vermatech.in', ttl: 3600 },
              { id: 'rec-3', type: 'MX', name: '@', value: 'mail.vermatech.in', ttl: 14400, priority: 10 },
              { id: 'rec-4', type: 'TXT', name: '@', value: 'v=spf1 a mx include:_spf.neurahost.in ~all', ttl: 3600 },
            ],
          },
          {
            id: 'dom-indiablog-org',
            userId: 'usr_rahul',
            userName: 'Rahul Verma',
            domain: 'indiablog.org',
            status: 'active',
            registrationDate: '2024-01-05',
            expiryDate: '2028-01-05',
            autoRenew: true,
            whoisPrivacy: true,
            nameservers: ['ns1.neurahost.in', 'ns2.neurahost.in'],
            sslStatus: 'active',
            createdAt: new Date().toISOString(),
            dnsRecords: [
              { id: 'rec-5', type: 'A', name: '@', value: '103.182.207.47', ttl: 3600 },
              { id: 'rec-6', type: 'CNAME', name: 'www', value: 'indiablog.org', ttl: 3600 },
            ],
          },
        ];
        await mdb.collection('domains').insertMany(initialDomains);
        domains = await mdb.collection<DomainItem>('domains').find(query).toArray();
      }
      return domains.map(({ _id, ...rest }: any) => rest);
    } catch {
      const local = readLocalDb();
      return (local.domains || []).filter((d: DomainItem) => !userId || d.userId === userId);
    }
  },
  createDomain: async (data: Omit<DomainItem, 'id' | 'createdAt'>): Promise<DomainItem> => {
    const newDomain: DomainItem = {
      ...data,
      id: `dom-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    try {
      const mdb = await getMongoDb();
      await mdb.collection('domains').insertOne({ ...newDomain });
    } catch {}
    const local = readLocalDb();
    if (!local.domains) local.domains = [];
    local.domains.unshift(newDomain);
    writeLocalDb(local);
    return newDomain;
  },
  updateDomain: async (id: string, updates: Partial<DomainItem>): Promise<DomainItem | null> => {
    try {
      const mdb = await getMongoDb();
      await mdb.collection('domains').updateOne({ id }, { $set: updates });
      const updated = await mdb.collection<DomainItem>('domains').findOne({ id });
      if (updated) {
        const { _id, ...rest }: any = updated;
        return rest;
      }
    } catch {}
    const local = readLocalDb();
    if (!local.domains) local.domains = [];
    const idx = local.domains.findIndex((d: DomainItem) => d.id === id);
    if (idx !== -1) {
      local.domains[idx] = { ...local.domains[idx], ...updates };
      writeLocalDb(local);
      return local.domains[idx];
    }
    return null;
  },
  deleteDomain: async (id: string): Promise<boolean> => {
    try {
      const mdb = await getMongoDb();
      await mdb.collection('domains').deleteOne({ id });
    } catch {}
    const local = readLocalDb();
    if (local.domains) {
      local.domains = local.domains.filter((d: DomainItem) => d.id !== id);
      writeLocalDb(local);
    }
    return true;
  },
  addDnsRecord: async (domainId: string, record: Omit<DnsRecord, 'id'>): Promise<DomainItem | null> => {
    const newRecord: DnsRecord = {
      ...record,
      id: `rec-${Date.now()}`,
    };
    try {
      const mdb = await getMongoDb();
      await mdb.collection('domains').updateOne({ id: domainId }, { $push: { dnsRecords: newRecord } as any });
      const updated = await mdb.collection<DomainItem>('domains').findOne({ id: domainId });
      if (updated) {
        const { _id, ...rest }: any = updated;
        return rest;
      }
    } catch {}
    return null;
  },
  deleteDnsRecord: async (domainId: string, recordId: string): Promise<DomainItem | null> => {
    try {
      const mdb = await getMongoDb();
      await mdb.collection('domains').updateOne({ id: domainId }, { $pull: { dnsRecords: { id: recordId } } as any });
      const updated = await mdb.collection<DomainItem>('domains').findOne({ id: domainId });
      if (updated) {
        const { _id, ...rest }: any = updated;
        return rest;
      }
    } catch {}
    return null;
  },

  // BACKUPS & SNAPSHOTS
  getBackups: async (userId?: string): Promise<BackupSnapshot[]> => {
    try {
      const mdb = await getMongoDb();
      let query: any = {};
      if (userId) query = { userId };
      let backups = await mdb.collection<BackupSnapshot>('backups').find(query).sort({ createdAt: -1 }).toArray();
      if (backups.length === 0 && (!userId || userId === 'usr_rahul')) {
        const initialBackups: BackupSnapshot[] = [
          {
            id: 'snap-101',
            userId: 'usr_rahul',
            userName: 'Rahul Verma',
            serverName: 'BOM-1 Karmachari WordPress Node',
            domain: 'vermatech.in',
            sizeMB: 1420,
            type: 'automated_daily',
            status: 'completed',
            datacenter: 'Mumbai BOM-1 Tier-4',
            createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
          },
          {
            id: 'snap-102',
            userId: 'usr_rahul',
            userName: 'Rahul Verma',
            serverName: 'BOM-1 Karmachari WordPress Node',
            domain: 'vermatech.in',
            sizeMB: 1390,
            type: 'automated_daily',
            status: 'completed',
            datacenter: 'Mumbai BOM-1 Tier-4',
            createdAt: new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString(),
          },
          {
            id: 'snap-103',
            userId: 'usr_rahul',
            userName: 'Rahul Verma',
            serverName: 'DEL-1 Bare-Metal Cloud App',
            domain: 'indiablog.org',
            sizeMB: 3840,
            type: 'manual_snapshot',
            status: 'completed',
            datacenter: 'Delhi NCR DEL-1',
            createdAt: new Date(Date.now() - 72 * 60 * 60 * 1000).toISOString(),
          },
        ];
        await mdb.collection('backups').insertMany(initialBackups);
        backups = await mdb.collection<BackupSnapshot>('backups').find(query).toArray();
      }
      return backups.map(({ _id, ...rest }: any) => rest);
    } catch {
      const local = readLocalDb();
      return (local.backups || []).filter((b: BackupSnapshot) => !userId || b.userId === userId);
    }
  },
  createBackup: async (data: Omit<BackupSnapshot, 'id' | 'createdAt'>): Promise<BackupSnapshot> => {
    const newBackup: BackupSnapshot = {
      ...data,
      id: `snap-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    try {
      const mdb = await getMongoDb();
      await mdb.collection('backups').insertOne({ ...newBackup });
    } catch {}
    const local = readLocalDb();
    if (!local.backups) local.backups = [];
    local.backups.unshift(newBackup);
    writeLocalDb(local);
    return newBackup;
  },
  deleteBackup: async (id: string): Promise<boolean> => {
    try {
      const mdb = await getMongoDb();
      await mdb.collection('backups').deleteOne({ id });
    } catch {}
    const local = readLocalDb();
    if (local.backups) {
      local.backups = local.backups.filter((b: BackupSnapshot) => b.id !== id);
      writeLocalDb(local);
    }
    return true;
  },
};

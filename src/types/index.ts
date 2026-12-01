export interface HostingPlan {
  id: string;
  name: string;
  character: string;
  personality: string;
  badge?: string;
  recommended?: boolean;
  priceMonthly: number; // in INR
  priceAnnualMonthly: number; // in INR with annual billing
  features: string[];
  specs: {
    cores?: string;
    ram: string;
    storage: string;
    bandwidth: string;
    databases: string;
    freeSSL: boolean;
    dailyBackups: boolean;
    dedicatedIP?: boolean;
  };
  suitableFor: string;
  category: 'shared' | 'wordpress' | 'vps' | 'dedicated';
}

export interface CartItem {
  id: string;
  planId: string;
  planName: string;
  billingCycle: 'monthly' | 'annual' | 'triennial';
  unitPrice: number;
  domain?: string;
  addOns: {
    dedicatedIP?: boolean;
    prioritySupport?: boolean;
    extraStorageGB?: number;
  };
}

export interface DataCenterNode {
  code: string;
  city: string;
  state: string;
  tier: string;
  status: 'optimal' | 'operational';
  latencyMs: number;
  specs: string;
  topPercent: number;
  leftPercent: number;
}


import { repos, DEFAULT_ORG_ID } from './mongo/repositories';
import type { NxBrandingSettings, NxPlatformSettings } from './nexdeploy/types';

export const DEFAULT_BRANDING: NxBrandingSettings = {
  id: 'brand_default',
  orgId: DEFAULT_ORG_ID,
  platformName: 'NeuraHost',
  companyName: 'NeuraHost Cloud Networks',
  logoUrl: '',
  faviconUrl: '',
  primaryColor: '#B21236',
  secondaryColor: '#14110F',
  clientPortalDomain: '',
  loginHeadline: 'Your hosting, invoices & credentials in one place.',
  loginSubheadline:
    'Review purchased subscriptions, retrieve encrypted server login details, extend service terms, and download GST tax invoices.',
  footerText: 'NeuraHost Cloud Infrastructure',
  supportPhone: '+91 22 6984 2000',
  supportEmail: 'support@neurahost.in',
  supportWhatsapp: '',
  invoicePrefix: 'NH-INV-',
  invoiceFooter: 'This is a computer generated tax invoice.',
  gstin: '27AABCN8940M1Z8',
  companyAddress: 'NOC Unit 402, Nesco IT Park, Goregaon East, Mumbai, Maharashtra 400063',
  defaultTheme: 'light',
  updatedAt: '',
};

export const DEFAULT_PLATFORM_SETTINGS: NxPlatformSettings = {
  id: 'pset_default',
  orgId: DEFAULT_ORG_ID,
  publicRegistrationEnabled: true,
  globalAutoDeployEnabled: false,
  requireProdDeployApproval: true,
  defaultDeployUser: 'nexdeploy-app',
  maxUploadMb: 50,
  sessionTimeoutHours: 168,
  updatedAt: '',
};

export async function getBranding(): Promise<NxBrandingSettings> {
  return { ...DEFAULT_BRANDING, ...((await repos.branding.findOne({ orgId: DEFAULT_ORG_ID })) || {}) };
}

export async function getPlatformSettings(): Promise<NxPlatformSettings> {
  return { ...DEFAULT_PLATFORM_SETTINGS, ...((await repos.platformSettings.findOne({ orgId: DEFAULT_ORG_ID })) || {}) };
}

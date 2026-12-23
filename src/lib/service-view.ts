import type { ServiceNode } from './db';

/** The plan name without the upstream vendor, which older records carry in brackets. */
export function customerPlanName(s: Pick<ServiceNode, 'planName' | 'vendorName'>): string {
  const suffix = ` (${s.vendorName})`;
  return s.vendorName && s.planName.endsWith(suffix) ? s.planName.slice(0, -suffix.length) : s.planName;
}

/** What a customer may see: no secrets, no vendor and no purchase price. */
export function toCustomerService(s: ServiceNode) {
  const {
    rootPassword,
    controlPanelUrl: _url,
    controlPanelUser: _user,
    controlPanelPassword: _password,
    hasBackupAddon: _addon,
    backupDetails: _backup,
    vendorAssetId: _asset,
    vendorName: _vendor,
    vendorCostINR: _cost,
    lastRenewalRef: _ref,
    autoRenewNotice: _notice,
    ...safe
  } = s;
  return { ...safe, planName: customerPlanName(s), hasCredentials: Boolean(s.ip && rootPassword) };
}

/** Staff see everything except the secrets, which have an endpoint of their own. */
export function toAdminService(s: ServiceNode) {
  const { rootPassword, controlPanelPassword, ...safe } = s;
  return { ...safe, hasCredentials: Boolean(s.ip && rootPassword) };
}

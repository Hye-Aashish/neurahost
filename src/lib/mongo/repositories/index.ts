import { NxRepo, DEFAULT_ORG_ID, genId } from '../base-repo';
import { NX_COLLECTIONS } from '../collections';
import type {
  NxRole,
  NxSession,
  NxLoginHistory,
  NxClientPermission,
  NxBrandingSettings,
  NxPlatformSettings,
  NxServer,
  NxServerCredential,
  NxServerInventory,
  NxProject,
  NxEnvironment,
  NxApplication,
  NxServiceDependency,
  NxPortReservation,
  NxEnvVariable,
  NxGitIntegration,
  NxRepository,
  NxWebhookDelivery,
  NxDeployment,
  NxDeploymentLog,
  NxRelease,
  NxCloudflareIntegration,
  NxCloudflareZone,
  NxDomain,
  NxSslCertificate,
  NxDbConnection,
  NxDbBinding,
  NxVaultEntry,
  NxFirewallRule,
  NxHealthCheck,
  NxNotification,
  NxAuditLog,
  NxSubscription,
  NxPayment,
  NxJob,
  NxBackup,
  NxPaymentIntent,
  NxResourceMetric,
  NxDnsHistory,
  NxDbQueryHistory,
  NxDeploymentLock,
} from '../../nexdeploy/types';

export { DEFAULT_ORG_ID, genId };

export const repos = {
  roles: new NxRepo<NxRole>(NX_COLLECTIONS.roles),
  sessions: new NxRepo<NxSession>(NX_COLLECTIONS.sessions),
  loginHistory: new NxRepo<NxLoginHistory>(NX_COLLECTIONS.loginHistory),
  clientPermissions: new NxRepo<NxClientPermission>(NX_COLLECTIONS.clientPermissions),
  branding: new NxRepo<NxBrandingSettings>(NX_COLLECTIONS.brandingSettings),
  platformSettings: new NxRepo<NxPlatformSettings>(NX_COLLECTIONS.platformSettings),

  subscriptions: new NxRepo<NxSubscription>(NX_COLLECTIONS.subscriptions),
  payments: new NxRepo<NxPayment>(NX_COLLECTIONS.payments),
  paymentIntents: new NxRepo<NxPaymentIntent>(NX_COLLECTIONS.paymentIntents),
  counters: new NxRepo<{ id: string; value: number }>(NX_COLLECTIONS.counters),

  servers: new NxRepo<NxServer>(NX_COLLECTIONS.servers),
  serverCredentials: new NxRepo<NxServerCredential>(NX_COLLECTIONS.serverCredentials),
  serverInventory: new NxRepo<NxServerInventory>(NX_COLLECTIONS.serverInventory),
  firewallRules: new NxRepo<NxFirewallRule>(NX_COLLECTIONS.firewallRules),

  projects: new NxRepo<NxProject>(NX_COLLECTIONS.projects),
  environments: new NxRepo<NxEnvironment>(NX_COLLECTIONS.environments),
  applications: new NxRepo<NxApplication>(NX_COLLECTIONS.applications),
  serviceDependencies: new NxRepo<NxServiceDependency>(NX_COLLECTIONS.serviceDependencies),
  portReservations: new NxRepo<NxPortReservation>(NX_COLLECTIONS.portReservations),
  envVariables: new NxRepo<NxEnvVariable>(NX_COLLECTIONS.envVariables),

  gitIntegrations: new NxRepo<NxGitIntegration>(NX_COLLECTIONS.gitIntegrations),
  repositories: new NxRepo<NxRepository>(NX_COLLECTIONS.repositories),
  webhookDeliveries: new NxRepo<NxWebhookDelivery>(NX_COLLECTIONS.webhookDeliveries),

  deployments: new NxRepo<NxDeployment>(NX_COLLECTIONS.deployments),
  deploymentLocks: new NxRepo<NxDeploymentLock>(NX_COLLECTIONS.deploymentLocks),
  deploymentLogs: new NxRepo<NxDeploymentLog>(NX_COLLECTIONS.deploymentLogs),
  releases: new NxRepo<NxRelease>(NX_COLLECTIONS.releases),
  jobs: new NxRepo<NxJob>(NX_COLLECTIONS.jobs),

  cloudflareIntegrations: new NxRepo<NxCloudflareIntegration>(NX_COLLECTIONS.cloudflareIntegrations),
  cloudflareZones: new NxRepo<NxCloudflareZone>(NX_COLLECTIONS.cloudflareZones),
  domains: new NxRepo<NxDomain>(NX_COLLECTIONS.domains),
  dnsHistory: new NxRepo<NxDnsHistory>(NX_COLLECTIONS.dnsHistory),
  sslCertificates: new NxRepo<NxSslCertificate>(NX_COLLECTIONS.sslCertificates),

  dbConnections: new NxRepo<NxDbConnection>(NX_COLLECTIONS.dbConnections),
  dbQueryHistory: new NxRepo<NxDbQueryHistory>(NX_COLLECTIONS.dbQueryHistory),
  dbBindings: new NxRepo<NxDbBinding>(NX_COLLECTIONS.dbBindings),
  vaultEntries: new NxRepo<NxVaultEntry>(NX_COLLECTIONS.vaultEntries),

  resourceMetrics: new NxRepo<NxResourceMetric>(NX_COLLECTIONS.resourceMetrics),
  healthChecks: new NxRepo<NxHealthCheck>(NX_COLLECTIONS.healthChecks),
  notifications: new NxRepo<NxNotification>(NX_COLLECTIONS.notifications),
  auditLogs: new NxRepo<NxAuditLog>(NX_COLLECTIONS.auditLogs),
  backups: new NxRepo<NxBackup>(NX_COLLECTIONS.backups),
};

export async function recordAudit(entry: Omit<NxAuditLog, 'id' | 'orgId' | 'createdAt'>): Promise<void> {
  try {
    await repos.auditLogs.insert({
      id: genId('aud'),
      orgId: DEFAULT_ORG_ID,
      ...entry,
      createdAt: new Date().toISOString(),
    });
  } catch (err: any) {
    // The action already happened, so do not fail it, but a lost audit entry must be visible.
    console.error(`[audit] could not record ${entry.action}: ${err?.message || err}`);
  }
}

/** Atomically returns the next number of a named sequence, starting at 1. */
export async function nextSequence(name: string): Promise<number> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const bumped = await repos.counters.updateOneWhere({ id: name }, {}, { inc: { value: 1 } });
    if (bumped) return bumped.value;
    try {
      return (await repos.counters.insert({ id: name, value: 1 })).value;
    } catch (err: any) {
      if (err?.code !== 11000) throw err; // Another request created it first; increment instead.
    }
  }
  throw new Error(`Could not allocate a number for ${name}`);
}

export const DEFAULT_VISIBILITY = {
  showServerIp: false,
  showServerHostname: false,
  showOperatingSystem: false,
  showSshHostname: false,
  showSshPort: false,
  showAppUsername: false,
  showAppPassword: false,
  showDbHostname: false,
  showDbUsername: false,
  showDbPassword: false,
  showGitRepository: false,
  showEnvVariables: false,
  showResourceUsage: true,
  showHostingPrice: true,
  showSubscriptionExpiry: true,
  showDeploymentLogs: false,
};

export const DEFAULT_CLIENT_ACTIONS = {
  canRestartApp: false,
  canStopApp: false,
  canStartApp: false,
  canRedeployApp: false,
  canViewAppLogs: false,
  canManageDomains: false,
  canManageDns: false,
  canManageDatabases: false,
  canExecuteDbQueries: false,
  canManageEnvVars: false,
  canAccessFileManager: false,
  canDownloadBackups: false,
  canRestoreBackups: false,
  canViewBilling: true,
  canCreateSupportTickets: true,
};

export async function getEffectiveClientPermission(clientId: string): Promise<NxClientPermission> {
  const existing = await repos.clientPermissions.findOne({ clientId });
  // Merge over the defaults so records saved before a new flag existed stay complete.
  if (existing) {
    return {
      ...existing,
      visibility: { ...DEFAULT_VISIBILITY, ...existing.visibility },
      actions: { ...DEFAULT_CLIENT_ACTIONS, ...existing.actions },
    };
  }
  return {
    id: `cperm_default_${clientId}`,
    orgId: DEFAULT_ORG_ID,
    clientId,
    serviceType: 'shared_app',
    visibility: { ...DEFAULT_VISIBILITY },
    actions: { ...DEFAULT_CLIENT_ACTIONS },
    allowedProjectIds: [],
    allowedAppIds: [],
    allowedServerIds: [],
    allowedDbIds: [],
    updatedAt: new Date().toISOString(),
    updatedBy: 'system',
  };
}

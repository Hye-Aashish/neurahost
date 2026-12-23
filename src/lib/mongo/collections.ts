import { Collection, Document } from 'mongodb';
import { getMongoDb } from '../mongodb';

/**
 * Clean namespaced NexDeploy collections on the shared MongoDB database.
 * Existing 13 NeuraHost collections remain 100% untouched.
 */
export const NX_COLLECTIONS = {
  // Multi-tenancy, RBAC & Auth
  organizations: 'nx_organizations',
  roles: 'nx_roles',
  sessions: 'nx_sessions',
  loginHistory: 'nx_login_history',
  clientPermissions: 'nx_client_permissions',
  brandingSettings: 'nx_branding_settings',
  platformSettings: 'nx_platform_settings',

  // Subscriptions & Extended Billing
  subscriptions: 'nx_subscriptions',
  payments: 'nx_payments',
  paymentIntents: 'nx_payment_intents',
  counters: 'nx_counters',

  // Servers, SSH & Discovery
  servers: 'nx_servers',
  serverCredentials: 'nx_server_credentials',
  serverInventory: 'nx_server_inventory',
  firewallRules: 'nx_firewall_rules',

  // Projects, Apps, Monorepo & Ports
  projects: 'nx_projects',
  environments: 'nx_environments',
  applications: 'nx_applications',
  serviceDependencies: 'nx_service_dependencies',
  portReservations: 'nx_port_reservations',
  runtimeProcesses: 'nx_runtime_processes',
  envVariables: 'nx_env_variables',

  // GitHub & Auto-Deploy
  gitIntegrations: 'nx_git_integrations',
  repositories: 'nx_repositories',
  webhookDeliveries: 'nx_webhook_deliveries',

  // Deployments, Releases & Persistent Queue
  deployments: 'nx_deployments',
  deploymentLogs: 'nx_deployment_logs',
  deploymentLocks: 'nx_deployment_locks',
  releases: 'nx_releases',
  jobs: 'nx_jobs',

  // Cloudflare, Domains & SSL
  cloudflareIntegrations: 'nx_cloudflare_integrations',
  cloudflareZones: 'nx_cloudflare_zones',
  domains: 'nx_domains',
  dnsHistory: 'nx_dns_history',
  sslCertificates: 'nx_ssl_certificates',

  // Universal Database Manager
  dbConnections: 'nx_db_connections',
  dbBindings: 'nx_db_bindings',
  dbBackups: 'nx_db_backups',
  dbQueryHistory: 'nx_db_query_history',

  // Vault, Monitoring, Alerts & Backups
  vaultEntries: 'nx_vault_entries',
  resourceMetrics: 'nx_resource_metrics',
  healthChecks: 'nx_health_checks',
  alerts: 'nx_alerts',
  notifications: 'nx_notifications',
  auditLogs: 'nx_audit_logs',
  backups: 'nx_backups',
} as const;

export type NxCollectionKey = keyof typeof NX_COLLECTIONS;
export type NxCollectionName = (typeof NX_COLLECTIONS)[NxCollectionKey];

export async function getNxCollection<T extends Document = Document>(
  name: NxCollectionName
): Promise<Collection<T>> {
  const db = await getMongoDb();
  return db.collection<T>(name);
}

export type BuiltinRoleSlug =
  | 'super_admin'
  | 'administrator'
  | 'developer'
  | 'support_staff'
  | 'client'
  | 'custom';

export interface NxRole {
  id: string;
  orgId: string;
  name: string;
  slug: string;
  description?: string;
  isSystem: boolean;
  permissions: string[];
  createdAt: string;
  updatedAt: string;
}

export interface NxSession {
  id: string;
  jti: string;
  userId: string;
  role: 'admin' | 'client';
  roleSlug?: string;
  ip: string;
  userAgent: string;
  impersonatedBy?: string;
  revoked: boolean;
  createdAt: string;
  lastActiveAt: string;
  expiresAt: string;
  expiresAtDate: Date;
}

export interface NxLoginHistory {
  id: string;
  userId: string;
  email: string;
  success: boolean;
  reason?: string;
  ip: string;
  userAgent: string;
  twoFactorUsed: boolean;
  createdAt: string;
  createdAtDate: Date;
}

export interface ClientVisibilityControls {
  showServerIp: boolean;
  showServerHostname: boolean;
  showOperatingSystem: boolean;
  showSshHostname: boolean;
  showSshPort: boolean;
  showAppUsername: boolean;
  showAppPassword: boolean;
  showDbHostname: boolean;
  showDbUsername: boolean;
  showDbPassword: boolean;
  showGitRepository: boolean;
  showEnvVariables: boolean;
  showResourceUsage: boolean;
  showHostingPrice: boolean;
  showSubscriptionExpiry: boolean;
  showDeploymentLogs: boolean;
}

export interface ClientActionPermissions {
  canRestartApp: boolean;
  canStopApp: boolean;
  canStartApp: boolean;
  canRedeployApp: boolean;
  canViewAppLogs: boolean;
  canManageDomains: boolean;
  canManageDns: boolean;
  canManageDatabases: boolean;
  canExecuteDbQueries: boolean;
  canManageEnvVars: boolean;
  canAccessFileManager: boolean;
  canDownloadBackups: boolean;
  canRestoreBackups: boolean;
  canViewBilling: boolean;
  canCreateSupportTickets: boolean;
}

export interface NxClientPermission {
  id: string;
  orgId: string;
  clientId: string;
  serviceType:
    | 'dedicated_vps'
    | 'managed_app'
    | 'managed_workspace'
    | 'shared_app'
    | 'business'
    | 'custom';
  visibility: ClientVisibilityControls;
  actions: ClientActionPermissions;
  allowedProjectIds: string[];
  allowedAppIds: string[];
  allowedServerIds: string[];
  allowedDbIds: string[];
  allowedFileRoot?: string;
  updatedAt: string;
  updatedBy: string;
}

export interface NxBrandingSettings {
  id: string;
  orgId: string;
  platformName: string;
  companyName: string;
  logoUrl: string;
  faviconUrl: string;
  primaryColor: string;
  secondaryColor: string;
  clientPortalDomain: string;
  loginHeadline: string;
  loginSubheadline: string;
  footerText: string;
  supportPhone: string;
  supportEmail: string;
  /** Digits with country code. The WhatsApp buttons are hidden while it is empty. */
  supportWhatsapp?: string;
  invoicePrefix: string;
  invoiceFooter: string;
  /** Printed as the supplier on tax invoices. The first two GSTIN digits decide IGST or CGST+SGST. */
  gstin?: string;
  companyAddress?: string;
  defaultTheme: 'light' | 'dark' | 'system';
  updatedAt: string;
}

export interface NxPlatformSettings {
  id: string;
  orgId: string;
  publicRegistrationEnabled: boolean;
  globalAutoDeployEnabled: boolean;
  requireProdDeployApproval: boolean;
  defaultDeployUser: string;
  maxUploadMb: number;
  sessionTimeoutHours: number;
  telegramBotTokenEnc?: string;
  telegramChatId?: string;
  /** Receives alerts by email when SMTP or the relay webhook is configured. */
  alertEmail?: string;
  discordWebhookUrlEnc?: string;
  emailWebhookUrlEnc?: string;
  /** Written by the background worker, so the status page can tell whether it is running. */
  workerSeenAt?: string;
  updatedAt: string;
}

export interface NxServer {
  id: string;
  orgId: string;
  name: string;
  publicIp: string;
  privateIp?: string;
  hostname?: string;
  sshPort: number;
  sshUsername: string;
  authType: 'password' | 'private_key';
  hostKeyFingerprint?: string;
  hostKeyPinned: boolean;
  provider: string;
  location: string;
  group: string;
  environment: 'production' | 'staging' | 'development' | 'shared';
  tags: string[];
  notes?: string;
  status: 'online' | 'offline' | 'unreachable' | 'unknown';
  osName?: string;
  osVersion?: string;
  cpuCores?: number;
  ramTotalMb?: number;
  ramUsedMb?: number;
  diskTotalGb?: number;
  diskUsedGb?: number;
  uptimeText?: string;
  lastCheckedAt?: string;
  hasCredential: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface NxServerCredential {
  id: string;
  serverId: string;
  orgId: string;
  authType: 'password' | 'private_key';
  passwordEnc?: string;
  privateKeyEnc?: string;
  passphraseEnc?: string;
  updatedAt: string;
}

export interface NxServerInventory {
  id: string;
  serverId: string;
  orgId: string;
  scannedAt: string;
  osInfo: Record<string, any>;
  software: Array<{ name: string; installed: boolean; version?: string }>;
  directories: string[];
  listeningPorts: Array<{ port: number; protocol: string; process: string; bind: string }>;
  webVhosts: Array<{ server: 'apache' | 'nginx'; file: string; domain?: string; documentRoot?: string; proxyPass?: string }>;
  pm2Processes: Array<{ name: string; pm_id?: number; status: string; cpu?: number; memoryMb?: number; restarts?: number; script?: string }>;
  sslCerts: Array<{ domain: string; path: string; expiresAt?: string }>;
  databases: Array<{ engine: string; running: boolean; port?: number }>;
  suggestions: Array<{
    suggestedName: string;
    domain?: string;
    documentRoot?: string;
    port?: number;
    pm2Name?: string;
    webServer?: 'apache' | 'nginx';
    gitRepo?: string;
    gitBranch?: string;
    framework?: string;
  }>;
}

export interface NxProject {
  id: string;
  orgId: string;
  clientId?: string;
  name: string;
  slug: string;
  description?: string;
  autoDeployEnabled: boolean;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface NxEnvironment {
  id: string;
  orgId: string;
  projectId: string;
  name: string;
  slug: string;
  autoDeployEnabled: boolean;
  requireApproval: boolean;
  createdAt: string;
}

export type FrameworkType =
  | 'react-vite'
  | 'vue-vite'
  | 'nextjs'
  | 'nextjs-static'
  | 'nestjs'
  | 'express'
  | 'nodejs'
  | 'angular'
  | 'static'
  | 'laravel'
  | 'php'
  | 'python'
  | 'docker'
  | 'docker-compose'
  | 'custom';

export interface NxApplication {
  id: string;
  orgId: string;
  projectId: string;
  environmentId: string;
  clientId?: string;
  serverId?: string;
  repositoryId?: string;
  name: string;
  slug: string;
  framework: FrameworkType;
  deploymentMode: 'static' | 'runtime' | 'container' | 'custom';
  rootDirectory: string;
  branch: string;
  nodeVersion: string;
  packageManager: 'npm' | 'pnpm' | 'yarn' | 'none';
  installCommand: string;
  buildCommand: string;
  startCommand: string;
  /** Runs after the build and before traffic moves to the new release. */
  migrateCommand?: string;
  outputDirectory: string;
  /** Adopted from an existing VPS site. NexDeploy never writes into its original directory. */
  imported?: boolean;
  port?: number;
  bindHost: string;
  pm2Name?: string;
  pm2Instances: number;
  pm2ExecMode: 'fork' | 'cluster';
  webServer: 'apache' | 'nginx' | 'none';
  domain?: string;
  websitePath?: string;
  healthCheckPath?: string;
  autoDeployEnabled: boolean;
  pendingCommitSha?: string;
  pendingCommitMsg?: string;
  lastDeployedCommitSha?: string;
  currentReleaseId?: string;
  status: 'running' | 'stopped' | 'deploying' | 'failed' | 'unassigned' | 'suspended';
  memoryLimitMb?: number;
  createdAt: string;
  updatedAt: string;
}

export interface NxServiceDependency {
  id: string;
  orgId: string;
  projectId: string;
  sourceAppId: string;
  targetAppId: string;
  watchPath?: string;
  createdAt: string;
}

export interface NxPortReservation {
  id: string;
  orgId: string;
  serverId: string;
  port: number;
  protocol: 'tcp' | 'udp';
  applicationId?: string;
  label: string;
  bindHost: string;
  source: 'auto' | 'manual' | 'discovered';
  createdAt: string;
}

export interface NxEnvVariable {
  id: string;
  orgId: string;
  applicationId: string;
  environmentId: string;
  key: string;
  valueEnc: string;
  isSecret: boolean;
  isBuildTime: boolean;
  linkedFromAppId?: string;
  linkedTemplate?: string;
  version: number;
  updatedAt: string;
  updatedBy: string;
}

export interface NxGitIntegration {
  id: string;
  orgId: string;
  provider: 'github' | 'gitlab' | 'bitbucket' | 'custom';
  label: string;
  accountLogin: string;
  authType: 'pat' | 'github_app' | 'deploy_key';
  tokenEnc?: string;
  status: 'connected' | 'invalid' | 'unverified';
  lastVerifiedAt?: string;
  createdAt: string;
}

export interface NxRepository {
  id: string;
  orgId: string;
  integrationId: string;
  fullName: string;
  owner: string;
  name: string;
  cloneUrl: string;
  defaultBranch: string;
  isPrivate: boolean;
  autoDeployEnabled: boolean;
  webhookId?: string;
  webhookSecretEnc?: string;
  webhookStatus: 'active' | 'manual' | 'none';
  lastCommitSha?: string;
  lastCommitMessage?: string;
  lastSyncedAt?: string;
  detectedServices?: Array<{
    name: string;
    rootDirectory: string;
    framework: FrameworkType;
    deploymentMode: 'static' | 'runtime' | 'container' | 'custom';
    packageManager: 'npm' | 'pnpm' | 'yarn' | 'none';
    buildCommand: string;
    startCommand: string;
    outputDirectory: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface NxWebhookDelivery {
  id: string;
  orgId: string;
  repositoryId?: string;
  repoFullName: string;
  deliveryId: string;
  event: string;
  branch?: string;
  commitSha?: string;
  changedFiles: string[];
  affectedAppIds: string[];
  triggeredDeploymentIds: string[];
  status: 'processed' | 'ignored' | 'pending_manual' | 'rejected';
  reason?: string;
  receivedAt: string;
  receivedAtDate: Date;
}

export const DEPLOYMENT_STAGES = [
  'queued',
  'preflight',
  'repo_prep',
  'checkout',
  'install',
  'env_prep',
  'build',
  'migrate',
  'port_alloc',
  'config_gen',
  'candidate_prep',
  'runtime_start',
  'dns_config',
  'ssl_config',
  'health_check',
  'publish',
  'succeeded',
  'failed',
] as const;

export type DeploymentStage = (typeof DEPLOYMENT_STAGES)[number];

export interface NxDeployment {
  id: string;
  orgId: string;
  projectId: string;
  applicationId: string;
  serverId?: string;
  trigger: 'manual' | 'github_push' | 'rollback' | 'zip' | 'scheduled' | 'retry';
  branch: string;
  commitSha?: string;
  commitMessage?: string;
  status: 'awaiting_approval' | 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled' | 'rolled_back';
  currentStage: DeploymentStage;
  progress: number;
  releaseId?: string;
  /** Rollbacks only: the earlier release to switch back to. */
  targetReleaseId?: string;
  durationMs?: number;
  errorSummary?: string;
  triggeredBy: string;
  /** Asks the worker to stop. Ignored once the new release has gone live. */
  cancelRequested?: boolean;
  createdAt: string;
  startedAt?: string;
  finishedAt?: string;
}

export interface NxDeploymentLog {
  id: string;
  deploymentId: string;
  seq: number;
  stage: DeploymentStage;
  level: 'info' | 'warn' | 'error' | 'success';
  message: string;
  createdAt: string;
  createdAtDate: Date;
}

export interface NxRelease {
  id: string;
  orgId: string;
  applicationId: string;
  deploymentId: string;
  serverId?: string;
  commitSha?: string;
  releasePath: string;
  publicPath?: string;
  webConfigBackup?: string;
  isCurrent: boolean;
  hasSchemaMigration: boolean;
  createdAt: string;
}

export interface NxCloudflareIntegration {
  id: string;
  orgId: string;
  label: string;
  clientId?: string;
  tokenEnc: string;
  accountEmail?: string;
  status: 'verified' | 'invalid' | 'unverified';
  lastVerifiedAt?: string;
  zonesCount: number;
  createdAt: string;
}

export interface NxCloudflareZone {
  id: string;
  orgId: string;
  integrationId: string;
  zoneId: string;
  name: string;
  status: string;
  sslMode?: string;
  clientId?: string;
  syncedAt: string;
}

export interface NxDomain {
  id: string;
  orgId: string;
  fqdn: string;
  applicationId?: string;
  serverId?: string;
  clientId?: string;
  cloudflareIntegrationId?: string;
  cloudflareZoneId?: string;
  isRootDomain: boolean;
  aliases: string[];
  wwwRedirect: boolean;
  forceHttps: boolean;
  dnsStatus: 'verified' | 'pending' | 'mismatch' | 'manual';
  sslStatus: 'active' | 'pending' | 'expiring' | 'expired' | 'none';
  createdAt: string;
  updatedAt: string;
}

export interface NxSslCertificate {
  id: string;
  orgId: string;
  domain: string;
  serverId?: string;
  applicationId?: string;
  issuer: string;
  challengeType: 'http-01' | 'dns-01' | 'cloudflare-dns' | 'custom' | 'discovered';
  wildcard: boolean;
  autoRenew: boolean;
  certPath?: string;
  status: 'active' | 'expiring' | 'expired' | 'pending' | 'error';
  lastError?: string;
  expiresAt?: string;
  lastCheckedAt?: string;
  createdAt: string;
}

export type DbEngine = 'postgresql' | 'mysql' | 'mariadb' | 'mongodb' | 'redis' | 'supabase';

export interface NxDbConnection {
  id: string;
  orgId: string;
  name: string;
  engine: DbEngine;
  provider: string;
  hostingType: 'local_vps' | 'remote_vps' | 'cloud' | 'self_hosted';
  clientId?: string;
  projectId?: string;
  serverId?: string;
  host: string;
  port: number;
  databaseName: string;
  username?: string;
  passwordEnc?: string;
  connectionUriEnc?: string;
  managementApiUrl?: string;
  managementTokenEnc?: string;
  publicAnonKeyEnc?: string;
  tlsEnabled: boolean;
  sshTunnelServerId?: string;
  readOnlyDefault: boolean;
  allowWriteQueries: boolean;
  status: 'connected' | 'error' | 'untested';
  lastHealthCheckAt?: string;
  lastError?: string;
  capabilities: string[];
  createdAt: string;
  updatedAt: string;
}

export interface NxDbBinding {
  id: string;
  orgId: string;
  applicationId: string;
  connectionId: string;
  envKey: string;
  bindingType: 'uri' | 'host' | 'port' | 'user' | 'password' | 'database' | 'supabase_url' | 'supabase_anon';
  createdAt: string;
}

export interface NxVaultEntry {
  id: string;
  orgId: string;
  label: string;
  type: 'app_admin' | 'database' | 'ssh' | 'sftp' | 'api_key' | 'external' | 'custom';
  loginUrl?: string;
  hostname?: string;
  port?: number;
  username?: string;
  secretEnc: string;
  clientId?: string;
  projectId?: string;
  applicationId?: string;
  visibleToClient: boolean;
  notes?: string;
  lastRotatedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface NxFirewallRule {
  id: string;
  orgId: string;
  serverId: string;
  port: string;
  protocol: 'tcp' | 'udp' | 'any';
  action: 'allow' | 'deny' | 'limit';
  sourceIp: string;
  comment: string;
  isProtectedSsh: boolean;
  applied: boolean;
  lastError?: string;
  createdAt: string;
}

export interface NxHealthCheck {
  id: string;
  orgId: string;
  targetType: 'server' | 'application' | 'database' | 'ssl';
  targetId: string;
  name: string;
  url?: string;
  intervalSec: number;
  expectedStatus: number;
  enabled: boolean;
  lastStatus: 'up' | 'down' | 'unknown';
  lastHttpCode?: number;
  lastLatencyMs?: number;
  lastCheckedAt?: string;
  createdAt: string;
}

export interface NxNotification {
  id: string;
  orgId: string;
  userId?: string;
  channel: 'in_app' | 'email' | 'telegram' | 'discord';
  trigger: string;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'critical' | 'success';
  read: boolean;
  delivered: boolean;
  createdAt: string;
  createdAtDate: Date;
}

export interface NxAuditLog {
  id: string;
  orgId: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  action: string;
  category:
    | 'auth'
    | 'rbac'
    | 'server'
    | 'deploy'
    | 'git'
    | 'cloudflare'
    | 'ssl'
    | 'database'
    | 'vault'
    | 'firewall'
    | 'files'
    | 'terminal'
    | 'billing'
    | 'branding';
  targetType?: string;
  targetId?: string;
  detail: string;
  ip?: string;
  createdAt: string;
}

export interface NxSubscription {
  id: string;
  orgId: string;
  clientId: string;
  clientName: string;
  planName: string;
  serviceType:
    | 'dedicated_vps'
    | 'managed_app'
    | 'managed_workspace'
    | 'shared_app'
    | 'business'
    | 'custom';
  price: number;
  currency: string;
  discount: number;
  billingCycle: 'monthly' | 'quarterly' | 'half_yearly' | 'yearly' | 'lifetime' | 'custom';
  customDays?: number;
  startDate: string;
  expiryDate: string;
  renewalDate: string;
  graceDays: number;
  status: 'trial' | 'active' | 'expiring_soon' | 'grace_period' | 'expired' | 'suspended' | 'cancelled';
  autoSuspend: boolean;
  appLimit: number;
  dbLimit: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface NxPayment {
  id: string;
  orgId: string;
  clientId: string;
  subscriptionId?: string;
  orderId?: string;
  invoiceNumber: string;
  amount: number;
  amountDue: number;
  currency: string;
  method: 'bank_transfer' | 'upi' | 'cash' | 'card' | 'razorpay' | 'stripe' | 'other';
  reference?: string;
  status: 'paid' | 'partial' | 'pending' | 'refunded';
  paidAt: string;
  notes?: string;
  createdAt: string;
}

/** One payment attempt. The order, top-up or renewal it pays for is stored in `payload`. */
export interface NxPaymentIntent {
  id: string;
  orgId: string;
  userId: string;
  purpose: 'order' | 'wallet_topup' | 'renewal';
  provider: 'razorpay' | 'wallet' | 'simulated';
  method: 'upi' | 'card' | 'netbanking' | 'wallet';
  amountINR: number;
  payload: Record<string, any>;
  providerOrderId?: string;
  providerPaymentId?: string;
  status: 'created' | 'fulfilling' | 'paid' | 'failed';
  failureReason?: string;
  resultId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface NxDeploymentLock {
  id: string;
  applicationId: string;
  deploymentId: string;
  expiresAtDate: Date;
  createdAt: string;
}

export interface NxResourceMetric {
  id: string;
  targetType: 'server' | 'application';
  targetId: string;
  cpuPercent: number;
  ramUsedMb: number;
  ramTotalMb: number;
  diskUsedGb: number;
  diskTotalGb: number;
  ts: string;
  tsDate: Date;
}

export interface NxDnsHistory {
  id: string;
  domainId: string;
  action: 'upsert' | 'delete';
  recordType?: string;
  recordName?: string;
  content?: string;
  actorName: string;
  createdAt: string;
  createdAtDate: Date;
}

export interface NxDbQueryHistory {
  id: string;
  connectionId: string;
  query: string;
  mode: 'read' | 'write';
  success: boolean;
  rowCount?: number;
  durationMs?: number;
  error?: string;
  actorName: string;
  createdAt: string;
  createdAtDate: Date;
}

export interface NxJob {
  id: string;
  orgId: string;
  type: 'deploy' | 'discover' | 'setup' | 'backup' | 'healthcheck' | 'ssl_issue' | 'server_metrics';
  payload: Record<string, any>;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'dead' | 'cancelled';
  priority: number;
  attempts: number;
  maxAttempts: number;
  lockUntil?: Date;
  /** Set on every claim, so a worker that lost its lease cannot overwrite the result. */
  claimId?: string;
  lastError?: string;
  output?: string;
  runAt: Date;
  createdAt: string;
  updatedAt: string;
}

export interface NxBackup {
  id: string;
  orgId: string;
  type: 'application' | 'database' | 'web_config' | 'env' | 'control_plane' | 'migration';
  targetId?: string;
  targetName: string;
  serverId?: string;
  storageLocation: string;
  /** Path of the archive on the target server. */
  remotePath?: string;
  sizeBytes?: number;
  checksum?: string;
  encrypted: boolean;
  status: 'completed' | 'pending' | 'failed' | 'verified';
  notes?: string;
  createdAt: string;
}

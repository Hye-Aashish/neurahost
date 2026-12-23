import { NextResponse } from 'next/server';
import { getSession, requireAdmin, getClientIp, isValidEmail } from '@/lib/auth';
import { repos, DEFAULT_ORG_ID, recordAudit } from '@/lib/mongo/repositories';
import { encryptVaultSecret } from '@/lib/nexdeploy/crypto';
import { DEFAULT_BRANDING, DEFAULT_PLATFORM_SETTINGS, getBranding, getPlatformSettings } from '@/lib/branding';
import { isValidGstin } from '@/lib/gst';
import type { NxPlatformSettings } from '@/lib/nexdeploy/types';

export const dynamic = 'force-dynamic';

function publicSettings(s: NxPlatformSettings) {
  const { telegramBotTokenEnc, discordWebhookUrlEnc, emailWebhookUrlEnc, ...rest } = s;
  return {
    ...rest,
    hasTelegram: Boolean(telegramBotTokenEnc),
    hasDiscord: Boolean(discordWebhookUrlEnc),
    hasEmailWebhook: Boolean(emailWebhookUrlEnc),
  };
}

export async function GET(req: Request) {
  const branding = await getBranding();
  const session = await getSession(req);
  if (session?.role !== 'admin') return NextResponse.json({ success: true, branding });
  return NextResponse.json({ success: true, branding, settings: publicSettings(await getPlatformSettings()) });
}

const isHttpsUrl = (v: string) => {
  try {
    return new URL(v).protocol === 'https:';
  } catch {
    return false;
  }
};
/** Uploaded images may live in /public, so site-relative paths are fine too. */
const isImageUrl = (v: string) => v === '' || /^\/[^/\\]/.test(v) || isHttpsUrl(v);
const isColor = (v: string) => /^#[0-9a-fA-F]{6}$/.test(v);
const maxLength = (n: number) => (v: string) => v.length <= n;

const BRANDING_RULES: Record<string, { ok: (v: string) => boolean; error: string }> = {
  platformName: { ok: (v) => v.length > 0 && v.length <= 60, error: 'Platform name must be 1 to 60 characters' },
  companyName: { ok: (v) => v.length > 0 && v.length <= 120, error: 'Company name must be 1 to 120 characters' },
  logoUrl: { ok: isImageUrl, error: 'Logo must be an https:// address' },
  faviconUrl: { ok: isImageUrl, error: 'Favicon must be an https:// address' },
  primaryColor: { ok: isColor, error: 'Primary color must look like #B21236' },
  secondaryColor: { ok: isColor, error: 'Secondary color must look like #14110F' },
  clientPortalDomain: {
    ok: (v) => v === '' || /^([a-z0-9-]+\.)+[a-z]{2,}$/i.test(v),
    error: 'Portal domain must be a plain host name such as portal.example.com',
  },
  loginHeadline: { ok: maxLength(120), error: 'Login headline is too long' },
  loginSubheadline: { ok: maxLength(300), error: 'Login text is too long' },
  footerText: { ok: maxLength(200), error: 'Footer text is too long' },
  supportPhone: { ok: maxLength(30), error: 'Support phone is too long' },
  supportEmail: { ok: (v) => v === '' || isValidEmail(v), error: 'Support email is not valid' },
  supportWhatsapp: {
    ok: (v) => /^(\d{10,15})?$/.test(v),
    error: 'WhatsApp number must be 10 to 15 digits with the country code, for example 919812345678',
  },
  // GST allows 16 characters for the whole invoice number, which leaves 7 for the prefix.
  invoicePrefix: {
    ok: (v) => /^[A-Za-z0-9/-]{1,7}$/.test(v),
    error: 'Invoice prefix may use up to 7 letters, digits, "-" or "/"',
  },
  invoiceFooter: { ok: maxLength(300), error: 'Invoice footer is too long' },
  gstin: { ok: (v) => v === '' || isValidGstin(v), error: 'GSTIN is not in a valid format' },
  companyAddress: { ok: maxLength(300), error: 'Company address is too long' },
};

async function parseSettings(s: Record<string, any>): Promise<Partial<NxPlatformSettings> | string> {
  const updates: Partial<NxPlatformSettings> = {};
  for (const key of ['publicRegistrationEnabled', 'globalAutoDeployEnabled', 'requireProdDeployApproval'] as const) {
    if (typeof s[key] === 'boolean') updates[key] = s[key];
  }
  if (s.defaultDeployUser !== undefined) {
    if (!/^[a-z_][a-z0-9_-]{0,31}$/.test(String(s.defaultDeployUser))) return 'Deploy user is not a valid Linux user name';
    updates.defaultDeployUser = s.defaultDeployUser;
  }
  if (s.sessionTimeoutHours !== undefined) {
    const hours = Number(s.sessionTimeoutHours);
    if (!Number.isInteger(hours) || hours < 1 || hours > 720) return 'Session timeout must be 1 to 720 hours';
    updates.sessionTimeoutHours = hours;
  }
  if (s.telegramChatId !== undefined) {
    if (!/^(-?\d{1,20}|@\w{5,32})?$/.test(String(s.telegramChatId))) return 'Telegram chat ID must be a number or @channelname';
    updates.telegramChatId = String(s.telegramChatId);
  }
  if (s.alertEmail !== undefined) {
    if (s.alertEmail !== '' && !isValidEmail(s.alertEmail)) return 'Alert email is not valid';
    updates.alertEmail = s.alertEmail;
  }
  if (s.telegramBotToken) {
    if (!/^\d{5,}:[\w-]{30,}$/.test(s.telegramBotToken)) return 'Telegram bot token is not in the expected format';
    updates.telegramBotTokenEnc = encryptVaultSecret(s.telegramBotToken);
  }
  if (s.discordWebhookUrl) {
    if (!/^https:\/\/(\w+\.)?discord(app)?\.com\/api\/webhooks\//.test(s.discordWebhookUrl)) return 'This is not a Discord webhook URL';
    updates.discordWebhookUrlEnc = encryptVaultSecret(s.discordWebhookUrl);
  }
  if (s.emailWebhookUrl) {
    if (!isHttpsUrl(s.emailWebhookUrl)) return 'Email relay URL must start with https://';
    updates.emailWebhookUrlEnc = encryptVaultSecret(s.emailWebhookUrl);
  }
  return updates;
}

export async function PATCH(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.errorResponse) return auth.errorResponse;
  const { session } = auth;
  const body = await req.json().catch(() => ({}));
  const updatedAt = new Date().toISOString();
  const audit = (action: string, detail: string) =>
    recordAudit({
      actorId: session.id,
      actorName: session.name,
      actorRole: session.role,
      action,
      category: 'branding',
      detail,
      ip: getClientIp(req),
    });

  if (body.branding) {
    const updates: Record<string, any> = {};
    for (const [key, rule] of Object.entries(BRANDING_RULES)) {
      if (body.branding[key] === undefined) continue;
      const value = String(body.branding[key]).trim();
      if (!rule.ok(value)) return NextResponse.json({ error: rule.error }, { status: 400 });
      updates[key] = key === 'gstin' ? value.toUpperCase() : value;
    }
    const saved = await repos.branding.upsert(
      { orgId: DEFAULT_ORG_ID },
      { ...((await repos.branding.findOne({ orgId: DEFAULT_ORG_ID })) || DEFAULT_BRANDING), ...updates, updatedAt }
    );
    await audit('branding.updated', `Updated white-label branding (${saved.platformName})`);
    return NextResponse.json({ success: true, branding: saved });
  }

  if (body.settings) {
    const updates = await parseSettings(body.settings);
    if (typeof updates === 'string') return NextResponse.json({ error: updates }, { status: 400 });
    const saved = await repos.platformSettings.upsert(
      { orgId: DEFAULT_ORG_ID },
      {
        ...DEFAULT_PLATFORM_SETTINGS,
        ...((await repos.platformSettings.findOne({ orgId: DEFAULT_ORG_ID })) || {}),
        ...updates,
        updatedAt,
      }
    );
    await audit('settings.updated', `Updated platform settings: ${Object.keys(updates).join(', ')}`);
    return NextResponse.json({ success: true, settings: publicSettings(saved) });
  }

  return NextResponse.json({ error: 'Provide branding or settings object' }, { status: 400 });
}

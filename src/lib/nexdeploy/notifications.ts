import { repos, DEFAULT_ORG_ID, genId } from '../mongo/repositories';
import { getPlatformSettings } from '../branding';
import { isEmailConfigured, sendEmail } from '../email';
import { decryptVaultSecret } from './crypto';
import type { NxNotification } from './types';

async function postJson(url: string, body: unknown): Promise<void> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
}

/** Records an in-app alert and sends it to every configured channel. Never throws. */
export async function dispatchNotification(params: {
  userId?: string;
  trigger: string;
  title: string;
  message: string;
  severity: NxNotification['severity'];
}): Promise<Record<string, string>> {
  const results: Record<string, string> = {};
  const attempt = async (channel: string, send: () => Promise<void>) => {
    try {
      await send();
      results[channel] = 'sent';
    } catch (err: any) {
      results[channel] = err?.message || 'failed';
      console.error(`[notify] ${channel} failed for "${params.title}": ${results[channel]}`);
    }
  };

  await attempt('in_app', async () => {
    await repos.notifications.insert({
      id: genId('ntf'),
      orgId: DEFAULT_ORG_ID,
      ...params,
      channel: 'in_app',
      read: false,
      delivered: true,
      createdAt: new Date().toISOString(),
      createdAtDate: new Date(),
    });
  });

  const settings = await getPlatformSettings().catch(() => null);
  if (!settings) return results;
  const subject = `[${params.severity.toUpperCase()}] ${params.title}`;
  const discord = decryptVaultSecret(settings.discordWebhookUrlEnc);
  const telegram = decryptVaultSecret(settings.telegramBotTokenEnc);
  const relay = decryptVaultSecret(settings.emailWebhookUrlEnc);
  const alertEmail = settings.alertEmail;
  const sends: Promise<void>[] = [];

  if (discord) {
    sends.push(
      attempt('discord', () =>
        postJson(discord, {
          content: `**${subject}**\n${params.message}`.slice(0, 1900),
          allowed_mentions: { parse: [] },
        })
      )
    );
  }
  if (telegram && settings.telegramChatId) {
    sends.push(
      attempt('telegram', () =>
        postJson(`https://api.telegram.org/bot${telegram}/sendMessage`, {
          chat_id: settings.telegramChatId,
          text: `${subject}\n${params.message}`.slice(0, 4000),
        })
      )
    );
  }
  if (alertEmail && isEmailConfigured()) {
    sends.push(
      attempt('email', async () => {
        const accepted = await sendEmail({ to: alertEmail, subject, text: params.message });
        if (!accepted) throw new Error('The mail server did not accept the message');
      })
    );
  }
  if (relay) sends.push(attempt('email_relay', () => postJson(relay, { to: alertEmail, subject, text: params.message })));
  await Promise.all(sends);
  return results;
}

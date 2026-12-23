import nodemailer from 'nodemailer';
import type { Order, User } from './db';

/** SMTP_URL example: smtps://user:password@smtp.example.com:465 */
export function isEmailConfigured(): boolean {
  return Boolean(process.env.SMTP_URL && process.env.EMAIL_FROM);
}

/** Returns true only when the mail server accepted the message. */
export async function sendEmail(msg: { to: string; subject: string; text: string }): Promise<boolean> {
  if (!isEmailConfigured()) return false;
  try {
    const transport = nodemailer.createTransport(process.env.SMTP_URL as string);
    await transport.sendMail({ from: process.env.EMAIL_FROM, ...msg });
    return true;
  } catch (err: any) {
    console.error(`[email] "${msg.subject}" was not sent: ${err?.message || err}`);
    return false;
  }
}

const inr = (n: number) => `INR ${n.toLocaleString('en-IN')}`;

export async function sendOrderReceipt(order: Order): Promise<boolean> {
  return sendEmail({
    to: order.userEmail,
    subject: `Payment received: order ${order.id}`,
    text: [
      `Hello ${order.userName},`,
      '',
      `We received your payment for order ${order.id} (invoice ${order.invoiceNumber}).`,
      '',
      ...order.items.map((i) => `- ${i.planName}${i.domain ? ` (${i.domain})` : ''}`),
      '',
      `Subtotal: ${inr(order.subtotal)}`,
      `GST (18%): ${inr(order.gst18)}`,
      `Total: ${inr(order.grandTotal)}`,
      '',
      'You can download the tax invoice from the Invoices page of your dashboard.',
    ].join('\n'),
  });
}

/** Never contains the login details: those stay behind the customer's sign-in. */
export async function sendServiceReady(user: User, service: { planName: string; domain: string }): Promise<boolean> {
  return sendEmail({
    to: user.email,
    subject: `Your service is ready: ${service.domain}`,
    text: `Hello ${user.name},\n\n${service.planName} (${service.domain}) is now running. Sign in to your dashboard and open Services to see the login details.`,
  });
}

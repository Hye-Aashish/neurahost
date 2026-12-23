import { NextResponse } from 'next/server';
import { z } from 'zod';
import { checkRateLimit, getClientIp, getSession } from '@/lib/auth';
import { requiredText, text } from '@/lib/api-schemas';
import { db, Ticket } from '@/lib/db';
import { errorResponse, parse } from '@/lib/nexdeploy/admin-route';

const DEPARTMENT_BY_SUBJECT: Record<string, Ticket['department']> = {
  'General Technical Query': 'Technical NOC',
  'Bare Metal & Custom Specs': 'Sales',
  'Free White-Glove Migration': 'Site Migration',
  'GST Tax Invoicing & Credit': 'Billing & GST',
  'Colocation & Private Racks': 'Sales',
};

const schema = z.object({
  name: requiredText(120),
  email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
  phone: text(32).default(''),
  subject: requiredText(120),
  message: requiredText(4000),
});

/** Public contact form: a support ticket plus an entry in the CRM. */
export async function POST(request: Request) {
  try {
    if (!checkRateLimit(`contact_${getClientIp(request)}`, 5, 10 * 60 * 1000).allowed) {
      return NextResponse.json({ error: 'Too many messages. Please wait ten minutes and try again.' }, { status: 429 });
    }
    const input = parse(schema, await request.json().catch(() => ({})));
    const session = await getSession(request);

    const ticket = await db.createTicket({
      userId: session?.id || 'lead_contact',
      userName: session?.name || input.name,
      userEmail: session?.email || input.email,
      subject: `[Website] ${input.subject}`,
      department: DEPARTMENT_BY_SUBJECT[input.subject] || 'Technical NOC',
      priority: 'medium',
      initialMessage: `${input.message}\n\nPhone: ${input.phone || 'not given'}\nReply to: ${input.email}`,
    });

    const note = `Contact form, ticket ${ticket.id}: ${input.subject}`;
    const known = (await db.getCrmClients()).find((c) => c.email.toLowerCase() === input.email);
    const client =
      known ||
      (await db.createCrmClient({
        name: input.name,
        email: input.email,
        phone: input.phone,
        company: '',
        city: '',
        state: '',
        stage: 'lead',
        leadSource: 'Contact form',
        dealValueINR: 0,
        assignedRep: '',
      }));
    await db.addCrmNote(client.id, note, 'Website');

    return NextResponse.json({ success: true, ticketId: ticket.id, hasAccount: Boolean(session) });
  } catch (err) {
    return errorResponse(err);
  }
}

import { NextResponse } from 'next/server';
import { db, Ticket } from '@/lib/db';
import { requireSession, isPlainString, isValidEmail } from '@/lib/auth';

const VALID_DEPARTMENTS: Ticket['department'][] = ['Technical NOC', 'Billing & GST', 'Site Migration', 'Sales'];
const VALID_PRIORITIES: Ticket['priority'][] = ['critical', 'high', 'medium', 'low'];

export async function GET(request: Request) {
  try {
    const auth = await requireSession(request);
    if (auth.errorResponse) return auth.errorResponse;
    const { session } = auth;

    let tickets = await db.getTickets();

    if (session.role === 'admin') {
      const { searchParams } = new URL(request.url);
      const userId = searchParams.get('userId');
      if (userId) {
        tickets = tickets.filter((t) => t.userId === userId);
      }
      return NextResponse.json({ success: true, count: tickets.length, tickets });
    }

    // Strict IDOR protection: clients see ONLY their own tickets
    const clientTickets = tickets.filter((t) => t.userId === session.id);
    return NextResponse.json({
      success: true,
      count: clientTickets.length,
      tickets: clientTickets,
    });
  } catch {
    return NextResponse.json({ error: 'Failed to fetch tickets' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireSession(request);
    if (auth.errorResponse) return auth.errorResponse;
    const { session } = auth;

    const body = await request.json();
    const {
      subject,
      department = 'Technical NOC',
      priority = 'medium',
      message,
      targetEmail,
      targetName,
    } = body;

    if (!isPlainString(subject, 200) || !subject.trim() || !isPlainString(message, 4000) || !message.trim()) {
      return NextResponse.json({ error: 'Subject and message are required' }, { status: 400 });
    }

    const safeDepartment = VALID_DEPARTMENTS.includes(department) ? department : 'Technical NOC';
    const safePriority = VALID_PRIORITIES.includes(priority) ? priority : 'medium';

    let ticketUserId = session.id;
    let ticketUserName = session.name;
    let ticketUserEmail = session.email;

    const forCustomer = session.role === 'admin' && targetEmail !== undefined;
    if (forCustomer) {
      if (!isValidEmail(targetEmail)) return NextResponse.json({ error: 'Enter the email of the customer' }, { status: 400 });
      const target = await db.getUserByEmail(targetEmail);
      ticketUserEmail = target?.email || targetEmail.trim().toLowerCase();
      // Without an account the customer cannot see the ticket online; staff answer by email or phone.
      ticketUserId = target?.id || 'guest';
      ticketUserName = target?.name || (isPlainString(targetName, 120) && targetName.trim()) || ticketUserEmail.split('@')[0];
    }

    const ticket = await db.createTicket({
      userId: ticketUserId,
      userName: ticketUserName,
      userEmail: ticketUserEmail,
      subject: subject.trim(),
      department: safeDepartment,
      priority: safePriority,
      initialMessage: message.trim(),
      staffName: forCustomer ? `${session.name} (Support Team)` : undefined,
    });

    return NextResponse.json({ success: true, ticket });
  } catch {
    return NextResponse.json({ error: 'Failed to create ticket' }, { status: 500 });
  }
}

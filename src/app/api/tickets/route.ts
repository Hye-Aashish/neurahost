import { NextResponse } from 'next/server';
import { db, Ticket } from '@/lib/db';
import { requireSession, isPlainString } from '@/lib/auth';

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
      targetUserId,
    } = body;

    if (!isPlainString(subject, 200) || !subject.trim() || !isPlainString(message, 4000) || !message.trim()) {
      return NextResponse.json({ error: 'Subject and message are required' }, { status: 400 });
    }

    const safeDepartment = VALID_DEPARTMENTS.includes(department) ? department : 'Technical NOC';
    const safePriority = VALID_PRIORITIES.includes(priority) ? priority : 'medium';

    let ticketUserId = session.id;
    let ticketUserName = session.name;
    let ticketUserEmail = session.email;

    if (session.role === 'admin' && isPlainString(targetUserId, 80) && targetUserId.trim()) {
      const targetUser = await db.getUserById(targetUserId.trim());
      if (targetUser) {
        ticketUserId = targetUser.id;
        ticketUserName = targetUser.name;
        ticketUserEmail = targetUser.email;
      }
    }

    const ticket = await db.createTicket({
      userId: ticketUserId,
      userName: ticketUserName,
      userEmail: ticketUserEmail,
      subject: subject.trim(),
      department: safeDepartment,
      priority: safePriority,
      initialMessage: message.trim(),
    });

    return NextResponse.json({ success: true, ticket });
  } catch {
    return NextResponse.json({ error: 'Failed to create ticket' }, { status: 500 });
  }
}

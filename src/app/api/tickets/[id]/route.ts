import { NextResponse } from 'next/server';
import { db, Ticket } from '@/lib/db';
import { requireSession, requireAdmin, isPlainString } from '@/lib/auth';
import { sendEmail } from '@/lib/email';

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireSession(request);
    if (auth.errorResponse) return auth.errorResponse;
    const { session } = auth;

    const ticket = await db.getTicketById(params.id);
    if (!ticket) {
      return NextResponse.json({ error: 'Ticket not found' }, { status: 404 });
    }

    if (session.role !== 'admin' && ticket.userId !== session.id) {
      return NextResponse.json(
        { error: 'Forbidden: You are not authorized to view this support ticket' },
        { status: 403 }
      );
    }

    return NextResponse.json({ success: true, ticket });
  } catch {
    return NextResponse.json({ error: 'Failed to fetch ticket' }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireSession(request);
    if (auth.errorResponse) return auth.errorResponse;
    const { session } = auth;

    const existing = await db.getTicketById(params.id);
    if (!existing) {
      return NextResponse.json({ error: 'Ticket not found' }, { status: 404 });
    }

    if (session.role !== 'admin' && existing.userId !== session.id) {
      return NextResponse.json(
        { error: 'Forbidden: You can only reply to your own tickets' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { message } = body;

    if (!isPlainString(message, 4000) || !message.trim()) {
      return NextResponse.json({ error: 'Message content is required' }, { status: 400 });
    }

    // Derive sender strictly from verified session (never trust body.sender)
    const sender: 'client' | 'admin' = session.role === 'admin' ? 'admin' : 'client';
    const senderName =
      session.role === 'admin' ? `${session.name} (Support Team)` : session.name;

    const updated = await db.addTicketMessage(params.id, sender, senderName, message.trim());
    if (!updated) {
      return NextResponse.json({ error: 'Ticket not found' }, { status: 404 });
    }

    // Visitors who wrote through the website have no portal account, so email is their only way to see the reply.
    const emailed =
      sender === 'admin' &&
      (await sendEmail({
        to: updated.userEmail,
        subject: `Re: ${updated.subject} (${updated.id})`,
        text: `Hello ${updated.userName},\n\n${message.trim()}\n\nTicket ${updated.id}`,
      }));

    return NextResponse.json({ success: true, ticket: updated, emailed, needsEmail: updated.userId === 'guest' || updated.userId.startsWith('lead_') });
  } catch {
    return NextResponse.json({ error: 'Failed to add reply' }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireAdmin(request);
    if (auth.errorResponse) return auth.errorResponse;

    const body = await request.json();
    const { status, priority } = body as {
      status: Ticket['status'];
      priority?: Ticket['priority'];
    };

    if (!status || !['open', 'in-progress', 'resolved', 'closed'].includes(status)) {
      return NextResponse.json({ error: 'Valid status is required' }, { status: 400 });
    }

    const updated = await db.updateTicketStatus(params.id, status, priority);
    if (!updated) {
      return NextResponse.json({ error: 'Ticket not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, ticket: updated });
  } catch {
    return NextResponse.json({ error: 'Failed to update ticket' }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireAdmin(request);
    if (auth.errorResponse) return auth.errorResponse;

    if (!(await db.deleteTicket(params.id))) return NextResponse.json({ error: 'Ticket not found' }, { status: 404 });
    return NextResponse.json({ success: true, message: 'Ticket deleted successfully' });
  } catch {
    return NextResponse.json({ error: 'Failed to delete ticket' }, { status: 500 });
  }
}

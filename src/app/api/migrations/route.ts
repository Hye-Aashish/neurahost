import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession, checkRateLimit, getClientIp, isPlainString, isValidEmail } from '@/lib/auth';

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`migration_${ip}`, 5, 10 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many migration requests submitted. Please wait before trying again.' },
        { status: 429 }
      );
    }

    const session = await getSession(request);
    const body = await request.json();
    const { domain, currentHost, destinationTarget, controlPanel = 'cpanel', username = '', notes = '', userEmail } = body;

    if (
      !isPlainString(domain, 253) ||
      !domain.trim() ||
      !isPlainString(currentHost, 120) ||
      !currentHost.trim() ||
      !isPlainString(destinationTarget, 200) ||
      !destinationTarget.trim()
    ) {
      return NextResponse.json(
        { error: 'Domain, current host, and NeuraHost destination target are required' },
        { status: 400 }
      );
    }

    const email = session?.email || (isValidEmail(userEmail) ? userEmail.trim() : '');
    if (!email) {
      return NextResponse.json({ error: 'Valid contact email is required' }, { status: 400 });
    }

    // Never log or store plaintext migration passwords; instruct user / admin vault handling
    const summaryMessage = [
      'Inbound Migration Request TO NeuraHost Platform:',
      `• Domain: ${domain.trim()}`,
      `• Source Provider: ${currentHost.trim()}`,
      `• Destination NeuraHost Plan/Order: ${destinationTarget.trim()}`,
      `• Control Panel: ${isPlainString(controlPanel, 40) ? controlPanel.toUpperCase() : 'CPANEL'}`,
      `• Source Username: ${isPlainString(username, 120) ? username.trim() || 'Provided' : 'Provided'}`,
      `• Notes: ${isPlainString(notes, 1000) ? notes.trim() || 'None' : 'None'}`,
    ].join('\n');

    const ticket = await db.createTicket({
      userId: session?.id || 'lead_migration',
      userName: session?.name || email.split('@')[0],
      userEmail: email,
      subject: `[Inbound Migration] ${domain.trim()} (${currentHost.trim()} → NeuraHost)`,
      department: 'Site Migration',
      priority: 'high',
      initialMessage: summaryMessage,
    });

    return NextResponse.json({ success: true, ticket });
  } catch {
    return NextResponse.json({ error: 'Failed to submit migration request' }, { status: 500 });
  }
}


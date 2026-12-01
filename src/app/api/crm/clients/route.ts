import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';

export async function GET(request: Request) {
  try {
    const session = await getSession(request);
    if (!session || session.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden: Admin authorization required' }, { status: 403 });
    }

    const clients = await db.getCrmClients();
    return NextResponse.json({ success: true, count: clients.length, clients });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch CRM clients' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getSession(request);
    if (!session || session.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden: Admin authorization required' }, { status: 403 });
    }

    const body = await request.json();
    const {
      name,
      email,
      phone = '',
      company = '',
      gstin = '',
      city = 'Mumbai',
      state = 'Maharashtra',
      stage = 'lead',
      leadSource = 'Direct Inbound',
      dealValueINR = 15000,
      assignedRep = 'Aditya Vardhan (NOC Lead)',
      initialNote = '',
    } = body;

    if (!name || !email) {
      return NextResponse.json({ error: 'Client name and email are required' }, { status: 400 });
    }

    const newClient = await db.createCrmClient({
      name,
      email,
      phone,
      company,
      gstin,
      city,
      state,
      stage,
      leadSource,
      dealValueINR: Number(dealValueINR) || 0,
      assignedRep,
    });

    if (initialNote) {
      await db.addCrmNote(newClient.id, initialNote, session.name || 'Admin');
    }

    return NextResponse.json({ success: true, client: newClient });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to create CRM client' }, { status: 500 });
  }
}

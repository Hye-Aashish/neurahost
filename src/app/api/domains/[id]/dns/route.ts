import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';

export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireAdmin(request);
    if (auth.errorResponse) return auth.errorResponse;

    const body = await request.json();
    const { type, name, value, ttl = 3600, priority } = body;

    if (!type || !name || !value) {
      return NextResponse.json({ error: 'Type, Name and Value are required' }, { status: 400 });
    }

    const updated = await db.addDnsRecord(params.id, {
      type,
      name,
      value,
      ttl: Number(ttl) || 3600,
      priority: priority ? Number(priority) : undefined,
    });

    if (!updated) {
      return NextResponse.json({ error: 'Domain not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, domain: updated });
  } catch {
    return NextResponse.json({ error: 'Failed to add DNS record' }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireAdmin(request);
    if (auth.errorResponse) return auth.errorResponse;

    const { searchParams } = new URL(request.url);
    const recordId = searchParams.get('recordId');

    if (!recordId) {
      return NextResponse.json({ error: 'recordId query param required' }, { status: 400 });
    }

    const updated = await db.deleteDnsRecord(params.id, recordId);
    if (!updated) {
      return NextResponse.json({ error: 'Domain not found or record missing' }, { status: 404 });
    }

    return NextResponse.json({ success: true, domain: updated });
  } catch {
    return NextResponse.json({ error: 'Failed to delete DNS record' }, { status: 500 });
  }
}

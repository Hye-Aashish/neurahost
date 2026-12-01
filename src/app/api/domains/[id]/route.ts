import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireAdmin(request);
    if (auth.errorResponse) return auth.errorResponse;

    const body = await request.json();
    const { id: _id, ...updates } = body;
    const updated = await db.updateDomain(params.id, updates);
    if (!updated) {
      return NextResponse.json({ error: 'Domain not found' }, { status: 404 });
    }
    return NextResponse.json({ success: true, domain: updated });
  } catch {
    return NextResponse.json({ error: 'Failed to update domain' }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireAdmin(request);
    if (auth.errorResponse) return auth.errorResponse;

    await db.deleteDomain(params.id);
    return NextResponse.json({ success: true, message: 'Domain deleted' });
  } catch {
    return NextResponse.json({ error: 'Failed to delete domain' }, { status: 500 });
  }
}

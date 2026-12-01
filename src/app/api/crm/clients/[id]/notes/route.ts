import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireAdmin, isPlainString } from '@/lib/auth';

export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireAdmin(request);
    if (auth.errorResponse) return auth.errorResponse;
    const { session } = auth;

    const body = await request.json();
    const { text, author } = body;

    if (!isPlainString(text, 2000) || !text.trim()) {
      return NextResponse.json({ error: 'Note text is required' }, { status: 400 });
    }

    const updated = await db.addCrmNote(
      params.id,
      text.trim(),
      isPlainString(author, 100) && author.trim() ? author.trim() : session.name
    );
    if (!updated) {
      return NextResponse.json({ error: 'Client not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, client: updated });
  } catch {
    return NextResponse.json({ error: 'Failed to add note' }, { status: 500 });
  }
}

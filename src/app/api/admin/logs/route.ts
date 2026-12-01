import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireAdmin, isPlainString } from '@/lib/auth';

export async function GET(request: Request) {
  try {
    const auth = await requireAdmin(request);
    if (auth.errorResponse) return auth.errorResponse;

    const logs = await db.getLogs();
    return NextResponse.json({ success: true, count: logs.length, logs });
  } catch {
    return NextResponse.json({ error: 'Failed to fetch audit logs' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireAdmin(request);
    if (auth.errorResponse) return auth.errorResponse;
    const { session } = auth;

    const body = await request.json();
    const { type = 'system', action, detail, actor } = body;

    if (!isPlainString(action, 150) || !action.trim() || !isPlainString(detail, 1000) || !detail.trim()) {
      return NextResponse.json({ error: 'Action and detail are required' }, { status: 400 });
    }

    await db.addLog({
      type,
      action: action.trim(),
      detail: detail.trim(),
      actor: isPlainString(actor, 100) && actor.trim() ? actor.trim() : session.name,
    });
    return NextResponse.json({ success: true, message: 'Log added' });
  } catch {
    return NextResponse.json({ error: 'Failed to add log' }, { status: 500 });
  }
}

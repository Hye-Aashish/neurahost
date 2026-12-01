import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';

export async function GET(request: Request) {
  try {
    const auth = await requireAdmin(request);
    if (auth.errorResponse) return auth.errorResponse;

    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId') || undefined;
    const backups = await db.getBackups(userId);
    return NextResponse.json({ success: true, count: backups.length, backups });
  } catch {
    return NextResponse.json({ error: 'Failed to fetch backups' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireAdmin(request);
    if (auth.errorResponse) return auth.errorResponse;
    const { session } = auth;

    const body = await request.json();
    const {
      userId,
      userName = 'Client',
      serviceId,
      serverName,
      domain,
      sizeMB = Math.floor(1200 + Math.random() * 800),
      type = 'manual_snapshot',
      datacenter = 'Mumbai BOM-1 Tier-4',
    } = body;

    if (!userId || !serverName || !domain) {
      return NextResponse.json(
        { error: 'userId, serverName, and domain are required' },
        { status: 400 }
      );
    }

    const newBackup = await db.createBackup({
      userId,
      userName,
      serviceId,
      serverName,
      domain,
      sizeMB: Number(sizeMB) || 1200,
      type,
      status: 'completed',
      datacenter,
    });

    await db.addLog({
      type: 'server',
      action: 'Backup Snapshot Created',
      detail: `Snapshot #${newBackup.id} for ${serverName} (${domain}) created by Admin.`,
      actor: session.name,
    });

    return NextResponse.json({ success: true, backup: newBackup });
  } catch {
    return NextResponse.json({ error: 'Failed to create backup snapshot' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const auth = await requireAdmin(request);
    if (auth.errorResponse) return auth.errorResponse;

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'id query param is required' }, { status: 400 });
    }

    await db.deleteBackup(id);
    return NextResponse.json({ success: true, message: 'Backup snapshot deleted' });
  } catch {
    return NextResponse.json({ error: 'Failed to delete backup' }, { status: 500 });
  }
}

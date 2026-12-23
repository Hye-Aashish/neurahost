import { NextResponse } from 'next/server';
import { gatewayMode } from '@/lib/payments';

export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json({ success: true, mode: gatewayMode() });
}
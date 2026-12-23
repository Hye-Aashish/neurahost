import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireSession, checkRateLimit, getClientIp } from '@/lib/auth';
import { customerPlanName } from '@/lib/service-view';

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireSession(request);
    if (auth.errorResponse) return auth.errorResponse;
    const { session } = auth;

    const ip = getClientIp(request);
    const rate = checkRateLimit(`creds_${session.id}_${ip}`, 30, 5 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many credential retrieval requests. Please wait a moment.' },
        { status: 429 }
      );
    }

    const service = await db.getServiceById(params.id);
    if (!service) {
      return NextResponse.json({ error: 'Service not found' }, { status: 404 });
    }

    // Strict ownership verification: ONLY the owning customer or an admin can retrieve credentials
    if (session.role !== 'admin' && service.userId !== session.id) {
      return NextResponse.json(
        { error: 'Forbidden: You are not authorized to view credentials for this service' },
        { status: 403 }
      );
    }

    if (session.role !== 'admin' && (service.status === 'suspended' || service.status === 'cancelled')) {
      return NextResponse.json(
        { error: `Service is currently ${service.status}. Server credentials are locked until reactivated.` },
        { status: 403 }
      );
    }

    const credentials = await db.getServiceCredentials(params.id);
    if (!credentials) {
      return NextResponse.json({ error: 'Credentials unavailable' }, { status: 404 });
    }

    return NextResponse.json(
      {
        success: true,
        credentials: session.role === 'admin' ? credentials : { ...credentials, planName: customerPlanName(service) },
      },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, private',
        },
      }
    );
  } catch {
    return NextResponse.json({ error: 'Failed to retrieve server credentials' }, { status: 500 });
  }
}


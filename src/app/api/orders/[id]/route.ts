import { NextResponse } from 'next/server';
import { db, Order } from '@/lib/db';
import { requireSession, requireAdmin } from '@/lib/auth';

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireSession(request);
    if (auth.errorResponse) return auth.errorResponse;
    const { session } = auth;

    const order = await db.getOrderById(params.id);
    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    if (session.role !== 'admin' && order.userId !== session.id) {
      return NextResponse.json(
        { error: 'Forbidden: You are not authorized to view this order' },
        { status: 403 }
      );
    }

    return NextResponse.json({ success: true, order });
  } catch {
    return NextResponse.json({ error: 'Failed to fetch order' }, { status: 500 });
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
    const { status } = body as { status: Order['orderStatus'] };

    if (!status || !['active', 'provisioning', 'suspended', 'cancelled'].includes(status)) {
      return NextResponse.json({ error: 'Valid order status is required' }, { status: 400 });
    }

    const updated = await db.updateOrderStatus(params.id, status);
    if (!updated) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, order: updated });
  } catch {
    return NextResponse.json({ error: 'Failed to update order status' }, { status: 500 });
  }
}

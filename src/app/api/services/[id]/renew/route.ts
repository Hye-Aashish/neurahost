import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireSession } from '@/lib/auth';

const ALLOWED_DURATIONS = [1, 3, 6, 12] as const;

function calculateRenewalSubtotal(monthlyCost: number, months: number): number {
  if (months === 1) return monthlyCost;
  if (months === 3) return Math.round(monthlyCost * 3 * 0.95);
  if (months === 6) return Math.round(monthlyCost * 6 * 0.9);
  if (months === 12) return Math.round(monthlyCost * 12 * 0.85);
  return monthlyCost * months;
}

export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireSession(request);
    if (auth.errorResponse) return auth.errorResponse;
    const { session } = auth;

    const service = await db.getServiceById(params.id);
    if (!service) {
      return NextResponse.json({ error: 'Service not found' }, { status: 404 });
    }

    if (session.role !== 'admin' && service.userId !== session.id) {
      return NextResponse.json(
        { error: 'Forbidden: You can only renew your own purchased services' },
        { status: 403 }
      );
    }

    if (service.status === 'cancelled') {
      return NextResponse.json(
        { error: 'This service has been cancelled and cannot be renewed. Please contact support or place a new order.' },
        { status: 400 }
      );
    }

    const body = await request.json();
    const months = Number(body.months);
    const paymentMethod = body.paymentMethod || 'wallet';
    const paymentStatus = body.paymentStatus || 'paid';
    const idempotencyKey = typeof body.idempotencyKey === 'string' ? body.idempotencyKey.trim() : undefined;

    if (!ALLOWED_DURATIONS.includes(months as any)) {
      return NextResponse.json(
        { error: 'Invalid renewal period. Allowed durations are 1, 3, 6, or 12 months.' },
        { status: 400 }
      );
    }

    if (!['wallet', 'upi', 'card', 'netbanking'].includes(paymentMethod)) {
      return NextResponse.json({ error: 'Invalid payment method' }, { status: 400 });
    }

    if (idempotencyKey) {
      const existingOrder = await db.getOrderByIdempotencyKey(service.userId, idempotencyKey);
      if (existingOrder) {
        const freshService = await db.getServiceById(service.id);
        return NextResponse.json({
          success: existingOrder.paymentStatus === 'paid',
          duplicate: true,
          order: existingOrder,
          service: freshService,
          renewalDate: freshService?.renewalDate,
        });
      }
    }

    // Server-side price calculation (never trusts client amounts)
    const monthlyRate = Math.max(1, Number(service.monthlyCost) || 399);
    const renewalSubtotal = calculateRenewalSubtotal(monthlyRate, months);
    const gst18 = Math.round(renewalSubtotal * 0.18);
    const grandTotal = renewalSubtotal + gst18;

    const owner = await db.getUserById(service.userId);
    if (!owner) {
      return NextResponse.json({ error: 'Service owner account not found' }, { status: 404 });
    }

    if (paymentStatus === 'failed') {
      const failedOrder = await db.createOrder({
        userId: owner.id,
        userName: owner.name,
        userEmail: owner.email,
        company: owner.company,
        gstin: owner.gstin,
        items: [
          {
            id: `item_ren_fail_${Date.now()}`,
            planId: `renew-${months}m`,
            planName: `${service.planName} (${months}M Renewal)`,
            billingCycle: months === 12 ? 'annual' : 'monthly',
            unitPrice: renewalSubtotal,
            domain: service.domain,
          },
        ],
        paymentMethod,
        paymentStatus: 'failed',
        idempotencyKey,
        renewalServiceId: service.id,
        durationMonths: months,
        skipProvision: true,
      });

      return NextResponse.json(
        {
          success: false,
          error: 'Renewal payment failed. Service expiry date was not modified.',
          order: failedOrder,
        },
        { status: 402 }
      );
    }

    let updatedWalletBalance = owner.walletBalance ?? 0;

    if (paymentMethod === 'wallet') {
      if (updatedWalletBalance < grandTotal) {
        return NextResponse.json(
          {
            error: `Insufficient wallet balance (₹${updatedWalletBalance.toLocaleString('en-IN')}). Renewal total including 18% GST is ₹${grandTotal.toLocaleString('en-IN')}.`,
          },
          { status: 400 }
        );
      }

      updatedWalletBalance -= grandTotal;
      await db.updateUser(owner.id, { walletBalance: updatedWalletBalance });
      await db.addWalletTransaction({
        userId: owner.id,
        type: 'debit',
        amountINR: grandTotal,
        description: `Service Renewal (${months}M): ${service.domain} (${service.planName})`,
        paymentMethod: 'wallet',
        status: 'completed',
        referenceId: service.id,
        idempotencyKey,
      });
    } else {
      await db.addWalletTransaction({
        userId: owner.id,
        type: 'debit',
        amountINR: grandTotal,
        description: `Direct Gateway Renewal (${months}M via ${paymentMethod.toUpperCase()}): ${service.domain}`,
        paymentMethod,
        status: 'completed',
        referenceId: service.id,
        idempotencyKey,
      });
    }

    // Calculate new renewal date cleanly from max(today, existing renewalDate)
    const parsedExisting = service.renewalDate ? new Date(service.renewalDate).getTime() : 0;
    const baseTime = !isNaN(parsedExisting) && parsedExisting > Date.now() ? parsedExisting : Date.now();
    const nextDate = new Date(baseTime);
    nextDate.setMonth(nextDate.getMonth() + months);
    const newRenewalDate = nextDate.toISOString().split('T')[0];

    const updatedService = await db.updateService(service.id, {
      renewalDate: newRenewalDate,
      status: 'running',
      suspensionReason: '',
      suspendedAt: '',
    });

    const renewalOrder = await db.createOrder({
      userId: owner.id,
      userName: owner.name,
      userEmail: owner.email,
      company: owner.company,
      gstin: owner.gstin,
      items: [
        {
          id: `item_ren_${Date.now()}`,
          planId: `renew-${months}m`,
          planName: `${service.planName} (${months} Month Renewal)`,
          billingCycle: 'monthly',
          unitPrice: renewalSubtotal,
          domain: service.domain,
        },
      ],
      paymentMethod,
      paymentStatus: 'paid',
      idempotencyKey,
      renewalServiceId: service.id,
      durationMonths: months,
      skipProvision: true,
    });

    await db.addLog({
      type: 'order',
      action: 'Service Renewed',
      detail: `Renewed ${service.domain} for ${months} month(s) until ${newRenewalDate} (₹${grandTotal.toLocaleString('en-IN')} incl. GST).`,
      actor: session.name,
    });

    return NextResponse.json({
      success: true,
      message: `Service renewed until ${newRenewalDate}`,
      renewalDate: newRenewalDate,
      subtotal: renewalSubtotal,
      gst18,
      grandTotal,
      newWalletBalance: updatedWalletBalance,
      order: renewalOrder,
      service: updatedService
        ? {
            id: updatedService.id,
            domain: updatedService.domain,
            planName: updatedService.planName,
            status: updatedService.status,
            renewalDate: updatedService.renewalDate,
            monthlyCost: updatedService.monthlyCost,
          }
        : null,
    });
  } catch {
    return NextResponse.json({ error: 'Failed to process service renewal' }, { status: 500 });
  }
}


import { NextResponse } from 'next/server';
import { db, OrderItem, ServiceNode, cycleMonths } from '@/lib/db';
import { requireSession, isPlainString } from '@/lib/auth';
import { evaluateCoupon } from '@/lib/coupons';
import { PAYMENT_METHODS, PaymentError, startPayment } from '@/lib/payments';

const NODES: ServiceNode['node'][] = ['Mumbai BOM-1', 'Bengaluru BLR-1', 'Delhi DEL-1', 'Hyderabad HYD-1'];

const STATIC_PLAN_PRICES: Record<string, { name: string; monthly: number; annual: number }> = {
  karmachari: { name: 'Karmachari (WP Business)', monthly: 499, annual: 399 },
  starter: { name: 'Starter Cloud', monthly: 189, annual: 149 },
  business: { name: 'Business Plus', monthly: 499, annual: 399 },
  pro: { name: 'VPS Pro', monthly: 1899, annual: 1499 },
  enterprise: { name: 'Citadel EPYC-16', monthly: 10999, annual: 8999 },
  'shared-starter': { name: 'Starter Cloud', monthly: 189, annual: 149 },
  'shared-business': { name: 'Business Plus', monthly: 349, annual: 279 },
  'shared-enterprise': { name: 'Enterprise Shared', monthly: 599, annual: 479 },
  'wp-starter': { name: 'WordPress Starter', monthly: 249, annual: 199 },
  'wp-pro': { name: 'WordPress Pro', monthly: 499, annual: 399 },
  'wp-scale': { name: 'WordPress Scale', monthly: 999, annual: 799 },
  'vps-1': { name: 'Cloud VPS 1', monthly: 899, annual: 699 },
  'vps-2': { name: 'Cloud VPS 2', monthly: 1499, annual: 1199 },
  'vps-3': { name: 'Cloud VPS 3', monthly: 2899, annual: 2299 },
  'vps-4': { name: 'Cloud VPS 4', monthly: 5499, annual: 4399 },
  'vps-standard': { name: 'VPS Standard (2 vCPU)', monthly: 899, annual: 699 },
  'vps-performance': { name: 'VPS Performance (4 vCPU)', monthly: 1499, annual: 1199 },
  'metal-epyc-16': { name: 'Citadel EPYC-16', monthly: 10999, annual: 8999 },
  'metal-dual-epyc-64': { name: 'Citadel Dual EPYC-64', monthly: 19999, annual: 16999 },
  'metal-storage-vault': { name: 'Storage Vault EPYC', monthly: 28999, annual: 24999 },
  'managed-single': { name: 'Managed Cloud Node', monthly: 2999, annual: 2499 },
  'managed-cluster': { name: 'Managed HA Cluster', monthly: 6999, annual: 5999 },
};

export async function GET(request: Request) {
  try {
    const auth = await requireSession(request);
    if (auth.errorResponse) return auth.errorResponse;
    const { session } = auth;

    let orders = await db.getOrders();

    if (session.role === 'admin') {
      const { searchParams } = new URL(request.url);
      const userId = searchParams.get('userId');
      if (userId) {
        orders = orders.filter((o) => o.userId === userId);
      }
      return NextResponse.json({ success: true, count: orders.length, orders });
    }

    // Strict IDOR protection: customers ONLY see their own orders
    const userOrders = orders.filter((o) => o.userId === session.id);
    return NextResponse.json({ success: true, count: userOrders.length, orders: userOrders });
  } catch {
    return NextResponse.json({ error: 'Failed to fetch orders' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireSession(request);
    if (auth.errorResponse) return auth.errorResponse;
    const { session } = auth;

    const body = await request.json();
    const {
      items,
      paymentMethod = 'upi',
      couponCode,
      company,
      gstin,
      billingAddress,
      idempotencyKey,
      node,
      billingState,
      expectedTotal,
    } = body;

    if (!Array.isArray(items) || items.length === 0 || items.length > 20) {
      return NextResponse.json(
        { error: 'Order must contain between 1 and 20 valid items' },
        { status: 400 }
      );
    }

    if (!PAYMENT_METHODS.includes(paymentMethod)) {
      return NextResponse.json({ error: 'Invalid payment method' }, { status: 400 });
    }

    const dbPlans = await db.getPlans();
    const validatedItems: OrderItem[] = [];

    for (const rawItem of items) {
      if (!rawItem || !isPlainString(rawItem.planId, 100)) {
        return NextResponse.json({ error: 'Invalid item planId' }, { status: 400 });
      }
      const billingCycle: OrderItem['billingCycle'] =
        rawItem.billingCycle === 'monthly' || rawItem.billingCycle === 'annual' || rawItem.billingCycle === 'triennial'
          ? rawItem.billingCycle
          : 'annual';

      const existingDbPlan = dbPlans.find((p) => p.id === rawItem.planId);
      if (existingDbPlan && !existingDbPlan.isActive) {
        return NextResponse.json(
          { error: `Plan "${existingDbPlan.name}" is currently inactive or discontinued.` },
          { status: 400 }
        );
      }

      const dbPlan = existingDbPlan && existingDbPlan.isActive ? existingDbPlan : undefined;
      const staticPlan = STATIC_PLAN_PRICES[rawItem.planId];

      let authoritativeUnitPrice: number | null = null;
      let resolvedName = isPlainString(rawItem.planName, 140) ? rawItem.planName.trim() : rawItem.planId;
      const planBillingInterval = dbPlan?.billingInterval || 'monthly';

      if (dbPlan) {
        authoritativeUnitPrice =
          billingCycle === 'monthly' || planBillingInterval === 'one-time'
            ? Number(dbPlan.priceMonthly)
            : Number(dbPlan.priceAnnualMonthly || Math.round(dbPlan.priceMonthly * 0.8));
        resolvedName = dbPlan.name;
      } else if (staticPlan) {
        authoritativeUnitPrice = billingCycle === 'monthly' ? staticPlan.monthly : staticPlan.annual;
        resolvedName = staticPlan.name;
      }

      if (authoritativeUnitPrice === null || !Number.isFinite(authoritativeUnitPrice) || authoritativeUnitPrice <= 0) {
        return NextResponse.json(
          { error: `Unrecognized or inactive plan "${rawItem.planId}".` },
          { status: 400 }
        );
      }

      validatedItems.push({
        id: isPlainString(rawItem.id, 80) ? rawItem.id : `item_${Date.now()}_${validatedItems.length}`,
        planId: rawItem.planId,
        planName: resolvedName,
        billingCycle: planBillingInterval === 'one-time' ? 'monthly' : billingCycle,
        unitPrice: authoritativeUnitPrice,
        domain: isPlainString(rawItem.domain, 253) ? rawItem.domain.trim().toLowerCase() : undefined,
      });
    }

    const rawSubtotal = validatedItems.reduce((acc, item) => acc + item.unitPrice * cycleMonths(item.billingCycle), 0);

    // Server-side coupon validation (never trust client discountAmount)
    let authoritativeDiscount = 0;
    let verifiedCouponCode: string | undefined;

    if (isPlainString(couponCode, 40) && couponCode.trim()) {
      const coupon = await db.getCouponByCode(couponCode.trim());
      const result = evaluateCoupon(coupon, rawSubtotal);
      if (result.error !== undefined) return NextResponse.json({ error: result.error }, { status: 400 });
      verifiedCouponCode = coupon?.code;
      authoritativeDiscount = result.discount;
    }

    const finalSubtotal = Math.max(0, rawSubtotal - authoritativeDiscount);
    const gst18 = Math.round(finalSubtotal * 0.18);
    const grandTotal = finalSubtotal + gst18;

    if (typeof expectedTotal === 'number' && expectedTotal !== grandTotal) {
      return NextResponse.json(
        {
          error: `Prices changed since you added these items. The total is now ₹${grandTotal.toLocaleString('en-IN')} including GST. Press pay again to accept it.`,
          currentTotal: grandTotal,
        },
        { status: 409 }
      );
    }

    const owner = await db.getUserById(session.id);
    if (!owner) return NextResponse.json({ error: 'Account not found' }, { status: 404 });
    const text = (value: unknown, max: number) => (isPlainString(value, max) && value.trim() ? value.trim() : undefined);

    const result = await startPayment({
      userId: owner.id,
      purpose: 'order',
      method: paymentMethod,
      amountINR: grandTotal,
      idempotencyKey: text(idempotencyKey, 120),
      payload: {
        items: validatedItems,
        userName: owner.name,
        userEmail: owner.email,
        company: text(company, 200) || owner.company || '',
        gstin: (text(gstin, 32) || owner.gstin || '').toUpperCase(),
        billingAddress: text(billingAddress, 300),
        billingState: text(billingState, 60) || owner.state,
        couponCode: verifiedCouponCode,
        discountAmount: authoritativeDiscount,
        node: NODES.includes(node) ? node : undefined,
      },
    });
    if ('checkout' in result) {
      return NextResponse.json({ success: true, requiresPayment: true, checkout: result.checkout });
    }
    return NextResponse.json({
      success: true,
      message: 'Payment received. Your service is being set up.',
      ...result.settled,
    });
  } catch (error) {
    if (error instanceof PaymentError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error('Order creation error:', error);
    return NextResponse.json({ error: 'Failed to process order' }, { status: 500 });
  }
}
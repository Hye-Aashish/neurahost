import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';

export async function GET() {
  try {
    const plans = await db.getPlans();
    return NextResponse.json({ success: true, count: plans.length, plans });
  } catch {
    return NextResponse.json({ error: 'Failed to fetch plans' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireAdmin(request);
    if (auth.errorResponse) return auth.errorResponse;

    const body = await request.json();
    const {
      name,
      category = 'shared',
      priceMonthly,
      priceAnnualMonthly,
      serviceType = 'hosting',
      billingInterval = 'monthly',
      cores = '1 vCPU',
      ram = '4 GB DDR5',
      storage = '50 GB NVMe',
      bandwidth = '1 Gbps Dedicated',
      features = [],
      suitableFor = 'Production businesses & developers',
      badge = 'New Service',
      isActive = true,
    } = body;

    if (!name || priceMonthly === undefined || priceAnnualMonthly === undefined) {
      return NextResponse.json(
        { error: 'Name, monthly price, and annual rate are required' },
        { status: 400 }
      );
    }

    const id = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');

    const newPlan = await db.createPlan({
      id: `${id}-${Date.now().toString().slice(-4)}`,
      name,
      category,
      serviceType,
      billingInterval,
      priceMonthly: Number(priceMonthly),
      priceAnnualMonthly: Number(priceAnnualMonthly),
      cores,
      ram,
      storage,
      bandwidth,
      features: Array.isArray(features) ? features : [features],
      suitableFor,
      badge,
      isActive: Boolean(isActive),
    });

    return NextResponse.json({
      success: true,
      message: 'New service created and published to catalog',
      plan: newPlan,
    });
  } catch {
    return NextResponse.json({ error: 'Failed to create plan' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = await requireAdmin(request);
    if (auth.errorResponse) return auth.errorResponse;

    const body = await request.json();
    const { id, ...updates } = body;

    if (!id) {
      return NextResponse.json({ error: 'Plan id is required' }, { status: 400 });
    }

    const safeUpdates: Record<string, unknown> = {};
    if (typeof updates.name === 'string' && updates.name.trim()) safeUpdates.name = updates.name.trim();
    if (typeof updates.category === 'string' && updates.category.trim()) safeUpdates.category = updates.category.trim();
    if (['hosting', 'other_service', 'addon', 'license', 'domain', 'security'].includes(updates.serviceType)) {
      safeUpdates.serviceType = updates.serviceType;
    }
    if (['monthly', 'annual', 'one-time'].includes(updates.billingInterval)) {
      safeUpdates.billingInterval = updates.billingInterval;
    }
    if (updates.priceMonthly !== undefined) safeUpdates.priceMonthly = Math.max(0, Number(updates.priceMonthly) || 0);
    if (updates.priceAnnualMonthly !== undefined) safeUpdates.priceAnnualMonthly = Math.max(0, Number(updates.priceAnnualMonthly) || 0);
    if (typeof updates.cores === 'string') safeUpdates.cores = updates.cores.trim();
    if (typeof updates.ram === 'string') safeUpdates.ram = updates.ram.trim();
    if (typeof updates.storage === 'string') safeUpdates.storage = updates.storage.trim();
    if (typeof updates.bandwidth === 'string') safeUpdates.bandwidth = updates.bandwidth.trim();
    if (typeof updates.suitableFor === 'string') safeUpdates.suitableFor = updates.suitableFor.trim();
    if (typeof updates.badge === 'string') safeUpdates.badge = updates.badge.trim();
    if (typeof updates.isActive === 'boolean') safeUpdates.isActive = updates.isActive;
    if (updates.order !== undefined) safeUpdates.order = Number(updates.order) || 0;
    if (Array.isArray(updates.features)) {
      safeUpdates.features = updates.features
        .map((f: unknown) => (typeof f === 'string' ? f.trim() : ''))
        .filter((f: string) => f.length > 0);
    }

    const updated = await db.updatePlan(id, safeUpdates);
    if (!updated) {
      return NextResponse.json({ error: 'Plan not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, plan: updated });
  } catch {
    return NextResponse.json({ error: 'Failed to update plan' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const auth = await requireAdmin(request);
    if (auth.errorResponse) return auth.errorResponse;

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Plan id is required' }, { status: 400 });
    }

    const success = await db.deletePlan(id);
    if (!success) {
      return NextResponse.json({ error: 'Plan not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: 'Plan removed from catalog' });
  } catch {
    return NextResponse.json({ error: 'Failed to delete plan' }, { status: 500 });
  }
}

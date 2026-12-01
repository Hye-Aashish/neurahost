import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';

export async function GET() {
  try {
    const categories = await db.getCategories();
    return NextResponse.json({ success: true, count: categories.length, categories });
  } catch {
    return NextResponse.json({ success: false, error: 'Failed to fetch categories' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdmin(req);
    if (auth.errorResponse) return auth.errorResponse;

    const body = await req.json();

    if (!body.name || typeof body.name !== 'string' || !body.name.trim()) {
      return NextResponse.json({ success: false, error: 'Category name is required' }, { status: 400 });
    }

    const newCategory = await db.createCategory({
      name: body.name.trim(),
      slug: (body.slug || body.name)
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, ''),
      description: body.description?.trim() || '',
      icon: body.icon || 'Tag',
      badge: body.badge?.trim() || '',
      isSystem: Boolean(body.isSystem),
      order: Number(body.order) || 50,
    });

    return NextResponse.json({ success: true, category: newCategory });
  } catch {
    return NextResponse.json({ success: false, error: 'Failed to create category' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await requireAdmin(req);
    if (auth.errorResponse) return auth.errorResponse;

    const body = await req.json();
    const { id, ...updates } = body;

    if (!id || typeof id !== 'string') {
      return NextResponse.json({ success: false, error: 'Category id is required' }, { status: 400 });
    }

    const safeUpdates: Record<string, unknown> = {};
    if (typeof updates.name === 'string' && updates.name.trim()) safeUpdates.name = updates.name.trim();
    if (typeof updates.slug === 'string' && updates.slug.trim()) {
      safeUpdates.slug = updates.slug
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
    }
    if (typeof updates.description === 'string') safeUpdates.description = updates.description.trim();
    if (typeof updates.icon === 'string' && updates.icon.trim()) safeUpdates.icon = updates.icon.trim();
    if (typeof updates.badge === 'string') safeUpdates.badge = updates.badge.trim();
    if (updates.order !== undefined) safeUpdates.order = Math.max(0, Number(updates.order) || 0);

    const updated = await db.updateCategory(id, safeUpdates);
    if (!updated) {
      return NextResponse.json({ success: false, error: 'Category not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, category: updated });
  } catch {
    return NextResponse.json({ success: false, error: 'Failed to update category' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const auth = await requireAdmin(req);
    if (auth.errorResponse) return auth.errorResponse;

    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ success: false, error: 'Category id is required' }, { status: 400 });
    }

    const success = await db.deleteCategory(id);
    return NextResponse.json({ success });
  } catch {
    return NextResponse.json({ success: false, error: 'Failed to delete category' }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { slugify } from '@/lib/api-schemas';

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

    const slug = slugify(typeof body.slug === 'string' && body.slug.trim() ? body.slug : body.name);
    if (!slug) return NextResponse.json({ success: false, error: 'The name needs at least one Latin letter or digit' }, { status: 400 });
    if ((await db.getCategories()).some((c) => c.slug === slug)) {
      return NextResponse.json({ success: false, error: `A category with the slug "${slug}" already exists` }, { status: 409 });
    }

    const newCategory = await db.createCategory({
      name: body.name.trim(),
      slug,
      description: typeof body.description === 'string' ? body.description.trim() : '',
      icon: typeof body.icon === 'string' && body.icon ? body.icon : 'Tag',
      badge: typeof body.badge === 'string' ? body.badge.trim() : '',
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

    const category = await db.getCategoryById(id);
    if (!category) return NextResponse.json({ success: false, error: 'Category not found' }, { status: 404 });

    const safeUpdates: Record<string, unknown> = {};
    if (typeof updates.name === 'string' && updates.name.trim()) safeUpdates.name = updates.name.trim();
    if (typeof updates.slug === 'string' && updates.slug.trim()) {
      const slug = slugify(updates.slug);
      if (slug !== category.slug) {
        if (category.isSystem) {
          return NextResponse.json({ success: false, error: 'Website pages use the slug of this built-in category, so it cannot change' }, { status: 409 });
        }
        if (!slug || (await db.getCategoryById(slug))) {
          return NextResponse.json({ success: false, error: 'This slug is empty or already in use' }, { status: 409 });
        }
        safeUpdates.slug = slug;
      }
    }
    if (typeof updates.description === 'string') safeUpdates.description = updates.description.trim();
    if (typeof updates.icon === 'string' && updates.icon.trim()) safeUpdates.icon = updates.icon.trim();
    if (typeof updates.badge === 'string') safeUpdates.badge = updates.badge.trim();
    if (updates.order !== undefined) safeUpdates.order = Math.max(0, Number(updates.order) || 0);

    const updated = await db.updateCategory(category.id, safeUpdates);
    if (updated && updated.slug !== category.slug) {
      for (const plan of await db.getPlans()) {
        if (plan.category === category.slug) await db.updatePlan(plan.id, { category: updated.slug });
      }
    }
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

    const category = await db.getCategoryById(id);
    if (category?.isSystem) {
      return NextResponse.json({ success: false, error: 'Built-in categories cannot be deleted' }, { status: 409 });
    }
    const used = category ? (await db.getPlans()).filter((p) => p.category === category.slug).length : 0;
    if (used > 0) {
      return NextResponse.json({ success: false, error: `Move or delete the ${used} service(s) in this category first` }, { status: 409 });
    }

    const success = await db.deleteCategory(id);
    if (!success) return NextResponse.json({ success: false, error: 'Category not found' }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ success: false, error: 'Failed to delete category' }, { status: 500 });
  }
}

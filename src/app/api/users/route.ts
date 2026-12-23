import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireAdmin, hashPassword, isPlainString, isValidEmail, revokeUserSessions } from '@/lib/auth';
import { repos, DEFAULT_ORG_ID, recordAudit } from '@/lib/mongo/repositories';
import { BUILTIN_ROLES } from '@/lib/rbac';

const isFullAdmin = (roleSlug?: string) => !roleSlug || roleSlug === 'super_admin';

async function isKnownStaffRole(slug: unknown): Promise<boolean> {
  if (typeof slug !== 'string' || !slug || slug === 'client') return false;
  if (BUILTIN_ROLES.some((r) => r.slug === slug)) return true;
  return Boolean(await repos.roles.findOne({ orgId: DEFAULT_ORG_ID, slug }));
}

export async function GET(request: Request) {
  try {
    const auth = await requireAdmin(request);
    if (auth.errorResponse) return auth.errorResponse;

    const rawUsers = await db.getUsers();
    const users = rawUsers.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      roleSlug: u.roleSlug,
      twoFactorEnabled: Boolean(u.twoFactorEnabled && u.totpSecretEnc),
      company: u.company,
      gstin: u.gstin,
      phone: u.phone,
      walletBalance: u.walletBalance ?? 0,
      createdAt: u.createdAt,
    }));
    return NextResponse.json({ success: true, count: users.length, users });
  } catch {
    return NextResponse.json({ error: 'Failed to fetch users' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireAdmin(request);
    if (auth.errorResponse) return auth.errorResponse;

    const body = await request.json();
    const { name, email, role = 'client', roleSlug, company, gstin, phone, password } = body;

    if (!isPlainString(name, 120) || !name.trim() || !isValidEmail(email)) {
      return NextResponse.json({ error: 'Valid name and email are required' }, { status: 400 });
    }

    const existing = await db.getUserByEmail(email.trim().toLowerCase());
    if (existing) {
      return NextResponse.json({ error: 'Account with this email already exists' }, { status: 409 });
    }

    const assignedRole: 'admin' | 'client' = role === 'admin' ? 'admin' : 'client';
    // Creating staff would let a limited role grant itself more access.
    if (assignedRole === 'admin' && !isFullAdmin(auth.session.roleSlug)) {
      return NextResponse.json({ error: 'Only a full administrator can create staff accounts' }, { status: 403 });
    }
    if (roleSlug && !(await isKnownStaffRole(roleSlug))) {
      return NextResponse.json({ error: 'Unknown staff role' }, { status: 400 });
    }
    if (!isPlainString(password, 200) || password.length < 8) {
      return NextResponse.json({ error: 'Set an initial password of at least 8 characters' }, { status: 400 });
    }
    const hashedPassword = hashPassword(password);

    const newUser = await db.createUser({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      role: assignedRole,
      roleSlug: assignedRole === 'admin' ? roleSlug || undefined : undefined,
      company: isPlainString(company, 200) ? company.trim() : '',
      gstin: isPlainString(gstin, 32) ? gstin.trim().toUpperCase() : '',
      phone: isPlainString(phone, 32) ? phone.trim() : '',
      walletBalance: 0,
      password: hashedPassword,
    });

    return NextResponse.json({
      success: true,
      user: {
        id: newUser.id,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
        company: newUser.company,
        gstin: newUser.gstin,
        phone: newUser.phone,
        createdAt: newUser.createdAt,
      },
    });
  } catch {
    return NextResponse.json({ error: 'Failed to create user' }, { status: 500 });
  }
}

/** Changes a staff role or sets a new password. Both end the account's open sessions. */
export async function PATCH(request: Request) {
  try {
    const auth = await requireAdmin(request);
    if (auth.errorResponse) return auth.errorResponse;
    const { session } = auth;
    if (!isFullAdmin(session.roleSlug)) {
      return NextResponse.json({ error: 'Only a full administrator can change accounts' }, { status: 403 });
    }

    const body = await request.json();
    const user = isPlainString(body.id, 80) ? await db.getUserById(body.id) : undefined;
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const changes: string[] = [];
    const updates: Record<string, any> = {};
    if (body.roleSlug !== undefined) {
      if (user.role !== 'admin') return NextResponse.json({ error: 'Staff roles apply to admin accounts only' }, { status: 400 });
      if (user.id === session.id) return NextResponse.json({ error: 'You cannot change your own role' }, { status: 400 });
      if (body.roleSlug && !(await isKnownStaffRole(body.roleSlug))) {
        return NextResponse.json({ error: 'Unknown staff role' }, { status: 400 });
      }
      updates.roleSlug = body.roleSlug || undefined;
      changes.push(`role=${body.roleSlug || 'full access'}`);
    }
    if (body.newPassword !== undefined) {
      if (!isPlainString(body.newPassword, 200) || body.newPassword.length < 8) {
        return NextResponse.json({ error: 'Password must be at least 8 characters' }, { status: 400 });
      }
      updates.password = hashPassword(body.newPassword);
      changes.push('password');
    }
    if (body.resetTwoFactor === true) {
      updates.twoFactorEnabled = false;
      updates.totpSecretEnc = undefined;
      changes.push('two-factor reset');
    }
    if (changes.length === 0) return NextResponse.json({ error: 'Nothing to change' }, { status: 400 });

    await db.updateUser(user.id, updates);
    await revokeUserSessions(user.id, session.jti);
    await recordAudit({
      actorId: session.id,
      actorName: session.name,
      actorRole: session.role,
      action: 'rbac.user_updated',
      category: 'rbac',
      targetType: 'user',
      targetId: user.id,
      detail: `Changed ${changes.join(', ')} for ${user.email}`,
    });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Failed to update user' }, { status: 500 });
  }
}
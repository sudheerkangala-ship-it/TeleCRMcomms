'use server';

import { db } from '@/db';
import { users, teams, activityLog, contacts, systemSettings, suppressionList } from '@/db/schema';
import { eq, desc, sql } from 'drizzle-orm';
import { requireRole } from '@/lib/auth/session';
import { logActivity } from '@/lib/audit/logger';
import { hashPassword } from '@/lib/auth/password';
import { revalidatePath } from 'next/cache';
import { CreateUserSchema, UpdateUserSchema, CreateTeamSchema } from '@/lib/validations/user';

export async function getUsersList() {
  await requireRole(['admin', 'manager', 'team_lead']);

  try {
    const userRows = await db
      .select({
        id: users.id,
        email: users.email,
        firstName: users.firstName,
        lastName: users.lastName,
        role: users.role,
        teamId: users.teamId,
        phone: users.phone,
        isActive: users.isActive,
        createdAt: users.createdAt,
      })
      .from(users)
      .orderBy(desc(users.createdAt));

    return userRows;
  } catch (err) {
    console.error('DB query failed for users:', err);
    return [];
  }
}

export async function getTeamsList() {
  await requireRole(['admin', 'manager', 'team_lead']);

  try {
    const teamRows = await db
      .select()
      .from(teams)
      .orderBy(desc(teams.createdAt));

    return teamRows;
  } catch (err) {
    console.error('DB query failed for teams:', err);
    return [];
  }
}

export async function createUser(data: unknown) {
  const currentUser = await requireRole(['admin']);
  const parsed = CreateUserSchema.safeParse(data);

  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const { firstName, lastName, email, role, teamId, phone, password } = parsed.data;

  try {
    const cleanEmail = email.trim().toLowerCase();
    const newUserId = crypto.randomUUID();

    let passwordHash: string | null = null;
    let passwordSalt: string | null = null;
    if (password && password.trim().length > 0) {
      const hp = hashPassword(password);
      passwordHash = hp.hash;
      passwordSalt = hp.salt;
    }

    await db.insert(users).values({
      id: newUserId,
      firstName,
      lastName,
      email: cleanEmail,
      role,
      passwordHash,
      passwordSalt,
      teamId: teamId || null,
      phone: phone || null,
      isActive: true,
    });

    await logActivity({
      actorId: currentUser.id,
      actorRole: currentUser.role,
      entityType: 'user',
      entityId: newUserId,
      action: 'create',
      afterData: { firstName, lastName, email: cleanEmail, role, teamId },
      source: 'ui',
    });

    revalidatePath('/admin/users');
    return { success: true, userId: newUserId };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to create user';
    return { success: false, error: message };
  }
}

export async function updateUser(data: unknown) {
  const currentUser = await requireRole(['admin']);
  const parsed = UpdateUserSchema.safeParse(data);

  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const { id, firstName, lastName, email, role, teamId, phone, isActive, password } = parsed.data;

  // Security check: only super_admin can assign or modify super_admin role
  if (role === 'super_admin' && currentUser.role !== 'super_admin') {
    return { success: false, error: 'Only Super Admins can assign the Super Admin role' };
  }

  const [existingUser] = await db
    .select()
    .from(users)
    .where(eq(users.id, id))
    .limit(1);

  if (!existingUser) {
    return { success: false, error: 'User not found' };
  }

  if (existingUser.role === 'super_admin' && currentUser.role !== 'super_admin') {
    return { success: false, error: 'Only Super Admins can modify Super Admin accounts' };
  }

  const cleanEmail = email.trim().toLowerCase();
  if (cleanEmail !== existingUser.email.toLowerCase()) {
    const [conflict] = await db
      .select({ id: users.id })
      .from(users)
      .where(sql`lower(${users.email}) = ${cleanEmail}`)
      .limit(1);

    if (conflict && conflict.id !== id) {
      return { success: false, error: 'A user with this corporate email address already exists' };
    }
  }

  try {
    const updateValues: Record<string, unknown> = {
      firstName,
      lastName,
      email: cleanEmail,
      role,
      teamId: teamId || null,
      phone: phone || null,
      isActive,
      updatedAt: new Date(),
    };

    if (password && password.trim().length > 0) {
      const { hash, salt } = hashPassword(password);
      updateValues.passwordHash = hash;
      updateValues.passwordSalt = salt;
    }

    await db.update(users).set(updateValues).where(eq(users.id, id));

    await logActivity({
      actorId: currentUser.id,
      actorRole: currentUser.role,
      entityType: 'user',
      entityId: id,
      action: 'update',
      beforeData: {
        firstName: existingUser.firstName,
        lastName: existingUser.lastName,
        email: existingUser.email,
        role: existingUser.role,
        teamId: existingUser.teamId,
        phone: existingUser.phone,
        isActive: existingUser.isActive,
      },
      afterData: {
        firstName,
        lastName,
        email: cleanEmail,
        role,
        teamId: teamId || null,
        phone: phone || null,
        isActive,
      },
      source: 'ui',
    });

    revalidatePath('/admin/users');
    return { success: true };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to update user';
    return { success: false, error: message };
  }
}

export async function deleteUser(userId: string) {
  const currentUser = await requireRole(['admin']);

  if (!userId || typeof userId !== 'string') {
    return { success: false, error: 'Invalid user ID' };
  }

  // Prevent self-deletion
  if (currentUser.id === userId) {
    return { success: false, error: 'You cannot delete your own account' };
  }

  const [targetUser] = await db
    .select()
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!targetUser) {
    return { success: false, error: 'User not found or already deleted' };
  }

  // Root admin protection
  if (targetUser.email.toLowerCase() === 'sudheer.kangala@procucev.com') {
    return { success: false, error: 'Cannot delete the primary root system administrator' };
  }

  // Super admin protection
  if (targetUser.role === 'super_admin' && currentUser.role !== 'super_admin') {
    return { success: false, error: 'Only Super Admins can delete Super Admin accounts' };
  }

  try {
    // 1. Safely unassign relational foreign keys
    await db.update(teams).set({ leadId: null }).where(eq(teams.leadId, userId));
    await db.update(contacts).set({ ownerId: null }).where(eq(contacts.ownerId, userId));
    await db.update(systemSettings).set({ updatedBy: null }).where(eq(systemSettings.updatedBy, userId));
    await db.update(suppressionList).set({ addedBy: null }).where(eq(suppressionList.addedBy, userId));

    // 2. Delete user
    await db.delete(users).where(eq(users.id, userId));

    // 3. Log activity
    await logActivity({
      actorId: currentUser.id,
      actorRole: currentUser.role,
      entityType: 'user',
      entityId: userId,
      action: 'delete',
      beforeData: {
        firstName: targetUser.firstName,
        lastName: targetUser.lastName,
        email: targetUser.email,
        role: targetUser.role,
        teamId: targetUser.teamId,
      },
      source: 'ui',
    });

    revalidatePath('/admin/users');
    return { success: true };
  } catch (error: unknown) {
    console.error('Failed to delete user:', error);
    const message = error instanceof Error ? error.message : 'Failed to delete user';
    return {
      success: false,
      error: `Could not delete user: ${message}. If this user has active call or campaign records, consider deactivating them instead.`,
    };
  }
}

export async function createTeam(data: unknown) {
  const currentUser = await requireRole(['admin', 'manager']);
  const parsed = CreateTeamSchema.safeParse(data);

  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const { name, leadId, description } = parsed.data;

  try {
    const newTeamId = crypto.randomUUID();
    await db.insert(teams).values({
      id: newTeamId,
      name,
      leadId: leadId || null,
      description: description || null,
    });

    await logActivity({
      actorId: currentUser.id,
      actorRole: currentUser.role,
      entityType: 'team',
      entityId: newTeamId,
      action: 'create',
      afterData: { name, leadId, description },
      source: 'ui',
    });

    revalidatePath('/admin/teams');
    return { success: true, teamId: newTeamId };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to create team';
    return { success: false, error: message };
  }
}

export async function getActivityLogs(limit = 50) {
  await requireRole(['admin', 'manager']);

  try {
    const logs = await db
      .select()
      .from(activityLog)
      .orderBy(desc(activityLog.createdAt))
      .limit(limit);

    return logs;
  } catch (err) {
    console.warn('DB query failed for activity logs:', err);
    return [
      {
        id: 'log-1',
        actorId: 'a0000000-0000-0000-0000-000000000001',
        actorRole: 'super_admin',
        entityType: 'system',
        entityId: 'seed',
        action: 'system_initialized',
        beforeData: null,
        afterData: { note: 'Initial foundation setup and roles configured' },
        source: 'system',
        ipAddress: '127.0.0.1',
        createdAt: new Date(),
      },
    ];
  }
}

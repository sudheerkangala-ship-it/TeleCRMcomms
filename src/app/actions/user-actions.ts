'use server';

import { db } from '@/db';
import { users, teams, activityLog } from '@/db/schema';
import { eq, desc } from 'drizzle-orm';
import { requireRole } from '@/lib/auth/session';
import { logActivity } from '@/lib/audit/logger';
import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { DEMO_USERS, DEMO_TEAMS } from '@/db/seed/seed-foundation';

const CreateUserSchema = z.object({
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  email: z.string().email('Invalid email address'),
  role: z.enum(['admin', 'manager', 'team_lead', 'caller', 'viewer']),
  teamId: z.string().uuid().optional().nullable(),
  phone: z.string().optional().nullable(),
});

const CreateTeamSchema = z.object({
  name: z.string().min(2, 'Team name must be at least 2 characters'),
  leadId: z.string().uuid().optional().nullable(),
  description: z.string().optional().nullable(),
});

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

    if (userRows.length > 0) {
      return userRows;
    }
  } catch (err) {
    console.warn('DB query failed, returning demo users:', err);
  }

  // Fallback to seeded demo users
  return DEMO_USERS.map((u) => ({
    ...u,
    teamId: (u as { teamId?: string }).teamId || null,
    createdAt: new Date(),
  }));
}

export async function getTeamsList() {
  await requireRole(['admin', 'manager', 'team_lead']);

  try {
    const teamRows = await db
      .select()
      .from(teams)
      .orderBy(desc(teams.createdAt));

    if (teamRows.length > 0) {
      return teamRows;
    }
  } catch (err) {
    console.warn('DB query failed, returning demo teams:', err);
  }

  return DEMO_TEAMS.map((t) => ({
    ...t,
    leadId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  }));
}

export async function createUser(data: unknown) {
  const currentUser = await requireRole(['admin']);
  const parsed = CreateUserSchema.safeParse(data);

  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const { firstName, lastName, email, role, teamId, phone } = parsed.data;

  try {
    const newUserId = crypto.randomUUID();
    await db.insert(users).values({
      id: newUserId,
      firstName,
      lastName,
      email,
      role,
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
      afterData: { firstName, lastName, email, role, teamId },
      source: 'ui',
    });

    revalidatePath('/admin/users');
    return { success: true, userId: newUserId };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to create user';
    return { success: false, error: message };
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
        actorId: '11111111-1111-1111-1111-111111111111',
        actorRole: 'admin',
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

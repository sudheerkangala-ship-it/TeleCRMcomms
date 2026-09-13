'use server';

import { db } from '@/db';
import { users, teams, activityLog, contacts, systemSettings, suppressionList } from '@/db/schema';
import { eq, desc, sql, and, ne } from 'drizzle-orm';
import { requireRole } from '@/lib/auth/session';
import { logActivity } from '@/lib/audit/logger';
import { hashPassword } from '@/lib/auth/password';
import { revalidatePath } from 'next/cache';
import { CreateUserSchema, UpdateUserSchema, CreateTeamSchema, UpdateTeamSchema } from '@/lib/validations/user';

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
        roundRobinEnabled: users.roundRobinEnabled,
        subQueue: users.subQueue,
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

  const { firstName, lastName, email, role, teamId, phone, password, roundRobinEnabled, subQueue } = parsed.data;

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
      roundRobinEnabled: roundRobinEnabled ?? true,
      subQueue: subQueue || null,
    });

    await logActivity({
      actorId: currentUser.id,
      actorRole: currentUser.role,
      entityType: 'user',
      entityId: newUserId,
      action: 'create',
      afterData: { firstName, lastName, email: cleanEmail, role, teamId, roundRobinEnabled, subQueue },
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

  const { id, firstName, lastName, email, role, teamId, phone, isActive, password, roundRobinEnabled, subQueue } = parsed.data;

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
      roundRobinEnabled: roundRobinEnabled ?? existingUser.roundRobinEnabled ?? true,
      subQueue: subQueue !== undefined ? subQueue : existingUser.subQueue,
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
        roundRobinEnabled: existingUser.roundRobinEnabled,
        subQueue: existingUser.subQueue,
      },
      afterData: {
        firstName,
        lastName,
        email: cleanEmail,
        role,
        teamId: teamId || null,
        phone: phone || null,
        isActive,
        roundRobinEnabled: updateValues.roundRobinEnabled,
        subQueue: updateValues.subQueue,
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

export async function toggleUserRoundRobinAction(userId: string, enabled: boolean) {
  const currentUser = await requireRole(['admin', 'manager', 'team_lead']);

  try {
    await db
      .update(users)
      .set({
        roundRobinEnabled: enabled,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId));

    await logActivity({
      actorId: currentUser.id,
      actorRole: currentUser.role,
      entityType: 'user',
      entityId: userId,
      action: 'update',
      afterData: { roundRobinEnabled: enabled },
      source: 'ui',
    });

    revalidatePath('/admin/users');
    return { success: true, userId, enabled };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to toggle round robin';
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

  const { name, leadId, description, teamType = 'general' } = parsed.data;

  try {
    const newTeamId = crypto.randomUUID();
    await db.insert(teams).values({
      id: newTeamId,
      name,
      teamType,
      leadId: leadId || null,
      description: description || null,
    });

    await logActivity({
      actorId: currentUser.id,
      actorRole: currentUser.role,
      entityType: 'team',
      entityId: newTeamId,
      action: 'create',
      afterData: { name, leadId, description, teamType },
      source: 'ui',
    });

    revalidatePath('/admin/teams');
    return { success: true, teamId: newTeamId };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to create team';
    return { success: false, error: message };
  }
}

export async function updateTeam(data: unknown) {
  const currentUser = await requireRole(['admin', 'manager']);
  const parsed = UpdateTeamSchema.safeParse(data);

  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const { id, name, leadId, description, teamType = 'general' } = parsed.data;

  const [existingTeam] = await db
    .select()
    .from(teams)
    .where(eq(teams.id, id))
    .limit(1);

  if (!existingTeam) {
    return { success: false, error: 'Team not found' };
  }

  try {
    await db
      .update(teams)
      .set({
        name,
        teamType,
        leadId: leadId || null,
        description: description || null,
        updatedAt: new Date(),
      })
      .where(eq(teams.id, id));

    await logActivity({
      actorId: currentUser.id,
      actorRole: currentUser.role,
      entityType: 'team',
      entityId: id,
      action: 'update',
      beforeData: {
        name: existingTeam.name,
        teamType: existingTeam.teamType,
        leadId: existingTeam.leadId,
        description: existingTeam.description,
      },
      afterData: {
        name,
        teamType,
        leadId: leadId || null,
        description: description || null,
      },
      source: 'ui',
    });

    revalidatePath('/admin/teams');
    revalidatePath('/admin/users');
    return { success: true };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to update team';
    return { success: false, error: message };
  }
}

export async function deleteTeam(teamId: string) {
  const currentUser = await requireRole(['admin', 'manager']);

  if (!teamId || typeof teamId !== 'string') {
    return { success: false, error: 'Invalid team ID' };
  }

  const [existingTeam] = await db
    .select()
    .from(teams)
    .where(eq(teams.id, teamId))
    .limit(1);

  if (!existingTeam) {
    return { success: false, error: 'Team not found or already deleted' };
  }

  // Guard core routing categories: ensure lead routing is never broken
  if (existingTeam.teamType !== 'general') {
    const otherTeamsOfSameType = await db
      .select({ id: teams.id })
      .from(teams)
      .where(and(eq(teams.teamType, existingTeam.teamType), ne(teams.id, teamId)))
      .limit(1);

    if (otherTeamsOfSameType.length === 0) {
      return {
        success: false,
        error: `Cannot delete the only remaining squad configured for '${existingTeam.teamType}' lead routing. Please configure another '${existingTeam.teamType}' squad or change this squad's routing category first.`,
      };
    }
  }

  try {
    // 1. Safely unassign all members assigned to this team
    await db
      .update(users)
      .set({ teamId: null, updatedAt: new Date() })
      .where(eq(users.teamId, teamId));

    // 2. Delete team
    await db.delete(teams).where(eq(teams.id, teamId));

    // 3. Log activity
    await logActivity({
      actorId: currentUser.id,
      actorRole: currentUser.role,
      entityType: 'team',
      entityId: teamId,
      action: 'delete',
      beforeData: {
        name: existingTeam.name,
        teamType: existingTeam.teamType,
        leadId: existingTeam.leadId,
        description: existingTeam.description,
      },
      source: 'ui',
    });

    revalidatePath('/admin/teams');
    revalidatePath('/admin/users');
    return { success: true };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to delete team';
    return { success: false, error: message };
  }
}

export async function assignUserToTeam(teamId: string, userId: string) {
  const currentUser = await requireRole(['admin', 'manager']);

  if (!teamId || !userId) {
    return { success: false, error: 'Missing team or user ID' };
  }

  try {
    await db
      .update(users)
      .set({ teamId, updatedAt: new Date() })
      .where(eq(users.id, userId));

    await logActivity({
      actorId: currentUser.id,
      actorRole: currentUser.role,
      entityType: 'user',
      entityId: userId,
      action: 'update',
      afterData: { teamId },
      source: 'ui',
    });

    revalidatePath('/admin/teams');
    revalidatePath('/admin/users');
    return { success: true };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to assign user to team';
    return { success: false, error: message };
  }
}

export async function removeUserFromTeam(userId: string) {
  const currentUser = await requireRole(['admin', 'manager']);

  if (!userId) {
    return { success: false, error: 'Missing user ID' };
  }

  try {
    // Unassign if user is team lead of any team
    await db.update(teams).set({ leadId: null }).where(eq(teams.leadId, userId));

    await db
      .update(users)
      .set({ teamId: null, updatedAt: new Date() })
      .where(eq(users.id, userId));

    await logActivity({
      actorId: currentUser.id,
      actorRole: currentUser.role,
      entityType: 'user',
      entityId: userId,
      action: 'update',
      afterData: { teamId: null },
      source: 'ui',
    });

    revalidatePath('/admin/teams');
    revalidatePath('/admin/users');
    return { success: true };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to remove user from team';
    return { success: false, error: message };
  }
}

export async function updateUserTeamSettings(
  userId: string,
  settings: { roundRobinEnabled?: boolean; subQueue?: string | null }
) {
  const currentUser = await requireRole(['admin', 'manager', 'team_lead']);

  if (!userId) {
    return { success: false, error: 'Missing user ID' };
  }

  try {
    const updateData: Record<string, unknown> = {
      updatedAt: new Date(),
    };

    if (settings.roundRobinEnabled !== undefined) {
      updateData.roundRobinEnabled = settings.roundRobinEnabled;
    }
    if (settings.subQueue !== undefined) {
      updateData.subQueue = settings.subQueue || null;
    }

    await db.update(users).set(updateData).where(eq(users.id, userId));

    await logActivity({
      actorId: currentUser.id,
      actorRole: currentUser.role,
      entityType: 'user',
      entityId: userId,
      action: 'update',
      afterData: settings,
      source: 'ui',
    });

    revalidatePath('/admin/teams');
    revalidatePath('/admin/users');
    return { success: true };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to update user team settings';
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
    return [];
  }
}

export interface SystemSettingsConfig {
  overdueSlaHours: number;
  excessiveRescheduleCount: number;
  dailyDialsTarget: number;
  autoSaveIntervalSeconds: number;
  mandatoryDisposition: boolean;
  preDialDndSuppression: boolean;
  piiPhoneMasking: boolean;
}

export async function getSystemSettingsConfig(): Promise<SystemSettingsConfig> {
  await requireRole(['admin', 'manager', 'team_lead']);

  try {
    const rows = await db.select().from(systemSettings);
    const map = new Map(rows.map((r) => [r.key, r.value as Record<string, unknown>]));

    const escalation = (map.get('escalation_rules') || {}) as Record<string, unknown>;
    const operational = (map.get('operational_targets') || {}) as Record<string, unknown>;
    const compliance = (map.get('compliance_policies') || {}) as Record<string, unknown>;

    return {
      overdueSlaHours: Number(escalation.overdueFollowUpHours ?? 4),
      excessiveRescheduleCount: Number(escalation.flagRescheduledCount ?? 3),
      dailyDialsTarget: Number(operational.dailyDialsTarget ?? 80),
      autoSaveIntervalSeconds: Number(operational.autoSaveIntervalSeconds ?? 10),
      mandatoryDisposition: compliance.mandatoryDisposition !== false,
      preDialDndSuppression: compliance.preDialDndSuppression !== false,
      piiPhoneMasking: compliance.piiPhoneMasking !== false,
    };
  } catch (err) {
    console.error('Failed to get system settings:', err);
    return {
      overdueSlaHours: 4,
      excessiveRescheduleCount: 3,
      dailyDialsTarget: 80,
      autoSaveIntervalSeconds: 10,
      mandatoryDisposition: true,
      preDialDndSuppression: true,
      piiPhoneMasking: true,
    };
  }
}

export async function saveSystemSettingsConfig(config: SystemSettingsConfig) {
  const currentUser = await requireRole(['admin']);

  try {
    const now = new Date();

    // 1. escalation_rules
    await db
      .insert(systemSettings)
      .values({
        key: 'escalation_rules',
        value: {
          overdueFollowUpHours: config.overdueSlaHours,
          flagRescheduledCount: config.excessiveRescheduleCount,
        },
        description: 'Rules for notifying team leads of neglected follow-ups.',
        updatedBy: currentUser.id,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: systemSettings.key,
        set: {
          value: {
            overdueFollowUpHours: config.overdueSlaHours,
            flagRescheduledCount: config.excessiveRescheduleCount,
          },
          updatedBy: currentUser.id,
          updatedAt: now,
        },
      });

    // 2. operational_targets
    await db
      .insert(systemSettings)
      .values({
        key: 'operational_targets',
        value: {
          dailyDialsTarget: config.dailyDialsTarget,
          autoSaveIntervalSeconds: config.autoSaveIntervalSeconds,
        },
        description: 'Daily caller dials KPI and autosave configuration.',
        updatedBy: currentUser.id,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: systemSettings.key,
        set: {
          value: {
            dailyDialsTarget: config.dailyDialsTarget,
            autoSaveIntervalSeconds: config.autoSaveIntervalSeconds,
          },
          updatedBy: currentUser.id,
          updatedAt: now,
        },
      });

    // 3. compliance_policies
    await db
      .insert(systemSettings)
      .values({
        key: 'compliance_policies',
        value: {
          mandatoryDisposition: config.mandatoryDisposition,
          preDialDndSuppression: config.preDialDndSuppression,
          piiPhoneMasking: config.piiPhoneMasking,
        },
        description: 'TRAI / DLT regulatory compliance and phone masking policies.',
        updatedBy: currentUser.id,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: systemSettings.key,
        set: {
          value: {
            mandatoryDisposition: config.mandatoryDisposition,
            preDialDndSuppression: config.preDialDndSuppression,
            piiPhoneMasking: config.piiPhoneMasking,
          },
          updatedBy: currentUser.id,
          updatedAt: now,
        },
      });

    await logActivity({
      actorId: currentUser.id,
      actorRole: currentUser.role,
      entityType: 'setting',
      entityId: 'system_policies',
      action: 'update',
      afterData: { ...config } as Record<string, unknown>,
      source: 'ui',
    });

    revalidatePath('/admin/settings');
    return { success: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to save system settings';
    return { success: false, error: msg };
  }
}

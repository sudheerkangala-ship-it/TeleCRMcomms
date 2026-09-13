import { db } from '@/db';
import { users, teams, contacts, contactAssignments } from '@/db/schema';
import { eq, and, sql } from 'drizzle-orm';
import { logActivity } from '@/lib/audit/logger';

export type SubQueueType =
  | 'subteam_1_registered_sellers'
  | 'subteam_2_cold_db_sellers'
  | 'subteam_3_self_sourced_sellers';

export interface GetNextAssigneeOptions {
  teamId?: string;
  teamType?: 'buyers' | 'sellers' | 'interns' | 'general';
  subQueue?: SubQueueType | string | null;
}

/**
 * Finds the next eligible user in a team using fair Round-Robin distribution.
 * Factors in:
 *  1. User must be active (`is_active = true`)
 *  2. User must have Round-Robin enabled (`round_robin_enabled = true`)
 *  3. Interns match specific `sub_queue` if specified
 *  4. Priority given to whoever was assigned least recently (or has no assignments yet)
 */
export async function getNextAssignee(options: GetNextAssigneeOptions): Promise<string | null> {
  let targetTeamId = options.teamId;

  // If teamId not provided, resolve by teamType
  if (!targetTeamId && options.teamType) {
    const [team] = await db
      .select({ id: teams.id, leadId: teams.leadId })
      .from(teams)
      .where(eq(teams.teamType, options.teamType))
      .limit(1);

    if (team) {
      targetTeamId = team.id;
    }
  }

  if (!targetTeamId) {
    return null;
  }

  // Query eligible users with round-robin priority (least recently assigned first)
  const subQueueCondition = options.subQueue
    ? sql`AND u.sub_queue = ${options.subQueue}`
    : sql``;

  const result = await db.execute<{
    id: string;
    last_assigned_at: string | null;
    current_load: number;
  }>(sql`
    SELECT 
      u.id,
      MAX(ca.created_at) as last_assigned_at,
      COUNT(c.id)::int as current_load
    FROM users u
    LEFT JOIN contact_assignments ca ON ca.new_owner_id = u.id
    LEFT JOIN contacts c ON c.owner_id = u.id AND c.deleted_at IS NULL
    WHERE u.team_id = ${targetTeamId}
      AND u.is_active = true
      AND u.round_robin_enabled = true
      ${subQueueCondition}
    GROUP BY u.id
    ORDER BY last_assigned_at ASC NULLS FIRST, current_load ASC, u.id ASC
    LIMIT 1
  `);

  if (result.length > 0 && result[0].id) {
    return result[0].id;
  }

  // Fallback: If no team members have round_robin_enabled or are active, fallback to team lead
  const [teamWithLead] = await db
    .select({ leadId: teams.leadId })
    .from(teams)
    .where(eq(teams.id, targetTeamId))
    .limit(1);

  if (teamWithLead?.leadId) {
    const [leadUser] = await db
      .select({ id: users.id, isActive: users.isActive })
      .from(users)
      .where(and(eq(users.id, teamWithLead.leadId), eq(users.isActive, true)))
      .limit(1);

    if (leadUser) {
      return leadUser.id;
    }
  }

  return null;
}

/**
 * Assigns or reassigns a lead to an owner, records the audit trail in contact_assignments and activity_log.
 */
export async function assignLeadToUser(params: {
  contactId: string;
  newOwnerId: string;
  assignedBy: string;
  reason?: string;
  actorRole?: string;
}): Promise<{ success: boolean; contactId: string; newOwnerId: string }> {
  const { contactId, newOwnerId, assignedBy, reason, actorRole } = params;

  const [existingContact] = await db
    .select({ ownerId: contacts.ownerId })
    .from(contacts)
    .where(eq(contacts.id, contactId))
    .limit(1);

  const previousOwnerId = existingContact?.ownerId || null;

  // Update contact owner
  await db
    .update(contacts)
    .set({
      ownerId: newOwnerId,
      updatedAt: new Date(),
    })
    .where(eq(contacts.id, contactId));

  // Insert assignment log
  await db.insert(contactAssignments).values({
    id: crypto.randomUUID(),
    contactId,
    previousOwnerId,
    newOwnerId,
    assignedBy,
    reason: reason || 'Round-robin assignment',
  });

  // Log activity
  try {
    await logActivity({
      actorId: assignedBy,
      actorRole: actorRole || 'system',
      entityType: 'contact',
      entityId: contactId,
      action: 'assign',
      afterData: {
        contactId,
        previousOwnerId,
        newOwnerId,
        reason: reason || 'Round-robin assignment',
      },
      source: 'job',
    });
  } catch {
    // Non-blocking log failure
  }

  return { success: true, contactId, newOwnerId };
}

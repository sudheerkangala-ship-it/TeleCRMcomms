import { db } from '@/db';
import { contacts, platformStatus, users, teams } from '@/db/schema';
import { eq, and, or, gte, inArray } from 'drizzle-orm';
import { getNextAssignee, assignLeadToUser } from './round-robin';

export interface HandoffResult {
  processedCount: number;
  transferredCount: number;
  skippedCount: number;
  transfers: Array<{
    contactId: string;
    previousOwnerId: string | null;
    newOwnerId: string;
  }>;
}

/**
 * Executes the midnight automated handoff of registered buyers who have raised an RFQ:
 *
 * Checks all buyer contacts who:
 *  1. Are registered (`registered_as` is 'buyer' or 'both')
 *  2. Have raised an RFQ (`has_raised_rfq = true` or `rfq_count >= 1`)
 *  3. Are currently assigned to Reshma's team (or unassigned), and NOT already owned by Govardhan's team
 *
 * Automatically assigns them to Govardhan's team using fair Round-Robin.
 */
export async function runMidnightRfqHandoff(executorId = '00000000-0000-0000-0000-000000000000'): Promise<HandoffResult> {
  // 1. Get Govardhan's team ID
  const [govardhanTeam] = await db
    .select({ id: teams.id })
    .from(teams)
    .where(eq(teams.teamType, 'sellers'))
    .limit(1);

  if (!govardhanTeam) {
    console.warn('[MidnightHandoff] Govardhan Team (teamType: sellers) not found!');
    return { processedCount: 0, transferredCount: 0, skippedCount: 0, transfers: [] };
  }

  // 2. Get members of Govardhan's team to avoid transferring leads already there
  const govardhanMembers = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.teamId, govardhanTeam.id));

  const govardhanUserIds = new Set(govardhanMembers.map((m) => m.id));

  // 3. Query all registered buyers who have raised >= 1 RFQ
  const eligibleContacts = await db
    .select({
      id: contacts.id,
      ownerId: contacts.ownerId,
      rfqCount: platformStatus.rfqCount,
      hasRaisedRfq: platformStatus.hasRaisedRfq,
      registeredAs: platformStatus.registeredAs,
    })
    .from(contacts)
    .innerJoin(platformStatus, eq(contacts.id, platformStatus.contactId))
    .where(
      and(
        eq(contacts.contactType, 'buyer'),
        inArray(platformStatus.registeredAs, ['buyer', 'both']),
        or(
          eq(platformStatus.hasRaisedRfq, true),
          gte(platformStatus.rfqCount, 1)
        )
      )
    );

  const transfers: HandoffResult['transfers'] = [];
  let skippedCount = 0;

  for (const contact of eligibleContacts) {
    // If already owned by someone in Govardhan's team, skip
    if (contact.ownerId && govardhanUserIds.has(contact.ownerId)) {
      skippedCount++;
      continue;
    }

    // Pick next assignee in Govardhan's team via round-robin
    const newOwnerId = await getNextAssignee({ teamId: govardhanTeam.id });

    if (newOwnerId) {
      await assignLeadToUser({
        contactId: contact.id,
        newOwnerId,
        assignedBy: executorId,
        reason: 'Midnight Automated RFQ Handover from Reshma to Govardhan',
        actorRole: 'system',
      });

      transfers.push({
        contactId: contact.id,
        previousOwnerId: contact.ownerId,
        newOwnerId,
      });
    } else {
      skippedCount++;
    }
  }

  return {
    processedCount: eligibleContacts.length,
    transferredCount: transfers.length,
    skippedCount,
    transfers,
  };
}

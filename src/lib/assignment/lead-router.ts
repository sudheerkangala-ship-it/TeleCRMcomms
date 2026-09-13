import { db } from '@/db';
import { users } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { getNextAssignee, SubQueueType } from './round-robin';

export interface RouteLeadParams {
  contactType: 'buyer' | 'seller' | 'both' | 'unknown';
  registeredAs?: 'none' | 'buyer' | 'seller' | 'both';
  isLegacyUpload?: boolean;
  creatorId?: string | null;
  subQueue?: SubQueueType | string | null;
}

export interface RouteLeadResult {
  ownerId: string | null;
  reason: string;
  subQueue?: SubQueueType | string | null;
  teamType?: 'buyers' | 'sellers' | 'interns' | 'general';
}

/**
 * Central Lead Router enforcing core business logic:
 *
 * 1. Intern Sub-team 3 Self-Sourced:
 *    Assigned directly to the creator intern.
 *
 * 2. Legacy Registered Buyers:
 *    Directly assigned to Govardhan's Team (round-robin), bypassing Reshma's team.
 *
 * 3. Unregistered Buyers:
 *    Assigned to Reshma's Team (round-robin).
 *
 * 4. Intern Sub-queues (Sellers):
 *    - Sub-team 1: Registered sellers for ₹7,500 subscription upsell.
 *    - Sub-team 2: Cold seller database for registration & subscription.
 *
 * 5. General Sellers:
 *    Assigned to Govardhan's Team for registration and quotation handling.
 */
export async function routeLead(params: RouteLeadParams): Promise<RouteLeadResult> {
  const { contactType, registeredAs = 'none', isLegacyUpload, creatorId, subQueue } = params;

  // 1. Sub-team 3: Check if creator is a self-sourcing intern
  if (creatorId) {
    const [creator] = await db
      .select({
        id: users.id,
        role: users.role,
        subQueue: users.subQueue,
      })
      .from(users)
      .where(eq(users.id, creatorId))
      .limit(1);

    if (creator && creator.subQueue === 'subteam_3_self_sourced_sellers') {
      return {
        ownerId: creator.id,
        reason: 'Self-sourced intern seller lead (Direct Assignment)',
        subQueue: 'subteam_3_self_sourced_sellers',
        teamType: 'interns',
      };
    }
  }

  // 2. Buyer Logic
  if (contactType === 'buyer') {
    const isRegistered = registeredAs === 'buyer' || registeredAs === 'both';

    // Legacy or already registered buyer -> Directly to Govardhan's Team
    if (isLegacyUpload || isRegistered) {
      const ownerId = await getNextAssignee({ teamType: 'sellers' });
      return {
        ownerId,
        reason: 'Legacy / Registered Buyer routed to Govardhan Team',
        teamType: 'sellers',
      };
    }

    // Unregistered Buyer -> Reshma's Team
    const ownerId = await getNextAssignee({ teamType: 'buyers' });
    return {
      ownerId,
      reason: 'Unregistered Buyer routed to Reshma Team',
      teamType: 'buyers',
    };
  }

  // 3. Intern Sub-queues (Explicit assignment)
  if (subQueue === 'subteam_1_registered_sellers' || subQueue === 'subteam_2_cold_db_sellers') {
    const ownerId = await getNextAssignee({
      teamType: 'interns',
      subQueue: subQueue as SubQueueType,
    });
    return {
      ownerId,
      reason: `Intern Team Allocation (${subQueue})`,
      subQueue,
      teamType: 'interns',
    };
  }

  // 4. Registered Sellers for Subscription Closing (if flagged)
  if (contactType === 'seller' && (registeredAs === 'seller' || registeredAs === 'both') && subQueue) {
    const ownerId = await getNextAssignee({
      teamType: 'interns',
      subQueue: 'subteam_1_registered_sellers',
    });
    return {
      ownerId,
      reason: 'Registered Seller routed to Intern Sub-team 1 for Subscription Closing',
      subQueue: 'subteam_1_registered_sellers',
      teamType: 'interns',
    };
  }

  // 5. Default Seller -> Govardhan's Team for onboarding and quotations
  if (contactType === 'seller') {
    const ownerId = await getNextAssignee({ teamType: 'sellers' });
    return {
      ownerId,
      reason: 'Seller routed to Govardhan Team for registration and quotations',
      teamType: 'sellers',
    };
  }

  // Fallback
  return {
    ownerId: null,
    reason: 'Unassigned general pool',
    teamType: 'general',
  };
}

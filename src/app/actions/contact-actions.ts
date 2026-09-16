'use server';

import { db } from '@/db';
import {
  contacts,
  companies,
  platformStatus,
  users,
  callLogs,
  followUps,
  contactAssignments,
  activityLog,
  messages,
  dispositions,
} from '@/db/schema';
import {
  eq,
  and,
  isNull,
  like,
  or,
  desc,
  asc,
  sql,
  inArray,
} from 'drizzle-orm';
import { getCurrentUser, requireRole, requirePermission } from '@/lib/auth/session';
import { maskPhoneNumber } from '@/lib/auth/roles';
import { logActivity } from '@/lib/audit/logger';
import {
  processCsvImportStream,
  ColumnMapping,
  ImportExecutionSummary,
} from '@/lib/ingest/importer';
import { normalizeIndianPhone, normalizeEmail, normalizeIndianState, normalizeCompanyName } from '@/lib/ingest/normalizer';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { routeLead } from '@/lib/assignment/lead-router';

export interface ContactsQueryParams {
  limit?: number;
  offset?: number;
  search?: string;
  contactType?: 'buyer' | 'seller' | 'both' | 'unknown' | 'all';
  state?: string;
  lifecycleStage?: string;
  ownerId?: string;
  interestLevel?: 'hot' | 'warm' | 'cold' | 'dead';
  timeSlot?: string;
  connectedStatus?: string;
  rfqStatus?: string;
  response?: string;
  registeredAs?: string;
  isDnd?: boolean;
  sortBy?: 'created_at' | 'last_contacted_at' | 'first_name' | 'lead_score';
  sortOrder?: 'asc' | 'desc';
}

export async function getContactsPaginated(params: ContactsQueryParams = {}) {
  const currentUser = await getCurrentUser();
  if (!currentUser) throw new Error('UNAUTHORIZED');

  // Viewers have zero contact-level access
  if (currentUser.role === 'viewer') {
    throw new Error('FORBIDDEN: Viewers cannot access contact-level PII');
  }

  const {
    limit = 25,
    offset = 0,
    search,
    contactType,
    state,
    lifecycleStage,
    ownerId,
    interestLevel,
    timeSlot,
    connectedStatus,
    rfqStatus,
    response,
    registeredAs,
    isDnd,
    sortBy = 'created_at',
    sortOrder = 'desc',
  } = params;

  // Build condition list
  const conditions = [isNull(contacts.deletedAt)];

  // Role Scoping: Caller isolation
  if (currentUser.role === 'caller') {
    conditions.push(eq(contacts.ownerId, currentUser.id));
  } else if (currentUser.role === 'team_lead' && currentUser.teamId) {
    // Team lead sees all callers in own team
    const teamCallers = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.teamId, currentUser.teamId));
    const callerIds = teamCallers.map((c) => c.id);
    if (callerIds.length > 0) {
      conditions.push(inArray(contacts.ownerId, callerIds));
    }
  } else if (ownerId) {
    conditions.push(eq(contacts.ownerId, ownerId));
  }

  if (contactType && (contactType as string) !== 'all') {
    if (contactType === 'buyer') {
      conditions.push(
        or(
          eq(contacts.contactType, 'buyer'),
          eq(platformStatus.registeredAs, 'buyer')
        )!
      );
    } else {
      conditions.push(eq(contacts.contactType, contactType as 'seller' | 'both' | 'unknown'));
    }
  }
  if (registeredAs && registeredAs !== 'all') {
    conditions.push(eq(platformStatus.registeredAs, registeredAs as 'none' | 'buyer' | 'seller' | 'both'));
  }
  if (rfqStatus && rfqStatus !== 'all') {
    if (rfqStatus === 'rfq_raised') {
      conditions.push(
        or(
          eq(platformStatus.rfqStatus, 'rfq_raised'),
          sql`${platformStatus.rfqCount} > 0`,
          eq(platformStatus.hasRaisedRfq, true)
        )!
      );
    } else if (rfqStatus === 'not_raised') {
      conditions.push(
        and(
          or(isNull(platformStatus.hasRaisedRfq), eq(platformStatus.hasRaisedRfq, false)),
          or(isNull(platformStatus.rfqCount), eq(platformStatus.rfqCount, 0))
        )!
      );
    }
  }
  if (interestLevel && (interestLevel as string) !== 'all') {
    conditions.push(eq(platformStatus.interestLevel, interestLevel));
  }
  if (state) {
    conditions.push(eq(contacts.state, state));
  }
  if (lifecycleStage) {
    conditions.push(eq(contacts.lifecycleStage, lifecycleStage));
  }
  if (timeSlot && timeSlot !== 'all') {
    conditions.push(eq(contacts.timeSlot, timeSlot));
  }
  if (typeof isDnd === 'boolean') {
    conditions.push(eq(contacts.isDnd, isDnd));
  }
  if (search && search.trim()) {
    const s = `%${search.trim()}%`;
    conditions.push(
      or(
        like(contacts.firstName, s),
        like(contacts.lastName, s),
        like(contacts.primaryPhone, s),
        like(contacts.primaryEmail, s),
        like(contacts.city, s)
      )!
    );
  }

  const sortColumn =
    sortBy === 'last_contacted_at'
      ? contacts.lastContactedAt
      : sortBy === 'first_name'
      ? contacts.firstName
      : sortBy === 'lead_score'
      ? contacts.leadScore
      : contacts.createdAt;

  try {
    const rows = await db
      .select({
        id: contacts.id,
        contactType: contacts.contactType,
        firstName: contacts.firstName,
        lastName: contacts.lastName,
        designation: contacts.designation,
        primaryPhone: contacts.primaryPhone,
        primaryEmail: contacts.primaryEmail,
        city: contacts.city,
        state: contacts.state,
        ownerId: contacts.ownerId,
        lifecycleStage: contacts.lifecycleStage,
        leadScore: contacts.leadScore,
        tags: contacts.tags,
        isDnd: contacts.isDnd,
        products: contacts.products,
        timeSlot: contacts.timeSlot,
        followUpDate: contacts.followUpDate,
        lastContactedAt: contacts.lastContactedAt,
        nextActionAt: contacts.nextActionAt,
        createdAt: contacts.createdAt,
        companyId: companies.id,
        companyName: companies.name,
        companyIndustry: companies.industry,
        companyGstin: companies.gstin,
        platformRegisteredAs: platformStatus.registeredAs,
        platformRfqStatus: platformStatus.rfqStatus,
        platformHasRfq: platformStatus.hasRaisedRfq,
        platformRfqCount: platformStatus.rfqCount,
        platformHasQuoted: platformStatus.hasQuoted,
        platformQuoteCount: platformStatus.quoteCount,
        platformInterestLevel: platformStatus.interestLevel,
        platformLastConnectedStatus: platformStatus.lastConnectedStatus,
        platformLastResponse: platformStatus.lastResponse,
        platformLastRemarks: platformStatus.lastRemarks,
        platformVerifiedAt: platformStatus.verifiedAt,
        platformProductsBuy: platformStatus.productsTheyBuy,
        platformProductsSell: platformStatus.productsTheySell,
        ownerFirstName: users.firstName,
        ownerLastName: users.lastName,
      })
      .from(contacts)
      .leftJoin(companies, eq(contacts.companyId, companies.id))
      .leftJoin(platformStatus, eq(contacts.id, platformStatus.contactId))
      .leftJoin(users, eq(contacts.ownerId, users.id))
      .where(and(...conditions))
      .orderBy(sortOrder === 'asc' ? asc(sortColumn) : desc(sortColumn))
      .limit(limit)
      .offset(offset);

    const [{ count }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(contacts)
      .leftJoin(platformStatus, eq(contacts.id, platformStatus.contactId))
      .where(and(...conditions));

    const sanitizedRows = rows.map((row) => ({
      ...row,
      primaryPhone: maskPhoneNumber(row.primaryPhone, currentUser.role),
    }));

    return {
      items: sanitizedRows,
      totalCount: count || 0,
      limit,
      offset,
      hasMore: offset + limit < (count || 0),
    };
  } catch (err) {
    console.error('Postgres connection failed in getContactsPaginated:', err);
    return {
      items: [],
      totalCount: 0,
      limit,
      offset,
      hasMore: false,
    };
  }
}

export async function getContactTypeCountsAction() {
  const currentUser = await getCurrentUser();
  if (!currentUser) throw new Error('UNAUTHORIZED');

  try {
    const [stats] = await db
      .select({
        total: sql<number>`count(*)::int`,
        buyers: sql<number>`count(CASE WHEN ${contacts.contactType} = 'buyer' OR ${platformStatus.registeredAs} = 'buyer' THEN 1 END)::int`,
        sellers: sql<number>`count(CASE WHEN ${contacts.contactType} = 'seller' THEN 1 END)::int`,
      })
      .from(contacts)
      .leftJoin(platformStatus, eq(contacts.id, platformStatus.contactId))
      .where(isNull(contacts.deletedAt));

    return {
      total: stats?.total || 0,
      buyers: stats?.buyers || 0,
      sellers: stats?.sellers || 0,
    };
  } catch (err) {
    console.error('Failed to get contact type counts:', err);
    return { total: 0, buyers: 0, sellers: 0 };
  }
}

export type HistoryEventType = 'call' | 'message' | 'internal_change' | 'remark' | 'followup';

export interface UnifiedHistoryItem {
  id: string;
  type: HistoryEventType;
  timestamp: Date | string;
  actorName?: string;
  actorRole?: string;
  title: string;
  description?: string;
  status?: string;
  channel?: string;
  direction?: 'inbound' | 'outbound';
  durationSeconds?: number;
  recordingUrl?: string;
  category?: string;
  notes?: string;
  beforeData?: Record<string, unknown> | null;
  afterData?: Record<string, unknown> | null;
  metadata?: Record<string, unknown>;
}

export async function getContact360(contactId: string) {
  const currentUser = await getCurrentUser();
  if (!currentUser) throw new Error('UNAUTHORIZED');

  try {
    const [contactRow] = await db
      .select({
        contact: contacts,
        company: companies,
        platform: platformStatus,
        owner: {
          id: users.id,
          firstName: users.firstName,
          lastName: users.lastName,
          email: users.email,
          phone: users.phone,
        },
      })
      .from(contacts)
      .leftJoin(companies, eq(contacts.companyId, companies.id))
      .leftJoin(platformStatus, eq(contacts.id, platformStatus.contactId))
      .leftJoin(users, eq(contacts.ownerId, users.id))
      .where(and(eq(contacts.id, contactId), isNull(contacts.deletedAt)))
      .limit(1);

    if (contactRow) {
      if (currentUser.role === 'caller' && contactRow.contact.ownerId !== currentUser.id) {
        throw new Error('FORBIDDEN: You do not have access to this contact');
      }

      // 1. Fetch calls with caller info and disposition
      const recentCalls = await db
        .select({
          id: callLogs.id,
          direction: callLogs.direction,
          status: callLogs.status,
          durationSeconds: callLogs.durationSeconds,
          talkTimeSeconds: callLogs.talkTimeSeconds,
          notes: callLogs.notes,
          recordingUrl: callLogs.recordingUrl,
          dispositionId: callLogs.dispositionId,
          dispositionName: dispositions.name,
          callerName: sql<string>`coalesce(${users.firstName} || ' ' || ${users.lastName}, 'Telecaller')`,
          createdAt: callLogs.createdAt,
        })
        .from(callLogs)
        .leftJoin(users, eq(callLogs.callerId, users.id))
        .leftJoin(dispositions, eq(callLogs.dispositionId, dispositions.id))
        .where(eq(callLogs.contactId, contactId))
        .orderBy(desc(callLogs.createdAt))
        .limit(30);

      // 2. Fetch omnichannel messages (WhatsApp, SMS, Email, RCS)
      const recentMessages = await db
        .select({
          id: messages.id,
          channel: messages.channel,
          direction: messages.direction,
          bodyRendered: messages.bodyRendered,
          status: messages.status,
          toAddress: messages.toAddress,
          sentAt: messages.sentAt,
          createdAt: messages.createdAt,
        })
        .from(messages)
        .where(eq(messages.contactId, contactId))
        .orderBy(desc(messages.createdAt))
        .limit(30);

      // 3. Fetch audit activity logs (internal changes & remarks)
      const recentActivities = await db
        .select({
          id: activityLog.id,
          actorId: activityLog.actorId,
          actorRole: activityLog.actorRole,
          actorName: sql<string>`coalesce(${users.firstName} || ' ' || ${users.lastName}, 'System')`,
          action: activityLog.action,
          beforeData: activityLog.beforeData,
          afterData: activityLog.afterData,
          source: activityLog.source,
          createdAt: activityLog.createdAt,
        })
        .from(activityLog)
        .leftJoin(users, eq(activityLog.actorId, users.id))
        .where(
          and(
            eq(activityLog.entityType, 'contact'),
            eq(activityLog.entityId, contactId)
          )
        )
        .orderBy(desc(activityLog.createdAt))
        .limit(50);

      // 4. Fetch scheduled follow-ups
      const contactFollowUps = await db
        .select({
          id: followUps.id,
          dueAt: followUps.dueAt,
          channel: followUps.channel,
          purpose: followUps.purpose,
          notes: followUps.notes,
          status: followUps.status,
          outcome: followUps.outcome,
          assigneeName: sql<string>`coalesce(${users.firstName} || ' ' || ${users.lastName}, 'Staff')`,
          createdAt: followUps.createdAt,
        })
        .from(followUps)
        .leftJoin(users, eq(followUps.assignedTo, users.id))
        .where(eq(followUps.contactId, contactId))
        .orderBy(desc(followUps.dueAt))
        .limit(15);

      // 5. Construct unified timeline
      const unifiedTimeline: UnifiedHistoryItem[] = [];

      // Calls
      for (const call of recentCalls) {
        unifiedTimeline.push({
          id: call.id,
          type: 'call',
          timestamp: call.createdAt,
          actorName: call.callerName,
          title: `${call.direction === 'inbound' ? 'Inbound' : 'Outbound'} Call (${call.status})`,
          description: call.notes || undefined,
          status: call.status,
          channel: 'call',
          direction: call.direction as 'inbound' | 'outbound',
          durationSeconds: call.durationSeconds,
          recordingUrl: call.recordingUrl || undefined,
          category: call.dispositionName || undefined,
          notes: call.notes || undefined,
        });
      }

      // Messages
      for (const msg of recentMessages) {
        unifiedTimeline.push({
          id: msg.id,
          type: 'message',
          timestamp: msg.sentAt || msg.createdAt,
          title: `${msg.channel.toUpperCase()} ${msg.direction === 'inbound' ? 'Received' : 'Sent'}`,
          description: msg.bodyRendered,
          status: msg.status,
          channel: msg.channel,
          direction: msg.direction as 'inbound' | 'outbound',
        });
      }

      // Activities: differentiate remarks from operational changes
      for (const act of recentActivities) {
        if (act.action === 'remark') {
          const payload = act.afterData as any;
          unifiedTimeline.push({
            id: act.id,
            type: 'remark',
            timestamp: act.createdAt,
            actorName: payload?.authorName || act.actorName,
            actorRole: payload?.authorRole || act.actorRole || 'Staff',
            title: payload?.category ? `${payload.category} Remark` : 'Internal Remark',
            description: payload?.text || 'No remark content',
            category: payload?.category || 'General',
          });
        } else {
          let changeTitle = 'Internal Record Updated';
          if (act.action === 'status_verified') changeTitle = 'Marketplace Intel Verified';
          else if (act.action === 'assign') changeTitle = 'Owner Reassigned';
          else if (act.action === 'unassign') changeTitle = 'Owner Unassigned';
          else if (act.action === 'update') changeTitle = 'Contact Fields Modified';
          else if (act.action === 'create') changeTitle = 'Contact Created';

          unifiedTimeline.push({
            id: act.id,
            type: 'internal_change',
            timestamp: act.createdAt,
            actorName: act.actorName,
            actorRole: act.actorRole || undefined,
            title: changeTitle,
            beforeData: act.beforeData as Record<string, unknown> | null,
            afterData: act.afterData as Record<string, unknown> | null,
            metadata: { action: act.action, source: act.source },
          });
        }
      }

      // Follow-ups
      for (const fu of contactFollowUps) {
        unifiedTimeline.push({
          id: fu.id,
          type: 'followup',
          timestamp: fu.dueAt,
          actorName: fu.assigneeName,
          title: `Follow-up: ${fu.purpose}`,
          description: fu.notes || undefined,
          status: fu.status,
          channel: fu.channel,
        });
      }

      // Fallback remark from platformStatus if not duplicate
      if (contactRow.platform?.lastRemarks) {
        const hasRemarkAlready = unifiedTimeline.some(
          (t) => t.type === 'remark' && t.description === contactRow.platform?.lastRemarks
        );
        if (!hasRemarkAlready) {
          unifiedTimeline.push({
            id: `platform-remark-${contactId}`,
            type: 'remark',
            timestamp: contactRow.platform.verifiedAt || contactRow.contact.updatedAt || new Date(),
            actorName: 'Telecaller Intel',
            actorRole: 'Verification',
            title: 'Procurement Intelligence Remark',
            description: contactRow.platform.lastRemarks,
            category: 'Intel',
          });
        }
      }

      // Sort chronologically descending
      unifiedTimeline.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

      return {
        ...contactRow,
        contact: {
          ...contactRow.contact,
          primaryPhone: maskPhoneNumber(contactRow.contact.primaryPhone, currentUser.role),
        },
        recentCalls,
        messages: recentMessages,
        followUps: contactFollowUps,
        activityLogs: recentActivities,
        timeline: unifiedTimeline,
      };
    }

    return null;
  } catch (err) {
    console.error('DB query failed in getContact360:', err);
    return null;
  }
}

export async function addContactRemarkAction(params: {
  contactId: string;
  remark: string;
  category?: string;
}) {
  const currentUser = await getCurrentUser();
  if (!currentUser) throw new Error('UNAUTHORIZED');

  const { contactId, remark, category = 'General' } = params;
  if (!remark || !remark.trim()) {
    throw new Error('Remark content cannot be empty');
  }

  const authorName = `${currentUser.firstName} ${currentUser.lastName}`.trim() || currentUser.email;

  try {
    // 1. Write to activity_log
    await logActivity({
      actorId: currentUser.id,
      actorRole: currentUser.role,
      entityType: 'contact',
      entityId: contactId,
      action: 'remark' as any,
      afterData: {
        text: remark.trim(),
        category,
        authorName,
        authorRole: currentUser.role,
      },
      source: 'ui',
    });

    // 2. Update platformStatus.lastRemarks
    await db
      .update(platformStatus)
      .set({
        lastRemarks: remark.trim(),
        verifiedAt: new Date(),
        verifiedBy: currentUser.id,
      })
      .where(eq(platformStatus.contactId, contactId));

    revalidatePath(`/contacts/${contactId}`);
    revalidatePath('/contacts');

    return {
      success: true,
      item: {
        id: `remark-${Date.now()}`,
        type: 'remark' as const,
        timestamp: new Date(),
        actorName: authorName,
        actorRole: currentUser.role,
        title: `${category} Remark`,
        description: remark.trim(),
        category,
      },
    };
  } catch (err) {
    console.error('DB update in addContactRemarkAction failed:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to add remark',
    };
  }
}

export async function updatePlatformStatusAction(params: {
  contactId: string;
  registeredAs?: 'none' | 'buyer' | 'seller' | 'both';
  hasRaisedRfq?: boolean;
  rfqCount?: number;
  hasQuoted?: boolean;
  quoteCount?: number;
  interestLevel?: 'hot' | 'warm' | 'cold' | 'dead';
  blockerReason?: string;
  blockerReasonDetail?: string;
  productsTheyBuy?: string;
  productsTheySell?: string;
}) {
  const currentUser = await getCurrentUser();
  if (!currentUser) throw new Error('UNAUTHORIZED');

  const { contactId, ...updates } = params;

  await db
    .update(platformStatus)
    .set({
      ...updates,
      verifiedBy: currentUser.id,
      verifiedAt: new Date(),
    })
    .where(eq(platformStatus.contactId, contactId));

  await logActivity({
    actorId: currentUser.id,
    actorRole: currentUser.role,
    entityType: 'contact',
    entityId: contactId,
    action: 'status_verified',
    afterData: updates,
    source: 'ui',
  });

  revalidatePath(`/contacts/${contactId}`);
  revalidatePath('/contacts');
  return { success: true };
}

export async function updateContactMarketplaceIntelAction(params: {
  contactId: string;
  contactType?: 'buyer' | 'seller' | 'both' | 'unknown';
  registeredAs?: 'none' | 'buyer' | 'seller' | 'both';
  hasRaisedRfq?: boolean;
  rfqCount?: number;
  hasQuoted?: boolean;
  quoteCount?: number;
  interestLevel?: 'hot' | 'warm' | 'cold' | 'dead';
  remarks?: string;
}) {
  const currentUser = await getCurrentUser();
  if (!currentUser) throw new Error('UNAUTHORIZED');

  const { contactId, contactType, remarks, ...platformUpdates } = params;

  try {
    // 1. Update contactType in contacts table if provided
    if (contactType) {
      await db
        .update(contacts)
        .set({
          contactType,
          updatedAt: new Date(),
        })
        .where(eq(contacts.id, contactId));
    }

    // 2. Prepare platformStatus updates
    const hasRaisedRfq =
      platformUpdates.hasRaisedRfq ?? (platformUpdates.rfqCount !== undefined ? platformUpdates.rfqCount > 0 : undefined);
    const hasQuoted =
      platformUpdates.hasQuoted ?? (platformUpdates.quoteCount !== undefined ? platformUpdates.quoteCount > 0 : undefined);
    const rfqStatus = hasRaisedRfq ? 'rfq_raised' : 'not_raised_rfq';

    const updatesToApply: Record<string, unknown> = {
      verifiedBy: currentUser.id,
      verifiedAt: new Date(),
    };

    if (platformUpdates.registeredAs !== undefined) updatesToApply.registeredAs = platformUpdates.registeredAs;
    if (hasRaisedRfq !== undefined) {
      updatesToApply.hasRaisedRfq = hasRaisedRfq;
      updatesToApply.rfqStatus = rfqStatus;
    }
    if (platformUpdates.rfqCount !== undefined) updatesToApply.rfqCount = platformUpdates.rfqCount;
    if (hasQuoted !== undefined) updatesToApply.hasQuoted = hasQuoted;
    if (platformUpdates.quoteCount !== undefined) updatesToApply.quoteCount = platformUpdates.quoteCount;
    if (platformUpdates.interestLevel !== undefined) updatesToApply.interestLevel = platformUpdates.interestLevel;
    if (remarks !== undefined) updatesToApply.lastRemarks = remarks;

    const [existing] = await db
      .select({ contactId: platformStatus.contactId })
      .from(platformStatus)
      .where(eq(platformStatus.contactId, contactId))
      .limit(1);

    if (existing) {
      await db
        .update(platformStatus)
        .set(updatesToApply)
        .where(eq(platformStatus.contactId, contactId));
    } else {
      await db.insert(platformStatus).values({
        contactId,
        registeredAs: platformUpdates.registeredAs || 'none',
        hasRaisedRfq: !!hasRaisedRfq,
        rfqCount: platformUpdates.rfqCount || 0,
        rfqStatus,
        hasQuoted: !!hasQuoted,
        quoteCount: platformUpdates.quoteCount || 0,
        interestLevel: platformUpdates.interestLevel || 'cold',
        lastRemarks: remarks || null,
        verifiedBy: currentUser.id,
        verifiedAt: new Date(),
      });
    }

    await logActivity({
      actorId: currentUser.id,
      actorRole: currentUser.role,
      entityType: 'contact',
      entityId: contactId,
      action: 'status_verified',
      afterData: params,
      source: 'ui',
    });

    revalidatePath('/contacts');
    revalidatePath(`/contacts/${contactId}`);
    return { success: true };
  } catch (err) {
    console.error('DB update in updateContactMarketplaceIntelAction failed:', err);
    return { success: false, error: err instanceof Error ? err.message : 'Failed to update marketplace intel' };
  }
}

export async function createSingleContactAction(data: {
  firstName: string;
  lastName?: string;
  primaryPhone: string;
  primaryEmail?: string;
  companyName?: string;
  contactType?: 'buyer' | 'seller' | 'both' | 'unknown';
  city?: string;
  state?: string;
  designation?: string;
  interestLevel?: 'hot' | 'warm' | 'cold' | 'dead';
}) {
  const currentUser = await getCurrentUser();
  if (!currentUser) throw new Error('UNAUTHORIZED');

  // Normalize phone
  const phoneRes = normalizeIndianPhone(data.primaryPhone);
  if (!phoneRes.isValid) {
    return { success: false, error: phoneRes.reason || 'Invalid phone number' };
  }

  // Normalize email
  let emailNorm = '';
  if (data.primaryEmail) {
    const emailRes = normalizeEmail(data.primaryEmail);
    if (!emailRes.isValid) {
      return { success: false, error: emailRes.reason || 'Invalid email address' };
    }
    emailNorm = emailRes.email;
  }

  let companyId: string | null = null;
  if (data.companyName) {
    const compNorm = normalizeCompanyName(data.companyName);
    const [existing] = await db
      .select({ id: companies.id })
      .from(companies)
      .where(eq(companies.normalisedName, compNorm))
      .limit(1);

    if (existing) {
      companyId = existing.id;
    } else {
      const newCompId = crypto.randomUUID();
      await db.insert(companies).values({
        id: newCompId,
        name: data.companyName,
        normalisedName: compNorm,
        city: data.city || null,
        state: data.state ? normalizeIndianState(data.state) : null,
        category: data.contactType === 'seller' ? 'seller' : 'buyer',
      });
      companyId = newCompId;
    }
  }

  // Check creator user details for Sub-team 3 attribution
  const [currentUserRecord] = await db
    .select({ id: users.id, subQueue: users.subQueue, role: users.role })
    .from(users)
    .where(eq(users.id, currentUser.id))
    .limit(1);

  let assignedOwnerId: string | null = null;
  const initialTags: string[] = [];
  let assignReason = 'Manual creation assignment';

  if (currentUserRecord?.subQueue === 'subteam_3_self_sourced_sellers') {
    // Sub-team 3: Direct assignment to the sourcing intern
    assignedOwnerId = currentUser.id;
    initialTags.push('subteam_3_self_sourced_sellers');
    assignReason = 'Self-sourced Intern Lead (Direct Assignment)';
  } else if (currentUser.role === 'caller') {
    assignedOwnerId = currentUser.id;
  } else {
    // Other roles: Auto-route via round-robin
    const routing = await routeLead({
      contactType: data.contactType || 'unknown',
      registeredAs: 'none',
      creatorId: currentUser.id,
    });
    assignedOwnerId = routing.ownerId;
    assignReason = routing.reason;
  }

  const contactId = crypto.randomUUID();
  await db.insert(contacts).values({
    id: contactId,
    firstName: data.firstName,
    lastName: data.lastName || '',
    designation: data.designation || null,
    companyId,
    primaryPhone: phoneRes.e164,
    primaryEmail: emailNorm || null,
    whatsappNumber: phoneRes.e164,
    contactType: data.contactType || 'unknown',
    city: data.city || null,
    state: data.state ? normalizeIndianState(data.state) : null,
    ownerId: assignedOwnerId,
    tags: initialTags.length > 0 ? initialTags : sql`ARRAY[]::text[]`,
    source: 'manual_entry',
  });

  if (assignedOwnerId) {
    await db.insert(contactAssignments).values({
      id: crypto.randomUUID(),
      contactId,
      previousOwnerId: null,
      newOwnerId: assignedOwnerId,
      assignedBy: currentUser.id,
      reason: assignReason,
    });
  }

  await db.insert(platformStatus).values({
    contactId,
    registeredAs: 'none',
    interestLevel: data.interestLevel || 'cold',
    verifiedBy: currentUser.id,
    verifiedAt: new Date(),
  });

  await logActivity({
    actorId: currentUser.id,
    actorRole: currentUser.role,
    entityType: 'contact',
    entityId: contactId,
    action: 'create',
    afterData: { ...data, primaryPhone: phoneRes.e164 },
    source: 'ui',
  });

  revalidatePath('/contacts');
  return { success: true, contactId };
}

export async function reassignContactsAction(
  contactIds: string[],
  newOwnerId: string,
  reason?: string
) {
  const currentUser = await requirePermission('assign_contacts');

  for (const cid of contactIds) {
    const [prev] = await db
      .select({ ownerId: contacts.ownerId })
      .from(contacts)
      .where(eq(contacts.id, cid))
      .limit(1);

    await db
      .update(contacts)
      .set({ ownerId: newOwnerId, updatedAt: new Date() })
      .where(eq(contacts.id, cid));

    await db.insert(contactAssignments).values({
      id: crypto.randomUUID(),
      contactId: cid,
      previousOwnerId: prev?.ownerId || null,
      newOwnerId,
      assignedBy: currentUser.id,
      reason: reason || 'Bulk list reassignment',
    });
  }

  await logActivity({
    actorId: currentUser.id,
    actorRole: currentUser.role,
    entityType: 'contact',
    entityId: `${contactIds.length}_contacts`,
    action: 'assign',
    afterData: { count: contactIds.length, newOwnerId, reason },
    source: 'ui',
  });

  revalidatePath('/contacts');
  contactIds.forEach((id) => revalidatePath(`/contacts/${id}`));
  return { success: true, count: contactIds.length };
}

export async function unassignContactsAction(contactIds: string[], reason?: string) {
  const currentUser = await requirePermission('assign_contacts');

  if (!contactIds || contactIds.length === 0) {
    return { success: false, error: 'No contacts selected' };
  }

  let unassignedCount = 0;
  for (const cid of contactIds) {
    const [prev] = await db
      .select({ ownerId: contacts.ownerId })
      .from(contacts)
      .where(eq(contacts.id, cid))
      .limit(1);

    if (!prev?.ownerId) continue; // already unassigned

    await db
      .update(contacts)
      .set({ ownerId: null, updatedAt: new Date() })
      .where(eq(contacts.id, cid));

    await db.insert(contactAssignments).values({
      id: crypto.randomUUID(),
      contactId: cid,
      previousOwnerId: prev.ownerId,
      newOwnerId: null,
      assignedBy: currentUser.id,
      reason: reason || 'Bulk list unassignment',
    });
    unassignedCount++;
  }

  await logActivity({
    actorId: currentUser.id,
    actorRole: currentUser.role,
    entityType: 'contact',
    entityId: `${contactIds.length}_contacts`,
    action: 'unassign',
    afterData: { count: unassignedCount, reason },
    source: 'ui',
  });

  revalidatePath('/contacts');
  contactIds.forEach((id) => revalidatePath(`/contacts/${id}`));
  return { success: true, count: unassignedCount };
}

/**
 * Counts in-flight activity (pending follow-ups, undelivered messages) for the given
 * contacts, used to warn a caller before a non-blocking delete.
 */
export async function getContactsActiveActivitySummary(contactIds: string[]) {
  if (!contactIds || contactIds.length === 0) {
    return { pendingFollowUps: 0, inFlightMessages: 0 };
  }

  const [followUpRow] = await db
    .select({ count: sql<number>`count(*)` })
    .from(followUps)
    .where(and(inArray(followUps.contactId, contactIds), eq(followUps.status, 'pending')));

  const [messageRow] = await db
    .select({ count: sql<number>`count(*)` })
    .from(messages)
    .where(and(inArray(messages.contactId, contactIds), inArray(messages.status, ['queued', 'sent'])));

  return {
    pendingFollowUps: Number(followUpRow?.count || 0),
    inFlightMessages: Number(messageRow?.count || 0),
  };
}

export async function deleteContactsAction(contactIds: string[], reason?: string) {
  const currentUser = await requirePermission('delete_contacts');

  if (!contactIds || contactIds.length === 0) {
    return { success: false, error: 'No contacts selected' };
  }

  try {
    await db
      .update(contacts)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(and(inArray(contacts.id, contactIds), isNull(contacts.deletedAt)));

    await logActivity({
      actorId: currentUser.id,
      actorRole: currentUser.role,
      entityType: 'contact',
      entityId: contactIds.length === 1 ? contactIds[0] : `${contactIds.length}_contacts`,
      action: 'delete',
      afterData: { count: contactIds.length, reason },
      source: 'ui',
    });

    revalidatePath('/contacts');
    contactIds.forEach((id) => revalidatePath(`/contacts/${id}`));
    return { success: true, count: contactIds.length };
  } catch (err: unknown) {
    console.error('Failed to delete contacts:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to delete contact(s)',
    };
  }
}

export interface UploadImportActionResult {
  success: boolean;
  summary?: ImportExecutionSummary;
  error?: string;
}

export async function uploadAndProcessCsvAction(
  csvText: string,
  mapping: ColumnMapping,
  duplicateStrategy: 'skip' | 'update' | 'flag_for_review'
): Promise<UploadImportActionResult> {
  try {
    const currentUser = await requireRole(['admin', 'manager']);

    const summary = await processCsvImportStream({
      csvContent: csvText,
      mapping,
      duplicateStrategy,
      uploadedBy: currentUser.id,
    });

    try {
      await logActivity({
        actorId: currentUser.id,
        actorRole: currentUser.role,
        entityType: 'import',
        entityId: summary.batchId,
        action: 'create',
        afterData: {
          totalRows: summary.totalRows,
          createdCount: summary.createdCount,
          updatedCount: summary.updatedCount,
          failedCount: summary.failedCount,
        },
        source: 'ui',
      });
    } catch (auditErr) {
      console.warn('Audit logging failed for import batch:', auditErr);
    }

    try {
      revalidatePath('/contacts');
    } catch {
      // Ignore when running outside request scope
    }
    return { success: true, summary };
  } catch (err: any) {
    console.error('uploadAndProcessCsvAction error:', err);
    let errorMessage = err?.message || 'Failed to process import.';

    if (err?.code === '53000' || err?.message?.includes('data transfer quota')) {
      errorMessage =
        'Database Quota Exceeded: Your Neon PostgreSQL project has exceeded its data transfer quota. Please upgrade your Neon plan or increase data transfer limits.';
    } else if (err?.code === 'ECONNREFUSED' || err?.message?.includes('ECONNREFUSED')) {
      errorMessage =
        'Database Connection Error: Unable to connect to the PostgreSQL database. Please verify your connection string and network status.';
    }

    return { success: false, error: errorMessage };
  }
}

export interface CandidatePair {
  id: string;
  matchScore: number;
  matchReason: string;
  incoming: {
    id?: string;
    firstName: string;
    lastName: string;
    phone: string;
    email?: string;
    company: string;
    city?: string;
    state?: string;
  };
  existing: {
    id: string;
    firstName: string;
    lastName: string;
    phone: string;
    email?: string;
    company: string;
    city?: string;
    state?: string;
    ownerName?: string;
  };
}

export async function getMergeQueueCandidates(): Promise<CandidatePair[]> {
  await requireRole(['admin', 'manager', 'team_lead']);

  try {
    const phoneDuplicates = (await db.execute(sql`
      SELECT
        c1.id as inc_id, c1.first_name as inc_first, c1.last_name as inc_last, c1.primary_phone as inc_phone, c1.primary_email as inc_email, c1.city as inc_city, c1.state as inc_state, comp1.name as inc_company,
        c2.id as ext_id, c2.first_name as ext_first, c2.last_name as ext_last, c2.primary_phone as ext_phone, c2.primary_email as ext_email, c2.city as ext_city, c2.state as ext_state, comp2.name as ext_company,
        u.first_name as owner_first, u.last_name as owner_last
      FROM contacts c1
      JOIN contacts c2 ON RIGHT(REGEXP_REPLACE(c1.primary_phone, '[^0-9]', '', 'g'), 10) = RIGHT(REGEXP_REPLACE(c2.primary_phone, '[^0-9]', '', 'g'), 10)
        AND c1.id < c2.id
      LEFT JOIN companies comp1 ON c1.company_id = comp1.id
      LEFT JOIN companies comp2 ON c2.company_id = comp2.id
      LEFT JOIN users u ON c2.owner_id = u.id
      WHERE c1.deleted_at IS NULL AND c2.deleted_at IS NULL
      LIMIT 50
    `)) as any[];

    const candidates: CandidatePair[] = [];
    const seenPairs = new Set<string>();

    for (const r of (phoneDuplicates || [])) {
      const pairKey = `${r.inc_id}-${r.ext_id}`;
      if (seenPairs.has(pairKey)) continue;
      seenPairs.add(pairKey);

      candidates.push({
        id: `pair-${String(r.inc_id).slice(0, 8)}-${String(r.ext_id).slice(0, 8)}`,
        matchScore: 95,
        matchReason: 'Exact match on 10-digit mobile number',
        incoming: {
          id: String(r.inc_id),
          firstName: r.inc_first || '',
          lastName: r.inc_last || '',
          phone: r.inc_phone || '',
          email: r.inc_email || undefined,
          company: r.inc_company || 'Unassigned Company',
          city: r.inc_city || undefined,
          state: r.inc_state || undefined,
        },
        existing: {
          id: String(r.ext_id),
          firstName: r.ext_first || '',
          lastName: r.ext_last || '',
          phone: r.ext_phone || '',
          email: r.ext_email || undefined,
          company: r.ext_company || 'Unassigned Company',
          city: r.ext_city || undefined,
          state: r.ext_state || undefined,
          ownerName: r.owner_first ? `${r.owner_first} ${r.owner_last || ''}`.trim() : 'Unassigned',
        },
      });
    }

    return candidates;
  } catch (err) {
    console.error('Failed to query merge queue candidates:', err);
    return [];
  }
}

export async function resolveMergePairAction(
  candidateId: string,
  incomingId?: string,
  existingId?: string,
  action: 'merged' | 'kept_separate' | 'discarded' = 'merged'
) {
  const currentUser = await requireRole(['admin', 'manager', 'team_lead']);

  try {
    if (action === 'merged' && incomingId && existingId) {
      await db.update(callLogs).set({ contactId: existingId }).where(eq(callLogs.contactId, incomingId));
      await db.update(messages).set({ contactId: existingId }).where(eq(messages.contactId, incomingId));
      await db.update(contacts).set({ deletedAt: new Date() }).where(eq(contacts.id, incomingId));
    }

    await logActivity({
      actorId: currentUser.id,
      actorRole: currentUser.role,
      entityType: 'contact',
      entityId: existingId || candidateId,
      action: 'update',
      afterData: { mergeAction: action, incomingId, existingId },
      source: 'ui',
    });

    revalidatePath('/admin/merge-queue');
    revalidatePath('/contacts');
    return { success: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to resolve candidate pair';
    return { success: false, error: msg };
  }
}

export async function closeSellerSubscriptionAction(params: {
  contactId: string;
  amount?: number;
  notes?: string;
}) {
  const currentUser = await getCurrentUser();
  if (!currentUser) throw new Error('UNAUTHORIZED');

  const { contactId, amount = 7500, notes } = params;
  const startDate = new Date();
  const endDate = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000); // 3 months validity

  await db
    .update(platformStatus)
    .set({
      subscriptionStatus: 'active',
      subscriptionAmount: amount,
      subscriptionStartDate: startDate,
      subscriptionEndDate: endDate,
      subscriptionClosedBy: currentUser.id,
      lastRemarks: notes ? notes : sql`last_remarks`,
    })
    .where(eq(platformStatus.contactId, contactId));

  await logActivity({
    actorId: currentUser.id,
    actorRole: currentUser.role,
    entityType: 'contact',
    entityId: contactId,
    action: 'update',
    afterData: {
      amount,
      validityDays: 90,
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
      closedBy: currentUser.id,
      notes,
    },
    source: 'ui',
  });

  revalidatePath('/contacts');
  return { success: true, contactId, amount, endDate };
}


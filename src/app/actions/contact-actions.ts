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
import { getCurrentUser, requireRole } from '@/lib/auth/session';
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

export interface ContactsQueryParams {
  limit?: number;
  offset?: number;
  search?: string;
  contactType?: 'buyer' | 'seller' | 'both' | 'unknown';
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

  if (contactType) {
    conditions.push(eq(contacts.contactType, contactType));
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
    ownerId: currentUser.role === 'caller' ? currentUser.id : null,
    source: 'manual_entry',
  });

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
  const currentUser = await requireRole(['admin', 'manager', 'team_lead']);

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
  return { success: true, count: contactIds.length };
}

export async function uploadAndProcessCsvAction(
  csvText: string,
  mapping: ColumnMapping,
  duplicateStrategy: 'skip' | 'update' | 'flag_for_review'
): Promise<ImportExecutionSummary> {
  const currentUser = await requireRole(['admin', 'manager']);

  const summary = await processCsvImportStream({
    csvContent: csvText,
    mapping,
    duplicateStrategy,
    uploadedBy: currentUser.id,
  });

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

  revalidatePath('/contacts');
  return summary;
}

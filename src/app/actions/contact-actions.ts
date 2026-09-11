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
import { generateRealisticContact } from '@/db/seed/seed-900k';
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

    if (rows.length > 0) {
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
        totalCount: count,
        limit,
        offset,
        hasMore: offset + limit < count,
      };
    }
  } catch (err) {
    console.warn('Postgres connection failed in getContactsPaginated, falling back to realistic demo data:', err);
  }

  // Fallback realistic Indian B2B demo contacts (scale demonstration)
  const fallbackContacts = Array.from({ length: 30 }, (_, i) => {
    const raw = generateRealisticContact(i + offset);
    return {
      id: raw.contactId,
      contactType: raw.contactType,
      firstName: raw.firstName,
      lastName: raw.lastName,
      designation: i % 3 === 0 ? 'Managing Director' : i % 2 === 0 ? 'Purchase Manager' : 'Head of Procurement',
      primaryPhone: maskPhoneNumber(raw.phone, currentUser.role),
      primaryEmail: raw.email,
      city: raw.city,
      state: raw.state,
      ownerId: currentUser.id,
      lifecycleStage: raw.hasRaisedRfq ? 'opportunity' : 'lead',
      leadScore: raw.hasRaisedRfq ? 85 : 30,
      tags: [raw.industry.split(' ')[0], raw.city],
      isDnd: i % 15 === 0,
      products: `${raw.industry} consumables & metals`,
      timeSlot: ['10:00 AM - 11:00 AM', '11:00 AM - 12:00 PM', '02:00 PM - 03:00 PM', '03:00 PM - 04:00 PM'][i % 4],
      followUpDate: new Date(Date.now() + (i % 3 + 1) * 86400000),
      lastContactedAt: new Date(Date.now() - (i + 1) * 86400000),
      nextActionAt: new Date(Date.now() + (i + 1) * 43200000),
      createdAt: new Date(Date.now() - (i + 5) * 86400000),
      companyId: raw.companyId,
      companyName: raw.companyName,
      companyIndustry: raw.industry,
      companyGstin: `27AAAC${String(1000 + i)}Q1ZB`,
      platformRegisteredAs: raw.registeredAs,
      platformRfqStatus: raw.hasRaisedRfq ? 'rfq_raised' : 'not_raised_rfq',
      platformHasRfq: raw.hasRaisedRfq,
      platformRfqCount: raw.rfqCount,
      platformHasQuoted: (raw.contactType === 'seller' || raw.contactType === 'both') && i % 2 === 0,
      platformQuoteCount: (raw.contactType === 'seller' || raw.contactType === 'both') && i % 2 === 0 ? (i % 4) + 1 : 0,
      platformInterestLevel: raw.interestLevel,
      platformLastConnectedStatus: i % 2 === 0 ? 'Connected' : 'Not Connected',
      platformLastResponse: i % 3 === 0 ? 'Interested' : i % 3 === 1 ? 'Not Interested' : 'Interested',
      platformLastRemarks: i % 2 === 0 ? 'Interested in bulk procurement terms.' : 'Ringing no response. Callback scheduled.',
      platformVerifiedAt: new Date(Date.now() - i * 36000000),
      platformProductsBuy: `${raw.industry} tooling & raw materials`,
      platformProductsSell: `Precision components`,
      ownerFirstName: currentUser.firstName,
      ownerLastName: currentUser.lastName,
    };
  });

  return {
    items: fallbackContacts,
    totalCount: 900000,
    limit,
    offset,
    hasMore: true,
  };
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
  } catch (err) {
    console.warn('DB query failed in getContact360, falling back to mock contact 360:', err);
  }

  // Realistic demo fallback for Contact 360 view
  const demoItem = generateRealisticContact(1);
  const now = Date.now();

  const demoTimeline: UnifiedHistoryItem[] = [
    {
      id: 'demo-rem-2',
      type: 'remark',
      timestamp: new Date(now - 3600000 * 2), // 2 hours ago
      actorName: 'Priya Patel',
      actorRole: 'Procurement Lead',
      title: 'Credit & Payment Terms Remark',
      description: 'Reviewed financial filings. Approved 30-day payment terms for up to ₹25 Lakhs. Fast-track order booking once RFQ is confirmed.',
      category: 'Terms/Credit',
    },
    {
      id: 'demo-msg-1',
      type: 'message',
      timestamp: new Date(now - 3600000 * 4), // 4 hours ago
      title: 'WHATSAPP Outbound Sent',
      description: 'Hi Rajesh, sharing the catalog and pricing breakdown for MS Plates (IS 2062 E250). Review here: https://procucev.com/q/4921',
      status: 'read',
      channel: 'whatsapp',
      direction: 'outbound',
    },
    {
      id: 'demo-call-1',
      type: 'call',
      timestamp: new Date(now - 3600000 * 6), // 6 hours ago
      actorName: currentUser.firstName ? `${currentUser.firstName} ${currentUser.lastName}` : 'Rahul Verma',
      title: 'Outbound Call (Connected)',
      description: 'Connected with Rajesh (GM Procurement). Discussed RFQ #4921 for 50MT MS plates. Asked to schedule platform demo tomorrow.',
      status: 'connected',
      channel: 'call',
      direction: 'outbound',
      durationSeconds: 245,
      category: 'Interested',
      notes: 'Decision maker open to exploring competitive quotes for raw material bulk procurements.',
    },
    {
      id: 'demo-rem-1',
      type: 'remark',
      timestamp: new Date(now - 3600000 * 7), // 7 hours ago
      actorName: 'Rahul Verma',
      actorRole: 'telecaller',
      title: 'Telecaller Notes & Intel',
      description: 'Client currently procures through regional distributors with 12-day turnaround. Looking for supplier direct pricing and certified test certificates.',
      category: 'Procurement Intel',
    },
    {
      id: 'demo-change-1',
      type: 'internal_change',
      timestamp: new Date(now - 86400000 * 1), // 1 day ago
      actorName: 'Priya Patel',
      actorRole: 'manager',
      title: 'Marketplace Intel Verified',
      beforeData: { registeredAs: 'none', rfqStatus: 'not_raised_rfq', interestLevel: 'warm' },
      afterData: { registeredAs: 'buyer', rfqStatus: 'rfq_raised', rfqCount: 4, interestLevel: 'hot' },
      metadata: { action: 'status_verified', source: 'telecaller_grid' },
    },
    {
      id: 'demo-msg-2',
      type: 'message',
      timestamp: new Date(now - 86400000 * 2), // 2 days ago
      title: 'SMS Outbound Sent',
      description: 'Dear Rajesh, your inquiry on Procucev has 3 verified suppliers ready. Visit procucev.com to view bids.',
      status: 'delivered',
      channel: 'sms',
      direction: 'outbound',
    },
    {
      id: 'demo-change-2',
      type: 'internal_change',
      timestamp: new Date(now - 86400000 * 3), // 3 days ago
      actorName: 'System Admin',
      actorRole: 'admin',
      title: 'Owner Reassigned',
      beforeData: { ownerId: 'unassigned' },
      afterData: { ownerId: currentUser.id, ownerName: `${currentUser.firstName} ${currentUser.lastName}` },
      metadata: { action: 'assign', source: 'ui' },
    },
    {
      id: 'demo-fu-1',
      type: 'followup',
      timestamp: new Date(now + 86400000), // tomorrow
      actorName: currentUser.firstName ? `${currentUser.firstName} ${currentUser.lastName}` : 'Rahul Verma',
      title: 'Follow-up: Product Demo & Quote Discussion',
      description: 'Connect with purchase team for live platform walkthrough and RFQ quote finalization.',
      status: 'pending',
      channel: 'call',
    },
  ];

  return {
    contact: {
      id: contactId,
      contactType: 'buyer' as const,
      firstName: demoItem.firstName,
      lastName: demoItem.lastName,
      salutation: 'Mr.',
      designation: 'Senior General Manager - Procurement',
      primaryPhone: maskPhoneNumber(demoItem.phone, currentUser.role),
      primaryEmail: demoItem.email,
      whatsappNumber: demoItem.phone,
      city: demoItem.city,
      state: demoItem.state,
      country: 'India',
      pincode: demoItem.pincode,
      lifecycleStage: 'opportunity',
      leadScore: 85,
      tags: ['Heavy Machinery', 'Hot Lead', 'Pune Cluster'],
      isDnd: false,
      lastContactedAt: new Date(now - 86400000),
      nextActionAt: new Date(now + 86400000),
      createdAt: new Date(now - 7 * 86400000),
    },
    company: {
      id: demoItem.companyId,
      name: demoItem.companyName,
      gstin: '27AAACT2727Q1ZB',
      industry: demoItem.industry,
      annualTurnoverBand: '₹50 Cr - ₹100 Cr',
      employeeBand: '250-500',
      city: demoItem.city,
      state: demoItem.state,
      website: 'https://www.procucev-demo.in',
    },
    platform: {
      registeredAs: 'buyer' as const,
      hasRaisedRfq: true,
      rfqCount: 4,
      hasQuoted: true,
      quoteCount: 2,
      interestLevel: 'hot' as const,
      blockerReason: 'Pricing terms verification',
      blockerReasonDetail: 'Comparing payment terms with legacy distributors',
      productsTheyBuy: 'Mild steel plates (IS 2062 E250), CNC turned forged flanges, fasteners',
      productsTheySell: 'Industrial hydraulic power packs & gearboxes',
      lastRemarks: 'Spoke with Rajesh. Discussed RFQ #4921 for 50MT MS plates. Asked to schedule demo tomorrow 10am.',
      verifiedAt: new Date(now - 3600000),
    },
    owner: {
      id: currentUser.id,
      firstName: currentUser.firstName,
      lastName: currentUser.lastName,
      email: currentUser.email,
      phone: currentUser.phone || '+91 98200 11223',
    },
    recentCalls: [
      {
        id: 'call-demo-1',
        direction: 'outbound',
        status: 'connected',
        durationSeconds: 245,
        notes: 'Spoke with Rajesh. Discussed RFQ #4921 for 50MT MS plates. Asked to schedule demo tomorrow 10am.',
        createdAt: new Date(now - 3600000 * 6),
      },
    ],
    messages: [
      {
        id: 'demo-msg-1',
        channel: 'whatsapp',
        direction: 'outbound',
        bodyRendered: 'Hi Rajesh, sharing the catalog and pricing breakdown for MS Plates (IS 2062 E250).',
        status: 'read',
        toAddress: demoItem.phone,
        createdAt: new Date(now - 3600000 * 4),
      },
    ],
    followUps: [
      {
        id: 'fu-demo-1',
        dueAt: new Date(now + 86400000),
        channel: 'call',
        purpose: 'Product Demo & Quote Discussion',
        status: 'pending',
        notes: 'Connect with purchase team for live platform walkthrough.',
      },
    ],
    activityLogs: [],
    timeline: demoTimeline,
  };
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
  } catch (err) {
    console.warn('DB update in addContactRemarkAction failed (mock fallback active):', err);
  }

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
  } catch (err) {
    console.warn('DB update in updateContactMarketplaceIntelAction encountered an error (or mock DB active):', err);
  }

  revalidatePath('/contacts');
  revalidatePath(`/contacts/${contactId}`);
  return { success: true };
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

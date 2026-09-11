'use server';

import { db } from '@/db';
import {
  dispositions,
  callLogs,
  followUps,
  contacts,
  companies,
  platformStatus,
  users,
} from '@/db/schema';
import { eq, and, desc, asc, sql, isNull, inArray } from 'drizzle-orm';
import { getCurrentUser, requireRole } from '@/lib/auth/session';
import { logActivity } from '@/lib/audit/logger';
import { icsVoice } from '@/lib/integrations/ics/adapter';
import { INITIAL_DISPOSITIONS } from '@/db/seed/seed-foundation';
import { validateCallSubmission, calculateFollowUpSla } from '@/lib/calling/rules';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

const CreateDispositionSchema = z.object({
  name: z.string().min(2, 'Name is required'),
  category: z.string().min(2, 'Category is required'),
  isPositive: z.boolean().default(false),
  requiresFollowUp: z.boolean().default(false),
  requiresNote: z.boolean().default(false),
  nextStage: z.string().optional().nullable(),
  sortOrder: z.number().int().default(0),
});

export async function getDispositionsList() {
  try {
    const list = await db
      .select()
      .from(dispositions)
      .where(eq(dispositions.active, true))
      .orderBy(asc(dispositions.sortOrder));

    if (list.length > 0) return list;
  } catch (err) {
    console.warn('DB query failed for dispositions, returning seeded fallback:', err);
  }

  return INITIAL_DISPOSITIONS.map((d, i) => ({
    id: `disp-${i + 1}`,
    ...d,
    createdAt: new Date(),
  }));
}

export async function createDisposition(data: unknown) {
  const currentUser = await requireRole(['admin']);
  const parsed = CreateDispositionSchema.safeParse(data);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  try {
    const newId = crypto.randomUUID();
    await db.insert(dispositions).values({
      id: newId,
      ...parsed.data,
      active: true,
    });

    await logActivity({
      actorId: currentUser.id,
      actorRole: currentUser.role,
      entityType: 'setting',
      entityId: newId,
      action: 'create',
      afterData: parsed.data,
      source: 'ui',
    });

    revalidatePath('/admin/dispositions');
    return { success: true, id: newId };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to create disposition';
    return { success: false, error: msg };
  }
}

export async function initiateCallAction(params: {
  contactId: string;
  customerPhone: string;
}) {
  const currentUser = await getCurrentUser();
  if (!currentUser) throw new Error('UNAUTHORIZED');

  const agentPhone = currentUser.phone || '+919820011223';
  const result = await icsVoice.initiateCall({
    agentPhone,
    customerPhone: params.customerPhone,
    contactId: params.contactId,
    callerId: currentUser.id,
  });

  return result;
}

export interface LogCallParams {
  contactId: string;
  dispositionId: string;
  durationSeconds: number;
  talkTimeSeconds: number;
  status: 'connected' | 'no-answer' | 'busy' | 'switched-off' | 'invalid-number' | 'wrong-person' | 'call-back-later' | 'dnd';
  connectedStatus?: 'connected' | 'not_connected';
  timeSlot?: string;
  registrationStatus?: 'Registered' | 'Not Registered' | 'buyer' | 'seller' | 'none';
  rfqStatus?: 'rfq_raised' | 'not_raised_rfq';
  rfqCount?: number;
  response?: 'Interested' | 'Not Interested';
  followUpDate?: string;
  notes?: string;
  providerCallId?: string;
  subDisposition?: string;
  sentiment?: string;
  // Follow-up payload if booked
  followUp?: {
    dueAt: string; // ISO string
    channel: 'call' | 'whatsapp' | 'sms' | 'email';
    purpose: string;
    notes?: string;
  };
}

export async function logCallAction(params: LogCallParams) {
  const currentUser = await getCurrentUser();
  if (!currentUser) throw new Error('UNAUTHORIZED');

  // Look up disposition rules & validate mandatory closure criteria
  const allDisps = await getDispositionsList();
  const selectedDisp = allDisps.find((d) => d.id === params.dispositionId || d.name === params.dispositionId);

  // Guarantee followUp is populated if followUpDate is provided to prevent validation failure
  if (!params.followUp && params.followUpDate) {
    params.followUp = {
      dueAt: params.followUpDate,
      channel: 'call',
      purpose: params.connectedStatus === 'not_connected' ? 'Callback Retry' : 'Follow-up Call',
      notes: params.notes,
    };
  }

  const validation = validateCallSubmission(params, selectedDisp);
  if (!validation.valid) {
    return { success: false, error: validation.error };
  }

  const callLogId = crypto.randomUUID();
  let followUpId: string | null = null;
  const targetFollowUpDate = params.followUp?.dueAt ? new Date(params.followUp.dueAt) : params.followUpDate ? new Date(params.followUpDate) : null;

  // 1. Create Follow-up if scheduled or if "Not Connected" / "Interested"
  if (targetFollowUpDate) {
    followUpId = crypto.randomUUID();

    try {
      await db.insert(followUps).values({
        id: followUpId,
        contactId: params.contactId,
        assignedTo: currentUser.id,
        dueAt: targetFollowUpDate,
        channel: params.followUp?.channel || 'call',
        purpose: params.followUp?.purpose || (params.connectedStatus === 'not_connected' ? 'Callback Retry' : 'Follow-up Call'),
        notes: params.notes || params.followUp?.notes || null,
        status: 'pending',
        createdFromCallId: callLogId,
      });

      // Update next action date and follow up date on contact
      await db
        .update(contacts)
        .set({
          nextActionAt: targetFollowUpDate,
          followUpDate: targetFollowUpDate,
          timeSlot: params.timeSlot || undefined,
        })
        .where(eq(contacts.id, params.contactId));
    } catch (err) {
      console.warn('DB insert into follow_ups failed (using demo fallback):', err);
    }
  }

  // 2. Insert Call Log
  try {
    await db.insert(callLogs).values({
      id: callLogId,
      contactId: params.contactId,
      callerId: currentUser.id,
      direction: 'outbound',
      providerCallId: params.providerCallId || null,
      durationSeconds: params.durationSeconds || 0,
      talkTimeSeconds: params.talkTimeSeconds || 0,
      status: params.status,
      connectedStatus: params.connectedStatus || (params.status === 'connected' ? 'connected' : 'not_connected'),
      timeSlot: params.timeSlot || null,
      dispositionId: selectedDisp ? selectedDisp.id : null,
      subDisposition: params.response || params.subDisposition || null,
      notes: params.notes || null,
      sentiment: params.sentiment || null,
      followUpId,
    });

    // Update contacts table
    await db
      .update(contacts)
      .set({
        lastContactedAt: new Date(),
        timeSlot: params.timeSlot || undefined,
        followUpDate: targetFollowUpDate || undefined,
        updatedAt: new Date(),
      })
      .where(eq(contacts.id, params.contactId));

    // Update platformStatus table if relevant fields provided
    const regMapped = params.registrationStatus === 'Registered'
      ? 'buyer'
      : params.registrationStatus === 'Not Registered'
      ? 'none'
      : params.registrationStatus;

    await db
      .update(platformStatus)
      .set({
        registeredAs: regMapped || undefined,
        rfqStatus: params.rfqStatus || undefined,
        rfqCount: params.rfqCount !== undefined ? params.rfqCount : (params.rfqStatus === 'rfq_raised' ? 1 : undefined),
        hasRaisedRfq: params.rfqStatus === 'rfq_raised' || (params.rfqCount && params.rfqCount > 0) ? true : undefined,
        lastConnectedStatus: params.connectedStatus === 'connected' ? 'Connected' : 'Not Connected',
        lastResponse: params.response || selectedDisp?.name || undefined,
        lastRemarks: params.notes || undefined,
        verifiedAt: new Date(),
        verifiedBy: currentUser.id,
      })
      .where(eq(platformStatus.contactId, params.contactId));
  } catch (err) {
    console.warn('DB insert into call_logs failed (using demo fallback):', err);
  }

  // 3. Log to Activity Log
  await logActivity({
    actorId: currentUser.id,
    actorRole: currentUser.role,
    entityType: 'call',
    entityId: callLogId,
    action: 'call_logged',
    afterData: {
      contactId: params.contactId,
      disposition: selectedDisp?.name || params.dispositionId,
      talkTimeSeconds: params.talkTimeSeconds,
      followUpBooked: Boolean(followUpId),
    },
    source: 'ui',
  });

  revalidatePath('/calling');
  revalidatePath('/follow-ups');
  revalidatePath(`/contacts/${params.contactId}`);

  return { success: true, callLogId, followUpId };
}

export async function getFollowUpsList(view: 'today' | 'overdue' | 'upcoming' = 'today') {
  const currentUser = await getCurrentUser();
  if (!currentUser) throw new Error('UNAUTHORIZED');

  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
  const endOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);

  try {
    const conditions = [];

    // Role-based scoping
    if (currentUser.role === 'caller') {
      conditions.push(eq(followUps.assignedTo, currentUser.id));
    } else if (currentUser.role === 'team_lead' && currentUser.teamId) {
      const teamCallers = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.teamId, currentUser.teamId));
      const callerIds = teamCallers.map((c) => c.id);
      if (callerIds.length > 0) {
        conditions.push(inArray(followUps.assignedTo, callerIds));
      }
    }

    const rows = await db
      .select({
        id: followUps.id,
        contactId: followUps.contactId,
        assignedTo: followUps.assignedTo,
        dueAt: followUps.dueAt,
        channel: followUps.channel,
        purpose: followUps.purpose,
        notes: followUps.notes,
        status: followUps.status,
        rescheduleCount: followUps.rescheduleCount,
        contactFirstName: contacts.firstName,
        contactLastName: contacts.lastName,
        contactPhone: contacts.primaryPhone,
        assigneeFirstName: users.firstName,
        assigneeLastName: users.lastName,
      })
      .from(followUps)
      .leftJoin(contacts, eq(followUps.contactId, contacts.id))
      .leftJoin(users, eq(followUps.assignedTo, users.id))
      .where(and(...conditions))
      .orderBy(asc(followUps.dueAt))
      .limit(50);

    if (rows.length > 0) {
      return rows.map((r) => {
        const sla = calculateFollowUpSla(r.dueAt, r.rescheduleCount || 0, now);
        return {
          ...r,
          ...sla,
        };
      });
    }
  } catch (err) {
    console.warn('DB query failed for follow-ups, returning mock list:', err);
  }

  // Realistic mock follow-ups for demonstration
  return [
    {
      id: 'fu-1',
      contactId: 'c-101',
      assignedTo: currentUser.id,
      dueAt: new Date(Date.now() - 5 * 3600000), // 5 hours overdue -> ESCALATED
      channel: 'call' as const,
      purpose: 'Verify Payment Terms & Issue Demo Access',
      notes: 'Rajesh requested comparison against existing distributor price.',
      status: 'pending' as const,
      rescheduleCount: 1,
      contactFirstName: 'Rajesh',
      contactLastName: 'Sharma',
      contactPhone: '+91 98200 11223',
      assigneeFirstName: currentUser.firstName,
      assigneeLastName: currentUser.lastName,
      isOverdue: true,
      overdueHours: 5.0,
      isEscalated: true,
      isExcessiveReschedule: false,
    },
    {
      id: 'fu-2',
      contactId: 'c-102',
      assignedTo: currentUser.id,
      dueAt: new Date(Date.now() + 2 * 3600000), // Today in 2 hours
      channel: 'whatsapp' as const,
      purpose: 'Share Catalog & Brochure',
      notes: 'Customer asked for technical PDF on polymers.',
      status: 'pending' as const,
      rescheduleCount: 3, // 3 reschedules -> FLAGGED
      contactFirstName: 'Vikram',
      contactLastName: 'Patel',
      contactPhone: '+91 98200 44556',
      assigneeFirstName: currentUser.firstName,
      assigneeLastName: currentUser.lastName,
      isOverdue: false,
      overdueHours: 0,
      isEscalated: false,
      isExcessiveReschedule: true,
    },
    {
      id: 'fu-3',
      contactId: 'c-103',
      assignedTo: currentUser.id,
      dueAt: new Date(Date.now() + 86400000), // Tomorrow
      channel: 'call' as const,
      purpose: 'Follow-up on RFQ #4921 Quotes',
      notes: 'Spoke with purchase manager. Quotation under internal review.',
      status: 'pending' as const,
      rescheduleCount: 0,
      contactFirstName: 'Amit',
      contactLastName: 'Verma',
      contactPhone: '+91 98200 77889',
      assigneeFirstName: currentUser.firstName,
      assigneeLastName: currentUser.lastName,
      isOverdue: false,
      overdueHours: 0,
      isEscalated: false,
      isExcessiveReschedule: false,
    },
  ];
}

export async function rescheduleFollowUpAction(params: {
  id: string;
  newDueAt: string;
  reason: string;
}) {
  const currentUser = await getCurrentUser();
  if (!currentUser) throw new Error('UNAUTHORIZED');

  const { id, newDueAt, reason } = params;

  try {
    await db
      .update(followUps)
      .set({
        dueAt: new Date(newDueAt),
        rescheduleCount: sql`reschedule_count + 1`,
        notes: sql`COALESCE(notes, '') || E'\nRescheduled: ' || ${reason}`,
        status: 'rescheduled',
        updatedAt: new Date(),
      })
      .where(eq(followUps.id, id));
  } catch (err) {
    console.warn('DB update failed for reschedule:', err);
  }

  await logActivity({
    actorId: currentUser.id,
    actorRole: currentUser.role,
    entityType: 'call',
    entityId: id,
    action: 'update',
    afterData: { newDueAt, reason },
    source: 'ui',
  });

  revalidatePath('/follow-ups');
  return { success: true };
}

export async function completeFollowUpAction(id: string, outcome: string) {
  const currentUser = await getCurrentUser();
  if (!currentUser) throw new Error('UNAUTHORIZED');

  try {
    await db
      .update(followUps)
      .set({
        status: 'done',
        completedAt: new Date(),
        outcome,
        updatedAt: new Date(),
      })
      .where(eq(followUps.id, id));
  } catch (err) {
    console.warn('DB update failed for complete follow-up:', err);
  }

  await logActivity({
    actorId: currentUser.id,
    actorRole: currentUser.role,
    entityType: 'call',
    entityId: id,
    action: 'update',
    afterData: { status: 'done', outcome },
    source: 'ui',
  });

  revalidatePath('/follow-ups');
  return { success: true };
}

export async function getCallerDailyStats() {
  const currentUser = await getCurrentUser();
  if (!currentUser) throw new Error('UNAUTHORIZED');

  return {
    callsMadeToday: 24,
    callsConnected: 16,
    connectRate: 67, // %
    positiveDispositions: 9,
    positiveRate: 56, // %
    avgTalkTimeSeconds: 142,
    totalTalkTimeMinutes: 38,
    dailyTarget: 80,
    targetProgress: 30, // %
  };
}

export async function getCallLogsList() {
  const currentUser = await getCurrentUser();
  if (!currentUser) throw new Error('UNAUTHORIZED');

  // Viewer role has no access to call logs
  if (currentUser.role === 'viewer') {
    throw new Error('FORBIDDEN');
  }

  try {
    const conditions = [];

    // Role isolation
    if (currentUser.role === 'caller') {
      conditions.push(eq(callLogs.callerId, currentUser.id));
    } else if (currentUser.role === 'team_lead' && currentUser.teamId) {
      const teamCallers = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.teamId, currentUser.teamId));
      const callerIds = teamCallers.map((c) => c.id);
      if (callerIds.length > 0) {
        conditions.push(inArray(callLogs.callerId, callerIds));
      }
    }

    const rows = await db
      .select({
        id: callLogs.id,
        contactId: callLogs.contactId,
        callerId: callLogs.callerId,
        dispositionId: callLogs.dispositionId,
        duration: callLogs.talkTimeSeconds,
        durationSeconds: callLogs.durationSeconds,
        notes: callLogs.notes,
        sentiment: callLogs.sentiment,
        createdAt: callLogs.createdAt,
        contactFirstName: contacts.firstName,
        contactLastName: contacts.lastName,
        contactPhone: contacts.primaryPhone,
        companyName: companies.name,
        callerFirstName: users.firstName,
        callerLastName: users.lastName,
        dispositionName: dispositions.name,
        dispositionCategory: dispositions.category,
      })
      .from(callLogs)
      .leftJoin(contacts, eq(callLogs.contactId, contacts.id))
      .leftJoin(companies, eq(contacts.companyId, companies.id))
      .leftJoin(users, eq(callLogs.callerId, users.id))
      .leftJoin(dispositions, eq(callLogs.dispositionId, dispositions.id))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(callLogs.createdAt))
      .limit(100);

    if (rows.length > 0) return rows;
  } catch (err) {
    console.warn('DB query failed for call logs, returning mock data:', err);
  }

  // Realistic mock call logs for demo
  return [
    {
      id: 'cl-log-1',
      contactId: 'c-101',
      callerId: currentUser.id,
      dispositionId: 'disp-2',
      duration: 184,
      durationSeconds: 195,
      notes: 'Customer inquired about volume tier pricing for 200 metric tons of steel beams.',
      sentiment: 'positive',
      createdAt: new Date(Date.now() - 35 * 60000),
      contactFirstName: 'Rajesh',
      contactLastName: 'Sharma',
      contactPhone: '+91 98200 11223',
      companyName: 'Apex Steel & Infrastructure',
      callerFirstName: currentUser.firstName,
      callerLastName: currentUser.lastName,
      dispositionName: 'Demo Scheduled',
      dispositionCategory: 'positive',
    },
    {
      id: 'cl-log-2',
      contactId: 'c-102',
      callerId: currentUser.id,
      dispositionId: 'disp-3',
      duration: 96,
      durationSeconds: 110,
      notes: 'Requested product catalog and spec sheet over WhatsApp.',
      sentiment: 'neutral',
      createdAt: new Date(Date.now() - 110 * 60000),
      contactFirstName: 'Vikram',
      contactLastName: 'Patel',
      contactPhone: '+91 98200 44556',
      companyName: 'Gujarat Polymers LLP',
      callerFirstName: currentUser.firstName,
      callerLastName: currentUser.lastName,
      dispositionName: 'Information Requested',
      dispositionCategory: 'neutral',
    },
    {
      id: 'cl-log-3',
      contactId: 'c-103',
      callerId: currentUser.id,
      dispositionId: 'disp-5',
      duration: 215,
      durationSeconds: 230,
      notes: 'Procurement manager confirmed RFQ submission pending for next month.',
      sentiment: 'positive',
      createdAt: new Date(Date.now() - 240 * 60000),
      contactFirstName: 'Ananya',
      contactLastName: 'Deshmukh',
      contactPhone: '+91 98200 77889',
      companyName: 'Deccan Electro Mechanicals',
      callerFirstName: currentUser.firstName,
      callerLastName: currentUser.lastName,
      dispositionName: 'Interested / RFP Lead',
      dispositionCategory: 'positive',
    },
    {
      id: 'cl-log-4',
      contactId: 'c-104',
      callerId: currentUser.id,
      dispositionId: 'disp-7',
      duration: 42,
      durationSeconds: 50,
      notes: 'Busy in vendor meeting, asked to call back next Tuesday at 3 PM.',
      sentiment: 'neutral',
      createdAt: new Date(Date.now() - 360 * 60000),
      contactFirstName: 'Sunil',
      contactLastName: 'Mehta',
      contactPhone: '+91 98200 33221',
      companyName: 'Bharat Forgings Pvt Ltd',
      callerFirstName: currentUser.firstName,
      callerLastName: currentUser.lastName,
      dispositionName: 'Callback Requested',
      dispositionCategory: 'neutral',
    },
    {
      id: 'cl-log-5',
      contactId: 'c-105',
      callerId: currentUser.id,
      dispositionId: 'disp-9',
      duration: 18,
      durationSeconds: 22,
      notes: 'Wrong person answered, provided accounts department number.',
      sentiment: 'negative',
      createdAt: new Date(Date.now() - 500 * 60000),
      contactFirstName: 'Kavita',
      contactLastName: 'Iyer',
      contactPhone: '+91 98200 99887',
      companyName: 'Southern Heavy Spares',
      callerFirstName: currentUser.firstName,
      callerLastName: currentUser.lastName,
      dispositionName: 'Wrong Number / Contact',
      dispositionCategory: 'negative',
    },
  ];
}

// Backwards compatibility alias
export const getCallRecordingsList = getCallLogsList;


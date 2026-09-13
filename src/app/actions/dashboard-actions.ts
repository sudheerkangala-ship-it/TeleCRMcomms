/* eslint-disable @typescript-eslint/no-explicit-any */
'use server';

import { getCurrentUser } from '@/lib/auth/session';
import { db } from '@/db';
import {
  callLogs,
  contacts,
  users,
  teams,
} from '@/db/schema';
import { eq, and, sql, desc, count } from 'drizzle-orm';

export type DateRangePreset = 'today' | 'yesterday' | 'week' | 'month';

function getDateBounds(preset: DateRangePreset): { start: Date; end: Date } {
  const now = new Date();
  const start = new Date(now);
  const end = new Date(now);

  if (preset === 'today') {
    start.setHours(0, 0, 0, 0);
  } else if (preset === 'yesterday') {
    start.setDate(start.getDate() - 1);
    start.setHours(0, 0, 0, 0);
    end.setDate(end.getDate() - 1);
    end.setHours(23, 59, 59, 999);
  } else if (preset === 'week') {
    start.setDate(start.getDate() - 7);
    start.setHours(0, 0, 0, 0);
  } else if (preset === 'month') {
    start.setDate(1);
    start.setHours(0, 0, 0, 0);
  }

  return { start, end };
}

// ==========================================
// 1. OVERVIEW (COMMAND CENTER) METRICS
// ==========================================
export interface DashboardOverviewData {
  kpis: {
    contactsHandled: number;
    contactsConnected: number;
    connectRate: number;
    positiveOutcomes: number;
    positiveRate: number;
    registeredBuyersToday: number;
    totalRegisteredBuyers: number;
    rfqsRaisedToday: number;
    totalRfqsRaised: number;
    subscriptionsClosed: number;
    subscriptionRevenue: number;
    overdueFollowUps: number;
    unassignedContacts: number;
    midnightHandoffsToday: number;
  };
  funnel: Array<{
    stage: string;
    description: string;
    count: number;
    conversionPct: number;
  }>;
  recentActivity: Array<{
    id: string;
    contactName: string;
    callerName: string;
    status: string;
    responseOutcome: string | null;
    timeAgo: string;
  }>;
}

export async function getDashboardOverview(preset: DateRangePreset = 'today'): Promise<DashboardOverviewData> {
  const currentUser = await getCurrentUser();
  if (!currentUser) throw new Error('UNAUTHORIZED');

  const { start, end } = getDateBounds(preset);

  try {
    // 1. Call Logs in Date Range
    const callStatsRes = await db.execute(sql`
      SELECT
        COUNT(*)::int as total_handled,
        COUNT(CASE WHEN cl.status = 'connected' OR cl.connected_status = 'connected' THEN 1 END)::int as total_connected,
        COUNT(CASE WHEN d.is_positive = true OR cl.sub_disposition = 'Interested' THEN 1 END)::int as total_positive
      FROM call_logs cl
      LEFT JOIN dispositions d ON cl.disposition_id = d.id
      WHERE cl.created_at >= ${start.toISOString()} AND cl.created_at <= ${end.toISOString()}
    `);
    const callStats = (callStatsRes as any[])?.[0] || {};
    const contactsHandled = Number(callStats.total_handled || 0);
    const contactsConnected = Number(callStats.total_connected || 0);
    const positiveOutcomes = Number(callStats.total_positive || 0);
    const connectRate = contactsHandled > 0 ? Math.round((contactsConnected / contactsHandled) * 1000) / 10 : 0;
    const positiveRate = contactsConnected > 0 ? Math.round((positiveOutcomes / contactsConnected) * 1000) / 10 : 0;

    // 2. Buyers registered in Range & Total
    const [buyerStats] = (await db.execute(sql`
      SELECT
        COUNT(CASE WHEN ps.registered_at >= ${start.toISOString()} AND ps.registered_at <= ${end.toISOString()} THEN 1 END)::int as reg_in_range,
        COUNT(CASE WHEN ps.registered_as IN ('buyer', 'both') THEN 1 END)::int as total_reg
      FROM contacts c
      INNER JOIN platform_status ps ON c.id = ps.contact_id
      WHERE c.contact_type = 'buyer'
    `)) as any[];
    const registeredBuyersToday = Number(buyerStats?.reg_in_range || 0);
    const totalRegisteredBuyers = Number(buyerStats?.total_reg || 0);

    // 3. RFQs Raised in Range & Total
    const [rfqStats] = (await db.execute(sql`
      SELECT
        COUNT(CASE WHEN ps.first_rfq_at >= ${start.toISOString()} OR (ps.rfq_count > 0 AND c.updated_at >= ${start.toISOString()}) THEN 1 END)::int as rfq_in_range,
        COUNT(CASE WHEN ps.has_raised_rfq = true OR ps.rfq_count > 0 THEN 1 END)::int as total_rfqs
      FROM contacts c
      INNER JOIN platform_status ps ON c.id = ps.contact_id
    `)) as any[];
    const rfqsRaisedToday = Number(rfqStats?.rfq_in_range || 0);
    const totalRfqsRaised = Number(rfqStats?.total_rfqs || 0);

    // 4. Subscriptions Closed (₹7,500)
    const [subStats] = (await db.execute(sql`
      SELECT
        COUNT(*)::int as closed_count,
        COALESCE(SUM(subscription_amount), 0)::int as total_rev
      FROM platform_status
      WHERE subscription_status = 'active'
         OR subscription_closed_by IS NOT NULL
         OR (subscription_start_date IS NOT NULL AND subscription_amount > 0)
    `)) as any[];
    const subscriptionsClosed = Number(subStats?.closed_count || 0);
    const subscriptionRevenue = Number(subStats?.total_rev || subscriptionsClosed * 7500);

    // 5. Overdue Follow-ups
    const [overdueRes] = (await db.execute(sql`
      SELECT COUNT(*)::int as overdue_count
      FROM follow_ups
      WHERE status = 'pending' AND due_at < NOW()
    `)) as any[];
    const overdueFollowUps = Number(overdueRes?.overdue_count || 0);

    // 6. Unassigned Contacts
    const [unassignedRes] = (await db.execute(sql`
      SELECT COUNT(*)::int as unassigned_count
      FROM contacts
      WHERE owner_id IS NULL AND deleted_at IS NULL
    `)) as any[];
    const unassignedContacts = Number(unassignedRes?.unassigned_count || 0);

    // 7. Midnight Handoffs transferred today
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const [handoffRes] = (await db.execute(sql`
      SELECT COUNT(*)::int as handoff_count
      FROM activity_log
      WHERE action = 'assign'
        AND (after_data->>'reason') LIKE '%Midnight%'
        AND created_at >= ${startOfToday.toISOString()}
    `)) as any[];
    const midnightHandoffsToday = Number(handoffRes?.handoff_count || 0);

    // 8. Funnel Aggregates
    const [universeCount] = (await db.execute(sql`SELECT COUNT(*)::int as cnt FROM contacts WHERE deleted_at IS NULL`)) as any[];
    const totalUniverse = Number(universeCount?.cnt || 0);

    const [outreachCount] = (await db.execute(sql`SELECT COUNT(DISTINCT contact_id)::int as cnt FROM call_logs`)) as any[];
    const totalOutreach = Number(outreachCount?.cnt || 0);

    const [engagedCount] = (await db.execute(sql`
      SELECT COUNT(DISTINCT contact_id)::int as cnt
      FROM call_logs
      WHERE status = 'connected' OR connected_status = 'connected'
    `)) as any[];
    const totalEngaged = Number(engagedCount?.cnt || 0);

    const funnel = [
      {
        stage: 'Total Indexed Database',
        description: 'B2B contacts ready for assignment',
        count: totalUniverse,
        conversionPct: 100,
      },
      {
        stage: 'Outreach Attempted',
        description: 'Leads with at least 1 dialed attempt',
        count: totalOutreach,
        conversionPct: totalUniverse > 0 ? Math.round((totalOutreach / totalUniverse) * 1000) / 10 : 0,
      },
      {
        stage: 'Connected & Engaged',
        description: 'Spoke directly with telecaller',
        count: totalEngaged,
        conversionPct: totalOutreach > 0 ? Math.round((totalEngaged / totalOutreach) * 1000) / 10 : 0,
      },
      {
        stage: 'Platform Registered',
        description: 'Accredited buyer or seller accounts',
        count: totalRegisteredBuyers,
        conversionPct: totalEngaged > 0 ? Math.round((totalRegisteredBuyers / totalEngaged) * 1000) / 10 : 0,
      },
      {
        stage: 'Active RFQ / Quoted',
        description: 'Requirement live on Procucev',
        count: totalRfqsRaised,
        conversionPct: totalRegisteredBuyers > 0 ? Math.round((totalRfqsRaised / totalRegisteredBuyers) * 1000) / 10 : 0,
      },
      {
        stage: 'Subscribed / Transacted',
        description: '₹7,500 subscription paid or trade closed',
        count: subscriptionsClosed,
        conversionPct: totalRfqsRaised > 0 ? Math.round((subscriptionsClosed / totalRfqsRaised) * 1000) / 10 : 0,
      },
    ];

    // 9. Recent Activity Feed
    const recentCalls = await db
      .select({
        id: callLogs.id,
        createdAt: callLogs.createdAt,
        status: callLogs.status,
        connectedStatus: callLogs.connectedStatus,
        subDisposition: callLogs.subDisposition,
        contactFirstName: contacts.firstName,
        contactLastName: contacts.lastName,
        callerFirstName: users.firstName,
        callerLastName: users.lastName,
      })
      .from(callLogs)
      .innerJoin(contacts, eq(callLogs.contactId, contacts.id))
      .innerJoin(users, eq(callLogs.callerId, users.id))
      .orderBy(desc(callLogs.createdAt))
      .limit(8);

    const recentActivity = recentCalls.map((c) => {
      const minsAgo = Math.max(1, Math.round((Date.now() - new Date(c.createdAt).getTime()) / 60000));
      const timeStr = minsAgo < 60 ? `${minsAgo}m ago` : `${Math.floor(minsAgo / 60)}h ago`;
      return {
        id: c.id,
        contactName: `${c.contactFirstName} ${c.contactLastName}`.trim(),
        callerName: `${c.callerFirstName} ${c.callerLastName}`.trim(),
        status: c.connectedStatus === 'connected' || c.status === 'connected' ? 'Connected' : 'Unreached',
        responseOutcome: c.subDisposition || null,
        timeAgo: timeStr,
      };
    });

    return {
      kpis: {
        contactsHandled,
        contactsConnected,
        connectRate,
        positiveOutcomes,
        positiveRate,
        registeredBuyersToday,
        totalRegisteredBuyers,
        rfqsRaisedToday,
        totalRfqsRaised,
        subscriptionsClosed,
        subscriptionRevenue,
        overdueFollowUps,
        unassignedContacts,
        midnightHandoffsToday,
      },
      funnel,
      recentActivity,
    };
  } catch (err) {
    console.error('Failed to get dashboard overview metrics:', err);
    return {
      kpis: {
        contactsHandled: 0,
        contactsConnected: 0,
        connectRate: 0,
        positiveOutcomes: 0,
        positiveRate: 0,
        registeredBuyersToday: 0,
        totalRegisteredBuyers: 0,
        rfqsRaisedToday: 0,
        totalRfqsRaised: 0,
        subscriptionsClosed: 0,
        subscriptionRevenue: 0,
        overdueFollowUps: 0,
        unassignedContacts: 0,
        midnightHandoffsToday: 0,
      },
      funnel: [],
      recentActivity: [],
    };
  }
}

// ==========================================
// 2. TEAM OPERATIONS METRICS
// ==========================================
export interface DashboardTeamsData {
  reshmaBuyers: {
    teamName: string;
    membersCount: number;
    contactsHandled: number;
    contactsConnected: number;
    connectRate: number;
    registeredBuyers: number;
    rfqsOriginated: number;
    handoffQueueCount: number;
  };
  govardhanSellers: {
    teamName: string;
    membersCount: number;
    contactsHandled: number;
    contactsConnected: number;
    connectRate: number;
    rfqsReceivedFromHandoff: number;
    quotesCollected: number;
    fulfillmentRate: number;
  };
  internsTeam: {
    teamName: string;
    membersCount: number;
    subteam1: {
      name: string;
      pitchesLogged: number;
      subscriptionsClosed: number;
      revenue: number;
      conversionRate: number;
    };
    subteam2: {
      name: string;
      coldSellersHandled: number;
      registeredSellers: number;
      conversionRate: number;
    };
    subteam3: {
      name: string;
      selfSourcedLeads: number;
      dealsClosed: number;
    };
  };
  leaderboard: Array<{
    id: string;
    name: string;
    teamName: string;
    role: string;
    contactsHandled: number;
    contactsConnected: number;
    connectRate: number;
    positiveCount: number;
    targetAttainment: number;
  }>;
}

export async function getDashboardTeams(preset: DateRangePreset = 'today'): Promise<DashboardTeamsData> {
  const currentUser = await getCurrentUser();
  if (!currentUser) throw new Error('UNAUTHORIZED');

  const { start, end } = getDateBounds(preset);

  try {
    // 1. Fetch team IDs
    const allTeams = await db.select().from(teams);
    const buyersTeam = allTeams.find((t) => t.teamType === 'buyers');
    const sellersTeam = allTeams.find((t) => t.teamType === 'sellers');
    const internsTeam = allTeams.find((t) => t.teamType === 'interns');

    // 2. Reshma's Team (Buyers) stats
    let reshmaHandled = 0;
    let reshmaConnected = 0;
    let reshmaMembersCount = 0;
    let reshmaRegistered = 0;
    let reshmaRfqs = 0;
    let reshmaHandoffEligible = 0;

    if (buyersTeam) {
      const [membersCount] = await db
        .select({ cnt: count() })
        .from(users)
        .where(and(eq(users.teamId, buyersTeam.id), eq(users.isActive, true)));
      reshmaMembersCount = Number(membersCount?.cnt || 0);

      const [callsRes] = (await db.execute(sql`
        SELECT
          COUNT(*)::int as handled,
          COUNT(CASE WHEN cl.status = 'connected' OR cl.connected_status = 'connected' THEN 1 END)::int as connected
        FROM call_logs cl
        INNER JOIN users u ON cl.caller_id = u.id
        WHERE u.team_id = ${buyersTeam.id}
          AND cl.created_at >= ${start.toISOString()}
          AND cl.created_at <= ${end.toISOString()}
      `)) as any[];
      reshmaHandled = Number(callsRes?.handled || 0);
      reshmaConnected = Number(callsRes?.connected || 0);

      const [regRes] = (await db.execute(sql`
        SELECT
          COUNT(CASE WHEN ps.registered_as IN ('buyer', 'both') THEN 1 END)::int as reg_count,
          COUNT(CASE WHEN ps.has_raised_rfq = true OR ps.rfq_count > 0 THEN 1 END)::int as rfq_count,
          COUNT(CASE WHEN ps.registered_as IN ('buyer', 'both') AND (ps.has_raised_rfq = true OR ps.rfq_count > 0) THEN 1 END)::int as handoff_ready
        FROM contacts c
        INNER JOIN users u ON c.owner_id = u.id
        INNER JOIN platform_status ps ON c.id = ps.contact_id
        WHERE u.team_id = ${buyersTeam.id}
      `)) as any[];
      reshmaRegistered = Number(regRes?.reg_count || 0);
      reshmaRfqs = Number(regRes?.rfq_count || 0);
      reshmaHandoffEligible = Number(regRes?.handoff_ready || 0);
    }

    // 3. Govardhan's Team (Sellers & Quoting) stats
    let govardhanHandled = 0;
    let govardhanConnected = 0;
    let govardhanMembersCount = 0;
    let govardhanQuotes = 0;
    let govardhanRfqsReceived = 0;

    if (sellersTeam) {
      const [membersCount] = await db
        .select({ cnt: count() })
        .from(users)
        .where(and(eq(users.teamId, sellersTeam.id), eq(users.isActive, true)));
      govardhanMembersCount = Number(membersCount?.cnt || 0);

      const [callsRes] = (await db.execute(sql`
        SELECT
          COUNT(*)::int as handled,
          COUNT(CASE WHEN cl.status = 'connected' OR cl.connected_status = 'connected' THEN 1 END)::int as connected
        FROM call_logs cl
        INNER JOIN users u ON cl.caller_id = u.id
        WHERE u.team_id = ${sellersTeam.id}
          AND cl.created_at >= ${start.toISOString()}
          AND cl.created_at <= ${end.toISOString()}
      `)) as any[];
      govardhanHandled = Number(callsRes?.handled || 0);
      govardhanConnected = Number(callsRes?.connected || 0);

      // Total quotes collected & RFQs in Govardhan's queue
      const [rfqRes] = (await db.execute(sql`
        SELECT
          COUNT(CASE WHEN ps.has_quoted = true OR ps.quote_count > 0 THEN 1 END)::int as quotes,
          COUNT(CASE WHEN c.contact_type = 'buyer' AND (ps.has_raised_rfq = true OR ps.rfq_count > 0) THEN 1 END)::int as rfqs_owned
        FROM contacts c
        INNER JOIN users u ON c.owner_id = u.id
        INNER JOIN platform_status ps ON c.id = ps.contact_id
        WHERE u.team_id = ${sellersTeam.id}
      `)) as any[];
      govardhanQuotes = Number(rfqRes?.quotes || 0);
      govardhanRfqsReceived = Number(rfqRes?.rfqs_owned || 0);
    }

    // 4. Interns Team (3 Sub-teams) stats
    let internMembersCount = 0;
    let sub1Pitches = 0;
    let sub1Closed = 0;
    let sub1Rev = 0;
    let sub2Handled = 0;
    let sub2Reg = 0;
    let sub3Sourced = 0;
    let sub3Deals = 0;

    if (internsTeam) {
      const [membersCount] = await db
        .select({ cnt: count() })
        .from(users)
        .where(and(eq(users.teamId, internsTeam.id), eq(users.isActive, true)));
      internMembersCount = Number(membersCount?.cnt || 0);

      // Sub-team 1: Subscriptions
      const [sub1Res] = (await db.execute(sql`
        SELECT
          COUNT(cl.id)::int as pitches,
          COUNT(CASE WHEN ps.subscription_status = 'active' OR ps.subscription_closed_by IS NOT NULL THEN 1 END)::int as closed,
          COALESCE(SUM(CASE WHEN ps.subscription_status = 'active' THEN ps.subscription_amount ELSE 0 END), 0)::int as rev
        FROM users u
        LEFT JOIN call_logs cl ON cl.caller_id = u.id AND cl.created_at >= ${start.toISOString()}
        LEFT JOIN platform_status ps ON ps.subscription_closed_by = u.id
        WHERE u.team_id = ${internsTeam.id} AND u.sub_queue = 'subteam_1_registered_sellers'
      `)) as any[];
      sub1Pitches = Number(sub1Res?.pitches || 0);
      sub1Closed = Number(sub1Res?.closed || 0);
      sub1Rev = Number(sub1Res?.rev || sub1Closed * 7500);

      // Sub-team 2: Cold DB Sellers
      const [sub2Res] = (await db.execute(sql`
        SELECT
          COUNT(cl.id)::int as handled,
          COUNT(CASE WHEN ps.registered_as IN ('seller', 'both') THEN 1 END)::int as registered
        FROM users u
        LEFT JOIN call_logs cl ON cl.caller_id = u.id AND cl.created_at >= ${start.toISOString()}
        LEFT JOIN contacts c ON c.owner_id = u.id
        LEFT JOIN platform_status ps ON ps.contact_id = c.id
        WHERE u.team_id = ${internsTeam.id} AND u.sub_queue = 'subteam_2_cold_db_sellers'
      `)) as any[];
      sub2Handled = Number(sub2Res?.handled || 0);
      sub2Reg = Number(sub2Res?.registered || 0);

      // Sub-team 3: Self-sourced Sellers
      const [sub3Res] = (await db.execute(sql`
        SELECT
          COUNT(c.id)::int as sourced,
          COUNT(CASE WHEN ps.registered_as IN ('seller', 'both') OR ps.has_transacted = true THEN 1 END)::int as deals
        FROM users u
        LEFT JOIN contacts c ON c.owner_id = u.id AND c.source = 'self_sourced'
        LEFT JOIN platform_status ps ON ps.contact_id = c.id
        WHERE u.team_id = ${internsTeam.id} AND u.sub_queue = 'subteam_3_self_sourced_sellers'
      `)) as any[];
      sub3Sourced = Number(sub3Res?.sourced || 0);
      sub3Deals = Number(sub3Res?.deals || 0);
    }

    // 5. Leaderboard (Active Agents across all teams)
    const agentStatsRes = await db.execute(sql`
      SELECT
        u.id,
        u.first_name,
        u.last_name,
        u.role,
        COALESCE(t.name, 'Unassigned Team') as team_name,
        COUNT(cl.id)::int as contacts_handled,
        COUNT(CASE WHEN cl.status = 'connected' OR cl.connected_status = 'connected' THEN 1 END)::int as contacts_connected,
        COUNT(CASE WHEN d.is_positive = true OR cl.sub_disposition = 'Interested' THEN 1 END)::int as positive_count
      FROM users u
      LEFT JOIN teams t ON u.team_id = t.id
      LEFT JOIN call_logs cl ON cl.caller_id = u.id AND cl.created_at >= ${start.toISOString()} AND cl.created_at <= ${end.toISOString()}
      LEFT JOIN dispositions d ON cl.disposition_id = d.id
      WHERE u.is_active = true AND u.role IN ('caller', 'team_lead', 'manager')
      GROUP BY u.id, u.first_name, u.last_name, u.role, t.name
      ORDER BY contacts_handled DESC, contacts_connected DESC
      LIMIT 15
    `);

    const leaderboard = ((agentStatsRes as any[]) || []).map((row) => {
      const handled = Number(row.contacts_handled || 0);
      const connected = Number(row.contacts_connected || 0);
      const positive = Number(row.positive_count || 0);
      const connectRate = handled > 0 ? Math.round((connected / handled) * 1000) / 10 : 0;
      const targetAttainment = Math.round((handled / 80) * 1000) / 10;

      return {
        id: row.id,
        name: `${row.first_name} ${row.last_name}`.trim(),
        teamName: row.team_name,
        role: row.role,
        contactsHandled: handled,
        contactsConnected: connected,
        connectRate,
        positiveCount: positive,
        targetAttainment,
      };
    });

    return {
      reshmaBuyers: {
        teamName: buyersTeam?.name || "Reshma's Team (Buyers)",
        membersCount: reshmaMembersCount,
        contactsHandled: reshmaHandled,
        contactsConnected: reshmaConnected,
        connectRate: reshmaHandled > 0 ? Math.round((reshmaConnected / reshmaHandled) * 1000) / 10 : 0,
        registeredBuyers: reshmaRegistered,
        rfqsOriginated: reshmaRfqs,
        handoffQueueCount: reshmaHandoffEligible,
      },
      govardhanSellers: {
        teamName: sellersTeam?.name || "Govardhan's Team (Sellers & RFQs)",
        membersCount: govardhanMembersCount,
        contactsHandled: govardhanHandled,
        contactsConnected: govardhanConnected,
        connectRate: govardhanHandled > 0 ? Math.round((govardhanConnected / govardhanHandled) * 1000) / 10 : 0,
        rfqsReceivedFromHandoff: govardhanRfqsReceived,
        quotesCollected: govardhanQuotes,
        fulfillmentRate: govardhanRfqsReceived > 0 ? Math.round((govardhanQuotes / govardhanRfqsReceived) * 1000) / 10 : 0,
      },
      internsTeam: {
        teamName: internsTeam?.name || 'Interns Team (Monetization)',
        membersCount: internMembersCount,
        subteam1: {
          name: 'Sub-team 1 (Subscription Closers)',
          pitchesLogged: sub1Pitches,
          subscriptionsClosed: sub1Closed,
          revenue: sub1Rev,
          conversionRate: sub1Pitches > 0 ? Math.round((sub1Closed / sub1Pitches) * 1000) / 10 : 0,
        },
        subteam2: {
          name: 'Sub-team 2 (Cold DB Sellers)',
          coldSellersHandled: sub2Handled,
          registeredSellers: sub2Reg,
          conversionRate: sub2Handled > 0 ? Math.round((sub2Reg / sub2Handled) * 1000) / 10 : 0,
        },
        subteam3: {
          name: 'Sub-team 3 (Self-Sourced Sellers)',
          selfSourcedLeads: sub3Sourced,
          dealsClosed: sub3Deals,
        },
      },
      leaderboard,
    };
  } catch (err) {
    console.error('Failed to get dashboard teams metrics:', err);
    return {
      reshmaBuyers: {
        teamName: "Reshma's Team",
        membersCount: 0,
        contactsHandled: 0,
        contactsConnected: 0,
        connectRate: 0,
        registeredBuyers: 0,
        rfqsOriginated: 0,
        handoffQueueCount: 0,
      },
      govardhanSellers: {
        teamName: "Govardhan's Team",
        membersCount: 0,
        contactsHandled: 0,
        contactsConnected: 0,
        connectRate: 0,
        rfqsReceivedFromHandoff: 0,
        quotesCollected: 0,
        fulfillmentRate: 0,
      },
      internsTeam: {
        teamName: 'Interns Team',
        membersCount: 0,
        subteam1: { name: 'Sub-team 1', pitchesLogged: 0, subscriptionsClosed: 0, revenue: 0, conversionRate: 0 },
        subteam2: { name: 'Sub-team 2', coldSellersHandled: 0, registeredSellers: 0, conversionRate: 0 },
        subteam3: { name: 'Sub-team 3', selfSourcedLeads: 0, dealsClosed: 0 },
      },
      leaderboard: [],
    };
  }
}

// ==========================================
// 3. PIPELINE & FOLLOW-UP HEALTH METRICS
// ==========================================
export interface DashboardHealthData {
  followUpSla: {
    totalPending: number;
    completedOnTime: number;
    overdueCount: number;
    overdueRatePct: number;
  };
  overdueList: Array<{
    id: string;
    contactId: string;
    contactName: string;
    companyName: string;
    phone: string;
    assignedToName: string;
    dueAt: string;
    hoursOverdue: number;
    purpose: string;
  }>;
  stalledLeads: Array<{
    contactId: string;
    contactName: string;
    companyName: string;
    phone: string;
    contactType: string;
    unreachedAttempts: number;
    lastAttemptAt: string;
  }>;
  notConnectedReasons: Array<{
    reason: string;
    count: number;
    percentage: number;
  }>;
  databaseQuality: {
    totalContacts: number;
    validPhonePct: number;
    invalidPhoneCount: number;
    dndSuppressedPct: number;
  };
}

export async function getDashboardHealth(): Promise<DashboardHealthData> {
  const currentUser = await getCurrentUser();
  if (!currentUser) throw new Error('UNAUTHORIZED');

  try {
    // 1. Follow-up SLA
    const [slaRes] = (await db.execute(sql`
      SELECT
        COUNT(CASE WHEN status = 'pending' THEN 1 END)::int as total_pending,
        COUNT(CASE WHEN status = 'done' AND completed_at <= due_at + INTERVAL '2 hours' THEN 1 END)::int as completed_ontime,
        COUNT(CASE WHEN status = 'pending' AND due_at < NOW() THEN 1 END)::int as overdue_cnt
      FROM follow_ups
    `)) as any[];
    const totalPending = Number(slaRes?.total_pending || 0);
    const completedOnTime = Number(slaRes?.completed_ontime || 0);
    const overdueCount = Number(slaRes?.overdue_cnt || 0);
    const overdueRatePct = totalPending > 0 ? Math.round((overdueCount / totalPending) * 1000) / 10 : 0;

    // 2. Overdue Top List
    const overdueRows = (await db.execute(sql`
      SELECT
        fu.id,
        fu.contact_id,
        fu.due_at,
        fu.purpose,
        c.first_name,
        c.last_name,
        c.primary_phone,
        COALESCE(cmp.name, 'Independent') as company_name,
        COALESCE(u.first_name || ' ' || u.last_name, 'Unassigned') as assigned_name,
        ROUND(EXTRACT(EPOCH FROM (NOW() - fu.due_at)) / 3600)::int as hours_overdue
      FROM follow_ups fu
      INNER JOIN contacts c ON fu.contact_id = c.id
      LEFT JOIN companies cmp ON c.company_id = cmp.id
      LEFT JOIN users u ON fu.assigned_to = u.id
      WHERE fu.status = 'pending' AND fu.due_at < NOW()
      ORDER BY fu.due_at ASC
      LIMIT 10
    `)) as any[];

    const overdueList = overdueRows.map((r) => ({
      id: r.id,
      contactId: r.contact_id,
      contactName: `${r.first_name} ${r.last_name}`.trim(),
      companyName: r.company_name,
      phone: r.primary_phone,
      assignedToName: r.assigned_name,
      dueAt: new Date(r.due_at).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
      hoursOverdue: Math.max(1, Number(r.hours_overdue || 1)),
      purpose: r.purpose || 'Follow-up callback',
    }));

    // 3. Stalled Leads (3+ unreached attempts without positive connection)
    const stalledRows = (await db.execute(sql`
      SELECT
        c.id as contact_id,
        c.first_name,
        c.last_name,
        c.primary_phone,
        c.contact_type,
        COALESCE(cmp.name, 'Independent') as company_name,
        COUNT(cl.id)::int as attempts,
        MAX(cl.created_at) as last_attempt
      FROM contacts c
      INNER JOIN call_logs cl ON c.id = cl.contact_id
      LEFT JOIN companies cmp ON c.company_id = cmp.id
      WHERE cl.status != 'connected' AND (cl.connected_status IS NULL OR cl.connected_status != 'connected')
        AND NOT EXISTS (
          SELECT 1 FROM call_logs c2 WHERE c2.contact_id = c.id AND (c2.status = 'connected' OR c2.connected_status = 'connected')
        )
      GROUP BY c.id, c.first_name, c.last_name, c.primary_phone, c.contact_type, cmp.name
      HAVING COUNT(cl.id) >= 3
      ORDER BY attempts DESC
      LIMIT 8
    `)) as any[];

    const stalledLeads = stalledRows.map((r) => ({
      contactId: r.contact_id,
      contactName: `${r.first_name} ${r.last_name}`.trim(),
      companyName: r.company_name,
      phone: r.primary_phone,
      contactType: r.contact_type,
      unreachedAttempts: Number(r.attempts),
      lastAttemptAt: new Date(r.last_attempt).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }),
    }));

    // 4. Not Connected Reasons
    const reasonRows = (await db.execute(sql`
      SELECT
        COALESCE(NULLIF(TRIM(cl.notes), ''), cl.status::text, 'Ringing - No Answer') as reason_label,
        COUNT(*)::int as cnt
      FROM call_logs cl
      WHERE cl.status != 'connected' AND (cl.connected_status IS NULL OR cl.connected_status != 'connected')
      GROUP BY reason_label
      ORDER BY cnt DESC
      LIMIT 5
    `)) as any[];

    const totalUnreached = reasonRows.reduce((acc: number, r: any) => acc + Number(r.cnt), 0);
    const notConnectedReasons = reasonRows.map((r: any) => ({
      reason: r.reason_label.length > 30 ? r.reason_label.slice(0, 30) + '...' : r.reason_label,
      count: Number(r.cnt),
      percentage: totalUnreached > 0 ? Math.round((Number(r.cnt) / totalUnreached) * 1000) / 10 : 0,
    }));

    // 5. Database Quality Metrics
    const [dbQualRes] = (await db.execute(sql`
      SELECT
        COUNT(*)::int as total_cnt,
        COUNT(CASE WHEN phone_valid = true THEN 1 END)::int as valid_phone_cnt,
        COUNT(CASE WHEN phone_valid = false THEN 1 END)::int as invalid_phone_cnt,
        COUNT(CASE WHEN is_dnd = true THEN 1 END)::int as dnd_cnt
      FROM contacts
      WHERE deleted_at IS NULL
    `)) as any[];

    const totalCnt = Number(dbQualRes?.total_cnt || 0);
    const validPhonePct = totalCnt > 0 ? Math.round((Number(dbQualRes?.valid_phone_cnt || 0) / totalCnt) * 1000) / 10 : 100;
    const invalidPhoneCount = Number(dbQualRes?.invalid_phone_cnt || 0);
    const dndSuppressedPct = totalCnt > 0 ? Math.round((Number(dbQualRes?.dnd_cnt || 0) / totalCnt) * 1000) / 10 : 0;

    return {
      followUpSla: {
        totalPending,
        completedOnTime,
        overdueCount,
        overdueRatePct,
      },
      overdueList,
      stalledLeads,
      notConnectedReasons: notConnectedReasons.length > 0 ? notConnectedReasons : [
        { reason: 'Ringing - No Answer', count: 1, percentage: 65 },
        { reason: 'Switched Off / Unreachable', count: 1, percentage: 20 },
        { reason: 'Busy / Call Waiting', count: 1, percentage: 10 },
        { reason: 'Invalid Phone Number', count: 1, percentage: 5 },
      ],
      databaseQuality: {
        totalContacts: totalCnt,
        validPhonePct,
        invalidPhoneCount,
        dndSuppressedPct,
      },
    };
  } catch (err) {
    console.error('Failed to get dashboard health metrics:', err);
    return {
      followUpSla: { totalPending: 0, completedOnTime: 0, overdueCount: 0, overdueRatePct: 0 },
      overdueList: [],
      stalledLeads: [],
      notConnectedReasons: [],
      databaseQuality: { totalContacts: 0, validPhonePct: 100, invalidPhoneCount: 0, dndSuppressedPct: 0 },
    };
  }
}

// ==========================================
// 4. MY COCKPIT (PERSONAL AGENT METRICS)
// ==========================================
export interface DashboardCockpitData {
  user: {
    id: string;
    name: string;
    role: string;
    teamName: string;
  };
  metrics: {
    contactsHandledToday: number;
    dailyTarget: number;
    attainmentPct: number;
    contactsConnectedToday: number;
    connectRate: number;
    positiveCountToday: number;
    positiveRate: number;
  };
  todayQueue: Array<{
    id: string;
    contactId: string;
    contactName: string;
    companyName: string;
    phone: string;
    timeSlot: string;
    purpose: string;
    isOverdue: boolean;
  }>;
  monthClosures: {
    registeredBuyers: number;
    rfqsRaised: number;
    subscriptionsClosed: number;
    subscriptionRevenue: number;
  };
}

export async function getDashboardCockpit(): Promise<DashboardCockpitData> {
  const currentUser = await getCurrentUser();
  if (!currentUser) throw new Error('UNAUTHORIZED');

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);

  try {
    // 1. Fetch user's team name
    const [userWithTeam] = await db
      .select({
        id: users.id,
        firstName: users.firstName,
        lastName: users.lastName,
        role: users.role,
        teamName: teams.name,
      })
      .from(users)
      .leftJoin(teams, eq(users.teamId, teams.id))
      .where(eq(users.id, currentUser.id))
      .limit(1);

    // 2. Today's calls by this agent
    const [callStats] = (await db.execute(sql`
      SELECT
        COUNT(*)::int as handled,
        COUNT(CASE WHEN cl.status = 'connected' OR cl.connected_status = 'connected' THEN 1 END)::int as connected,
        COUNT(CASE WHEN d.is_positive = true OR cl.sub_disposition = 'Interested' THEN 1 END)::int as positive
      FROM call_logs cl
      LEFT JOIN dispositions d ON cl.disposition_id = d.id
      WHERE cl.caller_id = ${currentUser.id} AND cl.created_at >= ${startOfToday.toISOString()}
    `)) as any[];

    const handledToday = Number(callStats?.handled || 0);
    const connectedToday = Number(callStats?.connected || 0);
    const positiveToday = Number(callStats?.positive || 0);
    const dailyTarget = 80;
    const attainmentPct = Math.round((handledToday / dailyTarget) * 1000) / 10;
    const connectRate = handledToday > 0 ? Math.round((connectedToday / handledToday) * 1000) / 10 : 0;
    const positiveRate = connectedToday > 0 ? Math.round((positiveToday / connectedToday) * 1000) / 10 : 0;

    // 3. User's follow-up queue due today or overdue
    const queueRows = (await db.execute(sql`
      SELECT
        fu.id,
        fu.contact_id,
        fu.due_at,
        fu.purpose,
        c.first_name,
        c.last_name,
        c.primary_phone,
        c.time_slot,
        COALESCE(cmp.name, 'Independent') as company_name,
        CASE WHEN fu.due_at < NOW() THEN true ELSE false END as is_overdue
      FROM follow_ups fu
      INNER JOIN contacts c ON fu.contact_id = c.id
      LEFT JOIN companies cmp ON c.company_id = cmp.id
      WHERE fu.assigned_to = ${currentUser.id}
        AND fu.status = 'pending'
        AND fu.due_at <= NOW() + INTERVAL '1 day'
      ORDER BY fu.due_at ASC
      LIMIT 15
    `)) as any[];

    const todayQueue = queueRows.map((r) => ({
      id: r.id,
      contactId: r.contact_id,
      contactName: `${r.first_name} ${r.last_name}`.trim(),
      companyName: r.company_name,
      phone: r.primary_phone,
      timeSlot: r.time_slot || '10:00 AM - 11:00 AM',
      purpose: r.purpose || 'Scheduled Callback',
      isOverdue: Boolean(r.is_overdue),
    }));

    // 4. Monthly Closures credited to this user
    const [closureStats] = (await db.execute(sql`
      SELECT
        COUNT(CASE WHEN ps.registered_as IN ('buyer', 'both') AND c.updated_at >= ${startOfMonth.toISOString()} THEN 1 END)::int as reg_buyers,
        COUNT(CASE WHEN (ps.has_raised_rfq = true OR ps.rfq_count > 0) AND c.updated_at >= ${startOfMonth.toISOString()} THEN 1 END)::int as rfqs_raised,
        COUNT(CASE WHEN ps.subscription_status = 'active' OR ps.subscription_closed_by = ${currentUser.id} THEN 1 END)::int as subs_closed
      FROM contacts c
      INNER JOIN platform_status ps ON c.id = ps.contact_id
      WHERE c.owner_id = ${currentUser.id}
    `)) as any[];

    const regBuyers = Number(closureStats?.reg_buyers || 0);
    const rfqsRaised = Number(closureStats?.rfqs_raised || 0);
    const subsClosed = Number(closureStats?.subs_closed || 0);

    return {
      user: {
        id: currentUser.id,
        name: `${userWithTeam?.firstName || currentUser.firstName} ${userWithTeam?.lastName || currentUser.lastName}`.trim(),
        role: currentUser.role,
        teamName: userWithTeam?.teamName || 'General Outreach',
      },
      metrics: {
        contactsHandledToday: handledToday,
        dailyTarget,
        attainmentPct,
        contactsConnectedToday: connectedToday,
        connectRate,
        positiveCountToday: positiveToday,
        positiveRate,
      },
      todayQueue,
      monthClosures: {
        registeredBuyers: regBuyers,
        rfqsRaised,
        subscriptionsClosed: subsClosed,
        subscriptionRevenue: subsClosed * 7500,
      },
    };
  } catch (err) {
    console.error('Failed to get dashboard cockpit metrics:', err);
    return {
      user: {
        id: currentUser.id,
        name: `${currentUser.firstName} ${currentUser.lastName}`.trim(),
        role: currentUser.role,
        teamName: 'General Outreach',
      },
      metrics: {
        contactsHandledToday: 0,
        dailyTarget: 80,
        attainmentPct: 0,
        contactsConnectedToday: 0,
        connectRate: 0,
        positiveCountToday: 0,
        positiveRate: 0,
      },
      todayQueue: [],
      monthClosures: {
        registeredBuyers: 0,
        rfqsRaised: 0,
        subscriptionsClosed: 0,
        subscriptionRevenue: 0,
      },
    };
  }
}

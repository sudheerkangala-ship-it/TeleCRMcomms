'use server';

import { getCurrentUser } from '@/lib/auth/session';
import { db } from '@/db';
import { callLogs, contacts, companies, users, messages, dispositions, platformStatus } from '@/db/schema';
import { eq, and, sql, desc, count, gte } from 'drizzle-orm';

export interface AgentProductivityItem {
  id: string;
  name: string;
  callsMade: number;
  callsConnected: number;
  connectRate: number; // %
  positiveCount: number;
  positiveRate: number; // %
  talkTimeMinutes: number;
  avgTalkTimeSeconds: number;
  dailyTarget: number;
  targetAttainment: number; // %
}

export interface CallerProductivityReport {
  summary: {
    totalCallsToday: number;
    totalConnected: number;
    teamConnectRate: number;
    totalPositive: number;
    teamPositiveRate: number;
    totalTalkTimeHours: number;
    avgTalkTimeSeconds: number;
    dailyTargetTeam: number;
    teamAttainment: number;
  };
  leaderboard: AgentProductivityItem[];
}

export interface FunnelStageItem {
  stage: string;
  description: string;
  count: number;
  percentageOfTop: number; // % of stage 1
  conversionFromPrevious: number; // % of previous stage
  dropOffCount: number;
  dropOffRate: number; // %
}

export interface ChannelMetricsItem {
  channel: string;
  label: string;
  dispatched: number;
  deliveredOrConnected: number;
  successRate: number; // %
  responsesOrPositive: number;
  responseRate: number; // %
  unitCost: string;
  totalSpend: string;
  costPerPositive: string;
}

export interface DatabaseHealthReport {
  summary: {
    totalContacts: number;
    totalCompanies: number;
    phoneValidRate: number; // %
    emailFillRate: number; // %
    dndSuppressedRate: number; // %
    freshContacts30d: number;
  };
  stateDistribution: Array<{ state: string; count: number; percentage: number }>;
  industryDistribution: Array<{ industry: string; count: number; percentage: number }>;
}

export async function getCallerProductivityReport(): Promise<CallerProductivityReport> {
  const currentUser = await getCurrentUser();
  if (!currentUser) throw new Error('UNAUTHORIZED');

  try {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    // Fetch active team members who can be callers/agents
    const activeUsers = await db
      .select({
        id: users.id,
        firstName: users.firstName,
        lastName: users.lastName,
        role: users.role,
      })
      .from(users)
      .where(eq(users.isActive, true));

    // Fetch calls made today with disposition info
    const todayCalls = await db
      .select({
        id: callLogs.id,
        callerId: callLogs.callerId,
        status: callLogs.status,
        talkTimeSeconds: callLogs.talkTimeSeconds,
        isPositive: dispositions.isPositive,
      })
      .from(callLogs)
      .leftJoin(dispositions, eq(callLogs.dispositionId, dispositions.id))
      .where(gte(callLogs.createdAt, startOfToday));

    const callsByCaller: Record<string, typeof todayCalls> = {};
    for (const call of todayCalls) {
      if (!callsByCaller[call.callerId]) {
        callsByCaller[call.callerId] = [];
      }
      callsByCaller[call.callerId].push(call);
    }

    const agents: AgentProductivityItem[] = activeUsers.map((u) => {
      const userCalls = callsByCaller[u.id] || [];
      const callsMade = userCalls.length;
      const connectedCalls = userCalls.filter((c) => c.status === 'connected');
      const callsConnected = connectedCalls.length;
      const connectRate = callsMade > 0 ? Math.round((callsConnected / callsMade) * 1000) / 10 : 0;

      const positiveCount = userCalls.filter((c) => Boolean(c.isPositive)).length;
      const positiveRate = callsConnected > 0 ? Math.round((positiveCount / callsConnected) * 1000) / 10 : 0;

      const totalTalkSecs = userCalls.reduce((acc, c) => acc + (c.talkTimeSeconds || 0), 0);
      const talkTimeMinutes = Math.round(totalTalkSecs / 60);
      const avgTalkTimeSeconds = callsConnected > 0 ? Math.round(totalTalkSecs / callsConnected) : 0;
      const dailyTarget = 80;
      const targetAttainment = Math.round((callsMade / dailyTarget) * 1000) / 10;

      return {
        id: u.id,
        name: `${u.firstName} ${u.lastName}`.trim(),
        callsMade,
        callsConnected,
        connectRate,
        positiveCount,
        positiveRate,
        talkTimeMinutes,
        avgTalkTimeSeconds,
        dailyTarget,
        targetAttainment,
      };
    });

    agents.sort((a, b) => b.callsMade - a.callsMade);

    // Role scoping: Callers only see their own stats
    if (currentUser.role === 'caller') {
      const selfItem = agents.find((a) => a.id === currentUser.id) || {
        id: currentUser.id,
        name: `${currentUser.firstName} ${currentUser.lastName}`.trim(),
        callsMade: 0,
        callsConnected: 0,
        connectRate: 0,
        positiveCount: 0,
        positiveRate: 0,
        talkTimeMinutes: 0,
        avgTalkTimeSeconds: 0,
        dailyTarget: 80,
        targetAttainment: 0,
      };

      return {
        summary: {
          totalCallsToday: selfItem.callsMade,
          totalConnected: selfItem.callsConnected,
          teamConnectRate: selfItem.connectRate,
          totalPositive: selfItem.positiveCount,
          teamPositiveRate: selfItem.positiveRate,
          totalTalkTimeHours: Math.round((selfItem.talkTimeMinutes / 60) * 10) / 10,
          avgTalkTimeSeconds: selfItem.avgTalkTimeSeconds,
          dailyTargetTeam: 80,
          teamAttainment: selfItem.targetAttainment,
        },
        leaderboard: [selfItem],
      };
    }

    const totalCalls = agents.reduce((acc, a) => acc + a.callsMade, 0);
    const totalConnected = agents.reduce((acc, a) => acc + a.callsConnected, 0);
    const totalPositive = agents.reduce((acc, a) => acc + a.positiveCount, 0);
    const totalTalkMins = agents.reduce((acc, a) => acc + a.talkTimeMinutes, 0);
    const dailyTargetTeam = Math.max(80, agents.length * 80);

    return {
      summary: {
        totalCallsToday: totalCalls,
        totalConnected,
        teamConnectRate: totalCalls > 0 ? Math.round((totalConnected / totalCalls) * 1000) / 10 : 0,
        totalPositive,
        teamPositiveRate: totalConnected > 0 ? Math.round((totalPositive / totalConnected) * 1000) / 10 : 0,
        totalTalkTimeHours: Math.round((totalTalkMins / 60) * 10) / 10,
        avgTalkTimeSeconds: totalConnected > 0 ? Math.round((totalTalkMins * 60) / totalConnected) : 0,
        dailyTargetTeam,
        teamAttainment: Math.round((totalCalls / dailyTargetTeam) * 1000) / 10,
      },
      leaderboard: agents,
    };
  } catch (err) {
    console.error('DB query failed for caller productivity report:', err);
    return {
      summary: {
        totalCallsToday: 0,
        totalConnected: 0,
        teamConnectRate: 0,
        totalPositive: 0,
        teamPositiveRate: 0,
        totalTalkTimeHours: 0,
        avgTalkTimeSeconds: 0,
        dailyTargetTeam: 80,
        teamAttainment: 0,
      },
      leaderboard: [],
    };
  }
}

export async function getConversionFunnelReport(): Promise<{
  stages: FunnelStageItem[];
  overallConversionRate: number;
}> {
  const currentUser = await getCurrentUser();
  if (!currentUser) throw new Error('UNAUTHORIZED');

  try {
    // Stage 1: Total Contacts
    const [contactsCount] = await db.select({ val: count() }).from(contacts);
    const totalContacts = Number(contactsCount?.val || 0);

    // Stage 2: Outreach Attempted (Distinct contacts with at least 1 call or message)
    const contactedResult = await db.execute(sql`
      SELECT COUNT(DISTINCT c_id)::int as count FROM (
        SELECT contact_id as c_id FROM call_logs WHERE contact_id IS NOT NULL
        UNION
        SELECT contact_id as c_id FROM messages WHERE contact_id IS NOT NULL
      ) sub
    `);
    const outreachAttempted = Number((contactedResult as any)?.[0]?.count || 0);

    // Stage 3: Connected & Engaged (Connected call or delivered/read message)
    const engagedResult = await db.execute(sql`
      SELECT COUNT(DISTINCT c_id)::int as count FROM (
        SELECT contact_id as c_id FROM call_logs WHERE status = 'connected' AND contact_id IS NOT NULL
        UNION
        SELECT contact_id as c_id FROM messages WHERE status IN ('delivered', 'read') AND contact_id IS NOT NULL
      ) sub
    `);
    const connectedEngaged = Number((engagedResult as any)?.[0]?.count || 0);

    // Stage 4: Interested / Trade Lead (Positive disposition or qualified/lead stage or score)
    const interestedResult = await db.execute(sql`
      SELECT COUNT(DISTINCT c.id)::int as count
      FROM contacts c
      WHERE c.lifecycle_stage IN ('qualified', 'opportunity')
         OR c.lead_score > 0
         OR EXISTS (
           SELECT 1 FROM call_logs cl
           JOIN dispositions d ON cl.disposition_id = d.id
           WHERE cl.contact_id = c.id AND d.is_positive = true
         )
    `);
    const tradeLeads = Number((interestedResult as any)?.[0]?.count || 0);

    // Stage 5: Marketplace Onboarded (Customer lifecycle or registered on platform)
    const onboardedResult = await db.execute(sql`
      SELECT COUNT(DISTINCT c.id)::int as count
      FROM contacts c
      WHERE c.lifecycle_stage = 'customer'
         OR EXISTS (
           SELECT 1 FROM platform_status ps
           WHERE ps.contact_id = c.id AND ps.registered_as IN ('buyer', 'seller', 'both')
         )
    `);
    const onboarded = Number((onboardedResult as any)?.[0]?.count || 0);

    const rawStages = [
      {
        stage: 'Total Database Universe',
        description: 'Indexed Indian B2B buyers & sellers in Reach',
        count: totalContacts,
      },
      {
        stage: 'Outreach Attempted',
        description: 'Dispatched phone dials, SMS blasts, or WhatsApp messages',
        count: outreachAttempted,
      },
      {
        stage: 'Connected & Engaged',
        description: 'Spoke with telecaller or opened interactive digital catalog',
        count: connectedEngaged,
      },
      {
        stage: 'Interested / Trade Lead',
        description: 'Positive disposition logged, quotation/demo scheduled',
        count: tradeLeads,
      },
      {
        stage: 'Marketplace Onboarded',
        description: 'Accredited buyer or verified seller transacting on Procucev',
        count: onboarded,
      },
    ];

    // Enforce monotonic funnel hierarchy: subsequent stages cannot exceed earlier stages
    let runningCount = rawStages[0].count;
    for (let i = 0; i < rawStages.length; i++) {
      if (rawStages[i].count > runningCount) {
        rawStages[i].count = runningCount;
      } else {
        runningCount = rawStages[i].count;
      }
    }

    const topCount = rawStages[0].count;
    const stages: FunnelStageItem[] = rawStages.map((st, idx) => {
      const prevCount = idx === 0 ? st.count : rawStages[idx - 1].count;
      const dropOffCount = prevCount > st.count ? prevCount - st.count : 0;
      const dropOffRate = (idx === 0 || prevCount === 0) ? 0 : Math.round((dropOffCount / prevCount) * 1000) / 10;
      const conversionFromPrevious = (idx === 0 || prevCount === 0) ? (st.count > 0 ? 100 : 0) : Math.round((st.count / prevCount) * 1000) / 10;
      const percentageOfTop = topCount > 0 ? Math.round((st.count / topCount) * 1000) / 10 : 0;

      return {
        ...st,
        percentageOfTop,
        conversionFromPrevious,
        dropOffCount,
        dropOffRate,
      };
    });

    return {
      stages,
      overallConversionRate: topCount > 0 ? Math.round((rawStages[4].count / topCount) * 1000) / 10 : 0,
    };
  } catch (err) {
    console.error('DB query failed for funnel report:', err);
    return {
      stages: [],
      overallConversionRate: 0,
    };
  }
}

export async function getChannelPerformanceReport(): Promise<{
  channels: ChannelMetricsItem[];
  topChannelByRoi: string;
}> {
  const currentUser = await getCurrentUser();
  if (!currentUser) throw new Error('UNAUTHORIZED');

  try {
    const msgCounts = await db.execute(sql`
      SELECT
        channel,
        COUNT(*)::int as total,
        COUNT(CASE WHEN status IN ('delivered', 'read') THEN 1 END)::int as delivered,
        COUNT(CASE WHEN direction = 'inbound' OR status = 'read' THEN 1 END)::int as responses
      FROM messages
      GROUP BY channel
    `);

    const msgMap: Record<string, { total: number; delivered: number; responses: number }> = {};
    for (const row of (msgCounts as any[] || [])) {
      msgMap[row.channel] = {
        total: Number(row.total || 0),
        delivered: Number(row.delivered || 0),
        responses: Number(row.responses || 0),
      };
    }

    const callStatsResult = await db.execute(sql`
      SELECT
        COUNT(*)::int as total_calls,
        COUNT(CASE WHEN cl.status = 'connected' THEN 1 END)::int as connected,
        COUNT(CASE WHEN d.is_positive = true THEN 1 END)::int as positive_calls,
        COALESCE(SUM(cl.talk_time_seconds), 0)::int as total_talk_time
      FROM call_logs cl
      LEFT JOIN dispositions d ON cl.disposition_id = d.id
    `);
    const callStats = (callStatsResult as any)?.[0] || {};
    const totalCalls = Number(callStats.total_calls || 0);
    const connectedCalls = Number(callStats.connected || 0);
    const positiveCalls = Number(callStats.positive_calls || 0);
    const totalTalkSecs = Number(callStats.total_talk_time || 0);

    const wa = msgMap['whatsapp'] || { total: 0, delivered: 0, responses: 0 };
    const waSpend = wa.total * 0.48;
    const waCostPerPos = wa.responses > 0 ? `₹${(waSpend / wa.responses).toFixed(2)}` : '₹0.00';

    const callTalkMins = Math.ceil(totalTalkSecs / 60);
    const callCostPerPos = '₹0.00 (Corporate SIM)';

    const smsData = msgMap['sms'] || { total: 0, delivered: 0, responses: 0 };
    const smsSpend = smsData.total * 0.14;
    const smsCostPerPos = smsData.responses > 0 ? `₹${(smsSpend / smsData.responses).toFixed(2)}` : '₹0.00';

    const emailData = msgMap['email'] || { total: 0, delivered: 0, responses: 0 };
    const emailSpend = emailData.total * 0.02;
    const emailCostPerPos = emailData.responses > 0 ? `₹${(emailSpend / emailData.responses).toFixed(2)}` : '₹0.00';

    const channels: ChannelMetricsItem[] = [
      {
        channel: 'whatsapp',
        label: 'WhatsApp Business API',
        dispatched: wa.total,
        deliveredOrConnected: wa.delivered,
        successRate: wa.total > 0 ? Math.round((wa.delivered / wa.total) * 1000) / 10 : 100,
        responsesOrPositive: wa.responses,
        responseRate: wa.total > 0 ? Math.round((wa.responses / wa.total) * 1000) / 10 : 0,
        unitCost: '₹0.48',
        totalSpend: `₹${waSpend.toFixed(0)}`,
        costPerPositive: waCostPerPos,
      },
      {
        channel: 'call',
        label: 'Telecalling (Mobile / CUG SIM)',
        dispatched: totalCalls,
        deliveredOrConnected: connectedCalls,
        successRate: totalCalls > 0 ? Math.round((connectedCalls / totalCalls) * 1000) / 10 : 100,
        responsesOrPositive: positiveCalls,
        responseRate: totalCalls > 0 ? Math.round((positiveCalls / totalCalls) * 1000) / 10 : 0,
        unitCost: '₹0.00 (Corporate SIM)',
        totalSpend: '₹0.00',
        costPerPositive: callCostPerPos,
      },
      {
        channel: 'sms',
        label: 'India DLT SMS',
        dispatched: smsData.total,
        deliveredOrConnected: smsData.delivered,
        successRate: smsData.total > 0 ? Math.round((smsData.delivered / smsData.total) * 1000) / 10 : 100,
        responsesOrPositive: smsData.responses,
        responseRate: smsData.total > 0 ? Math.round((smsData.responses / smsData.total) * 1000) / 10 : 0,
        unitCost: '₹0.14',
        totalSpend: `₹${smsSpend.toFixed(0)}`,
        costPerPositive: smsCostPerPos,
      },
      {
        channel: 'email',
        label: 'Corporate Email',
        dispatched: emailData.total,
        deliveredOrConnected: emailData.delivered,
        successRate: emailData.total > 0 ? Math.round((emailData.delivered / emailData.total) * 1000) / 10 : 100,
        responsesOrPositive: emailData.responses,
        responseRate: emailData.total > 0 ? Math.round((emailData.responses / emailData.total) * 1000) / 10 : 0,
        unitCost: '₹0.02',
        totalSpend: `₹${emailSpend.toFixed(0)}`,
        costPerPositive: emailCostPerPos,
      },
    ];

    const sorted = [...channels].sort((a, b) => b.responsesOrPositive - a.responsesOrPositive);
    const topRoi = sorted[0]?.responsesOrPositive > 0
      ? `${sorted[0].label} (${sorted[0].responsesOrPositive} Positive Outcomes)`
      : 'Awaiting Channel Outreach';

    return {
      channels,
      topChannelByRoi: topRoi,
    };
  } catch (err) {
    console.error('DB query failed for channel performance report:', err);
    return {
      channels: [],
      topChannelByRoi: 'No data',
    };
  }
}

export async function getDatabaseHealthReport(): Promise<DatabaseHealthReport> {
  const currentUser = await getCurrentUser();
  if (!currentUser) throw new Error('UNAUTHORIZED');

  try {
    const [contactStats] = (await db.execute(sql`
      SELECT
        COUNT(*)::int as total_contacts,
        COUNT(CASE WHEN phone_valid = true AND primary_phone IS NOT NULL AND primary_phone != '' THEN 1 END)::int as phone_valid_count,
        COUNT(CASE WHEN primary_email IS NOT NULL AND TRIM(primary_email) != '' THEN 1 END)::int as email_fill_count,
        COUNT(CASE WHEN is_dnd = true THEN 1 END)::int as dnd_count,
        COUNT(CASE WHEN created_at >= NOW() - INTERVAL '30 days' THEN 1 END)::int as fresh_30d
      FROM contacts
    `)) as any[];

    const [companyStats] = (await db.execute(sql`
      SELECT COUNT(*)::int as total_companies FROM companies
    `)) as any[];

    const totalContacts = Number(contactStats?.total_contacts || 0);
    const totalCompanies = Number(companyStats?.total_companies || 0);
    const phoneValidRate = totalContacts > 0 ? Math.round((Number(contactStats?.phone_valid_count || 0) / totalContacts) * 1000) / 10 : 100;
    const emailFillRate = totalContacts > 0 ? Math.round((Number(contactStats?.email_fill_count || 0) / totalContacts) * 1000) / 10 : 0;
    const dndSuppressedRate = totalContacts > 0 ? Math.round((Number(contactStats?.dnd_count || 0) / totalContacts) * 1000) / 10 : 0;
    const freshContacts30d = Number(contactStats?.fresh_30d || 0);

    const stateRows = (await db.execute(sql`
      SELECT
        COALESCE(NULLIF(TRIM(state), ''), 'Unspecified') as state,
        COUNT(*)::int as count
      FROM contacts
      GROUP BY COALESCE(NULLIF(TRIM(state), ''), 'Unspecified')
      ORDER BY count DESC
      LIMIT 10
    `)) as any[];

    const stateDistribution = stateRows.map((r) => ({
      state: String(r.state),
      count: Number(r.count),
      percentage: totalContacts > 0 ? Math.round((Number(r.count) / totalContacts) * 1000) / 10 : 0,
    }));

    const industryRows = (await db.execute(sql`
      SELECT
        COALESCE(NULLIF(TRIM(industry), ''), 'General Trade & Manufacturing') as industry,
        COUNT(*)::int as count
      FROM companies
      GROUP BY COALESCE(NULLIF(TRIM(industry), ''), 'General Trade & Manufacturing')
      ORDER BY count DESC
      LIMIT 10
    `)) as any[];

    const industryDistribution = industryRows.map((r) => ({
      industry: String(r.industry),
      count: Number(r.count),
      percentage: totalCompanies > 0 ? Math.round((Number(r.count) / totalCompanies) * 1000) / 10 : 0,
    }));

    return {
      summary: {
        totalContacts,
        totalCompanies,
        phoneValidRate,
        emailFillRate,
        dndSuppressedRate,
        freshContacts30d,
      },
      stateDistribution,
      industryDistribution,
    };
  } catch (err) {
    console.error('DB query failed for database health report:', err);
    return {
      summary: {
        totalContacts: 0,
        totalCompanies: 0,
        phoneValidRate: 100,
        emailFillRate: 0,
        dndSuppressedRate: 0,
        freshContacts30d: 0,
      },
      stateDistribution: [],
      industryDistribution: [],
    };
  }
}

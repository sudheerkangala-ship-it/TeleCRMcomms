'use server';

import { getCurrentUser } from '@/lib/auth/session';
import { db } from '@/db';
import { callLogs, contacts, companies, users, messages } from '@/db/schema';
import { eq, and, sql, desc, count } from 'drizzle-orm';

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

  const agents: AgentProductivityItem[] = [
    {
      id: 'usr-1',
      name: 'Amit Verma',
      callsMade: 86,
      callsConnected: 62,
      connectRate: 72.1,
      positiveCount: 34,
      positiveRate: 54.8,
      talkTimeMinutes: 142,
      avgTalkTimeSeconds: 137,
      dailyTarget: 80,
      targetAttainment: 107.5,
    },
    {
      id: 'usr-2',
      name: 'Pooja Nair',
      callsMade: 82,
      callsConnected: 56,
      connectRate: 68.3,
      positiveCount: 29,
      positiveRate: 51.8,
      talkTimeMinutes: 128,
      avgTalkTimeSeconds: 137,
      dailyTarget: 80,
      targetAttainment: 102.5,
    },
    {
      id: 'usr-3',
      name: 'Rohan Deshmukh',
      callsMade: 78,
      callsConnected: 48,
      connectRate: 61.5,
      positiveCount: 22,
      positiveRate: 45.8,
      talkTimeMinutes: 110,
      avgTalkTimeSeconds: 138,
      dailyTarget: 80,
      targetAttainment: 97.5,
    },
    {
      id: 'usr-4',
      name: 'Neha Kulkarni',
      callsMade: 74,
      callsConnected: 51,
      connectRate: 68.9,
      positiveCount: 26,
      positiveRate: 51.0,
      talkTimeMinutes: 118,
      avgTalkTimeSeconds: 139,
      dailyTarget: 80,
      targetAttainment: 92.5,
    },
  ];

  // Role scoping: Callers only see their own stats
  if (currentUser.role === 'caller') {
    const callerOnly = agents.filter((a) => a.id === currentUser.id || a.name.includes(currentUser.firstName));
    const selfItem = callerOnly[0] || {
      id: currentUser.id,
      name: `${currentUser.firstName} ${currentUser.lastName}`.trim(),
      callsMade: 32,
      callsConnected: 21,
      connectRate: 65.6,
      positiveCount: 11,
      positiveRate: 52.4,
      talkTimeMinutes: 48,
      avgTalkTimeSeconds: 137,
      dailyTarget: 80,
      targetAttainment: 40.0,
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

  return {
    summary: {
      totalCallsToday: totalCalls,
      totalConnected,
      teamConnectRate: Math.round((totalConnected / totalCalls) * 1000) / 10,
      totalPositive,
      teamPositiveRate: Math.round((totalPositive / totalConnected) * 1000) / 10,
      totalTalkTimeHours: Math.round((totalTalkMins / 60) * 10) / 10,
      avgTalkTimeSeconds: 138,
      dailyTargetTeam: 320,
      teamAttainment: Math.round((totalCalls / 320) * 1000) / 10,
    },
    leaderboard: agents,
  };
}

export async function getConversionFunnelReport(): Promise<{
  stages: FunnelStageItem[];
  overallConversionRate: number;
}> {
  const currentUser = await getCurrentUser();
  if (!currentUser) throw new Error('UNAUTHORIZED');

  const rawStages = [
    {
      stage: 'Total Database Universe',
      description: 'Indexed Indian B2B buyers & sellers in Reach',
      count: 924000,
    },
    {
      stage: 'Outreach Attempted',
      description: 'Dispatched phone dials, SMS blasts, or WhatsApp messages',
      count: 342000,
    },
    {
      stage: 'Connected & Engaged',
      description: 'Spoke with telecaller or opened interactive digital catalog',
      count: 186000,
    },
    {
      stage: 'Interested / Trade Lead',
      description: 'Positive disposition logged, quotation/demo scheduled',
      count: 58400,
    },
    {
      stage: 'Marketplace Onboarded',
      description: 'Accredited buyer or verified seller transacting on Procucev',
      count: 18200,
    },
  ];

  const topCount = rawStages[0].count;
  const stages: FunnelStageItem[] = rawStages.map((st, idx) => {
    const prevCount = idx === 0 ? st.count : rawStages[idx - 1].count;
    const dropOffCount = prevCount - st.count;
    const dropOffRate = idx === 0 ? 0 : Math.round((dropOffCount / prevCount) * 1000) / 10;
    const conversionFromPrevious = idx === 0 ? 100 : Math.round((st.count / prevCount) * 1000) / 10;
    const percentageOfTop = Math.round((st.count / topCount) * 1000) / 10;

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
    overallConversionRate: Math.round((rawStages[4].count / topCount) * 1000) / 10, // 2.0%
  };
}

export async function getChannelPerformanceReport(): Promise<{
  channels: ChannelMetricsItem[];
  topChannelByRoi: string;
}> {
  const currentUser = await getCurrentUser();
  if (!currentUser) throw new Error('UNAUTHORIZED');

  const channels: ChannelMetricsItem[] = [
    {
      channel: 'whatsapp',
      label: 'WhatsApp Business API',
      dispatched: 48200,
      deliveredOrConnected: 47850,
      successRate: 99.3,
      responsesOrPositive: 6420,
      responseRate: 13.4,
      unitCost: '₹0.48',
      totalSpend: '₹23,136',
      costPerPositive: '₹3.60',
    },
    {
      channel: 'call',
      label: 'Telecalling (Voice SIP)',
      dispatched: 12400,
      deliveredOrConnected: 8420,
      successRate: 67.9,
      responsesOrPositive: 3840,
      responseRate: 45.6,
      unitCost: '₹1.10 / min',
      totalSpend: '₹18,480',
      costPerPositive: '₹4.81',
    },
    {
      channel: 'sms',
      label: 'India DLT SMS',
      dispatched: 86400,
      deliveredOrConnected: 84500,
      successRate: 97.8,
      responsesOrPositive: 2890,
      responseRate: 3.4,
      unitCost: '₹0.14',
      totalSpend: '₹12,096',
      costPerPositive: '₹4.18',
    },
    {
      channel: 'email',
      label: 'Corporate Email',
      dispatched: 24100,
      deliveredOrConnected: 23690,
      successRate: 98.3,
      responsesOrPositive: 1940,
      responseRate: 8.2,
      unitCost: '₹0.02',
      totalSpend: '₹482',
      costPerPositive: '₹0.25',
    },
  ];

  return {
    channels,
    topChannelByRoi: 'WhatsApp Business API (Highest Trade Leads)',
  };
}

export async function getDatabaseHealthReport(): Promise<DatabaseHealthReport> {
  const currentUser = await getCurrentUser();
  if (!currentUser) throw new Error('UNAUTHORIZED');

  return {
    summary: {
      totalContacts: 924150,
      totalCompanies: 284300,
      phoneValidRate: 98.2,
      emailFillRate: 68.4,
      dndSuppressedRate: 4.8,
      freshContacts30d: 48600,
    },
    stateDistribution: [
      { state: 'Maharashtra (MH)', count: 258700, percentage: 28.0 },
      { state: 'Gujarat (GJ)', count: 203300, percentage: 22.0 },
      { state: 'Tamil Nadu (TN)', count: 129400, percentage: 14.0 },
      { state: 'Delhi-NCR (DL)', count: 110900, percentage: 12.0 },
      { state: 'Karnataka (KA)', count: 73900, percentage: 8.0 },
      { state: 'Punjab (PB)', count: 46200, percentage: 5.0 },
      { state: 'West Bengal (WB)', count: 36900, percentage: 4.0 },
      { state: 'Rajasthan (RJ)', count: 27700, percentage: 3.0 },
      { state: 'Telangana (TS)', count: 18500, percentage: 2.0 },
      { state: 'Other States / UTs', count: 18650, percentage: 2.0 },
    ],
    industryDistribution: [
      { industry: 'Structural Steel & Industrial Metals', count: 295700, percentage: 32.0 },
      { industry: 'Industrial Chemicals & Petrochem', count: 166300, percentage: 18.0 },
      { industry: 'Polymers, Resins & Plastics', count: 129400, percentage: 14.0 },
      { industry: 'Automotive Components & Ancillaries', count: 110900, percentage: 12.0 },
      { industry: 'Heavy Machinery & Electricals', count: 92400, percentage: 10.0 },
      { industry: 'Corrugated & Industrial Packaging', count: 55400, percentage: 6.0 },
      { industry: 'Industrial Textiles & Yarn', count: 37000, percentage: 4.0 },
      { industry: 'Renewables & Power Equipment', count: 36950, percentage: 4.0 },
    ],
  };
}

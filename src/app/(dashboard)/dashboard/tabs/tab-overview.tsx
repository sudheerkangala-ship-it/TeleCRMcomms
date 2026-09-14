'use client';

import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  PhoneCall,
  CheckCircle2,
  AlertTriangle,
  TrendingUp,
  DollarSign,
  ArrowRight,
  ShieldCheck,
  FileText,
  Clock,
  RefreshCw,
} from 'lucide-react';
import Link from 'next/link';
import { DashboardOverviewData } from '@/app/actions/dashboard-actions';

interface TabOverviewProps {
  data: DashboardOverviewData;
  dateRange: string;
}

export function TabOverview({ data, dateRange }: TabOverviewProps) {
  const { kpis, funnel, recentActivity } = data;

  return (
    <div className="space-y-2.5">
      {/* 1. TOP KPI RIBBON (6 Metric Cards) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        {/* Handled */}
        <Card className="border-zinc-200 dark:border-zinc-800 shadow-xs">
          <CardContent className="p-2.5 space-y-0.5">
            <div className="flex items-center justify-between text-zinc-500 text-[11px] font-medium">
              <span>Contacts Handled</span>
              <PhoneCall className="w-3.5 h-3.5 text-blue-500" />
            </div>
            <div className="text-xl font-bold font-mono text-zinc-900 dark:text-zinc-50">
              {kpis.contactsHandled.toLocaleString()}
            </div>
            <div className="text-[10px] text-zinc-400 font-mono">
              Dialed in {dateRange}
            </div>
          </CardContent>
        </Card>

        {/* Connect Rate */}
        <Card className="border-zinc-200 dark:border-zinc-800 shadow-xs">
          <CardContent className="p-2.5 space-y-0.5">
            <div className="flex items-center justify-between text-zinc-500 text-[11px] font-medium">
              <span>Connect Rate</span>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
            </div>
            <div className="text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400">
              {kpis.connectRate}%
            </div>
            <div className="text-[10px] text-zinc-500">
              {kpis.contactsConnected} connected
            </div>
          </CardContent>
        </Card>

        {/* Buyers Registered */}
        <Card className="border-zinc-200 dark:border-zinc-800 shadow-xs">
          <CardContent className="p-2.5 space-y-0.5">
            <div className="flex items-center justify-between text-zinc-500 text-[11px] font-medium">
              <span>Buyers Registered</span>
              <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
            </div>
            <div className="text-xl font-bold font-mono text-blue-600 dark:text-blue-400">
              {kpis.registeredBuyersToday}
            </div>
            <div className="text-[10px] text-zinc-400">
              Total {kpis.totalRegisteredBuyers} on Procucev
            </div>
          </CardContent>
        </Card>

        {/* RFQs Raised */}
        <Card className="border-zinc-200 dark:border-zinc-800 shadow-xs">
          <CardContent className="p-2.5 space-y-0.5">
            <div className="flex items-center justify-between text-zinc-500 text-[11px] font-medium">
              <span>RFQs Raised</span>
              <FileText className="w-3.5 h-3.5 text-purple-600" />
            </div>
            <div className="text-xl font-bold font-mono text-purple-600 dark:text-purple-400">
              {kpis.rfqsRaisedToday}
            </div>
            <div className="text-[10px] text-zinc-400">
              Total {kpis.totalRfqsRaised} live RFQs
            </div>
          </CardContent>
        </Card>

        {/* ₹7,500 Subscriptions */}
        <Card className="border-zinc-200 dark:border-zinc-800 shadow-xs bg-emerald-50/20 dark:bg-emerald-950/10 border-emerald-200 dark:border-emerald-900/40">
          <CardContent className="p-2.5 space-y-0.5">
            <div className="flex items-center justify-between text-emerald-800 dark:text-emerald-300 text-[11px] font-medium">
              <span>Subscriptions</span>
              <DollarSign className="w-3.5 h-3.5 text-emerald-600" />
            </div>
            <div className="text-xl font-bold font-mono text-emerald-700 dark:text-emerald-300">
              {kpis.subscriptionsClosed}
            </div>
            <div className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
              ₹{(kpis.subscriptionRevenue).toLocaleString('en-IN')} Vol
            </div>
          </CardContent>
        </Card>

        {/* Overdue Follow-ups Alert */}
        <Card className={`border shadow-xs ${
          kpis.overdueFollowUps > 0
            ? 'border-amber-300 dark:border-amber-800/80 bg-amber-50/30 dark:bg-amber-950/20'
            : 'border-zinc-200 dark:border-zinc-800'
        }`}>
          <CardContent className="p-2.5 space-y-0.5">
            <div className="flex items-center justify-between text-amber-800 dark:text-amber-300 text-[11px] font-medium">
              <span>Overdue Follow-ups</span>
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
            </div>
            <div className={`text-xl font-bold font-mono ${
              kpis.overdueFollowUps > 0 ? 'text-amber-700 dark:text-amber-400' : 'text-zinc-700 dark:text-zinc-300'
            }`}>
              {kpis.overdueFollowUps}
            </div>
            <Link href="/follow-ups" className="text-[10px] text-amber-700 dark:text-amber-400 hover:underline flex items-center gap-0.5 font-medium">
              Take action <ArrowRight className="w-2.5 h-2.5" />
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* 2. MIDNIGHT HANDOFF NOTIFICATION STRIP */}
      <div className="p-2.5 rounded-lg bg-blue-50/60 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <RefreshCw className="w-3 h-3 animate-spin-slow" />
          </div>
          <div>
            <span className="font-bold text-zinc-900 dark:text-zinc-100">
              Midnight RFQ Automated Routing:
            </span>{' '}
            <span className="text-zinc-600 dark:text-zinc-300">
              Buyers registered by Reshma&apos;s team who raise an RFQ automatically hand over to Govardhan&apos;s quotation team at 00:00.
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Badge variant="outline" className="bg-white dark:bg-zinc-800 font-mono text-[11px] text-blue-700 dark:text-blue-300 border-blue-300">
            {kpis.midnightHandoffsToday} leads transferred today
          </Badge>
          <Link href="/calling/queue">
            <Button size="sm" variant="outline" className="h-6 text-[11px] px-2">
              View Govardhan Queue
            </Button>
          </Link>
        </div>
      </div>

      {/* 3. MAIN GRID: CONVERSION FUNNEL & LIVE RECENT ACTIVITY */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5">
        {/* FUNNEL CARD (7 COLS) */}
        <Card className="lg:col-span-7 border-zinc-200 dark:border-zinc-800 shadow-sm">
          <CardHeader className="pb-2 border-b border-zinc-100 dark:border-zinc-800">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-blue-600" />
                Procucev Marketplace Milestone Funnel
              </CardTitle>
              <span className="text-[11px] text-zinc-400 font-mono">
                Lifetime Ingestion to Monetization
              </span>
            </div>
          </CardHeader>

          <CardContent className="p-3 space-y-2.5">
            {funnel.map((item, idx) => {
              const maxCount = funnel[0]?.count || 1;
              const barWidth = Math.max(8, Math.round((item.count / maxCount) * 100));

              return (
                <div key={item.stage} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className="w-5 h-5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 text-[10px] font-mono font-bold flex items-center justify-center">
                        {idx + 1}
                      </span>
                      <div>
                        <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                          {item.stage}
                        </span>
                        <span className="text-zinc-400 text-[11px] hidden sm:inline ml-1.5">
                          · {item.description}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 font-mono">
                      <span className="font-bold text-zinc-900 dark:text-zinc-50">
                        {item.count.toLocaleString()}
                      </span>
                      <span className="text-[11px] text-blue-600 dark:text-blue-400 w-12 text-right">
                        {item.conversionPct}%
                      </span>
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="w-full bg-zinc-100 dark:bg-zinc-800/80 rounded-full h-2 overflow-hidden">
                    <div
                      className={`h-2 rounded-full transition-all duration-500 ${
                        idx === 0
                          ? 'bg-zinc-400'
                          : idx === 1
                          ? 'bg-blue-500'
                          : idx === 2
                          ? 'bg-indigo-500'
                          : idx === 3
                          ? 'bg-purple-500'
                          : idx === 4
                          ? 'bg-amber-500'
                          : 'bg-emerald-500'
                      }`}
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        {/* LIVE RECENT ACTIVITY LOG (5 COLS) */}
        <Card className="lg:col-span-5 border-zinc-200 dark:border-zinc-800 shadow-sm">
          <CardHeader className="pb-3 border-b border-zinc-100 dark:border-zinc-800">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <Clock className="w-4 h-4 text-emerald-600" />
                Live Dispositions Stream
              </CardTitle>
              <Badge variant="outline" className="text-[10px] font-mono text-emerald-600 border-emerald-200">
                Live Pulse
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="p-0 divide-y divide-zinc-100 dark:divide-zinc-800 text-xs">
            {recentActivity.length === 0 ? (
              <div className="p-8 text-center text-zinc-400 text-xs">
                No recent activity logged in this time window.
              </div>
            ) : (
              recentActivity.map((act) => (
                <div key={act.id} className="p-3 flex items-center justify-between hover:bg-zinc-50 dark:hover:bg-zinc-900/40 transition-colors">
                  <div className="space-y-0.5 max-w-[65%]">
                    <div className="font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                      {act.contactName}
                    </div>
                    <div className="text-[11px] text-zinc-500 truncate">
                      Called by <span className="font-medium text-zinc-700 dark:text-zinc-300">{act.callerName}</span>
                    </div>
                  </div>

                  <div className="text-right space-y-0.5">
                    <Badge
                      variant="outline"
                      className={`text-[10px] font-mono ${
                        act.status === 'Connected'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300'
                          : 'bg-zinc-50 text-zinc-500 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-400'
                      }`}
                    >
                      {act.status}
                    </Badge>
                    <div className="text-[10px] text-zinc-400 font-mono">
                      {act.timeAgo}
                    </div>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

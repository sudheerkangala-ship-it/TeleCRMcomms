'use client';

import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Target,
  PhoneCall,
  CheckCircle2,
  Calendar,
  Sparkles,
  DollarSign,
} from 'lucide-react';
import Link from 'next/link';
import { DashboardCockpitData } from '@/app/actions/dashboard-actions';

interface TabCockpitProps {
  data: DashboardCockpitData;
}

export function TabCockpit({ data }: TabCockpitProps) {
  const { user, metrics, todayQueue, monthClosures } = data;

  return (
    <div className="space-y-4">
      {/* 1. AGENT IDENTITY & PROGRESS HEADER */}
      <div className="p-4 rounded-xl border border-blue-200 dark:border-blue-900/60 bg-gradient-to-r from-blue-50/50 via-white to-indigo-50/50 dark:from-[#001d47]/40 dark:via-[#00265c]/30 dark:to-indigo-950/20 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-full bg-[#00265c] text-white flex items-center justify-center font-bold text-base shadow-sm border border-blue-400/40 shrink-0">
            {user.name.slice(0, 2).toUpperCase()}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-50">
                {user.name}
              </h2>
              <Badge variant="outline" className="text-[10px] uppercase font-mono tracking-wider bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 border-blue-300">
                {user.role}
              </Badge>
            </div>
            <p className="text-xs text-zinc-500 mt-0.5">
              Assigned to <strong className="text-zinc-800 dark:text-zinc-200">{user.teamName}</strong> · Daily Target: <strong>{metrics.dailyTarget} calls</strong>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link href="/calling">
            <Button className="h-9 text-xs bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5 shadow-sm font-semibold">
              <PhoneCall className="w-3.5 h-3.5" />
              Open Calling Console
            </Button>
          </Link>
          <Link href="/follow-ups">
            <Button variant="outline" className="h-9 text-xs flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" />
              My Follow-ups
            </Button>
          </Link>
        </div>
      </div>

      {/* 2. TODAY'S ATTAINMENT KPI CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Dials & Progress */}
        <Card className="border-zinc-200 dark:border-zinc-800 shadow-xs">
          <CardContent className="p-3.5 space-y-1.5">
            <div className="flex items-center justify-between text-zinc-500 text-[11px] font-medium">
              <span>Today&apos;s Outreach Dials</span>
              <Target className="w-3.5 h-3.5 text-blue-500" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono text-zinc-900 dark:text-zinc-50">
                {metrics.contactsHandledToday}
              </span>
              <span className="text-xs text-zinc-400 font-mono">
                / {metrics.dailyTarget} target
              </span>
            </div>
            {/* Progress bar */}
            <div className="w-full bg-zinc-100 dark:bg-zinc-800 rounded-full h-2 overflow-hidden">
              <div
                className={`h-2 rounded-full transition-all duration-500 ${
                  metrics.attainmentPct >= 100
                    ? 'bg-emerald-500'
                    : metrics.attainmentPct >= 50
                    ? 'bg-blue-500'
                    : 'bg-amber-500'
                }`}
                style={{ width: `${Math.min(100, metrics.attainmentPct)}%` }}
              />
            </div>
            <span className="text-[10px] font-mono text-blue-600 dark:text-blue-400 block font-semibold">
              {metrics.attainmentPct}% target reached
            </span>
          </CardContent>
        </Card>

        {/* Connect Rate */}
        <Card className="border-zinc-200 dark:border-zinc-800 shadow-xs">
          <CardContent className="p-3.5 space-y-1">
            <div className="flex items-center justify-between text-zinc-500 text-[11px] font-medium">
              <span>My Connect Rate</span>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
            </div>
            <div className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400">
              {metrics.connectRate}%
            </div>
            <div className="text-[11px] text-zinc-500 font-mono">
              {metrics.contactsConnectedToday} conversations held
            </div>
          </CardContent>
        </Card>

        {/* Positive Outcomes */}
        <Card className="border-zinc-200 dark:border-zinc-800 shadow-xs">
          <CardContent className="p-3.5 space-y-1">
            <div className="flex items-center justify-between text-zinc-500 text-[11px] font-medium">
              <span>Positive Dispositions</span>
              <Sparkles className="w-3.5 h-3.5 text-purple-500" />
            </div>
            <div className="text-2xl font-bold font-mono text-purple-600 dark:text-purple-400">
              {metrics.positiveCountToday}
            </div>
            <div className="text-[11px] text-zinc-500 font-mono">
              {metrics.positiveRate}% of connected calls
            </div>
          </CardContent>
        </Card>

        {/* Month Revenue / Closures */}
        <Card className="border-zinc-200 dark:border-zinc-800 shadow-xs bg-emerald-50/20 dark:bg-emerald-950/10 border-emerald-200 dark:border-emerald-900/40">
          <CardContent className="p-3.5 space-y-1">
            <div className="flex items-center justify-between text-emerald-800 dark:text-emerald-300 text-[11px] font-medium">
              <span>My Month Closures</span>
              <DollarSign className="w-3.5 h-3.5 text-emerald-600" />
            </div>
            <div className="text-2xl font-bold font-mono text-emerald-700 dark:text-emerald-300">
              {monthClosures.subscriptionsClosed > 0
                ? `₹${monthClosures.subscriptionRevenue.toLocaleString('en-IN')}`
                : `${monthClosures.rfqsRaised} RFQs`}
            </div>
            <div className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
              {monthClosures.registeredBuyers} registered buyers
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 3. MY ACTION QUEUE TODAY (SCHEDULED FOLLOW-UPS) */}
      <Card className="border-zinc-200 dark:border-zinc-800 shadow-sm">
        <CardHeader className="pb-3 border-b border-zinc-100 dark:border-zinc-800">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-blue-600" />
              <CardTitle className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
                My Scheduled Callbacks & Follow-ups Queue
              </CardTitle>
            </div>
            <span className="text-[11px] text-zinc-400 font-mono">
              {todayQueue.length} callbacks pending
            </span>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/75 dark:bg-zinc-900/50 text-zinc-500 font-mono uppercase text-[10px]">
                  <th className="py-2.5 px-4">Contact</th>
                  <th className="py-2.5 px-4">Company</th>
                  <th className="py-2.5 px-4 font-mono">Mobile</th>
                  <th className="py-2.5 px-4">Hourly Slot</th>
                  <th className="py-2.5 px-4">Purpose</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {todayQueue.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-zinc-400 text-xs">
                      <CheckCircle2 className="w-6 h-6 text-emerald-500 mx-auto mb-1.5" />
                      Your personal callback queue is clear! No pending follow-ups.
                    </td>
                  </tr>
                ) : (
                  todayQueue.map((item) => (
                    <tr key={item.id} className="hover:bg-zinc-50/50 dark:hover:bg-zinc-900/30">
                      <td className="py-3 px-4 font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
                        {item.isOverdue && (
                          <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-ping" title="Overdue callback" />
                        )}
                        <span>{item.contactName}</span>
                      </td>

                      <td className="py-3 px-4 text-zinc-600 dark:text-zinc-300">
                        {item.companyName}
                      </td>

                      <td className="py-3 px-4 font-mono text-zinc-700 dark:text-zinc-300">
                        {item.phone}
                      </td>

                      <td className="py-3 px-4">
                        <Badge
                          variant="outline"
                          className={`text-[10px] font-mono ${
                            item.isOverdue
                              ? 'bg-red-50 text-red-700 border-red-300 dark:bg-red-950/40 dark:text-red-300'
                              : 'bg-zinc-50 text-zinc-600'
                          }`}
                        >
                          {item.isOverdue ? 'Overdue' : item.timeSlot}
                        </Badge>
                      </td>

                      <td className="py-3 px-4 text-zinc-500 max-w-[200px] truncate">
                        {item.purpose}
                      </td>

                      <td className="py-3 px-4 text-right">
                        <Link href="/calling">
                          <Button size="sm" className="h-6 text-[11px] px-2.5 bg-blue-600 hover:bg-blue-700 text-white gap-1">
                            <PhoneCall className="w-3 h-3" />
                            Dial
                          </Button>
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

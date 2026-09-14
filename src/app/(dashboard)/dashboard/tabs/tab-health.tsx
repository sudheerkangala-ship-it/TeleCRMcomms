'use client';

import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  AlertTriangle,
  Calendar,
  PhoneOff,
  ShieldCheck,
  ArrowRight,
  MessageSquare,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import Link from 'next/link';
import { DashboardHealthData } from '@/app/actions/dashboard-actions';

interface TabHealthProps {
  data: DashboardHealthData;
}

export function TabHealth({ data }: TabHealthProps) {
  const { followUpSla, overdueList, stalledLeads, notConnectedReasons, databaseQuality } = data;

  return (
    <div className="space-y-2.5">
      {/* 1. HEALTH TOP KPI METRICS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        <Card className="border-zinc-200 dark:border-zinc-800 shadow-xs">
          <CardContent className="p-2.5 space-y-0.5">
            <div className="flex items-center justify-between text-zinc-500 text-[11px] font-medium">
              <span>Pending Callbacks</span>
              <Calendar className="w-3.5 h-3.5 text-blue-500" />
            </div>
            <div className="text-xl font-bold font-mono text-zinc-900 dark:text-zinc-50">
              {followUpSla.totalPending}
            </div>
            <div className="text-[10px] text-zinc-400">
              {followUpSla.completedOnTime} completed on time
            </div>
          </CardContent>
        </Card>

        <Card className={`border shadow-xs ${
          followUpSla.overdueCount > 0
            ? 'border-amber-300 dark:border-amber-800/80 bg-amber-50/20 dark:bg-amber-950/10'
            : 'border-zinc-200 dark:border-zinc-800'
        }`}>
          <CardContent className="p-2.5 space-y-0.5">
            <div className="flex items-center justify-between text-amber-800 dark:text-amber-300 text-[11px] font-medium">
              <span>Overdue Follow-ups</span>
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
            </div>
            <div className="text-xl font-bold font-mono text-amber-700 dark:text-amber-400">
              {followUpSla.overdueCount}
            </div>
            <div className="text-[10px] text-amber-600 font-mono">
              {followUpSla.overdueRatePct}% SLA breach rate
            </div>
          </CardContent>
        </Card>

        <Card className="border-zinc-200 dark:border-zinc-800 shadow-xs">
          <CardContent className="p-2.5 space-y-0.5">
            <div className="flex items-center justify-between text-zinc-500 text-[11px] font-medium">
              <span>Phone Validity</span>
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
            </div>
            <div className="text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400">
              {databaseQuality.validPhonePct}%
            </div>
            <div className="text-[10px] text-zinc-400">
              {databaseQuality.invalidPhoneCount} invalid / unparseable
            </div>
          </CardContent>
        </Card>

        <Card className="border-zinc-200 dark:border-zinc-800 shadow-xs">
          <CardContent className="p-2.5 space-y-0.5">
            <div className="flex items-center justify-between text-zinc-500 text-[11px] font-medium">
              <span>DND Suppression</span>
              <XCircle className="w-3.5 h-3.5 text-red-500" />
            </div>
            <div className="text-xl font-bold font-mono text-zinc-900 dark:text-zinc-50">
              {databaseQuality.dndSuppressedPct}%
            </div>
            <div className="text-[10px] text-zinc-400">
              National DND registry protected
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 2. OVERDUE RECOVERY TABLE */}
      <Card className="border-zinc-200 dark:border-zinc-800 shadow-sm">
        <CardHeader className="pb-2 border-b border-zinc-100 dark:border-zinc-800">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              <CardTitle className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
                Overdue Callback Recovery Queue
              </CardTitle>
            </div>
            <Link href="/follow-ups">
              <Button size="sm" variant="outline" className="h-6 text-[11px] gap-1 px-2">
                View All Follow-ups <ArrowRight className="w-3 h-3" />
              </Button>
            </Link>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/75 dark:bg-zinc-900/50 text-zinc-500 font-mono uppercase text-[10px]">
                  <th className="py-2 px-3">Contact</th>
                  <th className="py-2 px-3">Company</th>
                  <th className="py-2 px-3 font-mono">Mobile</th>
                  <th className="py-2 px-3">Assigned Agent</th>
                  <th className="py-2 px-3">Scheduled Due</th>
                  <th className="py-2 px-3 font-mono text-red-600">Hours Delayed</th>
                  <th className="py-2 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {overdueList.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-zinc-400 text-xs">
                      <CheckCircle2 className="w-5 h-5 text-emerald-500 mx-auto mb-1" />
                      All follow-ups are up to date! Zero overdue callbacks.
                    </td>
                  </tr>
                ) : (
                  overdueList.map((item) => (
                    <tr key={item.id} className="hover:bg-zinc-50/50 dark:hover:bg-zinc-900/30">
                      <td className="py-2 px-3 font-semibold text-zinc-900 dark:text-zinc-100">
                        {item.contactName}
                      </td>
                      <td className="py-2 px-3 text-zinc-600 dark:text-zinc-300">
                        {item.companyName}
                      </td>
                      <td className="py-2 px-3 font-mono text-zinc-700 dark:text-zinc-300">
                        {item.phone}
                      </td>
                      <td className="py-2 px-3">
                        <Badge variant="outline" className="text-[10px]">
                          {item.assignedToName}
                        </Badge>
                      </td>
                      <td className="py-2 px-3 text-zinc-500">
                        {item.dueAt}
                      </td>
                      <td className="py-2 px-3 font-mono font-bold text-red-600 dark:text-red-400">
                        +{item.hoursOverdue}h
                      </td>
                      <td className="py-2 px-3 text-right">
                        <Link href={`/contacts/${item.contactId}`}>
                          <Button size="sm" variant="ghost" className="h-6 text-[11px] px-2 text-blue-600 hover:text-blue-700">
                            Open 360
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

      {/* 3. LOWER GRID: STALLED 3+ UNREACHED LEADS & NOT CONNECTED REASONS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5">
        {/* STALLED LEADS (7 COLS) */}
        <Card className="lg:col-span-7 border-zinc-200 dark:border-zinc-800 shadow-sm">
          <CardHeader className="pb-2 border-b border-zinc-100 dark:border-zinc-800">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-sm font-bold flex items-center gap-2">
                  <PhoneOff className="w-4 h-4 text-red-500" />
                  Stalled Leads (3+ Unreached Attempts)
                </CardTitle>
                <p className="text-[11px] text-zinc-500 mt-0.5">
                  Candidates for alternate channel outreach (WhatsApp/SMS blast)
                </p>
              </div>
              <Badge variant="outline" className="text-[10px] font-mono">
                {stalledLeads.length} leads
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="p-0 divide-y divide-zinc-100 dark:divide-zinc-800 text-xs">
            {stalledLeads.length === 0 ? (
              <div className="p-6 text-center text-zinc-400 text-xs">
                Zero contacts currently stalled with 3+ unreached dials.
              </div>
            ) : (
              stalledLeads.map((stalled) => (
                <div key={stalled.contactId} className="p-2.5 flex items-center justify-between hover:bg-zinc-50 dark:hover:bg-zinc-900/40">
                  <div className="space-y-0.5">
                    <div className="font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
                      <span>{stalled.contactName}</span>
                      <Badge variant={stalled.contactType === 'buyer' ? 'blue' : 'purple'} className="text-[9px] px-1 py-0">
                        {stalled.contactType}
                      </Badge>
                    </div>
                    <div className="text-[11px] text-zinc-500">
                      {stalled.companyName} · <span className="font-mono">{stalled.phone}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] text-red-600 dark:text-red-400 font-bold">
                      {stalled.unreachedAttempts} dials missed
                    </span>
                    <Link href={`/contacts/${stalled.contactId}`}>
                      <Button size="sm" variant="outline" className="h-6 text-[11px] gap-1 px-2 text-emerald-700 dark:text-emerald-400 border-emerald-300 dark:border-emerald-800">
                        <MessageSquare className="w-3 h-3" />
                        Send WA
                      </Button>
                    </Link>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* NOT CONNECTED REASONS BREAKDOWN (5 COLS) */}
        <Card className="lg:col-span-5 border-zinc-200 dark:border-zinc-800 shadow-sm">
          <CardHeader className="pb-2 border-b border-zinc-100 dark:border-zinc-800">
            <CardTitle className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
              Not-Connected Disposition Distribution
            </CardTitle>
          </CardHeader>

          <CardContent className="p-3 space-y-2 text-xs">
            {notConnectedReasons.map((item, idx) => (
              <div key={item.reason} className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-zinc-800 dark:text-zinc-200 truncate max-w-[70%]">
                    {item.reason}
                  </span>
                  <span className="font-mono font-bold text-zinc-700 dark:text-zinc-300">
                    {item.count} ({item.percentage}%)
                  </span>
                </div>
                <div className="w-full bg-zinc-100 dark:bg-zinc-800 rounded-full h-1.5 overflow-hidden">
                  <div
                    className={`h-1.5 rounded-full ${
                      idx === 0
                        ? 'bg-amber-500'
                        : idx === 1
                        ? 'bg-zinc-500'
                        : idx === 2
                        ? 'bg-red-500'
                        : 'bg-blue-500'
                    }`}
                    style={{ width: `${Math.max(5, item.percentage)}%` }}
                  />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

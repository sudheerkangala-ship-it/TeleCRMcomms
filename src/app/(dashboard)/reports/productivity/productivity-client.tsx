'use client';

import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  PhoneCall,
  CheckCircle2,
  Clock,
  TrendingUp,
  Target,
  Award,
  Users,
  ChevronRight,
  Filter,
} from 'lucide-react';
import Link from 'next/link';
import { CallerProductivityReport } from '@/app/actions/report-actions';
import { formatCallDuration } from '@/lib/calling/rules';
import { UserRole } from '@/lib/auth/roles';

interface ProductivityClientProps {
  report: CallerProductivityReport;
  currentUserRole: UserRole;
}

export function ProductivityClient({ report, currentUserRole }: ProductivityClientProps) {
  const { summary, leaderboard } = report;

  return (
    <div className="w-full space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between gap-2.5">
        <Badge variant="outline" className="text-[10px] uppercase font-mono tracking-wider bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border-emerald-300 dark:border-emerald-800">
          Real-Time Metrics
        </Badge>

        <div className="flex items-center gap-2">
          <Link href="/calling">
            <Button size="sm" className="h-8 text-xs gap-1.5">
              <PhoneCall className="h-3.5 w-3.5" />
              Calling Workstation
            </Button>
          </Link>
        </div>
      </div>

      {/* Summary KPI Cards Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-zinc-200 dark:border-zinc-800 shadow-sm">
          <CardContent className="p-4">
            <div className="text-zinc-500 text-xs font-medium flex items-center justify-between">
              <span>Calls Made Today</span>
              <PhoneCall className="h-4 w-4 text-zinc-400" />
            </div>
            <div className="text-2xl font-bold font-mono text-zinc-900 dark:text-zinc-50 mt-2">
              {summary.totalCallsToday}
            </div>
            <div className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-1 font-mono">
              Attainment: {summary.teamAttainment}% of target
            </div>
          </CardContent>
        </Card>

        <Card className="border-zinc-200 dark:border-zinc-800 shadow-sm">
          <CardContent className="p-4">
            <div className="text-zinc-500 text-xs font-medium flex items-center justify-between">
              <span>Connect Rate</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            </div>
            <div className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-2">
              {summary.teamConnectRate}%
            </div>
            <div className="text-[11px] text-zinc-500 mt-1 font-mono">
              {summary.totalConnected} calls answered
            </div>
          </CardContent>
        </Card>

        <Card className="border-zinc-200 dark:border-zinc-800 shadow-sm">
          <CardContent className="p-4">
            <div className="text-zinc-500 text-xs font-medium flex items-center justify-between">
              <span>Positive Trade Leads</span>
              <TrendingUp className="h-4 w-4 text-blue-500" />
            </div>
            <div className="text-2xl font-bold font-mono text-blue-600 dark:text-blue-400 mt-2">
              {summary.totalPositive}
            </div>
            <div className="text-[11px] text-zinc-500 mt-1 font-mono">
              {summary.teamPositiveRate}% conversion rate
            </div>
          </CardContent>
        </Card>

        <Card className="border-zinc-200 dark:border-zinc-800 shadow-sm">
          <CardContent className="p-4">
            <div className="text-zinc-500 text-xs font-medium flex items-center justify-between">
              <span>Total Talk Duration</span>
              <Clock className="h-4 w-4 text-purple-500" />
            </div>
            <div className="text-2xl font-bold font-mono text-zinc-900 dark:text-zinc-50 mt-2">
              {summary.totalTalkTimeHours} hrs
            </div>
            <div className="text-[11px] text-zinc-500 mt-1 font-mono">
              Avg: {formatCallDuration(summary.avgTalkTimeSeconds)} / call
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Leaderboard Table */}
      <Card className="border-zinc-200 dark:border-zinc-800 shadow-sm">
        <CardHeader className="pb-3 border-b border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Award className="h-4 w-4 text-amber-500" />
              <CardTitle className="text-sm font-semibold">
                {currentUserRole === 'caller'
                  ? 'My Daily Performance Log'
                  : 'Telecalling Agent Performance Leaderboard'}
              </CardTitle>
            </div>
            <span className="text-[11px] text-zinc-400 font-mono">
              Daily Target: 80 calls / caller
            </span>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/75 dark:bg-zinc-900/50 text-zinc-500 font-mono uppercase text-[10px]">
                  <th className="py-2.5 px-4">Caller Agent</th>
                  <th className="py-2.5 px-4 font-mono">Calls Made</th>
                  <th className="py-2.5 px-4 font-mono">Connected</th>
                  <th className="py-2.5 px-4 font-mono">Connect Rate</th>
                  <th className="py-2.5 px-4 font-mono">Positive Leads</th>
                  <th className="py-2.5 px-4 font-mono">Conversion %</th>
                  <th className="py-2.5 px-4 font-mono">Avg Talk Time</th>
                  <th className="py-2.5 px-4 min-w-[140px]">Target Progress</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {leaderboard.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-zinc-500">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <PhoneCall className="h-6 w-6 text-zinc-400" />
                        <p className="font-medium text-xs text-zinc-700 dark:text-zinc-300">
                          No telecalling activity logged yet today
                        </p>
                        <p className="text-[11px] text-zinc-400 max-w-sm">
                          Calls initiated from the Live Calling Workstation will appear here with connect rates and duration in real time.
                        </p>
                        <Link href="/calling" className="mt-2">
                          <Button size="sm" variant="outline" className="h-7 text-xs gap-1.5">
                            <PhoneCall className="h-3.5 w-3.5" />
                            Open Calling Workstation
                          </Button>
                        </Link>
                      </div>
                    </td>
                  </tr>
                ) : (
                  leaderboard.map((agent, idx) => (
                    <tr key={agent.id} className="hover:bg-zinc-50/50 dark:hover:bg-zinc-900/30 transition-colors">
                      <td className="py-3 px-4 font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
                        <div className="h-6 w-6 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center font-mono font-bold text-[10px] text-zinc-500">
                          {idx + 1}
                        </div>
                        <span>{agent.name}</span>
                      </td>

                      <td className="py-3 px-4 font-mono font-bold text-zinc-900 dark:text-zinc-100">
                        {agent.callsMade}
                      </td>

                      <td className="py-3 px-4 font-mono text-zinc-700 dark:text-zinc-300">
                        {agent.callsConnected}
                      </td>

                      <td className="py-3 px-4 font-mono font-medium text-emerald-600 dark:text-emerald-400">
                        {agent.connectRate}%
                      </td>

                      <td className="py-3 px-4 font-mono font-bold text-blue-600 dark:text-blue-400">
                        {agent.positiveCount}
                      </td>

                      <td className="py-3 px-4 font-mono text-zinc-700 dark:text-zinc-300">
                        {agent.positiveRate}%
                      </td>

                      <td className="py-3 px-4 font-mono text-zinc-500">
                        {formatCallDuration(agent.avgTalkTimeSeconds)}
                      </td>

                      <td className="py-3 px-4">
                        <div className="flex items-center justify-between text-[10px] font-mono mb-1">
                          <span>{agent.callsMade} / 80</span>
                          <span className="font-bold text-zinc-700 dark:text-zinc-300">
                            {agent.targetAttainment}%
                          </span>
                        </div>
                        <div className="w-full bg-zinc-200 dark:bg-zinc-700 h-1.5 rounded-full overflow-hidden">
                          <div
                            className={`h-full transition-all ${
                              agent.targetAttainment >= 100 ? 'bg-emerald-500' : 'bg-primary'
                            }`}
                            style={{ width: `${Math.min(100, agent.targetAttainment)}%` }}
                          />
                        </div>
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

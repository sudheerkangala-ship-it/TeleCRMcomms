'use client';

import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Activity,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Send,
  Radio,
  BarChart3,
  ShieldCheck,
  RefreshCw,
  Zap,
} from 'lucide-react';
import Link from 'next/link';
import { DeliveryHealthMetrics } from '@/lib/messaging/types';

interface DeliveryHealthClientProps {
  metrics: DeliveryHealthMetrics;
}

export function DeliveryHealthClient({ metrics }: DeliveryHealthClientProps) {
  return (
    <div className="w-full space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between gap-2.5">
        <Badge variant="outline" className="text-[10px] uppercase font-mono tracking-wider bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border-emerald-300 dark:border-emerald-800">
          Webhooks Live
        </Badge>

        <div className="flex items-center gap-2">
          <Link href="/messaging/composer">
            <Button size="sm" className="h-8 text-xs gap-1.5">
              <Send className="h-3.5 w-3.5" />
              Open Composer
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-zinc-200 dark:border-zinc-800 shadow-sm">
          <CardContent className="p-4">
            <div className="text-zinc-500 text-xs font-medium flex items-center justify-between">
              <span>Dispatched (24h)</span>
              <Send className="h-4 w-4 text-zinc-400" />
            </div>
            <div className="text-2xl font-bold font-mono text-zinc-900 dark:text-zinc-50 mt-2">
              {metrics.totalDispatched24h.toLocaleString()}
            </div>
            <div className="text-[11px] text-zinc-500 flex items-center gap-1 mt-1 font-mono">
              {metrics.dayOverDayChangePct !== undefined && metrics.dayOverDayChangePct !== null ? (
                <span className={metrics.dayOverDayChangePct >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-500'}>
                  {metrics.dayOverDayChangePct >= 0 ? `+${metrics.dayOverDayChangePct}%` : `${metrics.dayOverDayChangePct}%`} vs prev 24h
                </span>
              ) : (
                <span>Rolling 24-hour window</span>
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="border-zinc-200 dark:border-zinc-800 shadow-sm">
          <CardContent className="p-4">
            <div className="text-zinc-500 text-xs font-medium flex items-center justify-between">
              <span>Delivery Rate</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            </div>
            <div className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-2">
              {metrics.overallDeliveryRate}%
            </div>
            <div className="text-[11px] text-zinc-500 mt-1">
              SLA target: &gt; 97.0%
            </div>
          </CardContent>
        </Card>

        <Card className="border-zinc-200 dark:border-zinc-800 shadow-sm">
          <CardContent className="p-4">
            <div className="text-zinc-500 text-xs font-medium flex items-center justify-between">
              <span>Bounce / Hard Fail Rate</span>
              <AlertTriangle className="h-4 w-4 text-amber-500" />
            </div>
            <div className="text-2xl font-bold font-mono text-zinc-900 dark:text-zinc-50 mt-2">
              {metrics.overallBounceRate}%
            </div>
            <div className="text-[11px] text-zinc-500 mt-1">
              Auto-suppression active
            </div>
          </CardContent>
        </Card>

        <Card className="border-zinc-200 dark:border-zinc-800 shadow-sm">
          <CardContent className="p-4">
            <div className="text-zinc-500 text-xs font-medium flex items-center justify-between">
              <span>Median Telco Latency</span>
              <Zap className="h-4 w-4 text-blue-500" />
            </div>
            <div className="text-2xl font-bold font-mono text-zinc-900 dark:text-zinc-50 mt-2">
              {metrics.medianLatencySeconds}s
            </div>
            <div className="text-[11px] text-zinc-500 mt-1">
              Dispatch to DLR receipt
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Channel Performance Breakdown */}
      <Card className="border-zinc-200 dark:border-zinc-800 shadow-sm">
        <CardHeader className="pb-2 border-b border-zinc-200 dark:border-zinc-800">
          <CardTitle className="text-sm font-semibold">Channel Reliability Breakdown</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/75 dark:bg-zinc-900/50 text-zinc-500 font-mono uppercase text-[10px]">
                  <th className="py-2.5 px-4">Channel</th>
                  <th className="py-2.5 px-4 font-mono">Dispatched</th>
                  <th className="py-2.5 px-4 font-mono">Delivered</th>
                  <th className="py-2.5 px-4 font-mono">Failed</th>
                  <th className="py-2.5 px-4 font-mono">Delivery Rate</th>
                  <th className="py-2.5 px-4 font-mono">Avg Latency</th>
                  <th className="py-2.5 px-4 text-right">Gateway Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {metrics.channelBreakdown.map((ch) => (
                  <tr key={ch.channel} className="hover:bg-zinc-50/50 dark:hover:bg-zinc-900/30">
                    <td className="py-3 px-4 font-semibold uppercase text-zinc-800 dark:text-zinc-200 flex items-center gap-2">
                      <Badge
                        variant="outline"
                        className={`text-[10px] font-mono ${
                          ch.channel === 'whatsapp'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-400'
                            : ch.channel === 'sms'
                            ? 'bg-blue-50 text-blue-700 border-blue-300 dark:bg-blue-950/40 dark:text-blue-400'
                            : 'bg-purple-50 text-purple-700 border-purple-300 dark:bg-purple-950/40 dark:text-purple-400'
                        }`}
                      >
                        {ch.channel}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 font-mono">{ch.sent24h.toLocaleString()}</td>
                    <td className="py-3 px-4 font-mono text-emerald-600 dark:text-emerald-400 font-medium">
                      {ch.delivered24h.toLocaleString()}
                    </td>
                    <td className="py-3 px-4 font-mono text-red-600 dark:text-red-400 font-medium">
                      {ch.failed24h}
                    </td>
                    <td className="py-3 px-4 font-mono font-bold text-zinc-900 dark:text-zinc-100">
                      {ch.deliveryRate}%
                    </td>
                    <td className="py-3 px-4 font-mono text-zinc-500">{ch.avgLatencySeconds}s</td>
                    <td className="py-3 px-4 text-right">
                      <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-400 font-mono text-[10px]">
                        OPERATIONAL
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Telco Failure Code Dictionary & Frequency */}
      <Card className="border-zinc-200 dark:border-zinc-800 shadow-sm">
        <CardHeader className="pb-2 border-b border-zinc-200 dark:border-zinc-800">
          <CardTitle className="text-sm font-semibold">Common Telco Rejection Codes & Remediation</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/75 dark:bg-zinc-900/50 text-zinc-500 font-mono uppercase text-[10px]">
                  <th className="py-2.5 px-4">Error Code</th>
                  <th className="py-2.5 px-4">Telco Meaning</th>
                  <th className="py-2.5 px-4 font-mono">24h Incidents</th>
                  <th className="py-2.5 px-4">System Remediation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {metrics.topErrorCodes.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-zinc-500">
                      <div className="flex flex-col items-center justify-center gap-1.5">
                        <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                        <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                          0 carrier rejection incidents in the past 24 hours
                        </span>
                        <span className="text-[11px] text-zinc-400">
                          All telecom gateways and webhook delivery pipelines are operating normally.
                        </span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  metrics.topErrorCodes.map((err) => (
                    <tr key={err.code} className="hover:bg-zinc-50/50 dark:hover:bg-zinc-900/30">
                      <td className="py-3 px-4 font-mono font-bold text-red-600 dark:text-red-400">
                        {err.code}
                      </td>
                      <td className="py-3 px-4 text-zinc-700 dark:text-zinc-300">
                        {err.description}
                      </td>
                      <td className="py-3 px-4 font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                        {err.count}
                      </td>
                      <td className="py-3 px-4 text-zinc-500 text-[11px]">
                        {err.code === 'DND_ACTIVE' ? (
                          <span className="text-amber-600 dark:text-amber-400">
                            Auto-added to DND Suppression Registry
                          </span>
                        ) : err.code === 'ABSENT_SUBSCRIBER' ? (
                          <span>Queue retry scheduled with exponential backoff</span>
                        ) : err.code === 'INVALID_HEADER' ? (
                          <span className="text-red-600 dark:text-red-400 font-medium">
                            Alert Team Lead to verify DLT template registration
                          </span>
                        ) : (
                          <span>Marked for manual caller verification</span>
                        )}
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

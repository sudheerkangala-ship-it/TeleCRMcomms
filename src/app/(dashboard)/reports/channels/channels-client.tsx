'use client';

import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  BarChart3,
  PhoneCall,
  MessageSquare,
  Mail,
  Zap,
  DollarSign,
  TrendingUp,
  Sparkles,
} from 'lucide-react';
import { ChannelMetricsItem } from '@/app/actions/report-actions';

interface ChannelsClientProps {
  channels: ChannelMetricsItem[];
  topChannelByRoi: string;
}

export function ChannelsClient({ channels, topChannelByRoi }: ChannelsClientProps) {
  return (
    <div className="w-full space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between gap-2.5">
        <Badge variant="outline" className="text-[10px] uppercase font-mono tracking-wider bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border-emerald-300 dark:border-emerald-800">
          Multi-Channel Economics
        </Badge>

        <div className="flex items-center gap-2 font-mono text-xs">
          <Badge className="bg-emerald-600 text-white font-mono text-xs px-2.5 py-1">
            Top ROI: {topChannelByRoi}
          </Badge>
        </div>
      </div>

      {/* Channel Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {channels.map((ch) => (
          <Card key={ch.channel} className="border-zinc-200 dark:border-zinc-800 shadow-sm flex flex-col justify-between">
            <CardHeader className="pb-2">
              <div className="flex items-start justify-between">
                <div>
                  <CardTitle className="text-sm font-semibold">{ch.label}</CardTitle>
                  <CardDescription className="text-[11px] font-mono mt-0.5">
                    Unit Cost: {ch.unitCost}
                  </CardDescription>
                </div>
                <Badge
                  variant="outline"
                  className={`text-[9px] uppercase font-mono ${
                    ch.channel === 'whatsapp'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                      : ch.channel === 'call'
                      ? 'bg-amber-50 text-amber-700 border-amber-300'
                      : ch.channel === 'sms'
                      ? 'bg-blue-50 text-blue-700 border-blue-300'
                      : 'bg-purple-50 text-purple-700 border-purple-300'
                  }`}
                >
                  {ch.channel}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 pt-0 text-xs font-mono">
              <div className="space-y-1.5 p-2.5 bg-zinc-50 dark:bg-zinc-900/60 rounded border border-zinc-200 dark:border-zinc-800 text-[11px]">
                <div className="flex justify-between">
                  <span className="text-zinc-500">Total Sent:</span>
                  <span className="font-bold text-zinc-800 dark:text-zinc-200">
                    {ch.dispatched.toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-500">Reach / Connect:</span>
                  <span className="text-emerald-600 font-bold">{ch.successRate}%</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-500">Positive Leads:</span>
                  <span className="font-bold text-blue-600">{ch.responsesOrPositive.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-500">Response %:</span>
                  <span className="font-bold text-zinc-700 dark:text-zinc-300">{ch.responseRate}%</span>
                </div>
              </div>

              <div className="flex justify-between items-baseline pt-1 border-t border-zinc-100 dark:border-zinc-800">
                <span className="text-zinc-500 text-[10px]">Cost / Lead:</span>
                <span className="text-base font-bold text-emerald-600">{ch.costPerPositive}</span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Comprehensive Channel Economics Table */}
      <Card className="border-zinc-200 dark:border-zinc-800 shadow-sm">
        <CardHeader className="pb-3 border-b border-zinc-200 dark:border-zinc-800">
          <CardTitle className="text-sm font-semibold">Comparative Channel Unit Economics</CardTitle>
          <CardDescription className="text-xs">
            Direct operational comparison of carrier expenses against trade lead generation efficiency.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/75 dark:bg-zinc-900/50 text-zinc-500 font-mono uppercase text-[10px]">
                  <th className="py-2.5 px-4">Channel & Medium</th>
                  <th className="py-2.5 px-4 font-mono">Dispatched</th>
                  <th className="py-2.5 px-4 font-mono">Reach / Connect %</th>
                  <th className="py-2.5 px-4 font-mono">Positive Leads</th>
                  <th className="py-2.5 px-4 font-mono">Conversion %</th>
                  <th className="py-2.5 px-4 font-mono">Total Spend</th>
                  <th className="py-2.5 px-4 font-mono text-right">Cost / Lead</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {channels.map((ch) => (
                  <tr key={ch.channel} className="hover:bg-zinc-50/50 dark:hover:bg-zinc-900/30">
                    <td className="py-3 px-4 font-semibold text-zinc-800 dark:text-zinc-200">
                      {ch.label}
                    </td>
                    <td className="py-3 px-4 font-mono font-bold text-zinc-900 dark:text-zinc-100">
                      {ch.dispatched.toLocaleString()}
                    </td>
                    <td className="py-3 px-4 font-mono font-medium text-emerald-600 dark:text-emerald-400">
                      {ch.successRate}%
                    </td>
                    <td className="py-3 px-4 font-mono font-bold text-blue-600 dark:text-blue-400">
                      {ch.responsesOrPositive.toLocaleString()}
                    </td>
                    <td className="py-3 px-4 font-mono text-zinc-700 dark:text-zinc-300">
                      {ch.responseRate}%
                    </td>
                    <td className="py-3 px-4 font-mono text-zinc-600 dark:text-zinc-400">
                      {ch.totalSpend}
                    </td>
                    <td className="py-3 px-4 font-mono font-bold text-emerald-600 dark:text-emerald-400 text-right">
                      {ch.costPerPositive}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

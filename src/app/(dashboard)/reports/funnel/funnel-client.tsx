'use client';

import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  TrendingUp,
  ArrowDown,
  Filter,
  Users,
  CheckCircle2,
  AlertTriangle,
  Layers,
  Sparkles,
} from 'lucide-react';
import { FunnelStageItem } from '@/app/actions/report-actions';

interface FunnelClientProps {
  stages: FunnelStageItem[];
  overallConversionRate: number;
}

export function FunnelClient({ stages, overallConversionRate }: FunnelClientProps) {
  return (
    <div className="w-full space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between gap-2.5">
        <Badge variant="outline" className="text-[10px] uppercase font-mono tracking-wider bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border-emerald-300 dark:border-emerald-800">
          Multi-Stage Pipeline
        </Badge>

        <div className="flex items-center gap-3">
          <div className="text-right font-mono">
            <div className="text-zinc-500 text-[10px]">End-to-End Conversion</div>
            <div className="text-lg font-bold text-emerald-600 dark:text-emerald-400">
              {overallConversionRate}% of Base
            </div>
          </div>
        </div>
      </div>

      {/* Empty Database Notice */}
      {(!stages[0] || stages[0].count === 0) && (
        <Card className="border-dashed border-zinc-300 dark:border-zinc-700 bg-zinc-50/50 dark:bg-zinc-900/40 p-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-400">
                <Users className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  No contacts indexed in database yet
                </p>
                <p className="text-[11px] text-zinc-500">
                  Import contacts via CSV or add them manually to begin tracking multi-stage conversion across outreach, connected calls, and buyer onboarding.
                </p>
              </div>
            </div>
            <a href="/contacts/import" className="shrink-0">
              <Button size="sm" className="h-8 text-xs gap-1.5">
                <Sparkles className="h-3.5 w-3.5" />
                Import Contacts
              </Button>
            </a>
          </div>
        </Card>
      )}

      {/* Funnel Visualization Cards */}
      <div className="space-y-3">
        {stages.map((st, idx) => {
          const barWidth = Math.max(12, st.percentageOfTop);
          const isFinal = idx === stages.length - 1;

          return (
            <Card key={st.stage} className="border-zinc-200 dark:border-zinc-800 shadow-sm overflow-hidden">
              <CardContent className="p-4 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="h-6 w-6 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center font-mono font-bold text-xs text-zinc-600 dark:text-zinc-300 shrink-0">
                      {idx + 1}
                    </div>
                    <div>
                      <div className="font-semibold text-xs text-zinc-900 dark:text-zinc-100">
                        {st.stage}
                      </div>
                      <div className="text-[11px] text-zinc-500">{st.description}</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 font-mono text-xs text-right">
                    <div>
                      <span className="text-zinc-500 text-[10px] block">Volume</span>
                      <span className="font-bold text-sm text-zinc-900 dark:text-zinc-50">
                        {st.count.toLocaleString()}
                      </span>
                    </div>

                    {idx > 0 && (
                      <div className="border-l border-zinc-200 dark:border-zinc-800 pl-3">
                        <span className="text-zinc-500 text-[10px] block">Stage Conv.</span>
                        <span className="font-bold text-emerald-600 dark:text-emerald-400">
                          {st.conversionFromPrevious}%
                        </span>
                      </div>
                    )}

                    <div className="border-l border-zinc-200 dark:border-zinc-800 pl-3">
                      <span className="text-zinc-500 text-[10px] block">Of Total</span>
                      <span className="font-semibold text-zinc-700 dark:text-zinc-300">
                        {st.percentageOfTop}%
                      </span>
                    </div>
                  </div>
                </div>

                {/* Progress Width Bar */}
                <div className="w-full bg-zinc-100 dark:bg-zinc-800/80 h-2.5 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      isFinal
                        ? 'bg-emerald-500'
                        : idx === 0
                        ? 'bg-blue-600'
                        : idx === 1
                        ? 'bg-indigo-500'
                        : idx === 2
                        ? 'bg-purple-500'
                        : 'bg-primary'
                    }`}
                    style={{ width: `${barWidth}%` }}
                  />
                </div>

                {/* Drop-off Callout */}
                {idx > 0 && (
                  <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400 pt-1">
                    <span className="flex items-center gap-1 text-red-500">
                      <ArrowDown className="h-3 w-3" />
                      Drop-off: {st.dropOffCount.toLocaleString()} leads ({st.dropOffRate}%)
                    </span>
                    <span>Retargeting Pool: {st.dropOffCount.toLocaleString()} contacts</span>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Funnel Stage Breakdown Table */}
      <Card className="border-zinc-200 dark:border-zinc-800 shadow-sm">
        <CardHeader className="pb-3 border-b border-zinc-200 dark:border-zinc-800">
          <CardTitle className="text-sm font-semibold">Stage Progression & Drop-off Diagnostics</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/75 dark:bg-zinc-900/50 text-zinc-500 font-mono uppercase text-[10px]">
                  <th className="py-2.5 px-4">Funnel Milestone</th>
                  <th className="py-2.5 px-4 font-mono">Count</th>
                  <th className="py-2.5 px-4 font-mono">Stage Conversion</th>
                  <th className="py-2.5 px-4 font-mono">Drop-off Volume</th>
                  <th className="py-2.5 px-4 font-mono">Drop-off Rate</th>
                  <th className="py-2.5 px-4 text-right">Health Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {stages.map((st, idx) => (
                  <tr key={st.stage} className="hover:bg-zinc-50/50 dark:hover:bg-zinc-900/30">
                    <td className="py-3 px-4 font-semibold text-zinc-800 dark:text-zinc-200">
                      {st.stage}
                    </td>
                    <td className="py-3 px-4 font-mono font-bold text-zinc-900 dark:text-zinc-100">
                      {st.count.toLocaleString()}
                    </td>
                    <td className="py-3 px-4 font-mono font-medium text-emerald-600 dark:text-emerald-400">
                      {idx === 0 ? '100.0%' : `${st.conversionFromPrevious}%`}
                    </td>
                    <td className="py-3 px-4 font-mono text-zinc-500">
                      {idx === 0 ? '—' : st.dropOffCount.toLocaleString()}
                    </td>
                    <td className="py-3 px-4 font-mono text-red-600 dark:text-red-400">
                      {idx === 0 ? '—' : `${st.dropOffRate}%`}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {st.count === 0 ? (
                        <Badge variant="outline" className="bg-zinc-100 text-zinc-600 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-400 font-mono text-[10px]">
                          NO DATA
                        </Badge>
                      ) : st.dropOffRate > 75 ? (
                        <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-950/40 dark:text-amber-400 font-mono text-[10px]">
                          DROP-OFF ALERT
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-400 font-mono text-[10px]">
                          HEALTHY
                        </Badge>
                      )}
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

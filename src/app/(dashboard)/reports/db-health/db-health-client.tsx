'use client';

import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Database,
  Building2,
  CheckCircle2,
  PhoneCall,
  Mail,
  ShieldAlert,
  MapPin,
  Layers,
  Download,
  Sparkles,
} from 'lucide-react';
import { DatabaseHealthReport } from '@/app/actions/report-actions';

interface DbHealthClientProps {
  report: DatabaseHealthReport;
}

export function DbHealthClient({ report }: DbHealthClientProps) {
  const { summary, stateDistribution, industryDistribution } = report;

  return (
    <div className="w-full space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between gap-2.5">
        <Badge variant="outline" className="text-[10px] uppercase font-mono tracking-wider bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border-emerald-300 dark:border-emerald-800">
          Coverage Healthy
        </Badge>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" className="h-8 text-xs gap-1.5" disabled>
            <Download className="h-3.5 w-3.5" />
            Export Coverage Audit
          </Button>
        </div>
      </div>

      {/* Summary KPI Cards Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <Card className="border-zinc-200 dark:border-zinc-800 shadow-sm">
          <CardContent className="p-4">
            <div className="text-zinc-500 text-xs font-medium flex items-center justify-between">
              <span>Total Contacts</span>
              <Database className="h-4 w-4 text-zinc-400" />
            </div>
            <div className="text-2xl font-bold font-mono text-zinc-900 dark:text-zinc-50 mt-2">
              {summary.totalContacts.toLocaleString()}
            </div>
            <div className="text-[11px] text-zinc-500 mt-1 font-mono">
              Indexed Universe
            </div>
          </CardContent>
        </Card>

        <Card className="border-zinc-200 dark:border-zinc-800 shadow-sm">
          <CardContent className="p-4">
            <div className="text-zinc-500 text-xs font-medium flex items-center justify-between">
              <span>Total Companies</span>
              <Building2 className="h-4 w-4 text-zinc-400" />
            </div>
            <div className="text-2xl font-bold font-mono text-zinc-900 dark:text-zinc-50 mt-2">
              {summary.totalCompanies.toLocaleString()}
            </div>
            <div className="text-[11px] text-zinc-500 mt-1 font-mono">
              Unique Entities
            </div>
          </CardContent>
        </Card>

        <Card className="border-zinc-200 dark:border-zinc-800 shadow-sm">
          <CardContent className="p-4">
            <div className="text-zinc-500 text-xs font-medium flex items-center justify-between">
              <span>Phone Validity</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            </div>
            <div className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-2">
              {summary.phoneValidRate}%
            </div>
            <div className="text-[11px] text-zinc-500 mt-1 font-mono">
              E.164 (+91) Normalised
            </div>
          </CardContent>
        </Card>

        <Card className="border-zinc-200 dark:border-zinc-800 shadow-sm">
          <CardContent className="p-4">
            <div className="text-zinc-500 text-xs font-medium flex items-center justify-between">
              <span>Corporate Email Fill</span>
              <Mail className="h-4 w-4 text-blue-500" />
            </div>
            <div className="text-2xl font-bold font-mono text-blue-600 dark:text-blue-400 mt-2">
              {summary.emailFillRate}%
            </div>
            <div className="text-[11px] text-zinc-500 mt-1 font-mono">
              Apollo Verified
            </div>
          </CardContent>
        </Card>

        <Card className="border-zinc-200 dark:border-zinc-800 shadow-sm">
          <CardContent className="p-4">
            <div className="text-zinc-500 text-xs font-medium flex items-center justify-between">
              <span>DND Suppressed</span>
              <ShieldAlert className="h-4 w-4 text-amber-500" />
            </div>
            <div className="text-2xl font-bold font-mono text-zinc-900 dark:text-zinc-50 mt-2">
              {summary.dndSuppressedRate}%
            </div>
            <div className="text-[11px] text-zinc-500 mt-1 font-mono">
              Blocked Pre-Dial
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Two Column Grid: State Distribution & Industry Coverage */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* State Geographical Distribution */}
        <Card className="border-zinc-200 dark:border-zinc-800 shadow-sm">
          <CardHeader className="pb-3 border-b border-zinc-200 dark:border-zinc-800">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-zinc-500" />
                <CardTitle className="text-sm font-semibold">Indian State Coverage</CardTitle>
              </div>
              <span className="text-[11px] text-zinc-400 font-mono">Top 10 Manufacturing Corridors</span>
            </div>
          </CardHeader>
          <CardContent className="p-4 space-y-3">
            {stateDistribution.length === 0 ? (
              <div className="py-8 text-center text-zinc-500">
                <MapPin className="h-6 w-6 text-zinc-400 mx-auto mb-1.5" />
                <p className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  No state location data recorded yet
                </p>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  Import contacts with city and state values to populate geographic coverage.
                </p>
              </div>
            ) : (
              stateDistribution.map((st) => (
                <div key={st.state} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="font-semibold text-zinc-800 dark:text-zinc-200">{st.state}</span>
                    <div className="space-x-2 text-zinc-500">
                      <span>{st.count.toLocaleString()}</span>
                      <span className="font-bold text-zinc-700 dark:text-zinc-300">({st.percentage}%)</span>
                    </div>
                  </div>
                  <div className="w-full bg-zinc-100 dark:bg-zinc-800 h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-primary h-full rounded-full"
                      style={{ width: `${Math.min(100, Math.max(5, st.percentage))}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Industry Sector Distribution */}
        <Card className="border-zinc-200 dark:border-zinc-800 shadow-sm">
          <CardHeader className="pb-3 border-b border-zinc-200 dark:border-zinc-800">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-zinc-500" />
                <CardTitle className="text-sm font-semibold">Industrial Sector Penetration</CardTitle>
              </div>
              <span className="text-[11px] text-zinc-400 font-mono">Core Commodities</span>
            </div>
          </CardHeader>
          <CardContent className="p-4 space-y-3">
            {industryDistribution.length === 0 ? (
              <div className="py-8 text-center text-zinc-500">
                <Layers className="h-6 w-6 text-zinc-400 mx-auto mb-1.5" />
                <p className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  No company industry sectors recorded yet
                </p>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  Associated companies will show sector concentration across steel, chemicals, and plastics here.
                </p>
              </div>
            ) : (
              industryDistribution.map((ind) => (
                <div key={ind.industry} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="font-semibold text-zinc-800 dark:text-zinc-200">{ind.industry}</span>
                    <div className="space-x-2 text-zinc-500">
                      <span>{ind.count.toLocaleString()}</span>
                      <span className="font-bold text-zinc-700 dark:text-zinc-300">({ind.percentage}%)</span>
                    </div>
                  </div>
                  <div className="w-full bg-zinc-100 dark:bg-zinc-800 h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-indigo-500 h-full rounded-full"
                      style={{ width: `${Math.min(100, Math.max(5, ind.percentage))}%` }}
                    />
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

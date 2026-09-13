import { requireRole } from '@/lib/auth/session';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Settings,
  ShieldAlert,
  Clock,
  Target,
  PhoneCall,
  Save,
  Sliders,
  CheckCircle2,
  Users,
  Users2,
  Radio,
  Activity,
  SlidersHorizontal,
} from 'lucide-react';
import Link from 'next/link';

export const metadata = {
  title: 'System Settings & Operational Policies | Procucev Reach',
  description: 'Global calling policies, follow-up SLA thresholds, and compliance rules.',
};

export default async function AdminSettingsPage() {
  await requireRole(['admin']);

  return (
    <div className="w-full space-y-4">
      {/* Settings Module Quick Tabs */}
      <div className="flex items-center gap-1.5 border-b border-zinc-200 dark:border-zinc-800 pb-2 overflow-x-auto text-xs">
        <Link
          href="/admin/settings"
          className="px-3 py-1.5 rounded-md bg-[#003882] text-white font-semibold flex items-center gap-1.5 shrink-0"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          System Policies
        </Link>
        <Link
          href="/admin/users"
          className="px-3 py-1.5 rounded-md text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center gap-1.5 shrink-0 transition-colors"
        >
          <Users className="w-3.5 h-3.5" />
          User Management
        </Link>
        <Link
          href="/admin/teams"
          className="px-3 py-1.5 rounded-md text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center gap-1.5 shrink-0 transition-colors"
        >
          <Users2 className="w-3.5 h-3.5" />
          Calling Teams
        </Link>
        <Link
          href="/admin/integrations"
          className="px-3 py-1.5 rounded-md text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center gap-1.5 shrink-0 transition-colors"
        >
          <Radio className="w-3.5 h-3.5" />
          Integrations
        </Link>
        <Link
          href="/admin/audit-log"
          className="px-3 py-1.5 rounded-md text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center gap-1.5 shrink-0 transition-colors"
        >
          <Activity className="w-3.5 h-3.5" />
          Audit Trail
        </Link>
      </div>

      <div className="flex items-center justify-between gap-2.5">
        <Badge variant="outline" className="text-[10px] uppercase font-mono tracking-wider bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border-emerald-300 dark:border-emerald-800">
          Enforced
        </Badge>

        <div className="flex items-center gap-2">
          <Button size="sm" className="h-8 text-xs gap-1.5" disabled>
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
            Policies Synchronized
          </Button>
        </div>
      </div>

      <div className="space-y-6">
        {/* SLA & Escalations */}
        <Card className="border-zinc-200 dark:border-zinc-800 shadow-sm">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-400">
                <Clock className="h-4 w-4" />
              </div>
              <div>
                <CardTitle className="text-sm font-semibold">Follow-Up SLA & Escalation Thresholds</CardTitle>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4 pt-1">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="border border-zinc-200 dark:border-zinc-800 rounded-lg p-3.5 space-y-1.5 bg-zinc-50/50 dark:bg-zinc-900/30">
                <label className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  Overdue SLA Escalation Window
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    defaultValue={4}
                    readOnly
                    className="w-20 px-2.5 py-1 text-xs font-mono font-bold bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded text-zinc-900 dark:text-zinc-100"
                  />
                  <span className="text-xs text-zinc-500">Hours</span>
                </div>
                <p className="text-[11px] text-zinc-500">
                  When a callback exceeds 4 hours past its scheduled time, it is flagged as SLA Escalated and notified to the Team Lead.
                </p>
              </div>

              <div className="border border-zinc-200 dark:border-zinc-800 rounded-lg p-3.5 space-y-1.5 bg-zinc-50/50 dark:bg-zinc-900/30">
                <label className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  Excessive Reschedule Warning Flag
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    defaultValue={3}
                    readOnly
                    className="w-20 px-2.5 py-1 text-xs font-mono font-bold bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded text-zinc-900 dark:text-zinc-100"
                  />
                  <span className="text-xs text-zinc-500">Reschedules</span>
                </div>
                <p className="text-[11px] text-zinc-500">
                  Follow-ups postponed 3 or more times display an amber warning badge for managerial audit.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Telecaller Productivity Target */}
        <Card className="border-zinc-200 dark:border-zinc-800 shadow-sm">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-400">
                <Target className="h-4 w-4" />
              </div>
              <div>
                <CardTitle className="text-sm font-semibold">Telecaller Daily Calling Target (KPI)</CardTitle>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4 pt-1">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="border border-zinc-200 dark:border-zinc-800 rounded-lg p-3.5 space-y-1.5 bg-zinc-50/50 dark:bg-zinc-900/30">
                <label className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  Standard Caller Daily Dials
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    defaultValue={80}
                    readOnly
                    className="w-24 px-2.5 py-1 text-xs font-mono font-bold bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded text-zinc-900 dark:text-zinc-100"
                  />
                  <span className="text-xs text-zinc-500">Dials / day / caller</span>
                </div>
                <p className="text-[11px] text-zinc-500">
                  Target for Tier-1 outbound campaigns in the B2B industrial catalog outreach segment.
                </p>
              </div>

              <div className="border border-zinc-200 dark:border-zinc-800 rounded-lg p-3.5 space-y-1.5 bg-zinc-50/50 dark:bg-zinc-900/30">
                <label className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  Auto-Save Draft Interval
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    defaultValue={10}
                    readOnly
                    className="w-20 px-2.5 py-1 text-xs font-mono font-bold bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded text-zinc-900 dark:text-zinc-100"
                  />
                  <span className="text-xs text-zinc-500">Seconds</span>
                </div>
                <p className="text-[11px] text-zinc-500">
                  Unsaved notes typed in the calling workstation are autosaved locally every 10 seconds.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Regulatory & Compliance */}
        <Card className="border-zinc-200 dark:border-zinc-800 shadow-sm">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400">
                <ShieldAlert className="h-4 w-4" />
              </div>
              <div>
                <CardTitle className="text-sm font-semibold">Regulatory Compliance & Suppression (TRAI / DLT)</CardTitle>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 pt-1">
            <div className="space-y-2">
              <div className="flex items-center justify-between p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/30">
                <div>
                  <div className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                    Mandatory Disposition on Call Termination
                  </div>
                  <div className="text-[11px] text-zinc-500">
                    Call workstation locks queue advancement until an approved disposition is selected.
                  </div>
                </div>
                <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/30 dark:text-emerald-400 font-mono text-[10px]">
                  ACTIVE
                </Badge>
              </div>

              <div className="flex items-center justify-between p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/30">
                <div>
                  <div className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                    Pre-Dial DND Suppression Lookup
                  </div>
                  <div className="text-[11px] text-zinc-500">
                    Numbers present in the company DND suppression table are automatically suppressed from auto-dial queues.
                  </div>
                </div>
                <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/30 dark:text-emerald-400 font-mono text-[10px]">
                  ACTIVE
                </Badge>
              </div>

              <div className="flex items-center justify-between p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/30">
                <div>
                  <div className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                    Caller PII Phone Masking
                  </div>
                  <div className="text-[11px] text-zinc-500">
                    Contacts shown to Callers and Viewers display masked numbers (+91 98****4321) to prevent lead leakage.
                  </div>
                </div>
                <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/30 dark:text-emerald-400 font-mono text-[10px]">
                  ACTIVE
                </Badge>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

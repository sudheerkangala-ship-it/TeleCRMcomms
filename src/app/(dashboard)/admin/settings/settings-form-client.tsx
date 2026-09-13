'use client';

import { useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Clock,
  Target,
  ShieldAlert,
  Save,
  CheckCircle2,
  Users,
  Users2,
  Radio,
  Activity,
  SlidersHorizontal,
  RotateCw,
} from 'lucide-react';
import Link from 'next/link';
import { SystemSettingsConfig, saveSystemSettingsConfig } from '@/app/actions/user-actions';
import { toast } from 'sonner';

interface SettingsFormClientProps {
  initialConfig: SystemSettingsConfig;
}

export function SettingsFormClient({ initialConfig }: SettingsFormClientProps) {
  const [config, setConfig] = useState<SystemSettingsConfig>(initialConfig);
  const [isSaving, setIsSaving] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);

  const handleChange = <K extends keyof SystemSettingsConfig>(
    field: K,
    val: SystemSettingsConfig[K]
  ) => {
    setConfig((prev) => ({ ...prev, [field]: val }));
    setHasChanges(true);
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const res = await saveSystemSettingsConfig(config);
      if (res.success) {
        toast.success('System policies and operational thresholds saved successfully');
        setHasChanges(false);
      } else {
        toast.error(res.error || 'Failed to save settings');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unexpected error saving settings';
      toast.error(msg);
    } finally {
      setIsSaving(false);
    }
  };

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
        <div className="flex items-center gap-2">
          <Badge
            variant="outline"
            className="text-[10px] uppercase font-mono tracking-wider bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border-emerald-300 dark:border-emerald-800"
          >
            Live Database Synced
          </Badge>
          {hasChanges && (
            <Badge
              variant="outline"
              className="text-[10px] uppercase font-mono tracking-wider bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-950/40 dark:text-amber-400"
            >
              Unsaved Changes
            </Badge>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            onClick={handleSave}
            disabled={isSaving || !hasChanges}
            className="h-8 text-xs gap-1.5 bg-[#FF4D00] hover:bg-[#E04400] text-white shadow-sm"
          >
            {isSaving ? (
              <>
                <RotateCw className="h-3.5 w-3.5 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="h-3.5 w-3.5" />
                Save Policies
              </>
            )}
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
                <label className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 block">
                  Overdue SLA Escalation Window
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={72}
                    value={config.overdueSlaHours}
                    onChange={(e) => handleChange('overdueSlaHours', Math.max(1, Number(e.target.value)))}
                    className="w-20 px-2.5 py-1 text-xs font-mono font-bold bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 rounded text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                  <span className="text-xs text-zinc-500">Hours</span>
                </div>
                <p className="text-[11px] text-zinc-500">
                  When a callback exceeds {config.overdueSlaHours} hours past its scheduled time, it is flagged as SLA Escalated and notified to the Team Lead.
                </p>
              </div>

              <div className="border border-zinc-200 dark:border-zinc-800 rounded-lg p-3.5 space-y-1.5 bg-zinc-50/50 dark:bg-zinc-900/30">
                <label className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 block">
                  Excessive Reschedule Warning Flag
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={config.excessiveRescheduleCount}
                    onChange={(e) => handleChange('excessiveRescheduleCount', Math.max(1, Number(e.target.value)))}
                    className="w-20 px-2.5 py-1 text-xs font-mono font-bold bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 rounded text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                  <span className="text-xs text-zinc-500">Reschedules</span>
                </div>
                <p className="text-[11px] text-zinc-500">
                  Follow-ups postponed {config.excessiveRescheduleCount} or more times display an amber warning badge for managerial audit.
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
                <label className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 block">
                  Standard Caller Daily Dials
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={10}
                    max={200}
                    value={config.dailyDialsTarget}
                    onChange={(e) => handleChange('dailyDialsTarget', Math.max(1, Number(e.target.value)))}
                    className="w-24 px-2.5 py-1 text-xs font-mono font-bold bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 rounded text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                  <span className="text-xs text-zinc-500">Dials / day / caller</span>
                </div>
                <p className="text-[11px] text-zinc-500">
                  Target for Tier-1 outbound campaigns in the B2B industrial catalog outreach segment.
                </p>
              </div>

              <div className="border border-zinc-200 dark:border-zinc-800 rounded-lg p-3.5 space-y-1.5 bg-zinc-50/50 dark:bg-zinc-900/30">
                <label className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 block">
                  Auto-Save Draft Interval
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={3}
                    max={60}
                    value={config.autoSaveIntervalSeconds}
                    onChange={(e) => handleChange('autoSaveIntervalSeconds', Math.max(1, Number(e.target.value)))}
                    className="w-20 px-2.5 py-1 text-xs font-mono font-bold bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 rounded text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                  <span className="text-xs text-zinc-500">Seconds</span>
                </div>
                <p className="text-[11px] text-zinc-500">
                  Unsaved notes typed in the calling workstation are autosaved locally every {config.autoSaveIntervalSeconds} seconds.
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
              <div
                onClick={() => handleChange('mandatoryDisposition', !config.mandatoryDisposition)}
                className="flex items-center justify-between p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/30 cursor-pointer hover:bg-zinc-100/60 dark:hover:bg-zinc-800/40 transition-colors"
              >
                <div>
                  <div className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                    Mandatory Disposition on Call Termination
                  </div>
                  <div className="text-[11px] text-zinc-500">
                    Call workstation locks queue advancement until an approved disposition is selected.
                  </div>
                </div>
                <Badge
                  variant="outline"
                  className={`font-mono text-[10px] ${
                    config.mandatoryDisposition
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/30 dark:text-emerald-400'
                      : 'bg-zinc-100 text-zinc-500 border-zinc-300 dark:bg-zinc-800 dark:text-zinc-400'
                  }`}
                >
                  {config.mandatoryDisposition ? 'ENFORCED' : 'OPTIONAL'}
                </Badge>
              </div>

              <div
                onClick={() => handleChange('preDialDndSuppression', !config.preDialDndSuppression)}
                className="flex items-center justify-between p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/30 cursor-pointer hover:bg-zinc-100/60 dark:hover:bg-zinc-800/40 transition-colors"
              >
                <div>
                  <div className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                    Pre-Dial DND Suppression Lookup
                  </div>
                  <div className="text-[11px] text-zinc-500">
                    Numbers present in the company DND suppression table are automatically suppressed from auto-dial queues.
                  </div>
                </div>
                <Badge
                  variant="outline"
                  className={`font-mono text-[10px] ${
                    config.preDialDndSuppression
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/30 dark:text-emerald-400'
                      : 'bg-zinc-100 text-zinc-500 border-zinc-300 dark:bg-zinc-800 dark:text-zinc-400'
                  }`}
                >
                  {config.preDialDndSuppression ? 'ACTIVE' : 'DISABLED'}
                </Badge>
              </div>

              <div
                onClick={() => handleChange('piiPhoneMasking', !config.piiPhoneMasking)}
                className="flex items-center justify-between p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/30 cursor-pointer hover:bg-zinc-100/60 dark:hover:bg-zinc-800/40 transition-colors"
              >
                <div>
                  <div className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                    Caller PII Phone Masking
                  </div>
                  <div className="text-[11px] text-zinc-500">
                    Contacts shown to Callers and Viewers display masked numbers (+91 98****4321) to prevent lead leakage.
                  </div>
                </div>
                <Badge
                  variant="outline"
                  className={`font-mono text-[10px] ${
                    config.piiPhoneMasking
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/30 dark:text-emerald-400'
                      : 'bg-zinc-100 text-zinc-500 border-zinc-300 dark:bg-zinc-800 dark:text-zinc-400'
                  }`}
                >
                  {config.piiPhoneMasking ? 'MASKED' : 'UNMASKED'}
                </Badge>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

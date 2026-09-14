'use client';

import { useState, useTransition } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  LayoutDashboard,
  Users,
  HeartPulse,
  Target,
  Calendar,
  RefreshCw,
} from 'lucide-react';
import {
  DateRangePreset,
  DashboardOverviewData,
  DashboardTeamsData,
  DashboardHealthData,
  DashboardCockpitData,
  getDashboardOverview,
  getDashboardTeams,
} from '@/app/actions/dashboard-actions';

import { TabOverview } from './tabs/tab-overview';
import { TabTeams } from './tabs/tab-teams';
import { TabHealth } from './tabs/tab-health';
import { TabCockpit } from './tabs/tab-cockpit';

export type DashboardTabType = 'overview' | 'teams' | 'health' | 'cockpit';

interface DashboardClientProps {
  initialTab?: DashboardTabType;
  initialOverviewData: DashboardOverviewData;
  initialTeamsData: DashboardTeamsData;
  initialHealthData: DashboardHealthData;
  initialCockpitData: DashboardCockpitData;
}

export function DashboardClient({
  initialTab = 'overview',
  initialOverviewData,
  initialTeamsData,
  initialHealthData,
  initialCockpitData,
}: DashboardClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Tab state (defaults to initialTab or URL param)
  const tabParam = (searchParams.get('tab') as DashboardTabType) || initialTab;
  const [activeTab, setActiveTab] = useState<DashboardTabType>(tabParam);
  const [prevTabParam, setPrevTabParam] = useState(tabParam);

  if (prevTabParam !== tabParam) {
    setPrevTabParam(tabParam);
    setActiveTab(tabParam);
  }

  // Date range state
  const [dateRange, setDateRange] = useState<DateRangePreset>('today');
  const [isPending, startTransition] = useTransition();

  // Live state for data
  const [overviewData, setOverviewData] = useState<DashboardOverviewData>(initialOverviewData);
  const [teamsData, setTeamsData] = useState<DashboardTeamsData>(initialTeamsData);
  const [healthData] = useState<DashboardHealthData>(initialHealthData);
  const [cockpitData] = useState<DashboardCockpitData>(initialCockpitData);

  const handleTabChange = (tab: DashboardTabType) => {
    setActiveTab(tab);
    const params = new URLSearchParams(searchParams.toString());
    params.set('tab', tab);
    router.replace(`/dashboard?${params.toString()}`, { scroll: false });
  };

  const handleDateRangeChange = (preset: DateRangePreset) => {
    setDateRange(preset);
    startTransition(async () => {
      try {
        const [newOverview, newTeams] = await Promise.all([
          getDashboardOverview(preset),
          getDashboardTeams(preset),
        ]);
        setOverviewData(newOverview);
        setTeamsData(newTeams);
      } catch (err) {
        console.error('Failed to reload metrics for preset:', preset, err);
      }
    });
  };

  const datePresets: Array<{ key: DateRangePreset; label: string; tooltip: string }> = [
    { key: 'today', label: 'Today', tooltip: 'Today' },
    { key: 'yesterday', label: 'Yesterday', tooltip: 'Yesterday' },
    { key: 'week', label: '7D', tooltip: 'Last 7 Days' },
    { key: 'month', label: 'MTD', tooltip: 'Month to Date' },
  ];

  const tabs: Array<{ id: DashboardTabType; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'teams', label: 'Team Operations', icon: Users },
    { id: 'health', label: 'Pipeline & Follow-up Health', icon: HeartPulse },
    { id: 'cockpit', label: 'My Cockpit', icon: Target },
  ];

  return (
    <div className="w-full space-y-2.5">
      {/* TOP CONTROLS BAR: SUBTABS SELECTOR + COMPACT DATE RANGE PRESETS */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-zinc-200 dark:border-zinc-800">
        {/* Subtabs Pill Switcher */}
        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-zinc-100 dark:bg-zinc-800/80 border border-zinc-200 dark:border-zinc-700/60 overflow-x-auto select-none shrink-0">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;

            return (
              <button
                key={tab.id}
                onClick={() => handleTabChange(tab.id)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-[#00265c] text-white shadow-xs border border-blue-400/30'
                    : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-zinc-700/60'
                }`}
              >
                <Icon
                  className={`w-3.5 h-3.5 ${
                    isActive ? 'text-[#00D2FF]' : 'text-zinc-500 dark:text-zinc-400'
                  }`}
                />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Compact Date Range Presets (applicable to Overview & Teams tabs) */}
        {(activeTab === 'overview' || activeTab === 'teams') && (
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="flex items-center gap-0.5 p-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 text-xs font-medium">
              <span className="p-1 text-zinc-400 flex items-center" title="Date Range">
                <Calendar className="w-3 h-3 text-zinc-400" />
              </span>
              {datePresets.map((preset) => (
                <button
                  key={preset.key}
                  onClick={() => handleDateRangeChange(preset.key)}
                  disabled={isPending}
                  title={preset.tooltip}
                  className={`px-2 py-0.5 rounded text-[11px] font-medium transition-all cursor-pointer ${
                    dateRange === preset.key
                      ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs font-semibold'
                      : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            {isPending && (
              <div className="flex items-center text-[10px] text-blue-600 font-mono">
                <RefreshCw className="w-3 h-3 animate-spin" />
              </div>
            )}
          </div>
        )}
      </div>

      {/* ACTIVE TAB CONTENT */}
      <div>
        {activeTab === 'overview' && (
          <TabOverview data={overviewData} dateRange={dateRange} />
        )}
        {activeTab === 'teams' && (
          <TabTeams data={teamsData} dateRange={dateRange} />
        )}
        {activeTab === 'health' && (
          <TabHealth data={healthData} />
        )}
        {activeTab === 'cockpit' && (
          <TabCockpit data={cockpitData} />
        )}
      </div>
    </div>
  );
}

import { Suspense } from 'react';
import { getCurrentUser } from '@/lib/auth/session';
import { redirect } from 'next/navigation';
import {
  getDashboardOverview,
  getDashboardTeams,
  getDashboardHealth,
  getDashboardCockpit,
} from '@/app/actions/dashboard-actions';
import { DashboardClient } from './dashboard-client';

export const metadata = {
  title: 'Operations Dashboard | Procucev Reach',
  description: 'Real-time calling operations, team performance, conversion milestones, and agent cockpit.',
};

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }

  // Fetch initial data concurrently on server
  const [overviewData, teamsData, healthData, cockpitData] = await Promise.all([
    getDashboardOverview('today'),
    getDashboardTeams('today'),
    getDashboardHealth(),
    getDashboardCockpit(),
  ]);

  return (
    <div className="p-4 sm:p-6 space-y-4 max-w-7xl mx-auto w-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
            Operations Command Center
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Real-time outreach pulse, team throughput, milestone conversions, and follow-up discipline.
          </p>
        </div>
      </div>

      <Suspense fallback={
        <div className="p-12 text-center text-sm text-zinc-400 animate-pulse">
          Loading command center metrics...
        </div>
      }>
        <DashboardClient
          initialOverviewData={overviewData}
          initialTeamsData={teamsData}
          initialHealthData={healthData}
          initialCockpitData={cockpitData}
        />
      </Suspense>
    </div>
  );
}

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
    <div className="w-full space-y-2.5 pb-4">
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

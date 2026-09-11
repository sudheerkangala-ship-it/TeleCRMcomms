import { getCurrentUser } from '@/lib/auth/session';
import { getCallerProductivityReport } from '@/app/actions/report-actions';
import { ProductivityClient } from './productivity-client';
import { redirect } from 'next/navigation';

export const metadata = {
  title: 'Caller Productivity Leaderboard | Procucev Reach',
  description: 'Telecalling agent productivity, daily connect rates, talk durations, and goal attainment tracking.',
};

export default async function ProductivityPage() {
  const currentUser = await getCurrentUser();
  if (!currentUser) redirect('/login');

  const report = await getCallerProductivityReport();

  return (
    <ProductivityClient
      report={report}
      currentUserRole={currentUser.role}
    />
  );
}

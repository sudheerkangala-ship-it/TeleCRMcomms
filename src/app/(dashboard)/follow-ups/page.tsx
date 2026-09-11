import { getCurrentUser } from '@/lib/auth/session';
import { getFollowUpsList } from '@/app/actions/calling-actions';
import { FollowUpsClient } from './follow-ups-client';
import { redirect } from 'next/navigation';

export const metadata = {
  title: 'Follow-ups & SLA Escalations | Procucev Reach',
  description: 'Manage time-sensitive follow-ups, supervisory SLA escalations, and reschedule queues.',
};

export default async function FollowUpsPage({
  searchParams,
}: {
  searchParams?: Promise<{ filter?: string }>;
}) {
  const currentUser = await getCurrentUser();
  if (!currentUser) redirect('/login');

  const resolvedParams = searchParams ? await searchParams : {};
  const followUps = await getFollowUpsList();

  return (
    <FollowUpsClient
      initialFollowUps={followUps}
      currentUserRole={currentUser.role}
      initialFilter={resolvedParams.filter === 'today' ? 'today' : 'all'}
    />
  );
}

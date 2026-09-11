import { getCurrentUser } from '@/lib/auth/session';
import { getSuppressionList } from '@/app/actions/messaging-actions';
import { SuppressionClient } from './suppression-client';
import { redirect } from 'next/navigation';

export const metadata = {
  title: 'Suppression Registry (DND) | Procucev Reach',
  description: 'Manage National DND numbers, user opt-outs, and hard bounce blacklists.',
};

export default async function SuppressionPage() {
  const currentUser = await getCurrentUser();
  if (!currentUser) redirect('/login');

  const suppression = await getSuppressionList();

  return (
    <SuppressionClient
      initialSuppression={suppression as any}
      currentUserRole={currentUser.role}
    />
  );
}

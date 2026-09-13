import { requireRole } from '@/lib/auth/session';
import { getMergeQueueCandidates } from '@/app/actions/contact-actions';
import { MergeQueueClient } from '@/app/(dashboard)/contacts/merge-queue/merge-client';

export const metadata = {
  title: 'Merge Review Queue | Procucev Reach',
  description: 'Review and resolve potential duplicate contact candidates detected across phone numbers and company pairings.',
};

export default async function AdminMergeQueuePage() {
  await requireRole(['admin', 'manager', 'team_lead']);
  const candidates = await getMergeQueueCandidates();

  return <MergeQueueClient initialPairs={candidates} />;
}

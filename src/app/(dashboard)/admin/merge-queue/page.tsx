import { requireRole } from '@/lib/auth/session';
import { MergeQueueClient } from '@/app/(dashboard)/contacts/merge-queue/merge-client';

export default async function AdminMergeQueuePage() {
  await requireRole(['admin', 'manager', 'team_lead']);
  return <MergeQueueClient />;
}

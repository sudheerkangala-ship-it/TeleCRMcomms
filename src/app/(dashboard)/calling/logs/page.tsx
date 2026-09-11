import { getCurrentUser } from '@/lib/auth/session';
import { getCallLogsList } from '@/app/actions/calling-actions';
import { CallLogsClient } from './logs-client';
import { redirect } from 'next/navigation';

export const metadata = {
  title: 'Call Logs & Activity History | Procucev Reach',
  description: 'Audited log of outbound telephony calls, outcomes, talk time, and notes.',
};

export default async function CallLogsPage() {
  const currentUser = await getCurrentUser();
  if (!currentUser) redirect('/login');

  if (currentUser.role === 'viewer') {
    return (
      <div className="p-12 text-center text-zinc-500 text-xs">
        Viewers do not have permission to view call-level logs according to platform RBAC policy.
      </div>
    );
  }

  const logs = await getCallLogsList();

  return <CallLogsClient initialLogs={logs} currentUserRole={currentUser.role} />;
}

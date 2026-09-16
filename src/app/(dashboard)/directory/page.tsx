import { getCurrentUser } from '@/lib/auth/session';
import { redirect } from 'next/navigation';
import { getColdVendorsAction, getColdDirectoryStatsAction } from '@/app/actions/cold-directory-actions';
import { DirectoryClient } from './directory-client';

export const dynamic = 'force-dynamic';

export default async function DirectoryPage() {
  const currentUser = await getCurrentUser();
  if (!currentUser) redirect('/login');

  if (currentUser.role === 'viewer') {
    return (
      <div className="p-12 text-center text-zinc-500 text-xs">
        Viewers do not have access to directory-level records according to platform RBAC policy.
      </div>
    );
  }

  const [initialData, stats] = await Promise.all([
    getColdVendorsAction({ page: 1, limit: 50 }),
    getColdDirectoryStatsAction(),
  ]);

  return (
    <DirectoryClient
      initialItems={initialData.items}
      totalCount={initialData.totalCount}
      initialPage={initialData.page}
      stats={stats}
    />
  );
}

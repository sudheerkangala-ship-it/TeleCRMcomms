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

  let initialData: Awaited<ReturnType<typeof getColdVendorsAction>> = {
    items: [],
    totalCount: 0,
    page: 1,
    limit: 50,
    totalPages: 1,
    error: undefined,
  };

  let stats = {
    totalCount: 0,
    pendingCount: 0,
    dispatchedCount: 0,
    convertedCount: 0,
    topStates: [] as Array<{ state: string; count: number }>,
    topCategories: [] as Array<{ category: string; count: number }>,
  };

  try {
    const [fetchedData, fetchedStats] = await Promise.all([
      getColdVendorsAction({ page: 1, limit: 50 }),
      getColdDirectoryStatsAction(),
    ]);
    initialData = fetchedData;
    stats = fetchedStats;
  } catch (err: any) {
    console.error('Failed to load initial cold directory data:', err);
    initialData.error = 'Failed to connect to directory database. Please try again.';
  }

  return (
    <DirectoryClient
      initialItems={initialData.items || []}
      totalCount={initialData.totalCount || 0}
      initialPage={initialData.page || 1}
      stats={stats}
      initialError={initialData.error}
    />
  );
}

import { getCurrentUser } from '@/lib/auth/session';
import { redirect } from 'next/navigation';
import {
  getColdVendorsAction,
  getColdBuyersAction,
  getColdDirectoryStatsAction,
} from '@/app/actions/cold-directory-actions';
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

  let initialVendorsData: Awaited<ReturnType<typeof getColdVendorsAction>> = {
    items: [],
    totalCount: 0,
    page: 1,
    limit: 50,
    totalPages: 1,
    error: undefined,
  };

  let initialBuyersData: Awaited<ReturnType<typeof getColdBuyersAction>> = {
    items: [],
    totalCount: 0,
    page: 1,
    limit: 50,
    totalPages: 1,
    error: undefined,
  };

  let vendorStats = {
    totalCount: 0,
    pendingCount: 0,
    dispatchedCount: 0,
    shiftedCount: 0,
    topStates: [] as Array<{ state: string; count: number }>,
    topCategories: [] as Array<{ category: string; count: number }>,
  };

  let buyerStats = {
    totalCount: 0,
    pendingCount: 0,
    dispatchedCount: 0,
    shiftedCount: 0,
    topStates: [] as Array<{ state: string; count: number }>,
    topCategories: [] as Array<{ category: string; count: number }>,
  };

  try {
    const [vendorsData, buyersData, vStats, bStats] = await Promise.all([
      getColdVendorsAction({ page: 1, limit: 50 }),
      getColdBuyersAction({ page: 1, limit: 50 }),
      getColdDirectoryStatsAction('vendors'),
      getColdDirectoryStatsAction('buyers'),
    ]);
    initialVendorsData = vendorsData;
    initialBuyersData = buyersData;
    vendorStats = vStats;
    buyerStats = bStats;
  } catch (err) {
    console.error('Failed to load initial cold directory data:', err);
    initialVendorsData.error = 'Failed to connect to directory database. Please try again.';
  }

  return (
    <DirectoryClient
      initialVendorItems={initialVendorsData.items || []}
      vendorTotalCount={initialVendorsData.totalCount || 0}
      vendorStats={vendorStats}
      initialBuyerItems={initialBuyersData.items || []}
      buyerTotalCount={initialBuyersData.totalCount || 0}
      buyerStats={buyerStats}
      initialError={initialVendorsData.error || initialBuyersData.error}
    />
  );
}

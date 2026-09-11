import { getCurrentUser } from '@/lib/auth/session';
import { getConversionFunnelReport } from '@/app/actions/report-actions';
import { FunnelClient } from './funnel-client';
import { redirect } from 'next/navigation';

export const metadata = {
  title: 'Procurement Conversion Funnel | Procucev Reach',
  description: 'Track conversion milestones from 900k contact universe to onboarded marketplace buyers and sellers.',
};

export default async function FunnelPage() {
  const currentUser = await getCurrentUser();
  if (!currentUser) redirect('/login');

  const funnel = await getConversionFunnelReport();

  return (
    <FunnelClient
      stages={funnel.stages}
      overallConversionRate={funnel.overallConversionRate}
    />
  );
}

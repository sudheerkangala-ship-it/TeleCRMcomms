import { getCurrentUser } from '@/lib/auth/session';
import { getChannelPerformanceReport } from '@/app/actions/report-actions';
import { ChannelsClient } from './channels-client';
import { redirect } from 'next/navigation';

export const metadata = {
  title: 'Channel Performance & ROI Matrix | Procucev Reach',
  description: 'Evaluate cost per positive lead, response rates, and unit economics across outreach channels.',
};

export default async function ChannelsPage() {
  const currentUser = await getCurrentUser();
  if (!currentUser) redirect('/login');

  const report = await getChannelPerformanceReport();

  return (
    <ChannelsClient
      channels={report.channels}
      topChannelByRoi={report.topChannelByRoi}
    />
  );
}

import { getCurrentUser } from '@/lib/auth/session';
import { getCampaignsList } from '@/app/actions/campaign-actions';
import { CampaignsClient } from './campaigns-client';
import { redirect } from 'next/navigation';

export const metadata = {
  title: 'Outreach Campaigns Command | Procucev Reach',
  description: 'Manage and monitor mass outreach blasts, telecalling drives, and channel-pacing engines.',
};

export default async function CampaignsPage() {
  const currentUser = await getCurrentUser();
  if (!currentUser) redirect('/login');

  const campaigns = await getCampaignsList();

  return (
    <CampaignsClient
      initialCampaigns={campaigns as any}
      currentUserRole={currentUser.role}
    />
  );
}

import { getCurrentUser } from '@/lib/auth/session';
import { getTemplatesList } from '@/app/actions/messaging-actions';
import { CampaignWizardClient } from './campaign-wizard-client';
import { redirect } from 'next/navigation';

export const metadata = {
  title: 'Launch New Campaign | Procucev Reach',
  description: '4-step campaign setup wizard for targeted outbound industrial outreach blasts.',
};

export default async function NewCampaignPage() {
  const currentUser = await getCurrentUser();
  if (!currentUser) redirect('/login');

  if (currentUser.role !== 'admin' && currentUser.role !== 'manager') {
    return (
      <div className="p-12 text-center text-zinc-500 text-xs">
        Only System Administrators and Operations Managers can launch bulk outbound campaigns.
      </div>
    );
  }

  const templates = await getTemplatesList();

  return <CampaignWizardClient templates={templates as any} />;
}

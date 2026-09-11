import { getCurrentUser } from '@/lib/auth/session';
import { getTemplatesList } from '@/app/actions/messaging-actions';
import { TemplatesClient } from './templates-client';
import { redirect } from 'next/navigation';

export const metadata = {
  title: 'DLT & WhatsApp Templates | Procucev Reach',
  description: 'Manage India DLT compliant telemarketer templates, WhatsApp Business API templates, and email formats.',
};

export default async function TemplatesPage() {
  const currentUser = await getCurrentUser();
  if (!currentUser) redirect('/login');

  const templates = await getTemplatesList();

  return (
    <TemplatesClient
      initialTemplates={templates as any}
      currentUserRole={currentUser.role}
    />
  );
}

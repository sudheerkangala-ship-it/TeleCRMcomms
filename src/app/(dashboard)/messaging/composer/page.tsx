import { getCurrentUser } from '@/lib/auth/session';
import { getTemplatesList } from '@/app/actions/messaging-actions';
import { getContactsPaginated } from '@/app/actions/contact-actions';
import { ComposerClient } from './composer-client';
import { redirect } from 'next/navigation';

export const metadata = {
  title: 'Omnichannel Composer | Procucev Reach',
  description: 'Compose and dispatch DLT SMS, WhatsApp Business, and Email outreach with live segment calculation.',
};

export default async function ComposerPage({
  searchParams,
}: {
  searchParams: Promise<{ template?: string }>;
}) {
  const currentUser = await getCurrentUser();
  if (!currentUser) redirect('/login');

  const { template } = await searchParams;

  const [templates, contactsData] = await Promise.all([
    getTemplatesList(),
    getContactsPaginated({ limit: 15 }),
  ]);

  const contactRecipients = contactsData.items.map((c) => ({
    id: c.id,
    name: `${c.firstName} ${c.lastName}`.trim(),
    phone: c.primaryPhone,
    email: c.primaryEmail,
    companyName: c.companyName,
    isDnd: c.isDnd || false,
  }));

  return (
    <ComposerClient
      templates={templates as any}
      contacts={contactRecipients}
      initialTemplateId={template}
    />
  );
}

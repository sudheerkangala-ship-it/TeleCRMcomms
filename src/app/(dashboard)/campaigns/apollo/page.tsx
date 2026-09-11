import { getCurrentUser } from '@/lib/auth/session';
import { getApolloStatus } from '@/app/actions/campaign-actions';
import { getContactsPaginated } from '@/app/actions/contact-actions';
import { ApolloClient } from './apollo-client';
import { redirect } from 'next/navigation';

export const metadata = {
  title: 'Apollo.io B2B Enrichment | Procucev Reach',
  description: 'Enrich industrial decision maker accounts with verified emails, phones, and company revenues.',
};

export default async function ApolloEnrichmentPage() {
  const currentUser = await getCurrentUser();
  if (!currentUser) redirect('/login');

  const [quota, contactsData] = await Promise.all([
    getApolloStatus(),
    getContactsPaginated({ limit: 20 }),
  ]);

  const contactsToEnrich = contactsData.items.map((c) => ({
    id: c.id,
    name: `${c.firstName} ${c.lastName}`.trim(),
    companyName: c.companyName,
    city: c.city,
    phone: c.primaryPhone,
    email: c.primaryEmail,
    designation: c.designation,
    needsEmail: !c.primaryEmail,
    needsPhone: !c.primaryPhone,
  }));

  return (
    <ApolloClient
      quota={quota}
      contacts={contactsToEnrich}
      currentUserRole={currentUser.role}
    />
  );
}

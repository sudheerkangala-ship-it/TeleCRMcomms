import { getCurrentUser } from '@/lib/auth/session';
import { getDispositionsList } from '@/app/actions/calling-actions';
import { getContactsPaginated } from '@/app/actions/contact-actions';
import { CallingConsoleClient } from './calling-console-client';
import { redirect } from 'next/navigation';

export default async function CallingPage() {
  const currentUser = await getCurrentUser();
  if (!currentUser) redirect('/login');

  if (currentUser.role === 'viewer') {
    return (
      <div className="p-12 text-center text-zinc-500 text-xs">
        Viewers do not have calling permissions.
      </div>
    );
  }

  const [dispositions, contactsData] = await Promise.all([
    getDispositionsList(),
    getContactsPaginated({ limit: 20 }),
  ]);

  // Map to queue contacts
  const queueContacts = contactsData.items.map((c) => ({
    id: c.id,
    firstName: c.firstName,
    lastName: c.lastName,
    designation: c.designation,
    primaryPhone: c.primaryPhone,
    companyName: c.companyName || 'Independent Enterprise',
    industry: c.companyIndustry || 'Manufacturing',
    city: c.city || 'Mumbai',
    state: c.state || 'Maharashtra',
    contactType: c.contactType,
    products: c.products || (c.companyIndustry ? `${c.companyIndustry} Materials` : 'Industrial Goods'),
    timeSlot: c.timeSlot || '10:00 AM - 11:00 AM',
    followUpDate: c.followUpDate,
    platformRegisteredAs: c.platformRegisteredAs || 'none',
    platformRfqStatus: c.platformRfqStatus || 'not_raised_rfq',
    platformRfqCount: c.platformRfqCount || 0,
    platformInterestLevel: c.platformInterestLevel || 'cold',
    platformLastConnectedStatus: c.platformLastConnectedStatus || 'Not Connected',
    platformLastResponse: c.platformLastResponse || 'Interested',
    platformLastRemarks: c.platformLastRemarks || '',
    lastContactedAt: c.lastContactedAt,
  }));

  return (
    <CallingConsoleClient
      initialQueue={queueContacts}
      dispositions={dispositions as any}
      currentUserRole={currentUser.role}
    />
  );
}

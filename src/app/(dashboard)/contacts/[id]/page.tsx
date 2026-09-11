import { getContact360 } from '@/app/actions/contact-actions';
import { getCurrentUser } from '@/lib/auth/session';
import { Contact360Client } from './contact-360-client';
import { notFound, redirect } from 'next/navigation';

export default async function ContactDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const currentUser = await getCurrentUser();
  if (!currentUser) redirect('/login');

  const { id } = await params;

  try {
    const contactData = await getContact360(id);
    if (!contactData || !contactData.contact) {
      notFound();
    }
    return (
      <Contact360Client
        data={contactData as any}
        currentUserRole={currentUser.role}
      />
    );
  } catch (error) {
    notFound();
  }
}

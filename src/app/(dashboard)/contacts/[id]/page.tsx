import { getContact360 } from '@/app/actions/contact-actions';
import { getUsersList } from '@/app/actions/user-actions';
import { getCurrentUser } from '@/lib/auth/session';
import { hasPermission } from '@/lib/auth/roles';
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

  // getUsersList() requires admin/manager/team_lead; skip it for roles (e.g. caller)
  // that couldn't act on the caller list anyway to avoid its internal redirect.
  const canListUsers = hasPermission(currentUser.role, 'assign_contacts');

  try {
    const [contactData, allUsers] = await Promise.all([
      getContact360(id),
      canListUsers ? getUsersList() : Promise.resolve([]),
    ]);
    if (!contactData || !contactData.contact) {
      notFound();
    }
    const callers = allUsers
      .filter((u) => u.role === 'caller' || u.role === 'team_lead')
      .map((u) => ({ id: u.id, name: `${u.firstName} ${u.lastName}` }));

    return (
      <Contact360Client
        data={contactData as any}
        currentUserRole={currentUser.role}
        callers={callers}
      />
    );
  } catch (error) {
    notFound();
  }
}

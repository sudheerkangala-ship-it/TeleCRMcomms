import { getContactsPaginated } from '@/app/actions/contact-actions';
import { getUsersList } from '@/app/actions/user-actions';
import { getCurrentUser } from '@/lib/auth/session';
import { hasPermission } from '@/lib/auth/roles';
import { ContactsClient } from './contacts-client';
import { redirect } from 'next/navigation';

export default async function ContactsPage() {
  const currentUser = await getCurrentUser();
  if (!currentUser) redirect('/login');

  if (currentUser.role === 'viewer') {
    return (
      <div className="p-12 text-center text-zinc-500 text-xs">
        Viewers do not have access to contact-level records or PII according to platform RBAC policy.
      </div>
    );
  }

  // getUsersList() requires admin/manager/team_lead; skip it for roles (e.g. caller)
  // that couldn't act on the caller list anyway to avoid its internal redirect.
  const canListUsers = hasPermission(currentUser.role, 'assign_contacts');
  const [result, allUsers] = await Promise.all([
    getContactsPaginated({ limit: 50 }),
    canListUsers ? getUsersList() : Promise.resolve([]),
  ]);
  const callers = allUsers
    .filter((u) => u.role === 'caller' || u.role === 'team_lead')
    .map((u) => ({ id: u.id, name: `${u.firstName} ${u.lastName}` }));

  return (
    <ContactsClient
      initialContacts={result.items}
      totalCount={result.totalCount}
      currentUserRole={currentUser.role}
      callers={callers}
    />
  );
}

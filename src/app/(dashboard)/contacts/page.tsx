import { getContactsPaginated, getContactTypeCountsAction } from '@/app/actions/contact-actions';
import { getUsersList } from '@/app/actions/user-actions';
import { getCurrentUser } from '@/lib/auth/session';
import { hasPermission } from '@/lib/auth/roles';
import { ContactsClient } from './contacts-client';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

interface ContactsPageProps {
  searchParams?: Promise<{
    type?: string;
    page?: string;
  }>;
}

export default async function ContactsPage(props: ContactsPageProps) {
  const currentUser = await getCurrentUser();
  if (!currentUser) redirect('/login');

  if (currentUser.role === 'viewer') {
    return (
      <div className="p-12 text-center text-zinc-500 text-xs">
        Viewers do not have access to contact-level records or PII according to platform RBAC policy.
      </div>
    );
  }

  const searchParams = props.searchParams ? await props.searchParams : undefined;
  const rawType = searchParams?.type;
  const initialType: 'all' | 'buyer' | 'seller' =
    rawType === 'buyer' ? 'buyer' : rawType === 'seller' ? 'seller' : 'all';

  // getUsersList() requires admin/manager/team_lead; skip it for roles (e.g. caller)
  // that couldn't act on the caller list anyway to avoid its internal redirect.
  const canListUsers = hasPermission(currentUser.role, 'assign_contacts');
  const [result, counts, allUsers] = await Promise.all([
    getContactsPaginated({
      limit: 50,
      offset: 0,
      contactType: initialType === 'all' ? undefined : initialType,
    }),
    getContactTypeCountsAction(),
    canListUsers ? getUsersList() : Promise.resolve([]),
  ]);
  const callers = allUsers
    .filter((u) => u.role === 'caller' || u.role === 'team_lead')
    .map((u) => ({ id: u.id, name: `${u.firstName} ${u.lastName}` }));

  return (
    <ContactsClient
      initialContacts={result.items}
      totalCount={result.totalCount}
      counts={counts}
      initialTab={initialType}
      currentUserRole={currentUser.role}
      callers={callers}
    />
  );
}

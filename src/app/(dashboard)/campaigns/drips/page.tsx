import { getCurrentUser } from '@/lib/auth/session';
import { getDripSequencesList } from '@/app/actions/campaign-actions';
import { DripsClient } from './drips-client';
import { redirect } from 'next/navigation';

export const metadata = {
  title: 'Automated Drip Sequences | Procucev Reach',
  description: 'Design multi-touch sequential workflows with automated fallback communication.',
};

export default async function DripSequencesPage() {
  const currentUser = await getCurrentUser();
  if (!currentUser) redirect('/login');

  const sequences = await getDripSequencesList();

  return <DripsClient initialSequences={sequences} />;
}

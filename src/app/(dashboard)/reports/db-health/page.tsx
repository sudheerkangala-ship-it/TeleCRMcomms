import { getCurrentUser } from '@/lib/auth/session';
import { getDatabaseHealthReport } from '@/app/actions/report-actions';
import { DbHealthClient } from './db-health-client';
import { redirect } from 'next/navigation';

export const metadata = {
  title: 'Database Health & Coverage | Procucev Reach',
  description: 'Geographical penetration, sector coverage, and data hygiene scores across 900,000+ Indian industrial contacts.',
};

export default async function DbHealthPage() {
  const currentUser = await getCurrentUser();
  if (!currentUser) redirect('/login');

  const report = await getDatabaseHealthReport();

  return <DbHealthClient report={report} />;
}

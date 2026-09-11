import { requireRole } from '@/lib/auth/session';
import { ImportClient } from './import-client';

export default async function ContactsImportPage() {
  await requireRole(['admin', 'manager']);
  return <ImportClient />;
}

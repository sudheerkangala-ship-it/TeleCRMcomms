import { requireRole } from '@/lib/auth/session';
import { getSystemSettingsConfig } from '@/app/actions/user-actions';
import { SettingsFormClient } from './settings-form-client';

export const metadata = {
  title: 'System Settings & Operational Policies | Procucev Reach',
  description: 'Global calling policies, follow-up SLA thresholds, and compliance rules.',
};

export default async function AdminSettingsPage() {
  await requireRole(['admin']);
  const config = await getSystemSettingsConfig();

  return <SettingsFormClient initialConfig={config} />;
}

import { getCurrentUser } from '@/lib/auth/session';
import { getDeliveryHealthMetrics } from '@/app/actions/messaging-actions';
import { DeliveryHealthClient } from './delivery-health-client';
import { redirect } from 'next/navigation';

export const metadata = {
  title: 'Delivery Health & Telco Telemetry | Procucev Reach',
  description: 'Monitor real-time delivery rates, latency, bounce rates, and carrier rejection diagnostics.',
};

export default async function DeliveryHealthPage() {
  const currentUser = await getCurrentUser();
  if (!currentUser) redirect('/login');

  const metrics = await getDeliveryHealthMetrics();

  return <DeliveryHealthClient metrics={metrics} />;
}

import { getCurrentUser } from '@/lib/auth/session';
import { redirect } from 'next/navigation';

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }

  if (user.role === 'viewer') {
    redirect('/reports');
  }

  redirect('/contacts');
}

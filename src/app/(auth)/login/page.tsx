import { LoginClient } from './login-client';
import { getCurrentUser } from '@/lib/auth/session';
import { redirect } from 'next/navigation';

export const metadata = {
  title: 'Sign In | Procucev Reach',
  description: 'Enterprise access portal for Procucev Reach Industrial Procurement & Telecalling Platform',
};

export default async function LoginPage() {
  const user = await getCurrentUser();

  // If already authenticated, redirect to appropriate landing page
  if (user) {
    redirect(user.role === 'viewer' ? '/reports' : '/contacts');
  }

  return <LoginClient />;
}

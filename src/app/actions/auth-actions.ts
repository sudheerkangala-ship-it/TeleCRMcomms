'use server';

import { cookies } from 'next/headers';
import { UserRole } from '@/lib/auth/roles';
import { logActivity } from '@/lib/audit/logger';
import { DEMO_USERS } from '@/db/seed/seed-foundation';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

export async function switchActiveRole(role: UserRole) {
  const cookieStore = await cookies();
  cookieStore.set('reach_active_role', role, {
    path: '/',
    httpOnly: false,
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 7, // 7 days
  });

  const demoUser = DEMO_USERS.find((u) => u.role === role);
  if (demoUser) {
    await logActivity({
      actorId: demoUser.id,
      actorRole: role,
      entityType: 'user',
      entityId: demoUser.id,
      action: 'login',
      afterData: { switchedToRole: role, email: demoUser.email },
      source: 'ui',
    });
  }

  revalidatePath('/', 'layout');
}

export async function loginWithRole(role: UserRole) {
  await switchActiveRole(role);
  redirect(role === 'viewer' ? '/reports' : '/contacts');
}

export async function clearSession() {
  const cookieStore = await cookies();
  cookieStore.delete('reach_active_role');
  redirect('/login');
}

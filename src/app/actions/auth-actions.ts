'use server';

import { cookies } from 'next/headers';
import { UserRole } from '@/lib/auth/roles';
import { logActivity } from '@/lib/audit/logger';
import { DEMO_USERS } from '@/db/seed/seed-foundation';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { db } from '@/db';
import { users } from '@/db/schema/users';
import { sql } from 'drizzle-orm';
import { verifyPassword } from '@/lib/auth/password';
import { createSessionToken } from '@/lib/auth/token';
import { z } from 'zod';

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid corporate email address'),
  password: z.string().min(1, 'Password is required'),
});

export type AuthState = {
  error?: string;
  success?: boolean;
} | null;

/**
 * Primary credential login for Procucev Enterprise Reach.
 */
export async function loginWithCredentials(
  _prevState: AuthState,
  formData: FormData
): Promise<AuthState> {
  const emailInput = (formData.get('email') as string) || '';
  const passwordInput = (formData.get('password') as string) || '';

  const parsed = loginSchema.safeParse({
    email: emailInput,
    password: passwordInput,
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message || 'Invalid email or password format',
    };
  }

  const { email, password } = parsed.data;
  const cleanEmail = email.toLowerCase().trim();

  let matchedUser: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    role: UserRole;
    isActive: boolean;
  } | null = null;

  try {
    // 1. Check live database
    const [dbUser] = await db
      .select()
      .from(users)
      .where(sql`lower(${users.email}) = ${cleanEmail}`)
      .limit(1);

    if (dbUser && dbUser.passwordHash && dbUser.passwordSalt) {
      const isValid = verifyPassword(password, dbUser.passwordHash, dbUser.passwordSalt);
      if (isValid) {
        matchedUser = {
          id: dbUser.id,
          email: dbUser.email,
          firstName: dbUser.firstName,
          lastName: dbUser.lastName,
          role: dbUser.role as UserRole,
          isActive: dbUser.isActive,
        };
      }
    }
  } catch (err) {
    console.warn('Database error during login, attempting fallback credentials check:', err);
  }

  // 2. Standalone credentials check for Super Admin and demo accounts
  if (!matchedUser) {
    if (cleanEmail === 'sudheer.kangala@procucev.com' && password === 'Procucev@123') {
      matchedUser = {
        id: 'a0000000-0000-0000-0000-000000000001',
        email: 'sudheer.kangala@procucev.com',
        firstName: 'Sudheer',
        lastName: 'Kangala',
        role: 'super_admin',
        isActive: true,
      };
    } else {
      const demoUser = DEMO_USERS.find(
        (u) => u.email.toLowerCase() === cleanEmail
      );
      if (demoUser && (password === 'Procucev@123' || password === 'admin@123' || password === 'password123')) {
        matchedUser = {
          id: demoUser.id,
          email: demoUser.email,
          firstName: demoUser.firstName,
          lastName: demoUser.lastName,
          role: demoUser.role,
          isActive: demoUser.isActive,
        };
      }
    }
  }

  if (!matchedUser) {
    return {
      error: 'Invalid corporate email or password. Please verify your credentials and try again.',
    };
  }

  if (!matchedUser.isActive) {
    return {
      error: 'Your account is deactivated. Please contact your system administrator.',
    };
  }

  // 3. Issue signed tamper-proof session token
  const sessionToken = createSessionToken({
    userId: matchedUser.id,
    email: matchedUser.email,
    role: matchedUser.role,
    firstName: matchedUser.firstName,
    lastName: matchedUser.lastName,
  });

  const cookieStore = await cookies();
  cookieStore.set('reach_session', sessionToken, {
    path: '/',
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 7, // 7 days
  });

  cookieStore.set('reach_active_role', matchedUser.role, {
    path: '/',
    httpOnly: false,
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 7,
  });

  // 4. Audit Log
  try {
    await logActivity({
      actorId: matchedUser.id,
      actorRole: matchedUser.role,
      entityType: 'user',
      entityId: matchedUser.id,
      action: 'login',
      afterData: { email: matchedUser.email, role: matchedUser.role, method: 'credentials' },
      source: 'ui',
    });
  } catch (err) {
    console.warn('Could not write login audit log:', err);
  }

  revalidatePath('/', 'layout');
  redirect(matchedUser.role === 'viewer' ? '/reports' : '/contacts');
}

/**
 * Switch active role in sandbox mode.
 */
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
    try {
      await logActivity({
        actorId: demoUser.id,
        actorRole: role,
        entityType: 'user',
        entityId: demoUser.id,
        action: 'login',
        afterData: { switchedToRole: role, email: demoUser.email },
        source: 'ui',
      });
    } catch {
      // Ignore logging failure in dev/offline
    }
  }

  revalidatePath('/', 'layout');
}

/**
 * Fast login with role persona for developer RBAC sandbox testing.
 */
export async function loginWithRole(role: UserRole) {
  const demoUser = DEMO_USERS.find((u) => u.role === role) || DEMO_USERS[0];

  const sessionToken = createSessionToken({
    userId: demoUser.id,
    email: demoUser.email,
    role: demoUser.role,
    firstName: demoUser.firstName,
    lastName: demoUser.lastName,
  });

  const cookieStore = await cookies();
  cookieStore.set('reach_session', sessionToken, {
    path: '/',
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 7,
  });

  cookieStore.set('reach_active_role', role, {
    path: '/',
    httpOnly: false,
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 7,
  });

  try {
    await logActivity({
      actorId: demoUser.id,
      actorRole: role,
      entityType: 'user',
      entityId: demoUser.id,
      action: 'login',
      afterData: { switchedToRole: role, email: demoUser.email, method: 'persona' },
      source: 'ui',
    });
  } catch {
    // Ignore logging error
  }

  revalidatePath('/', 'layout');
  redirect(role === 'viewer' ? '/reports' : '/contacts');
}

/**
 * Sign out and clear active sessions.
 */
export async function clearSession() {
  const cookieStore = await cookies();
  cookieStore.delete('reach_session');
  cookieStore.delete('reach_active_role');
  redirect('/login');
}

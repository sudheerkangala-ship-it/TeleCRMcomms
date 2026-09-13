import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient } from '../supabase/server';
import { db } from '../../db';
import { users } from '../../db/schema';
import { eq } from 'drizzle-orm';
import { UserRole, hasPermission, Permission } from './roles';
import { DEMO_USERS } from '../../db/seed/seed-foundation';
import { verifySessionToken } from './token';

export interface AppUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  teamId?: string | null;
  phone?: string | null;
  avatarUrl?: string | null;
  isActive: boolean;
}

export async function getCurrentUser(): Promise<AppUser | null> {
  let sessionCookie: string | undefined;
  let roleOverride: UserRole | undefined;

  try {
    const cookieStore = await cookies();
    sessionCookie = cookieStore.get('reach_session')?.value;
    roleOverride = cookieStore.get('reach_active_role')?.value as UserRole | undefined;
  } catch {
    // Outside request scope (e.g. Vitest unit tests, CLI scripts)
    const testRole = (process.env.TEST_ACTIVE_ROLE as UserRole) || (process.env.NODE_ENV === 'test' ? 'admin' : undefined);
    if (testRole) {
      const demoUser = DEMO_USERS.find((u) => u.role === testRole) || DEMO_USERS[0];
      return {
        id: demoUser.id,
        email: demoUser.email,
        firstName: demoUser.firstName,
        lastName: demoUser.lastName,
        role: demoUser.role,
        teamId: (demoUser as { teamId?: string }).teamId || null,
        phone: demoUser.phone,
        avatarUrl: null,
        isActive: true,
      };
    }
    return null;
  }

  // 1. Check verified signed session cookie (reach_session)
  if (sessionCookie) {
    const sessionPayload = verifySessionToken(sessionCookie);
    if (sessionPayload) {
      try {
        const [userProfile] = await db
          .select()
          .from(users)
          .where(eq(users.id, sessionPayload.userId))
          .limit(1);

        if (userProfile) {
          if (!userProfile.isActive) {
            return null; // Deactivated account
          }

          return {
            id: userProfile.id,
            email: userProfile.email,
            firstName: userProfile.firstName,
            lastName: userProfile.lastName,
            role: roleOverride || (userProfile.role as UserRole),
            teamId: userProfile.teamId,
            phone: userProfile.phone,
            avatarUrl: userProfile.avatarUrl,
            isActive: userProfile.isActive,
          };
        }
      } catch (err) {
        console.warn('Database query failed during session verification, using token payload:', err);
      }

      // If DB is unreachable or user record is from seed/sandbox, use signed session payload
      return {
        id: sessionPayload.userId,
        email: sessionPayload.email,
        firstName: sessionPayload.firstName,
        lastName: sessionPayload.lastName,
        role: roleOverride || sessionPayload.role,
        teamId: null,
        phone: null,
        avatarUrl: null,
        isActive: true,
      };
    }
  }

  // 2. Check for development / demo role persona cookie (RBAC sandbox testing)
  if (roleOverride) {
    const demoUser = DEMO_USERS.find((u) => u.role === roleOverride);
    if (demoUser) {
      return {
        id: demoUser.id,
        email: demoUser.email,
        firstName: demoUser.firstName,
        lastName: demoUser.lastName,
        role: demoUser.role,
        teamId: (demoUser as { teamId?: string }).teamId || null,
        phone: demoUser.phone,
        avatarUrl: null,
        isActive: true,
      };
    }
  }

  // 3. Fallback check for Supabase Auth session if configured
  try {
    const supabase = await createClient();
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser();

    if (authUser) {
      const [userProfile] = await db
        .select()
        .from(users)
        .where(eq(users.id, authUser.id))
        .limit(1);

      if (userProfile && userProfile.isActive) {
        return {
          id: userProfile.id,
          email: userProfile.email,
          firstName: userProfile.firstName,
          lastName: userProfile.lastName,
          role: roleOverride || (userProfile.role as UserRole),
          teamId: userProfile.teamId,
          phone: userProfile.phone,
          avatarUrl: userProfile.avatarUrl,
          isActive: userProfile.isActive,
        };
      }
    }
  } catch {
    // Supabase auth not configured or unreachable
  }

  // Unauthenticated - redirect to /login
  return null;
}

export async function requireUser(): Promise<AppUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }
  return user;
}

export async function requireRole(allowedRoles: UserRole[]): Promise<AppUser> {
  const user = await requireUser();
  if (user.role === 'super_admin' || allowedRoles.includes(user.role)) {
    return user;
  }
  redirect(user.role === 'viewer' ? '/reports' : '/contacts');
}

export async function requirePermission(permission: Permission): Promise<AppUser> {
  const user = await requireUser();
  if (user.role === 'super_admin' || hasPermission(user.role, permission)) {
    return user;
  }
  redirect(user.role === 'viewer' ? '/reports' : '/contacts');
}

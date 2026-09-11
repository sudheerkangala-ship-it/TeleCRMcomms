import { cookies } from 'next/headers';
import { createClient } from '../supabase/server';
import { db } from '../../db';
import { users } from '../../db/schema';
import { eq } from 'drizzle-orm';
import { UserRole, hasPermission, Permission } from './roles';
import { DEMO_USERS } from '../../db/seed/seed-foundation';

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
  let roleOverride: UserRole | undefined;

  // 1. Check for development / demo role override cookie (for seamless testing & switching)
  try {
    const cookieStore = await cookies();
    roleOverride = cookieStore.get('reach_active_role')?.value as UserRole | undefined;
  } catch {
    // Outside request scope (e.g. Vitest unit tests, scripts, cron)
    roleOverride = (process.env.TEST_ACTIVE_ROLE as UserRole) || 'admin';
  }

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

  // 2. Query Supabase Auth session
  try {
    const supabase = await createClient();
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser();

    if (authUser) {
      // Find in database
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
          role: userProfile.role as UserRole,
          teamId: userProfile.teamId,
          phone: userProfile.phone,
          avatarUrl: userProfile.avatarUrl,
          isActive: userProfile.isActive,
        };
      }
    }
  } catch (err) {
    // If DB or Supabase is not reachable during early setup, fall back to Admin demo user
    console.warn('Could not reach Supabase/PostgreSQL, falling back to Admin demo user:', err);
  }

  // Fallback to Admin demo user for default local experience
  const defaultAdmin = DEMO_USERS[0];
  return {
    id: defaultAdmin.id,
    email: defaultAdmin.email,
    firstName: defaultAdmin.firstName,
    lastName: defaultAdmin.lastName,
    role: defaultAdmin.role,
    teamId: null,
    phone: defaultAdmin.phone,
    avatarUrl: null,
    isActive: true,
  };
}

export async function requireUser(): Promise<AppUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error('UNAUTHORIZED: Authentication required');
  }
  return user;
}

export async function requireRole(allowedRoles: UserRole[]): Promise<AppUser> {
  const user = await requireUser();
  if (!allowedRoles.includes(user.role)) {
    throw new Error(`FORBIDDEN: Requires one of roles: [${allowedRoles.join(', ')}]`);
  }
  return user;
}

export async function requirePermission(permission: Permission): Promise<AppUser> {
  const user = await requireUser();
  if (!hasPermission(user.role, permission)) {
    throw new Error(`FORBIDDEN: Missing permission: ${permission}`);
  }
  return user;
}

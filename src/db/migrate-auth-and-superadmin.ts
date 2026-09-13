import { db } from './index';
import { sql, eq } from 'drizzle-orm';
import { users } from './schema/users';
import { hashPassword } from '../lib/auth/password';

async function migrateAuthAndSuperAdmin() {
  console.log('--- Step 1: Applying DDL migrations to PostgreSQL ---');

  try {
    console.log('Adding "super_admin" to user_role enum if not present...');
    await db.execute(sql`ALTER TYPE "public"."user_role" ADD VALUE IF NOT EXISTS 'super_admin';`);
    console.log('Enum updated successfully.');
  } catch (err: unknown) {
    console.warn('Enum alter note (may already exist or not supported in transaction):', (err as Error).message);
  }

  console.log('Adding password_hash and password_salt columns to users table...');
  await db.execute(sql`ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "password_hash" varchar(255);`);
  await db.execute(sql`ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "password_salt" varchar(255);`);
  console.log('Columns confirmed.');

  console.log('\n--- Step 2: Hashing Super Admin password ("Procucev@123") ---');
  const superAdminPassword = 'Procucev@123';
  const { hash, salt } = hashPassword(superAdminPassword);
  console.log('Generated Salt:', salt);
  console.log('Generated Hash length:', hash.length);

  const superAdminData = {
    id: 'a0000000-0000-0000-0000-000000000001',
    email: 'sudheer.kangala@procucev.com',
    firstName: 'Sudheer',
    lastName: 'Kangala',
    role: 'super_admin' as const,
    phone: '+919820000001',
    passwordHash: hash,
    passwordSalt: salt,
    isActive: true,
  };

  console.log('\n--- Step 3: Upserting Super Admin user ---');
  const [existingUser] = await db
    .select()
    .from(users)
    .where(eq(users.email, superAdminData.email))
    .limit(1);

  if (existingUser) {
    console.log('Super Admin user already exists. Updating password and role...');
    await db
      .update(users)
      .set({
        firstName: superAdminData.firstName,
        lastName: superAdminData.lastName,
        role: superAdminData.role,
        passwordHash: hash,
        passwordSalt: salt,
        isActive: true,
        updatedAt: new Date(),
      })
      .where(eq(users.email, superAdminData.email));
  } else {
    console.log('Inserting new Super Admin user...');
    await db.insert(users).values(superAdminData);
  }

  console.log('\n--- Step 4: Ensuring existing demo users also have password hash for Procucev@123 ---');
  await db
    .update(users)
    .set({
      passwordHash: hash,
      passwordSalt: salt,
    })
    .where(sql`"password_hash" IS NULL`);

  console.log('\n--- Verification: Checking Super Admin in database ---');
  const [verified] = await db
    .select()
    .from(users)
    .where(eq(users.email, superAdminData.email))
    .limit(1);

  console.log('Verified User in DB:', {
    id: verified?.id,
    email: verified?.email,
    firstName: verified?.firstName,
    lastName: verified?.lastName,
    role: verified?.role,
    isActive: verified?.isActive,
    hasPasswordHash: Boolean(verified?.passwordHash),
  });

  console.log('\nAuth migration & Super Admin creation completed successfully!');
  process.exit(0);
}

migrateAuthAndSuperAdmin().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});

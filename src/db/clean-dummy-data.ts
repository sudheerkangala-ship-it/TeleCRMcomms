import { db } from './index';
import { eq, ne } from 'drizzle-orm';
import { users, teams } from './schema/users';
import { activityLog } from './schema/system';
import { contacts, companies, platformStatus } from './schema/contacts';
import { callLogs, followUps } from './schema/calls';
import { messages, messageEvents, templates } from './schema/messages';
import { campaigns, segments } from './schema/campaigns';
import { hashPassword } from '../lib/auth/password';

async function cleanDummyData() {
  console.log('--- Cleaning all dummy data from Neon PostgreSQL ---');

  // 1. Delete dependent transactional records
  console.log('Clearing message events & messages...');
  await db.delete(messageEvents);
  await db.delete(messages);

  console.log('Clearing follow-ups...');
  await db.delete(followUps);

  console.log('Clearing call logs...');
  await db.delete(callLogs);

  console.log('Clearing campaigns & segments...');
  await db.delete(campaigns);
  await db.delete(segments);

  // 2. Delete contacts, platform status, and companies
  console.log('Clearing contacts...');
  await db.delete(contacts);

  console.log('Clearing platform statuses...');
  await db.delete(platformStatus);

  console.log('Clearing companies...');
  await db.delete(companies);

  // 3. Dissociate team foreign keys on users
  console.log('Resetting team IDs on users...');
  await db.update(users).set({ teamId: null });

  // 4. Delete teams
  console.log('Clearing dummy calling teams...');
  await db.delete(teams);

  // 5. Ensure Super Admin user exists with correct password and ID
  const superAdminId = 'a0000000-0000-0000-0000-000000000001';
  const superAdminEmail = 'sudheer.kangala@procucev.com';
  const { hash, salt } = hashPassword('Procucev@123');

  const [existingSuperAdmin] = await db
    .select()
    .from(users)
    .where(eq(users.email, superAdminEmail))
    .limit(1);

  if (existingSuperAdmin) {
    console.log('Updating super admin credentials and role...');
    await db
      .update(users)
      .set({
        firstName: 'Sudheer',
        lastName: 'Kangala',
        role: 'super_admin',
        passwordHash: hash,
        passwordSalt: salt,
        isActive: true,
        teamId: null,
        updatedAt: new Date(),
      })
      .where(eq(users.email, superAdminEmail));
  } else {
    console.log('Inserting super admin user...');
    await db.insert(users).values({
      id: superAdminId,
      email: superAdminEmail,
      firstName: 'Sudheer',
      lastName: 'Kangala',
      role: 'super_admin',
      phone: '+919820000001',
      passwordHash: hash,
      passwordSalt: salt,
      isActive: true,
    });
  }

  // 6. Point templates createdBy to Super Admin
  console.log('Updating template createdBy references to Super Admin...');
  await db.update(templates).set({ createdBy: superAdminId });

  // 7. Clear audit log references if any
  try {
    console.log('Clearing activity log...');
    await db.delete(activityLog);
  } catch (e) {
    console.warn('Note on audit log clearing:', e);
  }

  // 8. Delete all dummy users (anyone other than sudheer.kangala@procucev.com)
  console.log('Deleting all dummy users...');
  const deletedUsers = await db
    .delete(users)
    .where(ne(users.email, superAdminEmail))
    .returning({ email: users.email });

  console.log('Deleted dummy users:', deletedUsers.map((u) => u.email));

  // 9. Verify remaining users
  const remainingUsers = await db
    .select({ id: users.id, email: users.email, role: users.role })
    .from(users);

  console.log('Remaining authentic users in DB:', remainingUsers);
  console.log('--- Dummy data wipe completed successfully ---');
  process.exit(0);
}

cleanDummyData().catch((err) => {
  console.error('Data cleaning failed:', err);
  process.exit(1);
});

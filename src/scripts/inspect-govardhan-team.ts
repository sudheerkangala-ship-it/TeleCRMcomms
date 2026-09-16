import { db } from '../db';
import { teams, users } from '../db/schema';
import { eq, or, ilike } from 'drizzle-orm';

async function main() {
  console.log('--- Inspecting Teams & Users ---');

  const allTeams = await db.select().from(teams);
  console.log('All Teams in DB:', allTeams.map(t => ({ id: t.id, name: t.name, teamType: t.teamType })));

  const govardhanTeams = await db.select().from(teams).where(
    or(
      eq(teams.teamType, 'sellers'),
      ilike(teams.name, '%Govardhan%')
    )
  );
  console.log('Govardhan Team(s):', govardhanTeams);

  if (govardhanTeams.length > 0) {
    const teamIds = govardhanTeams.map(t => t.id);
    for (const tid of teamIds) {
      const members = await db.select({
        id: users.id,
        name: users.firstName,
        lastName: users.lastName,
        email: users.email,
        role: users.role,
        roundRobinEnabled: users.roundRobinEnabled
      }).from(users).where(eq(users.teamId, tid));
      console.log(`Members in team ${tid}:`, members);
    }
  }

  const allUsers = await db.select({
    id: users.id,
    firstName: users.firstName,
    lastName: users.lastName,
    email: users.email,
    role: users.role,
    teamId: users.teamId
  }).from(users);
  console.log('All Users in DB count:', allUsers.length);
  console.log('All Users:', allUsers);

  process.exit(0);
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});

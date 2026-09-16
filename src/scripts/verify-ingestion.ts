import { db } from '../db';
import { contacts, companies, platformStatus, teams, users } from '../db/schema';
import { eq, desc, sql } from 'drizzle-orm';

async function verify() {
  console.log('--- Verifying Ingested Sellers ---');

  // Check Govardhan Team
  const [gTeam] = await db.select().from(teams).where(eq(teams.teamType, 'sellers'));
  console.log('Govardhan Team:', gTeam);

  // Check Govardhan User
  const [gUser] = await db.select().from(users).where(eq(users.email, 'govardhan@procucev.com'));
  console.log('Govardhan User:', { id: gUser.id, name: `${gUser.firstName} ${gUser.lastName}`, role: gUser.role, teamId: gUser.teamId });

  // Sample 5 contacts with their company and platform status
  const sampleContacts = await db
    .select({
      id: contacts.id,
      name: sql<string>`${contacts.firstName} || ' ' || ${contacts.lastName}`,
      phone: contacts.primaryPhone,
      email: contacts.primaryEmail,
      contactType: contacts.contactType,
      ownerId: contacts.ownerId,
      city: contacts.city,
      state: contacts.state,
      companyName: companies.name,
      gstin: companies.gstin,
      industry: companies.industry,
      registeredAs: platformStatus.registeredAs,
      registeredAt: platformStatus.registeredAt,
      productsTheySell: platformStatus.productsTheySell,
    })
    .from(contacts)
    .innerJoin(platformStatus, eq(contacts.id, platformStatus.contactId))
    .leftJoin(companies, eq(contacts.companyId, companies.id))
    .where(eq(contacts.ownerId, gUser.id))
    .limit(5);

  console.log('\nSample Ingested Contacts:');
  console.log(JSON.stringify(sampleContacts, null, 2));

  // Count totals for Govardhan's team
  const [totalGovardhanContacts] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(contacts)
    .where(eq(contacts.ownerId, gUser.id));

  console.log(`\nTotal Contacts Assigned to Govardhan: ${totalGovardhanContacts.count}`);

  process.exit(0);
}

verify().catch(console.error);

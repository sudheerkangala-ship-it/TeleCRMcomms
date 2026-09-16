import { db } from '../db';
import { contacts, companies, platformStatus } from '../db/schema';
import { count } from 'drizzle-orm';

async function main() {
  const [cCount] = await db.select({ val: count() }).from(contacts);
  const [compCount] = await db.select({ val: count() }).from(companies);
  const [psCount] = await db.select({ val: count() }).from(platformStatus);

  console.log('Current DB Stats:');
  console.log('- Contacts:', cCount?.val || 0);
  console.log('- Companies:', compCount?.val || 0);
  console.log('- Platform Status:', psCount?.val || 0);

  process.exit(0);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});

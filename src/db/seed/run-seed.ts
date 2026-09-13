import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
dotenv.config();

async function main() {
  console.log('--- Starting Database Seeding on Neon PostgreSQL ---');
  const { seedFoundation } = await import('./seed-foundation');
  const { seedContactsBatch } = await import('./seed-900k');
  await seedFoundation();
  await seedContactsBatch(150);
  console.log('--- Database Seeding Completed Successfully ---');
  process.exit(0);
}

main().catch((err) => {
  console.error('Seeding failed:', err);
  process.exit(1);
});

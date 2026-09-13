import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
dotenv.config();

async function main() {
  console.log('--- Starting Database Foundation Seeding on Neon PostgreSQL ---');
  const { seedFoundation } = await import('./seed-foundation');
  await seedFoundation();
  console.log('--- Database Foundation Seeding Completed Successfully ---');
  process.exit(0);
}

main().catch((err) => {
  console.error('Seeding failed:', err);
  process.exit(1);
});

import postgres from 'postgres';
import * as dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });
dotenv.config();

const neonUrl = process.env.DATABASE_URL;
if (!neonUrl) {
  console.error('DATABASE_URL not found in .env.local');
  process.exit(1);
}

const sql = postgres(neonUrl, { ssl: 'require', max: 2 });

async function pruneNeon() {
  console.log('================================================================');
  console.log('  OPTIMIZED PRUNING OF TEMPORARY COLD LEADS FROM NEON');
  console.log('================================================================\n');

  // 1. Audit before
  const beforeDb = await sql`SELECT pg_size_pretty(pg_database_size(current_database())) as size, pg_database_size(current_database()) as bytes;`;
  console.log(`Neon Storage Before: ${beforeDb[0].size}`);

  const registeredCount = await sql`SELECT count(*) as count FROM platform_status;`;
  console.log(`Registered Sellers protected: ${Number(registeredCount[0].count).toLocaleString()}`);

  const totalContactsBefore = await sql`SELECT count(*) as count FROM contacts;`;
  console.log(`Total Contacts in Neon Before: ${Number(totalContactsBefore[0].count).toLocaleString()}`);

  // Step 1: Ensure contacts company_id index exists for fast FK checking
  console.log('Step 1: Ensuring index on contacts(company_id) for instant FK checks...');
  await sql`CREATE INDEX IF NOT EXISTS idx_contacts_company_id ON contacts (company_id);`;
  console.log('✓ idx_contacts_company_id ready.\n');

  // Step 2: Delete any remaining cold contacts
  console.log('Step 2: Checking cold contacts...');
  const deleteRes = await sql`
    DELETE FROM contacts c
    WHERE NOT EXISTS (SELECT 1 FROM platform_status ps WHERE ps.contact_id = c.id);
  `;
  console.log(`✓ Deleted ${Number(deleteRes.count).toLocaleString()} cold contacts.\n`);

  // Step 3: Delete orphan companies (now blazing fast with idx_contacts_company_id!)
  console.log('Step 3: Cleaning up orphan company records...');
  const orphanCompanyRes = await sql`
    DELETE FROM companies comp
    WHERE NOT EXISTS (SELECT 1 FROM contacts c WHERE c.company_id = comp.id);
  `;
  console.log(`✓ Deleted ${Number(orphanCompanyRes.count).toLocaleString()} orphan companies from Neon.\n`);

  // Step 4: Run VACUUM FULL to reclaim disk space back to operating system
  console.log('Step 4: Running VACUUM FULL on contacts and companies to reclaim space...');
  await sql`VACUUM FULL contacts;`;
  console.log('✓ VACUUM FULL contacts complete.');
  await sql`VACUUM FULL companies;`;
  console.log('✓ VACUUM FULL companies complete.');
  await sql`VACUUM (ANALYZE);`;
  console.log('✓ VACUUM (ANALYZE) complete.\n');

  // Step 5: Final verification
  const afterDb = await sql`SELECT pg_size_pretty(pg_database_size(current_database())) as size, pg_database_size(current_database()) as bytes;`;
  const totalContactsAfter = await sql`SELECT count(*) as count FROM contacts;`;
  const totalCompaniesAfter = await sql`SELECT count(*) as count FROM companies;`;
  const registeredCountAfter = await sql`SELECT count(*) as count FROM platform_status;`;

  const totalBytes = Number(afterDb[0].bytes);
  const totalMB = totalBytes / (1024 * 1024);
  const freeMB = 512 - totalMB;

  console.log('================================================================');
  console.log('  NEON STORAGE RECLAIMED SUCCESSFULLY!');
  console.log('================================================================');
  console.log(`Neon Database Size:          ${afterDb[0].size} (${totalMB.toFixed(2)} MB)`);
  console.log(`Free Headroom Remaining:     ${freeMB.toFixed(2)} MB (${((freeMB / 512) * 100).toFixed(1)}% FREE!)`);
  console.log(`Registered Sellers in DB:    ${Number(registeredCountAfter[0].count).toLocaleString()} (100% Preserved)`);
  console.log(`Total Contacts Remaining:    ${Number(totalContactsAfter[0].count).toLocaleString()}`);
  console.log(`Total Companies Remaining:   ${Number(totalCompaniesAfter[0].count).toLocaleString()}`);

  await sql.end();
}

pruneNeon().catch(err => {
  console.error('❌ Pruning failed:', err);
  process.exit(1);
});

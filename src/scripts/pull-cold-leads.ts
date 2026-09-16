import postgres from 'postgres';
import * as dotenv from 'dotenv';
import { coldSql, ColdVendor } from '../lib/db/cold-db';
import { db } from '../db';
import { users, companies, contacts } from '../db/schema';
import { eq, sql } from 'drizzle-orm';
import { normalizeCompanyName } from '../lib/ingest/normalizer';

dotenv.config({ path: '.env.local' });
dotenv.config();

async function pullLeads() {
  if (!coldSql) {
    console.error('❌ COLD_DATABASE_URL is not set in .env.local');
    process.exit(1);
  }

  // Parse CLI args: e.g. npm run leads:pull -- 5000
  const args = process.argv.slice(2);
  const limitArg = args.find(a => /^\d+$/.test(a)) || '5000';
  const batchSize = Math.min(Math.max(parseInt(limitArg, 10), 100), 50000);

  console.log('================================================================');
  console.log(`  PULLING ${batchSize.toLocaleString()} COLD LEADS FROM SUPABASE -> NEON`);
  console.log('================================================================\n');

  // 1. Resolve Govardhan Team Lead in Neon
  const [owner] = await db
    .select({ id: users.id, email: users.email })
    .from(users)
    .where(eq(users.email, 'govardhan@procucev.com'))
    .limit(1);

  const ownerId = owner?.id || null;
  console.log(`Step 1: Assignee: ${owner ? owner.email : 'Unassigned'} (${ownerId || 'none'})`);

  // 2. Query pending cold vendors from Supabase
  console.log(`Step 2: Fetching ${batchSize} pending leads from Supabase cold_vendors...`);
  const leads = await coldSql<ColdVendor[]>`
    SELECT * 
    FROM cold_vendors 
    WHERE status = 'pending' 
    ORDER BY created_at ASC 
    LIMIT ${batchSize};
  `;

  if (leads.length === 0) {
    console.log('No pending leads found in Supabase cold store! All leads have already been dispatched.');
    process.exit(0);
  }

  console.log(`✓ Retrieved ${leads.length.toLocaleString()} leads from Supabase.\n`);

  // 3. Insert into Neon
  console.log('Step 3: Inserting into Neon contacts & companies...');
  const neonPg = postgres(process.env.DATABASE_URL!, { ssl: 'require', max: 5 });

  const companyRows = leads.map(l => ({
    name: l.company_name,
    normalised_name: normalizeCompanyName(l.company_name).slice(0, 255),
    city: l.city,
    state: l.state,
    pincode: l.pincode,
    category: 'seller',
    website: l.website,
  }));

  // Insert companies and return ids
  const insertedCompanies = await neonPg`
    INSERT INTO companies ${neonPg(companyRows, 'name', 'normalised_name', 'city', 'state', 'pincode', 'category', 'website')}
    RETURNING id, normalised_name;
  `;

  const compMap = new Map<string, string>();
  for (const c of insertedCompanies) {
    compMap.set(c.normalised_name, c.id);
  }

  const contactRows = leads.map(l => {
    const norm = normalizeCompanyName(l.company_name).slice(0, 255);
    const compId = compMap.get(norm) || null;
    return {
      contact_type: 'seller',
      first_name: l.company_name.slice(0, 100),
      last_name: '',
      primary_phone: l.phone,
      primary_email: l.primary_email,
      company_id: compId,
      city: l.city,
      state: l.state,
      pincode: l.pincode,
      source: 'cold_database',
      source_detail: 'supabase_archive_dispatch',
      owner_id: ownerId,
      lifecycle_stage: 'lead',
      tags: ['cold_db_seller', 'subteam_2_cold_db_sellers'],
      custom_fields: JSON.stringify({ category: l.category }),
    };
  });

  await neonPg`
    INSERT INTO contacts ${neonPg(
      contactRows,
      'contact_type',
      'first_name',
      'last_name',
      'primary_phone',
      'primary_email',
      'company_id',
      'city',
      'state',
      'pincode',
      'source',
      'source_detail',
      'owner_id',
      'lifecycle_stage',
      'tags',
      'custom_fields'
    )}
    ON CONFLICT (primary_phone) WHERE deleted_at IS NULL DO NOTHING;
  `;

  console.log(`✓ Inserted ${leads.length.toLocaleString()} contacts into Neon live CRM.\n`);

  // 4. Mark dispatched in Supabase
  const dispatchedIds = leads.map(l => l.id);
  await coldSql`
    UPDATE cold_vendors 
    SET status = 'dispatched', dispatched_at = now() 
    WHERE id = ANY(${dispatchedIds});
  `;
  console.log(`✓ Marked ${dispatchedIds.length.toLocaleString()} leads as dispatched in Supabase.\n`);

  // 5. Remaining in Supabase
  const [rem] = await coldSql`SELECT count(*) as count FROM cold_vendors WHERE status = 'pending';`;
  console.log('================================================================');
  console.log('  DISPATCH COMPLETE!');
  console.log(`  Dispatched in this run:  ${leads.length.toLocaleString()}`);
  console.log(`  Remaining in Supabase:   ${Number(rem.count).toLocaleString()}`);
  console.log('================================================================');

  await neonPg.end();
  await coldSql.end();
}

pullLeads().catch(err => {
  console.error('❌ Lead pull failed:', err);
  process.exit(1);
});

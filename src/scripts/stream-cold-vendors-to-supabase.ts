import fs from 'fs';
import readline from 'readline';
import Papa from 'papaparse';
import postgres from 'postgres';
import * as dotenv from 'dotenv';
import { normalizeIndianPhone, normalizeEmail, normalizeIndianState, normalizeCompanyName } from '../lib/ingest/normalizer';

dotenv.config({ path: '.env.local' });
dotenv.config();

const CSV_FILE_PATH = 'C:/Users/sudhe/Downloads/vendor final data without registration.csv';
const COLD_DB_URL = process.env.COLD_DATABASE_URL;

if (!COLD_DB_URL) {
  console.error('❌ COLD_DATABASE_URL is not defined in .env.local');
  process.exit(1);
}

const sql = postgres(COLD_DB_URL, { ssl: 'require', max: 5 });

interface ColdVendorRow {
  company_name: string;
  phone: string;
  primary_email: string | null;
  alternate_email: string | null;
  website: string | null;
  pincode: string | null;
  city: string | null;
  state: string | null;
  category: string | null;
  status: string;
}

async function initColdSchema() {
  console.log('Step 1: Initializing cold_vendors table and indexes in Supabase...');
  await sql`
    CREATE TABLE IF NOT EXISTS cold_vendors (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      company_name VARCHAR(255) NOT NULL,
      phone VARCHAR(25) NOT NULL,
      primary_email VARCHAR(255),
      alternate_email VARCHAR(255),
      website VARCHAR(255),
      pincode VARCHAR(10),
      city VARCHAR(100),
      state VARCHAR(100),
      category VARCHAR(100),
      status VARCHAR(50) DEFAULT 'pending' NOT NULL,
      dispatched_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ DEFAULT now() NOT NULL
    );
  `;

  await sql`
    CREATE UNIQUE INDEX IF NOT EXISTS uniq_cold_vendors_phone ON cold_vendors (phone);
  `;
  await sql`
    CREATE INDEX IF NOT EXISTS idx_cold_vendors_status ON cold_vendors (status) WHERE status = 'pending';
  `;
  await sql`
    CREATE INDEX IF NOT EXISTS idx_cold_vendors_state_city ON cold_vendors (state, city);
  `;
  await sql`
    CREATE INDEX IF NOT EXISTS idx_cold_vendors_category ON cold_vendors (category);
  `;
  console.log('✓ Supabase cold_vendors schema ready.\n');
}

async function streamCsvToSupabase() {
  const startTime = Date.now();
  console.log('================================================================');
  console.log('  STREAMING MASTER COLD VENDOR DATABASE TO SUPABASE');
  console.log(`  Source CSV: ${CSV_FILE_PATH}`);
  console.log('================================================================\n');

  await initColdSchema();

  if (!fs.existsSync(CSV_FILE_PATH)) {
    throw new Error(`CSV file not found at: ${CSV_FILE_PATH}`);
  }

  // Check existing phones in Supabase to support resuming if needed
  console.log('Step 2: Checking existing records in Supabase cold_vendors...');
  const countRes = await sql`SELECT count(*) as count FROM cold_vendors;`;
  console.log(`Currently in Supabase: ${Number(countRes[0].count).toLocaleString()} records.\n`);

  const phoneSet = new Set<string>();

  console.log('Step 3: Streaming rows from CSV and inserting in batches of 1,000...\n');
  const fileStream = fs.createReadStream(CSV_FILE_PATH, { encoding: 'utf8' });
  const rl = readline.createInterface({
    input: fileStream,
    crlfDelay: Infinity,
  });

  let totalLines = 0;
  let validRows = 0;
  let insertedRows = 0;
  let duplicatePhoneSkips = 0;
  let invalidPhoneSkips = 0;
  let isHeader = true;

  const BATCH_SIZE = 1000;
  let batch: ColdVendorRow[] = [];

  const flush = async () => {
    if (batch.length === 0) return;
    const currentBatch = batch;
    batch = [];

    await sql`
      INSERT INTO cold_vendors ${sql(
        currentBatch,
        'company_name',
        'phone',
        'primary_email',
        'alternate_email',
        'website',
        'pincode',
        'city',
        'state',
        'category',
        'status'
      )}
      ON CONFLICT (phone) DO NOTHING;
    `;
    insertedRows += currentBatch.length;
  };

  for await (const line of rl) {
    totalLines++;
    if (isHeader) {
      isHeader = false;
      continue;
    }
    if (!line.trim()) continue;

    const parseRes = Papa.parse<string[]>(line);
    if (!parseRes.data || !parseRes.data[0]) continue;
    const cols = parseRes.data[0];

    const rawCompany = (cols[0] || '').trim();
    const rawPhone = (cols[1] || '').trim();
    const rawEmail1 = (cols[2] || '').trim().toLowerCase();
    const rawEmail2 = (cols[3] || '').trim().toLowerCase();
    const rawWebsite = (cols[4] || '').trim();
    const rawPincode = (cols[6] || '').trim();
    const rawCity = (cols[7] || '').trim();
    const rawState = (cols[8] || '').trim();
    const rawCategory = (cols[9] || '').trim();

    // 1. Phone validation & deduplication
    const phoneRes = normalizeIndianPhone(rawPhone);
    if (!phoneRes.isValid || !phoneRes.e164) {
      invalidPhoneSkips++;
      continue;
    }

    if (phoneSet.has(phoneRes.e164)) {
      duplicatePhoneSkips++;
      continue;
    }
    phoneSet.add(phoneRes.e164);

    // 2. Email normalization
    const emailRes1 = rawEmail1 ? normalizeEmail(rawEmail1) : { isValid: false, email: '' };
    const emailRes2 = rawEmail2 ? normalizeEmail(rawEmail2) : { isValid: false, email: '' };

    const companyName = rawCompany ? rawCompany.slice(0, 255) : 'Unknown Vendor';
    const city = rawCity ? rawCity.slice(0, 100) : null;
    const state = rawState ? normalizeIndianState(rawState).slice(0, 100) : null;
    const pincode = rawPincode ? rawPincode.replace(/\D/g, '').slice(0, 10) : null;
    const category = rawCategory ? rawCategory.slice(0, 100) : 'General';
    const website = rawWebsite ? rawWebsite.slice(0, 255) : null;

    batch.push({
      company_name: companyName,
      phone: phoneRes.e164,
      primary_email: emailRes1.isValid ? emailRes1.email : null,
      alternate_email: emailRes2.isValid ? emailRes2.email : null,
      website,
      pincode,
      city,
      state,
      category,
      status: 'pending',
    });

    validRows++;

    if (batch.length >= BATCH_SIZE) {
      await flush();
    }

    if (totalLines % 50000 === 0) {
      const elapsedSec = ((Date.now() - startTime) / 1000).toFixed(1);
      const rate = Math.round(validRows / (Number(elapsedSec) || 1));
      console.log(
        `[Progress] Processed ${totalLines.toLocaleString()} CSV rows | ` +
        `Valid & Queued: ${validRows.toLocaleString()} | ` +
        `Rate: ${rate.toLocaleString()} rows/s | ` +
        `Elapsed: ${elapsedSec}s`
      );
    }
  }

  // Flush remaining batch
  await flush();

  const totalTimeSec = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log('\n================================================================');
  console.log('  STREAMING COMPLETED SUCCESSFULLY!');
  console.log('================================================================');
  console.log(`Total CSV Lines Read:     ${totalLines.toLocaleString()}`);
  console.log(`Valid Unique Contacts:    ${validRows.toLocaleString()}`);
  console.log(`Duplicate Phones Skipped: ${duplicatePhoneSkips.toLocaleString()}`);
  console.log(`Invalid Phones Skipped:   ${invalidPhoneSkips.toLocaleString()}`);
  console.log(`Total Ingestion Time:     ${totalTimeSec}s`);

  // Final verification from Supabase
  const finalCount = await sql`SELECT count(*) as count FROM cold_vendors;`;
  const dbSizeRes = await sql`SELECT pg_size_pretty(pg_database_size(current_database())) as size;`;
  const tableSizeRes = await sql`SELECT pg_size_pretty(pg_total_relation_size('cold_vendors')) as size;`;

  console.log('\n=== SUPABASE VERIFICATION ===');
  console.log(`Total Cold Vendors in DB:   ${Number(finalCount[0].count).toLocaleString()}`);
  console.log(`Table Size (cold_vendors):  ${tableSizeRes[0].size}`);
  console.log(`Total Supabase DB Size:     ${dbSizeRes[0].size} / 512 MB Free Cap`);

  await sql.end();
}

streamCsvToSupabase().catch(err => {
  console.error('❌ Streaming failed:', err);
  process.exit(1);
});

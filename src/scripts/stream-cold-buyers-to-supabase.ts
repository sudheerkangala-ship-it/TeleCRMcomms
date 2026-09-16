import fs from 'fs';
import readline from 'readline';
import Papa from 'papaparse';
import postgres from 'postgres';
import * as dotenv from 'dotenv';
import { normalizeIndianPhone, normalizeEmail, normalizeIndianState } from '../lib/ingest/normalizer';

dotenv.config({ path: '.env.local' });
dotenv.config();

const CSV_FILE_PATH = 'C:/Users/sudhe/Downloads/Apollo Unregistered buyers.csv';
const COLD_DB_URL = process.env.COLD_DATABASE_URL;

if (!COLD_DB_URL) {
  console.error('❌ COLD_DATABASE_URL is not defined in .env.local');
  process.exit(1);
}

// Initialize Supabase connection
const sql = postgres(COLD_DB_URL, {
  ssl: 'require',
  max: 5,
  idle_timeout: 30,
  connect_timeout: 15,
  prepare: false,
});

interface ColdBuyerInsertRow {
  contact_name: string | null;
  job_title: string | null;
  company_name: string;
  email: string | null;
  phone: string | null;
  mobile: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  industry: string | null;
  status: string;
}

async function initColdBuyersSchema() {
  console.log('Step 1: Initializing cold_buyers table and indexes in Supabase...');

  await sql`
    CREATE TABLE IF NOT EXISTS cold_buyers (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      contact_name VARCHAR(255),
      job_title VARCHAR(255),
      company_name VARCHAR(255) NOT NULL,
      email VARCHAR(255),
      phone VARCHAR(50),
      mobile VARCHAR(50),
      city VARCHAR(100),
      state VARCHAR(100),
      country VARCHAR(100),
      industry VARCHAR(150),
      status VARCHAR(50) DEFAULT 'pending' NOT NULL,
      dispatched_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ DEFAULT now() NOT NULL
    );
  `;

  await sql`
    CREATE UNIQUE INDEX IF NOT EXISTS uniq_cold_buyers_email 
    ON cold_buyers (email) 
    WHERE email IS NOT NULL;
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_cold_buyers_phone 
    ON cold_buyers (phone) 
    WHERE phone IS NOT NULL;
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_cold_buyers_status 
    ON cold_buyers (status) 
    WHERE status = 'pending';
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_cold_buyers_state_city 
    ON cold_buyers (state, city);
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_cold_buyers_company 
    ON cold_buyers (company_name);
  `;

  console.log('✓ Supabase cold_buyers schema and indexes ready.\n');
}

async function streamBuyersToSupabase() {
  const startTime = Date.now();
  console.log('================================================================');
  console.log('  STREAMING ACTIONABLE UNREGISTERED BUYERS TO SUPABASE');
  console.log('  Strategy: Option C (Actionable contacts only, omitting keywords)');
  console.log(`  Source CSV: ${CSV_FILE_PATH}`);
  console.log('================================================================\n');

  if (!fs.existsSync(CSV_FILE_PATH)) {
    throw new Error(`CSV file not found at: ${CSV_FILE_PATH}`);
  }

  await initColdBuyersSchema();

  // Check if any records already exist (supports resume/re-run)
  const existingCountRes = await sql`SELECT count(*) as count FROM cold_buyers;`;
  const existingCount = Number(existingCountRes[0].count);
  console.log(`Step 2: Checking existing records in Supabase cold_buyers...`);
  console.log(`Currently in Supabase: ${existingCount.toLocaleString()} records.\n`);

  const seenEmails = new Set<string>();
  const seenPhoneOnly = new Set<string>();

  // If table already had records, load existing emails into memory to avoid duplicates on resume
  if (existingCount > 0) {
    console.log('Loading existing emails from Supabase to prevent duplicates...');
    const existingEmails = await sql`SELECT email FROM cold_buyers WHERE email IS NOT NULL;`;
    for (const r of existingEmails) {
      if (r.email) seenEmails.add(r.email.toLowerCase());
    }
    console.log(`Loaded ${seenEmails.size.toLocaleString()} existing emails.\n`);
  }

  console.log('Step 3: Streaming rows from CSV and inserting in batches of 1,000...\n');

  const fileStream = fs.createReadStream(CSV_FILE_PATH, { encoding: 'utf8' });
  const rl = readline.createInterface({
    input: fileStream,
    crlfDelay: Infinity,
  });

  let totalLines = 0;
  let skippedNoContact = 0;
  let dupEmailSkips = 0;
  let dupPhoneSkips = 0;
  let validQueued = 0;
  let insertedTotal = 0;
  let isHeader = true;

  const BATCH_SIZE = 1000;
  let batch: ColdBuyerInsertRow[] = [];

  const flushBatch = async () => {
    if (batch.length === 0) return;
    const currentBatch = batch;
    batch = [];

    let retries = 3;
    while (retries > 0) {
      try {
        await sql`
          INSERT INTO cold_buyers ${sql(
            currentBatch,
            'contact_name',
            'job_title',
            'company_name',
            'email',
            'phone',
            'mobile',
            'city',
            'state',
            'country',
            'industry',
            'status'
          )}
          ON CONFLICT (email) WHERE email IS NOT NULL DO NOTHING;
        `;
        insertedTotal += currentBatch.length;
        break;
      } catch (err: any) {
        retries--;
        console.warn(`[Batch Warning] Insert failed (${err.message}). Retrying... (${retries} attempts left)`);
        if (retries === 0) {
          throw err;
        }
        await new Promise((res) => setTimeout(res, 2000));
      }
    }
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

    const rawCompany = (cols[1] || '').trim();
    const rawName = (cols[2] || '').trim();
    const rawTitle = (cols[3] || '').trim();
    const rawEmail = (cols[4] || '').trim().toLowerCase();
    const rawPhone = (cols[5] || '').trim();
    const rawMobile = (cols[6] || '').trim();
    // cols[7] is Keywords -> completely omitted as per Option C
    const rawCity = (cols[8] || '').trim();
    const rawState = (cols[9] || '').trim();
    const rawCountry = (cols[10] || '').trim();
    const rawIndustry = (cols[11] || '').trim();

    // 1. Validate email
    const emailNorm = rawEmail ? normalizeEmail(rawEmail) : { isValid: false, email: '' };
    const validEmail = emailNorm.isValid ? emailNorm.email : null;

    // 2. Validate phones
    const phoneNorm = rawPhone ? normalizeIndianPhone(rawPhone) : { isValid: false, e164: '' };
    const mobileNorm = rawMobile ? normalizeIndianPhone(rawMobile) : { isValid: false, e164: '' };

    const cleanPhoneDigits = rawPhone.replace(/\D/g, '');
    const cleanMobileDigits = rawMobile.replace(/\D/g, '');

    const validPhone = phoneNorm.isValid
      ? phoneNorm.e164
      : cleanPhoneDigits.length >= 7
      ? rawPhone.slice(0, 50)
      : null;

    const validMobile = mobileNorm.isValid
      ? mobileNorm.e164
      : cleanMobileDigits.length >= 7
      ? rawMobile.slice(0, 50)
      : null;

    // Filter: must have at least email or phone/mobile
    if (!validEmail && !validPhone && !validMobile) {
      skippedNoContact++;
      continue;
    }

    // 3. Deduplication
    if (validEmail) {
      if (seenEmails.has(validEmail)) {
        dupEmailSkips++;
        continue;
      }
      seenEmails.add(validEmail);
    } else {
      // Phone only: deduplicate on primary phone
      const primaryPhoneKey = validPhone || validMobile || '';
      if (seenPhoneOnly.has(primaryPhoneKey)) {
        dupPhoneSkips++;
        continue;
      }
      seenPhoneOnly.add(primaryPhoneKey);
    }

    // 4. Format & clean attributes
    const companyName = rawCompany ? rawCompany.slice(0, 255) : 'Unknown Enterprise';
    const contactName = rawName ? rawName.slice(0, 255) : null;
    const jobTitle = rawTitle ? rawTitle.slice(0, 255) : null;
    const city = rawCity ? rawCity.slice(0, 100) : null;
    const state = rawState ? normalizeIndianState(rawState).slice(0, 100) : null;
    const country = rawCountry ? rawCountry.slice(0, 100) : 'India';
    const industry = rawIndustry ? rawIndustry.slice(0, 150) : null;

    batch.push({
      contact_name: contactName,
      job_title: jobTitle,
      company_name: companyName,
      email: validEmail,
      phone: validPhone,
      mobile: validMobile,
      city,
      state,
      country,
      industry,
      status: 'pending',
    });

    validQueued++;

    if (batch.length >= BATCH_SIZE) {
      await flushBatch();
    }

    if (totalLines % 50000 === 0) {
      const elapsedSec = (Date.now() - startTime) / 1000;
      const rate = Math.round(validQueued / (elapsedSec || 1));
      const percentTotal = ((totalLines / 1028385) * 100).toFixed(1);
      console.log(
        `[Progress ${percentTotal}%] Processed ${totalLines.toLocaleString()} CSV lines | ` +
        `Queued: ${validQueued.toLocaleString()} | ` +
        `Inserted: ${insertedTotal.toLocaleString()} | ` +
        `Rate: ${rate} rows/s`
      );
    }
  }

  // Flush remaining rows
  if (batch.length > 0) {
    await flushBatch();
  }

  const durationSec = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log('\n================================================================');
  console.log('  INGESTION COMPLETE!');
  console.log('================================================================');
  console.log(`Total CSV Lines Read:         ${totalLines.toLocaleString()}`);
  console.log(`Skipped (No Contact Info):    ${skippedNoContact.toLocaleString()}`);
  console.log(`Skipped (Duplicate Emails):   ${dupEmailSkips.toLocaleString()}`);
  console.log(`Skipped (Duplicate Phones):   ${dupPhoneSkips.toLocaleString()}`);
  console.log(`Successfully Ingested Buyers: ${insertedTotal.toLocaleString()}`);
  console.log(`Total Time Taken:             ${durationSec}s`);
  console.log('================================================================\n');

  // Verify final count and table size
  const finalCount = await sql`SELECT count(*) as count FROM cold_buyers;`;
  const tableSize = await sql`
    SELECT pg_size_pretty(pg_total_relation_size('cold_buyers')) as total_size,
           pg_size_pretty(pg_relation_size('cold_buyers')) as table_size,
           pg_size_pretty(pg_total_relation_size('cold_buyers') - pg_relation_size('cold_buyers')) as index_size;
  `;
  const dbSize = await sql`SELECT pg_size_pretty(pg_database_size(current_database())) as db_size;`;

  console.log('=== FINAL SUPABASE STORAGE VERIFICATION ===');
  console.log(`cold_buyers Row Count:   ${Number(finalCount[0].count).toLocaleString()}`);
  console.log(`cold_buyers Total Size:  ${tableSize[0].total_size} (Data: ${tableSize[0].table_size}, Indexes: ${tableSize[0].index_size})`);
  console.log(`Total Supabase DB Size:  ${dbSize[0].db_size} / 500 MB quota`);
  console.log('===========================================\n');

  await sql.end();
}

streamBuyersToSupabase().catch(async (err) => {
  console.error('Fatal ingestion error:', err);
  await sql.end();
  process.exit(1);
});

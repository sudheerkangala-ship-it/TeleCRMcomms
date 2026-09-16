import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import readline from 'readline';
import Papa from 'papaparse';
import { db } from '../db';
import { teams, users, companies, contacts } from '../db/schema';
import { eq, sql } from 'drizzle-orm';
import { normalizeIndianPhone, normalizeEmail, normalizeIndianState, normalizeCompanyName } from '../lib/ingest/normalizer';

// Safety threshold: 420 MB max DB size to stay 100% within Neon 512 MB Free Tier
const MAX_SAFE_DB_SIZE_BYTES = 420 * 1024 * 1024;
const BATCH_SIZE = 500;
const CSV_FILE_PATH = path.resolve(process.cwd(), 'vendor final data without registration.csv');

async function getLiveDbSizeBytes(): Promise<number> {
  const result = await db.execute<{ total_bytes: string }>(sql`
    SELECT pg_database_size(current_database()) as total_bytes;
  `);
  return parseInt(result[0]?.total_bytes || '0', 10);
}

async function main() {
  console.log('================================================================');
  console.log('  ULTRA-LEAN STREAMING INGESTION (100% FREE TIER COMPLIANT)');
  console.log('  Target Assignment: Govardhan Team (pending intern handoff)');
  console.log('  Max Safe Storage Cap: 420 MB (Safety buffer below 512 MB free tier)');
  console.log('================================================================\n');

  const startTime = Date.now();

  // 1. Initial Storage Check
  const initialDbSizeBytes = await getLiveDbSizeBytes();
  const initialDbSizeMb = (initialDbSizeBytes / (1024 * 1024)).toFixed(1);
  console.log(`Step 1: Current Neon Database Size: ${initialDbSizeMb} MB (Free Tier Limit: 512 MB)\n`);

  if (initialDbSizeBytes >= MAX_SAFE_DB_SIZE_BYTES) {
    console.error(`❌ Database already at or above safe cap (${initialDbSizeMb} MB >= 420 MB). Aborting.`);
    process.exit(1);
  }

  // 2. Resolve Govardhan Team & User
  console.log('Step 2: Resolving Govardhan Team & User...');
  const [govardhanUser] = await db
    .select()
    .from(users)
    .where(eq(users.email, 'govardhan@procucev.com'))
    .limit(1);

  if (!govardhanUser) {
    throw new Error('Govardhan user profile not found in database! Please run registered sellers setup first.');
  }
  console.log(`✓ Owner verified: Govardhan Team Lead (${govardhanUser.id})\n`);

  // 3. Pre-load Existing Unique Phones & Emails to Prevent Collisions
  console.log('Step 3: Pre-loading existing phone numbers into memory filter...');
  const existingContacts = await db
    .select({
      primaryPhone: contacts.primaryPhone,
      primaryEmail: contacts.primaryEmail,
    })
    .from(contacts)
    .where(sql`deleted_at IS NULL`);

  const phoneSet = new Set<string>();
  const emailSet = new Set<string>();

  for (const c of existingContacts) {
    if (c.primaryPhone) phoneSet.add(c.primaryPhone);
    if (c.primaryEmail) emailSet.add(c.primaryEmail.toLowerCase().trim());
  }
  console.log(`✓ Pre-loaded ${phoneSet.size.toLocaleString()} active phones from existing registered database.\n`);

  // 4. Setup Streaming Pipeline
  console.log(`Step 4: Opening stream to ${CSV_FILE_PATH}...`);
  if (!fs.existsSync(CSV_FILE_PATH)) {
    throw new Error(`CSV file not found: ${CSV_FILE_PATH}`);
  }

  const fileStream = fs.createReadStream(CSV_FILE_PATH, { encoding: 'utf8' });
  const rl = readline.createInterface({
    input: fileStream,
    crlfDelay: Infinity,
  });

  let totalLines = 0;
  let totalInsertedContacts = 0;
  let totalInsertedCompanies = 0;
  let duplicatePhoneSkips = 0;
  let duplicateEmailHandled = 0;
  let invalidPhoneSkips = 0;
  let isHeader = true;
  let safetyStopTriggered = false;

  let currentBatchCompanies: Array<typeof companies.$inferInsert> = [];
  let currentBatchContacts: Array<typeof contacts.$inferInsert> = [];

  const flushBatch = async () => {
    if (currentBatchCompanies.length > 0) {
      await db.insert(companies).values(currentBatchCompanies);
      totalInsertedCompanies += currentBatchCompanies.length;
      currentBatchCompanies = [];
    }
    if (currentBatchContacts.length > 0) {
      await db.insert(contacts).values(currentBatchContacts);
      totalInsertedContacts += currentBatchContacts.length;
      currentBatchContacts = [];
    }
  };

  console.log(`Step 5: Processing rows in batches of ${BATCH_SIZE}...\n`);

  for await (const line of rl) {
    totalLines++;
    if (isHeader) {
      isHeader = false;
      continue;
    }
    if (!line.trim()) continue;

    // Parse CSV line accurately
    const parseRes = Papa.parse<string[]>(line);
    if (!parseRes.data || !parseRes.data[0]) continue;
    const cols = parseRes.data[0];

    const rawCompany = (cols[0] || '').trim();
    const rawPhone = (cols[1] || '').trim();
    const rawEmail = (cols[2] || '').trim().toLowerCase();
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

    // 2. Email validation & duplicate check
    let primaryEmail: string | null = null;
    let alternateEmails: string[] = [];

    if (rawEmail) {
      const emailRes = normalizeEmail(rawEmail);
      if (emailRes.isValid && emailRes.email) {
        if (emailSet.has(emailRes.email)) {
          alternateEmails = [emailRes.email];
          duplicateEmailHandled++;
        } else {
          primaryEmail = emailRes.email;
          emailSet.add(emailRes.email);
        }
      }
    }

    // 3. Prepare Company & Contact (Ultra-Lean: NO platform_status rows)
    const companyId = crypto.randomUUID();
    const contactId = crypto.randomUUID();
    const normState = normalizeIndianState(rawState) || rawState;
    const normCompName = normalizeCompanyName(rawCompany) || rawCompany || 'Vendor Entity';

    // Company Entity
    currentBatchCompanies.push({
      id: companyId,
      name: (rawCompany || 'Vendor Entity').slice(0, 255),
      normalisedName: normCompName.slice(0, 255),
      website: rawWebsite ? rawWebsite.slice(0, 255) : null,
      city: rawCity ? rawCity.slice(0, 100) : null,
      state: normState ? normState.slice(0, 100) : null,
      pincode: rawPincode ? rawPincode.slice(0, 10) : null,
      industry: rawCategory ? rawCategory.slice(0, 100) : null,
      category: 'seller',
      productCategories: rawCategory ? [rawCategory] : [],
    });

    // Contact Entity
    currentBatchContacts.push({
      id: contactId,
      contactType: 'seller',
      firstName: (rawCompany || 'Vendor Contact').slice(0, 100),
      lastName: '',
      designation: rawCategory ? rawCategory.slice(0, 150) : 'Vendor',
      companyId: companyId,
      primaryPhone: phoneRes.e164,
      alternatePhones: [],
      primaryEmail,
      alternateEmails,
      city: rawCity ? rawCity.slice(0, 100) : null,
      state: normState ? normState.slice(0, 100) : null,
      country: 'India',
      pincode: rawPincode ? rawPincode.slice(0, 10) : null,
      source: 'unregistered_csv',
      sourceDetail: 'vendor final data without registration',
      ownerId: govardhanUser.id,
      lifecycleStage: 'lead',
      leadScore: 5,
      tags: ['unregistered_vendor', 'pending_intern_handoff', rawCategory].filter(Boolean),
      customFields: {
        website: rawWebsite || null,
        subQueue: 'subteam_2_cold_db_sellers',
        category: rawCategory || null,
      },
      phoneValid: true,
      emailValid: Boolean(primaryEmail),
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    // Flush batch if full
    if (currentBatchContacts.length >= BATCH_SIZE) {
      await flushBatch();

      if (totalInsertedContacts % 25000 === 0) {
        const currentDbSizeBytes = await getLiveDbSizeBytes();
        const currentDbSizeMb = (currentDbSizeBytes / (1024 * 1024)).toFixed(1);
        const elapsedSec = ((Date.now() - startTime) / 1000).toFixed(0);
        const rate = Math.round(totalInsertedContacts / (Date.now() - startTime) * 1000);

        console.log(
          `[Progress] Ingested: ${totalInsertedContacts.toLocaleString()} | ` +
          `Dups: ${duplicatePhoneSkips.toLocaleString()} | ` +
          `DB Size: ${currentDbSizeMb} MB / 512 MB | ` +
          `Rate: ${rate} rows/s | Elapsed: ${elapsedSec}s`
        );

        // Circuit breaker check
        if (currentDbSizeBytes >= MAX_SAFE_DB_SIZE_BYTES) {
          console.log(`\n⚠️ FREE TIER SAFETY CAP REACHED (${currentDbSizeMb} MB >= 420 MB).`);
          console.log(`Pausing ingestion to guarantee 100% zero-cost free tier compliance.`);
          safetyStopTriggered = true;
          break;
        }
      }
    }
  }

  // Flush remaining records if not stopped
  if (!safetyStopTriggered && currentBatchContacts.length > 0) {
    await flushBatch();
  }

  const finalDbSizeBytes = await getLiveDbSizeBytes();
  const finalDbSizeMb = (finalDbSizeBytes / (1024 * 1024)).toFixed(1);
  const durationSec = ((Date.now() - startTime) / 1000).toFixed(1);

  console.log('\n================================================================');
  console.log(safetyStopTriggered ? '  INGESTION PAUSED AT SAFETY CAP (FREE TIER SAFE) 🛡️' : '  INGESTION COMPLETED SUCCESSFULLY 🎉');
  console.log('================================================================');
  console.log(`- Total Lines Read:           ${totalLines.toLocaleString()}`);
  console.log(`- Contacts Ingested:          ${totalInsertedContacts.toLocaleString()}`);
  console.log(`- Companies Ingested:         ${totalInsertedCompanies.toLocaleString()}`);
  console.log(`- Duplicate Phones Skipped:   ${duplicatePhoneSkips.toLocaleString()}`);
  console.log(`- Shared Emails Handled:      ${duplicateEmailHandled.toLocaleString()}`);
  console.log(`- Invalid Phones Skipped:     ${invalidPhoneSkips.toLocaleString()}`);
  console.log(`- Initial DB Size:            ${initialDbSizeMb} MB`);
  console.log(`- Final DB Size:              ${finalDbSizeMb} MB (Free Tier Cap: 512 MB)`);
  console.log(`- Headroom Remaining:         ${(512 - parseFloat(finalDbSizeMb)).toFixed(1)} MB`);
  console.log(`- Total Time:                 ${durationSec}s`);
  console.log('================================================================\n');

  process.exit(0);
}

main().catch((err) => {
  console.error('\n❌ Fatal Ingestion Error:', err);
  process.exit(1);
});

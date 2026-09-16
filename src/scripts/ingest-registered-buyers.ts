import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import Papa from 'papaparse';
import * as dotenv from 'dotenv';
import { db } from '../db';
import { users, companies, contacts, platformStatus } from '../db/schema';
import { eq, sql } from 'drizzle-orm';
import { normalizeIndianPhone, normalizeEmail, normalizeCompanyName } from '../lib/ingest/normalizer';

dotenv.config({ path: '.env.local' });
dotenv.config();

const CSV_FILE_PATH = 'C:/Users/sudhe/Downloads/Registered Buyers List.csv';
const DEFAULT_REGISTRATION_DATE = new Date('2026-02-01T00:00:00.000Z');
const BATCH_SIZE = 250;

function parseRegistrationDate(rawDate?: string): Date {
  if (!rawDate || !rawDate.trim()) {
    return DEFAULT_REGISTRATION_DATE;
  }

  const trimmed = rawDate.trim();

  // Pattern: 28-Oct-25 or 28-Oct-2025
  const match = trimmed.match(/^(\d{1,2})-([A-Za-z]{3})-(\d{2,4})$/);
  if (match) {
    const day = parseInt(match[1], 10);
    const monStr = match[2];
    let yr = parseInt(match[3], 10);
    if (yr < 100) yr += 2000;

    const months: Record<string, number> = {
      jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
      jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
    };
    const monIdx = months[monStr.toLowerCase()];
    if (monIdx !== undefined) {
      return new Date(Date.UTC(yr, monIdx, day, 0, 0, 0));
    }
  }

  const parsed = new Date(trimmed);
  if (!isNaN(parsed.getTime())) {
    if (parsed.getFullYear() < 2000) {
      parsed.setFullYear(parsed.getFullYear() + 2000);
    }
    return parsed;
  }

  return DEFAULT_REGISTRATION_DATE;
}

async function ingestRegisteredBuyers() {
  const startTime = Date.now();
  console.log('================================================================');
  console.log('  REGISTERED BUYERS INGESTION (LIVE NEON CRM)');
  console.log('  Target Assignment: Govardhan Team Lead (govardhan@procucev.com)');
  console.log('  Default Registration Date: 1 February 2026');
  console.log(`  Source CSV: ${CSV_FILE_PATH}`);
  console.log('================================================================\n');

  if (!fs.existsSync(CSV_FILE_PATH)) {
    throw new Error(`CSV file not found at: ${CSV_FILE_PATH}`);
  }

  // 1. Resolve Govardhan User Profile
  console.log('Step 1: Resolving Govardhan Team Lead...');
  const [govardhanUser] = await db
    .select()
    .from(users)
    .where(eq(users.email, 'govardhan@procucev.com'))
    .limit(1);

  if (!govardhanUser) {
    throw new Error('Govardhan user profile (govardhan@procucev.com) not found in Neon database!');
  }
  console.log(`✓ Owner confirmed: Govardhan Team Lead (${govardhanUser.id})\n`);

  // 2. Pre-load existing phone numbers and emails to prevent unique constraint collisions
  console.log('Step 2: Checking existing phones and emails in Neon...');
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
  console.log(`✓ Pre-loaded ${phoneSet.size.toLocaleString()} active phones and ${emailSet.size.toLocaleString()} emails from Neon.\n`);

  // 3. Pre-load existing companies
  console.log('Step 3: Pre-loading existing companies from Neon...');
  const existingCompanies = await db
    .select({
      id: companies.id,
      normalisedName: companies.normalisedName,
    })
    .from(companies);

  const companyNameMap = new Map<string, string>();
  for (const comp of existingCompanies) {
    if (comp.normalisedName) {
      companyNameMap.set(comp.normalisedName.toLowerCase().trim(), comp.id);
    }
  }
  console.log(`✓ Pre-loaded ${companyNameMap.size.toLocaleString()} companies from Neon.\n`);

  // 4. Parse CSV
  console.log('Step 4: Reading and parsing CSV file...');
  const fileContent = fs.readFileSync(CSV_FILE_PATH, 'utf8');
  const parsed = Papa.parse<Record<string, string>>(fileContent, {
    header: true,
    skipEmptyLines: true,
  });

  const allRows = parsed.data;
  console.log(`✓ Total parsed CSV rows: ${allRows.length.toLocaleString()}\n`);

  // 5. Ingestion in Batches
  console.log(`Step 5: Ingesting into Neon PostgreSQL in batches of ${BATCH_SIZE}...`);

  let totalProcessed = 0;
  let totalInsertedContacts = 0;
  let totalInsertedCompanies = 0;
  let duplicatePhoneSkips = 0;
  let duplicateEmailHandled = 0;
  let invalidPhoneSkips = 0;
  let customDateCount = 0;
  let defaultDateCount = 0;

  let currentBatchCompanies: Array<typeof companies.$inferInsert> = [];
  let currentBatchContacts: Array<typeof contacts.$inferInsert> = [];
  let currentBatchStatus: Array<typeof platformStatus.$inferInsert> = [];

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

    if (currentBatchStatus.length > 0) {
      await db.insert(platformStatus).values(currentBatchStatus);
      currentBatchStatus = [];
    }
  };

  for (let i = 0; i < allRows.length; i++) {
    const row = allRows[i];
    totalProcessed++;

    const rawName = (row['NAME'] || row['Person Name'] || row['Name'] || '').trim();
    const rawCompany = (row['COMPANY'] || row['Company Name'] || row['Company'] || '').trim();
    const rawPhone = (row['PHONE NO'] || row['PHONE'] || row['Mobile No'] || '').trim();
    const rawEmail = (row['EMAIL ID'] || row['EMAIL'] || row['Email Id'] || '').trim();
    const rawDate = (row['DATE'] || row['Date'] || '').trim();

    // Phone validation
    const phoneRes = normalizeIndianPhone(rawPhone);
    if (!phoneRes.isValid || !phoneRes.e164) {
      invalidPhoneSkips++;
      continue;
    }

    // Phone duplicate check
    if (phoneSet.has(phoneRes.e164)) {
      duplicatePhoneSkips++;
      continue;
    }
    phoneSet.add(phoneRes.e164);

    // Email normalization & collision avoidance
    let primaryEmail: string | null = null;
    let alternateEmails: string[] = [];
    if (rawEmail) {
      let cleanEmail = rawEmail.replace(/\u00a0/g, ' ').trim().toLowerCase();
      while (cleanEmail.endsWith('.')) {
        cleanEmail = cleanEmail.slice(0, -1).trim();
      }
      const emailRes = normalizeEmail(cleanEmail);
      if (emailRes.isValid && emailRes.email) {
        if (emailSet.has(emailRes.email)) {
          // Keep in alternate emails to prevent unique constraint violation
          alternateEmails = [emailRes.email];
          duplicateEmailHandled++;
        } else {
          primaryEmail = emailRes.email;
          emailSet.add(emailRes.email);
        }
      }
    }

    // Date resolution
    const regDate = parseRegistrationDate(rawDate);
    if (rawDate) {
      customDateCount++;
    } else {
      defaultDateCount++;
    }

    // Company resolution
    const companyDisplayName = rawCompany || rawName || 'Independent Buyer';
    const normCompName = normalizeCompanyName(companyDisplayName).toLowerCase();
    let companyId: string;

    if (companyNameMap.has(normCompName)) {
      companyId = companyNameMap.get(normCompName)!;
    } else {
      companyId = crypto.randomUUID();
      currentBatchCompanies.push({
        id: companyId,
        name: companyDisplayName.slice(0, 255),
        normalisedName: (normCompName || 'independent buyer').slice(0, 255),
        category: 'buyer',
      });
      companyNameMap.set(normCompName, companyId);
    }

    // Contact Person Name
    const nameToSplit = rawName || rawCompany || 'Buyer Lead';
    const nameParts = nameToSplit.split(/\s+/).filter(Boolean);
    const firstName = (nameParts[0] || 'Buyer').slice(0, 100);
    const lastName = (nameParts.slice(1).join(' ') || '').slice(0, 100);

    const contactId = crypto.randomUUID();

    // Prepare Contact
    currentBatchContacts.push({
      id: contactId,
      contactType: 'buyer',
      firstName,
      lastName,
      companyId,
      primaryPhone: phoneRes.e164,
      alternatePhones: [],
      primaryEmail,
      alternateEmails,
      country: 'India',
      source: 'csv_import',
      sourceDetail: 'registered_buyers_legacy_import',
      ownerId: govardhanUser.id,
      lifecycleStage: 'customer',
      leadScore: 10,
      tags: ['registered_buyer', 'legacy_upload', 'govardhan_assigned'],
      phoneValid: true,
      emailValid: Boolean(primaryEmail),
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    // Prepare Platform Status
    currentBatchStatus.push({
      contactId,
      registeredAs: 'buyer',
      registeredAt: regDate,
      registrationSource: 'registered_buyers_list',
      rfqStatus: 'not_raised_rfq',
      hasRaisedRfq: false,
      rfqCount: 0,
      hasQuoted: false,
      quoteCount: 0,
      hasTransacted: false,
      interestLevel: 'warm',
    });

    // Flush batch if size reached
    if (currentBatchContacts.length >= BATCH_SIZE) {
      await flushBatch();
      console.log(`  Processed: ${totalProcessed.toLocaleString()} / ${allRows.length.toLocaleString()} | Inserted: ${totalInsertedContacts.toLocaleString()} buyers`);
    }
  }

  // Flush remaining
  await flushBatch();
  console.log(`  Finished processing all ${allRows.length.toLocaleString()} rows.\n`);

  const totalTimeSec = ((Date.now() - startTime) / 1000).toFixed(1);

  // 6. Verification
  console.log('Step 6: Verifying database counts...');
  const totalContactsRes = await db.select({ count: sql`count(*)` }).from(contacts);
  const registeredBuyersRes = await db
    .select({ count: sql`count(*)` })
    .from(platformStatus)
    .where(eq(platformStatus.registeredAs, 'buyer'));
  const registeredSellersRes = await db
    .select({ count: sql`count(*)` })
    .from(platformStatus)
    .where(eq(platformStatus.registeredAs, 'seller'));

  const neonSizeRes = await db.execute<{ size: string }>(sql`
    SELECT pg_size_pretty(pg_database_size(current_database())) as size;
  `);

  console.log('================================================================');
  console.log('  REGISTERED BUYERS INGESTION COMPLETE & VERIFIED!');
  console.log('================================================================');
  console.log(`CSV Rows Processed:           ${totalProcessed.toLocaleString()}`);
  console.log(`Registered Buyers Ingested:   ${totalInsertedContacts.toLocaleString()}`);
  console.log(`New Companies Created:        ${totalInsertedCompanies.toLocaleString()}`);
  console.log(`Parsed Dates from CSV:        ${customDateCount.toLocaleString()}`);
  console.log(`Default Dates (1-Feb-2026):   ${defaultDateCount.toLocaleString()}`);
  console.log(`Duplicate Phones Skipped:     ${duplicatePhoneSkips.toLocaleString()}`);
  console.log(`Invalid Phones Skipped:       ${invalidPhoneSkips.toLocaleString()}`);
  console.log(`Duplicate Emails Handled:     ${duplicateEmailHandled.toLocaleString()}`);
  console.log(`Total Registered Buyers in DB:${Number(registeredBuyersRes[0].count).toLocaleString()}`);
  console.log(`Total Registered Sellers in DB:${Number(registeredSellersRes[0].count).toLocaleString()}`);
  console.log(`Total Active Contacts in Neon:${Number(totalContactsRes[0].count).toLocaleString()}`);
  console.log(`Neon Database Size:           ${neonSizeRes[0].size} / 512 MB Free Cap`);
  console.log(`Execution Time:               ${totalTimeSec}s`);
  console.log('================================================================\n');

  process.exit(0);
}

ingestRegisteredBuyers().catch((err) => {
  console.error('❌ Ingestion failed:', err);
  process.exit(1);
});

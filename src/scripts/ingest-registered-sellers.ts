import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import Papa from 'papaparse';
import { db } from '../db';
import { teams, users, companies, contacts, platformStatus, contactAssignments } from '../db/schema';
import { eq, sql, inArray } from 'drizzle-orm';
import { normalizeIndianPhone, normalizeEmail, normalizeIndianState, normalizeCompanyName } from '../lib/ingest/normalizer';
import { hashPassword } from '../lib/auth/password';

const BATCH_SIZE = 250;
const CSV_FILE_PATH = path.resolve(process.cwd(), 'Registered Sellers.csv');
const DEFAULT_REGISTRATION_DATE = new Date('2026-04-01T00:00:00.000Z');

interface CsvRow {
  'S NO': string;
  'Company Name': string;
  'Person Name': string;
  'Email Id': string;
  'Mobile No': string;
  'GSTIN': string;
  'Pin Code': string;
  'City': string;
  'State': string;
  'Cate - 1': string;
  'Cate - 2': string;
  'Cate - 3': string;
  'Cate - 4': string;
  'Cate - 5': string;
  'Products': string;
}

async function main() {
  console.log('================================================================');
  console.log('  STARTING BATCH INGESTION: 28,349 REGISTERED SELLERS');
  console.log('  Target Assignment: Govardhan Team (sellers)');
  console.log('  Default Registration Date: 1 April 2026');
  console.log('================================================================\n');

  const startTime = Date.now();

  // 1. Resolve or Create Govardhan's Team
  console.log('Step 1: Checking Govardhan\'s Team...');
  let [govardhanTeam] = await db
    .select()
    .from(teams)
    .where(eq(teams.teamType, 'sellers'))
    .limit(1);

  if (!govardhanTeam) {
    const teamId = crypto.randomUUID();
    console.log('Creating Govardhan\'s Team with ID:', teamId);
    await db.insert(teams).values({
      id: teamId,
      name: "Govardhan's Team",
      teamType: 'sellers',
      description: 'Handles seller onboarding & quotations, plus active registered buyers.',
    });
    [govardhanTeam] = await db.select().from(teams).where(eq(teams.id, teamId)).limit(1);
  }
  console.log(`✓ Govardhan's Team active: ${govardhanTeam.name} (${govardhanTeam.id})\n`);

  // 2. Resolve or Create Govardhan Lead User
  console.log('Step 2: Checking Govardhan User...');
  let [govardhanUser] = await db
    .select()
    .from(users)
    .where(eq(users.email, 'govardhan@procucev.com'))
    .limit(1);

  if (!govardhanUser) {
    const userId = crypto.randomUUID();
    const { hash, salt } = hashPassword('Govardhan@2026');
    console.log('Creating Govardhan user profile with ID:', userId);
    await db.insert(users).values({
      id: userId,
      email: 'govardhan@procucev.com',
      firstName: 'Govardhan',
      lastName: 'Team Lead',
      role: 'team_lead',
      passwordHash: hash,
      passwordSalt: salt,
      teamId: govardhanTeam.id,
      roundRobinEnabled: true,
      isActive: true,
    });
    [govardhanUser] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  }

  // Ensure Govardhan is set as leadId on the team
  if (!govardhanTeam.leadId || govardhanTeam.leadId !== govardhanUser.id) {
    await db
      .update(teams)
      .set({ leadId: govardhanUser.id })
      .where(eq(teams.id, govardhanTeam.id));
  }
  console.log(`✓ Lead Owner verified: ${govardhanUser.firstName} ${govardhanUser.lastName} (${govardhanUser.email})\n`);

  // 3. Load Existing Unique Constraints to Prevent Collisions
  console.log('Step 3: Pre-loading existing phones, emails, and companies from database...');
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

  const existingCompanies = await db
    .select({
      id: companies.id,
      gstin: companies.gstin,
      normalisedName: companies.normalisedName,
    })
    .from(companies);

  const companyGstinMap = new Map<string, string>();
  const companyNameMap = new Map<string, string>();

  for (const comp of existingCompanies) {
    if (comp.gstin) companyGstinMap.set(comp.gstin.toUpperCase().trim(), comp.id);
    if (comp.normalisedName) companyNameMap.set(comp.normalisedName.toLowerCase().trim(), comp.id);
  }

  console.log(`✓ Indexed ${phoneSet.size} existing phones, ${emailSet.size} emails, ${existingCompanies.length} companies.\n`);

  // 4. Read & Parse CSV File
  console.log(`Step 4: Reading CSV file from ${CSV_FILE_PATH}...`);
  if (!fs.existsSync(CSV_FILE_PATH)) {
    throw new Error(`CSV file not found at: ${CSV_FILE_PATH}`);
  }

  const csvRawContent = fs.readFileSync(CSV_FILE_PATH, 'utf8');
  const parseResult = Papa.parse<CsvRow>(csvRawContent, {
    header: true,
    skipEmptyLines: true,
  });

  const allRows = parseResult.data;
  const totalRows = allRows.length;
  console.log(`✓ Parsed ${totalRows.toLocaleString()} rows from CSV.\n`);

  // 5. Ingestion Loop in Batches
  console.log(`Step 5: Beginning batch insertion in chunks of ${BATCH_SIZE}...`);

  let totalProcessed = 0;
  let totalInsertedContacts = 0;
  let totalInsertedCompanies = 0;
  let duplicatePhoneSkips = 0;
  let duplicateEmailHandled = 0;
  let invalidPhoneSkips = 0;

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

  for (let i = 0; i < totalRows; i++) {
    const row = allRows[i];
    totalProcessed++;

    // Normalize Phone
    const rawPhone = row['Mobile No'];
    const phoneRes = normalizeIndianPhone(rawPhone);
    if (!phoneRes.isValid || !phoneRes.e164) {
      invalidPhoneSkips++;
      continue;
    }

    // Check duplicate phone
    if (phoneSet.has(phoneRes.e164)) {
      duplicatePhoneSkips++;
      continue;
    }
    phoneSet.add(phoneRes.e164);

    // Normalize Email
    let rawEmail = (row['Email Id'] || '').replace(/\u00a0/g, ' ').trim().toLowerCase();
    while (rawEmail.endsWith('.')) {
      rawEmail = rawEmail.slice(0, -1).trim();
    }
    const emailRes = normalizeEmail(rawEmail);
    let primaryEmail: string | null = null;
    let alternateEmails: string[] = [];

    if (emailRes.isValid && emailRes.email) {
      if (emailSet.has(emailRes.email)) {
        // Keep in alternate emails to avoid breaking unique constraint
        alternateEmails = [emailRes.email];
        duplicateEmailHandled++;
      } else {
        primaryEmail = emailRes.email;
        emailSet.add(emailRes.email);
      }
    }

    // Company Normalization & Linking
    const rawCompanyName = (row['Company Name'] || '').trim();
    const gstinClean = (row['GSTIN'] || '').trim().toUpperCase();
    const normalisedCompName = normalizeCompanyName(rawCompanyName);

    let companyId: string | undefined;

    if (gstinClean && companyGstinMap.has(gstinClean)) {
      companyId = companyGstinMap.get(gstinClean);
    } else if (normalisedCompName && companyNameMap.has(normalisedCompName)) {
      companyId = companyNameMap.get(normalisedCompName);
    } else {
      // Create new company
      companyId = crypto.randomUUID();
      const rawState = (row['State'] || '').trim();
      const normState = normalizeIndianState(rawState) || rawState;
      const categories = [
        row['Cate - 1'],
        row['Cate - 2'],
        row['Cate - 3'],
        row['Cate - 4'],
        row['Cate - 5'],
      ].map((c) => (c || '').trim()).filter(Boolean);

      currentBatchCompanies.push({
        id: companyId,
        name: (rawCompanyName || 'Unknown Company').slice(0, 255),
        normalisedName: (normalisedCompName || 'unknown').slice(0, 255),
        gstin: gstinClean ? gstinClean.slice(0, 20) : null,
        city: (row['City'] || '').trim().slice(0, 100) || null,
        state: normState.slice(0, 100) || null,
        pincode: (row['Pin Code'] || '').trim().slice(0, 10) || null,
        industry: (row['Cate - 1'] || '').trim().slice(0, 100) || null,
        subIndustry: (row['Cate - 2'] || '').trim().slice(0, 100) || null,
        category: 'seller',
        productCategories: categories,
      });

      if (gstinClean) companyGstinMap.set(gstinClean, companyId);
      if (normalisedCompName) companyNameMap.set(normalisedCompName, companyId);
    }

    // Contact Person
    const rawPerson = (row['Person Name'] || '').replace(/\u00a0/g, ' ').trim();
    const nameParts = rawPerson.split(/\s+/).filter(Boolean);
    const firstName = (nameParts[0] || rawCompanyName || 'Registered Seller').slice(0, 100);
    const lastName = (nameParts.slice(1).join(' ') || '').slice(0, 100);

    const contactId = crypto.randomUUID();
    const rawState = (row['State'] || '').trim();
    const normState = normalizeIndianState(rawState) || rawState;
    const productsText = (row['Products'] || '').trim();

    // Prepare Contact
    currentBatchContacts.push({
      id: contactId,
      contactType: 'seller',
      firstName,
      lastName,
      companyId: companyId || null,
      primaryPhone: phoneRes.e164,
      alternatePhones: [],
      primaryEmail,
      alternateEmails,
      city: (row['City'] || '').trim().slice(0, 100) || null,
      state: normState.slice(0, 100) || null,
      country: 'India',
      pincode: (row['Pin Code'] || '').trim().slice(0, 10) || null,
      source: 'csv_import',
      sourceDetail: 'Registered Sellers Ingestion',
      ownerId: govardhanUser.id,
      lifecycleStage: 'customer',
      leadScore: 10,
      tags: ['registered_seller', 'govardhan_team', (row['Cate - 1'] || '').trim()].filter(Boolean),
      products: productsText || null,
      phoneValid: true,
      emailValid: Boolean(primaryEmail),
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    // Prepare Platform Status with Default Registration Date 1 April 2026
    currentBatchStatus.push({
      contactId,
      registeredAs: 'seller',
      registeredAt: DEFAULT_REGISTRATION_DATE,
      registrationSource: 'Registered Sellers Ingestion',
      productsTheySell: productsText || null,
      rfqStatus: 'not_raised_rfq',
      hasRaisedRfq: false,
      rfqCount: 0,
      hasQuoted: false,
      quoteCount: 0,
      interestLevel: 'warm',
    });

    // If batch limit reached, flush to database
    if (currentBatchContacts.length >= BATCH_SIZE) {
      await flushBatch();

      if (totalProcessed % 2500 === 0 || totalProcessed === totalRows) {
        const elapsedSec = ((Date.now() - startTime) / 1000).toFixed(1);
        const rate = Math.round(totalInsertedContacts / (Date.now() - startTime) * 1000);
        console.log(
          `[Progress] ${totalProcessed.toLocaleString()} / ${totalRows.toLocaleString()} ` +
          `(${Math.round((totalProcessed / totalRows) * 100)}%) | ` +
          `Inserted: ${totalInsertedContacts.toLocaleString()} contacts, ${totalInsertedCompanies.toLocaleString()} companies | ` +
          `Rate: ${rate} rows/s | Elapsed: ${elapsedSec}s`
        );
      }
    }
  }

  // Flush remaining records
  if (currentBatchContacts.length > 0 || currentBatchCompanies.length > 0) {
    await flushBatch();
  }

  const durationSec = ((Date.now() - startTime) / 1000).toFixed(1);

  console.log('\n================================================================');
  console.log('  INGESTION COMPLETED SUCCESSFULLY 🎉');
  console.log('================================================================');
  console.log(`- Total Rows Processed:       ${totalProcessed.toLocaleString()}`);
  console.log(`- Contacts Inserted:          ${totalInsertedContacts.toLocaleString()}`);
  console.log(`- Companies Inserted:         ${totalInsertedCompanies.toLocaleString()}`);
  console.log(`- Duplicate Phones Skipped:   ${duplicatePhoneSkips.toLocaleString()}`);
  console.log(`- Shared Emails Handled:      ${duplicateEmailHandled.toLocaleString()}`);
  console.log(`- Invalid Phones Skipped:     ${invalidPhoneSkips.toLocaleString()}`);
  console.log(`- Assigned Team:              Govardhan's Team (${govardhanTeam.id})`);
  console.log(`- Assigned Owner:             ${govardhanUser.firstName} ${govardhanUser.lastName} (${govardhanUser.id})`);
  console.log(`- Registration Date Set:      1 April 2026 (2026-04-01)`);
  console.log(`- Execution Time:             ${durationSec}s`);
  console.log('================================================================\n');

  process.exit(0);
}

main().catch((err) => {
  console.error('\n❌ Ingestion Fatal Error:', err);
  process.exit(1);
});

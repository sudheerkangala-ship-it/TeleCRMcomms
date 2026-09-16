import { db } from '../../db';
import {
  contacts,
  companies,
  platformStatus,
  callLogs,
  importBatches,
  suppressionList,
  contactAssignments,
} from '../../db/schema';
import { routeLead } from '../assignment/lead-router';
import {
  normalizeIndianPhone,
  normalizeEmail,
  normalizeCompanyName,
  normalizeIndianState,
  parseFullName,
  normalizeHourlySlot,
} from './normalizer';
import { checkContactDuplicate, DedupeMatchStrategy } from './dedupe';
import { eq } from 'drizzle-orm';
import Papa from 'papaparse';
import {
  ColumnMapping,
  RowValidationError,
  ImportExecutionSummary,
  DEFAULT_COLD_CALLING_MAPPING,
  DEFAULT_PROCUCEV_MAPPING,
} from './types';

export type { ColumnMapping, RowValidationError, ImportExecutionSummary };
export { DEFAULT_COLD_CALLING_MAPPING, DEFAULT_PROCUCEV_MAPPING };

/**
 * Parses raw CSV string or chunk in a streaming fashion,
 * normalizes data, applies dedupe rules, and persists to DB.
 */
export async function processCsvImportStream(params: {
  csvContent: string;
  mapping: ColumnMapping;
  duplicateStrategy: DedupeMatchStrategy;
  uploadedBy: string;
  batchId?: string;
}): Promise<ImportExecutionSummary> {
  const { csvContent, mapping, duplicateStrategy, uploadedBy, batchId } = params;

  let createdCount = 0;
  let updatedCount = 0;
  let skippedDuplicate = 0;
  let flaggedForReview = 0;
  let failedCount = 0;
  let processed = 0;
  const rejectedRows: RowValidationError[] = [];

  // Parse CSV
  const parseResult = Papa.parse<Record<string, string>>(csvContent, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (h) => h.trim(),
  });

  const rows = parseResult.data;
  const totalRows = rows.length;

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const rowNumber = i + 2; // 1-indexed, +1 for header
    processed++;

    // Check if unified Name column was mapped, else check firstName / lastName
    let rawFirstName = '';
    let rawLastName = '';
    if (mapping.name && row[mapping.name]) {
      const parsed = parseFullName(row[mapping.name]);
      rawFirstName = parsed.firstName;
      rawLastName = parsed.lastName;
    } else {
      rawFirstName = (mapping.firstName ? row[mapping.firstName]?.trim() : '') || '';
      rawLastName = (mapping.lastName ? row[mapping.lastName]?.trim() : '') || '';
    }

    const rawTitle = mapping.title ? row[mapping.title]?.trim() : '';
    const rawProducts = mapping.products ? row[mapping.products]?.trim() : '';
    const rawPhone = (mapping.phone ? row[mapping.phone]?.trim() : '') || '';
    const rawEmail = mapping.email ? row[mapping.email]?.trim() : '';
    const rawCompany = mapping.companyName ? row[mapping.companyName]?.trim() : '';
    const rawState = mapping.state ? row[mapping.state]?.trim() : '';
    const rawCity = mapping.city ? row[mapping.city]?.trim() : '';
    const rawGstin = mapping.gstin ? row[mapping.gstin]?.trim() : '';
    const rawIndustry = mapping.industry ? row[mapping.industry]?.trim() : '';
    const rawType = mapping.contactType ? row[mapping.contactType]?.trim().toLowerCase() : 'unknown';

    const rawLastCallDate = mapping.lastCallDate && row[mapping.lastCallDate] ? new Date(row[mapping.lastCallDate]) : null;
    const parsedLastCallDate = rawLastCallDate && !isNaN(rawLastCallDate.getTime()) ? rawLastCallDate : null;

    const rawFollowUpDate = mapping.followUpDate && row[mapping.followUpDate] ? new Date(row[mapping.followUpDate]) : null;
    const parsedFollowUpDate = rawFollowUpDate && !isNaN(rawFollowUpDate.getTime()) ? rawFollowUpDate : null;

    const rawTimeSlot = mapping.timeSlot && row[mapping.timeSlot] ? normalizeHourlySlot(row[mapping.timeSlot]) : null;
    const rawConnected = mapping.connectedStatus ? row[mapping.connectedStatus]?.trim() : '';
    const rawRegStatus = mapping.registeredAs ? row[mapping.registeredAs]?.trim() : '';
    const rawRegDate = mapping.registrationDate && row[mapping.registrationDate] ? new Date(row[mapping.registrationDate]) : null;
    const parsedRegDate = rawRegDate && !isNaN(rawRegDate.getTime()) ? rawRegDate : null;

    const rawRfqStatus = mapping.rfqStatus ? row[mapping.rfqStatus]?.trim() : '';
    const rawRfqCount = mapping.rfqCount ? parseInt(row[mapping.rfqCount], 10) || 0 : 0;
    const rawRfqDate = mapping.rfqDate && row[mapping.rfqDate] ? new Date(row[mapping.rfqDate]) : null;
    const parsedRfqDate = rawRfqDate && !isNaN(rawRfqDate.getTime()) ? rawRfqDate : null;

    const rawQuoteDate = mapping.quotationDate && row[mapping.quotationDate] ? new Date(row[mapping.quotationDate]) : null;
    const parsedQuoteDate = rawQuoteDate && !isNaN(rawQuoteDate.getTime()) ? rawQuoteDate : null;
    const rawQuotedRfqRef = mapping.quotedRfqRef ? row[mapping.quotedRfqRef]?.trim() : '';

    const rawResponse = mapping.response ? row[mapping.response]?.trim() : '';
    const rawRemarks = mapping.remarks ? row[mapping.remarks]?.trim() : '';

    // 1. Validate mandatory fields
    if (!rawFirstName) {
      failedCount++;
      rejectedRows.push({ rowNumber, data: row, reason: 'MISSING_NAME' });
      continue;
    }

    // 2. Normalize Phone
    const phoneRes = normalizeIndianPhone(rawPhone);
    if (!phoneRes.isValid) {
      failedCount++;
      rejectedRows.push({ rowNumber, data: row, reason: phoneRes.reason || 'INVALID_PHONE_NUMBER' });
      continue;
    }

    // 3. Normalize Email (optional)
    let emailNorm = '';
    if (rawEmail) {
      const emailRes = normalizeEmail(rawEmail);
      if (!emailRes.isValid) {
        failedCount++;
        rejectedRows.push({ rowNumber, data: row, reason: emailRes.reason || 'INVALID_EMAIL' });
        continue;
      }
      emailNorm = emailRes.email;
    }

    // 4. Normalization: Company & State
    const normalizedCompany = rawCompany ? normalizeCompanyName(rawCompany) : '';
    const normalizedState = rawState ? normalizeIndianState(rawState) : '';

    // 5. Check Suppression Registry (India DND / Opt-Outs)
    let isDnd = false;
    const [suppressed] = await db
      .select()
      .from(suppressionList)
      .where(eq(suppressionList.value, phoneRes.e164))
      .limit(1);

    if (suppressed) {
      isDnd = true;
    }

    // 6. Deduplication Check
    const dedupeRes = await checkContactDuplicate({
      phoneE164: phoneRes.e164,
      email: emailNorm || null,
      firstName: rawFirstName,
      lastName: rawLastName,
      companyName: rawCompany,
    });

    if (dedupeRes.isDuplicate) {
      if (dedupeRes.matchType === 'fuzzy_match') {
        flaggedForReview++;
        // In Phase 2 review queue, fuzzy duplicates are flagged
        if (duplicateStrategy === 'skip') {
          skippedDuplicate++;
          continue;
        }
      } else {
        // Exact phone or email match
        if (duplicateStrategy === 'skip') {
          skippedDuplicate++;
          continue;
        } else if (duplicateStrategy === 'update' && dedupeRes.existingContactId) {
          // Update existing contact
          await db
            .update(contacts)
            .set({
              firstName: rawFirstName,
              lastName: rawLastName || '',
              designation: rawTitle || undefined,
              products: rawProducts || undefined,
              timeSlot: rawTimeSlot || undefined,
              followUpDate: parsedFollowUpDate || undefined,
              lastContactedAt: parsedLastCallDate || undefined,
              city: rawCity || undefined,
              state: normalizedState || undefined,
              isDnd,
              updatedAt: new Date(),
            })
            .where(eq(contacts.id, dedupeRes.existingContactId));
          updatedCount++;
          continue;
        }
      }
    }

    // 7. Insert Company if present
    let companyId: string | null = null;
    if (rawCompany) {
      const [existingComp] = await db
        .select({ id: companies.id })
        .from(companies)
        .where(eq(companies.normalisedName, normalizedCompany))
        .limit(1);

      if (existingComp) {
        companyId = existingComp.id;
      } else {
        const newCompId = crypto.randomUUID();
        await db.insert(companies).values({
          id: newCompId,
          name: rawCompany,
          normalisedName: normalizedCompany,
          gstin: rawGstin || null,
          industry: rawIndustry || null,
          city: rawCity || null,
          state: normalizedState || null,
          category: rawType === 'seller' ? 'seller' : rawType === 'both' ? 'both' : 'buyer',
          productCategories: rawProducts ? [rawProducts] : [],
        });
        companyId = newCompId;
      }
    }

    // 8. Resolve Status and Route Lead
    const isRegistered = /registered/i.test(rawRegStatus) && !/not/i.test(rawRegStatus);
    const regMapped = isRegistered
      ? (rawType === 'seller' ? 'seller' : 'buyer')
      : (rawRegStatus.toLowerCase() === 'buyer' || rawRegStatus.toLowerCase() === 'seller'
          ? (rawRegStatus.toLowerCase() as 'buyer' | 'seller')
          : 'none');

    const contactTypeMapped =
      rawType === 'buyer' ? 'buyer' : rawType === 'seller' ? 'seller' : rawType === 'both' ? 'both' : 'unknown';

    // Route according to business rules:
    // - Legacy registered buyers -> Govardhan team round-robin
    // - Unregistered buyers -> Reshma team round-robin
    // - Sellers -> Govardhan team round-robin / intern queue
    const routingResult = await routeLead({
      contactType: contactTypeMapped,
      registeredAs: regMapped,
      isLegacyUpload: isRegistered && contactTypeMapped === 'buyer',
      creatorId: uploadedBy,
    });

    const newContactId = crypto.randomUUID();

    await db.insert(contacts).values({
      id: newContactId,
      contactType: contactTypeMapped,
      firstName: rawFirstName,
      lastName: rawLastName || '',
      designation: rawTitle || null,
      companyId: companyId || null,
      primaryPhone: phoneRes.e164,
      primaryEmail: emailNorm || null,
      whatsappNumber: phoneRes.e164,
      city: rawCity || null,
      state: normalizedState || null,
      products: rawProducts || null,
      timeSlot: rawTimeSlot || null,
      followUpDate: parsedFollowUpDate || null,
      lastContactedAt: parsedLastCallDate || null,
      source: 'csv_import',
      sourceDetail: batchId ? `Import Batch: ${batchId}` : 'Bulk upload',
      ownerId: routingResult.ownerId || null,
      isDnd,
      phoneValid: true,
      emailValid: Boolean(emailNorm),
      lifecycleStage: 'lead',
    });

    if (routingResult.ownerId) {
      await db.insert(contactAssignments).values({
        id: crypto.randomUUID(),
        contactId: newContactId,
        previousOwnerId: null,
        newOwnerId: routingResult.ownerId,
        assignedBy: uploadedBy,
        reason: routingResult.reason || 'Automated import assignment',
      });
    }

    // 9. Initialize Platform Status Record
    const hasRfq = /rfq raised/i.test(rawRfqStatus) || rawRfqCount > 0;
    const rfqStatusMapped = hasRfq ? 'rfq_raised' : 'not_raised_rfq';
    const isSeller = contactTypeMapped === 'seller' || regMapped === 'seller';
    const isBuyer = contactTypeMapped === 'buyer' || regMapped === 'buyer';
    const hasQuoted = isSeller && (Boolean(parsedQuoteDate) || Boolean(rawQuotedRfqRef));

    await db.insert(platformStatus).values({
      contactId: newContactId,
      registeredAs: regMapped,
      registeredAt: isRegistered ? (parsedRegDate || parsedLastCallDate || new Date()) : null,
      rfqStatus: rfqStatusMapped,
      hasRaisedRfq: hasRfq,
      rfqCount: hasRfq && rawRfqCount === 0 ? 1 : rawRfqCount,
      firstRfqAt: parsedRfqDate || (hasRfq ? parsedLastCallDate : null),
      lastRfqAt: parsedRfqDate || (hasRfq ? parsedLastCallDate : null),
      hasQuoted,
      quoteCount: hasQuoted ? 1 : 0,
      lastQuotedAt: parsedQuoteDate || null,
      quotedRfqRef: rawQuotedRfqRef || null,
      hasTransacted: false,
      interestLevel: /not interested/i.test(rawResponse)
        ? 'dead'
        : /interested/i.test(rawResponse)
        ? 'hot'
        : 'cold',
      lastConnectedStatus: rawConnected || (parsedLastCallDate ? 'Connected' : null),
      lastResponse: rawResponse || null,
      lastRemarks: rawRemarks || null,
      productsTheyBuy: isBuyer ? (rawProducts || null) : null,
      productsTheySell: isSeller ? (rawProducts || null) : null,
      verifiedBy: uploadedBy || null,
      verifiedAt: new Date(),
    });

    // 10. If historical call data exists, create a callLogs entry
    if (parsedLastCallDate || rawRemarks || rawConnected || rawResponse) {
      await db.insert(callLogs).values({
        id: crypto.randomUUID(),
        contactId: newContactId,
        callerId: uploadedBy,
        direction: 'outbound',
        startedAt: parsedLastCallDate || new Date(),
        endedAt: parsedLastCallDate || new Date(),
        durationSeconds: 60,
        talkTimeSeconds: 45,
        status: /not connected/i.test(rawConnected) ? 'no-answer' : 'connected',
        connectedStatus: /not connected/i.test(rawConnected) ? 'not_connected' : 'connected',
        timeSlot: rawTimeSlot || null,
        notes: rawRemarks || null,
        subDisposition: rawResponse || null,
      });
    }

    createdCount++;
  }

  // 10. Generate CSV Error Report for rejected rows
  let errorReportCsv = '';
  if (rejectedRows.length > 0) {
    errorReportCsv = Papa.unparse(
      rejectedRows.map((r) => ({
        'Row Number': r.rowNumber,
        'Rejection Reason': r.reason,
        ...r.data,
      }))
    );
  }

  // Update import_batches if tracking ID exists
  if (batchId) {
    await db
      .update(importBatches)
      .set({
        totalRows,
        processed,
        createdCount,
        updatedCount,
        skippedDuplicate,
        failedCount,
        status: failedCount === totalRows ? 'failed' : 'completed',
        completedAt: new Date(),
      })
      .where(eq(importBatches.id, batchId));
  }

  return {
    batchId: batchId || crypto.randomUUID(),
    totalRows,
    processed,
    createdCount,
    updatedCount,
    skippedDuplicate,
    flaggedForReview,
    failedCount,
    errorReportCsv,
  };
}

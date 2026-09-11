import { db } from '../../db';
import { contacts, companies } from '../../db/schema';
import { eq, and, isNull, sql } from 'drizzle-orm';
import { normalizeCompanyName } from './normalizer';

export type DedupeMatchStrategy = 'skip' | 'update' | 'flag_for_review' | 'create_new';

export interface DedupeCheckResult {
  isDuplicate: boolean;
  matchType?: 'exact_phone' | 'exact_email' | 'fuzzy_match';
  existingContactId?: string;
  similarityScore?: number;
  existingRecord?: {
    id: string;
    firstName: string;
    lastName: string;
    primaryPhone: string;
    primaryEmail?: string | null;
    companyName?: string;
  };
}

/**
 * Calculates Trigram (Dice coefficient) similarity between two strings (0.0 to 1.0)
 */
export function calculateTrigramSimilarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;

  const getTrigrams = (str: string) => {
    const s = `  ${str.toLowerCase()}  `;
    const trigrams = new Set<string>();
    for (let i = 0; i < s.length - 2; i++) {
      trigrams.add(s.substring(i, i + 3));
    }
    return trigrams;
  };

  const setA = getTrigrams(a);
  const setB = getTrigrams(b);

  let intersection = 0;
  for (const tri of setA) {
    if (setB.has(tri)) {
      intersection++;
    }
  }

  return (2 * intersection) / (setA.size + setB.size);
}

/**
 * Evaluates duplicate status against the active database.
 * Priority: 1. Exact Phone -> 2. Exact Email -> 3. Fuzzy Company + Full Name
 */
export async function checkContactDuplicate(params: {
  phoneE164: string;
  email?: string | null;
  firstName: string;
  lastName?: string;
  companyName?: string;
}): Promise<DedupeCheckResult> {
  const { phoneE164, email, firstName, lastName = '', companyName = '' } = params;

  // 1. Exact Phone Match
  if (phoneE164) {
    const [matchedByPhone] = await db
      .select({
        id: contacts.id,
        firstName: contacts.firstName,
        lastName: contacts.lastName,
        primaryPhone: contacts.primaryPhone,
        primaryEmail: contacts.primaryEmail,
      })
      .from(contacts)
      .where(and(eq(contacts.primaryPhone, phoneE164), isNull(contacts.deletedAt)))
      .limit(1);

    if (matchedByPhone) {
      return {
        isDuplicate: true,
        matchType: 'exact_phone',
        existingContactId: matchedByPhone.id,
        existingRecord: matchedByPhone,
      };
    }
  }

  // 2. Exact Email Match
  if (email) {
    const [matchedByEmail] = await db
      .select({
        id: contacts.id,
        firstName: contacts.firstName,
        lastName: contacts.lastName,
        primaryPhone: contacts.primaryPhone,
        primaryEmail: contacts.primaryEmail,
      })
      .from(contacts)
      .where(
        and(
          eq(contacts.primaryEmail, email.toLowerCase().trim()),
          isNull(contacts.deletedAt)
        )
      )
      .limit(1);

    if (matchedByEmail) {
      return {
        isDuplicate: true,
        matchType: 'exact_email',
        existingContactId: matchedByEmail.id,
        existingRecord: matchedByEmail,
      };
    }
  }

  // 3. Fuzzy Company & Full Name Match
  if (companyName && firstName) {
    const candidateName = `${firstName} ${lastName}`.trim().toLowerCase();
    const candidateNormComp = normalizeCompanyName(companyName);

    if (candidateNormComp.length >= 3) {
      // Find candidate companies with similar normalised names
      const matchedCompanies = await db
        .select({
          id: companies.id,
          name: companies.name,
          normalisedName: companies.normalisedName,
        })
        .from(companies)
        .where(eq(companies.normalisedName, candidateNormComp))
        .limit(5);

      for (const comp of matchedCompanies) {
        // Look up contacts at this company
        const companyContacts = await db
          .select({
            id: contacts.id,
            firstName: contacts.firstName,
            lastName: contacts.lastName,
            primaryPhone: contacts.primaryPhone,
            primaryEmail: contacts.primaryEmail,
          })
          .from(contacts)
          .where(and(eq(contacts.companyId, comp.id), isNull(contacts.deletedAt)))
          .limit(20);

        for (const c of companyContacts) {
          const existingFullName = `${c.firstName} ${c.lastName}`.trim().toLowerCase();
          const nameScore = calculateTrigramSimilarity(candidateName, existingFullName);

          // If person name is very similar (>= 0.85) at the same normalized company
          if (nameScore >= 0.85) {
            return {
              isDuplicate: true,
              matchType: 'fuzzy_match',
              similarityScore: Math.round(nameScore * 100) / 100,
              existingContactId: c.id,
              existingRecord: {
                ...c,
                companyName: comp.name,
              },
            };
          }
        }
      }
    }
  }

  return { isDuplicate: false };
}

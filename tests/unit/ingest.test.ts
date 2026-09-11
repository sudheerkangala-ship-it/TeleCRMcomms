import { describe, it, expect } from 'vitest';
import {
  normalizeIndianPhone,
  normalizeEmail,
  normalizeCompanyName,
  normalizeIndianState,
} from '@/lib/ingest/normalizer';
import { calculateTrigramSimilarity } from '@/lib/ingest/dedupe';
import { processCsvImportStream, ColumnMapping } from '@/lib/ingest/importer';

describe('Indian Phone Number Normalization (E.164)', () => {
  it('should normalize 10-digit mobile number to +91 E.164', () => {
    const res = normalizeIndianPhone('9820011223');
    expect(res.isValid).toBe(true);
    expect(res.e164).toBe('+919820011223');
    expect(res.nationalNumber).toBe('9820011223');
  });

  it('should strip leading 0 prefix commonly entered in India', () => {
    const res = normalizeIndianPhone('09820011223');
    expect(res.isValid).toBe(true);
    expect(res.e164).toBe('+919820011223');
  });

  it('should strip spaces, dashes, and parentheses', () => {
    const res = normalizeIndianPhone('+91 (98200) 11-223');
    expect(res.isValid).toBe(true);
    expect(res.e164).toBe('+919820011223');
  });

  it('should reject invalid and incomplete numbers', () => {
    const tooShort = normalizeIndianPhone('98200');
    expect(tooShort.isValid).toBe(false);

    const alphabetic = normalizeIndianPhone('98200abcde');
    expect(alphabetic.isValid).toBe(false);

    const empty = normalizeIndianPhone('');
    expect(empty.isValid).toBe(false);
  });
});

describe('Email Normalization & Syntax Validation', () => {
  it('should lowercase and trim email addresses', () => {
    const res = normalizeEmail('  Vikram.Patel@Procucev.COM  ');
    expect(res.isValid).toBe(true);
    expect(res.email).toBe('vikram.patel@procucev.com');
  });

  it('should reject malformed email strings', () => {
    expect(normalizeEmail('not-an-email').isValid).toBe(false);
    expect(normalizeEmail('user@').isValid).toBe(false);
    expect(normalizeEmail('@domain.com').isValid).toBe(false);
  });
});

describe('Company Name Normalization for Deduplication', () => {
  it('should strip legal corporate designations (Pvt Ltd, LLP, Limited)', () => {
    expect(normalizeCompanyName('Tata Steel Private Limited')).toBe('tata steel');
    expect(normalizeCompanyName('Tata Steel Pvt. Ltd.')).toBe('tata steel');
    expect(normalizeCompanyName('Tata Steel Ltd')).toBe('tata steel');
    expect(normalizeCompanyName('Gujarat Polymers & Plastics LLP')).toBe('gujarat polymers plastics');
  });

  it('should strip punctuation and collapse whitespace', () => {
    expect(normalizeCompanyName('Apex (India) Enterprises -- Corp.')).toBe('apex india');
  });
});

describe('Canonical Indian State Mapping', () => {
  it('should map state abbreviations and synonyms to canonical names', () => {
    expect(normalizeIndianState('MH')).toBe('Maharashtra');
    expect(normalizeIndianState('Maha')).toBe('Maharashtra');
    expect(normalizeIndianState('DL')).toBe('Delhi');
    expect(normalizeIndianState('New Delhi')).toBe('Delhi');
    expect(normalizeIndianState('TN')).toBe('Tamil Nadu');
    expect(normalizeIndianState('Bangalore')).toBe('Karnataka');
    expect(normalizeIndianState('GJ')).toBe('Gujarat');
  });
});

describe('Fuzzy Trigram Similarity Engine', () => {
  it('should calculate high similarity for typo or slight variant names', () => {
    const score = calculateTrigramSimilarity('Rajesh Sharma', 'Rajesh Shrama');
    expect(score).toBeGreaterThanOrEqual(0.70);
  });

  it('should return 1.0 for exact matches and near 0 for completely different strings', () => {
    expect(calculateTrigramSimilarity('Tata Steel', 'Tata Steel')).toBe(1.0);
    expect(calculateTrigramSimilarity('Tata Steel', 'Reliance Jio')).toBeLessThan(0.25);
  });
});

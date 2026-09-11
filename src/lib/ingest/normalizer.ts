import parsePhoneNumberFromString from 'libphonenumber-js';

export interface PhoneNormalizationResult {
  isValid: boolean;
  e164: string;
  nationalNumber: string;
  formattedDisplay: string;
  reason?: string;
}

export interface EmailNormalizationResult {
  isValid: boolean;
  email: string;
  reason?: string;
}

/**
 * Canonical List of 28 States and 8 Union Territories in India
 */
export const CANONICAL_INDIAN_STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Andaman and Nicobar Islands',
  'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Jammu and Kashmir',
  'Ladakh',
  'Lakshadweep',
  'Puducherry',
] as const;

export type IndianState = typeof CANONICAL_INDIAN_STATES[number];

const STATE_SYNONYMS: Record<string, IndianState> = {
  mh: 'Maharashtra',
  maha: 'Maharashtra',
  maharashtra: 'Maharashtra',
  mumbai: 'Maharashtra',
  pune: 'Maharashtra',
  dl: 'Delhi',
  nct: 'Delhi',
  'new delhi': 'Delhi',
  delhi: 'Delhi',
  gj: 'Gujarat',
  guj: 'Gujarat',
  gujarat: 'Gujarat',
  ahmedabad: 'Gujarat',
  surat: 'Gujarat',
  tn: 'Tamil Nadu',
  'tamil nadu': 'Tamil Nadu',
  tamilnadu: 'Tamil Nadu',
  chennai: 'Tamil Nadu',
  ka: 'Karnataka',
  karnataka: 'Karnataka',
  bangalore: 'Karnataka',
  bengaluru: 'Karnataka',
  ts: 'Telangana',
  tg: 'Telangana',
  telangana: 'Telangana',
  hyderabad: 'Telangana',
  ap: 'Andhra Pradesh',
  'andhra pradesh': 'Andhra Pradesh',
  andhra: 'Andhra Pradesh',
  up: 'Uttar Pradesh',
  'uttar pradesh': 'Uttar Pradesh',
  uttarpradesh: 'Uttar Pradesh',
  noida: 'Uttar Pradesh',
  hr: 'Haryana',
  haryana: 'Haryana',
  gurgaon: 'Haryana',
  gurugram: 'Haryana',
  faridabad: 'Haryana',
  pb: 'Punjab',
  punjab: 'Punjab',
  ludhiana: 'Punjab',
  wb: 'West Bengal',
  'west bengal': 'West Bengal',
  westbengal: 'West Bengal',
  bengal: 'West Bengal',
  kolkata: 'West Bengal',
  rj: 'Rajasthan',
  rajasthan: 'Rajasthan',
  jaipur: 'Rajasthan',
  mp: 'Madhya Pradesh',
  'madhya pradesh': 'Madhya Pradesh',
  indore: 'Madhya Pradesh',
  kl: 'Kerala',
  kerala: 'Kerala',
  cochin: 'Kerala',
  kochi: 'Kerala',
  uk: 'Uttarakhand',
  uttarakhand: 'Uttarakhand',
  ua: 'Uttarakhand',
  uttaranchal: 'Uttarakhand',
  or: 'Odisha',
  odisha: 'Odisha',
  orissa: 'Odisha',
  bhubaneswar: 'Odisha',
  jh: 'Jharkhand',
  jharkhand: 'Jharkhand',
  ranchi: 'Jharkhand',
  jamshedpur: 'Jharkhand',
  ch: 'Chandigarh',
  chandigarh: 'Chandigarh',
  cg: 'Chhattisgarh',
  chhattisgarh: 'Chhattisgarh',
  raipur: 'Chhattisgarh',
  br: 'Bihar',
  bihar: 'Bihar',
  patna: 'Bihar',
  ga: 'Goa',
  goa: 'Goa',
  as: 'Assam',
  assam: 'Assam',
  guwahati: 'Assam',
  hp: 'Himachal Pradesh',
  'himachal pradesh': 'Himachal Pradesh',
  jk: 'Jammu and Kashmir',
  'jammu and kashmir': 'Jammu and Kashmir',
};

/**
 * Normalizes phone numbers to E.164 with Indian defaults (+91).
 * Strips leading 0 prefixes, handles international formatting, and validates mobile/landline syntax.
 */
export function normalizeIndianPhone(rawPhone: string | null | undefined): PhoneNormalizationResult {
  if (!rawPhone || typeof rawPhone !== 'string') {
    return { isValid: false, e164: '', nationalNumber: '', formattedDisplay: '', reason: 'EMPTY_PHONE' };
  }

  // Strip spaces, dashes, brackets, dots
  let cleaned = rawPhone.trim().replace(/[\s\-\(\)\.]+/g, '');

  // If user prepended 0091 or 091, clean to +91
  if (cleaned.startsWith('0091')) {
    cleaned = '+91' + cleaned.slice(4);
  } else if (cleaned.startsWith('091') && cleaned.length === 13) {
    cleaned = '+91' + cleaned.slice(3);
  } else if (cleaned.startsWith('0') && cleaned.length === 11) {
    // Strip leading 0 for 10-digit standard Indian mobile (e.g. 09820011223 -> 9820011223)
    cleaned = cleaned.slice(1);
  }

  // Parse via libphonenumber-js with default country IN
  const parsed = parsePhoneNumberFromString(cleaned, 'IN');

  if (!parsed || !parsed.isValid()) {
    // Fallback: check if exactly 10 digits starting with 6, 7, 8, 9
    const digitsOnly = cleaned.replace(/\D/g, '');
    if (digitsOnly.length === 10 && /^[6-9]/.test(digitsOnly)) {
      return {
        isValid: true,
        e164: `+91${digitsOnly}`,
        nationalNumber: digitsOnly,
        formattedDisplay: `+91 ${digitsOnly.slice(0, 5)} ${digitsOnly.slice(5)}`,
      };
    }
    return {
      isValid: false,
      e164: '',
      nationalNumber: cleaned,
      formattedDisplay: cleaned,
      reason: 'INVALID_INDIAN_PHONE_NUMBER',
    };
  }

  const e164 = parsed.number; // e.g. +919820011223
  const national = parsed.nationalNumber; // 9820011223

  return {
    isValid: true,
    e164,
    nationalNumber: national,
    formattedDisplay: parsed.formatInternational(), // +91 98200 11223
  };
}

/**
 * Normalizes and validates email addresses.
 */
export function normalizeEmail(rawEmail: string | null | undefined): EmailNormalizationResult {
  if (!rawEmail || typeof rawEmail !== 'string') {
    return { isValid: false, email: '', reason: 'EMPTY_EMAIL' };
  }

  const cleaned = rawEmail.trim().toLowerCase();
  // Standard RFC5322 simplified email check
  const emailRegex = /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;

  if (!emailRegex.test(cleaned)) {
    return { isValid: false, email: cleaned, reason: 'INVALID_EMAIL_SYNTAX' };
  }

  return { isValid: true, email: cleaned };
}

/**
 * Normalizes company names for deduplication by stripping corporate suffixes,
 * punctuation, and excessive whitespace.
 *
 * Example: "Tata Steel Private Limited (Pvt. Ltd.)" -> "tata steel"
 */
export function normalizeCompanyName(rawName: string | null | undefined): string {
  if (!rawName || typeof rawName !== 'string') return '';

  let name = rawName.toLowerCase();

  // Strip common company legal suffixes
  const suffixesToRemove = [
    /\bprivate\s+limited\b/g,
    /\bpvt\s*\.?\s*ltd\s*\.?\b/g,
    /\bp\s*\.?\s*ltd\s*\.?\b/g,
    /\blimited\b/g,
    /\bltd\s*\.?\b/g,
    /\bllp\b/g,
    /\bl\.l\.p\.\b/g,
    /\bincorporated\b/g,
    /\binc\s*\.?\b/g,
    /\bcorporation\b/g,
    /\bcorp\s*\.?\b/g,
    /\bco\s*\.?\b/g,
    /\bcompany\b/g,
    /\benterprises?\b/g,
    /\bindustries?\b/g,
    /\bsolutions?\b/g,
  ];

  for (const regex of suffixesToRemove) {
    name = name.replace(regex, ' ');
  }

  // Remove punctuation and symbols
  name = name.replace(/[^a-z0-9\s]/g, ' ');

  // Collapse whitespace
  name = name.trim().replace(/\s+/g, ' ');

  return name;
}

/**
 * Normalizes an Indian state string against the canonical 36 States & UTs.
 */
export function normalizeIndianState(rawState: string | null | undefined): string {
  if (!rawState || typeof rawState !== 'string') return 'Unknown';

  const lookup = rawState.trim().toLowerCase();
  if (STATE_SYNONYMS[lookup]) {
    return STATE_SYNONYMS[lookup];
  }

  // Direct case-insensitive match against canonical list
  const directMatch = CANONICAL_INDIAN_STATES.find(
    (s) => s.toLowerCase() === lookup
  );
  if (directMatch) return directMatch;

  return rawState.trim();
}

/**
 * Parses a single "Name" string into firstName and lastName components,
 * cleanly handling Indian salutations/honorifics.
 */
export function parseFullName(rawName: string | null | undefined): { firstName: string; lastName: string } {
  if (!rawName || typeof rawName !== 'string') {
    return { firstName: '', lastName: '' };
  }

  let cleaned = rawName.trim();
  // Strip salutations
  cleaned = cleaned.replace(/^(mr|mrs|ms|dr|shri|smt|prof)\.?\s+/i, '');

  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return { firstName: '', lastName: '' };
  }
  if (parts.length === 1) {
    return { firstName: parts[0], lastName: '' };
  }

  const firstName = parts[0];
  const lastName = parts.slice(1).join(' ');
  return { firstName, lastName };
}

/**
 * Standard business hourly time slots for cold calling operations.
 */
export const CANONICAL_HOURLY_SLOTS = [
  '09:00 AM - 10:00 AM',
  '10:00 AM - 11:00 AM',
  '11:00 AM - 12:00 PM',
  '12:00 PM - 01:00 PM',
  '02:00 PM - 03:00 PM',
  '03:00 PM - 04:00 PM',
  '04:00 PM - 05:00 PM',
  '05:00 PM - 06:00 PM',
  '06:00 PM - 07:00 PM',
] as const;

/**
 * Normalizes user-entered or spreadsheet time slots into a clean hourly format.
 */
export function normalizeHourlySlot(rawSlot: string | null | undefined): string {
  if (!rawSlot || typeof rawSlot !== 'string') return '10:00 AM - 11:00 AM';

  const cleaned = rawSlot.trim().toLowerCase();

  // Try matching against canonical slots
  for (const slot of CANONICAL_HOURLY_SLOTS) {
    if (slot.toLowerCase().includes(cleaned) || cleaned.includes(slot.toLowerCase())) {
      return slot;
    }
  }

  // Common variations
  if (/9.*10/i.test(cleaned)) return '09:00 AM - 10:00 AM';
  if (/10.*11/i.test(cleaned)) return '10:00 AM - 11:00 AM';
  if (/11.*12/i.test(cleaned)) return '11:00 AM - 12:00 PM';
  if (/12.*1/i.test(cleaned)) return '12:00 PM - 01:00 PM';
  if (/2.*3/i.test(cleaned)) return '02:00 PM - 03:00 PM';
  if (/3.*4/i.test(cleaned)) return '03:00 PM - 04:00 PM';
  if (/4.*5/i.test(cleaned)) return '04:00 PM - 05:00 PM';
  if (/5.*6/i.test(cleaned)) return '05:00 PM - 06:00 PM';
  if (/6.*7/i.test(cleaned)) return '06:00 PM - 07:00 PM';

  return rawSlot.trim();
}


import { db } from '../index';
import { contacts, companies, platformStatus } from '../schema';
import { normalizeCompanyName, normalizeIndianPhone } from '../../lib/ingest/normalizer';

const INDIAN_HUBS = [
  { city: 'Mumbai', state: 'Maharashtra', pincode: '400001' },
  { city: 'Pune', state: 'Maharashtra', pincode: '411001' },
  { city: 'Ahmedabad', state: 'Gujarat', pincode: '380001' },
  { city: 'Surat', state: 'Gujarat', pincode: '395001' },
  { city: 'Chennai', state: 'Tamil Nadu', pincode: '600001' },
  { city: 'Coimbatore', state: 'Tamil Nadu', pincode: '641001' },
  { city: 'Bengaluru', state: 'Karnataka', pincode: '560001' },
  { city: 'Hyderabad', state: 'Telangana', pincode: '500001' },
  { city: 'Faridabad', state: 'Haryana', pincode: '121001' },
  { city: 'Gurugram', state: 'Haryana', pincode: '122001' },
  { city: 'Noida', state: 'Uttar Pradesh', pincode: '201301' },
  { city: 'Ludhiana', state: 'Punjab', pincode: '141001' },
];

const INDUSTRIES = [
  'Heavy Industrial Machinery',
  'Automotive Components',
  'CNC Machining & Tooling',
  'Forging & Casting',
  'Polymers & Engineered Plastics',
  'Sheet Metal & Fabrication',
  'Industrial Fasteners',
  'Electrical Switchgear & Panels',
  'Packaging Materials',
  'Specialty Chemicals',
];

const FIRST_NAMES = [
  'Rajesh', 'Vikram', 'Amit', 'Sunil', 'Sanjay', 'Ramesh', 'Pankaj', 'Manoj',
  'Deepak', 'Naveen', 'Anil', 'Alok', 'Sachin', 'Ketan', 'Bhavin', 'Nilesh',
  'Ashok', 'Suresh', 'Dinesh', 'Mahesh', 'Gaurav', 'Manish', 'Kishore', 'Praveen',
];

const LAST_NAMES = [
  'Sharma', 'Patel', 'Verma', 'Gupta', 'Mehta', 'Shah', 'Joshi', 'Reddy',
  'Rao', 'Nair', 'Singh', 'Kaur', 'Jain', 'Agarwal', 'Chopra', 'Malhotra',
  'Deshmukh', 'Kulkarni', 'Pawar', 'Bhatia', 'Iyer', 'Menon', 'Pillai', 'Shetty',
];

const COMPANY_PREFIXES = [
  'Apex', 'Precision', 'Bharat', 'Hind', 'Dynamic', 'Delta', 'Sigma', 'Prime',
  'Supreme', 'Global', 'Techno', 'Standard', 'Universal', 'Classic', 'National',
];

const COMPANY_SUFFIXES = [
  'Engineering Works', 'Industries Ltd', 'Enterprises Pvt Ltd', 'Components LLP',
  'Manufacturing Solutions', 'Forgings & Castings', 'Tooling Corp', 'Pvt Ltd',
];

export function generateRealisticContact(index: number) {
  const hub = INDIAN_HUBS[index % INDIAN_HUBS.length];
  const industry = INDUSTRIES[index % INDUSTRIES.length];
  const firstName = FIRST_NAMES[index % FIRST_NAMES.length];
  const lastName = LAST_NAMES[(index + 3) % LAST_NAMES.length];
  const prefix = COMPANY_PREFIXES[index % COMPANY_PREFIXES.length];
  const suffix = COMPANY_SUFFIXES[(index + 2) % COMPANY_SUFFIXES.length];

  const companyName = `${prefix} ${industry.split(' ')[0]} ${suffix}`;
  const phone = `+9198${String(20000000 + index).slice(-8)}`;
  const email = `${firstName.toLowerCase()}.${lastName.toLowerCase()}${index}@${prefix.toLowerCase()}engg.in`;

  const contactTypes = ['buyer', 'seller', 'both'] as const;
  const contactType = contactTypes[index % contactTypes.length];

  const interestLevels = ['hot', 'warm', 'cold', 'dead'] as const;
  const interestLevel = interestLevels[index % interestLevels.length];

  const registeredOptions = ['none', 'buyer', 'seller', 'both'] as const;
  const registeredAs = registeredOptions[index % registeredOptions.length];

  return {
    contactId: crypto.randomUUID(),
    companyId: crypto.randomUUID(),
    firstName,
    lastName,
    phone,
    email,
    companyName,
    normalisedCompany: normalizeCompanyName(companyName),
    industry,
    city: hub.city,
    state: hub.state,
    pincode: hub.pincode,
    contactType,
    interestLevel,
    registeredAs,
    hasRaisedRfq: registeredAs !== 'none' && index % 2 === 0,
    rfqCount: registeredAs !== 'none' && index % 2 === 0 ? (index % 5) + 1 : 0,
  };
}

/**
 * Seeds a batch of realistic Indian B2B contacts
 */
export async function seedContactsBatch(count = 100) {
  console.log(`Generating ${count} realistic Indian B2B contacts...`);

  for (let i = 0; i < count; i++) {
    const item = generateRealisticContact(i);

    // Insert Company
    await db
      .insert(companies)
      .values({
        id: item.companyId,
        name: item.companyName,
        normalisedName: item.normalisedCompany,
        industry: item.industry,
        city: item.city,
        state: item.state,
        pincode: item.pincode,
        category: item.contactType === 'seller' ? 'seller' : 'buyer',
      })
      .onConflictDoNothing();

    // Insert Contact
    await db
      .insert(contacts)
      .values({
        id: item.contactId,
        firstName: item.firstName,
        lastName: item.lastName,
        primaryPhone: item.phone,
        primaryEmail: item.email,
        whatsappNumber: item.phone,
        companyId: item.companyId,
        contactType: item.contactType,
        city: item.city,
        state: item.state,
        pincode: item.pincode,
        source: 'directory_ingest',
        sourceDetail: 'Indian Industrial Hubs Batch',
        isDnd: i % 17 === 0, // sporadic DND contacts
        phoneValid: true,
        emailValid: true,
        lifecycleStage: item.hasRaisedRfq ? 'opportunity' : 'lead',
        leadScore: item.hasRaisedRfq ? 75 : 20,
      })
      .onConflictDoNothing();

    // Insert Platform Status
    await db
      .insert(platformStatus)
      .values({
        contactId: item.contactId,
        registeredAs: item.registeredAs,
        hasRaisedRfq: item.hasRaisedRfq,
        rfqCount: item.rfqCount,
        interestLevel: item.interestLevel,
        productsTheyBuy: item.contactType !== 'seller' ? `${item.industry} raw materials, machinery spares` : null,
        productsTheySell: item.contactType !== 'buyer' ? `Custom fabricated ${item.industry} units` : null,
        verifiedAt: new Date(),
      })
      .onConflictDoNothing();
  }

  console.log(`Successfully seeded ${count} contacts with companies and platform status!`);
}

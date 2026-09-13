import { db } from '../index';
import { contacts, companies, platformStatus, followUps, callLogs, dispositions } from '../schema';
import { normalizeCompanyName } from '../../lib/ingest/normalizer';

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

const DESIGNATIONS = [
  'Managing Director',
  'Head of Procurement',
  'VP Supply Chain',
  'Senior Purchase Manager',
  'Plant Head',
  'Proprietor & Founder',
  'General Manager - Operations',
  'Chief Technology Officer',
];

const TIME_SLOTS = [
  '09:00 AM - 10:00 AM',
  '10:00 AM - 11:00 AM',
  '11:00 AM - 12:00 PM',
  '12:00 PM - 01:00 PM',
  '02:00 PM - 03:00 PM',
  '03:00 PM - 04:00 PM',
  '04:00 PM - 05:00 PM',
  '05:00 PM - 06:00 PM',
  '06:00 PM - 07:00 PM',
];

const DEMO_OWNER_IDS = [
  '11111111-1111-1111-1111-111111111111', // Arjun Mehta (Admin)
  '33333333-3333-3333-3333-333333333333', // Rohan Varma (Team Lead)
  '44444444-4444-4444-4444-444444444444', // Neha Patel (Caller)
];

const REMARKS_LIST = [
  'Requested formal commercial proposal and WhatsApp catalog.',
  'Interested in annual supplier contract; scheduled follow-up call.',
  'Currently reviewing alternative vendors; open to competitive trial order.',
  'Looking for urgent quotation on CNC machined brass fittings (10k units).',
  'Requested demo of Procucev vendor discovery engine next Tuesday.',
  'Spoke with plant manager; agreed to share technical drawings for RFQ.',
  'Callback requested in afternoon slot after internal management review.',
  'Verified GSTIN & active factory operations. Ready for seller onboarding.',
];

const INDUSTRY_PRODUCTS: Record<string, string> = {
  'Heavy Industrial Machinery': 'Hydraulic presses, overhead cranes, industrial gearboxes',
  'Automotive Components': 'Forged crankshafts, brake discs, suspension bushings',
  'CNC Machining & Tooling': 'Tungsten carbide inserts, CNC collets, end mills',
  'Forging & Casting': 'Ductile iron castings, hot die forgings, SG iron components',
  'Polymers & Engineered Plastics': 'POM rods, Nylon 66 gears, injection moulded enclosures',
  'Sheet Metal & Fabrication': 'Laser-cut MS panels, stainless steel brackets, chassis frames',
  'Industrial Fasteners': 'High-tensile Grade 8.8 bolts, SS316 nuts, captive studs',
  'Electrical Switchgear & Panels': 'LT switchboards, busbars, vacuum circuit breakers',
  'Packaging Materials': 'Corrugated heavy boxes, stretch films, HDPE woven sacks',
  'Specialty Chemicals': 'Industrial degreasers, rust preventives, polymer additives',
};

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

  const timeSlot = TIME_SLOTS[index % TIME_SLOTS.length];
  const ownerId = DEMO_OWNER_IDS[index % DEMO_OWNER_IDS.length];
  const designation = DESIGNATIONS[index % DESIGNATIONS.length];
  const products = INDUSTRY_PRODUCTS[industry] || 'Industrial spares and manufacturing parts';

  // Realistic dates
  const now = new Date();
  const followUpDayOffset = (index % 7) - 2; // -2 days (overdue) to +4 days
  const followUpDate = new Date(now.getTime() + followUpDayOffset * 24 * 60 * 60 * 1000);
  const lastContactOffset = (index % 10) + 1; // 1 to 10 days ago
  const lastContactedAt = new Date(now.getTime() - lastContactOffset * 24 * 60 * 60 * 1000);

  const isConnected = index % 5 !== 0;
  const lastConnectedStatus = isConnected ? 'connected' : 'not_connected';
  const lastResponse = isConnected ? (index % 3 === 0 ? 'interested' : index % 3 === 1 ? 'not_interested' : null) : null;
  const lastRemarks = isConnected ? REMARKS_LIST[index % REMARKS_LIST.length] : 'Call disconnected / busy signal. Scheduled retry.';

  const hasRaisedRfq = registeredAs !== 'none' && index % 2 === 0;
  const rfqCount = hasRaisedRfq ? (index % 5) + 1 : 0;
  const hasQuoted = contactType !== 'buyer' && index % 2 === 0;
  const quoteCount = hasQuoted ? (index % 4) + 1 : 0;

  return {
    contactId: crypto.randomUUID(),
    companyId: crypto.randomUUID(),
    firstName,
    lastName,
    designation,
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
    timeSlot,
    ownerId,
    products,
    followUpDate,
    lastContactedAt,
    lastConnectedStatus,
    lastResponse,
    lastRemarks,
    hasRaisedRfq,
    rfqStatus: hasRaisedRfq ? 'rfq_raised' : 'not_raised_rfq',
    rfqCount,
    hasQuoted,
    quoteCount,
  };
}

/**
 * Seeds a batch of realistic Indian B2B contacts, companies, follow-ups, and call logs
 */
export async function seedContactsBatch(count = 100) {
  console.log(`Generating ${count} realistic Indian B2B contacts...`);

  // Query existing dispositions
  const dbDispositions = await db.select().from(dispositions);
  const interestedDisp = dbDispositions.find((d) => d.name === 'Interested') || dbDispositions[0];
  const callbackDisp = dbDispositions.find((d) => d.name === 'Call Back Later') || dbDispositions[0];
  const notReachableDisp = dbDispositions.find((d) => d.name === 'Not Reachable') || dbDispositions[0];

  for (let i = 0; i < count; i++) {
    const item = generateRealisticContact(i);

    // 1. Insert Company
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

    // 2. Insert Contact
    await db
      .insert(contacts)
      .values({
        id: item.contactId,
        firstName: item.firstName,
        lastName: item.lastName,
        designation: item.designation,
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
        isDnd: i % 19 === 0, // sporadic DND contacts
        phoneValid: true,
        emailValid: true,
        lifecycleStage: item.hasRaisedRfq ? 'opportunity' : 'lead',
        leadScore: item.hasRaisedRfq ? 85 : item.interestLevel === 'hot' ? 70 : 35,
        products: item.products,
        timeSlot: item.timeSlot,
        followUpDate: item.followUpDate,
        lastContactedAt: item.lastContactedAt,
        ownerId: item.ownerId,
        tags: [item.industry.split(' ')[0], item.city],
      })
      .onConflictDoNothing();

    // 3. Insert Platform Status
    await db
      .insert(platformStatus)
      .values({
        contactId: item.contactId,
        registeredAs: item.registeredAs,
        hasRaisedRfq: item.hasRaisedRfq,
        rfqStatus: item.rfqStatus,
        rfqCount: item.rfqCount,
        hasQuoted: item.hasQuoted,
        quoteCount: item.quoteCount,
        interestLevel: item.interestLevel,
        lastConnectedStatus: item.lastConnectedStatus,
        lastResponse: item.lastResponse,
        lastRemarks: item.lastRemarks,
        productsTheyBuy: item.contactType !== 'seller' ? `${item.industry} raw materials, machinery spares` : null,
        productsTheySell: item.contactType !== 'buyer' ? `Custom fabricated ${item.industry} units` : null,
        verifiedAt: new Date(),
      })
      .onConflictDoNothing();

    // 4. Insert Follow-up if within active range
    if (i % 2 === 0) {
      const isOverdue = item.followUpDate < new Date();
      await db
        .insert(followUps)
        .values({
          contactId: item.contactId,
          assignedTo: item.ownerId,
          dueAt: item.followUpDate,
          channel: i % 3 === 0 ? 'whatsapp' : 'call',
          purpose: item.lastRemarks,
          status: isOverdue ? 'overdue' : 'pending',
          notes: item.lastRemarks,
        })
        .onConflictDoNothing();
    }

    // 5. Insert Call Log if previously contacted
    if (item.lastContactedAt && dbDispositions.length > 0) {
      const disp =
        item.lastConnectedStatus === 'not_connected'
          ? notReachableDisp
          : item.lastResponse === 'interested'
          ? interestedDisp
          : callbackDisp;

      await db
        .insert(callLogs)
        .values({
          contactId: item.contactId,
          callerId: item.ownerId,
          direction: 'outbound',
          status: item.lastConnectedStatus === 'connected' ? 'connected' : 'no-answer',
          connectedStatus: item.lastConnectedStatus,
          timeSlot: item.timeSlot,
          dispositionId: disp.id,
          durationSeconds: item.lastConnectedStatus === 'connected' ? 120 + (i % 180) : 0,
          talkTimeSeconds: item.lastConnectedStatus === 'connected' ? 95 + (i % 120) : 0,
          notes: item.lastRemarks,
          startedAt: item.lastContactedAt,
          answeredAt: item.lastConnectedStatus === 'connected' ? item.lastContactedAt : null,
          endedAt: new Date(item.lastContactedAt.getTime() + (item.lastConnectedStatus === 'connected' ? 180000 : 30000)),
        })
        .onConflictDoNothing();
    }
  }

  console.log(`Successfully seeded ${count} contacts with companies, platform status, follow-ups, and call logs!`);
}

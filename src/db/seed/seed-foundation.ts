import { db } from '../index';
import { users, teams, dispositions, systemSettings, templates } from '../schema';
import { eq } from 'drizzle-orm';

export const INITIAL_DISPOSITIONS = [
  {
    name: 'Interested',
    category: 'Interested',
    isPositive: true,
    requiresFollowUp: true,
    requiresNote: false,
    nextStage: 'follow_up_scheduled',
    sortOrder: 1,
    active: true,
  },
  {
    name: 'Not Interested',
    category: 'Not Interested',
    isPositive: false,
    requiresFollowUp: false,
    requiresNote: false,
    nextStage: 'nurture',
    sortOrder: 2,
    active: true,
  },
  {
    name: 'Interested – Registering',
    category: 'Interested',
    isPositive: true,
    requiresFollowUp: true,
    requiresNote: false,
    nextStage: 'registration_in_progress',
    sortOrder: 3,
    active: true,
  },
  {
    name: 'Interested – Needs Demo',
    category: 'Interested',
    isPositive: true,
    requiresFollowUp: true,
    requiresNote: false,
    nextStage: 'demo_scheduled',
    sortOrder: 4,
    active: true,
  },
  {
    name: 'Interested – Send Details',
    category: 'Interested',
    isPositive: true,
    requiresFollowUp: true,
    requiresNote: false,
    nextStage: 'details_sent',
    sortOrder: 3,
    active: true,
  },
  {
    name: 'Already Registered',
    category: 'Existing',
    isPositive: true,
    requiresFollowUp: false,
    requiresNote: false,
    nextStage: 'registered_active',
    sortOrder: 4,
    active: true,
  },
  {
    name: 'Not Interested – No Requirement',
    category: 'Not Interested',
    isPositive: false,
    requiresFollowUp: false,
    requiresNote: true,
    nextStage: 'nurture',
    sortOrder: 5,
    active: true,
  },
  {
    name: 'Not Interested – Uses Competitor',
    category: 'Not Interested',
    isPositive: false,
    requiresFollowUp: false,
    requiresNote: true,
    nextStage: 'competitor_intel',
    sortOrder: 6,
    active: true,
  },
  {
    name: 'Not Interested – Price',
    category: 'Not Interested',
    isPositive: false,
    requiresFollowUp: false,
    requiresNote: true,
    nextStage: 'price_sensitive',
    sortOrder: 7,
    active: true,
  },
  {
    name: 'Call Back Later',
    category: 'Follow Up',
    isPositive: false,
    requiresFollowUp: true,
    requiresNote: false,
    nextStage: 'callback_scheduled',
    sortOrder: 8,
    active: true,
  },
  {
    name: 'Wrong Number',
    category: 'Invalid',
    isPositive: false,
    requiresFollowUp: false,
    requiresNote: false,
    nextStage: 'invalid_data',
    sortOrder: 9,
    active: true,
  },
  {
    name: 'Not Reachable',
    category: 'Unreachable',
    isPositive: false,
    requiresFollowUp: true,
    requiresNote: false,
    nextStage: 'retry_queue',
    sortOrder: 10,
    active: true,
  },
  {
    name: 'Language Barrier',
    category: 'Unreachable',
    isPositive: false,
    requiresFollowUp: true,
    requiresNote: true,
    nextStage: 'reassign_language',
    sortOrder: 11,
    active: true,
  },
  {
    name: 'Do Not Call',
    category: 'DND',
    isPositive: false,
    requiresFollowUp: false,
    requiresNote: true,
    nextStage: 'suppressed_dnd',
    sortOrder: 12,
    active: true,
  },
];

export const DEMO_TEAMS = [
  {
    id: '00000000-0000-0000-0000-000000000001',
    name: 'North India Industrial Outreach',
    description: 'Focusing on heavy machinery, engineering, and manufacturing buyers in Delhi-NCR, Punjab, Haryana.',
  },
  {
    id: '00000000-0000-0000-0000-000000000002',
    name: 'West & South Enterprise BD',
    description: 'Targeting chemicals, polymers, textiles, and packaging suppliers across Maharashtra, Gujarat, Tamil Nadu.',
  },
];

export const DEMO_USERS = [
  {
    id: 'a0000000-0000-0000-0000-000000000001',
    email: 'sudheer.kangala@procucev.com',
    firstName: 'Sudheer',
    lastName: 'Kangala',
    role: 'super_admin' as const,
    phone: '+919820000001',
    isActive: true,
  },
  {
    id: '11111111-1111-1111-1111-111111111111',
    email: 'admin@procucev.com',
    firstName: 'Arjun',
    lastName: 'Mehta',
    role: 'admin' as const,
    phone: '+919820011223',
    isActive: true,
  },
  {
    id: '22222222-2222-2222-2222-222222222222',
    email: 'manager@procucev.com',
    firstName: 'Priya',
    lastName: 'Sharma',
    role: 'manager' as const,
    phone: '+919820044556',
    isActive: true,
  },
  {
    id: '33333333-3333-3333-3333-333333333333',
    email: 'teamlead@procucev.com',
    firstName: 'Rohan',
    lastName: 'Varma',
    role: 'team_lead' as const,
    teamId: '00000000-0000-0000-0000-000000000001',
    phone: '+919820077889',
    isActive: true,
  },
  {
    id: '44444444-4444-4444-4444-444444444444',
    email: 'caller@procucev.com',
    firstName: 'Neha',
    lastName: 'Patel',
    role: 'caller' as const,
    teamId: '00000000-0000-0000-0000-000000000001',
    phone: '+919820099001',
    isActive: true,
  },
  {
    id: '55555555-5555-5555-5555-555555555555',
    email: 'viewer@procucev.com',
    firstName: 'Sanjay',
    lastName: 'Gupta',
    role: 'viewer' as const,
    phone: '+919820033445',
    isActive: true,
  },
];

export async function seedFoundation() {
  console.log('Seeding teams...');
  for (const team of DEMO_TEAMS) {
    await db
      .insert(teams)
      .values(team)
      .onConflictDoNothing({ target: teams.id });
  }

  console.log('Seeding users...');
  for (const user of DEMO_USERS) {
    await db
      .insert(users)
      .values(user)
      .onConflictDoNothing({ target: users.id });
  }

  console.log('Seeding dispositions...');
  for (const disp of INITIAL_DISPOSITIONS) {
    await db
      .insert(dispositions)
      .values(disp)
      .onConflictDoNothing({ target: dispositions.name });
  }

  console.log('Seeding system settings...');
  const settingsList = [
    {
      key: 'working_hours',
      value: { start: '09:30', end: '18:30', timezone: 'Asia/Kolkata', workDays: [1, 2, 3, 4, 5, 6] },
      description: 'Standard calling hours for tele-callers in IST.',
    },
    {
      key: 'calling_limits',
      value: { maxDailyAttemptsPerContact: 3, minHoursBetweenAttempts: 3 },
      description: 'Outreach and compliance call limits per contact per day.',
    },
    {
      key: 'escalation_rules',
      value: { overdueFollowUpHours: 4, flagRescheduledCount: 3 },
      description: 'Rules for notifying team leads of neglected follow-ups.',
    },
  ];

  for (const setting of settingsList) {
    await db
      .insert(systemSettings)
      .values(setting)
      .onConflictDoNothing({ target: systemSettings.key });
  }

  console.log('Seeding templates...');
  const initialTemplates = [
    {
      name: 'WhatsApp Intro & Catalog',
      channel: 'whatsapp' as const,
      category: 'Introduction',
      body: 'Namaste {{name}}, thanks for speaking with us at Procucev. Here is our official catalogue of certified industrial suppliers: https://procucev.com/catalog. Reply to this message to raise an instant RFQ.',
      approvalStatus: 'approved' as const,
      active: true,
      createdBy: '11111111-1111-1111-1111-111111111111',
    },
    {
      name: 'Post-Call Follow-up SMS',
      channel: 'sms' as const,
      category: 'Follow-up',
      body: 'Hi {{name}}, we have scheduled your supplier consultation for {{date}} at {{time}}. - Team Procucev',
      dltTemplateId: '1007161234567890123',
      dltSenderId: 'PRCUCV',
      approvalStatus: 'approved' as const,
      active: true,
      createdBy: '11111111-1111-1111-1111-111111111111',
    },
    {
      name: 'RFQ Match Notification Email',
      channel: 'email' as const,
      category: 'RFQ',
      subject: 'New Verified Buyer Match for {{company}}',
      body: 'Hello {{name}},\n\nA new procurement requirement matching your product specifications has been posted on Procucev B2B Portal.\n\nLog in now to submit your commercial quotation: https://procucev.com/portal/rfq',
      approvalStatus: 'approved' as const,
      active: true,
      createdBy: '11111111-1111-1111-1111-111111111111',
    },
  ];

  for (const tpl of initialTemplates) {
    await db.insert(templates).values(tpl).onConflictDoNothing();
  }

  console.log('Foundation seed completed successfully!');
}


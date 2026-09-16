import {
  pgTable,
  uuid,
  varchar,
  text,
  boolean,
  timestamp,
  integer,
  jsonb,
  pgEnum,
  index,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { sql, relations } from 'drizzle-orm';
import { users } from './users';

export const contactTypeEnum = pgEnum('contact_type', [
  'buyer',
  'seller',
  'both',
  'unknown',
]);

export const companyCategoryEnum = pgEnum('company_category', [
  'buyer',
  'seller',
  'both',
]);

export const registeredAsEnum = pgEnum('registered_as', [
  'none',
  'buyer',
  'seller',
  'both',
]);

export const interestLevelEnum = pgEnum('interest_level', [
  'hot',
  'warm',
  'cold',
  'dead',
]);

export const companies = pgTable(
  'companies',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: varchar('name', { length: 255 }).notNull(),
    normalisedName: varchar('normalised_name', { length: 255 }).notNull(),
    gstin: varchar('gstin', { length: 20 }),
    industry: varchar('industry', { length: 100 }),
    subIndustry: varchar('sub_industry', { length: 100 }),
    employeeBand: varchar('employee_band', { length: 50 }),
    annualTurnoverBand: varchar('annual_turnover_band', { length: 50 }),
    website: varchar('website', { length: 255 }),
    address: text('address'),
    city: varchar('city', { length: 100 }),
    state: varchar('state', { length: 100 }),
    pincode: varchar('pincode', { length: 10 }),
    category: companyCategoryEnum('category').default('buyer').notNull(),
    productCategories: text('product_categories').array(),
    notes: text('notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_companies_normalised_name').using('hash', table.normalisedName),
  ]
);

export const contacts = pgTable(
  'contacts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    contactType: contactTypeEnum('contact_type').default('unknown').notNull(),
    firstName: varchar('first_name', { length: 100 }).notNull(),
    lastName: varchar('last_name', { length: 100 }).default('').notNull(),
    salutation: varchar('salutation', { length: 20 }),
    designation: varchar('designation', { length: 150 }),
    companyId: uuid('company_id').references(() => companies.id, { onDelete: 'set null' }),
    primaryPhone: varchar('primary_phone', { length: 25 }).notNull(),
    alternatePhones: jsonb('alternate_phones').$type<string[]>().default([]),
    primaryEmail: varchar('primary_email', { length: 255 }),
    alternateEmails: jsonb('alternate_emails').$type<string[]>().default([]),
    whatsappNumber: varchar('whatsapp_number', { length: 25 }),
    city: varchar('city', { length: 100 }),
    state: varchar('state', { length: 100 }),
    country: varchar('country', { length: 100 }).default('India').notNull(),
    pincode: varchar('pincode', { length: 10 }),
    source: varchar('source', { length: 100 }).default('manual').notNull(),
    sourceDetail: text('source_detail'),
    ownerId: uuid('owner_id').references(() => users.id, { onDelete: 'set null' }),
    lifecycleStage: varchar('lifecycle_stage', { length: 50 }).default('lead').notNull(),
    leadScore: integer('lead_score').default(0).notNull(),
    tags: text('tags').array().default(sql`ARRAY[]::text[]`).notNull(),
    customFields: jsonb('custom_fields').$type<Record<string, unknown>>().default({}),
    isDnd: boolean('is_dnd').default(false).notNull(),
    phoneValid: boolean('phone_valid').default(true).notNull(),
    emailValid: boolean('email_valid').default(true).notNull(),
    products: text('products'),
    timeSlot: varchar('time_slot', { length: 100 }),
    followUpDate: timestamp('follow_up_date', { withTimezone: true }),
    lastContactedAt: timestamp('last_contacted_at', { withTimezone: true }),
    nextActionAt: timestamp('next_action_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (table) => [
    index('idx_contacts_owner_next_action')
      .on(table.ownerId, table.nextActionAt)
      .where(sql`next_action_at IS NOT NULL`),
    index('idx_contacts_lifecycle_stage')
      .on(table.lifecycleStage)
      .where(sql`lifecycle_stage != 'lead'`),
    index('idx_contacts_city_state').on(table.city, table.state),
    index('idx_contacts_last_contacted')
      .on(table.lastContactedAt)
      .where(sql`last_contacted_at IS NOT NULL`),
    index('idx_contacts_follow_up_date')
      .on(table.followUpDate)
      .where(sql`follow_up_date IS NOT NULL`),
    uniqueIndex('uniq_idx_contacts_phone_active')
      .on(table.primaryPhone)
      .where(sql`deleted_at IS NULL`),
    uniqueIndex('uniq_idx_contacts_email_active')
      .on(table.primaryEmail)
      .where(sql`deleted_at IS NULL AND primary_email IS NOT NULL`),
  ]
);

export const platformStatus = pgTable('platform_status', {
  contactId: uuid('contact_id')
    .primaryKey()
    .references(() => contacts.id, { onDelete: 'cascade' }),
  registeredAs: registeredAsEnum('registered_as').default('none').notNull(),
  registeredAt: timestamp('registered_at', { withTimezone: true }),
  registrationSource: varchar('registration_source', { length: 100 }),
  rfqStatus: varchar('rfq_status', { length: 50 }).default('not_raised_rfq').notNull(),
  hasRaisedRfq: boolean('has_raised_rfq').default(false).notNull(),
  rfqCount: integer('rfq_count').default(0).notNull(),
  firstRfqAt: timestamp('first_rfq_at', { withTimezone: true }),
  lastRfqAt: timestamp('last_rfq_at', { withTimezone: true }),
  hasQuoted: boolean('has_quoted').default(false).notNull(),
  quoteCount: integer('quote_count').default(0).notNull(),
  lastQuotedAt: timestamp('last_quoted_at', { withTimezone: true }),
  quotedRfqRef: varchar('quoted_rfq_ref', { length: 150 }),
  hasTransacted: boolean('has_transacted').default(false).notNull(),
  creditsPurchased: integer('credits_purchased').default(0).notNull(),
  subscriptionStatus: varchar('subscription_status', { length: 50 }),
  subscriptionAmount: integer('subscription_amount').default(7500),
  subscriptionStartDate: timestamp('subscription_start_date', { withTimezone: true }),
  subscriptionEndDate: timestamp('subscription_end_date', { withTimezone: true }),
  subscriptionClosedBy: uuid('subscription_closed_by').references(() => users.id, { onDelete: 'set null' }),
  blockerReason: varchar('blocker_reason', { length: 100 }),
  blockerReasonDetail: text('blocker_reason_detail'),
  interestLevel: interestLevelEnum('interest_level').default('cold').notNull(),
  lastConnectedStatus: varchar('last_connected_status', { length: 50 }),
  lastResponse: varchar('last_response', { length: 50 }),
  lastRemarks: text('last_remarks'),
  productsTheyBuy: text('products_they_buy'),
  productsTheySell: text('products_they_sell'),
  verifiedBy: uuid('verified_by').references(() => users.id, { onDelete: 'set null' }),
  verifiedAt: timestamp('verified_at', { withTimezone: true }),
});

export const contactsRelations = relations(contacts, ({ one }) => ({
  company: one(companies, {
    fields: [contacts.companyId],
    references: [companies.id],
  }),
  owner: one(users, {
    fields: [contacts.ownerId],
    references: [users.id],
  }),
  platformStatus: one(platformStatus, {
    fields: [contacts.id],
    references: [platformStatus.contactId],
  }),
}));

export const companiesRelations = relations(companies, ({ many }) => ({
  contacts: many(contacts),
}));

export const platformStatusRelations = relations(platformStatus, ({ one }) => ({
  contact: one(contacts, {
    fields: [platformStatus.contactId],
    references: [contacts.id],
  }),
  verifier: one(users, {
    fields: [platformStatus.verifiedBy],
    references: [users.id],
  }),
}));

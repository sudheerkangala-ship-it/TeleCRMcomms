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
import { relations } from 'drizzle-orm';
import { users } from './users';
import { contacts } from './contacts';

export const importStatusEnum = pgEnum('import_status', [
  'queued',
  'processing',
  'completed',
  'failed',
]);

export const jobStatusEnum = pgEnum('job_status', [
  'pending',
  'claimed',
  'running',
  'completed',
  'failed',
]);

export const suppressionChannelEnum = pgEnum('suppression_channel', [
  'all',
  'sms',
  'whatsapp',
  'email',
  'voice',
]);

export const suppressionReasonEnum = pgEnum('suppression_reason', [
  'dnd_registry',
  'user_opt_out',
  'bounce_hard',
  'complaint',
  'manual',
]);

export const importBatches = pgTable(
  'import_batches',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    filename: varchar('filename', { length: 255 }).notNull(),
    storagePath: text('storage_path').notNull(),
    uploadedBy: uuid('uploaded_by')
      .references(() => users.id, { onDelete: 'set null' })
      .notNull(),
    mapping: jsonb('mapping').$type<Record<string, string>>().notNull(),
    totalRows: integer('total_rows').default(0).notNull(),
    processed: integer('processed').default(0).notNull(),
    createdCount: integer('created_count').default(0).notNull(),
    updatedCount: integer('updated_count').default(0).notNull(),
    skippedDuplicate: integer('skipped_duplicate').default(0).notNull(),
    failedCount: integer('failed_count').default(0).notNull(),
    status: importStatusEnum('status').default('queued').notNull(),
    errorReportPath: text('error_report_path'),
    startedAt: timestamp('started_at', { withTimezone: true }),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_import_batches_uploaded_by').on(table.uploadedBy),
    index('idx_import_batches_status').on(table.status),
  ]
);

export const contactAssignments = pgTable(
  'contact_assignments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    contactId: uuid('contact_id')
      .references(() => contacts.id, { onDelete: 'cascade' })
      .notNull(),
    previousOwnerId: uuid('previous_owner_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    newOwnerId: uuid('new_owner_id')
      .references(() => users.id, { onDelete: 'set null' })
      .notNull(),
    assignedBy: uuid('assigned_by')
      .references(() => users.id, { onDelete: 'set null' })
      .notNull(),
    reason: text('reason'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_contact_assignments_contact').on(table.contactId),
    index('idx_contact_assignments_new_owner').on(table.newOwnerId),
  ]
);

export const suppressionList = pgTable(
  'suppression_list',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    value: varchar('value', { length: 255 }).notNull(), // E.164 phone or lowercased email
    channel: suppressionChannelEnum('channel').default('all').notNull(),
    reason: suppressionReasonEnum('reason').default('manual').notNull(),
    addedBy: uuid('added_by').references(() => users.id, { onDelete: 'set null' }),
    addedAt: timestamp('added_at', { withTimezone: true }).defaultNow().notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
  },
  (table) => [
    uniqueIndex('uniq_suppression_val_channel').on(table.value, table.channel),
    index('idx_suppression_value').on(table.value),
  ]
);

export const activityLog = pgTable(
  'activity_log',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    actorId: uuid('actor_id'),
    actorRole: varchar('actor_role', { length: 50 }),
    entityType: varchar('entity_type', { length: 50 }).notNull(), // contact, user, team, campaign, etc.
    entityId: varchar('entity_id', { length: 100 }),
    action: varchar('action', { length: 100 }).notNull(), // create, update, delete, call, message, import, export
    beforeData: jsonb('before_data'),
    afterData: jsonb('after_data'),
    source: varchar('source', { length: 50 }).default('ui').notNull(), // ui, api, webhook, job
    ipAddress: varchar('ip_address', { length: 45 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_activity_log_actor').on(table.actorId),
    index('idx_activity_log_entity').on(table.entityType, table.entityId),
    index('idx_activity_log_created_at').on(table.createdAt),
  ]
);

export const jobs = pgTable(
  'jobs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    type: varchar('type', { length: 100 }).notNull(),
    payload: jsonb('payload').notNull(),
    status: jobStatusEnum('status').default('pending').notNull(),
    progress: integer('progress').default(0).notNull(), // 0 to 100
    claimedBy: varchar('claimed_by', { length: 100 }),
    claimedAt: timestamp('claimed_at', { withTimezone: true }),
    leaseExpiresAt: timestamp('lease_expires_at', { withTimezone: true }),
    result: jsonb('result'),
    errorMessage: text('error_message'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_jobs_status_type').on(table.status, table.type),
    index('idx_jobs_lease').on(table.leaseExpiresAt),
  ]
);

export const integrationCredentials = pgTable('integration_credentials', {
  id: uuid('id').defaultRandom().primaryKey(),
  provider: varchar('provider', { length: 50 }).notNull().unique(), // ics, apollo
  encryptedPayload: text('encrypted_payload').notNull(),
  isValid: boolean('is_valid').default(false).notNull(),
  lastVerifiedAt: timestamp('last_verified_at', { withTimezone: true }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const systemSettings = pgTable('system_settings', {
  key: varchar('key', { length: 100 }).primaryKey(),
  value: jsonb('value').notNull(),
  description: text('description'),
  updatedBy: uuid('updated_by').references(() => users.id, { onDelete: 'set null' }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const webhookDeliveries = pgTable(
  'webhook_deliveries',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    provider: varchar('provider', { length: 50 }).notNull(),
    eventId: varchar('event_id', { length: 150 }).notNull(),
    payload: jsonb('payload').notNull(),
    status: varchar('status', { length: 50 }).default('received').notNull(),
    errorMessage: text('error_message'),
    receivedAt: timestamp('received_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('uniq_webhook_provider_event').on(table.provider, table.eventId),
    index('idx_webhook_received_at').on(table.receivedAt),
  ]
);

export const importBatchesRelations = relations(importBatches, ({ one }) => ({
  uploader: one(users, {
    fields: [importBatches.uploadedBy],
    references: [users.id],
  }),
}));

export const contactAssignmentsRelations = relations(contactAssignments, ({ one }) => ({
  contact: one(contacts, {
    fields: [contactAssignments.contactId],
    references: [contacts.id],
  }),
  previousOwner: one(users, {
    fields: [contactAssignments.previousOwnerId],
    references: [users.id],
  }),
  newOwner: one(users, {
    fields: [contactAssignments.newOwnerId],
    references: [users.id],
  }),
  assigner: one(users, {
    fields: [contactAssignments.assignedBy],
    references: [users.id],
  }),
}));

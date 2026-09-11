import {
  pgTable,
  uuid,
  varchar,
  text,
  boolean,
  timestamp,
  integer,
  pgEnum,
  index,
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';
import { users } from './users';
import { contacts } from './contacts';

export const callDirectionEnum = pgEnum('call_direction', ['inbound', 'outbound']);

export const callStatusEnum = pgEnum('call_status', [
  'connected',
  'no-answer',
  'busy',
  'switched-off',
  'invalid-number',
  'wrong-person',
  'call-back-later',
  'dnd',
]);

export const followUpStatusEnum = pgEnum('follow_up_status', [
  'pending',
  'done',
  'overdue',
  'cancelled',
  'rescheduled',
]);

export const followUpChannelEnum = pgEnum('follow_up_channel', [
  'call',
  'whatsapp',
  'sms',
  'email',
]);

export const dispositions = pgTable('dispositions', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: varchar('name', { length: 100 }).notNull().unique(),
  category: varchar('category', { length: 100 }).notNull(),
  isPositive: boolean('is_positive').default(false).notNull(),
  requiresFollowUp: boolean('requires_follow_up').default(false).notNull(),
  requiresNote: boolean('requires_note').default(false).notNull(),
  nextStage: varchar('next_stage', { length: 50 }),
  sortOrder: integer('sort_order').default(0).notNull(),
  active: boolean('active').default(true).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const followUps = pgTable(
  'follow_ups',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    contactId: uuid('contact_id')
      .references(() => contacts.id, { onDelete: 'cascade' })
      .notNull(),
    assignedTo: uuid('assigned_to')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    dueAt: timestamp('due_at', { withTimezone: true }).notNull(),
    channel: followUpChannelEnum('channel').default('call').notNull(),
    purpose: varchar('purpose', { length: 255 }).notNull(),
    notes: text('notes'),
    status: followUpStatusEnum('status').default('pending').notNull(),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    outcome: text('outcome'),
    rescheduleCount: integer('reschedule_count').default(0).notNull(),
    createdFromCallId: uuid('created_from_call_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_follow_ups_assigned_status_due').on(table.assignedTo, table.status, table.dueAt),
    index('idx_follow_ups_contact').on(table.contactId),
  ]
);

export const callLogs = pgTable(
  'call_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    contactId: uuid('contact_id')
      .references(() => contacts.id, { onDelete: 'cascade' })
      .notNull(),
    callerId: uuid('caller_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    direction: callDirectionEnum('direction').default('outbound').notNull(),
    providerCallId: varchar('provider_call_id', { length: 150 }),
    startedAt: timestamp('started_at', { withTimezone: true }).defaultNow().notNull(),
    answeredAt: timestamp('answered_at', { withTimezone: true }),
    endedAt: timestamp('ended_at', { withTimezone: true }),
    durationSeconds: integer('duration_seconds').default(0).notNull(),
    talkTimeSeconds: integer('talk_time_seconds').default(0).notNull(),
    status: callStatusEnum('status').default('connected').notNull(),
    connectedStatus: varchar('connected_status', { length: 50 }).default('not_connected'),
    timeSlot: varchar('time_slot', { length: 100 }),
    dispositionId: uuid('disposition_id').references(() => dispositions.id, {
      onDelete: 'restrict',
    }),
    subDisposition: varchar('sub_disposition', { length: 100 }),
    notes: text('notes'),
    recordingUrl: text('recording_url'),
    recordingDuration: integer('recording_duration'),
    sentiment: varchar('sentiment', { length: 20 }),
    followUpId: uuid('follow_up_id').references(() => followUps.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_call_logs_caller_created').on(table.callerId, table.createdAt),
    index('idx_call_logs_contact_created').on(table.contactId, table.createdAt),
    index('idx_call_logs_disposition').on(table.dispositionId),
  ]
);

export const dispositionsRelations = relations(dispositions, ({ many }) => ({
  callLogs: many(callLogs),
}));

export const callLogsRelations = relations(callLogs, ({ one }) => ({
  contact: one(contacts, {
    fields: [callLogs.contactId],
    references: [contacts.id],
  }),
  caller: one(users, {
    fields: [callLogs.callerId],
    references: [users.id],
  }),
  disposition: one(dispositions, {
    fields: [callLogs.dispositionId],
    references: [dispositions.id],
  }),
  followUp: one(followUps, {
    fields: [callLogs.followUpId],
    references: [followUps.id],
  }),
}));

export const followUpsRelations = relations(followUps, ({ one }) => ({
  contact: one(contacts, {
    fields: [followUps.contactId],
    references: [contacts.id],
  }),
  assignee: one(users, {
    fields: [followUps.assignedTo],
    references: [users.id],
  }),
}));

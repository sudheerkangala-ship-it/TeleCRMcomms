import {
  pgTable,
  uuid,
  varchar,
  text,
  boolean,
  timestamp,
  integer,
  numeric,
  jsonb,
  pgEnum,
  index,
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';
import { users } from './users';
import { contacts } from './contacts';

export const messageChannelEnum = pgEnum('message_channel', [
  'sms',
  'rcs',
  'whatsapp',
  'email',
  'voice_broadcast',
]);

export const messageDirectionEnum = pgEnum('message_direction', [
  'inbound',
  'outbound',
]);

export const messageStatusEnum = pgEnum('message_status', [
  'queued',
  'sent',
  'delivered',
  'read',
  'failed',
  'bounced',
  'rejected',
  'undelivered',
  'expired',
]);

export const templateApprovalStatusEnum = pgEnum('template_approval_status', [
  'draft',
  'pending_approval',
  'approved',
  'rejected',
]);

export const templates = pgTable(
  'templates',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    channel: messageChannelEnum('channel').notNull(),
    name: varchar('name', { length: 150 }).notNull(),
    category: varchar('category', { length: 100 }).notNull(),
    subject: varchar('subject', { length: 255 }), // email subject
    body: text('body').notNull(),
    variables: jsonb('variables').$type<Record<string, { type: string; required: boolean }>>().default({}),
    dltTemplateId: varchar('dlt_template_id', { length: 100 }),
    dltHeader: varchar('dlt_header', { length: 20 }),
    whatsappTemplateName: varchar('whatsapp_template_name', { length: 150 }),
    approvalStatus: templateApprovalStatusEnum('approval_status').default('draft').notNull(),
    language: varchar('language', { length: 10 }).default('en').notNull(),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    version: integer('version').default(1).notNull(),
    active: boolean('active').default(true).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_templates_channel_active').on(table.channel, table.active),
    index('idx_templates_dlt_template_id').on(table.dltTemplateId),
  ]
);

export const messages = pgTable(
  'messages',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    contactId: uuid('contact_id')
      .references(() => contacts.id, { onDelete: 'cascade' })
      .notNull(),
    channel: messageChannelEnum('channel').notNull(),
    direction: messageDirectionEnum('direction').default('outbound').notNull(),
    campaignId: uuid('campaign_id'),
    templateId: uuid('template_id').references(() => templates.id, { onDelete: 'set null' }),
    provider: varchar('provider', { length: 50 }).default('ics').notNull(),
    providerMessageId: varchar('provider_message_id', { length: 150 }),
    fromIdentity: varchar('from_identity', { length: 100 }),
    toAddress: varchar('to_address', { length: 255 }).notNull(),
    bodyRendered: text('body_rendered').notNull(),
    variables: jsonb('variables').$type<Record<string, string>>().default({}),
    status: messageStatusEnum('status').default('queued').notNull(),
    statusDetail: text('status_detail'),
    errorCode: varchar('error_code', { length: 50 }),
    errorMessage: text('error_message'),
    cost: numeric('cost', { precision: 10, scale: 4 }),
    queuedAt: timestamp('queued_at', { withTimezone: true }).defaultNow().notNull(),
    sentAt: timestamp('sent_at', { withTimezone: true }),
    deliveredAt: timestamp('delivered_at', { withTimezone: true }),
    readAt: timestamp('read_at', { withTimezone: true }),
    failedAt: timestamp('failed_at', { withTimezone: true }),
    clickedAt: timestamp('clicked_at', { withTimezone: true }),
    repliedAt: timestamp('replied_at', { withTimezone: true }),
    retryCount: integer('retry_count').default(0).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_messages_contact_created').on(table.contactId, table.createdAt),
    index('idx_messages_channel_status').on(table.channel, table.status),
    index('idx_messages_provider_msg_id').on(table.provider, table.providerMessageId),
    index('idx_messages_campaign').on(table.campaignId),
  ]
);

export const messageEvents = pgTable(
  'message_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    messageId: uuid('message_id')
      .references(() => messages.id, { onDelete: 'cascade' })
      .notNull(),
    eventType: varchar('event_type', { length: 50 }).notNull(),
    rawPayload: jsonb('raw_payload').notNull(),
    providerTimestamp: timestamp('provider_timestamp', { withTimezone: true }),
    receivedAt: timestamp('received_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_message_events_message_received').on(table.messageId, table.receivedAt),
  ]
);

export const templatesRelations = relations(templates, ({ one, many }) => ({
  creator: one(users, {
    fields: [templates.createdBy],
    references: [users.id],
  }),
  messages: many(messages),
}));

export const messagesRelations = relations(messages, ({ one, many }) => ({
  contact: one(contacts, {
    fields: [messages.contactId],
    references: [contacts.id],
  }),
  template: one(templates, {
    fields: [messages.templateId],
    references: [templates.id],
  }),
  events: many(messageEvents),
}));

export const messageEventsRelations = relations(messageEvents, ({ one }) => ({
  message: one(messages, {
    fields: [messageEvents.messageId],
    references: [messages.id],
  }),
}));

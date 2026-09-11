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
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';
import { users } from './users';
import { templates } from './messages';

export const campaignScheduleTypeEnum = pgEnum('campaign_schedule_type', [
  'immediate',
  'scheduled',
  'drip',
]);

export const campaignStatusEnum = pgEnum('campaign_status', [
  'draft',
  'pending_approval',
  'scheduled',
  'running',
  'paused',
  'completed',
  'cancelled',
  'failed',
]);

export const segments = pgTable('segments', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: varchar('name', { length: 150 }).notNull(),
  definition: jsonb('definition').$type<{
    combinator: 'and' | 'or';
    rules: Array<{
      field: string;
      operator: string;
      value: unknown;
    }>;
  }>().notNull(),
  isDynamic: boolean('is_dynamic').default(true).notNull(),
  cachedCount: integer('cached_count').default(0).notNull(),
  cachedAt: timestamp('cached_at', { withTimezone: true }),
  createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const campaigns = pgTable(
  'campaigns',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: varchar('name', { length: 150 }).notNull(),
    objective: text('objective'),
    channels: text('channels').array().notNull(),
    segmentId: uuid('segment_id').references(() => segments.id, { onDelete: 'restrict' }),
    templateId: uuid('template_id').references(() => templates.id, { onDelete: 'set null' }),
    scheduleType: campaignScheduleTypeEnum('schedule_type').default('immediate').notNull(),
    scheduledAt: timestamp('scheduled_at', { withTimezone: true }),
    throttlePerMinute: integer('throttle_per_minute').default(60).notNull(),
    status: campaignStatusEnum('status').default('draft').notNull(),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    approvedBy: uuid('approved_by').references(() => users.id, { onDelete: 'set null' }),
    stats: jsonb('stats')
      .$type<{
        totalTargeted: number;
        sent: number;
        delivered: number;
        read: number;
        failed: number;
        suppressed: number;
        replied: number;
        rfqsAttributed: number;
        registrationsAttributed: number;
      }>()
      .default({
        totalTargeted: 0,
        sent: 0,
        delivered: 0,
        read: 0,
        failed: 0,
        suppressed: 0,
        replied: 0,
        rfqsAttributed: 0,
        registrationsAttributed: 0,
      }),
    startedAt: timestamp('started_at', { withTimezone: true }),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_campaigns_status').on(table.status),
    index('idx_campaigns_created_by').on(table.createdBy),
  ]
);

export const segmentsRelations = relations(segments, ({ one, many }) => ({
  creator: one(users, {
    fields: [segments.createdBy],
    references: [users.id],
  }),
  campaigns: many(campaigns),
}));

export const campaignsRelations = relations(campaigns, ({ one }) => ({
  segment: one(segments, {
    fields: [campaigns.segmentId],
    references: [segments.id],
  }),
  template: one(templates, {
    fields: [campaigns.templateId],
    references: [templates.id],
  }),
  creator: one(users, {
    fields: [campaigns.createdBy],
    references: [users.id],
  }),
  approver: one(users, {
    fields: [campaigns.approvedBy],
    references: [users.id],
  }),
}));

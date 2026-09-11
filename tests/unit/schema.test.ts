import { describe, it, expect } from 'vitest';
import * as schema from '@/db/schema';
import { getTableColumns } from 'drizzle-orm';

describe('Drizzle Schema & Entity Integrity', () => {
  it('should export all 21 core tables', () => {
    const requiredTables = [
      'users',
      'teams',
      'companies',
      'contacts',
      'platformStatus',
      'dispositions',
      'callLogs',
      'followUps',
      'templates',
      'messages',
      'messageEvents',
      'segments',
      'campaigns',
      'importBatches',
      'contactAssignments',
      'suppressionList',
      'activityLog',
      'jobs',
      'integrationCredentials',
      'systemSettings',
      'webhookDeliveries',
    ];

    for (const table of requiredTables) {
      expect((schema as Record<string, unknown>)[table]).toBeDefined();
    }
  });

  it('contacts table should have all mandatory fields for 900k scale', () => {
    const columns = getTableColumns(schema.contacts);
    expect(columns.id).toBeDefined();
    expect(columns.primaryPhone).toBeDefined();
    expect(columns.primaryEmail).toBeDefined();
    expect(columns.contactType).toBeDefined();
    expect(columns.ownerId).toBeDefined();
    expect(columns.isDnd).toBeDefined();
    expect(columns.tags).toBeDefined();
    expect(columns.customFields).toBeDefined();
    expect(columns.deletedAt).toBeDefined();
  });

  it('platform_status table should hold reported state with verification fields', () => {
    const columns = getTableColumns(schema.platformStatus);
    expect(columns.contactId).toBeDefined();
    expect(columns.registeredAs).toBeDefined();
    expect(columns.hasRaisedRfq).toBeDefined();
    expect(columns.rfqCount).toBeDefined();
    expect(columns.interestLevel).toBeDefined();
    expect(columns.verifiedBy).toBeDefined();
    expect(columns.verifiedAt).toBeDefined();
  });

  it('activity_log table should be append-only with actor, action, diffs, and IP', () => {
    const columns = getTableColumns(schema.activityLog);
    expect(columns.id).toBeDefined();
    expect(columns.actorId).toBeDefined();
    expect(columns.actorRole).toBeDefined();
    expect(columns.entityType).toBeDefined();
    expect(columns.action).toBeDefined();
    expect(columns.beforeData).toBeDefined();
    expect(columns.afterData).toBeDefined();
    expect(columns.ipAddress).toBeDefined();
  });
});

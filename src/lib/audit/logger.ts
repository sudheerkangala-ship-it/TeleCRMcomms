import { db } from '../../db';
import { activityLog } from '../../db/schema';
import { headers } from 'next/headers';

export interface LogActivityParams {
  actorId?: string | null;
  actorRole?: string | null;
  entityType: 'user' | 'team' | 'contact' | 'call' | 'message' | 'campaign' | 'template' | 'setting' | 'import' | 'export';
  entityId?: string | null;
  action: 'create' | 'update' | 'delete' | 'assign' | 'unassign' | 'call_logged' | 'message_sent' | 'export_downloaded' | 'status_verified' | 'login';
  beforeData?: Record<string, unknown> | null;
  afterData?: Record<string, unknown> | null;
  source?: 'ui' | 'api' | 'webhook' | 'job';
  ipAddress?: string | null;
}

export async function logActivity(params: LogActivityParams): Promise<void> {
  try {
    let clientIp = params.ipAddress;
    if (!clientIp) {
      try {
        const headerList = await headers();
        clientIp =
          headerList.get('x-forwarded-for')?.split(',')[0] ||
          headerList.get('x-real-ip') ||
          '127.0.0.1';
      } catch {
        clientIp = '127.0.0.1';
      }
    }

    await db.insert(activityLog).values({
      actorId: params.actorId || null,
      actorRole: params.actorRole || null,
      entityType: params.entityType,
      entityId: params.entityId || null,
      action: params.action,
      beforeData: params.beforeData || null,
      afterData: params.afterData || null,
      source: params.source || 'ui',
      ipAddress: clientIp,
    });
  } catch (error) {
    // Audit log should not crash core user requests, but must be logged to error stream
    console.error('Failed to write to audit log:', error, params);
  }
}

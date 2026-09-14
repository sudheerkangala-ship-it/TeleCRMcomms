import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/db';
import { messages, messageEvents, suppressionList, contacts } from '@/db/schema';
import { eq } from 'drizzle-orm';

interface InboundWebhookPayload {
  messageId?: string;
  providerMessageId?: string;
  eventType: 'sent' | 'delivered' | 'read' | 'failed' | 'bounced' | 'opt_out';
  recipient?: string;
  channel?: 'sms' | 'whatsapp' | 'email';
  errorCode?: string;
  errorMessage?: string;
  timestamp?: string;
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ provider: string }> }
) {
  const { provider } = await params;

  try {
    const rawBody: any = await request.json();

    if (!rawBody) {
      return NextResponse.json(
        { error: 'Malformed webhook: payload is required' },
        { status: 400 }
      );
    }

    // Normalize event type across ICS and Apollo webhook formats
    const eventTypeRaw = String(rawBody.eventType || rawBody.event || rawBody.type || '').toLowerCase();
    let normalizedEventType: 'sent' | 'delivered' | 'read' | 'failed' | 'bounced' | 'opt_out' = 'delivered';

    if (eventTypeRaw === 'email_opened' || eventTypeRaw === 'opened' || eventTypeRaw === 'read') {
      normalizedEventType = 'read';
    } else if (eventTypeRaw === 'email_replied' || eventTypeRaw === 'replied') {
      normalizedEventType = 'read';
    } else if (eventTypeRaw === 'email_bounced' || eventTypeRaw === 'bounced') {
      normalizedEventType = 'bounced';
    } else if (eventTypeRaw === 'unsubscribed' || eventTypeRaw === 'opt_out' || eventTypeRaw === 'complaint') {
      normalizedEventType = 'opt_out';
    } else if (eventTypeRaw === 'email_delivered' || eventTypeRaw === 'delivered') {
      normalizedEventType = 'delivered';
    } else if (eventTypeRaw === 'email_sent' || eventTypeRaw === 'sent') {
      normalizedEventType = 'sent';
    } else if (eventTypeRaw === 'failed' || eventTypeRaw === 'dropped') {
      normalizedEventType = 'failed';
    }

    const providerMessageId =
      rawBody.providerMessageId || rawBody.emailer_message_id || rawBody.message_id || rawBody.id;
    const recipient =
      rawBody.recipient || rawBody.contact_email || rawBody.to_email || rawBody.to || rawBody.email;
    const channel = rawBody.channel || (provider === 'apollo' ? 'email' : undefined);

    const eventId = rawBody.event_id || crypto.randomUUID();
    const eventTime = rawBody.timestamp ? new Date(rawBody.timestamp) : new Date();

    // 1. Locate corresponding message record
    let targetMessageId = rawBody.messageId;

    if (!targetMessageId && providerMessageId) {
      try {
        const found = await db
          .select({ id: messages.id, contactId: messages.contactId })
          .from(messages)
          .where(eq(messages.providerMessageId, providerMessageId))
          .limit(1);

        if (found.length > 0) {
          targetMessageId = found[0].id;
        }
      } catch (err) {
        console.warn('DB lookup failed in webhook:', err);
      }
    }

    // 2. Update Message Status
    if (targetMessageId) {
      try {
        const updateFields: Record<string, unknown> = {};

        if (normalizedEventType === 'delivered') {
          updateFields.status = 'delivered';
          updateFields.deliveredAt = eventTime;
        } else if (normalizedEventType === 'read') {
          updateFields.status = 'read';
          updateFields.readAt = eventTime;
          if (eventTypeRaw.includes('reply')) {
            updateFields.repliedAt = eventTime;
          }
        } else if (normalizedEventType === 'failed' || normalizedEventType === 'bounced') {
          updateFields.status = normalizedEventType === 'bounced' ? 'bounced' : 'failed';
          updateFields.failedAt = eventTime;
          updateFields.errorCode = rawBody.errorCode || (normalizedEventType === 'bounced' ? 'EMAIL_BOUNCE' : 'DELIVERY_FAILURE');
          updateFields.errorMessage = rawBody.errorMessage || 'Apollo/Carrier reported delivery failure';
        }

        if (Object.keys(updateFields).length > 0) {
          await db
            .update(messages)
            .set(updateFields)
            .where(eq(messages.id, targetMessageId));
        }

        // 3. Log event into message_events
        await db.insert(messageEvents).values({
          id: eventId,
          messageId: targetMessageId,
          eventType: eventTypeRaw || normalizedEventType,
          rawPayload: rawBody,
          providerTimestamp: eventTime,
          receivedAt: new Date(),
        });
      } catch (err) {
        console.warn('DB update in webhook failed (mock mode safe):', err);
      }
    }

    // 4. Automated Hard-Bounce or Opt-out Suppression Registration
    if (
      (normalizedEventType === 'bounced' || normalizedEventType === 'opt_out') &&
      recipient
    ) {
      try {
        const reason = normalizedEventType === 'bounced' ? 'bounce_hard' : 'user_opt_out';
        const suppressedChannel = channel || (recipient.includes('@') ? 'email' : 'all');
        await db
          .insert(suppressionList)
          .values({
            id: crypto.randomUUID(),
            value: recipient.trim().toLowerCase(),
            channel: suppressedChannel as any,
            reason,
            addedAt: new Date(),
          })
          .onConflictDoNothing();

        // Mark contact DND if email or phone matches
        if (recipient.includes('@')) {
          await db
            .update(contacts)
            .set({ isDnd: true })
            .where(eq(contacts.primaryEmail, recipient.trim()));
        } else {
          await db
            .update(contacts)
            .set({ isDnd: true })
            .where(eq(contacts.primaryPhone, recipient.trim()));
        }
      } catch (err) {
        console.warn('Auto suppression in webhook failed:', err);
      }
    }

    return NextResponse.json({
      received: true,
      provider,
      eventId,
      status: 'processed',
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unknown webhook error';
    return NextResponse.json(
      { error: 'Webhook processing failed', details: msg },
      { status: 500 }
    );
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ provider: string }> }
) {
  const { provider } = await params;
  return NextResponse.json({
    status: 'healthy',
    provider,
    endpoint: `/api/webhooks/${provider}`,
    acceptedEvents: ['sent', 'delivered', 'read', 'failed', 'bounced', 'opt_out'],
  });
}

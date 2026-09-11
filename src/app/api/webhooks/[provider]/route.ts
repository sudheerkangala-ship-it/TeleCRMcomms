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
    const body: InboundWebhookPayload = await request.json();

    if (!body || !body.eventType) {
      return NextResponse.json(
        { error: 'Malformed webhook: eventType is required' },
        { status: 400 }
      );
    }

    const eventId = crypto.randomUUID();
    const eventTime = body.timestamp ? new Date(body.timestamp) : new Date();

    // 1. Locate corresponding message record
    let targetMessageId = body.messageId;

    if (!targetMessageId && body.providerMessageId) {
      try {
        const found = await db
          .select({ id: messages.id, contactId: messages.contactId })
          .from(messages)
          .where(eq(messages.providerMessageId, body.providerMessageId))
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

        if (body.eventType === 'delivered') {
          updateFields.status = 'delivered';
          updateFields.deliveredAt = eventTime;
        } else if (body.eventType === 'read') {
          updateFields.status = 'read';
          updateFields.readAt = eventTime;
        } else if (body.eventType === 'failed' || body.eventType === 'bounced') {
          updateFields.status = body.eventType === 'bounced' ? 'bounced' : 'failed';
          updateFields.failedAt = eventTime;
          updateFields.errorCode = body.errorCode || 'DELIVERY_FAILURE';
          updateFields.errorMessage = body.errorMessage || 'Carrier reported failure';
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
          eventType: body.eventType,
          rawPayload: body as any,
          providerTimestamp: eventTime,
          receivedAt: new Date(),
        });
      } catch (err) {
        console.warn('DB update in webhook failed (mock mode safe):', err);
      }
    }

    // 4. Automated Hard-Bounce or Opt-out Suppression Registration
    if (
      (body.eventType === 'bounced' || body.eventType === 'opt_out') &&
      body.recipient
    ) {
      try {
        const reason = body.eventType === 'bounced' ? 'bounce_hard' : 'user_opt_out';
        await db
          .insert(suppressionList)
          .values({
            id: crypto.randomUUID(),
            value: body.recipient.trim(),
            channel: body.channel || 'all',
            reason,
            addedAt: new Date(),
          })
          .onConflictDoNothing();

        // Update contact isDnd if phone
        await db
          .update(contacts)
          .set({ isDnd: true })
          .where(eq(contacts.primaryPhone, body.recipient.trim()));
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

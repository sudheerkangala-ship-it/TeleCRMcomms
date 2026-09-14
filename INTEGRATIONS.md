# INTEGRATIONS.md — External Provider Specifications & Assumptions

Reach uses an extensible **Channel-Adapter Pattern** (`ChannelAdapter`) to isolate external vendor APIs from core business logic. All credentials are encrypted at rest in the `integration_credentials` table.

```typescript
export interface ChannelAdapter<TSendPayload, TSendResult> {
  send(payload: TSendPayload): Promise<TSendResult>;
  getStatus(providerMessageId: string): Promise<MessageStatusResult>;
  handleWebhook(rawPayload: unknown, signature?: string): Promise<WebhookEventResult>;
  validateCredentials(): Promise<boolean>;
}
```

---

## 1. ICS — Voice, SMS, and WhatsApp (Primary Provider)

ICS is the primary telecommunications provider for outbound calling, SMS notifications, and WhatsApp Business API.

### Current Implementation State: **MOCK ADAPTER**
> `ASSUMPTION: ICS_API_DOCS_PENDING`
> Until real ICS documentation and endpoint specifications are provided, all ICS operations execute against `src/lib/integrations/ics/mock-adapter.ts`. The mock produces deterministic call IDs, simulates ringing/connected/ended callbacks, and validates E.164 numbers.

### Documented Assumptions & Contracts

#### 1.1 Outbound Click-to-Call (Voice)
- **ASSUMPTION: Endpoint URL**: `POST {ICS_API_BASE_URL}/voice/click-to-call`
- **ASSUMPTION: Authentication**: Bearer token via `Authorization: Bearer {ICS_AUTH_TOKEN}`
- **Expected Request Payload**:
  ```json
  {
    "agent_phone": "+919820011223",
    "customer_phone": "+919876543210",
    "caller_id": "PRCUEV",
    "custom_call_ref": "call_log_uuid"
  }
  ```
- **Expected Response**:
  ```json
  {
    "status": "initiated",
    "call_id": "ics_call_893274921",
    "channel": "voice",
    "initiated_at": "2026-09-09T18:30:00Z"
  }
  ```
- **ASSUMPTION: Call Recordings**: Audio recordings are made available at a signed HTTPS URL (`recording_url`) within the call completion webhook callback. If ICS requires authentication to fetch recordings, Reach will stream and persist the MP3 into a Supabase Storage bucket (`call-recordings`).

#### 1.2 DLT-Registered SMS
- **ASSUMPTION: Endpoint URL**: `POST {ICS_API_BASE_URL}/sms/send`
- **India Telecom DLT Fields**:
  - `pe_id`: Registered Principal Entity ID (e.g., `1701159820000012345`)
  - `sender_header`: Approved 6-character Alpha Header (e.g., `PRCUEV`)
  - `template_id`: DLT approved Template ID registered on the telemarketer portal
- **Expected Request Payload**:
  ```json
  {
    "to": "+919876543210",
    "sender": "PRCUEV",
    "pe_id": "1701159820000012345",
    "template_id": "1207161829000054321",
    "message": "Dear Rahul, your Procucev RFQ #4921 is now live. Login to view quotes.",
    "callback_url": "https://reach.procucev.com/api/webhooks/ics"
  }
  ```

#### 1.3 WhatsApp Business Messaging
- **ASSUMPTION: Endpoint URL**: `POST {ICS_API_BASE_URL}/whatsapp/messages`
- **Pre-approved Templates**: Used for business-initiated conversations outside the 24-hour service window.
- **Session Messaging**: Free-form text permitted only when an inbound reply from the customer was received within the preceding 24 hours.

---

## 2. Apollo.io — B2B Intelligence, Outbound Email & Sequence Mirroring

Reach uses Apollo.io as its external B2B corporate intelligence and outbound email engine.

### Current Implementation State: **DUAL-MODE ADAPTER (LIVE + DEV SIMULATOR)**
> Apollo operations execute via `src/lib/integrations/apollo/adapter.ts`.
> When `APOLLO_API_KEY` is set to a live key, real requests execute against `https://api.apollo.io/v1`.
> When the key is unset or set to `mock-apollo-key`, the high-fidelity deterministic simulator handles enrichment, mailboxes, 1-to-1 dispatch, and sequence pushes.

### Documented Capabilities & Contracts

#### 2.1 Direct 1-to-1 Email Dispatch
- **Endpoint**: `POST https://api.apollo.io/v1/emailer_messages`
- **Authentication**: `X-Api-Key: {APOLLO_API_KEY}`
- **Sender Mailbox**: Connected mailboxes queried via `/emailer_accounts` (defaults to `outreach@procucev.com`).
- **Pre-flight Enforcement**: Pre-dispatch suppression checks against `suppression_list` (channel `email` or `all`) and `is_dnd` flag.

#### 2.2 Sequence Enrolment (Outbound from Reach)
- **Endpoint**: `POST https://api.apollo.io/v1/emailer_campaigns/{sequence_id}/add_contact_ids`
- **Pre-flight Enforcement**: Any contact present on `suppression_list` or without a valid email address is strictly filtered out prior to pushing contact IDs.
- **Audit Logging**: Every sequence push is recorded in `activity_log` with targeted contact IDs and segment metrics.

#### 2.3 Webhook Telemetry & Auto-Suppression (Inbound to Reach)
- **Webhook Endpoint**: `POST /api/webhooks/apollo`
- **Event Ingestion**: `email_opened`, `email_clicked`, `email_replied`, `email_bounced`, `unsubscribed`.
- **Auto-Suppression**: Hard bounces and unsubscribes are immediately written to `suppression_list` with `reason = 'bounce_hard'` or `'user_opt_out'`.


---

## 3. Generic Webhook Receiver

- **Endpoint Route**: `/api/webhooks/[provider]` (e.g. `/api/webhooks/ics`, `/api/webhooks/apollo`)
- **Idempotency & Replay Prevention**:
  - Every incoming payload is hashed or checked against `provider_event_id` in `webhook_deliveries`.
  - If a webhook with identical `(provider, event_id)` has already been processed, the receiver returns HTTP `200 OK` immediately without duplicate writes.
- **Append-Only Event Store**:
  - Raw JSON payloads are logged verbatim to `message_events` before asynchronous state resolution.
  - Message state precedence: `Replied > Clicked > Read > Delivered > Sent > Queued` (with terminal states `Failed / Bounced / Undelivered` taking overriding error priority).

---

## 4. Files to Update When Real Credentials Are Provided

When live documentation and API keys are received, update the following files without touching application logic:

| Provider | Environment Variables (`.env.local`) | Adapter Implementation File |
|---|---|---|
| **ICS Voice / SMS / WA** | `ICS_API_BASE_URL`, `ICS_AUTH_TOKEN`, `ICS_WEBHOOK_SECRET`, `ICS_DLT_PEID`, `ICS_DLT_SENDER_HEADER` | `src/lib/integrations/ics/adapter.ts` |
| **Apollo.io** | `APOLLO_API_KEY`, `APOLLO_WEBHOOK_SECRET` | `src/lib/integrations/apollo/adapter.ts` |
| **Storage / Recordings** | `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | `src/lib/storage/recordings.ts` |
| **DLT Templates** | Dispositions and templates via Admin UI or seed script | `src/db/seed/seed-foundation.ts` |

import { describe, it, expect } from 'vitest';
import { apolloAdapter } from '@/lib/integrations/apollo/adapter';
import { multiChannelDispatcher } from '@/lib/integrations/messaging/adapter';

describe('Apollo.io Email Enablement Engine', () => {
  describe('Direct 1-to-1 Outbound Email Dispatch', () => {
    it('should successfully dispatch email with simulated provider ID and sender identity', async () => {
      const result = await apolloAdapter.sendDirectEmail({
        to: 'buyer@industrial-steel.in',
        subject: 'RFQ Quotation #4921 — Procucev Marketplace',
        body: 'Dear Rahul, please review your structural steel quote.',
      });

      expect(result.success).toBe(true);
      expect(result.status).toBe('sent');
      expect(result.providerMessageId).toMatch(/^apollo_eml_/);
      expect(result.fromEmail).toBe('outreach@procucev.com');
    });

    it('should reject dispatch when destination email is malformed', async () => {
      const result = await apolloAdapter.sendDirectEmail({
        to: 'invalid-email-address',
        subject: 'Valid Subject',
        body: 'Valid Body',
      });

      expect(result.success).toBe(false);
      expect(result.status).toBe('failed');
      expect(result.error).toContain('Invalid recipient');
    });

    it('should reject dispatch when subject line is empty', async () => {
      const result = await apolloAdapter.sendDirectEmail({
        to: 'procurement@valid-firm.in',
        subject: '   ',
        body: 'Valid Body',
      });

      expect(result.success).toBe(false);
      expect(result.status).toBe('failed');
      expect(result.error).toContain('subject cannot be empty');
    });
  });

  describe('Apollo Mailboxes & Sequence Configuration', () => {
    it('should retrieve connected mailboxes with quota and sender addresses', async () => {
      const mailboxes = await apolloAdapter.getMailboxes();

      expect(mailboxes.length).toBeGreaterThanOrEqual(1);
      expect(mailboxes[0].email).toBe('outreach@procucev.com');
      expect(mailboxes[0].isConnected).toBe(true);
      expect(mailboxes[0].dailySendQuota).toBeGreaterThan(0);
      expect(mailboxes[0].sendsRemainingToday).toBeGreaterThan(0);
    });

    it('should retrieve active B2B outreach drip sequences with step counts', async () => {
      const sequences = await apolloAdapter.getSequences();

      expect(sequences.length).toBeGreaterThanOrEqual(3);
      const steelSeq = sequences.find((s) => s.id === 'seq_cold_steel_onboarding');
      expect(steelSeq).toBeDefined();
      expect(steelSeq?.active).toBe(true);
      expect(steelSeq?.numSteps).toBe(3);
      expect(steelSeq?.openRate).toBeGreaterThan(0);
    });

    it('should add contacts to Apollo sequence successfully', async () => {
      const result = await apolloAdapter.addContactsToSequence(
        'seq_cold_steel_onboarding',
        ['contact-uuid-1', 'contact-uuid-2'],
        [
          { email: 'buyer1@steel.in', firstName: 'Amit' },
          { email: 'buyer2@steel.in', firstName: 'Rajesh' },
        ]
      );

      expect(result.success).toBe(true);
      expect(result.sequenceId).toBe('seq_cold_steel_onboarding');
      expect(result.contactsAdded).toBe(2);
      expect(result.contactsSkipped).toBe(0);
    });

    it('should verify connection health and report operational parameters', async () => {
      const health = await apolloAdapter.verifyConnection();

      expect(health.connected).toBe(true);
      expect(['live', 'simulator']).toContain(health.mode);
      expect(health.mailboxesCount).toBeGreaterThanOrEqual(1);
      expect(health.webhookUrl).toContain('/api/webhooks/apollo');
      expect(health.rateLimitPerMin).toBeGreaterThan(0);
    });
  });

  describe('Multi-Channel Dispatcher Email Routing', () => {
    it('should route channel: email through Apollo adapter seamlessly', async () => {
      const res = await multiChannelDispatcher.dispatch({
        channel: 'email',
        toAddress: 'head.procure@mahindra-vendor.in',
        subject: 'Supply Chain Invitation',
        body: 'We invite you to participate in Q3 steel sourcing.',
      });

      expect(res.success).toBe(true);
      expect(res.status).toBe('sent');
      expect(res.providerMessageId).toMatch(/^apollo_eml_/);
    });

    it('should block email dispatch if destination is marked as DND suppressed', async () => {
      const res = await multiChannelDispatcher.dispatch({
        channel: 'email',
        toAddress: 'optout@blacklisted-domain.in',
        subject: 'Ignored Subject',
        body: 'Ignored Body',
        isDndSuppressed: true,
      });

      expect(res.success).toBe(false);
      expect(res.status).toBe('rejected');
      expect(res.isSuppressed).toBe(true);
      expect(res.error).toContain('DND Suppression Registry');
    });
  });
});

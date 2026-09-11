import { describe, it, expect } from 'vitest';
import {
  calculateCampaignPacing,
  calculateNextDripExecution,
  evaluateDripProgression,
  DripStep,
} from '@/lib/campaigns/drip-engine';
import { apolloAdapter } from '@/lib/integrations/apollo/adapter';

describe('Campaigns & Apollo.io Enrichment Engine', () => {
  describe('Campaign Pacing & Throttle Math', () => {
    it('should calculate duration in minutes for fast paced campaigns', () => {
      const pacing = calculateCampaignPacing(1200, 120);
      expect(pacing.durationMinutes).toBe(10);
      expect(pacing.completionEstimate).toBe('10 minutes');
    });

    it('should calculate duration in hours for large scale broadcasts', () => {
      const pacing = calculateCampaignPacing(4800, 60);
      expect(pacing.durationMinutes).toBe(80);
      expect(pacing.durationHours).toBe(1.3);
      expect(pacing.completionEstimate).toBe('1.3 hours');
    });

    it('should guard against zero or negative throttle', () => {
      const pacing = calculateCampaignPacing(100, 0);
      expect(pacing.durationMinutes).toBe(100);
    });
  });

  describe('Drip Sequence Evaluation & Scheduling', () => {
    const fixedNow = new Date('2026-09-10T10:00:00.000Z');

    it('should advance execution time by specified delay hours', () => {
      const nextTime = calculateNextDripExecution(fixedNow, 2);
      expect(nextTime.toISOString()).toBe('2026-09-10T12:00:00.000Z');

      const nextDay = calculateNextDripExecution(fixedNow, 24);
      expect(nextDay.toISOString()).toBe('2026-09-11T10:00:00.000Z');
    });

    it('should evaluate unconditional step as always advancing', () => {
      const step: DripStep = {
        stepNumber: 1,
        channel: 'call',
        title: 'Initial Outbound Call',
        delayHours: 0,
        condition: 'always',
      };

      const result = evaluateDripProgression(step, 'no_answer');
      expect(result.shouldAdvance).toBe(true);
    });

    it('should advance if_unreached condition only when lead was not reached', () => {
      const step: DripStep = {
        stepNumber: 2,
        channel: 'whatsapp',
        title: 'WhatsApp Catalog Fallback',
        delayHours: 2,
        condition: 'if_unreached',
      };

      // Unreached outcomes -> Should advance
      expect(evaluateDripProgression(step, 'no_answer').shouldAdvance).toBe(true);
      expect(evaluateDripProgression(step, 'busy').shouldAdvance).toBe(true);
      expect(evaluateDripProgression(step, 'switch_off').shouldAdvance).toBe(true);

      // Reached outcome -> Should NOT advance
      expect(evaluateDripProgression(step, 'connected').shouldAdvance).toBe(false);
      expect(evaluateDripProgression(step, 'interested').shouldAdvance).toBe(false);
    });

    it('should advance if_no_reply condition only when no response was received', () => {
      const step: DripStep = {
        stepNumber: 3,
        channel: 'sms',
        title: 'SMS Callback Nudge',
        delayHours: 24,
        condition: 'if_no_reply',
      };

      expect(evaluateDripProgression(step, 'delivered').shouldAdvance).toBe(true);
      expect(evaluateDripProgression(step, 'read').shouldAdvance).toBe(true);
      expect(evaluateDripProgression(step, 'replied').shouldAdvance).toBe(false);
    });

    it('should advance if_positive condition only when interest was confirmed', () => {
      const step: DripStep = {
        stepNumber: 4,
        channel: 'call',
        title: 'Senior Vendor Onboarding Callback',
        delayHours: 72,
        condition: 'if_positive',
      };

      expect(evaluateDripProgression(step, 'interested').shouldAdvance).toBe(true);
      expect(evaluateDripProgression(step, 'quote_requested').shouldAdvance).toBe(true);
      expect(evaluateDripProgression(step, 'not_interested').shouldAdvance).toBe(false);
    });
  });

  describe('Apollo.io B2B Enrichment Connector', () => {
    it('should return matched corporate details in simulator mode', async () => {
      const result = await apolloAdapter.enrichContact({
        contactId: 'c-test-99',
        fullName: 'Vikram Patel',
        companyName: 'Gujarat Polymers LLP',
      });

      expect(result.success).toBe(true);
      expect(result.matchFound).toBe(true);
      expect(result.matchScore).toBeGreaterThanOrEqual(90);
      expect(result.enrichedData).toBeDefined();
      expect(result.enrichedData?.email).toContain('vikram.patel@');
      expect(result.enrichedData?.title).toContain('Procurement');
      expect(result.enrichedData?.directPhone).toContain('+91');
    });

    it('should return account credit quota and rate limit status', async () => {
      const quota = await apolloAdapter.getQuotaStatus();

      expect(quota.creditsRemaining).toBeGreaterThan(0);
      expect(quota.creditsTotal).toBe(10000);
      expect(quota.rateLimitPerMin).toBe(120);
      expect(quota.planName).toContain('Enterprise');
    });
  });
});

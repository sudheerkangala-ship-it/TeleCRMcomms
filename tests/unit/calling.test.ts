import { describe, it, expect } from 'vitest';
import {
  validateCallSubmission,
  calculateFollowUpSla,
  formatCallDuration,
  DispositionRule,
} from '@/lib/calling/rules';
import { icsVoice } from '@/lib/integrations/ics/adapter';

describe('Calling Operations & Voice Business Rules', () => {
  describe('Call Disposition Validation', () => {
    const neutralDisp: DispositionRule = {
      id: 'disp-neutral',
      name: 'Busy / Call Later',
      category: 'neutral',
      requiresNote: false,
      requiresFollowUp: false,
    };

    const noteRequiredDisp: DispositionRule = {
      id: 'disp-note',
      name: 'Wrong Number / Gatekeeper',
      category: 'negative',
      requiresNote: true,
      requiresFollowUp: false,
    };

    const positiveDisp: DispositionRule = {
      id: 'disp-positive',
      name: 'Interested / Demo Scheduled',
      category: 'positive',
      requiresNote: true,
      requiresFollowUp: true,
      isPositive: true,
    };

    it('should reject call submission if disposition is missing', () => {
      const result = validateCallSubmission({
        contactId: 'c-1',
        dispositionId: '',
      });

      expect(result.valid).toBe(false);
      expect(result.error).toContain('Call cannot be closed without selecting a disposition');
    });

    it('should accept valid call submission with standard disposition', () => {
      const result = validateCallSubmission(
        {
          contactId: 'c-1',
          dispositionId: neutralDisp.id,
          talkTimeSeconds: 45,
        },
        neutralDisp
      );

      expect(result.valid).toBe(true);
      expect(result.error).toBeUndefined();
    });

    it('should reject submission when notes are required but missing or too short', () => {
      const emptyNotesResult = validateCallSubmission(
        {
          contactId: 'c-1',
          dispositionId: noteRequiredDisp.id,
          notes: '',
        },
        noteRequiredDisp
      );

      expect(emptyNotesResult.valid).toBe(false);
      expect(emptyNotesResult.error).toContain('Notes are required');

      const shortNotesResult = validateCallSubmission(
        {
          contactId: 'c-1',
          dispositionId: noteRequiredDisp.id,
          notes: 'no',
        },
        noteRequiredDisp
      );

      expect(shortNotesResult.valid).toBe(false);
    });

    it('should accept submission when notes requirement is satisfied', () => {
      const result = validateCallSubmission(
        {
          contactId: 'c-1',
          dispositionId: noteRequiredDisp.id,
          notes: 'Gatekeeper refused transfer to purchase head.',
        },
        noteRequiredDisp
      );

      expect(result.valid).toBe(true);
    });

    it('should reject positive disposition when required follow-up is missing', () => {
      const result = validateCallSubmission(
        {
          contactId: 'c-1',
          dispositionId: positiveDisp.id,
          notes: 'Spoke with CFO, highly interested in steel supplier onboarding.',
        },
        positiveDisp
      );

      expect(result.valid).toBe(false);
      expect(result.error).toContain('A follow-up must be scheduled');
    });

    it('should accept positive disposition when both notes and follow-up are supplied', () => {
      const result = validateCallSubmission(
        {
          contactId: 'c-1',
          dispositionId: positiveDisp.id,
          notes: 'Spoke with CFO, scheduled product demo walkthrough.',
          followUp: {
            dueAt: new Date(Date.now() + 86400000).toISOString(),
            channel: 'call',
            purpose: 'Product Demo & Proposal Review',
          },
        },
        positiveDisp
      );

      expect(result.valid).toBe(true);
    });
  });

  describe('Follow-up SLA & Escalation Engine', () => {
    const fixedNow = new Date('2026-09-10T12:00:00.000Z');

    it('should mark future follow-ups as not overdue and not escalated', () => {
      const futureDue = new Date('2026-09-10T15:00:00.000Z'); // 3 hours in future
      const sla = calculateFollowUpSla(futureDue, 0, fixedNow);

      expect(sla.isOverdue).toBe(false);
      expect(sla.overdueHours).toBe(0);
      expect(sla.isEscalated).toBe(false);
      expect(sla.isExcessiveReschedule).toBe(false);
    });

    it('should mark overdue follow-ups under 4 hours as overdue but NOT escalated', () => {
      const overdue2Hours = new Date('2026-09-10T10:00:00.000Z'); // 2 hours overdue
      const sla = calculateFollowUpSla(overdue2Hours, 1, fixedNow);

      expect(sla.isOverdue).toBe(true);
      expect(sla.overdueHours).toBe(2.0);
      expect(sla.isEscalated).toBe(false);
    });

    it('should trigger Team Lead escalation when follow-up is overdue by 4 or more hours', () => {
      const overdue5Hours = new Date('2026-09-10T07:00:00.000Z'); // 5 hours overdue
      const sla = calculateFollowUpSla(overdue5Hours, 2, fixedNow);

      expect(sla.isOverdue).toBe(true);
      expect(sla.overdueHours).toBe(5.0);
      expect(sla.isEscalated).toBe(true);
    });

    it('should flag excessive rescheduling when reschedule count is 3 or more', () => {
      const normalReschedule = calculateFollowUpSla(fixedNow, 2, fixedNow);
      expect(normalReschedule.isExcessiveReschedule).toBe(false);

      const excessiveReschedule = calculateFollowUpSla(fixedNow, 3, fixedNow);
      expect(excessiveReschedule.isExcessiveReschedule).toBe(true);

      const highReschedule = calculateFollowUpSla(fixedNow, 5, fixedNow);
      expect(highReschedule.isExcessiveReschedule).toBe(true);
    });
  });

  describe('Call Duration Formatter', () => {
    it('should format seconds into MM:SS correctly', () => {
      expect(formatCallDuration(0)).toBe('00:00');
      expect(formatCallDuration(9)).toBe('00:09');
      expect(formatCallDuration(45)).toBe('00:45');
      expect(formatCallDuration(142)).toBe('02:22');
      expect(formatCallDuration(599)).toBe('09:59');
    });

    it('should format durations over an hour into HH:MM:SS', () => {
      expect(formatCallDuration(3600)).toBe('01:00:00');
      expect(formatCallDuration(3665)).toBe('01:01:05');
    });
  });

  describe('ICS Telephony Voice Adapter', () => {
    it('should initiate call and return providerCallId in mock simulator mode', async () => {
      const result = await icsVoice.initiateCall({
        agentPhone: '+919820011111',
        customerPhone: '+919820022222',
        contactId: 'contact-test-123',
      });

      expect(result.success).toBe(true);
      expect(result.providerCallId).toBeDefined();
      expect(result.providerCallId).toContain('ics_call_');
      expect(result.status).toBe('ringing');
    });
  });
});

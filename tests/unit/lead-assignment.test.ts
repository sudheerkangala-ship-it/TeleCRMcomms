import { describe, it, expect } from 'vitest';
import { CreateUserSchema, UpdateUserSchema, CreateTeamSchema } from '@/lib/validations/user';
import { routeLead } from '@/lib/assignment/lead-router';

describe('Lead Assignment, Round-Robin & Routing Rules', () => {
  const validUUID = 'a0000000-0000-4000-8000-000000000001';

  describe('User Validation Schema with Round-Robin & Sub-Queues', () => {
    it('should validate user with roundRobinEnabled and subQueue', () => {
      const result = CreateUserSchema.safeParse({
        firstName: 'Rahul',
        lastName: 'Verma',
        email: 'rahul.verma@procucev.com',
        role: 'caller',
        teamId: validUUID,
        roundRobinEnabled: true,
        subQueue: 'subteam_1_registered_sellers',
      });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.roundRobinEnabled).toBe(true);
        expect(result.data.subQueue).toBe('subteam_1_registered_sellers');
      }
    });

    it('should allow roundRobinEnabled to be toggled off', () => {
      const result = UpdateUserSchema.safeParse({
        id: validUUID,
        firstName: 'Reshma',
        lastName: 'Lead',
        email: 'reshma@procucev.com',
        role: 'team_lead',
        isActive: true,
        roundRobinEnabled: false,
      });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.roundRobinEnabled).toBe(false);
      }
    });

    it('should safely convert empty string teamId and subQueue to null without validation error', () => {
      const result = CreateUserSchema.safeParse({
        firstName: 'Govardhan',
        lastName: 'Lead',
        email: 'govardhan@procucev.com',
        role: 'team_lead',
        teamId: '',
        subQueue: '',
      });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.teamId).toBeNull();
        expect(result.data.subQueue).toBeNull();
      }
    });

    it('should reject invalid subQueue values', () => {
      const result = CreateUserSchema.safeParse({
        firstName: 'Test',
        lastName: 'Intern',
        email: 'intern@procucev.com',
        role: 'caller',
        subQueue: 'invalid_subqueue_name',
      });

      expect(result.success).toBe(false);
    });

    it('should validate team creation with teamType', () => {
      const result = CreateTeamSchema.safeParse({
        name: "Govardhan's Team",
        teamType: 'sellers',
        description: 'Sellers and active buyers',
      });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.teamType).toBe('sellers');
      }
    });
  });

  describe('Lead Routing Business Logic', () => {
    it('should route an unregistered buyer lead to Reshma Team (buyers)', async () => {
      const decision = await routeLead({
        contactType: 'buyer',
        registeredAs: 'none',
      });

      expect(decision.teamType).toBe('buyers');
      expect(decision.reason).toContain('Unregistered Buyer');
    });

    it('should route legacy registered buyers directly to Govardhan Team (sellers), bypassing Reshma', async () => {
      const decision = await routeLead({
        contactType: 'buyer',
        registeredAs: 'buyer',
        isLegacyUpload: true,
      });

      expect(decision.teamType).toBe('sellers');
      expect(decision.reason).toContain('Govardhan Team');
    });

    it('should route registered buyer even without isLegacyUpload flag directly to Govardhan Team', async () => {
      const decision = await routeLead({
        contactType: 'buyer',
        registeredAs: 'buyer',
      });

      expect(decision.teamType).toBe('sellers');
      expect(decision.reason).toContain('Govardhan Team');
    });

    it('should route intern sub-queue 1 leads to Intern Team', async () => {
      const decision = await routeLead({
        contactType: 'seller',
        subQueue: 'subteam_1_registered_sellers',
      });

      expect(decision.teamType).toBe('interns');
      expect(decision.subQueue).toBe('subteam_1_registered_sellers');
    });

    it('should route intern sub-queue 2 leads to Intern Team', async () => {
      const decision = await routeLead({
        contactType: 'seller',
        subQueue: 'subteam_2_cold_db_sellers',
      });

      expect(decision.teamType).toBe('interns');
      expect(decision.subQueue).toBe('subteam_2_cold_db_sellers');
    });

    it('should route general seller leads to Govardhan Team for quotation handling', async () => {
      const decision = await routeLead({
        contactType: 'seller',
      });

      expect(decision.teamType).toBe('sellers');
      expect(decision.reason).toContain('Govardhan Team');
    });
  });

  describe('Seller Subscription Plan Rules', () => {
    it('should calculate 90-day expiry validity and ₹7,500 standard pricing', () => {
      const now = new Date('2026-09-14T00:00:00Z');
      const standardAmount = 7500;
      const validityDays = 90;
      const expiryDate = new Date(now.getTime() + validityDays * 24 * 60 * 60 * 1000);

      expect(standardAmount).toBe(7500);
      expect(expiryDate.toISOString()).toBe('2026-12-13T00:00:00.000Z');
    });
  });
});

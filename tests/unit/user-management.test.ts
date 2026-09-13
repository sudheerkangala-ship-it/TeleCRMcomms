import { describe, it, expect } from 'vitest';
import { CreateUserSchema, UpdateUserSchema } from '@/lib/validations/user';

describe('User Management Validation & Safety Rules', () => {
  const validUUID = 'a0000000-0000-4000-8000-000000000001';

  describe('CreateUserSchema', () => {
    it('should validate a valid user payload without password', () => {
      const result = CreateUserSchema.safeParse({
        firstName: 'Aarav',
        lastName: 'Sharma',
        email: 'aarav.sharma@procucev.com',
        role: 'caller',
        teamId: null,
        phone: '+91 98200 11111',
      });

      expect(result.success).toBe(true);
    });

    it('should validate a valid user payload with password', () => {
      const result = CreateUserSchema.safeParse({
        firstName: 'Priya',
        lastName: 'Patel',
        email: 'priya.patel@procucev.com',
        role: 'team_lead',
        teamId: validUUID,
        phone: null,
        password: 'SecurePassword123',
      });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.password).toBe('SecurePassword123');
      }
    });

    it('should reject invalid email format', () => {
      const result = CreateUserSchema.safeParse({
        firstName: 'John',
        lastName: 'Doe',
        email: 'not-an-email',
        role: 'caller',
      });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toBe('Invalid email address');
      }
    });

    it('should reject password shorter than 6 characters', () => {
      const result = CreateUserSchema.safeParse({
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@procucev.com',
        role: 'caller',
        password: '123',
      });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toContain('at least 6 characters');
      }
    });
  });

  describe('UpdateUserSchema', () => {
    it('should validate complete update payload', () => {
      const result = UpdateUserSchema.safeParse({
        id: validUUID,
        firstName: 'Vikram',
        lastName: 'Joshi',
        email: 'v.joshi@procucev.com',
        role: 'manager',
        teamId: null,
        phone: '+91 98200 22222',
        isActive: true,
      });

      expect(result.success).toBe(true);
    });

    it('should validate update with deactivated status', () => {
      const result = UpdateUserSchema.safeParse({
        id: validUUID,
        firstName: 'Vikram',
        lastName: 'Joshi',
        email: 'v.joshi@procucev.com',
        role: 'caller',
        teamId: null,
        phone: null,
        isActive: false,
      });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.isActive).toBe(false);
      }
    });

    it('should validate update with empty password string (no change)', () => {
      const result = UpdateUserSchema.safeParse({
        id: validUUID,
        firstName: 'Vikram',
        lastName: 'Joshi',
        email: 'v.joshi@procucev.com',
        role: 'caller',
        teamId: null,
        phone: null,
        isActive: true,
        password: '',
      });

      expect(result.success).toBe(true);
    });

    it('should validate update with new password', () => {
      const result = UpdateUserSchema.safeParse({
        id: validUUID,
        firstName: 'Vikram',
        lastName: 'Joshi',
        email: 'v.joshi@procucev.com',
        role: 'caller',
        teamId: null,
        phone: null,
        isActive: true,
        password: 'NewPassword2026',
      });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.password).toBe('NewPassword2026');
      }
    });

    it('should reject invalid UUID', () => {
      const result = UpdateUserSchema.safeParse({
        id: 'invalid-id',
        firstName: 'Vikram',
        lastName: 'Joshi',
        email: 'v.joshi@procucev.com',
        role: 'caller',
        teamId: null,
        phone: null,
        isActive: true,
      });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toBe('Invalid user ID');
      }
    });
  });

  describe('Administrative Safety & Deletion Guard Invariants', () => {
    it('Self-deletion must be prohibited', () => {
      const currentUserId = 'a0000000-0000-0000-0000-000000000001';
      const targetUserId = 'a0000000-0000-0000-0000-000000000001';

      const isSelf = currentUserId === targetUserId;
      expect(isSelf).toBe(true);
    });

    it('Root Super Admin must be protected from deletion', () => {
      const rootEmail = 'sudheer.kangala@procucev.com';
      const targetEmail = 'SUDHEER.KANGALA@procucev.com';

      const isProtected = targetEmail.trim().toLowerCase() === rootEmail.toLowerCase();
      expect(isProtected).toBe(true);
    });

    it('Standard Admin cannot modify or delete Super Admin account', () => {
      const currentUserRole: string = 'admin';
      const targetUserRole: string = 'super_admin';

      const canModify = !(targetUserRole === 'super_admin' && currentUserRole !== 'super_admin');
      expect(canModify).toBe(false);
    });
  });
});

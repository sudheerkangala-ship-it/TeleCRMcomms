import { describe, it, expect } from 'vitest';
import { hashPassword, verifyPassword } from '@/lib/auth/password';
import { createSessionToken, verifySessionToken } from '@/lib/auth/token';
import {
  hasPermission,
  maskPhoneNumber,
  maskEmail,
  ROLE_PERMISSIONS,
  Permission,
} from '@/lib/auth/roles';

describe('Password Hashing & PBKDF2 Verification', () => {
  it('should generate valid hash and salt for Super Admin password', () => {
    const password = 'Procucev@123';
    const { hash, salt } = hashPassword(password);

    expect(hash).toBeDefined();
    expect(salt).toBeDefined();
    expect(hash.length).toBe(128); // 64 bytes in hex
    expect(salt.length).toBe(32); // 16 bytes in hex
  });

  it('should verify correct password successfully', () => {
    const password = 'Procucev@123';
    const { hash, salt } = hashPassword(password);

    expect(verifyPassword(password, hash, salt)).toBe(true);
  });

  it('should reject incorrect password', () => {
    const password = 'Procucev@123';
    const { hash, salt } = hashPassword(password);

    expect(verifyPassword('WrongPassword@123', hash, salt)).toBe(false);
    expect(verifyPassword('procucev@123', hash, salt)).toBe(false);
  });

  it('should produce unique salts for identical passwords', () => {
    const password = 'Procucev@123';
    const res1 = hashPassword(password);
    const res2 = hashPassword(password);

    expect(res1.salt).not.toBe(res2.salt);
    expect(res1.hash).not.toBe(res2.hash);
  });

  it('should safely return false for invalid or empty inputs', () => {
    expect(verifyPassword('', 'abc', 'def')).toBe(false);
    expect(verifyPassword('test', '', 'def')).toBe(false);
    expect(verifyPassword('test', 'abc', '')).toBe(false);
    expect(verifyPassword('test', 'not-a-valid-hex-hash', 'salt')).toBe(false);
  });
});

describe('Session Token Signing & Tamper Verification', () => {
  const samplePayload = {
    userId: 'a0000000-0000-0000-0000-000000000001',
    email: 'sudheer.kangala@procucev.com',
    role: 'super_admin' as const,
    firstName: 'Sudheer',
    lastName: 'Kangala',
  };

  it('should create and verify valid session token', () => {
    const token = createSessionToken(samplePayload);
    expect(token).toContain('.');

    const verified = verifySessionToken(token);
    expect(verified).not.toBeNull();
    expect(verified?.userId).toBe(samplePayload.userId);
    expect(verified?.email).toBe(samplePayload.email);
    expect(verified?.role).toBe('super_admin');
    expect(verified?.firstName).toBe('Sudheer');
  });

  it('should reject tampered payload in session token', () => {
    const token = createSessionToken(samplePayload);
    const [payloadStr, sig] = token.split('.');

    // Tamper with payload by altering base64
    const decoded = JSON.parse(Buffer.from(payloadStr, 'base64url').toString());
    decoded.role = 'caller';
    const tamperedPayloadStr = Buffer.from(JSON.stringify(decoded)).toString('base64url');

    const tamperedToken = `${tamperedPayloadStr}.${sig}`;
    expect(verifySessionToken(tamperedToken)).toBeNull();
  });

  it('should reject tampered signature', () => {
    const token = createSessionToken(samplePayload);
    const [payloadStr] = token.split('.');
    const invalidSignature = 'invalid-fake-signature-hmac-sha256';

    expect(verifySessionToken(`${payloadStr}.${invalidSignature}`)).toBeNull();
  });

  it('should reject expired session token', () => {
    // Expire immediately with -10 seconds
    const expiredToken = createSessionToken(samplePayload, -10);
    expect(verifySessionToken(expiredToken)).toBeNull();
  });
});

describe('Super Admin RBAC & PII Permissions', () => {
  it('Super Admin must have all 20 system permissions', () => {
    const allPermissions: Permission[] = [
      'manage_users',
      'manage_teams',
      'manage_integrations',
      'manage_dlt_templates',
      'manage_dispositions',
      'manage_settings',
      'view_all_contacts',
      'view_team_contacts',
      'view_assigned_contacts',
      'export_contacts',
      'delete_contacts',
      'assign_contacts',
      'create_campaigns',
      'execute_campaigns',
      'make_calls',
      'view_unmasked_pii',
      'view_all_reports',
      'view_team_reports',
      'view_own_reports',
      'view_audit_log',
    ];

    expect(ROLE_PERMISSIONS.super_admin).toHaveLength(20);

    for (const perm of allPermissions) {
      expect(hasPermission('super_admin', perm)).toBe(true);
    }
  });

  it('Super Admin must see unmasked phone and email', () => {
    const phone = '+919820099001';
    const email = 'client@company.com';

    expect(maskPhoneNumber(phone, 'super_admin')).toBe(phone);
    expect(maskEmail(email, 'super_admin')).toBe(email);
  });
});

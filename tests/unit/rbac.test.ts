import { describe, it, expect } from 'vitest';
import {
  hasPermission,
  maskPhoneNumber,
  maskEmail,
  UserRole,
  Permission,
} from '@/lib/auth/roles';

describe('RBAC Permission Matrix', () => {
  it('Admin should possess full system capabilities', () => {
    const adminPermissions: Permission[] = [
      'manage_users',
      'manage_teams',
      'manage_integrations',
      'manage_dlt_templates',
      'manage_dispositions',
      'manage_settings',
      'view_all_contacts',
      'export_contacts',
      'delete_contacts',
      'create_campaigns',
      'view_unmasked_pii',
      'view_audit_log',
    ];

    for (const perm of adminPermissions) {
      expect(hasPermission('admin', perm)).toBe(true);
    }
  });

  it('Manager should have operational oversight without user management', () => {
    expect(hasPermission('manager', 'view_all_contacts')).toBe(true);
    expect(hasPermission('manager', 'create_campaigns')).toBe(true);
    expect(hasPermission('manager', 'export_contacts')).toBe(true);
    expect(hasPermission('manager', 'view_unmasked_pii')).toBe(true);
    expect(hasPermission('manager', 'view_audit_log')).toBe(true);

    // Should NOT have admin user management or setting changes
    expect(hasPermission('manager', 'manage_users')).toBe(false);
    expect(hasPermission('manager', 'manage_settings')).toBe(false);
    expect(hasPermission('manager', 'delete_contacts')).toBe(false);
  });

  it('Team Lead should be restricted to team scope and team reports', () => {
    expect(hasPermission('team_lead', 'view_team_contacts')).toBe(true);
    expect(hasPermission('team_lead', 'make_calls')).toBe(true);
    expect(hasPermission('team_lead', 'view_team_reports')).toBe(true);
    expect(hasPermission('team_lead', 'view_unmasked_pii')).toBe(true);

    // Should NOT have full access or campaigns
    expect(hasPermission('team_lead', 'view_all_contacts')).toBe(false);
    expect(hasPermission('team_lead', 'create_campaigns')).toBe(false);
    expect(hasPermission('team_lead', 'manage_users')).toBe(false);
    expect(hasPermission('team_lead', 'export_contacts')).toBe(false);
  });

  it('Caller should only have assigned contact and calling capabilities', () => {
    expect(hasPermission('caller', 'view_assigned_contacts')).toBe(true);
    expect(hasPermission('caller', 'make_calls')).toBe(true);
    expect(hasPermission('caller', 'view_own_reports')).toBe(true);

    // Callers MUST NOT export or view unmasked PII
    expect(hasPermission('caller', 'export_contacts')).toBe(false);
    expect(hasPermission('caller', 'view_unmasked_pii')).toBe(false);
    expect(hasPermission('caller', 'view_all_contacts')).toBe(false);
    expect(hasPermission('caller', 'manage_users')).toBe(false);
  });

  it('Viewer should only have aggregate analytics and no contact visibility', () => {
    expect(hasPermission('viewer', 'view_all_reports')).toBe(true);
    expect(hasPermission('viewer', 'view_assigned_contacts')).toBe(false);
    expect(hasPermission('viewer', 'view_all_contacts')).toBe(false);
    expect(hasPermission('viewer', 'make_calls')).toBe(false);
    expect(hasPermission('viewer', 'view_unmasked_pii')).toBe(false);
  });
});

describe('PII Masking Enforcement', () => {
  const samplePhone = '+919820044556';
  const sampleEmail = 'arjun.mehta@procucev.com';

  it('should unmask phone numbers for Manager, Admin and Team Lead', () => {
    expect(maskPhoneNumber(samplePhone, 'admin')).toBe('+919820044556');
    expect(maskPhoneNumber(samplePhone, 'manager')).toBe('+919820044556');
    expect(maskPhoneNumber(samplePhone, 'team_lead')).toBe('+919820044556');
  });

  it('should mask phone numbers for Callers (+91 98****4556)', () => {
    const masked = maskPhoneNumber(samplePhone, 'caller');
    expect(masked).toBe('+9198****4556');
    expect(masked).not.toContain('2004');
  });

  it('should mask phone numbers for Viewers', () => {
    const masked = maskPhoneNumber(samplePhone, 'viewer');
    expect(masked).toBe('+9198****4556');
  });

  it('should mask email for Viewers while retaining visible domain hint', () => {
    const masked = maskEmail(sampleEmail, 'viewer');
    expect(masked).toBe('ar***@procucev.com');
  });

  it('should allow unmasked email for Callers, Managers and Admins', () => {
    expect(maskEmail(sampleEmail, 'caller')).toBe(sampleEmail);
    expect(maskEmail(sampleEmail, 'manager')).toBe(sampleEmail);
    expect(maskEmail(sampleEmail, 'admin')).toBe(sampleEmail);
  });
});

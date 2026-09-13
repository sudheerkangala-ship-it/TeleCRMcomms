export type UserRole = 'super_admin' | 'admin' | 'manager' | 'team_lead' | 'caller' | 'viewer';

export type Permission =
  | 'manage_users'
  | 'manage_teams'
  | 'manage_integrations'
  | 'manage_dlt_templates'
  | 'manage_dispositions'
  | 'manage_settings'
  | 'view_all_contacts'
  | 'view_team_contacts'
  | 'view_assigned_contacts'
  | 'export_contacts'
  | 'delete_contacts'
  | 'assign_contacts'
  | 'create_campaigns'
  | 'execute_campaigns'
  | 'make_calls'
  | 'view_unmasked_pii'
  | 'view_all_reports'
  | 'view_team_reports'
  | 'view_own_reports'
  | 'view_audit_log';

export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  super_admin: [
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
  ],
  admin: [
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
  ],
  manager: [
    'manage_teams',
    'manage_dispositions',
    'view_all_contacts',
    'view_team_contacts',
    'view_assigned_contacts',
    'export_contacts',
    'assign_contacts',
    'create_campaigns',
    'execute_campaigns',
    'make_calls',
    'view_unmasked_pii',
    'view_all_reports',
    'view_team_reports',
    'view_own_reports',
    'view_audit_log',
  ],
  team_lead: [
    'view_team_contacts',
    'view_assigned_contacts',
    'assign_contacts',
    'make_calls',
    'view_unmasked_pii',
    'view_team_reports',
    'view_own_reports',
  ],
  caller: [
    'view_assigned_contacts',
    'make_calls',
    'view_own_reports',
  ],
  viewer: [
    'view_all_reports',
    'view_team_reports',
  ],
};

export function hasPermission(role: UserRole, permission: Permission): boolean {
  if (role === 'super_admin') return true;
  const permissions = ROLE_PERMISSIONS[role] || [];
  return permissions.includes(permission);
}

/**
 * Masks phone numbers for roles below Manager: +91 98****4321
 */
export function maskPhoneNumber(phone: string | null | undefined, role: UserRole): string {
  if (!phone) return '';
  if (role === 'super_admin' || role === 'admin' || role === 'manager' || role === 'team_lead') {
    return phone;
  }

  // Ensure +91 prefix format
  const clean = phone.replace(/\s+/g, '');
  if (clean.length < 8) return '****';

  const prefix = clean.slice(0, 5); // e.g. +9198
  const suffix = clean.slice(-4);  // e.g. 4321
  return `${prefix}****${suffix}`;
}

/**
 * Masks email addresses for viewers or roles without PII access
 */
export function maskEmail(email: string | null | undefined, role: UserRole): string {
  if (!email) return '';
  if (role !== 'viewer') {
    return email;
  }

  const [local, domain] = email.split('@');
  if (!domain || local.length <= 2) return '***@' + (domain || 'domain.com');

  const visible = local.slice(0, 2);
  return `${visible}***@${domain}`;
}

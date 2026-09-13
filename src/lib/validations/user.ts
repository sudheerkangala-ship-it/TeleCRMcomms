import { z } from 'zod';

export const CreateUserSchema = z.object({
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  email: z.string().email('Invalid email address'),
  role: z.enum(['admin', 'manager', 'team_lead', 'caller', 'viewer']),
  teamId: z
    .string()
    .uuid()
    .optional()
    .nullable()
    .or(z.literal(''))
    .transform((v) => (v === '' ? null : v)),
  phone: z.string().optional().nullable(),
  password: z.string().min(6, 'Password must be at least 6 characters').optional().or(z.literal('')),
  roundRobinEnabled: z.boolean().default(true).optional(),
  subQueue: z
    .enum(['subteam_1_registered_sellers', 'subteam_2_cold_db_sellers', 'subteam_3_self_sourced_sellers'])
    .optional()
    .nullable()
    .or(z.literal(''))
    .transform((v) => (v === '' ? null : v)),
});

export const UpdateUserSchema = z.object({
  id: z.string().uuid('Invalid user ID'),
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  email: z.string().email('Invalid email address'),
  role: z.enum(['super_admin', 'admin', 'manager', 'team_lead', 'caller', 'viewer']),
  teamId: z
    .string()
    .uuid()
    .optional()
    .nullable()
    .or(z.literal(''))
    .transform((v) => (v === '' ? null : v)),
  phone: z.string().optional().nullable(),
  isActive: z.boolean(),
  password: z.string().min(6, 'Password must be at least 6 characters').optional().or(z.literal('')),
  roundRobinEnabled: z.boolean().default(true).optional(),
  subQueue: z
    .enum(['subteam_1_registered_sellers', 'subteam_2_cold_db_sellers', 'subteam_3_self_sourced_sellers'])
    .optional()
    .nullable()
    .or(z.literal(''))
    .transform((v) => (v === '' ? null : v)),
});

export const CreateTeamSchema = z.object({
  name: z.string().min(2, 'Team name must be at least 2 characters'),
  leadId: z
    .string()
    .uuid()
    .optional()
    .nullable()
    .or(z.literal(''))
    .transform((v) => (v === '' ? null : v)),
  teamType: z.enum(['buyers', 'sellers', 'interns', 'general']).default('general').optional(),
  description: z.string().optional().nullable(),
});

export const UpdateTeamSchema = z.object({
  id: z.string().uuid('Invalid team ID'),
  name: z.string().min(2, 'Team name must be at least 2 characters'),
  leadId: z
    .string()
    .uuid()
    .optional()
    .nullable()
    .or(z.literal(''))
    .transform((v) => (v === '' ? null : v)),
  teamType: z.enum(['buyers', 'sellers', 'interns', 'general']).default('general').optional(),
  description: z.string().optional().nullable(),
});

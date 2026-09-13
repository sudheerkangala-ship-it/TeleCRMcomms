import { z } from 'zod';

export const CreateUserSchema = z.object({
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  email: z.string().email('Invalid email address'),
  role: z.enum(['admin', 'manager', 'team_lead', 'caller', 'viewer']),
  teamId: z.string().uuid().optional().nullable(),
  phone: z.string().optional().nullable(),
  password: z.string().min(6, 'Password must be at least 6 characters').optional().or(z.literal('')),
});

export const UpdateUserSchema = z.object({
  id: z.string().uuid('Invalid user ID'),
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  email: z.string().email('Invalid email address'),
  role: z.enum(['super_admin', 'admin', 'manager', 'team_lead', 'caller', 'viewer']),
  teamId: z.string().uuid().optional().nullable(),
  phone: z.string().optional().nullable(),
  isActive: z.boolean(),
  password: z.string().min(6, 'Password must be at least 6 characters').optional().or(z.literal('')),
});

export const CreateTeamSchema = z.object({
  name: z.string().min(2, 'Team name must be at least 2 characters'),
  leadId: z.string().uuid().optional().nullable(),
  description: z.string().optional().nullable(),
});

export interface DispositionRule {
  id: string;
  name: string;
  category: string;
  requiresNote?: boolean | null;
  requiresFollowUp?: boolean | null;
  isPositive?: boolean | null;
}

export interface CallLogValidationParams {
  contactId: string;
  dispositionId?: string;
  notes?: string;
  talkTimeSeconds?: number;
  followUp?: {
    dueAt?: string;
    channel?: string;
    purpose?: string;
    notes?: string;
  };
}

export interface ValidationResult {
  valid: boolean;
  error?: string;
}

/**
 * Validates mandatory call closure criteria:
 * 1. Disposition selection is non-negotiable.
 * 2. If disposition requires notes, minimum 3 non-whitespace characters are required.
 * 3. If disposition requires follow-up, a valid dueAt date must be provided.
 */
export function validateCallSubmission(
  params: CallLogValidationParams,
  disposition?: DispositionRule
): ValidationResult {
  if (!params.dispositionId || params.dispositionId.trim() === '') {
    return {
      valid: false,
      error: 'Call cannot be closed without selecting a disposition.',
    };
  }

  if (disposition?.requiresNote && (!params.notes || params.notes.trim().length < 3)) {
    return {
      valid: false,
      error: `Notes are required for disposition "${disposition.name}".`,
    };
  }

  if (disposition?.requiresFollowUp && (!params.followUp || !params.followUp.dueAt)) {
    return {
      valid: false,
      error: `A follow-up must be scheduled for disposition "${disposition.name}".`,
    };
  }

  return { valid: true };
}

/**
 * Computes overdue status and supervisory SLA escalation:
 * - Overdue: current time past dueAt
 * - SLA Escalation: overdue by 4 hours or more
 * - Excessive Reschedule Flag: rescheduled 3 or more times
 */
export function calculateFollowUpSla(
  dueAt: Date | string,
  rescheduleCount: number = 0,
  now: Date = new Date()
) {
  const targetDate = typeof dueAt === 'string' ? new Date(dueAt) : dueAt;
  const diffHours = (now.getTime() - targetDate.getTime()) / (1000 * 60 * 60);
  const isOverdue = diffHours > 0;
  const isEscalated = diffHours >= 4; // 4 hour SLA threshold
  const isExcessiveReschedule = (rescheduleCount || 0) >= 3;

  return {
    isOverdue,
    overdueHours: isOverdue ? Math.round(diffHours * 10) / 10 : 0,
    isEscalated,
    isExcessiveReschedule,
  };
}

/**
 * Formats duration in seconds to MM:SS or HH:MM:SS format
 */
export function formatCallDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;

  const pad = (n: number) => n.toString().padStart(2, '0');

  if (hrs > 0) {
    return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

export type DripCondition =
  | 'always'
  | 'if_unreached'
  | 'if_no_reply'
  | 'if_positive'
  | 'if_rfq_created';

export interface DripStep {
  stepNumber: number;
  channel: 'call' | 'whatsapp' | 'sms' | 'email';
  title: string;
  delayHours: number;
  condition: DripCondition;
  templateId?: string;
  templateName?: string;
}

export interface DripSequence {
  id: string;
  name: string;
  description: string;
  steps: DripStep[];
  active: boolean;
  contactsEnrolled: number;
  completionRate: number; // %
}

/**
 * Calculates scheduled execution time for the next drip step
 */
export function calculateNextDripExecution(
  lastActionTime: Date,
  delayHours: number
): Date {
  return new Date(lastActionTime.getTime() + delayHours * 3600 * 1000);
}

/**
 * Evaluates whether a contact should advance to the next step
 * based on the outcome of the previous step.
 */
export function evaluateDripProgression(
  step: DripStep,
  previousOutcome: string
): { shouldAdvance: boolean; reason: string } {
  if (step.condition === 'always') {
    return { shouldAdvance: true, reason: 'Unconditional step progression.' };
  }

  if (step.condition === 'if_unreached') {
    const isUnreached = [
      'no_answer',
      'busy',
      'switch_off',
      'undelivered',
      'unreached',
    ].includes(previousOutcome.toLowerCase());

    return {
      shouldAdvance: isUnreached,
      reason: isUnreached
        ? 'Contact was unreached on previous step, advancing to fallback.'
        : 'Contact was successfully reached, skipping unreached fallback.',
    };
  }

  if (step.condition === 'if_no_reply') {
    const isNoReply = ['delivered', 'read', 'no_reply', 'pending'].includes(
      previousOutcome.toLowerCase()
    );
    return {
      shouldAdvance: isNoReply,
      reason: isNoReply
        ? 'No reply received within delay window, executing nudge.'
        : 'Reply received, stopping sequence.',
    };
  }

  if (step.condition === 'if_positive') {
    const isPositive = ['positive', 'interested', 'demo_scheduled', 'quote_requested'].includes(
      previousOutcome.toLowerCase()
    );
    return {
      shouldAdvance: isPositive,
      reason: isPositive
        ? 'Positive interest expressed, advancing to proposal onboarding.'
        : 'Outcome was not positive, pausing sequence.',
    };
  }

  return { shouldAdvance: true, reason: 'Default progression.' };
}

/**
 * Calculates estimated campaign execution duration based on throttle
 */
export function calculateCampaignPacing(
  totalAudience: number,
  throttlePerMinute: number
): { durationMinutes: number; durationHours: number; completionEstimate: string } {
  const rate = Math.max(1, throttlePerMinute);
  const durationMinutes = Math.ceil(totalAudience / rate);
  const durationHours = Math.round((durationMinutes / 60) * 10) / 10;

  let completionEstimate = `${durationMinutes} minutes`;
  if (durationMinutes >= 60) {
    completionEstimate = `${durationHours} hours`;
  }

  return {
    durationMinutes,
    durationHours,
    completionEstimate,
  };
}

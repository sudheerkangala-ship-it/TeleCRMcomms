import crypto from 'crypto';
import { UserRole } from './roles';

export interface SessionPayload {
  userId: string;
  email: string;
  role: UserRole;
  firstName: string;
  lastName: string;
  exp: number; // Unix timestamp in milliseconds
}

const DEFAULT_SECRET = 'reach-platform-auth-secret-key-32-chars-minimum';

function getAuthSecret(): string {
  return process.env.AUTH_SECRET || DEFAULT_SECRET;
}

/**
 * Creates a tamper-proof signed session token: Base64Url(JSON(payload)) . Base64Url(HMAC(payload))
 */
export function createSessionToken(
  payload: Omit<SessionPayload, 'exp'>,
  expiresInSeconds: number = 7 * 24 * 60 * 60 // 7 days
): string {
  const fullPayload: SessionPayload = {
    ...payload,
    exp: Date.now() + expiresInSeconds * 1000,
  };

  const payloadStr = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', getAuthSecret())
    .update(payloadStr)
    .digest('base64url');

  return `${payloadStr}.${signature}`;
}

/**
 * Verifies a session token signature and expiration date.
 * Returns decoded SessionPayload on success, or null if invalid/expired.
 */
export function verifySessionToken(token: string): SessionPayload | null {
  if (!token || typeof token !== 'string') {
    return null;
  }

  const parts = token.split('.');
  if (parts.length !== 2) {
    return null;
  }

  const [payloadStr, signature] = parts;

  try {
    const expectedSignature = crypto
      .createHmac('sha256', getAuthSecret())
      .update(payloadStr)
      .digest('base64url');

    const sigBuffer = Buffer.from(signature, 'utf-8');
    const expectedBuffer = Buffer.from(expectedSignature, 'utf-8');

    if (
      sigBuffer.length !== expectedBuffer.length ||
      !crypto.timingSafeEqual(sigBuffer, expectedBuffer)
    ) {
      return null;
    }

    const payload: SessionPayload = JSON.parse(
      Buffer.from(payloadStr, 'base64url').toString('utf-8')
    );

    if (!payload.exp || Date.now() > payload.exp) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}

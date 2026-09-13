import crypto from 'crypto';

const ITERATIONS = 100000;
const KEYLEN = 64;
const DIGEST = 'sha512';

/**
 * Hashes a plaintext password with a random 16-byte salt using PBKDF2-SHA512.
 */
export function hashPassword(
  password: string,
  existingSalt?: string
): { hash: string; salt: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const hash = crypto
    .pbkdf2Sync(password, salt, ITERATIONS, KEYLEN, DIGEST)
    .toString('hex');

  return { hash, salt };
}

/**
 * Verifies a plaintext password against a stored hash and salt using constant-time comparison.
 */
export function verifyPassword(
  password: string,
  hash: string,
  salt: string
): boolean {
  if (!password || !hash || !salt) {
    return false;
  }

  const { hash: computedHash } = hashPassword(password, salt);

  try {
    const hashBuffer = Buffer.from(hash, 'hex');
    const computedBuffer = Buffer.from(computedHash, 'hex');

    if (hashBuffer.length !== computedBuffer.length) {
      return false;
    }

    return crypto.timingSafeEqual(hashBuffer, computedBuffer);
  } catch {
    return false;
  }
}

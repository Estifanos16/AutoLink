import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import type { ScryptOptions } from 'node:crypto';

const scryptAsync = promisify(scrypt) as (
  password: string,
  salt: Buffer,
  keylen: number,
  options: ScryptOptions,
) => Promise<Buffer>;

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LENGTH = 64;
const SALT_LENGTH = 16;

// Bounds for parameters embedded in stored hashes. They are attacker-
// influenceable only if the DB is compromised, but unbounded values could
// still trigger excessive memory/CPU before Node rejects them.
const MIN_N = 1024;
const MAX_N = 1_048_576; // 2^20
const MAX_R = 32;
const MAX_P = 16;

// Versioned format: v1$scrypt$N$r$p$<salt_b64>$<derived_key_b64>
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_LENGTH);
  const derivedKey = await scryptAsync(password, salt, KEY_LENGTH, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
  });

  return [
    'v1',
    'scrypt',
    SCRYPT_N,
    SCRYPT_R,
    SCRYPT_P,
    salt.toString('base64'),
    derivedKey.toString('base64'),
  ].join('$');
}

export async function verifyPassword(
  password: string,
  storedHash: string,
): Promise<boolean> {
  const parts = storedHash.split('$');
  if (parts.length !== 7 || parts[0] !== 'v1' || parts[1] !== 'scrypt') {
    return false;
  }

  const [, , n, r, p, saltB64, hashB64] = parts;

  const N = Number(n);
  const R = Number(r);
  const P = Number(p);

  const paramsValid =
    Number.isInteger(N) &&
    N >= MIN_N &&
    N <= MAX_N &&
    (N & (N - 1)) === 0 && // scrypt N must be a power of two
    Number.isInteger(R) &&
    R >= 1 &&
    R <= MAX_R &&
    Number.isInteger(P) &&
    P >= 1 &&
    P <= MAX_P;

  const salt = Buffer.from(saltB64, 'base64');
  const expected = Buffer.from(hashB64, 'base64');

  if (
    !paramsValid ||
    salt.length !== SALT_LENGTH ||
    expected.length !== KEY_LENGTH
  ) {
    return false;
  }

  let derivedKey: Buffer;
  try {
    derivedKey = await scryptAsync(password, salt, KEY_LENGTH, {
      N,
      r: R,
      p: P,
    });
  } catch {
    return false;
  }

  return timingSafeEqual(expected, derivedKey);
}

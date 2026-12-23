import { scryptAsync } from '@noble/hashes/scrypt.js';
import { bytesToHex, hexToBytes } from '@noble/hashes/utils.js';

import { utf8Encode } from './crypto/bytes';

/**
 * Password hashing with scrypt (memory-hard, so guessing is expensive even on graphics cards), using the audited
 * @noble/hashes library. Stored as one self-describing string:
 *
 *   scrypt$ln=13,r=8,p=1$<salt hex>$<hash hex>
 *
 * The cost travels with each hash, so it can be raised later: older hashes still verify, and `needsRehash`
 * tells the sign-in code to store a stronger one. When accounts move to a server, hashing moves there too
 * (argon2id or bcrypt), and this file is only needed for the on-device fallback.
 */

/**
 * Cost: N = 2^13 (8 MiB of memory per guess). Chosen so a sign-in takes well under two seconds on a mid-range
 * phone running Hermes; raise LOG_COST as devices allow.
 */
export const PASSWORD_HASH_COST = { logN: 13, r: 8, p: 1 } as const;
const HASH_BYTES = 32;
export const SALT_BYTES = 16;

/** Bounds accepted when reading a stored hash, so a tampered value can't make sign-in hang or run out of memory. */
const LIMITS = { logN: [10, 18], r: [1, 16], p: [1, 4] } as const;
const STORED_FORMAT = /^scrypt\$ln=(\d{1,2}),r=(\d{1,2}),p=(\d)\$([0-9a-f]{32})\$([0-9a-f]{64})$/;

export interface ParsedPasswordHash {
  logN: number;
  r: number;
  p: number;
  saltHex: string;
  hashHex: string;
}

export function parsePasswordHash(stored: unknown): ParsedPasswordHash | null {
  if (typeof stored !== 'string') return null;
  const match = STORED_FORMAT.exec(stored);
  if (!match) return null;
  const [, logNText, rText, pText, saltHex, hashHex] = match;
  const logN = Number(logNText);
  const r = Number(rText);
  const p = Number(pText);
  const within = (value: number, [min, max]: readonly [number, number]) => value >= min && value <= max;
  if (!within(logN, LIMITS.logN) || !within(r, LIMITS.r) || !within(p, LIMITS.p)) return null;
  if (!saltHex || !hashHex) return null;
  return { logN, r, p, saltHex, hashHex };
}

/**
 * NFKC first, so the same password typed on two keyboards (composed vs decomposed letters) gives the same hash,
 * as NIST SP 800-63B recommends.
 */
const passwordBytes = (password: string) => utf8Encode(password.normalize('NFKC'));

async function derive(password: string, saltHex: string, cost: { logN: number; r: number; p: number }): Promise<string> {
  const key = await scryptAsync(passwordBytes(password), hexToBytes(saltHex), {
    N: 2 ** cost.logN,
    r: cost.r,
    p: cost.p,
    dkLen: HASH_BYTES,
    // Hand control back to the app every few milliseconds, so spinners keep turning while it works.
    asyncTick: 16,
  });
  return bytesToHex(key);
}

/** `saltHex` must be SALT_BYTES of fresh randomness (see crypto/random.ts). */
export async function hashPassword(password: string, saltHex: string): Promise<string> {
  if (!/^[0-9a-f]{32}$/.test(saltHex)) throw new Error('Salt must be 16 random bytes as hex');
  const { logN, r, p } = PASSWORD_HASH_COST;
  return `scrypt$ln=${logN},r=${r},p=${p}$${saltHex}$${await derive(password, saltHex, PASSWORD_HASH_COST)}`;
}

/** Same work no matter where two strings differ, so the time taken does not reveal how close a guess was. */
export function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let index = 0; index < a.length; index++) difference |= a.charCodeAt(index) ^ b.charCodeAt(index);
  return difference === 0;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parsed = parsePasswordHash(stored);
  if (!parsed) return false;
  return constantTimeEqual(await derive(password, parsed.saltHex, parsed), parsed.hashHex);
}

/** True when a stored hash is cheaper than today's cost, so sign-in should replace it. */
export function needsRehash(stored: string): boolean {
  const parsed = parsePasswordHash(stored);
  if (!parsed) return true;
  return parsed.logN < PASSWORD_HASH_COST.logN || parsed.r < PASSWORD_HASH_COST.r || parsed.p < PASSWORD_HASH_COST.p;
}

/**
 * Checked against when an email is unknown, so "no such account" takes as long as "wrong password"
 * and the answer time reveals nothing. Its password is random and thrown away.
 */
export const DECOY_PASSWORD_HASH = `scrypt$ln=${PASSWORD_HASH_COST.logN},r=${PASSWORD_HASH_COST.r},p=${PASSWORD_HASH_COST.p}$${'0'.repeat(32)}$${'0'.repeat(64)}`;

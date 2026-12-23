import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex } from '@noble/hashes/utils.js';

import { utf8Encode } from './crypto/bytes';
import { clampInt, isPlainObject } from './security';

/**
 * Slows down password guessing: after 5 wrong passwords for one email, that email is locked for 30 seconds,
 * then 60, 120… up to 15 minutes. The counters are saved (encrypted), so closing and reopening the app
 * does not reset them. Pure functions here; the auth store loads and saves the state.
 */
export const MAX_FAILURES = 5;
const FIRST_LOCK_SECONDS = 30;
const LONGEST_LOCK_SECONDS = 15 * 60;
/** Counters older than this are forgotten, and the table never grows past MAX_ENTRIES emails. */
const FORGET_AFTER_MS = 24 * 60 * 60 * 1000;
const MAX_ENTRIES = 50;

export interface ThrottleEntry {
  failures: number;
  lockedUntil: number;
  /** How many times this email has been locked; each lock lasts twice as long as the last. */
  locks: number;
  lastFailureAt: number;
}

/** Keyed by a hash of the email, so the table never lists the addresses people tried. */
export type ThrottleState = Record<string, ThrottleEntry>;

export const throttleKey = (normalizedEmail: string) => bytesToHex(sha256(utf8Encode(normalizedEmail))).slice(0, 32);

export function secondsLocked(state: ThrottleState, key: string, now: number): number {
  const entry = state[key];
  return entry && entry.lockedUntil > now ? Math.ceil((entry.lockedUntil - now) / 1000) : 0;
}

export function recordFailure(state: ThrottleState, key: string, now: number): ThrottleState {
  const entry: ThrottleEntry = { ...(state[key] ?? { failures: 0, lockedUntil: 0, locks: 0, lastFailureAt: now }) };
  entry.failures += 1;
  entry.lastFailureAt = now;
  if (entry.failures >= MAX_FAILURES) {
    entry.failures = 0;
    entry.locks += 1;
    const seconds = Math.min(LONGEST_LOCK_SECONDS, FIRST_LOCK_SECONDS * 2 ** (entry.locks - 1));
    entry.lockedUntil = now + seconds * 1000;
  }
  return prune({ ...state, [key]: entry }, now);
}

export function clearFailures(state: ThrottleState, key: string): ThrottleState {
  if (!(key in state)) return state;
  const next = { ...state };
  delete next[key];
  return next;
}

/** Drops stale counters and keeps only the most recent MAX_ENTRIES. */
function prune(state: ThrottleState, now: number): ThrottleState {
  const fresh = Object.entries(state)
    .filter(([, entry]) => entry.lockedUntil > now || now - entry.lastFailureAt < FORGET_AFTER_MS)
    .sort(([, a], [, b]) => b.lastFailureAt - a.lastFailureAt)
    .slice(0, MAX_ENTRIES);
  return Object.fromEntries(fresh);
}

/** Rebuilds the saved table field by field; anything malformed is dropped. */
export function sanitizeThrottle(raw: unknown, now: number): ThrottleState {
  if (!isPlainObject(raw)) return {};
  const clean: ThrottleState = {};
  for (const [key, value] of Object.entries(raw)) {
    if (!/^[0-9a-f]{32}$/.test(key) || !isPlainObject(value)) continue;
    const failures = clampInt(value.failures, 0, MAX_FAILURES);
    const locks = clampInt(value.locks, 0, 64);
    const lockedUntil = clampInt(value.lockedUntil, 0, now + LONGEST_LOCK_SECONDS * 1000);
    const lastFailureAt = clampInt(value.lastFailureAt, 0, now);
    if (failures === null || locks === null || lockedUntil === null || lastFailureAt === null) continue;
    clean[key] = { failures, locks, lockedUntil, lastFailureAt };
  }
  return prune(clean, now);
}

import { isPlainObject } from './security';

/**
 * A "Remember me" session: who is signed in and until when. It lives in the Keychain / Keystore
 * (see secureStorage). Sessions run for 30 days and each launch extends them, so someone who uses the app
 * stays signed in, while a phone left in a drawer signs itself out.
 */
export const SESSION_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;
const USER_ID_PATTERN = /^[a-z0-9-]{8,40}$/i;

export interface Session {
  userId: string;
  expiresAt: number;
}

export function createSession(userId: string, now: number): string {
  const session: Session = { userId, expiresAt: now + SESSION_DAYS * DAY_MS };
  return JSON.stringify(session);
}

/** The signed-in user id, or null if the session is missing, malformed, expired, or dated too far ahead. */
export function readSession(raw: string | null, now: number): string | null {
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isPlainObject(parsed)) return null;
  const { userId, expiresAt } = parsed;
  if (typeof userId !== 'string' || !USER_ID_PATTERN.test(userId)) return null;
  if (typeof expiresAt !== 'number' || !Number.isFinite(expiresAt)) return null;
  // A date beyond the longest possible session was not written by this app.
  if (expiresAt <= now || expiresAt > now + SESSION_DAYS * DAY_MS) return null;
  return userId;
}

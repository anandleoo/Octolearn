import { parsePasswordHash } from './passwordHash';
import { isPlainObject, sanitizeBio, sanitizeName } from './security';
import { normalizeEmail, validateEmail } from './validation';

/** One row of the local "users" table. The password itself is never stored, only its scrypt hash (salt included). */
export interface UserRecord {
  id: string;
  name: string;
  email: string;
  /** Short "about me" line shown on the profile. Optional: older rows simply have none. */
  bio: string;
  /** `scrypt$ln=…,r=…,p=…$<salt>$<hash>`, see passwordHash.ts. */
  passwordHash: string;
  createdAt: string;
}

const ID_PATTERN = /^[a-z0-9-]{8,40}$/i;

/**
 * Same idea as sanitizeProgress: whatever was read from storage is rebuilt row by row, and any row that does not
 * look right is dropped (as are duplicate ids or emails). Decryption already proves the file was written by this
 * app on this device; this guards against bugs and old formats.
 */
export function sanitizeUsers(raw: unknown): UserRecord[] {
  const rows = isPlainObject(raw) && Array.isArray(raw.users) ? raw.users : [];
  const seenIds = new Set<string>();
  const seenEmails = new Set<string>();
  const users: UserRecord[] = [];

  for (const row of rows) {
    if (!isPlainObject(row)) continue;
    const { id, email, passwordHash, createdAt } = row;
    const name = sanitizeName(row.name);
    if (typeof id !== 'string' || !ID_PATTERN.test(id) || seenIds.has(id)) continue;
    if (typeof email !== 'string' || validateEmail(email) !== null) continue;
    if (typeof passwordHash !== 'string' || parsePasswordHash(passwordHash) === null) continue;
    if (typeof createdAt !== 'string' || Number.isNaN(Date.parse(createdAt))) continue;
    const cleanEmail = normalizeEmail(email);
    if (!name || seenEmails.has(cleanEmail)) continue;

    seenIds.add(id);
    seenEmails.add(cleanEmail);
    users.push({ id, name, email: cleanEmail, bio: sanitizeBio(row.bio), passwordHash, createdAt });
  }
  return users;
}

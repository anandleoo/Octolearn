import seed from '@/data/users.json';
import { base64ToBytes, bytesToBase64, utf8Decode, utf8Encode } from '@/lib/crypto/bytes';
import { type Cipher, ENVELOPE_PREFIX, openText, sealText } from '@/lib/crypto/envelope';
import {
  clearFailures,
  MAX_FAILURES,
  recordFailure,
  sanitizeThrottle,
  secondsLocked,
  throttleKey,
} from '@/lib/loginThrottle';
import {
  constantTimeEqual,
  DECOY_PASSWORD_HASH,
  hashPassword,
  needsRehash,
  parsePasswordHash,
  PASSWORD_HASH_COST,
  verifyPassword,
} from '@/lib/passwordHash';
import { createSession, readSession, SESSION_DAYS } from '@/lib/session';
import { sanitizeUsers } from '@/lib/users';

/**
 * Node's crypto, typed here by hand. Adding Node's types to tsconfig would let app code use Buffer and still
 * type-check, and Buffer does not exist on the phone.
 */
interface NodeGcm {
  setAAD(data: Uint8Array): void;
  update(data: Uint8Array): Uint8Array;
  final(): Uint8Array;
}
interface NodeCrypto {
  randomBytes(size: number): Uint8Array;
  createCipheriv(algorithm: 'aes-256-gcm', key: Uint8Array, nonce: Uint8Array): NodeGcm & { getAuthTag(): Uint8Array };
  createDecipheriv(algorithm: 'aes-256-gcm', key: Uint8Array, nonce: Uint8Array): NodeGcm & { setAuthTag(tag: Uint8Array): void };
}
const nodeCrypto = jest.requireActual<NodeCrypto>('node:crypto');

const joinBytes = (...parts: Uint8Array[]) => {
  const joined = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    joined.set(part, offset);
    offset += part.length;
  }
  return joined;
};

const NONCE_BYTES = 12;
const TAG_BYTES = 16;

/** The same AES-256-GCM the phone uses, built from Node's crypto, so the envelope logic is tested for real. */
function nodeCipher(key: Uint8Array = nodeCrypto.randomBytes(32)): Cipher {
  return {
    async seal(plaintext, associatedData) {
      const nonce = nodeCrypto.randomBytes(NONCE_BYTES);
      const cipher = nodeCrypto.createCipheriv('aes-256-gcm', key, nonce);
      cipher.setAAD(associatedData);
      const body = joinBytes(cipher.update(plaintext), cipher.final());
      return bytesToBase64(joinBytes(nonce, body, cipher.getAuthTag()));
    },
    async open(sealedBase64, associatedData) {
      const sealed = base64ToBytes(sealedBase64);
      const decipher = nodeCrypto.createDecipheriv('aes-256-gcm', key, sealed.subarray(0, NONCE_BYTES));
      decipher.setAAD(associatedData);
      decipher.setAuthTag(sealed.subarray(sealed.length - TAG_BYTES));
      return joinBytes(decipher.update(sealed.subarray(NONCE_BYTES, sealed.length - TAG_BYTES)), decipher.final());
    },
  };
}

const SALT = 'a1b2c3d4e5f60718293a4b5c6d7e8f90';

describe('text and base64 encoding', () => {
  it('round-trips Mongolian, Japanese and emoji text through UTF-8', () => {
    expect(Array.from(utf8Encode('Ө'))).toEqual([0xd3, 0xa8]);
    expect(Array.from(utf8Encode('こ'))).toEqual([0xe3, 0x81, 0x93]);
    expect(Array.from(utf8Encode('🐪'))).toEqual([0xf0, 0x9f, 0x90, 0xaa]);
    for (const text of ['', 'Сайн уу, Өлзий! Ү ө', 'こんにちは', 'hop 🐪 step', '{"a":[1,2]}']) {
      expect(utf8Decode(utf8Encode(text))).toBe(text);
    }
  });

  it('refuses malformed UTF-8 instead of guessing', () => {
    expect(() => utf8Decode(Uint8Array.from([0xc3]))).toThrow();
    expect(() => utf8Decode(Uint8Array.from([0xff, 0x41]))).toThrow();
    expect(() => utf8Decode(Uint8Array.from([0xe0, 0x80, 0x80]))).toThrow(); // overlong
  });

  it('writes standard base64 and rejects junk', () => {
    const ascii = (text: string) => Uint8Array.from(text, (letter) => letter.charCodeAt(0));
    expect(bytesToBase64(ascii(''))).toBe('');
    expect(bytesToBase64(ascii('M'))).toBe('TQ==');
    expect(bytesToBase64(ascii('Ma'))).toBe('TWE=');
    expect(bytesToBase64(ascii('Man'))).toBe('TWFu');
    expect(bytesToBase64(Uint8Array.from([0xfb, 0xff]))).toBe('+/8=');
    for (const size of [0, 1, 2, 3, 31, 64]) {
      const bytes = nodeCrypto.randomBytes(size);
      expect(Array.from(base64ToBytes(bytesToBase64(bytes)))).toEqual(Array.from(bytes));
    }
    expect(() => base64ToBytes('abc')).toThrow();
    expect(() => base64ToBytes('ab$=')).toThrow();
  });
});

describe('encrypted envelope (AES-256-GCM)', () => {
  const cipher = nodeCipher();

  it('round-trips and never stores the plain text', async () => {
    const secret = JSON.stringify({ name: 'Болд', email: 'demo@hopwise.mn' });
    const sealed = await sealText(cipher, secret, 'hopwise.users.v2');
    expect(sealed.startsWith(ENVELOPE_PREFIX)).toBe(true);
    expect(sealed).not.toContain('demo');
    expect(await openText(cipher, sealed, 'hopwise.users.v2')).toBe(secret);
  });

  it('uses a fresh nonce every time', async () => {
    const first = await sealText(cipher, 'same', 'key');
    const second = await sealText(cipher, 'same', 'key');
    expect(first).not.toBe(second);
  });

  it('rejects tampering, another key, another storage slot and plain text', async () => {
    const sealed = await sealText(cipher, '{"completedLessons":["u1-l1"]}', 'hopwise.progress.v2.user-a');
    const body = sealed.slice(ENVELOPE_PREFIX.length);
    const flipped = body.startsWith('A') ? `B${body.slice(1)}` : `A${body.slice(1)}`;
    expect(await openText(cipher, ENVELOPE_PREFIX + flipped, 'hopwise.progress.v2.user-a')).toBeNull();
    expect(await openText(nodeCipher(), sealed, 'hopwise.progress.v2.user-a')).toBeNull();
    // One person's progress pasted over another's does not open.
    expect(await openText(cipher, sealed, 'hopwise.progress.v2.user-b')).toBeNull();
    expect(await openText(cipher, '{"completedLessons":["u3-l5"]}', 'hopwise.progress.v2.user-a')).toBeNull();
  });
});

describe('password hashing (scrypt)', () => {
  it('verifies the right password and refuses a wrong one', async () => {
    const stored = await hashPassword('Нууц1234', SALT);
    expect(stored).toMatch(/^scrypt\$ln=\d+,r=\d+,p=\d\$[0-9a-f]{32}\$[0-9a-f]{64}$/);
    expect(await verifyPassword('Нууц1234', stored)).toBe(true);
    expect(await verifyPassword('нууц1234', stored)).toBe(false);
    expect(await verifyPassword('', stored)).toBe(false);
  });

  it('treats the same letters typed two ways (composed or not) as the same password', async () => {
    const composed = '\u0401лка123'; // Ё as one character
    const decomposed = '\u0415\u0308лка123'; // Е followed by a combining diaeresis
    expect(composed).not.toBe(decomposed);
    expect(await verifyPassword(decomposed, await hashPassword(composed, SALT))).toBe(true);
  });

  it('rejects malformed or absurd stored values without running them', () => {
    expect(parsePasswordHash('92eeade8f037132ecd2210099ff9c11e79f13b90191ce31025b68854f97aa43f')).toBeNull(); // old SHA-256 format
    expect(parsePasswordHash(`scrypt$ln=30,r=8,p=1$${SALT}$${'0'.repeat(64)}`)).toBeNull(); // 1 TiB of work
    expect(parsePasswordHash(`scrypt$ln=13,r=8,p=1$${SALT}$${'0'.repeat(63)}`)).toBeNull();
    expect(parsePasswordHash(42)).toBeNull();
  });

  it('asks for a re-hash when the stored cost is lower than today’s', () => {
    const weaker = `scrypt$ln=${PASSWORD_HASH_COST.logN - 1},r=8,p=1$${SALT}$${'0'.repeat(64)}`;
    const current = `scrypt$ln=${PASSWORD_HASH_COST.logN},r=8,p=1$${SALT}$${'0'.repeat(64)}`;
    expect(needsRehash(weaker)).toBe(true);
    expect(needsRehash(current)).toBe(false);
    expect(needsRehash('garbage')).toBe(true);
  });

  it('never accepts any password against the decoy used for unknown emails', async () => {
    expect(await verifyPassword('Demo1234', DECOY_PASSWORD_HASH)).toBe(false);
    expect(await verifyPassword('', DECOY_PASSWORD_HASH)).toBe(false);
  });

  it('ships a demo account whose password really is Demo1234', async () => {
    const [demo] = sanitizeUsers(seed);
    expect(demo?.email).toBe('demo@hopwise.mn');
    expect(await verifyPassword('Demo1234', demo?.passwordHash ?? '')).toBe(true);
  });

  it('compares in constant time', () => {
    expect(constantTimeEqual('abc', 'abc')).toBe(true);
    expect(constantTimeEqual('abc', 'abd')).toBe(false);
    expect(constantTimeEqual('abc', 'ab')).toBe(false);
  });
});

describe('sessions', () => {
  const now = Date.UTC(2026, 11, 23);
  const day = 24 * 60 * 60 * 1000;

  it('lasts SESSION_DAYS and then expires', () => {
    const stored = createSession('demo-user-0001', now);
    expect(readSession(stored, now)).toBe('demo-user-0001');
    expect(readSession(stored, now + (SESSION_DAYS - 1) * day)).toBe('demo-user-0001');
    expect(readSession(stored, now + SESSION_DAYS * day)).toBeNull();
  });

  it('ignores anything this app did not write', () => {
    expect(readSession(null, now)).toBeNull();
    expect(readSession('demo-user-0001', now)).toBeNull(); // the old format: a bare id with no expiry
    expect(readSession(JSON.stringify({ userId: 'demo-user-0001', expiresAt: now + 999 * day }), now)).toBeNull();
    expect(readSession(JSON.stringify({ userId: '../../etc', expiresAt: now + day }), now)).toBeNull();
    expect(readSession('{not json', now)).toBeNull();
  });
});

describe('sign-in throttling', () => {
  const key = throttleKey('demo@hopwise.mn');
  const now = 1_000_000_000;

  it('locks an email after five wrong passwords, for longer each time', () => {
    let state = {};
    for (let attempt = 1; attempt < MAX_FAILURES; attempt++) state = recordFailure(state, key, now);
    expect(secondsLocked(state, key, now)).toBe(0);
    state = recordFailure(state, key, now);
    expect(secondsLocked(state, key, now)).toBe(30);
    for (let attempt = 0; attempt < MAX_FAILURES; attempt++) state = recordFailure(state, key, now + 31_000);
    expect(secondsLocked(state, key, now + 31_000)).toBe(60);
    expect(secondsLocked(clearFailures(state, key), key, now + 31_000)).toBe(0);
  });

  it('does not store the email itself', () => {
    expect(key).toMatch(/^[0-9a-f]{32}$/);
    expect(JSON.stringify(recordFailure({}, key, now))).not.toContain('demo');
  });

  it('rebuilds the saved table safely', () => {
    const clean = sanitizeThrottle(
      {
        [key]: { failures: 3, locks: 1, lockedUntil: now + 10 ** 12, lastFailureAt: now },
        'not-a-hash': { failures: 1, locks: 0, lockedUntil: 0, lastFailureAt: now },
        ['f'.repeat(32)]: 'garbage',
      },
      now,
    );
    expect(Object.keys(clean)).toEqual([key]);
    // A lock far in the future is cut down to the longest real lock (15 minutes).
    expect(secondsLocked(clean, key, now)).toBe(15 * 60);
    expect(sanitizeThrottle(null, now)).toEqual({});
  });
});

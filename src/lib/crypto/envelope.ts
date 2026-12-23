import { utf8Decode, utf8Encode } from './bytes';

/**
 * Authenticated encryption (AES-256-GCM) of the text the app stores, in a small versioned envelope.
 *
 * The cipher itself is passed in: the app uses the phone's native AES (deviceCipher.ts), the tests use Node's.
 * Each record is bound to its storage key through GCM's "associated data", so an encrypted record copied under
 * another key (say, one person's progress pasted over another's) fails to open instead of being accepted.
 */
export interface Cipher {
  /** Encrypts with a fresh random nonce. Returns nonce + ciphertext + tag as base64. */
  seal(plaintext: Uint8Array, associatedData: Uint8Array): Promise<string>;
  /** Decrypts and verifies; throws if the data, the key or the associated data do not match. */
  open(sealedBase64: string, associatedData: Uint8Array): Promise<Uint8Array>;
}

/** "hw" + format version. A future format gets a new prefix, so old records are recognised as old. */
export const ENVELOPE_PREFIX = 'hw1.';

const associatedDataFor = (context: string) => utf8Encode(`hopwise:${context}`);

export async function sealText(cipher: Cipher, plaintext: string, context: string): Promise<string> {
  return ENVELOPE_PREFIX + (await cipher.seal(utf8Encode(plaintext), associatedDataFor(context)));
}

/**
 * Returns the decrypted text, or null when the record can't be trusted: not an envelope, tampered with,
 * encrypted under a different key, or moved from another storage key. Callers treat null as "nothing saved".
 */
export async function openText(cipher: Cipher, envelope: string, context: string): Promise<string | null> {
  if (!envelope.startsWith(ENVELOPE_PREFIX)) return null;
  try {
    const bytes = await cipher.open(envelope.slice(ENVELOPE_PREFIX.length), associatedDataFor(context));
    return utf8Decode(bytes);
  } catch {
    return null;
  }
}

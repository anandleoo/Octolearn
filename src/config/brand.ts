/**
 * The product's identity, in one place. app.json repeats the name, scheme and colours because Expo reads
 * that file at build time; `src/__tests__/brand.test.ts` fails if the two ever disagree.
 */
export const BRAND = {
  name: 'Hopwise',
  /** Shown under the logo on the sign-in screens. */
  tagline: 'Хичээл бүр нэг алхам',
  /** Deep-link scheme: hopwise://lesson/u1-l1 */
  scheme: 'hopwise',
} as const;

/** Prefix of every key this app writes to the device, so nothing collides with another app's data. */
const STORAGE_NAMESPACE = 'hopwise';

/**
 * Every storage key the app uses. The version suffix changes whenever the stored shape changes,
 * so an old file is never read as if it had the new shape.
 */
export const STORAGE_KEYS = {
  /** Encrypted: the local accounts table. */
  users: `${STORAGE_NAMESPACE}.users.v2`,
  /** Encrypted: one progress file per account. */
  progress: (userId: string) => `${STORAGE_NAMESPACE}.progress.v2.${userId}`,
  /** Where progress "saves" go while nobody is signed in: a key that is never written (see progressStore). */
  progressNobody: `${STORAGE_NAMESPACE}.progress.v2.nobody`,
  /** Encrypted: failed sign-in counters, so a lockout survives closing the app. */
  loginThrottle: `${STORAGE_NAMESPACE}.login-throttle.v1`,
  /** Plain: theme, vibration and video skip length. Nothing personal. */
  settings: `${STORAGE_NAMESPACE}.settings.v1`,
  /** Keychain / Keystore: the signed-in session. */
  session: `${STORAGE_NAMESPACE}.session.v2`,
  /** Keychain / Keystore: the email "Remember me" fills in. */
  rememberedEmail: `${STORAGE_NAMESPACE}.remembered-email.v1`,
  /** Keychain / Keystore: the AES-256 key that encrypts everything marked "Encrypted" above. */
  deviceKey: `${STORAGE_NAMESPACE}.device-key.v1`,
} as const;

/**
 * Key prefixes written by the app before it was renamed. Those builds kept accounts and progress
 * unencrypted, so the rebranded app deletes any copy it finds instead of leaving it readable on the device.
 */
export const LEGACY_STORAGE_PREFIXES = ['octolearn.'] as const;

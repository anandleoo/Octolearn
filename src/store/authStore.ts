import { create } from 'zustand';

import { STORAGE_KEYS } from '@/config/brand';
import { encryptedStorage } from '@/db/encryptedStorage';
import { mutateUsers, readUsers, removeLegacyData } from '@/db/userDb';
import { newId, newSaltHex } from '@/lib/crypto/random';
import {
  clearFailures,
  recordFailure,
  sanitizeThrottle,
  secondsLocked,
  throttleKey,
  type ThrottleState,
} from '@/lib/loginThrottle';
import { DECOY_PASSWORD_HASH, hashPassword, needsRehash, verifyPassword } from '@/lib/passwordHash';
import { secureStorage } from '@/lib/secureStorage';
import { sanitizeBio, sanitizeName } from '@/lib/security';
import { createSession, readSession } from '@/lib/session';
import type { UserRecord } from '@/lib/users';
import { normalizeEmail, validateEmail, validateName, validatePassword } from '@/lib/validation';
import { deleteProgressFor, detachProgress, loadProgressFor } from '@/store/progressStore';

/** What the screens may see. The password hash never leaves the database layer. */
export interface Account {
  id: string;
  name: string;
  email: string;
  bio: string;
  createdAt: string;
}

export type AuthResult = { ok: true } | { ok: false; error: string };
const fail = (error: string): AuthResult => ({ ok: false, error });

/** Skeleton screens stay at least this long, so loading reads as intentional instead of a flicker. */
const MIN_SKELETON_MS = 500;

const MESSAGES = {
  badLogin: 'Имэйл эсвэл нууц үг буруу байна',
  locked: (seconds: number) => `Олон удаа буруу оруулсан. ${seconds} секундын дараа дахин оролдоно уу`,
  signInRequired: 'Нэвтэрсэн байх шаардлагатай',
  emailTaken: 'Энэ имэйл хаяг бүртгэлтэй байна',
  wrongPassword: 'Нууц үг буруу байна',
  wrongCurrentPassword: 'Одоогийн нууц үг буруу байна',
  passwordForEmail: 'Имэйл солихын тулд нууц үгээ оруулна уу',
  /** Shown for anything unexpected; the details are logged, never shown. */
  unexpected: 'Алдаа гарлаа. Дахин оролдоно уу',
} as const;

const toAccount = ({ id, name, email, bio, createdAt }: UserRecord): Account => ({ id, name, email, bio, createdAt });

/** The signed-in user (and an expiry) lives in the OS secure store, never in plain storage. */
const session = {
  save: (userId: string) => secureStorage.set(STORAGE_KEYS.session, createSession(userId, Date.now())),
  read: async () => readSession(await secureStorage.get(STORAGE_KEYS.session), Date.now()),
  clear: () => secureStorage.remove(STORAGE_KEYS.session),
};

/** The email "Remember me" pre-fills on the sign-in form. Survives signing out; cleared if Remember me is off. */
const remembered = {
  save: (email: string) => secureStorage.set(STORAGE_KEYS.rememberedEmail, email),
  read: () => secureStorage.get(STORAGE_KEYS.rememberedEmail),
  clear: () => secureStorage.remove(STORAGE_KEYS.rememberedEmail),
};

/** Failed sign-in counters, saved encrypted so a lockout survives closing the app. */
const throttle = {
  async load(): Promise<ThrottleState> {
    try {
      const text = await encryptedStorage.getItem(STORAGE_KEYS.loginThrottle);
      return sanitizeThrottle(text ? JSON.parse(text) : null, Date.now());
    } catch {
      return {};
    }
  },
  async save(state: ThrottleState): Promise<void> {
    try {
      await encryptedStorage.setItem(STORAGE_KEYS.loginThrottle, JSON.stringify(state));
    } catch {
      // Losing one counter update is better than blocking sign-in.
    }
  },
};

/** Runs an action and turns any unexpected error into a generic message (the details go to the dev console). */
async function guarded(action: () => Promise<AuthResult>): Promise<AuthResult> {
  try {
    return await action();
  } catch (error) {
    if (__DEV__) console.warn('[auth]', error);
    return fail(MESSAGES.unexpected);
  }
}

interface AuthState {
  /** loading = still reading the saved session at app start. */
  status: 'loading' | 'signedOut' | 'signedIn';
  user: Account | null;
  /** Email saved by "Remember me" (null when off), used to pre-fill the sign-in form. */
  rememberedEmail: string | null;
  /** False while this account's saved progress is still loading; screens show skeletons until it is true. */
  progressReady: boolean;
  restore: () => Promise<void>;
  signUp: (input: { name: string; email: string; password: string; remember: boolean }) => Promise<AuthResult>;
  signIn: (input: { email: string; password: string; remember: boolean }) => Promise<AuthResult>;
  signOut: () => Promise<void>;
  /** Changing the email needs the current password; name and bio do not. */
  updateProfile: (input: { name: string; email: string; bio: string; password?: string }) => Promise<AuthResult>;
  changePassword: (current: string, next: string) => Promise<AuthResult>;
  deleteAccount: (password: string) => Promise<AuthResult>;
}

export const useAuthStore = create<AuthState>()((set, get) => {
  /**
   * Load this account's progress and show the signed-in screens.
   * With "Remember me" the session and email are saved on the device; without it the sign-in lasts only until the app closes.
   */
  const enter = async (record: UserRecord, remember: boolean) => {
    // Show the app right away with skeleton placeholders, and fill it in once the saved progress has loaded.
    set({ status: 'signedIn', user: toAccount(record), progressReady: false, rememberedEmail: remember ? record.email : null });
    await Promise.all([loadProgressFor(record.id), new Promise((resolve) => setTimeout(resolve, MIN_SKELETON_MS))]);
    if (remember) {
      await session.save(record.id);
      await remembered.save(record.email);
    } else {
      await session.clear();
      await remembered.clear();
    }
    set({ progressReady: true });
  };

  /** Re-checks a password against the stored hash. Used before anything sensitive. */
  const passwordMatches = async (userId: string, password: string) => {
    const record = (await readUsers()).find((u) => u.id === userId);
    return record ? verifyPassword(password, record.passwordHash) : false;
  };

  return {
    status: 'loading',
    user: null,
    rememberedEmail: null,
    progressReady: false,

    restore: async () => {
      try {
        await removeLegacyData();
        const [userId, email] = await Promise.all([session.read(), remembered.read()]);
        const record = userId ? (await readUsers()).find((u) => u.id === userId) : undefined;
        // Entering again also renews the session, so a learner who keeps using the app stays signed in.
        if (record) await enter(record, true);
        else set({ status: 'signedOut', user: null, rememberedEmail: email });
      } catch (error) {
        if (__DEV__) console.warn('[auth] restore failed', error);
        set({ status: 'signedOut', user: null });
      }
    },

    signUp: ({ name, email, password, remember }) =>
      guarded(async () => {
        const problem = validateName(name) ?? validateEmail(email) ?? validatePassword(password);
        if (problem) return fail(problem);

        const address = normalizeEmail(email);
        const record: UserRecord = {
          id: newId(),
          name: sanitizeName(name) ?? '',
          email: address,
          bio: '',
          passwordHash: await hashPassword(password, newSaltHex()),
          createdAt: new Date().toISOString(),
        };
        const created = await mutateUsers((users) =>
          users.some((u) => u.email === address) ? { users, result: false } : { users: [...users, record], result: true },
        );
        if (!created) return fail(MESSAGES.emailTaken);
        await enter(record, remember);
        return { ok: true };
      }),

    signIn: ({ email, password, remember }) =>
      guarded(async () => {
        const address = normalizeEmail(email);
        if (!address || !password) return fail(MESSAGES.badLogin);
        const key = throttleKey(address);
        const attempts = await throttle.load();
        const wait = secondsLocked(attempts, key, Date.now());
        if (wait > 0) return fail(MESSAGES.locked(wait));

        const record = (await readUsers()).find((u) => u.email === address);
        // Check a decoy hash when the email is unknown, so the answer takes the same time and reveals nothing.
        const hashStarted = Date.now();
        const matches = await verifyPassword(password, record?.passwordHash ?? DECOY_PASSWORD_HASH);
        // For tuning PASSWORD_HASH_COST on real phones: aim for well under a second on a mid-range device.
        if (__DEV__) console.info(`[auth] password check took ${Date.now() - hashStarted} ms`);
        if (!record || !matches) {
          await throttle.save(recordFailure(attempts, key, Date.now()));
          return fail(MESSAGES.badLogin);
        }
        await throttle.save(clearFailures(attempts, key));

        // Hashes made with an older, cheaper cost are upgraded while the password is at hand.
        if (needsRehash(record.passwordHash)) {
          const upgraded = await hashPassword(password, newSaltHex());
          await mutateUsers((users) => ({
            users: users.map((u) => (u.id === record.id ? { ...u, passwordHash: upgraded } : u)),
            result: null,
          }));
        }
        await enter(record, remember);
        return { ok: true };
      }),

    signOut: async () => {
      await session.clear();
      detachProgress();
      set({ status: 'signedOut', user: null, progressReady: false });
    },

    updateProfile: ({ name, email, bio, password }) =>
      guarded(async () => {
        const user = get().user;
        if (!user) return fail(MESSAGES.signInRequired);
        const problem = validateName(name) ?? validateEmail(email);
        if (problem) return fail(problem);

        const cleanName = sanitizeName(name) ?? '';
        const cleanBio = sanitizeBio(bio);
        const address = normalizeEmail(email);
        if (address !== user.email) {
          if (!password) return fail(MESSAGES.passwordForEmail);
          if (!(await passwordMatches(user.id, password))) return fail(MESSAGES.wrongPassword);
        }

        const saved = await mutateUsers((users) => {
          if (users.some((u) => u.id !== user.id && u.email === address)) return { users, result: false };
          return {
            users: users.map((u) => (u.id === user.id ? { ...u, name: cleanName, email: address, bio: cleanBio } : u)),
            result: true,
          };
        });
        if (!saved) return fail(MESSAGES.emailTaken);
        // Keep the remembered email in step with the new address.
        if (get().rememberedEmail === user.email) {
          await remembered.save(address);
          set({ rememberedEmail: address });
        }
        set({ user: { ...user, name: cleanName, email: address, bio: cleanBio } });
        return { ok: true };
      }),

    changePassword: (current, next) =>
      guarded(async () => {
        const user = get().user;
        if (!user) return fail(MESSAGES.signInRequired);
        const error = validatePassword(next);
        if (error) return fail(error);
        if (!(await passwordMatches(user.id, current))) return fail(MESSAGES.wrongCurrentPassword);
        const passwordHash = await hashPassword(next, newSaltHex());
        await mutateUsers((users) => ({
          users: users.map((u) => (u.id === user.id ? { ...u, passwordHash } : u)),
          result: null,
        }));
        return { ok: true };
      }),

    deleteAccount: (password) =>
      guarded(async () => {
        const user = get().user;
        if (!user) return fail(MESSAGES.signInRequired);
        if (!(await passwordMatches(user.id, password))) return fail(MESSAGES.wrongPassword);
        await mutateUsers((users) => ({ users: users.filter((u) => u.id !== user.id), result: null }));
        await session.clear();
        await remembered.clear();
        detachProgress(); // first stop saving into the file, then delete it
        await deleteProgressFor(user.id);
        set({ status: 'signedOut', user: null, rememberedEmail: null, progressReady: false });
        return { ok: true };
      }),
  };
});

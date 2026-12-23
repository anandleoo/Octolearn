import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

import { LEGACY_STORAGE_PREFIXES, STORAGE_KEYS } from '@/config/brand';
import seed from '@/data/users.json';
import { sanitizeUsers, type UserRecord } from '@/lib/users';

import { encryptedStorage } from './encryptedStorage';

/**
 * The on-device accounts table, stored as one encrypted JSON document (see encryptedStorage).
 * Moving accounts to a server later means re-implementing `readUsers` and `mutateUsers`; no screen touches storage.
 *
 * The demo account (data/users.json) is added on first launch only while app.json's `extra.demoAccount` is true.
 * Its password is public, so turn that flag off for any build real learners use.
 */
const demoAccountEnabled = Constants.expoConfig?.extra?.demoAccount === true;

export async function readUsers(): Promise<UserRecord[]> {
  try {
    const text = await encryptedStorage.getItem(STORAGE_KEYS.users);
    if (text === null) return demoAccountEnabled ? sanitizeUsers(seed) : [];
    return sanitizeUsers(JSON.parse(text));
  } catch (error) {
    if (__DEV__) console.warn('[userDb] could not read accounts', error);
    return [];
  }
}

async function writeUsers(users: UserRecord[]): Promise<void> {
  await encryptedStorage.setItem(STORAGE_KEYS.users, JSON.stringify({ users }));
}

/** Writes are queued one after another, so two quick actions can never overwrite each other. */
let queue: Promise<unknown> = Promise.resolve();

/** Read, change and save the users in one safe step. Whatever `change` returns is passed back to the caller. */
export function mutateUsers<T>(change: (users: UserRecord[]) => { users: UserRecord[]; result: T }): Promise<T> {
  const run = queue.then(async () => {
    const { users, result } = change(await readUsers());
    await writeUsers(users);
    return result;
  });
  queue = run.catch(() => undefined);
  return run;
}

/**
 * Deletes data left by the app's builds from before the rename. Those kept accounts and progress unencrypted,
 * and their password hashes are no longer accepted, so the copies are removed rather than left readable.
 */
export async function removeLegacyData(): Promise<void> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const legacy = keys.filter((key) => LEGACY_STORAGE_PREFIXES.some((prefix) => key.startsWith(prefix)));
    if (legacy.length > 0) await AsyncStorage.multiRemove(legacy);
  } catch {
    // Not worth stopping the app over; it will try again on the next launch.
  }
}

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * Small key/value store for secrets: the encryption key, the session and the remembered email.
 * On iOS and Android it is the operating system's secure storage (Keychain / Keystore), limited to
 * "this device, while unlocked": entries are never copied to a backup or restored onto another phone.
 * Browsers have no such store, so the web build falls back to localStorage. That is fine for the web demo,
 * but it is not real protection: anything running on the page can read it.
 */
const OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

const isWeb = Platform.OS === 'web';

export const secureStorage = {
  /** Null when missing or unreadable: a blocked store must never crash sign-in. */
  async get(key: string): Promise<string | null> {
    try {
      return isWeb ? await AsyncStorage.getItem(key) : await SecureStore.getItemAsync(key, OPTIONS);
    } catch {
      return null;
    }
  },

  /** For values the app can live without (the session, the remembered email): failures are ignored. */
  async set(key: string, value: string): Promise<void> {
    try {
      await secureStorage.setOrThrow(key, value);
    } catch {
      // The user just won't be remembered.
    }
  },

  /** For values that must be saved (the encryption key): the caller has to know if it failed. */
  async setOrThrow(key: string, value: string): Promise<void> {
    if (isWeb) await AsyncStorage.setItem(key, value);
    else await SecureStore.setItemAsync(key, value, OPTIONS);
  },

  async remove(key: string): Promise<void> {
    try {
      if (isWeb) await AsyncStorage.removeItem(key);
      else await SecureStore.deleteItemAsync(key, OPTIONS);
    } catch {
      // Nothing to clean up, or nothing we can do.
    }
  },
};

import AsyncStorage from '@react-native-async-storage/async-storage';

import { getDeviceCipher } from '@/lib/crypto/deviceCipher';
import { openText, sealText } from '@/lib/crypto/envelope';

/**
 * Key/value storage whose values are encrypted before they reach the device's disk (AES-256-GCM, see
 * lib/crypto). Same shape as Zustand's StateStorage, so it plugs straight into `persist`.
 * A value that fails to decrypt (tampered with, or written under another key) reads as missing.
 */
export const encryptedStorage = {
  async getItem(name: string): Promise<string | null> {
    const stored = await AsyncStorage.getItem(name);
    if (stored === null) return null;
    const opened = await openText(await getDeviceCipher(), stored, name);
    if (opened === null && __DEV__) console.warn(`[storage] ${name} could not be decrypted and was ignored`);
    return opened;
  },

  async setItem(name: string, value: string): Promise<void> {
    await AsyncStorage.setItem(name, await sealText(await getDeviceCipher(), value, name));
  },

  async removeItem(name: string): Promise<void> {
    await AsyncStorage.removeItem(name);
  },
};

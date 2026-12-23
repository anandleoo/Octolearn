import { AESEncryptionKey, AESKeySize, AESSealedData, aesDecryptAsync, aesEncryptAsync } from 'expo-crypto';

import { STORAGE_KEYS } from '@/config/brand';
import { secureStorage } from '@/lib/secureStorage';

import type { Cipher } from './envelope';

/**
 * The device's data key: 256 random bits made on first launch and kept in the Keychain / Keystore
 * (see secureStorage). AES-GCM runs natively: CryptoKit on iOS, javax.crypto on Android, WebCrypto on the web.
 * The key never leaves secure storage except into this module's memory.
 */
async function loadOrCreateKey(): Promise<AESEncryptionKey> {
  const saved = await secureStorage.get(STORAGE_KEYS.deviceKey);
  if (saved) {
    try {
      return await AESEncryptionKey.import(saved, 'base64');
    } catch {
      // A damaged key can't open anything anyway; replace it so new data is protected again.
    }
  }
  const key = await AESEncryptionKey.generate(AESKeySize.AES256);
  // Must succeed: data sealed with a key that was never saved would be lost at the next launch.
  await secureStorage.setOrThrow(STORAGE_KEYS.deviceKey, await key.encoded('base64'));
  return key;
}

function cipherFor(key: AESEncryptionKey): Cipher {
  return {
    async seal(plaintext, associatedData) {
      const sealed = await aesEncryptAsync(plaintext, key, { additionalData: associatedData });
      return sealed.combined('base64');
    },
    async open(sealedBase64, associatedData) {
      const sealed = AESSealedData.fromCombined(sealedBase64);
      return aesDecryptAsync(sealed, key, { output: 'bytes', additionalData: associatedData });
    },
  };
}

/**
 * One shared promise, so two first-launch callers can't each create (and save) a different key.
 * If loading fails, the next call tries again instead of remembering the failure.
 */
let pending: Promise<Cipher> | null = null;

export function getDeviceCipher(): Promise<Cipher> {
  if (!pending) {
    pending = loadOrCreateKey()
      .then(cipherFor)
      .catch((error: unknown) => {
        pending = null;
        throw error;
      });
  }
  return pending;
}

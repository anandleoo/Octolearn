import { bytesToHex } from '@noble/hashes/utils.js';
import * as Crypto from 'expo-crypto';

import { SALT_BYTES } from '../passwordHash';

/** Randomness from the operating system's secure generator (never Math.random) for salts and ids. */
export const newSaltHex = (): string => bytesToHex(Crypto.getRandomBytes(SALT_BYTES));

export const newId = (): string => Crypto.randomUUID();

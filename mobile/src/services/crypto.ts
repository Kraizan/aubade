import * as Crypto from 'expo-crypto';
import nacl from 'tweetnacl';
import {
  decodeBase64,
  decodeUTF8,
  encodeBase64,
  encodeUTF8,
} from 'tweetnacl-util';

// Wire expo-crypto's CSPRNG into TweetNaCl so keygen & nonces work in React Native
nacl.setPRNG((x: Uint8Array, n: number) => {
  const bytes = Crypto.getRandomBytes(n);
  for (let i = 0; i < n; i++) {
    x[i] = bytes[i];
  }
});

const RECOVERY_WORDS = [
  'amber', 'breeze', 'cedar', 'cloud', 'comet', 'coral', 'dawn', 'drift',
  'echo', 'ember', 'fern', 'flame', 'frost', 'glade', 'harbor', 'haven',
  'ivory', 'jade', 'lantern', 'linden', 'lotus', 'lunar', 'maple', 'meadow',
  'mist', 'nectar', 'oasis', 'olive', 'opal', 'orbit', 'pebble', 'petal',
  'pine', 'prism', 'quartz', 'rain', 'ridge', 'river', 'saffron', 'sage',
  'shell', 'silver', 'solace', 'spark', 'star', 'stone', 'stream', 'summit',
  'sunbeam', 'timber', 'tulip', 'velvet', 'violet', 'wave', 'willow', 'zephyr',
];

export interface EncryptedPayload {
  ciphertext: string;
  nonce: string;
}

export function generateRoomMasterKey(): string {
  const key = Crypto.getRandomBytes(nacl.secretbox.keyLength);
  return encodeBase64(key);
}

export function generateIdentityKeyPair(): {
  publicKey: string;
  secretKey: string;
} {
  const kp = nacl.box.keyPair();
  return {
    publicKey: encodeBase64(kp.publicKey),
    secretKey: encodeBase64(kp.secretKey),
  };
}

export function encryptWithRoomKey(
  plaintext: string,
  roomKeyB64: string
): EncryptedPayload {
  const nonce = Crypto.getRandomBytes(nacl.secretbox.nonceLength);
  const messageUint8 = decodeUTF8(plaintext);
  const keyUint8 = decodeBase64(roomKeyB64);
  const box = nacl.secretbox(messageUint8, nonce, keyUint8);
  return {
    ciphertext: encodeBase64(box),
    nonce: encodeBase64(nonce),
  };
}

export function decryptWithRoomKey(
  ciphertextB64: string,
  nonceB64: string,
  roomKeyB64: string
): string | null {
  try {
    const box = decodeBase64(ciphertextB64);
    const nonce = decodeBase64(nonceB64);
    const keyUint8 = decodeBase64(roomKeyB64);
    const decrypted = nacl.secretbox.open(box, nonce, keyUint8);
    if (!decrypted) return null;
    return encodeUTF8(decrypted);
  } catch {
    return null;
  }
}

export async function hashPin(pin: string, salt: string): Promise<string> {
  return Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    `${salt}:${pin}`
  );
}

export function generatePartnerCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = Crypto.getRandomBytes(6);
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += alphabet[bytes[i] % alphabet.length];
  }
  return code;
}

export function generateRecoveryPhrase(): string[] {
  const bytes = Crypto.getRandomBytes(12);
  const words: string[] = [];
  for (let i = 0; i < 12; i++) {
    words.push(RECOVERY_WORDS[bytes[i] % RECOVERY_WORDS.length]);
  }
  return words;
}

import nacl from 'tweetnacl';
import { decodeBase64, encodeBase64 } from 'tweetnacl-util';
import * as Crypto from 'expo-crypto';
import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';
import { supabase } from './supabase';
import { encryptWithRoomKey } from './crypto';
import { AlbumItem } from '../types/app';

const mediaUriCache = new Map<string, string>();

export async function uploadEncryptedMediaToSupabase(params: {
  roomId: string;
  albumId: string;
  uploaderId: string;
  roomKeyB64: string;
  rawBase64: string;
  mimeType: 'image/jpeg' | 'video/mp4';
  caption: string;
}): Promise<AlbumItem | null> {
  if (!supabase) return null;

  const fileKey = Crypto.getRandomBytes(nacl.secretbox.keyLength);
  const fileNonce = Crypto.getRandomBytes(nacl.secretbox.nonceLength);
  const plainBytes = decodeBase64(params.rawBase64);
  const encryptedBytes = nacl.secretbox(plainBytes, fileNonce, fileKey);

  const fileId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const storagePath = `${params.roomId}/${fileId}.enc`;

  const arrayBuf = encryptedBytes.buffer.slice(
    encryptedBytes.byteOffset,
    encryptedBytes.byteOffset + encryptedBytes.byteLength
  );

  const { error: uploadErr } = await supabase.storage
    .from('encrypted-media')
    .upload(storagePath, arrayBuf, {
      contentType: 'application/octet-stream',
      upsert: false,
    });

  if (uploadErr) return null;

  const metaPlain = JSON.stringify({
    fileKey: encodeBase64(fileKey),
    fileNonce: encodeBase64(fileNonce),
    mimeType: params.mimeType,
    caption: params.caption,
  });
  const encMeta = encryptWithRoomKey(metaPlain, params.roomKeyB64);

  const sizeMB = Number((plainBytes.length / (1024 * 1024)).toFixed(2));

  return {
    id: fileId,
    albumId: params.albumId,
    caption: params.caption || 'Private encrypted memory',
    takenAt: 'Just now',
    mimeType: params.mimeType,
    originalSizeMB: Math.max(0.1, sizeMB),
    accentColor: '#6366F1',
    isCachedLocally: true,
    storagePath,
    encryptedMeta: encMeta.ciphertext,
    fileKey: encodeBase64(fileKey),
    fileNonce: encodeBase64(fileNonce),
  };
}

export async function downloadAndDecryptMedia(params: {
  storagePath: string;
  fileKeyB64: string;
  fileNonceB64: string;
  mimeType: AlbumItem['mimeType'];
}): Promise<string | null> {
  const memHit = mediaUriCache.get(params.storagePath);
  if (memHit) return memHit;

  const ext = params.mimeType === 'video/mp4' ? '.mp4' : '.jpg';
  const safeName = params.storagePath.replace(/[^a-zA-Z0-9_-]/g, '_');
  const cachePath =
    Platform.OS !== 'web' && FileSystem.cacheDirectory
      ? `${FileSystem.cacheDirectory}aubade-media-${safeName}${ext}`
      : null;

  if (cachePath) {
    const info = await FileSystem.getInfoAsync(cachePath).catch(() => null);
    if (info?.exists) {
      mediaUriCache.set(params.storagePath, cachePath);
      return cachePath;
    }
  }

  if (!supabase) return null;
  const { data, error } = await supabase.storage
    .from('encrypted-media')
    .download(params.storagePath);
  if (error || !data) return null;

  let buf: Uint8Array;
  if (
    typeof (data as unknown as { arrayBuffer?: () => Promise<ArrayBuffer> })
      .arrayBuffer === 'function'
  ) {
    buf = new Uint8Array(await data.arrayBuffer());
  } else {
    buf = await new Promise<Uint8Array>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (reader.result instanceof ArrayBuffer) {
          resolve(new Uint8Array(reader.result));
        } else if (typeof reader.result === 'string') {
          const b64 = reader.result.split(',')[1] ?? '';
          resolve(decodeBase64(b64));
        } else {
          reject(new Error('Unsupported FileReader result'));
        }
      };
      reader.onerror = () => reject(reader.error ?? new Error('FileReader error'));
      reader.readAsDataURL(data);
    });
  }

  const opened = nacl.secretbox.open(
    buf,
    decodeBase64(params.fileNonceB64),
    decodeBase64(params.fileKeyB64)
  );
  if (!opened) return null;

  const b64 = encodeBase64(opened);
  if (cachePath) {
    try {
      await FileSystem.writeAsStringAsync(cachePath, b64, {
        encoding: FileSystem.EncodingType.Base64,
      });
      mediaUriCache.set(params.storagePath, cachePath);
      return cachePath;
    } catch {
      // Fallback to data URI if cache write fails
    }
  }

  const dataUri = `data:${params.mimeType};base64,${b64}`;
  mediaUriCache.set(params.storagePath, dataUri);
  return dataUri;
}

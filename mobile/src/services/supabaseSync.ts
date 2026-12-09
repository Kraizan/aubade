import nacl from 'tweetnacl';
import { decodeBase64, encodeBase64 } from 'tweetnacl-util';
import * as Crypto from 'expo-crypto';
import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';
import { supabase, isSupabaseConfigured } from './supabase';
import {
  decryptWithRoomKey,
  encryptWithRoomKey,
  generateIdentityKeyPair,
} from './crypto';
import {
  AlbumItem,
  ChatMessage,
  DateEvent,
  DisguiseTheme,
  PartnerCheatSheet,
  RolePreset,
} from '../types/app';

const API_URL =
  process.env.EXPO_PUBLIC_API_URL ??
  'https://cyfujwwyuhrrehkhkwfa.supabase.co/functions/v1/api';

async function getAccessToken(): Promise<string | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  const { data: sessionData } = await supabase.auth.getSession();
  if (sessionData.session?.access_token) {
    return sessionData.session.access_token;
  }
  const { data, error } = await supabase.auth.signInAnonymously();
  if (error || !data.session) return null;
  return data.session.access_token;
}

async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T | null> {
  const token = await getAccessToken();
  if (!token) return null;
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(options.headers ?? {}),
    },
  });
  if (!res.ok) return null;
  return (await res.json()) as T;
}

export async function ensureAnonymousSession(): Promise<string | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  const { data: sessionData } = await supabase.auth.getSession();
  if (sessionData.session?.user?.id) {
    return sessionData.session.user.id;
  }
  const { data, error } = await supabase.auth.signInAnonymously();
  if (error || !data.user) return null;
  return data.user.id;
}

export async function createCloudCoupleRoom(params: {
  inviteCode: string;
  rolePreset: RolePreset;
  disguiseTheme: DisguiseTheme;
}): Promise<{
  roomId: string;
  userId: string;
  publicKey: string;
  secretKey: string;
} | null> {
  const { publicKey, secretKey } = generateIdentityKeyPair();
  const res = await apiFetch<{ roomId: string; userId: string }>('/rooms', {
    method: 'POST',
    body: JSON.stringify({
      inviteCode: params.inviteCode,
      rolePreset: params.rolePreset,
      disguiseTheme: params.disguiseTheme,
      publicKey,
    }),
  });
  if (!res) return null;
  return { roomId: res.roomId, userId: res.userId, publicKey, secretKey };
}

export async function joinCloudCoupleRoom(params: {
  inviteCode: string;
  rolePreset: RolePreset;
  disguiseTheme: DisguiseTheme;
}): Promise<{
  roomId: string;
  userId: string;
  publicKey: string;
  secretKey: string;
} | null> {
  const { publicKey, secretKey } = generateIdentityKeyPair();
  const res = await apiFetch<{ roomId: string; userId: string }>(
    '/rooms/join',
    {
      method: 'POST',
      body: JSON.stringify({
        inviteCode: params.inviteCode,
        rolePreset: params.rolePreset,
        disguiseTheme: params.disguiseTheme,
        publicKey,
      }),
    }
  );
  if (!res) return null;
  return { roomId: res.roomId, userId: res.userId, publicKey, secretKey };
}

export async function checkPartnerJoinedAndSealKey(params: {
  roomId: string;
  myUserId: string;
  mySecretKeyB64: string;
  roomMasterKeyB64: string;
}): Promise<boolean> {
  const res = await apiFetch<{
    partner: { user_id: string; public_key: string } | null;
  }>(`/rooms/${params.roomId}/partner-key`);

  if (!res?.partner) return false;

  const nonce = Crypto.getRandomBytes(nacl.box.nonceLength);
  const sealed = nacl.box(
    decodeBase64(params.roomMasterKeyB64),
    nonce,
    decodeBase64(res.partner.public_key),
    decodeBase64(params.mySecretKeyB64)
  );

  const postRes = await apiFetch<{ ok: boolean }>(
    `/rooms/${params.roomId}/key-envelope`,
    {
      method: 'POST',
      body: JSON.stringify({
        recipientUserId: res.partner.user_id,
        encryptedRoomKey: encodeBase64(sealed),
        nonce: encodeBase64(nonce),
      }),
    }
  );
  return Boolean(postRes?.ok);
}

export async function fetchAndUnsealRoomKey(params: {
  roomId: string;
  myUserId: string;
  mySecretKeyB64: string;
}): Promise<string | null> {
  const res = await apiFetch<{
    envelope: {
      encrypted_room_key: string;
      nonce: string;
      sender_public_key: string;
    } | null;
  }>(`/rooms/${params.roomId}/key-envelope`);

  const env = res?.envelope;
  if (!env) return null;

  const opened = nacl.box.open(
    decodeBase64(env.encrypted_room_key),
    decodeBase64(env.nonce),
    decodeBase64(env.sender_public_key),
    decodeBase64(params.mySecretKeyB64)
  );

  return opened ? encodeBase64(opened) : null;
}

interface EncryptedMessagePayload {
  text: string;
  isWhisper?: boolean;
  replyTo?: {
    id: string;
    sender: 'me' | 'partner';
    text: string;
    clickId?: string;
    imageUri?: string;
  };
  reaction?: string;
  voiceDurationSec?: number;
  imageUri?: string;
  audioUri?: string;
}

export async function sendEncryptedMessageToCloud(params: {
  roomId: string;
  senderId: string;
  roomKeyB64: string;
  message: ChatMessage;
}): Promise<{ id: string; created_at: string } | null> {
  const payloadObj: EncryptedMessagePayload = {
    text: params.message.text,
    isWhisper: params.message.isWhisper,
    replyTo: params.message.replyTo,
    reaction: params.message.reaction,
    voiceDurationSec: params.message.voiceDurationSec,
    imageUri: params.message.imageUri,
    audioUri: params.message.audioUri,
  };
  const { ciphertext, nonce } = encryptWithRoomKey(
    JSON.stringify(payloadObj),
    params.roomKeyB64
  );
  return await apiFetch<{ id: string; created_at: string }>(
    `/rooms/${params.roomId}/messages`,
    {
      method: 'POST',
      body: JSON.stringify({
        messageType: params.message.messageType,
        ciphertext,
        nonce,
        isViewOnce: params.message.isViewOnce ?? false,
      }),
    }
  );
}

export async function updateCloudMessage(params: {
  roomId: string;
  messageId: string;
  roomKeyB64: string;
  message?: ChatMessage;
  markViewed?: boolean;
}): Promise<void> {
  const body: { ciphertext?: string; nonce?: string; markViewed?: boolean } = {};
  if (params.markViewed) {
    body.markViewed = true;
  }
  if (params.message) {
    const payloadObj: EncryptedMessagePayload = {
      text: params.message.text,
      isWhisper: params.message.isWhisper,
      replyTo: params.message.replyTo,
      reaction: params.message.reaction,
      voiceDurationSec: params.message.voiceDurationSec,
      imageUri: params.message.imageUri,
      audioUri: params.message.audioUri,
    };
    const encrypted = encryptWithRoomKey(
      JSON.stringify(payloadObj),
      params.roomKeyB64
    );
    body.ciphertext = encrypted.ciphertext;
    body.nonce = encrypted.nonce;
  }
  await apiFetch(`/rooms/${params.roomId}/messages/${params.messageId}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

export async function deleteCloudMessage(params: {
  roomId: string;
  messageId: string;
}): Promise<void> {
  await apiFetch(`/rooms/${params.roomId}/messages/${params.messageId}`, {
    method: 'DELETE',
  });
}

const decryptedMsgCache = new Map<string, ChatMessage>();
const decryptedRecordCache = new Map<
  string,
  { recordType: string; data: unknown; ownerId?: string }
>();
const mediaUriCache = new Map<string, string>();

export async function fetchCloudMessages(params: {
  roomId: string;
  myUserId: string;
  roomKeyB64: string;
}): Promise<ChatMessage[]> {
  const res = await apiFetch<{
    messages: {
      id: string;
      sender_id: string;
      message_type: 'text' | 'voice' | 'image';
      ciphertext: string;
      nonce: string;
      is_view_once: boolean;
      viewed_at: string | null;
      created_at: string;
    }[];
  }>(`/rooms/${params.roomId}/messages`);

  if (!res?.messages) return [];

  const out: ChatMessage[] = [];
  for (const row of res.messages) {
    const cacheKey = `${params.myUserId}:${row.id}:${row.viewed_at ?? ''}:${row.nonce}`;
    const cached = decryptedMsgCache.get(cacheKey);
    if (cached) {
      out.push(cached);
      continue;
    }
    const decrypted = decryptWithRoomKey(row.ciphertext, row.nonce, params.roomKeyB64);
    if (!decrypted) continue;
    try {
      const parsed = JSON.parse(decrypted) as EncryptedMessagePayload;
      const msg: ChatMessage = {
        id: row.id,
        sender: row.sender_id === params.myUserId ? 'me' : 'partner',
        text: parsed.text,
        ciphertext: row.ciphertext,
        nonce: row.nonce,
        createdAt: row.created_at,
        messageType: row.message_type,
        isViewOnce: row.is_view_once,
        isWhisper: parsed.isWhisper ?? false,
        replyTo: parsed.replyTo,
        reaction: parsed.reaction,
        viewed: Boolean(row.viewed_at),
        voiceDurationSec: parsed.voiceDurationSec,
        imageUri: parsed.imageUri,
        audioUri: parsed.audioUri,
      };
      if (decryptedMsgCache.size > 300) decryptedMsgCache.clear();
      decryptedMsgCache.set(cacheKey, msg);
      out.push(msg);
    } catch {
      // ignore malformed
    }
  }
  return out;
}

export function subscribeToRoomMessages(params: {
  roomId: string;
  myUserId: string;
  roomKeyB64: string;
  onMessage: (msg: ChatMessage) => void;
  onUpdate?: (msg: ChatMessage) => void;
  onDelete?: (messageId: string) => void;
}): () => void {
  if (!supabase) return () => {};
  const decodeRow = (row: {
    id: string;
    sender_id: string;
    message_type: 'text' | 'voice' | 'image';
    ciphertext: string;
    nonce: string;
    is_view_once: boolean;
    viewed_at?: string | null;
    created_at: string;
  }): ChatMessage | null => {
    const decrypted = decryptWithRoomKey(
      row.ciphertext,
      row.nonce,
      params.roomKeyB64
    );
    if (!decrypted) return null;
    try {
      const parsed = JSON.parse(decrypted) as EncryptedMessagePayload;
      return {
        id: row.id,
        sender: row.sender_id === params.myUserId ? 'me' : 'partner',
        text: parsed.text,
        ciphertext: row.ciphertext,
        nonce: row.nonce,
        createdAt: row.created_at,
        messageType: row.message_type,
        isViewOnce: row.is_view_once,
        isWhisper: parsed.isWhisper ?? false,
        replyTo: parsed.replyTo,
        reaction: parsed.reaction,
        viewed: Boolean(row.viewed_at),
        voiceDurationSec: parsed.voiceDurationSec,
        imageUri: parsed.imageUri,
        audioUri: parsed.audioUri,
      };
    } catch {
      return null;
    }
  };

  const channel = supabase
    .channel(`room-messages:${params.roomId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
        filter: `room_id=eq.${params.roomId}`,
      },
      (payload) => {
        const row = payload.new as {
          id: string;
          sender_id: string;
          message_type: 'text' | 'voice' | 'image';
          ciphertext: string;
          nonce: string;
          is_view_once: boolean;
          viewed_at?: string | null;
          created_at: string;
        };
        if (row.sender_id === params.myUserId) return;
        const decoded = decodeRow(row);
        if (decoded) params.onMessage(decoded);
      }
    )
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'messages',
        filter: `room_id=eq.${params.roomId}`,
      },
      (payload) => {
        const row = payload.new as {
          id: string;
          sender_id: string;
          message_type: 'text' | 'voice' | 'image';
          ciphertext: string;
          nonce: string;
          is_view_once: boolean;
          viewed_at?: string | null;
          created_at: string;
        };
        const decoded = decodeRow(row);
        if (decoded && params.onUpdate) params.onUpdate(decoded);
      }
    )
    .on(
      'postgres_changes',
      {
        event: 'DELETE',
        schema: 'public',
        table: 'messages',
        filter: `room_id=eq.${params.roomId}`,
      },
      (payload) => {
        const oldRow = payload.old as { id?: string };
        if (oldRow?.id && params.onDelete) params.onDelete(oldRow.id);
      }
    )
    .subscribe();

  return () => {
    supabase?.removeChannel(channel);
  };
}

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

export async function saveAlbumMediaRecord(params: {
  roomId: string;
  albumId: string;
  storagePath: string;
  sizeBytes: number;
  roomKeyB64: string;
  meta: {
    fileKey: string;
    fileNonce: string;
    mimeType: string;
    caption: string;
  };
}): Promise<void> {
  const { ciphertext, nonce } = encryptWithRoomKey(
    JSON.stringify(params.meta),
    params.roomKeyB64
  );
  // Deterministic UUID-safe album ID mapping for built-in albums
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const albumUuid = uuidRegex.test(params.albumId)
    ? params.albumId
    : '00000000-0000-4000-8000-000000000001';

  await apiFetch(`/rooms/${params.roomId}/album-media`, {
    method: 'POST',
    body: JSON.stringify({
      albumId: albumUuid,
      storagePath: params.storagePath,
      sizeBytes: params.sizeBytes,
      encryptedMeta: ciphertext,
      nonce,
    }),
  });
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
  if (typeof (data as unknown as { arrayBuffer?: () => Promise<ArrayBuffer> }).arrayBuffer === 'function') {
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

export async function fetchCloudRecords(params: {
  roomId: string;
  roomKeyB64: string;
}): Promise<
  Array<{
    recordType: string;
    data: unknown;
    ownerId?: string;
  }>
> {
  const res = await apiFetch<{
    records: Array<{
      record_type: string;
      ciphertext: string;
      nonce: string;
      owner_id?: string;
    }>;
  }>(`/rooms/${params.roomId}/records`);
  if (!res?.records) return [];

  const out: Array<{ recordType: string; data: unknown; ownerId?: string }> = [];
  for (const r of res.records) {
    const cacheKey = `${r.record_type}:${r.owner_id ?? ''}:${r.nonce}`;
    const cached = decryptedRecordCache.get(cacheKey);
    if (cached) {
      out.push(cached);
      continue;
    }
    const plain = decryptWithRoomKey(r.ciphertext, r.nonce, params.roomKeyB64);
    if (!plain) continue;
    try {
      const entry = {
        recordType: r.record_type,
        data: JSON.parse(plain),
        ownerId: r.owner_id,
      };
      if (decryptedRecordCache.size > 300) decryptedRecordCache.clear();
      decryptedRecordCache.set(cacheKey, entry);
      out.push(entry);
    } catch {
      // ignore
    }
  }
  return out;
}

export function subscribeToRoomRecords(params: {
  roomId: string;
  myUserId: string;
  roomKeyB64: string;
  onRecord: (recordType: string, data: unknown) => void;
}): () => void {
  if (!supabase) return () => {};
  const channel = supabase
    .channel(`room-records:${params.roomId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'encrypted_records',
        filter: `room_id=eq.${params.roomId}`,
      },
      (payload) => {
        const row = payload.new as {
          owner_id: string;
          record_type: string;
          ciphertext: string;
          nonce: string;
        };
        if (row.owner_id === params.myUserId) return;
        const plain = decryptWithRoomKey(
          row.ciphertext,
          row.nonce,
          params.roomKeyB64
        );
        if (!plain) return;
        try {
          params.onRecord(row.record_type, JSON.parse(plain));
        } catch {
          // ignore
        }
      }
    )
    .subscribe();

  return () => {
    supabase?.removeChannel(channel);
  };
}

export function subscribeToLivePulse(params: {
  roomId: string;
  myUserId: string;
  onPartnerPulse: () => void;
}): { sendPulse: () => void; unsubscribe: () => void } {
  if (!supabase) {
    return { sendPulse: () => {}, unsubscribe: () => {} };
  }
  const channel = supabase
    .channel(`room-live-pulse:${params.roomId}`, {
      config: { broadcast: { self: false } },
    })
    .on('broadcast', { event: 'pulse' }, (payload) => {
      const senderId = (payload?.payload as { senderId?: string } | undefined)
        ?.senderId;
      if (!senderId || senderId === params.myUserId) return;
      params.onPartnerPulse();
    })
    .subscribe();

  return {
    sendPulse: () => {
      channel
        .send({
          type: 'broadcast',
          event: 'pulse',
          payload: { senderId: params.myUserId, ts: Date.now() },
        })
        .catch(() => {});
    },
    unsubscribe: () => {
      supabase?.removeChannel(channel);
    },
  };
}

export async function saveRecoveryBackupToCloud(params: {
  roomId: string;
  roomKeyB64: string;
  recoveryPhrase: string[];
}): Promise<void> {
  const salt = encodeBase64(Crypto.getRandomBytes(16));
  const phraseKeyHex = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    `${salt}:${params.recoveryPhrase.join(' ')}`
  );
  // Derive 32-byte wrapping key from hex digest
  const keyBytes = new Uint8Array(32);
  for (let i = 0; i < 32; i++) {
    keyBytes[i] = parseInt(phraseKeyHex.slice(i * 2, i * 2 + 2), 16);
  }
  const nonce = Crypto.getRandomBytes(nacl.secretbox.nonceLength);
  const wrapped = nacl.secretbox(
    decodeBase64(params.roomKeyB64),
    nonce,
    keyBytes
  );
  await apiFetch(`/rooms/${params.roomId}/recovery-backup`, {
    method: 'POST',
    body: JSON.stringify({
      wrappedRoomKey: encodeBase64(wrapped),
      salt,
      nonce: encodeBase64(nonce),
    }),
  });
}

export async function syncEncryptedRecord(params: {
  roomId: string;
  ownerId: string;
  roomKeyB64: string;
  recordType:
    | 'cheat_sheet'
    | 'date_event'
    | 'status_strip'
    | 'gift_idea_private'
    | 'squeeze'
    | 'daily_q'
    | 'photo_drop'
    | 'meetup_list'
    | 'saved_links'
    | 'wish_list'
    | 'album_items'
    | 'albums';
  data: unknown;
  isPrivateToOwner?: boolean;
}): Promise<void> {
  const { ciphertext, nonce } = encryptWithRoomKey(
    JSON.stringify(params.data),
    params.roomKeyB64
  );
  await apiFetch(`/rooms/${params.roomId}/records`, {
    method: 'POST',
    body: JSON.stringify({
      recordType: params.recordType,
      isPrivateToOwner: params.isPrivateToOwner ?? false,
      ciphertext,
      nonce,
    }),
  });
}

export async function syncPushSettingsToCloud(params: {
  roomId: string;
  pushToken?: string | null;
  clearPushToken?: boolean;
  parentsAround?: boolean;
  disguiseTheme?: string;
  stealthEnabled?: boolean;
}): Promise<void> {
  await apiFetch(`/rooms/${params.roomId}/push-token`, {
    method: 'POST',
    body: JSON.stringify({
      pushToken: params.pushToken ?? undefined,
      clearPushToken: params.clearPushToken,
      parentsAround: params.parentsAround,
      disguiseTheme: params.disguiseTheme,
      stealthEnabled: params.stealthEnabled,
    }),
  });
}

export async function deleteCloudRoom(roomId: string): Promise<void> {
  await apiFetch(`/rooms/${roomId}`, { method: 'DELETE' });
  if (supabase) {
    await supabase.auth.signOut();
  }
}

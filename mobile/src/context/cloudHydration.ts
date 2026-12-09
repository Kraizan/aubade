import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '../constants/defaults';
import { downloadAndDecryptMedia } from '../services/mediaSync';
import { AlbumItem, PhotoDrop } from '../types/app';

export const DELETED_ALBUM_IDS_KEY = 'aubade_deleted_album_item_ids';

export function isAlbumItemsPayload(
  data: unknown
): data is AlbumItem[] | { items: AlbumItem[]; deletedIds?: string[] } {
  return (
    Array.isArray(data) ||
    Boolean(
      data &&
        typeof data === 'object' &&
        Array.isArray((data as { items?: unknown }).items)
    )
  );
}

export async function hydratePartnerPhotoDrop(
  inc: PhotoDrop
): Promise<PhotoDrop> {
  let resolvedUri = inc.uri;
  if (
    inc.storagePath &&
    inc.fileKey &&
    inc.fileNonce &&
    (!resolvedUri || resolvedUri.startsWith('file://'))
  ) {
    const dec = await downloadAndDecryptMedia({
      storagePath: inc.storagePath,
      fileKeyB64: inc.fileKey,
      fileNonceB64: inc.fileNonce,
      mimeType: 'image/jpeg',
    }).catch(() => null);
    if (dec) resolvedUri = dec;
  }
  return { ...inc, uri: resolvedUri, sender: 'partner' as const };
}

export function mergePhotoDrops(
  prev: PhotoDrop[],
  incoming: PhotoDrop
): PhotoDrop[] {
  const existing = prev.find((g) => g.id === incoming.id);
  if (
    existing &&
    existing.uri &&
    !existing.uri.startsWith('file://') &&
    existing.reaction === incoming.reaction &&
    existing.savedToAlbum === incoming.savedToAlbum
  ) {
    return prev;
  }
  const nowMs = Date.now();
  const next = [incoming, ...prev.filter((g) => g.id !== incoming.id)]
    .filter((g) => {
      const exp = g.expiresAt
        ? new Date(g.expiresAt).getTime()
        : new Date(g.createdAt).getTime() + 86400000;
      return exp > nowMs;
    })
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  AsyncStorage.setItem(STORAGE_KEYS.PHOTO_DROP, JSON.stringify(next)).catch(
    () => {}
  );
  return next;
}

export async function hydrateIncomingAlbumItems(
  data: AlbumItem[] | { items: AlbumItem[]; deletedIds?: string[] },
  deletedIdsSet: Set<string>
): Promise<AlbumItem[]> {
  const payloadObj = Array.isArray(data)
    ? { items: data, deletedIds: [] as string[] }
    : data;

  if (Array.isArray(payloadObj.deletedIds)) {
    for (const did of payloadObj.deletedIds) {
      deletedIdsSet.add(did);
    }
    AsyncStorage.setItem(
      DELETED_ALBUM_IDS_KEY,
      JSON.stringify(Array.from(deletedIdsSet))
    ).catch(() => {});
  }

  const incoming = payloadObj.items.filter((it) => !deletedIdsSet.has(it.id));
  return Promise.all(
    incoming.map(async (it) => {
      if (
        it.storagePath &&
        it.fileKey &&
        it.fileNonce &&
        (!it.localUri || it.localUri.startsWith('file://'))
      ) {
        const dec = await downloadAndDecryptMedia({
          storagePath: it.storagePath,
          fileKeyB64: it.fileKey,
          fileNonceB64: it.fileNonce,
          mimeType: it.mimeType,
        }).catch(() => null);
        if (dec) return { ...it, localUri: dec, isCachedLocally: true };
      }
      return it;
    })
  );
}

export function mergeAlbumItemsWithTombstones(
  prev: AlbumItem[],
  hydrated: AlbumItem[],
  deletedIdsSet: Set<string>
): AlbumItem[] {
  const byId = new Map<string, AlbumItem>();
  for (const p of prev) {
    if (!deletedIdsSet.has(p.id)) byId.set(p.id, p);
  }
  for (const h of hydrated) {
    if (deletedIdsSet.has(h.id)) continue;
    const existing = byId.get(h.id);
    byId.set(h.id, {
      ...h,
      localUri: existing?.localUri?.startsWith('file://')
        ? existing.localUri
        : h.localUri ?? existing?.localUri,
    });
  }
  const next = Array.from(byId.values());
  AsyncStorage.setItem(STORAGE_KEYS.ALBUM_ITEMS, JSON.stringify(next)).catch(
    () => {}
  );
  return next;
}

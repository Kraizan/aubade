import Ionicons from '@expo/vector-icons/Ionicons';
import { SavedItemType, SavedLinkItem } from '../types/app';

export function extractDomain(url?: string): string | null {
  if (!url) return null;
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return null;
  }
}

export function itemTypeIcon(item: SavedLinkItem): keyof typeof Ionicons.glyphMap {
  const t: SavedItemType | SavedLinkItem['category'] = item.itemType ?? item.category;
  if (t === 'watch') return 'film-outline';
  if (t === 'song') return 'musical-notes-outline';
  if (t === 'place') return 'location-outline';
  if (t === 'note') return 'document-text-outline';
  if (t === 'reel') return 'play-circle-outline';
  return 'link-outline';
}

export function itemTypeLabel(item: SavedLinkItem): string {
  const t = item.itemType ?? item.category;
  if (t === 'watch') return 'Watch / Read';
  if (t === 'song') return 'Song';
  if (t === 'place') return 'Place';
  if (t === 'note') return 'Note';
  if (t === 'reel') return 'Reel';
  return 'Link';
}

import React, { useMemo, useState } from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { CoupleTheme, getCardElevation, SERIF_FONT } from '../../theme/coupleTheme';
import { Album, AlbumItem } from '../../types/app';

interface LookbackCardProps {
  albums: Album[];
  albumItems: AlbumItem[];
  theme: CoupleTheme;
  onOpenMemory: (item: AlbumItem) => void;
}

export const LookbackCard: React.FC<LookbackCardProps> = ({
  albums,
  albumItems,
  theme,
  onOpenMemory,
}) => {
  const [shuffleSeed, setShuffleSeed] = useState(0);

  const lookbackMemory = useMemo(() => {
    if (albumItems.length === 0) return null;
    const now = new Date();
    const curY = now.getFullYear();
    const curM = now.getMonth();
    const curD = now.getDate();

    if (shuffleSeed === 0) {
      for (const item of albumItems) {
        const parsed = new Date(item.takenAt);
        if (!Number.isNaN(parsed.getTime())) {
          const yDiff = curY - parsed.getFullYear();
          if (yDiff >= 1 && parsed.getMonth() === curM && parsed.getDate() === curD) {
            return {
              item,
              kicker: `On this day · ${yDiff} ${yDiff === 1 ? 'year' : 'years'} ago`,
            };
          }
        }
      }
      for (const item of albumItems) {
        const parsed = new Date(item.takenAt);
        if (!Number.isNaN(parsed.getTime())) {
          const monthsAgo = (curY - parsed.getFullYear()) * 12 + (curM - parsed.getMonth());
          if (monthsAgo >= 1 && parsed.getDate() === curD) {
            return {
              item,
              kicker: `This date · ${monthsAgo} ${monthsAgo === 1 ? 'month' : 'months'} ago`,
            };
          }
        }
      }
    }

    const idx =
      shuffleSeed === 0
        ? Math.floor(Math.random() * albumItems.length)
        : shuffleSeed % albumItems.length;
    const picked = albumItems[idx] ?? albumItems[0];
    return { item: picked, kicker: 'Rediscover from your vault' };
  }, [albumItems, shuffleSeed]);

  if (!lookbackMemory) return null;
  const featured = lookbackMemory.item;
  const featuredAlbum = albums.find((a) => a.id === featured.albumId);

  return (
    <TouchableOpacity
      activeOpacity={0.9}
      onPress={() => onOpenMemory(featured)}
      style={[
        styles.featuredCard,
        { backgroundColor: theme.surface },
        getCardElevation(theme, true),
      ]}
    >
      {featured.localUri && featured.mimeType === 'image/jpeg' ? (
        <Image source={{ uri: featured.localUri }} style={styles.featuredImg} resizeMode="cover" />
      ) : featured.mimeType === 'text/note' ? (
        <View style={[styles.featuredNoteBox, { backgroundColor: theme.heroBg }]}>
          <Ionicons name="document-text-outline" size={18} color={theme.primary} />
          <Text style={[styles.featuredNoteQuote, { color: theme.text }]} numberOfLines={3}>
            {featured.noteBody || featured.caption}
          </Text>
        </View>
      ) : (
        <View style={[styles.featuredNoteBox, { backgroundColor: theme.heroBg }]}>
          <Ionicons
            name={featured.mimeType === 'audio/m4a' ? 'mic-outline' : 'videocam-outline'}
            size={22}
            color={theme.primary}
          />
          <Text style={[styles.featuredNoteQuote, { color: theme.text }]} numberOfLines={2}>
            {featured.caption}
          </Text>
        </View>
      )}

      <View style={styles.featuredMeta}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.featuredKicker, { color: theme.primary }]}>
            {lookbackMemory.kicker}
            {featuredAlbum ? ` · ${featuredAlbum.title}` : ''}
          </Text>
          <Text style={[styles.featuredTitle, { color: theme.text }]} numberOfLines={1}>
            {featured.caption}
          </Text>
          <Text style={[styles.featuredDate, { color: theme.textMuted }]}>
            {featured.takenAt}
          </Text>
        </View>
        {albumItems.length > 1 && (
          <TouchableOpacity
            style={[styles.shuffleBtn, { backgroundColor: theme.surfaceAlt }]}
            onPress={(e) => {
              e.stopPropagation();
              setShuffleSeed((s) => s + 1);
            }}
          >
            <Ionicons name="shuffle-outline" size={16} color={theme.text} />
          </TouchableOpacity>
        )}
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  featuredCard: { borderRadius: 16, overflow: 'hidden' },
  featuredImg: { width: '100%', height: 170 },
  featuredNoteBox: { padding: 18, gap: 8, minHeight: 110, justifyContent: 'center' },
  featuredNoteQuote: {
    fontFamily: SERIF_FONT,
    fontSize: 16,
    lineHeight: 23,
    fontWeight: '600',
  },
  featuredMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  featuredKicker: { fontSize: 11, fontWeight: '600', marginBottom: 2 },
  featuredTitle: { fontSize: 16, fontWeight: '600' },
  featuredDate: { fontSize: 12, marginTop: 2 },
  shuffleBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    justifyContent: 'center',
    alignItems: 'center',
  },
});

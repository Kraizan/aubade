import React from 'react';
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { getCardElevation, getCoupleTheme, SERIF_FONT } from '../../theme/coupleTheme';
import { DS, TYPOGRAPHY } from '../../theme/designSystem';
import { PhotoDrop } from '../../types/app';

interface ClicksSectionProps {
  theme: ReturnType<typeof getCoupleTheme>;
  softShadow: ReturnType<typeof getCardElevation>;
  partnerName: string;
  glimpses: PhotoDrop[];
  photoDrop: PhotoDrop | null;
  formatAgo: (iso?: string | null) => string;
  formatExpiresIn: (expiresAt?: string, createdAt?: string) => string;
  onOpenClickMenu: () => void;
  onOpenGlimpse: (index: number) => void;
  onSaveGlimpseToAlbum: (id: string) => void;
  onQuickCamera: () => void;
}

export function ClicksSection({
  theme,
  softShadow,
  partnerName,
  glimpses,
  photoDrop,
  formatAgo,
  formatExpiresIn,
  onOpenClickMenu,
  onOpenGlimpse,
  onSaveGlimpseToAlbum,
  onQuickCamera,
}: ClicksSectionProps) {
  return (
    <View style={styles.glimpseSection}>
      <View style={styles.sectionHeader}>
        <View style={{ flex: 1, minWidth: 0, paddingRight: 12 }}>
          <Text style={[styles.clicksTitle, { color: theme.text }]} numberOfLines={1}>
            Clicks{glimpses.length > 0 ? ` (${glimpses.length})` : ''}
          </Text>
          <Text style={[styles.glimpseSubLabel, { color: theme.textMuted }]} numberOfLines={1}>
            Expires after 24 hours unless saved
          </Text>
        </View>
        <View style={[styles.glimpseAddGroup, { flexShrink: 0 }]}>
          <TouchableOpacity
            style={[styles.glimpseAddChip, { backgroundColor: theme.primarySoft }]}
            onPress={onOpenClickMenu}
          >
            <Ionicons name="camera-outline" size={16} color={theme.primary} />
            <Text style={[styles.glimpseAddText, { color: theme.primary }]}>
              Add click
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <TouchableOpacity
        activeOpacity={0.94}
        onPress={() => onOpenGlimpse(0)}
        style={[
          styles.glimpseHeroCard,
          { backgroundColor: theme.surface },
          softShadow,
        ]}
      >
        {photoDrop?.uri ? (
          <View style={styles.polaroidWrap}>
            <View style={styles.glimpseHeroMedia}>
              <Image source={{ uri: photoDrop.uri }} style={styles.glimpseHeroImg} />
              <View style={styles.glimpseHeroOverlayTop}>
                <View style={styles.glimpseBadgeDark}>
                  <Text style={styles.glimpseBadgeText}>
                    {photoDrop.sender === 'me' ? 'You' : `From ${partnerName}`}
                  </Text>
                </View>
                <View style={styles.glimpseBadgeDark}>
                  <Ionicons name="time-outline" size={11} color="#FFFFFF" />
                  <Text style={styles.glimpseBadgeText}>
                    {formatExpiresIn(photoDrop.expiresAt, photoDrop.createdAt)}
                  </Text>
                </View>
              </View>
            </View>

            <View style={styles.polaroidFooter}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.polaroidCaption, { color: theme.text }]} numberOfLines={2}>
                  {photoDrop.caption || 'Captured for you'}
                </Text>
                <Text style={[styles.polaroidMeta, { color: theme.textMuted }]}>
                  {formatAgo(photoDrop.createdAt)}
                  {glimpses.length > 1 ? ` · Tap to view all ${glimpses.length}` : ''}
                </Text>
              </View>
              <TouchableOpacity
                style={[
                  styles.polaroidSaveBtn,
                  {
                    backgroundColor: photoDrop.savedToAlbum
                      ? '#10B981'
                      : theme.primarySoft,
                  },
                ]}
                onPress={(e) => {
                  e.stopPropagation();
                  onSaveGlimpseToAlbum(photoDrop.id);
                }}
                disabled={Boolean(photoDrop.savedToAlbum)}
              >
                <Ionicons
                  name={photoDrop.savedToAlbum ? 'checkmark' : 'bookmark-outline'}
                  size={16}
                  color={photoDrop.savedToAlbum ? '#FFFFFF' : theme.primary}
                />
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View style={[styles.polaroidEmpty, { backgroundColor: theme.surfaceAlt }]}>
            <Ionicons name="camera-outline" size={30} color={theme.primary} />
            <Text style={[styles.emptyPhotoTitle, { color: theme.text }]}>
              {photoDrop ? `“${photoDrop.caption}”` : 'Send a 24h Click'}
            </Text>
            <Text style={[styles.emptyPhotoSub, { color: theme.textMuted }]}>
              {photoDrop
                ? `${photoDrop.sender === 'me' ? 'You' : partnerName} · ${formatExpiresIn(photoDrop.expiresAt, photoDrop.createdAt)}`
                : `Snap a quick moment for ${partnerName}'s home screen`}
            </Text>
          </View>
        )}
      </TouchableOpacity>

      {glimpses.length > 1 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.glimpseTray}
        >
          {glimpses.map((g, i) => (
            <TouchableOpacity
              key={g.id}
              activeOpacity={0.85}
              onPress={() => onOpenGlimpse(i)}
              style={styles.glimpseThumbWrap}
            >
              <View
                style={[
                  styles.glimpseThumbRing,
                  {
                    borderColor:
                      g.sender === 'partner' ? theme.primary : theme.divider,
                  },
                ]}
              >
                {g.uri ? (
                  <Image source={{ uri: g.uri }} style={styles.glimpseThumbImg} />
                ) : (
                  <View
                    style={[
                      styles.glimpseThumbImg,
                      {
                        backgroundColor: theme.surfaceAlt,
                        justifyContent: 'center',
                        alignItems: 'center',
                      },
                    ]}
                  >
                    <Ionicons name="camera-outline" size={18} color={theme.primary} />
                  </View>
                )}
                {g.savedToAlbum && (
                  <View style={styles.glimpseThumbSavedBadge}>
                    <Ionicons name="bookmark" size={9} color="#FFFFFF" />
                  </View>
                )}
              </View>
              <Text
                style={[styles.glimpseThumbLabel, { color: theme.textMuted }]}
                numberOfLines={1}
              >
                {g.sender === 'me' ? 'You' : partnerName}
              </Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity
            style={styles.glimpseThumbWrap}
            onPress={onQuickCamera}
          >
            <View
              style={[
                styles.glimpseThumbAdd,
                { borderColor: theme.divider, backgroundColor: theme.surface },
              ]}
            >
              <Ionicons name="add" size={20} color={theme.primary} />
            </View>
            <Text style={[styles.glimpseThumbLabel, { color: theme.textMuted }]}>
              Add
            </Text>
          </TouchableOpacity>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  clicksTitle: { ...TYPOGRAPHY.sectionTitle },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
  },
  glimpseSection: { gap: 10 },
  glimpseSubLabel: { fontSize: 12, fontWeight: '500', marginTop: 2 },
  glimpseAddGroup: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  glimpseAddChip: { ...DS.sectionActionBtn },
  glimpseAddText: { ...TYPOGRAPHY.sectionAction },
  glimpseHeroCard: {
    borderRadius: 22,
    overflow: 'hidden',
  },
  glimpseHeroMedia: {
    width: '100%',
    height: 235,
    position: 'relative',
  },
  glimpseHeroImg: {
    width: '100%',
    height: '100%',
  },
  glimpseHeroOverlayTop: {
    position: 'absolute',
    top: 12,
    left: 12,
    right: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  glimpseBadgeDark: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(0,0,0,0.52)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  glimpseBadgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  polaroidWrap: { padding: 12, paddingBottom: 16, gap: 12 },
  polaroidFooter: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 4 },
  polaroidCaption: { fontFamily: SERIF_FONT, fontSize: 16, fontWeight: '500' },
  polaroidMeta: { fontSize: 12, fontWeight: '400', marginTop: 2 },
  polaroidSaveBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  glimpseTray: {
    gap: 10,
    paddingTop: 4,
    paddingRight: 8,
  },
  glimpseThumbWrap: {
    alignItems: 'center',
    gap: 4,
    width: 60,
  },
  glimpseThumbRing: {
    width: 58,
    height: 58,
    borderRadius: 18,
    borderWidth: 2,
    padding: 2,
    position: 'relative',
  },
  glimpseThumbImg: {
    width: '100%',
    height: '100%',
    borderRadius: 14,
  },
  glimpseThumbSavedBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#10B981',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  glimpseThumbAdd: {
    width: 58,
    height: 58,
    borderRadius: 18,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
  },
  glimpseThumbLabel: { fontSize: 10, fontWeight: '600' },
  polaroidEmpty: {
    height: 200,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 20,
  },
  emptyPhotoTitle: { fontSize: 15, fontWeight: '700', marginTop: 4 },
  emptyPhotoSub: { fontSize: 12, fontWeight: '500', textAlign: 'center' },
});

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useApp } from '../../context/AppContext';
import { getCardElevation, getCoupleTheme, SERIF_FONT } from '../../theme/coupleTheme';
import { DS, TYPOGRAPHY } from '../../theme/designSystem';
import { downloadAndDecryptMedia } from '../../services/supabaseSync';
import { AlbumItem } from '../../types/app';
import { AddMemorySheet } from '../../components/albums/AddMemorySheet';
import { MemoryViewerModal } from '../../components/albums/MemoryViewerModal';
import { LookbackCard } from '../../components/albums/LookbackCard';
import { BottomSheet } from '../../components/common/BottomSheet';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';

interface AlbumsTabProps {
  onGoToChat?: () => void;
}

type MediaFilter = 'all' | 'photo' | 'video' | 'note' | 'voice';
type AddMode = 'media' | 'note' | 'voice';

function formatDuration(sec?: number): string {
  const s = Math.max(0, Math.round(sec ?? 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem < 10 ? '0' : ''}${rem}`;
}

export const AlbumsTab: React.FC<AlbumsTabProps> = ({ onGoToChat }) => {
  const {
    albums,
    albumItems,
    profile,
    uploadPrivateMedia,
    addMockAlbumItem,
    addAlbumNote,
    addAlbumVoiceNote,
    createAlbum,
    renameAlbum,
    deleteAlbum,
    moveAlbumItem,
    deleteAlbumItem,
    updateAlbumItemCaption,
    updateAlbumNote,
    sendMessage,
  } = useApp();
  const mode = profile?.themeMode ?? 'light';
  const theme = getCoupleTheme(profile?.rolePreset, mode);

  // null = Album Grid (no items loaded until an album is opened)
  const [openAlbumId, setOpenAlbumId] = useState<string | null>(null);
  const [mediaFilter, setMediaFilter] = useState<MediaFilter>('all');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (!openAlbumId) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setOpenAlbumId(null);
      setSearchOpen(false);
      setSearchQuery('');
      setMediaFilter('all');
      return true;
    });
    return () => sub.remove();
  }, [openAlbumId]);

  // Add memory sheet
  const [addOpen, setAddOpen] = useState(false);

  // Create / Rename / Delete album modals
  const [newAlbumOpen, setNewAlbumOpen] = useState(false);
  const [newAlbumTitle, setNewAlbumTitle] = useState('');
  const [albumMenuOpen, setAlbumMenuOpen] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameTitle, setRenameTitle] = useState('');
  const [confirmDeleteAlbumOpen, setConfirmDeleteAlbumOpen] = useState(false);

  // Full-screen viewer
  const [viewingItem, setViewingItem] = useState<AlbumItem | null>(null);
  const [decryptedUri, setDecryptedUri] = useState<string | null>(null);
  const [decrypting, setDecrypting] = useState(false);

  const activeAlbum = useMemo(
    () => albums.find((a) => a.id === openAlbumId) ?? null,
    [albums, openAlbumId]
  );

  // Items in opened album before type filter (for accurate filter counts)
  const rawOpenItems = useMemo(() => {
    if (!openAlbumId) return [];
    return albumItems.filter((i) => i.albumId === openAlbumId);
  }, [albumItems, openAlbumId]);

  const openAlbumItems = useMemo(() => {
    if (!openAlbumId) return [];
    let items = rawOpenItems;
    if (mediaFilter === 'photo') {
      items = items.filter((i) => i.mimeType === 'image/jpeg');
    } else if (mediaFilter === 'video') {
      items = items.filter((i) => i.mimeType === 'video/mp4');
    } else if (mediaFilter === 'note') {
      items = items.filter((i) => i.mimeType === 'text/note');
    } else if (mediaFilter === 'voice') {
      items = items.filter((i) => i.mimeType === 'audio/m4a');
    }
    const q = searchQuery.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) =>
        i.caption.toLowerCase().includes(q) ||
        (i.noteBody ?? '').toLowerCase().includes(q) ||
        i.takenAt.toLowerCase().includes(q)
    );
  }, [openAlbumId, rawOpenItems, mediaFilter, searchQuery]);

  const albumTitleMap = useMemo(() => {
    const map: Record<string, string> = {};
    albums.forEach((a) => {
      map[a.id] = a.title;
    });
    return map;
  }, [albums]);

  const openViewer = async (item: AlbumItem) => {
    setViewingItem(item);
    if (item.mimeType === 'text/note') {
      setDecryptedUri(null);
      return;
    }
    if (item.localUri) {
      setDecryptedUri(item.localUri);
      return;
    }
    if (item.storagePath && item.fileKey && item.fileNonce) {
      setDecrypting(true);
      setDecryptedUri(null);
      try {
        const uri = await downloadAndDecryptMedia({
          storagePath: item.storagePath,
          fileKeyB64: item.fileKey,
          fileNonceB64: item.fileNonce,
          mimeType: item.mimeType,
        });
        setDecryptedUri(uri);
      } finally {
        setDecrypting(false);
      }
    } else {
      setDecryptedUri(null);
    }
  };

  const viewingIndex = viewingItem
    ? openAlbumItems.findIndex((i) => i.id === viewingItem.id)
    : -1;

  const handleCreateAlbum = async () => {
    const trimmed = newAlbumTitle.trim();
    if (!trimmed) return;
    const created = await createAlbum(trimmed);
    setNewAlbumTitle('');
    setNewAlbumOpen(false);
    setOpenAlbumId(created.id);
    setMediaFilter('all');
  };

  const handleShareToChat = async (item: AlbumItem, uri: string | null) => {
    if (item.mimeType === 'text/note') {
      await sendMessage(
        `${item.caption}${item.noteBody ? `\n\n“${item.noteBody}”` : ''}`,
        { messageType: 'text' }
      );
    } else if (item.mimeType === 'audio/m4a') {
      await sendMessage(item.caption || 'Voice memory', {
        messageType: 'voice',
        audioUri: uri ?? undefined,
        voiceDurationSec: item.durationSec ?? 5,
      });
    } else {
      await sendMessage(item.caption || 'Shared a memory', {
        messageType: uri && item.mimeType === 'image/jpeg' ? 'image' : 'text',
        imageUri: item.mimeType === 'image/jpeg' ? (uri ?? undefined) : undefined,
      });
    }
    setViewingItem(null);
    onGoToChat?.();
  };

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={[styles.scroll, openAlbumId && { paddingBottom: 96 }]}
        showsVerticalScrollIndicator={false}
      >
        {!openAlbumId ? (
          <>
            {/* Album-Driven Root View */}
            <View style={styles.headerRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.headerTitle, { color: theme.text }]}>
                  Memories
                </Text>
                <Text style={[styles.headerSub, { color: theme.textMuted }]}>
                  {albums.length} albums · {albumItems.length} saved
                </Text>
              </View>
            </View>

            {/* Lookback / Rediscover Memory Hero */}
            <LookbackCard
              albums={albums}
              albumItems={albumItems}
              theme={theme}
              onOpenMemory={(featured) => {
                setOpenAlbumId(featured.albumId);
                openViewer(featured);
              }}
            />

            <Text style={[styles.sectionLabel, { color: theme.textMuted }]}>
              Albums
            </Text>

            <View style={styles.grid}>
              {albums.map((alb) => {
                const albItems = albumItems.filter((i) => i.albumId === alb.id);
                const photos = albItems.filter(
                  (i) => i.mimeType === 'image/jpeg' && i.localUri
                );
                const notes = albItems.filter((i) => i.mimeType === 'text/note');
                const voices = albItems.filter((i) => i.mimeType === 'audio/m4a');
                const videos = albItems.filter((i) => i.mimeType === 'video/mp4');
                const parts: string[] = [];
                if (photos.length) parts.push(`${photos.length} ${photos.length === 1 ? 'photo' : 'photos'}`);
                if (videos.length) parts.push(`${videos.length} ${videos.length === 1 ? 'video' : 'videos'}`);
                if (notes.length) parts.push(`${notes.length} ${notes.length === 1 ? 'note' : 'notes'}`);
                if (voices.length) parts.push(`${voices.length} voice`);
                const breakdown = parts.length ? parts.join(' · ') : 'No memories yet';
                const firstNote = notes[0];
                const firstItem = photos[0] ?? albItems[0];
                return (
                  <View key={alb.id} style={styles.albumStackWrap}>
                    {albItems.length > 1 && (
                      <View
                        style={[
                          styles.albumBackCard,
                          {
                            backgroundColor: theme.surfaceAlt,
                            borderColor: theme.divider,
                          },
                        ]}
                      />
                    )}
                    <TouchableOpacity
                      style={[
                        styles.albumCoverCard,
                        { backgroundColor: theme.surface },
                        getCardElevation(theme, false),
                      ]}
                      activeOpacity={0.9}
                      onPress={() => {
                        setSearchOpen(false);
                        setSearchQuery('');
                        setMediaFilter('all');
                        setOpenAlbumId(alb.id);
                      }}
                    >
                      <View style={styles.albumCoverWrap}>
                        {photos.length >= 2 ? (
                          <View style={styles.collageRow}>
                            <Image
                              source={{ uri: photos[0].localUri! }}
                              style={styles.collageHalf}
                              resizeMode="cover"
                            />
                            <Image
                              source={{ uri: photos[1].localUri! }}
                              style={styles.collageHalf}
                              resizeMode="cover"
                            />
                          </View>
                        ) : photos.length === 1 ? (
                          <Image
                            source={{ uri: photos[0].localUri! }}
                            style={styles.albumCoverImg}
                            resizeMode="cover"
                          />
                        ) : firstNote ? (
                          <View style={[styles.albumNoteCover, { backgroundColor: theme.heroBg }]}>
                            <Text style={[styles.albumNoteExcerpt, { color: theme.text }]} numberOfLines={4}>
                              {firstNote.noteBody || firstNote.caption}
                            </Text>
                          </View>
                        ) : (
                          <View
                            style={[
                              styles.albumCoverEmpty,
                              {
                                backgroundColor:
                                  firstItem?.accentColor ?? theme.surfaceAlt,
                              },
                            ]}
                          >
                            <Ionicons
                              name={
                                alb.id === 'alb-fav'
                                  ? 'heart-outline'
                                  : alb.id === 'alb-recent'
                                    ? 'time-outline'
                                    : 'images-outline'
                              }
                              size={26}
                              color={firstItem ? '#FFFFFF' : theme.textMuted}
                            />
                          </View>
                        )}
                        <View style={styles.albumCountBadge}>
                          <Text style={styles.albumCountBadgeText}>{albItems.length}</Text>
                        </View>
                      </View>
                    <View style={styles.albumCardMeta}>
                      <Text style={[styles.albumCardTitle, { color: theme.text }]} numberOfLines={1}>
                        {alb.title}
                      </Text>
                      <Text style={[styles.albumCardCount, { color: theme.textMuted }]} numberOfLines={1}>
                        {breakdown}
                      </Text>
                    </View>
                  </TouchableOpacity>
                  </View>
                );
              })}

              {/* Add Album Card */}
              <TouchableOpacity
                style={[
                  styles.addAlbumCard,
                  { borderColor: theme.divider, backgroundColor: theme.surface },
                ]}
                onPress={() => setNewAlbumOpen(true)}
              >
                <View style={[styles.addAlbumIconWrap, { backgroundColor: theme.primarySoft }]}>
                  <Ionicons name="add" size={24} color={theme.primary} />
                </View>
                <Text style={[styles.addAlbumCardText, { color: theme.text }]}>
                  Create Album
                </Text>
              </TouchableOpacity>
            </View>
          </>
        ) : (
          <>
            {/* Opened Album View */}
            <View style={styles.headerRow}>
              <TouchableOpacity
                style={styles.backBtn}
                onPress={() => {
                  setOpenAlbumId(null);
                  setSearchOpen(false);
                  setSearchQuery('');
                  setMediaFilter('all');
                }}
              >
                <Ionicons name="chevron-back" size={20} color={theme.primary} />
                <Text style={[styles.backText, { color: theme.primary }]}>
                  Memories
                </Text>
              </TouchableOpacity>

              <View style={styles.headerActions}>
                <TouchableOpacity
                  style={[styles.iconPillBtn, { backgroundColor: theme.surface }]}
                  onPress={() => {
                    setSearchOpen((v) => !v);
                    if (searchOpen) setSearchQuery('');
                  }}
                >
                  <Ionicons
                    name={searchOpen ? 'close' : 'search-outline'}
                    size={16}
                    color={theme.text}
                  />
                </TouchableOpacity>
                {activeAlbum && (
                  <TouchableOpacity
                    style={[styles.iconPillBtn, { backgroundColor: theme.surface }]}
                    onPress={() => setAlbumMenuOpen(true)}
                  >
                    <Ionicons name="ellipsis-horizontal" size={16} color={theme.text} />
                  </TouchableOpacity>
                )}
              </View>
            </View>

            <View style={styles.albumTitleBlock}>
              <Text style={[styles.headerTitle, { color: theme.text }]}>
                {activeAlbum?.title ?? 'Album'}
              </Text>
              <Text style={[styles.headerSub, { color: theme.textMuted }]}>
                {rawOpenItems.length} {rawOpenItems.length === 1 ? 'item' : 'items'}
              </Text>
            </View>

            {/* Media Type Filter Bar */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterRow}
            >
              {(
                [
                  { id: 'all', label: 'All', icon: 'grid-outline' },
                  { id: 'photo', label: 'Photos', icon: 'image-outline' },
                  { id: 'video', label: 'Videos', icon: 'videocam-outline' },
                  { id: 'note', label: 'Notes', icon: 'document-text-outline' },
                  { id: 'voice', label: 'Voice', icon: 'mic-outline' },
                ] as const
              ).map((f) => {
                const active = mediaFilter === f.id;
                return (
                  <TouchableOpacity
                    key={f.id}
                    style={[
                      styles.filterChip,
                      {
                        backgroundColor: active ? theme.primary : theme.surface,
                      },
                    ]}
                    onPress={() => setMediaFilter(f.id)}
                  >
                    <Ionicons
                      name={f.icon}
                      size={13}
                      color={active ? theme.primaryText : theme.textMuted}
                    />
                    <Text
                      style={[
                        styles.filterChipText,
                        { color: active ? theme.primaryText : theme.text },
                      ]}
                    >
                      {f.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {searchOpen && (
              <View style={[styles.searchBar, { backgroundColor: theme.surface }]}>
                <Ionicons name="search-outline" size={15} color={theme.textMuted} />
                <TextInput
                  style={[styles.searchInput, { color: theme.text }]}
                  placeholder="Search captions, notes, dates..."
                  placeholderTextColor={theme.textMuted}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  autoFocus
                />
              </View>
            )}

            {openAlbumItems.length === 0 ? (
              <View style={[styles.emptyCard, { backgroundColor: theme.surface }]}>
                <Ionicons name="sparkles-outline" size={30} color={theme.primary} />
                <Text style={[styles.emptyTitle, { color: theme.text }]}>
                  {searchQuery.trim() || mediaFilter !== 'all'
                    ? 'Nothing matches this filter'
                    : 'This album is empty'}
                </Text>
                <Text style={[styles.emptySub, { color: theme.textMuted }]}>
                  {searchQuery.trim() || mediaFilter !== 'all'
                    ? 'Try switching filters or clearing search.'
                    : 'Add photos, videos, voice notes, or written letters here.'}
                </Text>
                {!searchQuery.trim() && mediaFilter === 'all' && (
                  <TouchableOpacity
                    style={[styles.emptyBtn, { backgroundColor: theme.primary }]}
                    onPress={() => setAddOpen(true)}
                  >
                    <Text style={[styles.emptyBtnText, { color: theme.primaryText }]}>
                      Add Memory
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            ) : (
              <View style={styles.grid}>
                {openAlbumItems.map((item) => {
                  const isVideo = item.mimeType === 'video/mp4';
                  const isNote = item.mimeType === 'text/note';
                  const isVoice = item.mimeType === 'audio/m4a';

                  return (
                    <TouchableOpacity
                      key={item.id}
                      style={[styles.mediaCard, { backgroundColor: theme.surface }, getCardElevation(theme, false)]}
                      activeOpacity={0.9}
                      onPress={() => openViewer(item)}
                    >
                      {isNote ? (
                        <View
                          style={[
                            styles.notePreview,
                            { backgroundColor: theme.primarySoft },
                          ]}
                        >
                          <Ionicons name="document-text-outline" size={20} color={theme.primary} />
                          <Text
                            style={[styles.notePreviewText, { color: theme.text }]}
                            numberOfLines={4}
                          >
                            {item.noteBody || item.caption}
                          </Text>
                        </View>
                      ) : isVoice ? (
                        <View
                          style={[
                            styles.voicePreview,
                            { backgroundColor: theme.surfaceAlt },
                          ]}
                        >
                          <View style={[styles.voicePlayBadge, { backgroundColor: theme.primary }]}>
                            <Ionicons name="mic" size={20} color={theme.primaryText} />
                          </View>
                          <Text style={[styles.voiceDurLabel, { color: theme.text }]}>
                            {formatDuration(item.durationSec)}
                          </Text>
                        </View>
                      ) : item.localUri && !isVideo ? (
                        <Image
                          source={{ uri: item.localUri }}
                          style={styles.mediaImage}
                          resizeMode="cover"
                        />
                      ) : (
                        <View style={[styles.mediaPreview, { backgroundColor: item.accentColor }]}>
                          <Ionicons
                            name={isVideo ? 'play-circle' : 'lock-closed'}
                            size={isVideo ? 34 : 18}
                            color="#FFFFFF"
                          />
                          <Text style={styles.mediaBadge}>
                            {isVideo ? 'Video' : `${item.originalSizeMB} MB`}
                          </Text>
                        </View>
                      )}
                      <View style={styles.mediaMeta}>
                        <Text style={[styles.mediaCaption, { color: theme.text }]} numberOfLines={2}>
                          {item.caption}
                        </Text>
                        <Text style={[styles.mediaDate, { color: theme.textMuted }]} numberOfLines={1}>
                          {item.takenAt}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </>
        )}
      </ScrollView>

      {/* Floating + Add Memory Button */}
      <TouchableOpacity
        style={[styles.fab, { backgroundColor: theme.primary }]}
        onPress={() => setAddOpen(true)}
      >
        <Ionicons name="add" size={26} color={theme.primaryText} />
      </TouchableOpacity>

      {/* Create Album Modal */}
      <BottomSheet
        visible={newAlbumOpen}
        theme={theme}
        title="New Album"
        subtitle="Group photos, videos, notes & voice memories"
        onClose={() => setNewAlbumOpen(false)}
      >
        <TextInput
          style={[styles.input, { backgroundColor: theme.surfaceAlt, color: theme.text }]}
          placeholder="e.g. Goa Trip, Coffee Dates, Milestones..."
          placeholderTextColor={theme.textMuted}
          value={newAlbumTitle}
          onChangeText={setNewAlbumTitle}
          onSubmitEditing={handleCreateAlbum}
          returnKeyType="done"
          autoFocus
        />
        <TouchableOpacity
          style={[
            styles.createAlbumBtn,
            { backgroundColor: newAlbumTitle.trim() ? theme.primary : theme.surfaceAlt, marginTop: 14 },
          ]}
          onPress={handleCreateAlbum}
          disabled={!newAlbumTitle.trim()}
        >
          <Text
            style={[
              styles.addBtnText,
              { color: newAlbumTitle.trim() ? theme.primaryText : theme.textMuted },
            ]}
          >
            Create Album
          </Text>
        </TouchableOpacity>
      </BottomSheet>

      {/* Add Memory Sheet (Context-aware + Photo/Video/Note/Voice + Import Audio) */}
      <AddMemorySheet
        visible={addOpen}
        albums={albums}
        openAlbumId={openAlbumId}
        theme={theme}
        onClose={() => setAddOpen(false)}
        onUploadMedia={uploadPrivateMedia}
        onAddMockMedia={addMockAlbumItem}
        onAddNote={addAlbumNote}
        onAddVoiceNote={addAlbumVoiceNote}
      />

      {/* Full-Screen Multi-Media Viewer */}
      <MemoryViewerModal
        items={openAlbumItems}
        item={viewingItem}
        decryptedUri={decryptedUri}
        decrypting={decrypting}
        albums={albums}
        albumTitleMap={albumTitleMap}
        totalCount={openAlbumItems.length}
        currentIndex={viewingIndex}
        theme={theme}
        onClose={() => setViewingItem(null)}
        onSelectIndex={(idx) => {
          const target = openAlbumItems[idx];
          if (target) openViewer(target);
        }}
        onDelete={deleteAlbumItem}
        onSaveCaption={updateAlbumItemCaption}
        onSaveNote={updateAlbumNote}
        onMoveToAlbum={moveAlbumItem}
        onShareInChat={handleShareToChat}
        onItemUpdated={setViewingItem}
      />

      {/* Album Overflow Action Sheet */}
      <BottomSheet
        visible={albumMenuOpen}
        theme={theme}
        title={activeAlbum?.title ?? 'Album'}
        onClose={() => setAlbumMenuOpen(false)}
      >
        <View style={styles.sheetMenuList}>
          <TouchableOpacity
            style={[styles.sheetMenuRow, { backgroundColor: theme.surfaceAlt }]}
            onPress={() => {
              setAlbumMenuOpen(false);
              setAddOpen(true);
            }}
          >
            <Ionicons name="add-circle-outline" size={18} color={theme.primary} />
            <Text style={[styles.sheetMenuText, { color: theme.primary }]}>Add Memory</Text>
          </TouchableOpacity>

          {activeAlbum && (
            <TouchableOpacity
              style={[styles.sheetMenuRow, { backgroundColor: theme.surfaceAlt }]}
              onPress={() => {
                setAlbumMenuOpen(false);
                setRenameTitle(activeAlbum.title);
                setRenameOpen(true);
              }}
            >
              <Ionicons name="pencil-outline" size={18} color={theme.text} />
              <Text style={[styles.sheetMenuText, { color: theme.text }]}>Rename Album</Text>
            </TouchableOpacity>
          )}

          {activeAlbum &&
            activeAlbum.id !== 'alb-fav' &&
            activeAlbum.id !== 'alb-recent' && (
              <TouchableOpacity
                style={[styles.sheetMenuRow, { backgroundColor: theme.surfaceAlt }]}
                onPress={() => {
                  setAlbumMenuOpen(false);
                  setConfirmDeleteAlbumOpen(true);
                }}
              >
                <Ionicons name="trash-outline" size={18} color={theme.dangerText} />
                <Text style={[styles.sheetMenuText, { color: theme.dangerText }]}>Delete Album</Text>
              </TouchableOpacity>
            )}
        </View>
      </BottomSheet>

      {/* Rename Album Sheet */}
      <BottomSheet
        visible={renameOpen}
        theme={theme}
        title="Rename Album"
        onClose={() => setRenameOpen(false)}
      >
        <TextInput
          style={[
            styles.input,
            { backgroundColor: theme.surfaceAlt, color: theme.text },
          ]}
          placeholder="Album name"
          placeholderTextColor={theme.textMuted}
          value={renameTitle}
          onChangeText={setRenameTitle}
          autoFocus
        />
        <TouchableOpacity
          style={[
            styles.createAlbumBtn,
            { backgroundColor: renameTitle.trim() ? theme.primary : theme.surfaceAlt, marginTop: 14 },
          ]}
          disabled={!renameTitle.trim()}
          onPress={async () => {
            if (!activeAlbum || !renameTitle.trim()) return;
            await renameAlbum(activeAlbum.id, renameTitle.trim());
            setRenameOpen(false);
          }}
        >
          <Text
            style={[
              styles.addBtnText,
              { color: renameTitle.trim() ? theme.primaryText : theme.textMuted },
            ]}
          >
            Save Name
          </Text>
        </TouchableOpacity>
      </BottomSheet>

      <ConfirmDialog
        visible={confirmDeleteAlbumOpen}
        title={`Delete "${activeAlbum?.title ?? 'Album'}"?`}
        message="Items inside will be moved to Recent Uploads so nothing is lost."
        confirmLabel="Delete Album"
        destructive
        theme={theme}
        onCancel={() => setConfirmDeleteAlbumOpen(false)}
        onConfirm={async () => {
          if (!activeAlbum) return;
          setConfirmDeleteAlbumOpen(false);
          await deleteAlbum(activeAlbum.id);
          setOpenAlbumId(null);
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { ...DS.screenScroll },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerTitle: { ...TYPOGRAPHY.pageTitle },
  headerSub: { ...TYPOGRAPHY.sectionSub, ...TYPOGRAPHY.numeric },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconPillBtn: { ...DS.iconBtn },
  newAlbumBtn: { ...DS.sectionActionBtn },
  newAlbumBtnText: { ...TYPOGRAPHY.sectionAction },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4 },
  backText: { fontSize: 14, fontWeight: '700' },
  albumTitleBlock: { marginTop: -4 },
  filterRow: { gap: 8, paddingVertical: 2 },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
  },
  filterChipText: { fontSize: 12, fontWeight: '700' },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 14,
  },
  searchInput: { flex: 1, fontSize: 14 },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
  },
  albumStackWrap: {
    width: '48%',
    position: 'relative',
  },
  albumBackCard: {
    position: 'absolute',
    top: -4,
    left: 8,
    right: 8,
    height: 18,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderWidth: 1,
  },
  albumCoverCard: {
    width: '100%',
    borderRadius: 16,
    overflow: 'hidden',
  },
  featuredCard: {
    borderRadius: 16,
    overflow: 'hidden',
  },
  featuredImg: { width: '100%', height: 180 },
  featuredNoteBox: {
    padding: 20,
    gap: 8,
    minHeight: 112,
    justifyContent: 'center',
  },
  featuredNoteQuote: {
    fontFamily: SERIF_FONT,
    fontSize: 16,
    lineHeight: 23,
    fontWeight: '400',
  },
  featuredMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    padding: 16,
  },
  featuredKicker: { fontSize: 12, fontWeight: '500' },
  featuredTitle: { fontFamily: SERIF_FONT, fontSize: 17, fontWeight: '600', marginTop: 2 },
  featuredDate: { fontSize: 12, fontWeight: '400', marginTop: 2 },
  shuffleBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sectionLabel: { fontSize: 13, fontWeight: '500', marginTop: 4 },
  collageRow: { flexDirection: 'row', gap: 2, height: 148 },
  collageHalf: { flex: 1, height: 148 },
  albumNoteCover: {
    width: '100%',
    height: 148,
    padding: 14,
    justifyContent: 'center',
  },
  albumNoteExcerpt: {
    fontFamily: SERIF_FONT,
    fontSize: 13,
    lineHeight: 19,
  },
  sheetMenuList: { gap: 8, paddingBottom: 8 },
  sheetMenuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: 12,
  },
  sheetMenuText: { fontSize: 15, fontWeight: '500' },
  albumCoverWrap: { position: 'relative' },
  albumCoverImg: { width: '100%', height: 148 },
  albumCoverEmpty: {
    width: '100%',
    height: 148,
    justifyContent: 'center',
    alignItems: 'center',
  },
  albumCountBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(17, 17, 16, 0.72)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  albumCountBadgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '500', fontVariant: ['tabular-nums'] },
  albumCardMeta: { padding: 12, gap: 2 },
  albumCardTitle: { fontFamily: SERIF_FONT, fontSize: 15, fontWeight: '600' },
  albumCardCount: { fontSize: 12, fontWeight: '400' },
  addAlbumCard: {
    width: '48%',
    height: 204,
    borderRadius: 16,
    borderWidth: 1,
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  addAlbumIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  addAlbumCardText: { fontSize: 13, fontWeight: '500' },
  mediaCard: {
    width: '48%',
    borderRadius: 16,
    overflow: 'hidden',
  },
  mediaImage: { width: '100%', height: 155 },
  mediaPreview: {
    height: 155,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  mediaBadge: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  notePreview: {
    height: 155,
    padding: 12,
    gap: 6,
  },
  notePreviewText: {
    fontFamily: SERIF_FONT,
    fontSize: 13,
    lineHeight: 18,
  },
  voicePreview: {
    height: 155,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  voicePlayBadge: {
    width: 46,
    height: 46,
    borderRadius: 23,
    justifyContent: 'center',
    alignItems: 'center',
  },
  voiceDurLabel: { fontSize: 13, fontWeight: '700' },
  mediaMeta: { padding: 10, gap: 3 },
  mediaCaption: { fontFamily: SERIF_FONT, fontSize: 13, fontWeight: '600' },
  mediaDate: { fontSize: 11 },
  emptyCard: {
    borderRadius: 20,
    padding: 28,
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  emptyTitle: { fontSize: 16, fontWeight: '700', marginTop: 4 },
  emptySub: { fontSize: 13, textAlign: 'center', lineHeight: 18 },
  emptyBtn: {
    marginTop: 6,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 18,
  },
  emptyBtnText: { fontSize: 13, fontWeight: '700' },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    width: 52,
    height: 52,
    borderRadius: 26,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheetCard: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 34,
    gap: 12,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sheetTitle: { fontSize: 18, fontWeight: '700' },
  modeSwitch: {
    flexDirection: 'row',
    borderRadius: 14,
    padding: 3,
    gap: 4,
  },
  modeBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 11,
    alignItems: 'center',
  },
  modeBtnText: { fontSize: 12, fontWeight: '700' },
  pickerRow: { gap: 8 },
  pickerChip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 14 },
  pickerChipText: { fontSize: 12, fontWeight: '600' },
  input: { borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14 },
  noteTextArea: { minHeight: 96, textAlignVertical: 'top' },
  createAlbumBtn: {
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
  },
  actionRow: { flexDirection: 'row', gap: 10 },
  addBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 14,
  },
  addBtnText: { fontSize: 14, fontWeight: '700' },
  voiceRecordBox: { gap: 10, alignItems: 'center' },
  recordBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    width: '100%',
    paddingVertical: 14,
    borderRadius: 16,
  },
  recordBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  uploadingRow: { flexDirection: 'row', alignItems: 'center', gap: 8, justifyContent: 'center' },
  uploadingText: { fontSize: 12, fontWeight: '600' },
  viewerBackdrop: { flex: 1, backgroundColor: '#000000' },
  viewerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 52,
    paddingBottom: 12,
    gap: 10,
  },
  viewerTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  viewerSub: { color: 'rgba(255,255,255,0.65)', fontSize: 12, marginTop: 2 },
  viewerHeaderRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  viewerIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.16)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  viewerBody: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 12,
    position: 'relative',
  },
  viewerImage: { width: '100%', height: '100%', borderRadius: 16 },
  viewerVideo: { width: '100%', height: '85%', borderRadius: 16 },
  noteReaderCard: {
    width: '92%',
    maxHeight: '80%',
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 22,
  },
  noteReaderContent: { padding: 24, gap: 12 },
  noteReaderTitle: {
    color: '#FFFFFF',
    fontFamily: SERIF_FONT,
    fontSize: 20,
    fontWeight: '700',
  },
  noteReaderBody: {
    color: 'rgba(255,255,255,0.9)',
    fontFamily: SERIF_FONT,
    fontSize: 16,
    lineHeight: 25,
  },
  voiceReaderCard: { alignItems: 'center', gap: 14, paddingHorizontal: 24 },
  voiceReaderBtn: {
    width: 76,
    height: 76,
    borderRadius: 38,
    justifyContent: 'center',
    alignItems: 'center',
  },
  voiceReaderTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '700', textAlign: 'center' },
  voiceReaderSub: { color: 'rgba(255,255,255,0.7)', fontSize: 13 },
  viewerFallback: {
    width: '80%',
    height: 260,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  viewerFallbackText: { color: '#FFFFFF', fontWeight: '700' },
  navArrow: {
    position: 'absolute',
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  viewerFooter: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 32,
    gap: 12,
  },
  captionTapRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  viewerCaption: {
    color: '#FFFFFF',
    fontFamily: SERIF_FONT,
    fontStyle: 'italic',
    fontSize: 15,
    textAlign: 'center',
  },
  editCaptionRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  editCaptionInput: {
    flex: 1,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.14)',
    color: '#FFFFFF',
    paddingHorizontal: 14,
    fontSize: 14,
  },
  editCaptionSave: {
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 20,
    justifyContent: 'center',
  },
  editCaptionSaveText: { fontSize: 13, fontWeight: '700' },
  moveRow: { gap: 8, paddingVertical: 2 },
  moveChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
  },
  moveChipText: { fontSize: 12, fontWeight: '700' },
  shareChatBtn: {
    height: 46,
    borderRadius: 23,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  shareChatText: { fontSize: 14, fontWeight: '700' },
});

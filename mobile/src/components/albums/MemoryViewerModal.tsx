import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  FlatList,
  Image,
  Modal,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { VideoView, useVideoPlayer } from 'expo-video';
import { AudioPlayer, createAudioPlayer } from 'expo-audio';
import { CoupleTheme, SERIF_FONT } from '../../theme/coupleTheme';
import { Album, AlbumItem } from '../../types/app';
import { ConfirmDialog } from '../common/ConfirmDialog';

const SCREEN_W = Dimensions.get('window').width;

function formatDuration(sec?: number): string {
  const s = Math.max(0, Math.round(sec ?? 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem < 10 ? '0' : ''}${rem}`;
}

const VideoPlayerBox: React.FC<{ uri: string }> = ({ uri }) => {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = false;
    p.play();
  });
  return (
    <VideoView
      player={player}
      style={styles.video}
      nativeControls
      contentFit="contain"
    />
  );
};

interface MemoryViewerModalProps {
  items: AlbumItem[];
  item: AlbumItem | null;
  decryptedUri: string | null;
  decrypting: boolean;
  albums: Album[];
  albumTitleMap: Record<string, string>;
  totalCount: number;
  currentIndex: number;
  theme: CoupleTheme;
  onClose: () => void;
  onSelectIndex: (index: number) => void;
  onDelete: (id: string) => Promise<void>;
  onSaveCaption: (id: string, caption: string) => Promise<void>;
  onSaveNote?: (id: string, title: string, noteBody: string) => Promise<void>;
  onMoveToAlbum: (id: string, targetAlbumId: string) => Promise<void>;
  onShareInChat: (item: AlbumItem, decryptedUri: string | null) => Promise<void>;
  onItemUpdated: (item: AlbumItem) => void;
}

export const MemoryViewerModal: React.FC<MemoryViewerModalProps> = ({
  items,
  item,
  decryptedUri,
  decrypting,
  albums,
  albumTitleMap,
  totalCount,
  currentIndex,
  theme,
  onClose,
  onSelectIndex,
  onDelete,
  onSaveCaption,
  onSaveNote,
  onMoveToAlbum,
  onShareInChat,
  onItemUpdated,
}) => {
  const [editingCaption, setEditingCaption] = useState(false);
  const [captionDraft, setCaptionDraft] = useState('');
  const [editingNote, setEditingNote] = useState(false);
  const [noteTitleDraft, setNoteTitleDraft] = useState('');
  const [noteBodyDraft, setNoteBodyDraft] = useState('');
  const [moveOpen, setMoveOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [isPlayingVoice, setIsPlayingVoice] = useState(false);
  const playerRef = useRef<AudioPlayer | null>(null);

  const stopVoicePlayback = () => {
    if (playerRef.current) {
      try {
        playerRef.current.pause();
        playerRef.current.remove();
      } catch {
        // ignore
      }
      playerRef.current = null;
    }
    setIsPlayingVoice(false);
  };

  useEffect(() => {
    stopVoicePlayback();
    setEditingCaption(false);
    setEditingNote(false);
    setMoveOpen(false);
    setCaptionDraft(item?.caption ?? '');
    setNoteTitleDraft(item?.caption ?? '');
    setNoteBodyDraft(item?.noteBody ?? '');
  }, [item?.id]);

  const listRef = useRef<FlatList<AlbumItem>>(null);
  const wasVisibleRef = useRef(false);

  useEffect(() => {
    return () => stopVoicePlayback();
  }, []);

  useEffect(() => {
    const isVisible = Boolean(item);
    if (isVisible && !wasVisibleRef.current && currentIndex >= 0 && currentIndex < items.length) {
      setTimeout(() => {
        listRef.current?.scrollToIndex({ index: currentIndex, animated: false });
      }, 10);
    }
    wasVisibleRef.current = isVisible;
  }, [item, currentIndex, items.length]);

  const handleMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const page = Math.round(e.nativeEvent.contentOffset.x / SCREEN_W);
    if (page >= 0 && page < items.length && page !== currentIndex) {
      onSelectIndex(page);
    }
  };

  const toggleVoicePlayback = (uri?: string) => {
    if (!uri) return;
    if (isPlayingVoice) {
      stopVoicePlayback();
      return;
    }
    stopVoicePlayback();
    try {
      const p = createAudioPlayer({ uri });
      playerRef.current = p;
      setIsPlayingVoice(true);
      p.play();
      p.addListener('playbackStatusUpdate', (status) => {
        if (status.didJustFinish) {
          stopVoicePlayback();
        }
      });
    } catch {
      setIsPlayingVoice(false);
    }
  };

  const handleClose = () => {
    stopVoicePlayback();
    onClose();
  };

  const handleDelete = () => {
    if (!item) return;
    setConfirmDeleteOpen(true);
  };

  const handleSaveCaption = async () => {
    if (!item) return;
    const clean = captionDraft.trim();
    if (clean) {
      await onSaveCaption(item.id, clean);
      onItemUpdated({ ...item, caption: clean });
    }
    setEditingCaption(false);
  };

  return (
    <Modal
      visible={Boolean(item)}
      transparent
      animationType="fade"
      onRequestClose={handleClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title} numberOfLines={1}>
              {item ? albumTitleMap[item.albumId] ?? 'Memory' : 'Memory'}
            </Text>
            <Text style={styles.sub}>
              {item?.takenAt}
              {totalCount > 1 && currentIndex >= 0
                ? ` · ${currentIndex + 1}/${totalCount}`
                : ''}
            </Text>
          </View>
          <View style={styles.headerRight}>
            <TouchableOpacity style={styles.iconBtn} onPress={handleClose}>
              <Ionicons name="close" size={20} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.body}>
          <FlatList
            ref={listRef}
            data={items}
            keyExtractor={(m) => m.id}
            horizontal
            pagingEnabled
            snapToInterval={SCREEN_W}
            disableIntervalMomentum
            bounces={false}
            overScrollMode="never"
            initialNumToRender={3}
            maxToRenderPerBatch={3}
            windowSize={5}
            showsHorizontalScrollIndicator={false}
            getItemLayout={(_, i) => ({
              length: SCREEN_W,
              offset: SCREEN_W * i,
              index: i,
            })}
            onMomentumScrollEnd={handleMomentumEnd}
            renderItem={({ item: m }) => {
              const isCurrent = m.id === item?.id;
              const uri = isCurrent ? (decryptedUri ?? m.localUri ?? null) : (m.localUri ?? null);

              return (
                <View style={styles.page}>
                  {isCurrent && decrypting ? (
                    <ActivityIndicator size="large" color="#FFFFFF" />
                  ) : m.mimeType === 'text/note' ? (
                    <ScrollView
                      style={styles.noteReaderCard}
                      contentContainerStyle={styles.noteReaderContent}
                    >
                      <Ionicons name="heart" size={20} color={theme.primary} />
                      {isCurrent && editingNote ? (
                        <View style={styles.noteEditWrap}>
                          <TextInput
                            style={styles.noteTitleInput}
                            value={noteTitleDraft}
                            onChangeText={setNoteTitleDraft}
                            placeholder="Note title..."
                            placeholderTextColor="rgba(255,255,255,0.45)"
                          />
                          <TextInput
                            style={styles.noteBodyInput}
                            value={noteBodyDraft}
                            onChangeText={setNoteBodyDraft}
                            placeholder="Write your note..."
                            placeholderTextColor="rgba(255,255,255,0.45)"
                            multiline
                          />
                          <View style={styles.noteEditBtns}>
                            <TouchableOpacity
                              style={styles.noteCancelBtn}
                              onPress={() => setEditingNote(false)}
                            >
                              <Text style={styles.noteCancelText}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={[styles.noteSaveBtn, { backgroundColor: theme.primary }]}
                              onPress={async () => {
                                if (!onSaveNote) return;
                                const t = noteTitleDraft.trim() || m.caption;
                                const b = noteBodyDraft.trim();
                                await onSaveNote(m.id, t, b);
                                onItemUpdated({ ...m, caption: t, noteBody: b });
                                setEditingNote(false);
                              }}
                            >
                              <Text style={[styles.noteSaveText, { color: theme.primaryText }]}>
                                Save Note
                              </Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                      ) : (
                        <>
                          <Text style={styles.noteReaderTitle}>{m.caption}</Text>
                          <Text style={styles.noteReaderBody}>
                            {m.noteBody || m.caption}
                          </Text>
                          {onSaveNote && (
                            <TouchableOpacity
                              style={styles.noteEditTrigger}
                              onPress={() => {
                                setNoteTitleDraft(m.caption);
                                setNoteBodyDraft(m.noteBody ?? '');
                                setEditingNote(true);
                              }}
                            >
                              <Ionicons name="pencil-outline" size={14} color="rgba(255,255,255,0.8)" />
                              <Text style={styles.noteEditTriggerText}>Edit Note</Text>
                            </TouchableOpacity>
                          )}
                        </>
                      )}
                    </ScrollView>
                  ) : m.mimeType === 'audio/m4a' ? (
                    <View style={styles.voiceReaderCard}>
                      <TouchableOpacity
                        style={[styles.voiceReaderBtn, { backgroundColor: theme.primary }]}
                        onPress={() => toggleVoicePlayback(uri ?? undefined)}
                      >
                        <Ionicons
                          name={isCurrent && isPlayingVoice ? 'pause' : 'play'}
                          size={32}
                          color={theme.primaryText}
                        />
                      </TouchableOpacity>
                      <Text style={styles.voiceReaderTitle}>{m.caption}</Text>
                      <Text style={styles.voiceReaderSub}>
                        {isCurrent && isPlayingVoice
                          ? 'Playing...'
                          : `Voice Note · ${formatDuration(m.durationSec)}`}
                      </Text>
                    </View>
                  ) : m.mimeType === 'video/mp4' && uri && isCurrent ? (
                    <VideoPlayerBox uri={uri} />
                  ) : uri ? (
                    <Image source={{ uri }} style={styles.image} resizeMode="contain" />
                  ) : (
                    <View style={[styles.fallback, { backgroundColor: m.accentColor ?? '#334155' }]}>
                      <Ionicons
                        name={m.mimeType === 'video/mp4' ? 'play-circle' : 'lock-closed'}
                        size={28}
                        color="#FFFFFF"
                      />
                      <Text style={styles.fallbackText}>
                        {m.mimeType === 'video/mp4' ? 'Video Memory' : 'Encrypted Memory'}
                      </Text>
                    </View>
                  )}
                </View>
              );
            }}
          />
        </View>

        <View style={styles.footer}>
          {editingCaption ? (
            <View style={styles.editCaptionRow}>
              <TextInput
                style={styles.editCaptionInput}
                value={captionDraft}
                onChangeText={setCaptionDraft}
                onSubmitEditing={handleSaveCaption}
                placeholder="Write a caption..."
                placeholderTextColor="rgba(255,255,255,0.5)"
                autoFocus
              />
              <TouchableOpacity
                style={[styles.editCaptionSave, { backgroundColor: theme.primary }]}
                onPress={handleSaveCaption}
              >
                <Text style={[styles.editCaptionSaveText, { color: theme.primaryText }]}>
                  Save
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              style={styles.captionTapRow}
              onPress={() => setEditingCaption(true)}
            >
              <Text style={styles.caption} numberOfLines={2}>
                {item?.caption}
              </Text>
              <Ionicons name="pencil-outline" size={14} color="rgba(255,255,255,0.65)" />
            </TouchableOpacity>
          )}

          {item && (
            <View style={styles.footerActionsRow}>
              <TouchableOpacity
                style={styles.moveIconBtn}
                onPress={() => setMoveOpen(true)}
              >
                <Ionicons name="swap-horizontal-outline" size={19} color="#FFFFFF" />
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.shareChatBtn, { backgroundColor: theme.primary }]}
                onPress={async () => {
                  stopVoicePlayback();
                  await onShareInChat(item, decryptedUri);
                }}
              >
                <Ionicons name="chatbubble-outline" size={16} color={theme.primaryText} />
                <Text style={[styles.shareChatText, { color: theme.primaryText }]}>
                  Share in Chat
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.deleteIconBtn}
                onPress={handleDelete}
              >
                <Ionicons name="trash-outline" size={18} color="#FCA5A5" />
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Instant In-Modal Move to Album Overlay (no nested Modal flicker) */}
        {moveOpen && item && (
          <View style={styles.moveSheetBackdrop}>
            <TouchableOpacity
              style={{ flex: 1 }}
              activeOpacity={1}
              onPress={() => setMoveOpen(false)}
            />
            <View style={[styles.moveSheetCard, { backgroundColor: theme.surface }]}>
              <View style={[styles.moveHandle, { backgroundColor: theme.divider }]} />
              <View style={styles.moveSheetHeader}>
                <Text style={[styles.moveSheetTitle, { color: theme.text }]}>
                  Move to Album
                </Text>
                <TouchableOpacity
                  style={[styles.moveCloseBtn, { backgroundColor: theme.surfaceAlt }]}
                  onPress={() => setMoveOpen(false)}
                >
                  <Ionicons name="close" size={18} color={theme.textMuted} />
                </TouchableOpacity>
              </View>
              <View style={styles.moveList}>
                {albums.map((a) => {
                  const isHere = item.albumId === a.id;
                  return (
                    <TouchableOpacity
                      key={a.id}
                      style={[
                        styles.moveOption,
                        {
                          backgroundColor: isHere
                            ? theme.primarySoft
                            : theme.surfaceAlt,
                        },
                      ]}
                      disabled={isHere}
                      onPress={async () => {
                        await onMoveToAlbum(item.id, a.id);
                        onItemUpdated({ ...item, albumId: a.id });
                        setMoveOpen(false);
                      }}
                    >
                      <View style={styles.moveOptionLeft}>
                        <Ionicons
                          name={isHere ? 'folder-open' : 'folder-outline'}
                          size={18}
                          color={isHere ? theme.primary : theme.textMuted}
                        />
                        <Text
                          style={[
                            styles.moveOptionText,
                            { color: isHere ? theme.primary : theme.text },
                          ]}
                        >
                          {a.title}
                        </Text>
                      </View>
                      {isHere && (
                        <Ionicons name="checkmark-circle" size={18} color={theme.primary} />
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          </View>
        )}
      </View>

      <ConfirmDialog
        visible={confirmDeleteOpen}
        title="Delete this memory?"
        message="This will remove it from your private album. You can't undo this."
        confirmLabel="Delete"
        cancelLabel="Keep it"
        destructive
        icon="trash-outline"
        theme={theme}
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={async () => {
          if (!item) return;
          const id = item.id;
          setConfirmDeleteOpen(false);
          handleClose();
          await onDelete(id);
        }}
      />
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: '#000000' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 52,
    paddingBottom: 12,
    gap: 10,
  },
  title: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  sub: { color: 'rgba(255,255,255,0.65)', fontSize: 12, marginTop: 2 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.16)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  body: {
    flex: 1,
    position: 'relative',
  },
  page: {
    width: SCREEN_W,
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  image: { width: '100%', height: '100%', borderRadius: 16 },
  video: { width: '100%', height: '85%', borderRadius: 16 },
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
  noteEditTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  noteEditTriggerText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  noteEditWrap: { width: '100%', gap: 10 },
  noteTitleInput: {
    color: '#FFFFFF',
    fontFamily: SERIF_FONT,
    fontSize: 18,
    fontWeight: '700',
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  noteBodyInput: {
    color: '#FFFFFF',
    fontSize: 15,
    lineHeight: 22,
    minHeight: 110,
    textAlignVertical: 'top',
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  noteEditBtns: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  noteCancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  noteCancelText: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
  noteSaveBtn: { paddingHorizontal: 16, paddingVertical: 9, borderRadius: 12 },
  noteSaveText: { fontSize: 13, fontWeight: '700' },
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
  fallback: {
    width: '80%',
    height: 260,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  fallbackText: { color: '#FFFFFF', fontWeight: '700' },
  navArrow: {
    position: 'absolute',
    top: '46%',
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  footer: {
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
  caption: {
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
  footerActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  moveIconBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: 'rgba(255,255,255,0.16)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  shareChatBtn: {
    flex: 1,
    height: 46,
    borderRadius: 23,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  deleteIconBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: 'rgba(239,68,68,0.18)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  shareChatText: { fontSize: 14, fontWeight: '700' },
  moveSheetBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.58)',
    justifyContent: 'flex-end',
    zIndex: 20,
  },
  moveSheetCard: {
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 34,
    gap: 14,
  },
  moveHandle: {
    alignSelf: 'center',
    width: 38,
    height: 4,
    borderRadius: 2,
  },
  moveSheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  moveSheetTitle: { fontFamily: SERIF_FONT, fontSize: 20, fontWeight: '700' },
  moveCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  moveList: { gap: 8 },
  moveOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: 14,
  },
  moveOptionLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  moveOptionText: { fontSize: 14, fontWeight: '700' },
});

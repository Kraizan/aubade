import React, { useEffect, useRef, useState } from 'react';
import {
  Dimensions,
  FlatList,
  Image,
  Modal,
  NativeScrollEvent,
  NativeSyntheticEvent,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { CoupleTheme, SERIF_FONT } from '../../theme/coupleTheme';
import { PhotoDrop } from '../../types/app';
import { ConfirmDialog } from '../common/ConfirmDialog';

const SCREEN_W = Dimensions.get('window').width;

interface ClickStoryModalProps {
  visible: boolean;
  glimpses: PhotoDrop[];
  index: number;
  partnerName: string;
  theme: CoupleTheme;
  formatAgo: (iso?: string) => string;
  formatExpiresIn: (expiresAt?: string, createdAt?: string) => string;
  onChangeIndex: (next: number) => void;
  onClose: () => void;
  onSaveToAlbum: (id: string) => void;
  onReact: (id: string, emoji: string) => void;
  onDelete?: (id: string) => void;
  onSendClick: () => void;
  onReplyInChat: (text: string, click: PhotoDrop) => Promise<void>;
}

export const ClickStoryModal: React.FC<ClickStoryModalProps> = ({
  visible,
  glimpses,
  index,
  partnerName,
  theme,
  formatAgo,
  formatExpiresIn,
  onChangeIndex,
  onClose,
  onSaveToAlbum,
  onReact,
  onDelete,
  onSendClick,
  onReplyInChat,
}) => {
  const [replyOpen, setReplyOpen] = useState(false);
  const [replyDraft, setReplyDraft] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [reactPickerOpen, setReactPickerOpen] = useState(false);
  const listRef = useRef<FlatList<PhotoDrop>>(null);

  const activeClick = glimpses[index] ?? glimpses[0] ?? null;

  useEffect(() => {
    if (visible && glimpses.length > 0 && index >= 0 && index < glimpses.length) {
      setTimeout(() => {
        listRef.current?.scrollToIndex({ index, animated: false });
      }, 20);
    }
  }, [visible]);

  const handleClose = () => {
    setReplyOpen(false);
    setReplyDraft('');
    setReactPickerOpen(false);
    onClose();
  };

  const handleSendReply = async () => {
    const trimmed = replyDraft.trim();
    if (!trimmed || !activeClick) return;
    await onReplyInChat(trimmed, activeClick);
    setReplyDraft('');
    setReplyOpen(false);
    setReactPickerOpen(false);
  };

  const handleMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const page = Math.round(e.nativeEvent.contentOffset.x / SCREEN_W);
    if (page >= 0 && page < glimpses.length && page !== index) {
      onChangeIndex(page);
    }
  };

  const goToIndex = (next: number) => {
    if (next < 0 || next >= glimpses.length || next === index) return;
    onChangeIndex(next);
    listRef.current?.scrollToIndex({ index: next, animated: true });
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleClose}
    >
      <View style={styles.backdrop}>
        {glimpses.length > 0 && (
          <View style={styles.progressRow}>
            {glimpses.map((g, i) => (
              <View
                key={g.id}
                style={[
                  styles.progressSeg,
                  {
                    backgroundColor:
                      i <= index ? '#FFFFFF' : 'rgba(255,255,255,0.28)',
                  },
                ]}
              />
            ))}
          </View>
        )}

        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title} numberOfLines={1}>
              {activeClick?.sender === 'me' ? 'Your Click' : `From ${partnerName}`}
            </Text>
            <Text style={styles.sub}>
              {activeClick
                ? `${formatAgo(activeClick.createdAt)} · ${formatExpiresIn(activeClick.expiresAt, activeClick.createdAt)}${glimpses.length > 1 ? ` · ${index + 1}/${glimpses.length}` : ''}`
                : ''}
            </Text>
          </View>
          {activeClick?.sender === 'me' && onDelete && (
            <TouchableOpacity
              style={[styles.closeBtn, { marginRight: 8 }]}
              onPress={() => setConfirmDelete(true)}
            >
              <Ionicons name="trash-outline" size={18} color="#FFFFFF" />
            </TouchableOpacity>
          )}
          <TouchableOpacity style={styles.closeBtn} onPress={handleClose}>
            <Ionicons name="close" size={20} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        <View style={styles.body}>
          <FlatList
            ref={listRef}
            data={glimpses}
            keyExtractor={(g) => g.id}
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
            renderItem={({ item: g }) => (
              <View style={styles.page}>
                {g.uri ? (
                  <Image source={{ uri: g.uri }} style={styles.img} resizeMode="contain" />
                ) : (
                  <View style={styles.empty}>
                    <Ionicons name="camera-outline" size={44} color="rgba(255,255,255,0.6)" />
                    <Text style={styles.emptyText}>{`“${g.caption}”`}</Text>
                  </View>
                )}
              </View>
            )}
          />
          {glimpses.length > 1 && (
            <>
              <TouchableOpacity
                activeOpacity={1}
                style={styles.navZoneLeft}
                onPress={() => goToIndex(index - 1)}
              />
              <TouchableOpacity
                activeOpacity={1}
                style={styles.navZoneRight}
                onPress={() => goToIndex(index + 1)}
              />
            </>
          )}
        </View>

        <View style={styles.footer}>
          {reactPickerOpen && activeClick && !replyOpen && (
            <View style={styles.emojiBar}>
              {['❤️', '😍', '🔥', '😂', '🥹', '💋'].map((emoji) => {
                const selected = activeClick.reaction === emoji;
                return (
                  <TouchableOpacity
                    key={emoji}
                    style={[
                      styles.emojiBtn,
                      selected && { backgroundColor: 'rgba(255,255,255,0.22)' },
                    ]}
                    onPress={() => {
                      onReact(activeClick.id, emoji);
                      setReactPickerOpen(false);
                    }}
                  >
                    <Text style={styles.emojiText}>{emoji}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {activeClick?.uri && !replyOpen && (
            <Text style={styles.caption} numberOfLines={2}>
              {activeClick.caption}
            </Text>
          )}

          {replyOpen ? (
            <View style={styles.replyInputRow}>
              <TouchableOpacity
                style={styles.iconBtn}
                onPress={() => {
                  setReplyOpen(false);
                  setReplyDraft('');
                }}
              >
                <Ionicons name="close" size={18} color="#FFFFFF" />
              </TouchableOpacity>
              <TextInput
                style={styles.replyInput}
                placeholder={`Reply to ${activeClick?.sender === 'me' ? 'your' : `${partnerName}'s`} Click...`}
                placeholderTextColor="rgba(255,255,255,0.55)"
                value={replyDraft}
                onChangeText={setReplyDraft}
                onSubmitEditing={handleSendReply}
                returnKeyType="send"
                autoFocus
              />
              <TouchableOpacity
                style={[
                  styles.iconBtn,
                  {
                    backgroundColor: replyDraft.trim()
                      ? theme.primary
                      : 'rgba(255,255,255,0.16)',
                  },
                ]}
                onPress={handleSendReply}
                disabled={!replyDraft.trim()}
              >
                <Ionicons
                  name="arrow-up"
                  size={18}
                  color={replyDraft.trim() ? theme.primaryText : '#FFFFFF'}
                />
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.btnsRow}>
              <TouchableOpacity
                style={[
                  styles.actionBtn,
                  { backgroundColor: 'rgba(255,255,255,0.16)' },
                ]}
                onPress={() => {
                  setReactPickerOpen(false);
                  setReplyOpen(true);
                }}
              >
                <Ionicons name="chatbubble-outline" size={16} color="#FFFFFF" />
                <Text style={[styles.actionBtnText, { color: '#FFFFFF' }]}>
                  Reply
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: theme.primary }]}
                onPress={() => {
                  handleClose();
                  onSendClick();
                }}
              >
                <Ionicons name="camera" size={16} color={theme.primaryText} />
                <Text style={[styles.actionBtnText, { color: theme.primaryText }]}>
                  Send Click
                </Text>
              </TouchableOpacity>
              {activeClick && (
                <TouchableOpacity
                  style={[
                    styles.iconBtn,
                    {
                      backgroundColor: activeClick.reaction
                        ? 'rgba(255,255,255,0.26)'
                        : 'rgba(255,255,255,0.16)',
                    },
                  ]}
                  onPress={() => setReactPickerOpen((v) => !v)}
                >
                  {activeClick.reaction ? (
                    <Text style={{ fontSize: 18 }}>{activeClick.reaction}</Text>
                  ) : (
                    <Ionicons name="happy-outline" size={19} color="#FFFFFF" />
                  )}
                </TouchableOpacity>
              )}
              {activeClick && (
                <TouchableOpacity
                  style={[
                    styles.iconBtn,
                    {
                      backgroundColor: activeClick.savedToAlbum
                        ? '#10B981'
                        : 'rgba(255,255,255,0.16)',
                    },
                  ]}
                  onPress={() => onSaveToAlbum(activeClick.id)}
                  disabled={Boolean(activeClick.savedToAlbum)}
                >
                  <Ionicons
                    name={activeClick.savedToAlbum ? 'checkmark' : 'bookmark-outline'}
                    size={18}
                    color="#FFFFFF"
                  />
                </TouchableOpacity>
              )}
            </View>
          )}
        </View>
      </View>

      <ConfirmDialog
        visible={confirmDelete}
        theme={theme}
        destructive
        title="Delete 24h Click?"
        message="This photo story will be removed immediately."
        confirmLabel="Delete"
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          if (activeClick && onDelete) {
            onDelete(activeClick.id);
            if (glimpses.length <= 1) handleClose();
          }
        }}
      />
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: '#000000' },
  progressRow: {
    flexDirection: 'row',
    gap: 4,
    paddingHorizontal: 16,
    paddingTop: 48,
  },
  progressSeg: { flex: 1, height: 2.5, borderRadius: 2 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 12,
  },
  title: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  sub: { color: 'rgba(255,255,255,0.65)', fontSize: 12, marginTop: 2 },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.16)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  body: { flex: 1 },
  navZoneLeft: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: '32%',
  },
  navZoneRight: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: '32%',
  },
  page: {
    width: SCREEN_W,
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  img: { width: '100%', height: '100%', borderRadius: 16 },
  empty: { alignItems: 'center', gap: 12, paddingHorizontal: 32 },
  emptyText: {
    color: '#FFFFFF',
    fontFamily: SERIF_FONT,
    fontStyle: 'italic',
    fontSize: 18,
    textAlign: 'center',
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 34,
    gap: 12,
    alignItems: 'center',
  },
  emojiBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(24,24,27,0.9)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 24,
  },
  emojiBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emojiText: { fontSize: 20 },
  caption: {
    color: 'rgba(255,255,255,0.88)',
    fontFamily: SERIF_FONT,
    fontStyle: 'italic',
    fontSize: 15,
    textAlign: 'center',
  },
  btnsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    width: '100%',
  },
  actionBtn: {
    flex: 1,
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 14,
    borderRadius: 24,
  },
  actionBtnText: { fontSize: 13, fontWeight: '700' },
  iconBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.16)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  replyInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    width: '100%',
  },
  replyInput: {
    flex: 1,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.14)',
    color: '#FFFFFF',
    paddingHorizontal: 16,
    fontSize: 14,
  },
});

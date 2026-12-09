import React, { useEffect, useRef, useState } from 'react';
import {
  FlatList,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as ImagePicker from 'expo-image-picker';
import { AudioPlayer,
  createAudioPlayer,
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
} from 'expo-audio';
import { useApp } from '../../context/AppContext';
import { getCardElevation, getCoupleTheme } from '../../theme/coupleTheme';
import { DS } from '../../theme/designSystem';
import { BottomSheet } from '../../components/common/BottomSheet';
import { ChatMessageBubble } from '../../components/chat/ChatMessageBubble';
import { MessageActionSheet } from '../../components/chat/MessageActionSheet';
import { analyzeMessageToneAsync } from '../../services/localAI';
import { ChatMessage, ConflictAnalysis } from '../../types/app';

function formatDateDivider(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const dayKey = (x: Date) => `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`;
  if (dayKey(d) === dayKey(now)) return 'Today';
  const yesterday = new Date(now.getTime() - 86400000);
  if (dayKey(d) === dayKey(yesterday)) return 'Yesterday';
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

interface ChatTabProps {
  focusMessageId?: string | null;
  onClearFocusMessage?: () => void;
  pendingQuote?: {
    id: string;
    promptText: string;
    myAnswer?: string;
    partnerAnswer?: string;
  } | null;
  onClearPendingQuote?: () => void;
}

export const ChatTab: React.FC<ChatTabProps> = ({
  focusMessageId,
  onClearFocusMessage,
  pendingQuote,
  onClearPendingQuote,
}) => {
  const {
    profile,
    messages,
    glimpses,
    albumItems,
    sendMessage,
    editMessage,
    deleteMessage,
    markViewOnceRead,
    toggleMessageReaction,
    rememberMessageAsFact,
  } = useApp();
  const mode = profile?.themeMode ?? (profile?.rolePreset === 'girl' ? 'light' : 'dark');
  const theme = getCoupleTheme(profile?.rolePreset, mode);
  const [draft, setDraft] = useState('');
  const [viewOnce, setViewOnce] = useState(false);
  const [whisper, setWhisper] = useState(false);
  const [showExtras, setShowExtras] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [rememberNotice, setRememberNotice] = useState<string | null>(null);
  const [replyingTo, setReplyingTo] = useState<ChatMessage | null>(null);
  const [editingMsg, setEditingMsg] = useState<ChatMessage | null>(null);
  const [activeMsgId, setActiveMsgId] = useState<string | null>(null);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [revealedWhispers, setRevealedWhispers] = useState<Record<string, boolean>>({});
  const [pendingImageUri, setPendingImageUri] = useState<string | null>(null);

  useEffect(() => {
    if (!pendingQuote) return;
    setEditingMsg(null);
    setReplyingTo({
      id: pendingQuote.id,
      sender: 'partner',
      text: pendingQuote.promptText,
      ciphertext: '',
      nonce: '',
      createdAt: new Date().toISOString(),
      messageType: 'text',
      replyTo: {
        id: pendingQuote.id,
        sender: 'partner',
        text: pendingQuote.promptText,
        kind: 'daily_prompt',
        promptText: pendingQuote.promptText,
        myAnswer: pendingQuote.myAnswer,
        partnerAnswer: pendingQuote.partnerAnswer,
      },
    });
    onClearPendingQuote?.();
  }, [pendingQuote, onClearPendingQuote]);
  const [previewClick, setPreviewClick] = useState<{ uri: string; caption: string } | null>(null);
  const [androidKeyboardOffset, setAndroidKeyboardOffset] = useState(0);
  const listRef = useRef<FlatList>(null);
  const [nudge, setNudge] = useState<ConflictAnalysis | null>(null);
  const [cooldownSec, setCooldownSec] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [playProgress, setPlayProgress] = useState(0);
  const playerRef = useRef<AudioPlayer | null>(null);
  const playTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordStartRef = useRef<number>(0);
  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);

  const stopVoiceTimer = () => {
    if (playTimerRef.current) {
      clearInterval(playTimerRef.current);
      playTimerRef.current = null;
    }
  };

  const togglePlayVoice = async (msgId: string, audioUri?: string) => {
    stopVoiceTimer();
    if (playerRef.current) {
      try {
        playerRef.current.pause();
        playerRef.current.remove();
      } catch {}
      playerRef.current = null;
      if (playingId === msgId) {
        setPlayingId(null);
        setPlayProgress(0);
        return;
      }
    }
    if (!audioUri) {
      setPlayingId(playingId === msgId ? null : msgId);
      setPlayProgress(0);
      return;
    }
    try {
      const player = createAudioPlayer(audioUri);
      playerRef.current = player;
      setPlayingId(msgId);
      setPlayProgress(0);
      player.play();
      playTimerRef.current = setInterval(() => {
        if (!playerRef.current) return;
        const dur = playerRef.current.duration || 0;
        const cur = playerRef.current.currentTime || 0;
        if (dur > 0) {
          const pct = Math.min(1, cur / dur);
          setPlayProgress(pct);
          if (pct >= 0.99) {
            stopVoiceTimer();
            setPlayingId(null);
            setPlayProgress(0);
          }
        }
      }, 150);
    } catch {
      setPlayingId(null);
      setPlayProgress(0);
    }
  };

  useEffect(() => {
    return () => {
      stopVoiceTimer();
    };
  }, []);

  useEffect(() => {
    if (!nudge || cooldownSec <= 0) return;
    const t = setInterval(() => setCooldownSec((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [nudge, cooldownSec]);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const showSub = Keyboard.addListener('keyboardDidShow', (e) => {
      // Subtract floating dock height (~74px) so composer sits flush above keyboard
      setAndroidKeyboardOffset(Math.max(0, e.endCoordinates.height - 74));
    });
    const hideSub = Keyboard.addListener('keyboardDidHide', () => {
      setAndroidKeyboardOffset(0);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const prevCountRef = useRef(messages.length);
  useEffect(() => {
    if (messages.length > prevCountRef.current) {
      listRef.current?.scrollToOffset({ offset: 0, animated: true });
    }
    prevCountRef.current = messages.length;
  }, [messages.length]);

  if (!profile) return null;

  const buildReplyPayload = () =>
    replyingTo
      ? replyingTo.replyTo ?? {
          id: replyingTo.id,
          sender: replyingTo.sender,
          text: replyingTo.text,
        }
      : undefined;

  const resetComposer = () => {
    setDraft('');
    setPendingImageUri(null);
    setViewOnce(false);
    setWhisper(false);
    setReplyingTo(null);
  };

  const handleSendPress = async () => {
    const trimmed = draft.trim();
    if (!trimmed && !pendingImageUri) return;

    if (editingMsg) {
      if (!trimmed) return;
      await editMessage(editingMsg.id, trimmed);
      setEditingMsg(null);
      setDraft('');
      return;
    }

    if (trimmed && profile.isPro && profile.localAiOptIn && profile.aiCooldownEnabled) {
      const check = await analyzeMessageToneAsync(trimmed, profile.aiSensitivity, true);
      if (check.shouldNudge) {
        setNudge(check);
        setCooldownSec(15);
        return;
      }
    }

    await sendMessage(
      trimmed || (viewOnce ? 'View-once photo' : 'Photo'),
      {
        messageType: pendingImageUri ? 'image' : 'text',
        imageUri: pendingImageUri ?? undefined,
        isViewOnce: viewOnce,
        isWhisper: whisper,
        replyTo: buildReplyPayload(),
      }
    );
    resetComposer();
  };

  const handleSendAnyway = async () => {
    const trimmed = draft.trim();
    setNudge(null);
    if (!trimmed && !pendingImageUri) return;
    await sendMessage(
      trimmed || (viewOnce ? 'View-once photo' : 'Photo'),
      {
        messageType: pendingImageUri ? 'image' : 'text',
        imageUri: pendingImageUri ?? undefined,
        isViewOnce: viewOnce,
        isWhisper: whisper,
        replyTo: buildReplyPayload(),
      }
    );
    resetComposer();
  };

  const handlePickRewrite = async (rewritten: string) => {
    setNudge(null);
    await sendMessage(rewritten, {
      messageType: pendingImageUri ? 'image' : 'text',
      imageUri: pendingImageUri ?? undefined,
      isViewOnce: viewOnce,
      isWhisper: whisper,
      replyTo: buildReplyPayload(),
    });
    resetComposer();
  };

  const simulatePartnerReply = async () => {
    await sendMessage(
      "Miss you too! Also my vanilla body mist ran out today 😩",
      { sender: 'partner' }
    );
  };

  const startRecording = async () => {
    if (isRecording) return;
    try {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) return;
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      await audioRecorder.prepareToRecordAsync();
      audioRecorder.record();
      recordStartRef.current = Date.now();
      setIsRecording(true);
    } catch {
      // Fallback for simulators without mic
      setIsRecording(true);
      recordStartRef.current = Date.now();
    }
  };

  const stopAndSendRecording = async () => {
    if (!isRecording) return;
    let uri: string | undefined;
    try {
      await audioRecorder.stop();
      uri = audioRecorder.uri ?? undefined;
    } catch {}
    const durationSec = Math.max(
      1,
      Math.round((Date.now() - recordStartRef.current) / 1000)
    );
    setIsRecording(false);
    await sendMessage(`Voice note (${durationSec}s)`, {
      messageType: 'voice',
      voiceDurationSec: durationSec,
      audioUri: uri,
    });
  };

  const handleSendPhoto = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.75,
    });
    if (!res.canceled && res.assets[0]?.uri) {
      setEditingMsg(null);
      setPendingImageUri(res.assets[0].uri);
      setShowExtras(false);
    }
  };

  const visibleMessages = searchQuery.trim()
    ? messages.filter((m) =>
        m.text.toLowerCase().includes(searchQuery.trim().toLowerCase())
      )
    : messages;

  const invertedMessages = [...visibleMessages].reverse();

  useEffect(() => {
    if (!focusMessageId) return;
    const idx = invertedMessages.findIndex((m) => m.id === focusMessageId);
    if (idx >= 0) {
      setTimeout(() => {
        listRef.current?.scrollToIndex({ index: idx, animated: true, viewPosition: 0.5 });
      }, 120);
      setHighlightedId(focusMessageId);
      const t = setTimeout(() => setHighlightedId(null), 2000);
      onClearFocusMessage?.();
      return () => clearTimeout(t);
    }
    onClearFocusMessage?.();
  }, [focusMessageId, invertedMessages, onClearFocusMessage]);

  return (
    <KeyboardAvoidingView
      style={[
        styles.root,
        Platform.OS === 'android' && androidKeyboardOffset > 0
          ? { paddingBottom: androidKeyboardOffset }
          : null,
      ]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 96 : 0}
    >
      {/* Partner Presence Header */}
      <View style={[styles.banner, { borderBottomColor: theme.divider }]}>
        <View style={styles.chatPartnerLeft}>
          <View style={[styles.chatAvatar, { backgroundColor: theme.primarySoft }]}>
            <Text style={[styles.chatAvatarText, { color: theme.primary }]}>
              {(profile.partnerName || 'P').charAt(0).toUpperCase()}
            </Text>
          </View>
          <View>
            <Text style={[styles.chatHeaderName, { color: theme.text }]}>
              {profile.partnerName}
            </Text>
            <Text style={[styles.bannerText, { color: theme.textMuted }]}>
              E2EE · {profile.partnerMood || 'Private'}
            </Text>
          </View>
        </View>
        <TouchableOpacity
          style={[styles.searchIconBtn, { backgroundColor: theme.surfaceAlt }]}
          onPress={() => {
            setShowSearch((s) => !s);
            setSearchQuery('');
          }}
        >
          <Ionicons
            name={showSearch ? 'close' : 'search-outline'}
            size={17}
            color={theme.text}
          />
        </TouchableOpacity>
      </View>

      {showSearch && (
        <View style={[styles.searchRow, { backgroundColor: theme.surface, borderBottomColor: theme.divider }]}>
          <Ionicons name="search-outline" size={15} color={theme.textMuted} />
          <TextInput
            style={[styles.searchInput, { color: theme.text }]}
            placeholder="Search"
            placeholderTextColor={theme.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoFocus
          />
        </View>
      )}

      {rememberNotice && (
        <View style={[styles.noticePill, { backgroundColor: theme.primarySoft }]}>
          <Ionicons name="sparkles" size={13} color={theme.primary} />
          <Text style={[styles.noticeText, { color: theme.primary }]}>
            {rememberNotice}
          </Text>
        </View>
      )}

      <FlatList
        ref={listRef}
        data={invertedMessages}
        inverted={invertedMessages.length > 0}
        extraData={{ activeMsgId, highlightedId, revealedWhispers, playingId, playProgress }}
        initialNumToRender={16}
        maxToRenderPerBatch={10}
        windowSize={9}
        removeClippedSubviews={Platform.OS === 'android'}
        onScrollToIndexFailed={({ index }) => {
          setTimeout(() => {
            listRef.current?.scrollToIndex({ index, animated: true, viewPosition: 0.5 });
          }, 250);
        }}
        keyExtractor={(m) => m.id}
        contentContainerStyle={[
          styles.list,
          invertedMessages.length === 0 && { flex: 1, justifyContent: 'center' },
        ]}
        ListEmptyComponent={
          <View style={styles.emptyChat}>
            <Ionicons name="lock-closed-outline" size={26} color={theme.primary} />
            <Text style={[styles.emptyChatTitle, { color: theme.text }]}>
              {profile.myName} &amp; {profile.partnerName}
            </Text>
            <Text style={[styles.emptyChatSub, { color: theme.textMuted }]}>
              End-to-end encrypted conversation
            </Text>
            <View style={styles.starterRow}>
              {['Good morning', 'Thinking of you', 'Miss you'].map((s) => (
                <TouchableOpacity
                  key={s}
                  style={[
                    styles.starterChip,
                    { backgroundColor: theme.surface },
                    getCardElevation(theme, false),
                  ]}
                  onPress={() => sendMessage(s)}
                >
                  <Text style={[styles.starterText, { color: theme.primary }]}>{s}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        }
        renderItem={({ item, index }) => {
          const isWhisperHidden = item.isWhisper && !revealedWhispers[item.id];
          const older = index < invertedMessages.length - 1 ? invertedMessages[index + 1] : null;
          const newer = index > 0 ? invertedMessages[index - 1] : null;
          const showDateDivider =
            !older ||
            formatDateDivider(older.createdAt) !== formatDateDivider(item.createdAt);
          const isGroupEnd =
            !newer ||
            newer.sender !== item.sender ||
            formatDateDivider(newer.createdAt) !== formatDateDivider(item.createdAt);

          return (
            <ChatMessageBubble
              item={item}
              theme={theme}
              partnerName={profile.partnerName}
              dateDividerLabel={showDateDivider ? formatDateDivider(item.createdAt) : null}
              isGroupEnd={isGroupEnd}
              isHighlighted={highlightedId === item.id}
              isWhisperHidden={isWhisperHidden}
              isPlaying={playingId === item.id}
              playProgress={playingId === item.id ? playProgress : 0}
              glimpses={glimpses}
              albumItems={albumItems}
              onPressBubble={() => {
                if (item.isWhisper) {
                  setRevealedWhispers((prev) => ({
                    ...prev,
                    [item.id]: !prev[item.id],
                  }));
                  return;
                }
                if (!item.isViewOnce) {
                  setActiveMsgId(item.id);
                }
              }}
              onLongPressBubble={() => setActiveMsgId(item.id)}
              onMarkViewOnceRead={markViewOnceRead}
              onTogglePlayVoice={togglePlayVoice}
              onToggleReaction={toggleMessageReaction}
              onPreviewImage={setPreviewClick}
              onSwipeReply={(msg) => setReplyingTo(msg)}
            />
          );
        }}
      />

      {/* Edit Message Bar */}
      {editingMsg && (
        <View style={[styles.replyBar, { backgroundColor: theme.surface, borderTopColor: theme.divider }]}>
          <View style={[styles.replyBarAccent, { backgroundColor: theme.primary }]} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.replyBarTitle, { color: theme.primary }]}>
              Editing message
            </Text>
            <Text numberOfLines={1} style={[styles.replyBarSub, { color: theme.textMuted }]}>
              {editingMsg.text}
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => {
              setEditingMsg(null);
              setDraft('');
            }}
          >
            <Ionicons name="close" size={18} color={theme.textMuted} />
          </TouchableOpacity>
        </View>
      )}

      {/* Reply Preview Bar */}
      {replyingTo && (
        <View style={[styles.replyBar, { backgroundColor: theme.surface, borderTopColor: theme.divider }]}>
          <View style={[styles.replyBarAccent, { backgroundColor: theme.primary }]} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.replyBarTitle, { color: theme.primary }]}>
              {replyingTo.replyTo?.kind === 'daily_prompt'
                ? 'Daily Prompt'
                : `Replying to ${replyingTo.sender === 'me' ? 'yourself' : profile.partnerName}`}
            </Text>
            <Text numberOfLines={1} style={[styles.replyBarSub, { color: theme.textMuted }]}>
              {replyingTo.text}
            </Text>
          </View>
          <TouchableOpacity onPress={() => setReplyingTo(null)}>
            <Ionicons name="close" size={18} color={theme.textMuted} />
          </TouchableOpacity>
        </View>
      )}

      {/* Attached Photo Preview Bar */}
      {pendingImageUri && (
        <View style={[styles.replyBar, { backgroundColor: theme.surface, borderTopColor: theme.divider }]}>
          <Image source={{ uri: pendingImageUri }} style={styles.quoteThumb} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.replyBarTitle, { color: theme.primary }]}>
              {viewOnce ? 'View-once photo' : 'Photo attached'}
            </Text>
            <Text numberOfLines={1} style={[styles.replyBarSub, { color: theme.textMuted }]}>
              Add a caption or tap send
            </Text>
          </View>
          <TouchableOpacity onPress={() => setPendingImageUri(null)}>
            <Ionicons name="close" size={18} color={theme.textMuted} />
          </TouchableOpacity>
        </View>
      )}

      {/* Optional Attachment & Privacy Tray (only shown when + is tapped) */}
      {showExtras && (
        <View style={[styles.extrasTray, { backgroundColor: theme.surface, borderTopColor: theme.divider }]}>
          <View style={styles.extrasRow}>
            <TouchableOpacity
              style={[styles.extraChip, { backgroundColor: theme.surfaceAlt }]}
              onPress={() => {
                setShowExtras(false);
                handleSendPhoto();
              }}
            >
              <Ionicons name="image-outline" size={14} color={theme.text} />
              <Text style={[styles.extraChipText, { color: theme.text }]}>Photo</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.extraChip,
                { backgroundColor: whisper ? theme.primary : theme.surfaceAlt },
              ]}
              onPress={() => setWhisper((w) => !w)}
            >
              <Ionicons
                name="eye-off-outline"
                size={14}
                color={whisper ? theme.primaryText : theme.text}
              />
              <Text style={[styles.extraChipText, { color: whisper ? theme.primaryText : theme.text }]}>
                Whisper
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.extraChip,
                { backgroundColor: viewOnce ? theme.primary : theme.surfaceAlt },
              ]}
              onPress={() => setViewOnce((v) => !v)}
            >
              <Ionicons
                name="flame-outline"
                size={14}
                color={viewOnce ? theme.primaryText : theme.text}
              />
              <Text style={[styles.extraChipText, { color: viewOnce ? theme.primaryText : theme.text }]}>
                View Once
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {isRecording && (
        <View style={[styles.recordingPill, { backgroundColor: '#E11D48' }]}>
          <Ionicons name="mic" size={14} color="#FFFFFF" />
          <Text style={styles.recordingText}>Recording... Release to send</Text>
        </View>
      )}

      {/* Clean Floating Pill Composer */}
      <View
        style={[
          styles.composer,
          { backgroundColor: theme.surface },
          getCardElevation(theme, false),
        ]}
      >
        <TouchableOpacity
          style={[
            styles.voBtn,
            { backgroundColor: whisper || viewOnce || showExtras ? theme.primary : theme.surfaceAlt },
          ]}
          onPress={() => setShowExtras((s) => !s)}
        >
          <Ionicons
            name={showExtras ? 'close' : 'add'}
            size={20}
            color={whisper || viewOnce || showExtras ? '#FFFFFF' : theme.textMuted}
          />
        </TouchableOpacity>

        <TextInput
          style={[styles.input, { backgroundColor: theme.surfaceAlt, color: theme.text }]}
          placeholder={
            pendingImageUri
              ? 'Add a caption...'
              : whisper
                ? 'Whisper message...'
                : viewOnce
                  ? 'View-once message...'
                  : 'Message...'
          }
          placeholderTextColor={theme.textMuted}
          value={draft}
          onChangeText={setDraft}
          multiline
        />

        {draft.trim().length > 0 || pendingImageUri ? (
          <TouchableOpacity
            style={[styles.sendBtn, { backgroundColor: theme.primary }]}
            onPress={handleSendPress}
          >
            <Ionicons name="arrow-up" size={18} color={theme.primaryText} />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[
              styles.sendBtn,
              { backgroundColor: isRecording ? '#E11D48' : theme.surfaceAlt },
            ]}
            onPressIn={startRecording}
            onPressOut={stopAndSendRecording}
          >
            <Ionicons
              name={isRecording ? 'mic' : 'mic-outline'}
              size={18}
              color={isRecording ? '#FFFFFF' : theme.textMuted}
            />
          </TouchableOpacity>
        )}
      </View>

      {/* Clean Message Action Sheet */}
      <MessageActionSheet
        message={activeMsgId ? messages.find((m) => m.id === activeMsgId) ?? null : null}
        partnerName={profile.partnerName}
        theme={theme}
        onClose={() => setActiveMsgId(null)}
        onReact={toggleMessageReaction}
        onReply={(msg) => setReplyingTo(msg)}
        onCopyNotice={(msg) => {
          setRememberNotice(msg);
          setTimeout(() => setRememberNotice(null), 2000);
        }}
        onRemember={async (msg) => {
          const saved = await rememberMessageAsFact(msg.text, { messageId: msg.id });
          setRememberNotice(`Saved: ${saved.label} → ${saved.value}`);
          setTimeout(() => setRememberNotice(null), 3200);
        }}
        onEdit={(msg) => {
          setEditingMsg(msg);
          setReplyingTo(null);
          setDraft(msg.text);
        }}
        onDelete={deleteMessage}
      />

      {/* Click Preview Modal (for live or saved Click replies) */}
      <Modal
        visible={Boolean(previewClick)}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewClick(null)}
      >
        <View style={styles.clickPreviewBackdrop}>
          <TouchableOpacity
            style={styles.clickPreviewClose}
            onPress={() => setPreviewClick(null)}
          >
            <Ionicons name="close" size={22} color="#FFFFFF" />
          </TouchableOpacity>
          {previewClick?.uri && (
            <Image
              source={{ uri: previewClick.uri }}
              style={styles.clickPreviewImg}
              resizeMode="contain"
            />
          )}
          {previewClick?.caption ? (
            <Text style={styles.clickPreviewCaption}>{previewClick.caption}</Text>
          ) : null}
        </View>
      </Modal>

      {/* On-Device AI Conflict Cool-Down Modal */}
      <BottomSheet
        visible={Boolean(nudge)}
        theme={theme}
        title="Take a breath before sending?"
        subtitle={nudge?.reason}
        onClose={() => setNudge(null)}
      >
        <View style={styles.cooldownBody}>
          {cooldownSec > 0 && (
            <View style={[styles.timerBadge, { backgroundColor: theme.primarySoft }]}>
              <Ionicons name="time-outline" size={14} color={theme.primary} />
              <Text style={[styles.timerBadgeText, { color: theme.primary }]}>
                Pause timer: {cooldownSec}s (you can still override anytime)
              </Text>
            </View>
          )}

          <Text style={[styles.rewriteLabel, { color: theme.textMuted }]}>
            Calmer ways to say it
          </Text>
          {nudge?.rewrites.map((rw, idx) => (
            <TouchableOpacity
              key={idx}
              style={[styles.rewriteCard, { backgroundColor: theme.surfaceAlt, borderColor: theme.divider }]}
              onPress={() => handlePickRewrite(rw)}
            >
              <Text style={[styles.rewriteText, { color: theme.text }]}>{rw}</Text>
            </TouchableOpacity>
          ))}

          <View style={styles.modalActions}>
            <TouchableOpacity
              style={[styles.jokeBtn, { backgroundColor: theme.surfaceAlt }]}
              onPress={handleSendAnyway}
            >
              <Text style={[styles.jokeText, { color: theme.text }]}>Just joking · Send</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.editBtn, { backgroundColor: theme.primary }]}
              onPress={() => setNudge(null)}
            >
              <Text style={[styles.editText, { color: theme.primaryText }]}>Edit Message</Text>
            </TouchableOpacity>
          </View>
        </View>
      </BottomSheet>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  chatPartnerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  chatAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chatAvatarText: { fontSize: 13, fontWeight: '700' },
  chatHeaderName: { fontSize: 14, fontWeight: '700' },
  searchIconBtn: { ...DS.iconBtn },
  banner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  bannerText: { fontSize: 12, fontWeight: '500' },
  simBtn: { fontSize: 12, fontWeight: '700' },
  list: { paddingHorizontal: 16, paddingVertical: 14, gap: 10 },
  sheetActionWrap: { gap: 12, paddingBottom: 8 },
  sheetReactionBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 18,
  },
  sheetReactionBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sheetActionList: { gap: 8 },
  sheetActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: 14,
  },
  sheetActionText: { fontSize: 15, fontWeight: '600' },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  searchInput: { flex: 1, fontSize: 14, paddingVertical: 4 },
  noticePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginHorizontal: 16,
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  noticeText: { fontSize: 12, fontWeight: '600' },
  emptyChat: { alignItems: 'center', paddingHorizontal: 24, gap: 8 },
  emptyChatTitle: { fontSize: 17, fontWeight: '700', marginTop: 4 },
  emptyChatSub: { fontSize: 13, textAlign: 'center' },
  starterRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 8 },
  starterChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18 },
  starterText: { fontSize: 13, fontWeight: '600' },
  recordingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 6,
  },
  recordingText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  extrasTray: {
    flexDirection: 'column',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  extrasRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  replyBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  replyBarAccent: { width: 3, height: 28, borderRadius: 2 },
  quoteThumb: { width: 34, height: 34, borderRadius: 6 },
  clickPreviewBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.94)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  clickPreviewClose: {
    position: 'absolute',
    top: 52,
    right: 20,
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.16)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  clickPreviewImg: { width: '100%', height: '72%', borderRadius: 16 },
  clickPreviewCaption: {
    color: '#FFFFFF',
    fontSize: 15,
    fontStyle: 'italic',
    marginTop: 14,
    textAlign: 'center',
  },
  replyBarTitle: { fontSize: 11, fontWeight: '700' },
  replyBarSub: { fontSize: 12 },
  extraChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 18,
  },
  extraChipText: { fontSize: 12, fontWeight: '600' },
  composer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 14,
    marginBottom: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 28,
  },
  voBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    justifyContent: 'center',
    alignItems: 'center',
  },
  voBtnText: { fontWeight: '700', fontSize: 13 },
  input: {
    flex: 1,
    borderRadius: 20,
    paddingHorizontal: 15,
    paddingVertical: 9,
    fontSize: 15,
    maxHeight: 100,
  },
  sendBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cooldownBody: { gap: 10 },
  timerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
  },
  timerBadgeText: { fontSize: 12, fontWeight: '600' },
  rewriteLabel: { fontSize: 12, fontWeight: '600', marginTop: 4 },
  rewriteCard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    padding: 13,
  },
  rewriteText: { fontSize: 13, lineHeight: 19 },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 6 },
  jokeBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
  },
  jokeText: { fontWeight: '600', fontSize: 13 },
  editBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
  },
  editText: { fontWeight: '700', fontSize: 13 },
});

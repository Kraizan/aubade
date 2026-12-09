import React from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AlbumItem, ChatMessage, PhotoDrop } from '../../types/app';
import { CoupleTheme } from '../../theme/coupleTheme';

const WAVE_BARS = [0.45, 0.8, 0.55, 1, 0.7, 0.4, 0.9, 0.65, 0.85, 0.5, 0.75, 0.45];

function formatMsgTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

interface ChatMessageBubbleProps {
  item: ChatMessage;
  theme: CoupleTheme;
  partnerName: string;
  dateDividerLabel: string | null;
  isGroupEnd: boolean;
  isHighlighted: boolean;
  isWhisperHidden: boolean;
  isPlaying: boolean;
  playProgress: number;
  glimpses: PhotoDrop[];
  albumItems: AlbumItem[];
  onPressBubble: () => void;
  onLongPressBubble: () => void;
  onMarkViewOnceRead: (id: string) => void;
  onTogglePlayVoice: (id: string, audioUri?: string) => void;
  onToggleReaction: (id: string, emoji: string) => void;
  onPreviewImage: (preview: { uri: string; caption: string }) => void;
}

export const ChatMessageBubble: React.FC<ChatMessageBubbleProps> = React.memo(
  ({
    item,
    theme,
    partnerName,
    dateDividerLabel,
    isGroupEnd,
    isHighlighted,
    isWhisperHidden,
    isPlaying,
    playProgress,
    glimpses,
    albumItems,
    onPressBubble,
    onLongPressBubble,
    onMarkViewOnceRead,
    onTogglePlayVoice,
    onToggleReaction,
    onPreviewImage,
  }) => {
    const isMe = item.sender === 'me';

    return (
      <View>
        {dateDividerLabel && (
          <View style={styles.dateDividerWrap}>
            <Text style={[styles.dateDividerText, { color: theme.textMuted }]}>
              {dateDividerLabel}
            </Text>
          </View>
        )}
        <View
          style={[
            isMe ? styles.msgWrapMe : styles.msgWrapPartner,
            { marginBottom: isGroupEnd ? 8 : 2 },
          ]}
        >
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={onPressBubble}
            onLongPress={onLongPressBubble}
            style={[
              styles.bubble,
              isMe
                ? [
                    styles.bubbleMe,
                    {
                      backgroundColor: theme.bubbleMe,
                      borderBottomRightRadius: isGroupEnd ? 6 : 20,
                    },
                  ]
                : [
                    styles.bubblePartner,
                    {
                      backgroundColor: theme.bubblePartner,
                      borderWidth: 1,
                      borderColor: theme.divider,
                      borderBottomLeftRadius: isGroupEnd ? 6 : 20,
                    },
                  ],
              item.isWhisper && {
                borderWidth: 1,
                borderStyle: 'dashed',
                borderColor: isMe ? 'rgba(255,255,255,0.45)' : theme.primary,
              },
              isHighlighted && {
                borderWidth: 2,
                borderColor: theme.primary,
              },
            ]}
          >
            {item.replyTo && item.replyTo.kind === 'daily_prompt' ? (
              <View
                style={[
                  styles.quoteBox,
                  {
                    borderLeftColor: isMe ? 'rgba(255,255,255,0.6)' : theme.primary,
                    backgroundColor: isMe ? 'rgba(255,255,255,0.12)' : theme.surfaceAlt,
                  },
                ]}
              >
                <View style={styles.promptHeader}>
                  <Ionicons
                    name="chatbubble-ellipses-outline"
                    size={11}
                    color={isMe ? theme.bubbleMeText : theme.primary}
                  />
                  <Text
                    style={[
                      styles.quoteAuthor,
                      { color: isMe ? theme.bubbleMeText : theme.primary },
                    ]}
                  >
                    Daily Prompt
                  </Text>
                </View>
                <Text
                  style={[
                    styles.quoteText,
                    {
                      color: isMe ? theme.bubbleMeText : theme.text,
                      fontWeight: '500',
                      marginTop: 2,
                    },
                  ]}
                >
                  {item.replyTo.promptText ?? item.replyTo.text}
                </Text>
                {(item.replyTo.myAnswer || item.replyTo.partnerAnswer) && (
                  <View style={styles.promptAnswers}>
                    {item.replyTo.myAnswer ? (
                      <Text
                        numberOfLines={2}
                        style={[
                          styles.quoteText,
                          { color: isMe ? theme.bubbleMeText : theme.textMuted, opacity: 0.9 },
                        ]}
                      >
                        You: {item.replyTo.myAnswer}
                      </Text>
                    ) : null}
                    {item.replyTo.partnerAnswer ? (
                      <Text
                        numberOfLines={2}
                        style={[
                          styles.quoteText,
                          { color: isMe ? theme.bubbleMeText : theme.textMuted, opacity: 0.9 },
                        ]}
                      >
                        {partnerName}: {item.replyTo.partnerAnswer}
                      </Text>
                    ) : null}
                  </View>
                )}
              </View>
            ) : item.replyTo ? (
              (() => {
                const isClickReply = Boolean(
                  item.replyTo.clickId || item.replyTo.text.startsWith('Click:')
                );
                const lookupClickId = item.replyTo.clickId ?? item.replyTo.id;
                const liveClick = glimpses.find((g) => g.id === lookupClickId);
                const clickCaption = item.replyTo.text.replace(/^Click:\s*/, '');
                const savedClick = item.replyTo.imageUri
                  ? albumItems.find((a) => a.localUri === item.replyTo?.imageUri)
                  : isClickReply
                    ? albumItems.find(
                        (a) => a.takenAt === 'Saved from Click' && a.caption === clickCaption
                      )
                    : undefined;
                const resolvedUri = liveClick?.uri ?? savedClick?.localUri;
                const clickAvailable = Boolean(liveClick || savedClick);

                return (
                  <TouchableOpacity
                    activeOpacity={resolvedUri ? 0.75 : 1}
                    disabled={!resolvedUri}
                    onPress={() => {
                      if (resolvedUri) {
                        onPreviewImage({
                          uri: resolvedUri,
                          caption: clickCaption || 'Click',
                        });
                      }
                    }}
                    style={[
                      styles.quoteBox,
                      styles.quoteBoxRow,
                      {
                        borderLeftColor: isMe ? 'rgba(255,255,255,0.6)' : theme.primary,
                        backgroundColor: isMe ? 'rgba(255,255,255,0.12)' : theme.surfaceAlt,
                      },
                    ]}
                  >
                    {isClickReply && resolvedUri && (
                      <Image source={{ uri: resolvedUri }} style={styles.quoteThumb} />
                    )}
                    <View style={{ flexShrink: 1 }}>
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.quoteAuthor,
                          { color: isMe ? theme.bubbleMeText : theme.primary },
                        ]}
                      >
                        {item.replyTo.sender === 'me' ? 'You' : partnerName}
                        {isClickReply ? (liveClick ? ' · Click' : savedClick ? ' · Saved Click' : '') : ''}
                      </Text>
                      <Text
                        numberOfLines={2}
                        style={[
                          styles.quoteText,
                          { color: isMe ? theme.bubbleMeText : theme.textMuted },
                        ]}
                      >
                        {isClickReply && !clickAvailable
                          ? 'Click expired · Not saved'
                          : clickCaption || item.replyTo.text}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })()
            ) : null}

            {item.isViewOnce && !item.viewed ? (
              <TouchableOpacity onPress={() => onMarkViewOnceRead(item.id)}>
                <Text style={[styles.viewOnceText, { color: theme.goldText }]}>
                  View-once {item.messageType === 'image' ? 'photo' : 'message'} · Tap to open
                </Text>
              </TouchableOpacity>
            ) : item.messageType === 'image' && item.imageUri && !item.viewed ? (
              <View>
                <TouchableOpacity
                  activeOpacity={0.9}
                  onPress={() =>
                    onPreviewImage({
                      uri: item.imageUri!,
                      caption:
                        item.text &&
                        item.text !== 'Photo' &&
                        item.text !== '📷 Photo' &&
                        item.text !== 'View-once photo'
                          ? item.text
                          : '',
                    })
                  }
                >
                  <Image source={{ uri: item.imageUri }} style={styles.chatImage} />
                </TouchableOpacity>
                {item.text &&
                item.text !== 'Photo' &&
                item.text !== '📷 Photo' &&
                item.text !== 'View-once photo' ? (
                  <Text
                    style={[
                      styles.msgText,
                      {
                        color: isMe ? theme.bubbleMeText : theme.bubblePartnerText,
                        marginTop: 6,
                      },
                    ]}
                  >
                    {item.text}
                  </Text>
                ) : null}
              </View>
            ) : item.messageType === 'voice' ? (
              <TouchableOpacity
                onPress={() => onTogglePlayVoice(item.id, item.audioUri)}
                style={styles.voiceBubble}
              >
                <View style={styles.voiceRow}>
                  <Ionicons
                    name={isPlaying ? 'pause-circle' : 'play-circle'}
                    size={26}
                    color={isMe ? theme.bubbleMeText : theme.primary}
                  />
                  <View style={styles.waveRow}>
                    {WAVE_BARS.map((h, wi) => {
                      const prog = isPlaying ? playProgress : 0;
                      const filled = wi / WAVE_BARS.length <= prog && isPlaying;
                      return (
                        <View
                          key={wi}
                          style={[
                            styles.waveBar,
                            {
                              height: Math.round(6 + h * 14),
                              backgroundColor: filled
                                ? isMe
                                  ? '#FFFFFF'
                                  : theme.primary
                                : isMe
                                  ? 'rgba(255,255,255,0.35)'
                                  : theme.divider,
                            },
                          ]}
                        />
                      );
                    })}
                  </View>
                  <Text
                    style={[
                      styles.voiceDurText,
                      { color: isMe ? theme.bubbleMeText : theme.textMuted },
                    ]}
                  >
                    {item.text.replace('🎙️ ', '').replace('Voice note · ', '')}
                  </Text>
                </View>
              </TouchableOpacity>
            ) : isWhisperHidden ? (
              <View style={styles.whisperHiddenRow}>
                <Ionicons
                  name="eye-off-outline"
                  size={14}
                  color={isMe ? theme.bubbleMeText : theme.bubblePartnerText}
                />
                <Text
                  style={[
                    styles.msgText,
                    {
                      color: isMe ? theme.bubbleMeText : theme.bubblePartnerText,
                      opacity: 0.85,
                    },
                  ]}
                >
                  Whisper · Tap to reveal
                </Text>
              </View>
            ) : (
              <Text style={[styles.msgText, { color: isMe ? theme.bubbleMeText : theme.bubblePartnerText }]}>
                {item.text}
              </Text>
            )}

            {(isGroupEnd || item.isWhisper) && (
              <Text
                style={[
                  styles.msgTime,
                  { color: isMe ? 'rgba(255,255,255,0.65)' : theme.textMuted },
                ]}
              >
                {item.isWhisper && !isWhisperHidden ? 'Tap to hide · ' : ''}
                {formatMsgTime(item.createdAt)}
              </Text>
            )}

            {item.reaction && (
              <TouchableOpacity
                style={[styles.reactionBadge, { backgroundColor: theme.surface }]}
                onPress={() => onToggleReaction(item.id, item.reaction!)}
              >
                <Text style={{ fontSize: 11 }}>{item.reaction}</Text>
              </TouchableOpacity>
            )}
          </TouchableOpacity>
        </View>
      </View>
    );
  }
);

const styles = StyleSheet.create({
  dateDividerWrap: { alignSelf: 'center', marginVertical: 10 },
  dateDividerText: { fontSize: 10, fontWeight: '700', letterSpacing: 1.4 },
  msgWrapMe: { alignItems: 'flex-end', gap: 4 },
  msgWrapPartner: { alignItems: 'flex-start', gap: 4 },
  bubble: {
    maxWidth: '80%',
    paddingHorizontal: 15,
    paddingVertical: 11,
    borderRadius: 20,
  },
  bubbleMe: { alignSelf: 'flex-end', borderBottomRightRadius: 6 },
  bubblePartner: { alignSelf: 'flex-start', borderBottomLeftRadius: 6 },
  msgText: { fontSize: 15, lineHeight: 21 },
  msgTime: { fontSize: 10, marginTop: 4, alignSelf: 'flex-end' },
  chatImage: { width: 210, height: 210, borderRadius: 12, marginBottom: 4 },
  voiceBubble: { minWidth: 185, gap: 4 },
  voiceRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  waveRow: { flexDirection: 'row', alignItems: 'center', gap: 3, height: 22 },
  waveBar: { width: 3, borderRadius: 1.5 },
  voiceDurText: { fontSize: 11, fontWeight: '700', marginLeft: 2 },
  viewOnceText: { fontSize: 13, fontWeight: '700' },
  whisperHiddenRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  reactionBadge: {
    position: 'absolute',
    bottom: -8,
    right: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
  quoteBox: {
    borderLeftWidth: 2.5,
    paddingLeft: 8,
    paddingVertical: 4,
    paddingRight: 8,
    borderRadius: 6,
    marginBottom: 6,
  },
  quoteBoxRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingRight: 6 },
  quoteThumb: { width: 36, height: 36, borderRadius: 6 },
  promptHeader: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  promptAnswers: { marginTop: 4, gap: 2 },
  quoteAuthor: { fontSize: 11, fontWeight: '700' },
  quoteText: { fontSize: 12 },
});

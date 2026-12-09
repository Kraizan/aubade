import React, { useState } from 'react';
import { Platform, Share, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { CoupleTheme } from '../../theme/coupleTheme';
import { ChatMessage } from '../../types/app';
import { BottomSheet } from '../common/BottomSheet';
import { ConfirmDialog } from '../common/ConfirmDialog';

const QUICK_REACTIONS = ['❤️', '🥹', '😂', '🔥', '🤍'];

interface MessageActionSheetProps {
  message: ChatMessage | null;
  partnerName: string;
  theme: CoupleTheme;
  onClose: () => void;
  onReact: (messageId: string, emoji: string) => void;
  onReply: (message: ChatMessage) => void;
  onCopyNotice: (notice: string) => void;
  onRemember: (message: ChatMessage) => Promise<void>;
  onEdit: (message: ChatMessage) => void;
  onDelete: (messageId: string) => Promise<void>;
}

export const MessageActionSheet: React.FC<MessageActionSheetProps> = ({
  message,
  partnerName,
  theme,
  onClose,
  onReact,
  onReply,
  onCopyNotice,
  onRemember,
  onEdit,
  onDelete,
}) => {
  const isMe = message?.sender === 'me';
  const [confirmUnsend, setConfirmUnsend] = useState(false);

  return (
    <>
    <BottomSheet
      visible={Boolean(message)}
      theme={theme}
      title={isMe ? 'Your Message' : partnerName}
      subtitle={message?.messageType === 'text' ? message.text : undefined}
      onClose={onClose}
    >
      {message && (
        <View style={styles.sheetActionWrap}>
          <View style={[styles.sheetReactionBar, { backgroundColor: theme.surfaceAlt }]}>
            {QUICK_REACTIONS.map((emoji) => {
              const selected = message.reaction === emoji;
              return (
                <TouchableOpacity
                  key={emoji}
                  style={[
                    styles.sheetReactionBtn,
                    selected && { backgroundColor: theme.primarySoft },
                  ]}
                  onPress={() => {
                    onReact(message.id, emoji);
                    onClose();
                  }}
                >
                  <Text style={{ fontSize: 20 }}>{emoji}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.sheetActionList}>
            <TouchableOpacity
              style={[styles.sheetActionRow, { backgroundColor: theme.surfaceAlt }]}
              onPress={() => {
                onReply(message);
                onClose();
              }}
            >
              <Ionicons name="arrow-undo-outline" size={18} color={theme.text} />
              <Text style={[styles.sheetActionText, { color: theme.text }]}>Reply</Text>
            </TouchableOpacity>

            {message.messageType === 'text' && (
              <TouchableOpacity
                style={[styles.sheetActionRow, { backgroundColor: theme.surfaceAlt }]}
                onPress={async () => {
                  if (
                    Platform.OS === 'web' &&
                    typeof navigator !== 'undefined' &&
                    navigator.clipboard
                  ) {
                    await navigator.clipboard.writeText(message.text);
                    onCopyNotice('Copied message');
                  } else {
                    await Share.share({ message: message.text });
                  }
                  onClose();
                }}
              >
                <Ionicons
                  name={Platform.OS === 'web' ? 'copy-outline' : 'share-outline'}
                  size={18}
                  color={theme.text}
                />
                <Text style={[styles.sheetActionText, { color: theme.text }]}>
                  {Platform.OS === 'web' ? 'Copy' : 'Share'}
                </Text>
              </TouchableOpacity>
            )}

            {message.messageType === 'text' && (
              <TouchableOpacity
                style={[styles.sheetActionRow, { backgroundColor: theme.surfaceAlt }]}
                onPress={async () => {
                  await onRemember(message);
                  onClose();
                }}
              >
                <Ionicons name="sparkles-outline" size={18} color={theme.primary} />
                <Text style={[styles.sheetActionText, { color: theme.primary }]}>
                  Remember in Vault
                </Text>
              </TouchableOpacity>
            )}

            {isMe && message.messageType === 'text' && (
              <TouchableOpacity
                style={[styles.sheetActionRow, { backgroundColor: theme.surfaceAlt }]}
                onPress={() => {
                  onEdit(message);
                  onClose();
                }}
              >
                <Ionicons name="pencil-outline" size={18} color={theme.text} />
                <Text style={[styles.sheetActionText, { color: theme.text }]}>Edit</Text>
              </TouchableOpacity>
            )}

            {isMe && (
              <TouchableOpacity
                style={[styles.sheetActionRow, { backgroundColor: theme.surfaceAlt }]}
                onPress={() => setConfirmUnsend(true)}
              >
                <Ionicons name="trash-outline" size={18} color={theme.dangerText} />
                <Text style={[styles.sheetActionText, { color: theme.dangerText }]}>Unsend</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}
    </BottomSheet>

    <ConfirmDialog
      visible={confirmUnsend}
      theme={theme}
      destructive
      title="Unsend message?"
      message="This removes the message for both of you."
      confirmLabel="Unsend"
      onCancel={() => setConfirmUnsend(false)}
      onConfirm={async () => {
        setConfirmUnsend(false);
        if (message) await onDelete(message.id);
        onClose();
      }}
    />
    </>
  );
};

const styles = StyleSheet.create({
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
});

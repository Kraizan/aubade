import React, { useState } from 'react';
import {
  LayoutAnimation,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { CoupleTheme, getCardElevation, SERIF_FONT } from '../../theme/coupleTheme';
import { DailyPromptEntry, DailyQuestionState } from '../../types/app';
import { PromptHistoryModal } from './PromptHistoryModal';

interface DailyPromptCardProps {
  theme: CoupleTheme;
  partnerName: string;
  dailyQuestion: DailyQuestionState;
  promptHistory: DailyPromptEntry[];
  onAnswer: (answer: string) => Promise<void>;
  onSkip: () => Promise<void>;
  onGoToChat: () => void;
  onDiscussInChat?: (quote: {
    promptText: string;
    myAnswer?: string;
    partnerAnswer?: string;
  }) => void;
  onInputFocus?: () => void;
}

export const DailyPromptCard: React.FC<DailyPromptCardProps> = ({
  theme,
  partnerName,
  dailyQuestion,
  promptHistory,
  onAnswer,
  onSkip,
  onGoToChat,
  onDiscussInChat,
  onInputFocus,
}) => {
  const [answerDraft, setAnswerDraft] = useState('');
  const [historyOpen, setHistoryOpen] = useState(false);
  const softShadow = getCardElevation(theme, true);
  const bothAnswered = Boolean(dailyQuestion.myAnswer && dailyQuestion.partnerAnswer);

  const handleAnswerSubmit = async () => {
    const trimmed = answerDraft.trim();
    if (!trimmed) return;
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    await onAnswer(trimmed);
    setAnswerDraft('');
  };

  return (
    <>
      <View
        style={[
          styles.journalBlock,
          { backgroundColor: theme.surface, borderRadius: theme.cardRadius },
          softShadow,
        ]}
      >
        <View style={styles.sectionHeader}>
          <Text style={[styles.microLabel, { color: theme.primary }]}>Daily prompt</Text>
          <View style={styles.promptHeaderActions}>
            {promptHistory.length > 0 && (
              <TouchableOpacity onPress={() => setHistoryOpen(true)}>
                <Text style={[styles.sectionLink, { color: theme.textMuted }]}>
                  History ({promptHistory.length})
                </Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity onPress={onSkip}>
              <Text style={[styles.sectionLink, { color: theme.textMuted }]}>Skip</Text>
            </TouchableOpacity>
          </View>
        </View>

        <Text style={[styles.promptText, { color: theme.text }]}>
          &ldquo;{dailyQuestion.prompt}&rdquo;
        </Text>

        {!dailyQuestion.myAnswer ? (
          <View style={styles.answerBox}>
            {dailyQuestion.partnerAnswer && (
              <View style={[styles.lockedPill, { backgroundColor: theme.primarySoft }]}>
                <Ionicons name="lock-closed" size={12} color={theme.primary} />
                <Text style={[styles.lockedText, { color: theme.primary }]}>
                  {partnerName} answered — write yours to reveal
                </Text>
              </View>
            )}
            <TextInput
              style={[
                styles.answerInput,
                {
                  backgroundColor: theme.surfaceAlt,
                  color: theme.text,
                  borderWidth: 1,
                  borderColor: theme.divider,
                },
              ]}
              placeholder="Write your honest answer..."
              placeholderTextColor={theme.textMuted}
              multiline
              value={answerDraft}
              onChangeText={setAnswerDraft}
              onFocus={onInputFocus}
            />
            <TouchableOpacity
              style={[
                styles.submitBtn,
                {
                  backgroundColor: answerDraft.trim() ? theme.primary : theme.surfaceAlt,
                  borderWidth: answerDraft.trim() ? 0 : 1,
                  borderColor: theme.divider,
                },
              ]}
              onPress={handleAnswerSubmit}
              disabled={!answerDraft.trim()}
            >
              <Text
                style={[
                  styles.submitBtnText,
                  { color: answerDraft.trim() ? theme.primaryText : theme.textMuted },
                ]}
              >
                {dailyQuestion.partnerAnswer ? 'Answer & Reveal' : 'Save Answer'}
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.answersReveal}>
            <View
              style={[
                styles.answerCard,
                {
                  backgroundColor: theme.surfaceAlt,
                  borderWidth: 1,
                  borderColor: theme.divider,
                },
              ]}
            >
              <View style={styles.answerAuthorRow}>
                <View style={[styles.answerDot, { backgroundColor: theme.textMuted }]} />
                <Text style={[styles.answerAuthor, { color: theme.textMuted }]}>You</Text>
              </View>
              <Text style={[styles.answerBody, { color: theme.text }]}>
                {dailyQuestion.myAnswer}
              </Text>
            </View>
            <View
              style={[
                styles.answerCard,
                {
                  backgroundColor: theme.heroBg,
                  borderWidth: 1,
                  borderColor: theme.primarySoft,
                },
              ]}
            >
              <View style={styles.answerAuthorRow}>
                <View style={[styles.answerDot, { backgroundColor: theme.primary }]} />
                <Text style={[styles.answerAuthor, { color: theme.primary }]}>
                  {partnerName}
                </Text>
              </View>
              <Text
                style={[
                  styles.answerBody,
                  { color: bothAnswered ? theme.text : theme.textMuted },
                ]}
              >
                {bothAnswered
                  ? dailyQuestion.partnerAnswer
                  : `Waiting for ${partnerName} to answer`}
              </Text>
            </View>
            {bothAnswered && (
              <TouchableOpacity
                style={[styles.discussBtn, { backgroundColor: theme.primary }]}
                onPress={() => {
                  if (onDiscussInChat) {
                    onDiscussInChat({
                      promptText: dailyQuestion.prompt,
                      myAnswer: dailyQuestion.myAnswer,
                      partnerAnswer: dailyQuestion.partnerAnswer,
                    });
                  } else {
                    onGoToChat();
                  }
                }}
              >
                <Ionicons name="chatbubble-outline" size={14} color={theme.primaryText} />
                <Text style={[styles.discussBtnText, { color: theme.primaryText }]}>
                  Discuss in Chat
                </Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>

      <PromptHistoryModal
        visible={historyOpen}
        theme={theme}
        partnerName={partnerName}
        history={promptHistory}
        onClose={() => setHistoryOpen(false)}
        onDiscussInChat={onDiscussInChat}
      />
    </>
  );
};

const styles = StyleSheet.create({
  journalBlock: { padding: 16, gap: 14 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  microLabel: { fontSize: 12, fontWeight: '600' },
  promptHeaderActions: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  sectionLink: { fontSize: 12, fontWeight: '600' },
  promptText: {
    fontFamily: SERIF_FONT,
    fontSize: 18,
    fontWeight: '600',
    lineHeight: 26,
  },
  answerBox: { gap: 10 },
  lockedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    alignSelf: 'flex-start',
  },
  lockedText: { fontSize: 12, fontWeight: '600' },
  answerInput: {
    borderRadius: 12,
    padding: 12,
    minHeight: 74,
    textAlignVertical: 'top',
    fontSize: 14,
  },
  submitBtn: {
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  submitBtnText: { fontSize: 14, fontWeight: '600' },
  answersReveal: { gap: 10 },
  answerCard: { borderRadius: 12, padding: 12, gap: 4 },
  answerAuthorRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  answerDot: { width: 6, height: 6, borderRadius: 3 },
  answerAuthor: { fontSize: 11, fontWeight: '600' },
  answerBody: { fontSize: 14, lineHeight: 20 },
  discussBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderRadius: 12,
    paddingVertical: 12,
    marginTop: 2,
  },
  discussBtnText: { fontSize: 13, fontWeight: '600' },
});

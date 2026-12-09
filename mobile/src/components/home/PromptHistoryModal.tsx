import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { CoupleTheme, getCardElevation, SERIF_FONT } from '../../theme/coupleTheme';
import { DS, TYPOGRAPHY } from '../../theme/designSystem';
import { DailyPromptEntry } from '../../types/app';

interface PromptHistoryModalProps {
  visible: boolean;
  theme: CoupleTheme;
  partnerName: string;
  history: DailyPromptEntry[];
  onClose: () => void;
  onDiscussInChat?: (quote: {
    promptText: string;
    myAnswer?: string;
    partnerAnswer?: string;
  }) => void;
}

export const PromptHistoryModal: React.FC<PromptHistoryModalProps> = ({
  visible,
  theme,
  partnerName,
  history,
  onClose,
  onDiscussInChat,
}) => {
  const [query, setQuery] = useState('');
  const cardShadow = getCardElevation(theme, false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return history;
    return history.filter(
      (item) =>
        item.prompt.toLowerCase().includes(q) ||
        (item.myAnswer ?? '').toLowerCase().includes(q) ||
        (item.partnerAnswer ?? '').toLowerCase().includes(q) ||
        item.answeredAt.toLowerCase().includes(q)
    );
  }, [history, query]);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={[styles.root, { backgroundColor: theme.bg }]}>
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: theme.divider }]}>
          <TouchableOpacity
            style={[styles.closeBtn, { backgroundColor: theme.surfaceAlt }]}
            onPress={() => {
              setQuery('');
              onClose();
            }}
          >
            <Ionicons name="chevron-back" size={20} color={theme.text} />
          </TouchableOpacity>
          <View style={styles.headerCenter}>
            <Text style={[styles.headerTitle, { color: theme.text }]}>Past Prompts</Text>
            <Text style={[styles.headerCount, { color: theme.textMuted }]}>
              {history.length} answered
            </Text>
          </View>
          <View style={styles.closeBtnPlaceholder} />
        </View>

        {/* Search */}
        <View style={styles.searchWrap}>
          <View style={[styles.searchBar, { backgroundColor: theme.surface, borderColor: theme.divider }]}>
            <Ionicons name="search-outline" size={16} color={theme.textMuted} />
            <TextInput
              style={[styles.searchInput, { color: theme.text }]}
              placeholder="Search questions or answers..."
              placeholderTextColor={theme.textMuted}
              value={query}
              onChangeText={setQuery}
              returnKeyType="search"
            />
            {query.length > 0 && (
              <TouchableOpacity onPress={() => setQuery('')}>
                <Ionicons name="close-circle" size={17} color={theme.textMuted} />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* All Past Prompts */}
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[
            styles.list,
            filtered.length === 0 && { flex: 1, justifyContent: 'center' },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <Ionicons name="chatbubbles-outline" size={28} color={theme.textMuted} />
              <Text style={[styles.emptyTitle, { color: theme.text }]}>
                {query.trim() ? 'No matching prompts' : 'No past prompts yet'}
              </Text>
              <Text style={[styles.emptySub, { color: theme.textMuted }]}>
                {query.trim()
                  ? 'Try another word from a question or answer.'
                  : 'Your answered daily questions will be saved here.'}
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <View
              style={[
                styles.card,
                { backgroundColor: theme.surface, borderRadius: theme.cardRadius },
                cardShadow,
              ]}
            >
              <View style={styles.cardTop}>
                <Text style={[styles.dateText, { color: theme.textMuted }]}>
                  {item.answeredAt}
                </Text>
                {onDiscussInChat && (
                  <TouchableOpacity
                    style={[styles.discussPill, { backgroundColor: theme.primarySoft }]}
                    onPress={() => {
                      onClose();
                      onDiscussInChat({
                        promptText: item.prompt,
                        myAnswer: item.myAnswer,
                        partnerAnswer: item.partnerAnswer,
                      });
                    }}
                  >
                    <Ionicons name="chatbubble-outline" size={12} color={theme.primary} />
                    <Text style={[styles.discussText, { color: theme.primary }]}>
                      Discuss
                    </Text>
                  </TouchableOpacity>
                )}
              </View>

              <Text style={[styles.promptText, { color: theme.text }]}>
                &ldquo;{item.prompt}&rdquo;
              </Text>

              {item.myAnswer ? (
                <View style={[styles.answerBox, { backgroundColor: theme.surfaceAlt }]}>
                  <Text style={[styles.authorLabel, { color: theme.textMuted }]}>You</Text>
                  <Text style={[styles.answerText, { color: theme.text }]}>
                    {item.myAnswer}
                  </Text>
                </View>
              ) : null}

              {item.partnerAnswer ? (
                <View style={[styles.answerBox, { backgroundColor: theme.heroBg }]}>
                  <Text style={[styles.authorLabel, { color: theme.primary }]}>
                    {partnerName}
                  </Text>
                  <Text style={[styles.answerText, { color: theme.text }]}>
                    {item.partnerAnswer}
                  </Text>
                </View>
              ) : null}
            </View>
          )}
        />
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { ...DS.modalHeader },
  closeBtn: { ...DS.iconBtn },
  closeBtnPlaceholder: { width: 36 },
  headerCenter: { alignItems: 'center' },
  headerTitle: { ...TYPOGRAPHY.modalTitle },
  headerCount: { ...TYPOGRAPHY.sectionSub, ...TYPOGRAPHY.numeric },
  searchWrap: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 8 },
  searchBar: { ...DS.searchBar, borderWidth: 1 },
  searchInput: { flex: 1, fontSize: 14, paddingVertical: 2 },
  list: { padding: 16, gap: 12, paddingBottom: 32 },
  card: { padding: 16, gap: 10 },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dateText: { fontSize: 12, fontWeight: '500' },
  discussPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  discussText: { fontSize: 12, fontWeight: '600' },
  promptText: {
    fontFamily: SERIF_FONT,
    fontSize: 16,
    fontWeight: '600',
    lineHeight: 23,
  },
  answerBox: { borderRadius: 12, padding: 12, gap: 3 },
  authorLabel: { fontSize: 11, fontWeight: '600' },
  answerText: { fontSize: 14, lineHeight: 20 },
  emptyWrap: { alignItems: 'center', paddingHorizontal: 32, gap: 8 },
  emptyTitle: { fontSize: 16, fontWeight: '600', marginTop: 4 },
  emptySub: { fontSize: 13, textAlign: 'center', lineHeight: 19 },
});

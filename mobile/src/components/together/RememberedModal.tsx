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
import * as Haptics from 'expo-haptics';
import { CoupleTheme, getCardElevation } from '../../theme/coupleTheme';
import { DS, TYPOGRAPHY } from '../../theme/designSystem';
import { answerPartnerFactQueryAsync } from '../../services/localAI';
import { PartnerFact } from '../../types/app';

interface RememberedModalProps {
  visible: boolean;
  theme: CoupleTheme;
  isProAi: boolean;
  facts: PartnerFact[];
  onClose: () => void;
  onDeleteFact: (id: string) => void;
  onOpenAdd: () => void;
  onJumpToMessage?: (msgId: string) => void;
}

export const RememberedModal: React.FC<RememberedModalProps> = ({
  visible,
  theme,
  isProAi,
  facts,
  onClose,
  onDeleteFact,
  onOpenAdd,
  onJumpToMessage,
}) => {
  const [query, setQuery] = useState('');
  const [askResult, setAskResult] = useState<string | null>(null);
  const cardShadow = getCardElevation(theme, false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return facts;
    return facts.filter(
      (f) =>
        f.label.toLowerCase().includes(q) ||
        f.value.toLowerCase().includes(q) ||
        f.sourceQuote.toLowerCase().includes(q)
    );
  }, [facts, query]);

  const handleAsk = async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed) {
      setAskResult(null);
      return;
    }
    const ans = await answerPartnerFactQueryAsync(trimmed, facts, isProAi);
    setAskResult(ans);
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.safe, { backgroundColor: theme.bg }]}>
        <View style={[styles.header, { borderBottomColor: theme.divider }]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: theme.text }]}>Things to Remember</Text>
            <Text style={[styles.sub, { color: theme.textMuted }]}>
              {facts.length} {facts.length === 1 ? 'note' : 'notes'} saved
            </Text>
          </View>
          <TouchableOpacity
            style={[styles.iconBtn, { backgroundColor: theme.surfaceAlt }]}
            onPress={() => {
              onClose();
              onOpenAdd();
            }}
          >
            <Ionicons name="add" size={20} color={theme.primary} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.iconBtn, { backgroundColor: theme.surfaceAlt }]}
            onPress={onClose}
          >
            <Ionicons name="close" size={20} color={theme.text} />
          </TouchableOpacity>
        </View>

        <View style={styles.searchWrap}>
          <View style={[styles.searchBar, { backgroundColor: theme.surface }, cardShadow]}>
            <Ionicons name="search-outline" size={16} color={theme.textMuted} />
            <TextInput
              style={[styles.searchInput, { color: theme.text }]}
              placeholder="Search or ask a question..."
              placeholderTextColor={theme.textMuted}
              returnKeyType="search"
              value={query}
              onChangeText={(val) => {
                setQuery(val);
                if (!val.trim()) setAskResult(null);
              }}
              onSubmitEditing={() => handleAsk(query)}
            />
            {query.length > 0 && (
              <TouchableOpacity
                onPress={() => {
                  setQuery('');
                  setAskResult(null);
                }}
              >
                <Ionicons name="close-circle" size={17} color={theme.textMuted} />
              </TouchableOpacity>
            )}
          </View>

          {askResult && (
            <View style={[styles.answerPill, { backgroundColor: theme.primarySoft }]}>
              <Text style={[styles.answerPillText, { color: theme.primary }]}>
                {askResult}
              </Text>
            </View>
          )}
        </View>

        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Text style={[styles.emptyText, { color: theme.textMuted }]}>
                {facts.length === 0 ? 'No saved notes yet.' : 'No matching notes found.'}
              </Text>
            </View>
          }
          renderItem={({ item: fact }) => (
            <View
              style={[
                styles.factCard,
                { backgroundColor: theme.surface, borderColor: theme.divider },
                cardShadow,
              ]}
            >
              <View style={styles.factTopRow}>
                <View style={[styles.labelPill, { backgroundColor: theme.primarySoft }]}>
                  <Text style={[styles.labelPillText, { color: theme.primary }]}>
                    {fact.label}
                  </Text>
                </View>

                <View style={styles.factActions}>
                  {fact.messageId && onJumpToMessage && (
                    <TouchableOpacity
                      style={[styles.jumpBtn, { backgroundColor: theme.surfaceAlt }]}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        onClose();
                        onJumpToMessage(fact.messageId!);
                      }}
                    >
                      <Ionicons name="chatbubble-outline" size={12} color={theme.primary} />
                      <Text style={[styles.jumpBtnText, { color: theme.primary }]}>Chat</Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity
                    style={styles.deleteBtn}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                      onDeleteFact(fact.id);
                    }}
                  >
                    <Ionicons name="trash-outline" size={16} color={theme.textMuted} />
                  </TouchableOpacity>
                </View>
              </View>

              <Text style={[styles.factValue, { color: theme.text }]}>{fact.value}</Text>
            </View>
          )}
        />
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: { ...DS.modalHeader },
  title: { ...TYPOGRAPHY.modalTitle },
  sub: { ...TYPOGRAPHY.sectionSub, ...TYPOGRAPHY.numeric },
  iconBtn: { ...DS.iconBtn },
  searchWrap: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 8, gap: 10 },
  searchBar: { ...DS.searchBar },
  searchInput: { ...DS.searchInput },
  answerPill: { borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10 },
  answerPillText: { fontSize: 13, fontWeight: '600', lineHeight: 18 },
  listContent: { paddingHorizontal: 20, paddingTop: 6, paddingBottom: 40, gap: 10 },
  emptyBox: { paddingVertical: 40, alignItems: 'center' },
  emptyText: { fontSize: 14 },
  factCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  factTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  labelPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  labelPillText: { fontSize: 11, fontWeight: '700' },
  factActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  jumpBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  jumpBtnText: { fontSize: 11, fontWeight: '600' },
  deleteBtn: { padding: 4 },
  factValue: { fontSize: 15, fontWeight: '500', lineHeight: 21 },
});

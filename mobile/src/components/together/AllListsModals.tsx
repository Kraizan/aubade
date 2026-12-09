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
import { CoupleTheme, getCardElevation } from '../../theme/coupleTheme';
import { DS, TYPOGRAPHY } from '../../theme/designSystem';
import { SavedLinkItem } from '../../types/app';
import { SavedListItemRow } from './SavedListItemRow';

interface AllListsModalProps {
  visible: boolean;
  theme: CoupleTheme;
  listNames: string[];
  listStats: Record<string, { total: number; done: number }>;
  onClose: () => void;
  onSelectList: (name: string) => void;
  onDeleteList: (name: string) => Promise<void>;
}

export const AllListsModal: React.FC<AllListsModalProps> = ({
  visible,
  theme,
  listNames,
  listStats,
  onClose,
  onSelectList,
  onDeleteList,
}) => {
  const [query, setQuery] = useState('');
  const cardShadow = getCardElevation(theme, false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return listNames;
    return listNames.filter((n) => n.toLowerCase().includes(q));
  }, [listNames, query]);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.safe, { backgroundColor: theme.bg }]}>
        <View style={[styles.header, { borderBottomColor: theme.divider }]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: theme.text }]}>All Lists</Text>
            <Text style={[styles.sub, { color: theme.textMuted }]}>
              {listNames.length} {listNames.length === 1 ? 'list' : 'lists'}
            </Text>
          </View>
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
              placeholder="Search lists..."
              placeholderTextColor={theme.textMuted}
              value={query}
              onChangeText={setQuery}
            />
            {query.length > 0 && (
              <TouchableOpacity onPress={() => setQuery('')}>
                <Ionicons name="close-circle" size={17} color={theme.textMuted} />
              </TouchableOpacity>
            )}
          </View>
        </View>

        <FlatList
          data={filtered}
          keyExtractor={(item) => item}
          numColumns={2}
          columnWrapperStyle={styles.gridRow}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Text style={[styles.emptyText, { color: theme.textMuted }]}>
                No matching lists.
              </Text>
            </View>
          }
          renderItem={({ item: name }) => {
            const stat = listStats[name] ?? { total: 0, done: 0 };
            return (
              <TouchableOpacity
                style={[
                  styles.gridCard,
                  { backgroundColor: theme.surface, borderColor: theme.divider },
                  cardShadow,
                ]}
                onPress={() => {
                  onClose();
                  onSelectList(name);
                }}
                onLongPress={() => onDeleteList(name)}
              >
                <View style={styles.gridCardTop}>
                  <View style={[styles.gridIconWrap, { backgroundColor: theme.primarySoft }]}>
                    <Ionicons
                      name={name === 'When We Meet' ? 'heart-outline' : 'list-outline'}
                      size={16}
                      color={theme.primary}
                    />
                  </View>
                  <Text style={[styles.gridCount, { color: theme.text }]}>{stat.total}</Text>
                </View>
                <Text style={[styles.gridTitle, { color: theme.text }]} numberOfLines={2}>
                  {name}
                </Text>
                <Text style={[styles.gridMeta, { color: theme.textMuted }]}>
                  {stat.done > 0 ? `${stat.done} checked` : 'Tap to open'}
                </Text>
              </TouchableOpacity>
            );
          }}
        />
      </SafeAreaView>
    </Modal>
  );
};

interface AllItemsModalProps {
  visible: boolean;
  theme: CoupleTheme;
  items: SavedLinkItem[];
  onClose: () => void;
  onToggleItem: (id: string) => void;
  onDeleteItem: (id: string) => void;
  onOpenAdd: () => void;
}

export const AllItemsModal: React.FC<AllItemsModalProps> = ({
  visible,
  theme,
  items,
  onClose,
  onToggleItem,
  onDeleteItem,
  onOpenAdd,
}) => {
  const [query, setQuery] = useState('');
  const cardShadow = getCardElevation(theme, false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (it) =>
        it.title.toLowerCase().includes(q) ||
        (it.notes?.toLowerCase().includes(q) ?? false) ||
        (it.listName?.toLowerCase().includes(q) ?? false)
    );
  }, [items, query]);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.safe, { backgroundColor: theme.bg }]}>
        <View style={[styles.header, { borderBottomColor: theme.divider }]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: theme.text }]}>All Saved Items</Text>
            <Text style={[styles.sub, { color: theme.textMuted }]}>
              {items.length} {items.length === 1 ? 'item' : 'items'} across all lists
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
              placeholder="Search items, notes, or lists..."
              placeholderTextColor={theme.textMuted}
              value={query}
              onChangeText={setQuery}
            />
            {query.length > 0 && (
              <TouchableOpacity onPress={() => setQuery('')}>
                <Ionicons name="close-circle" size={17} color={theme.textMuted} />
              </TouchableOpacity>
            )}
          </View>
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
                {items.length === 0 ? 'No saved items yet.' : 'No matching items.'}
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <SavedListItemRow
              item={item}
              theme={theme}
              showListName
              onToggle={onToggleItem}
              onDelete={onDeleteItem}
            />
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
  searchWrap: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 8 },
  searchBar: { ...DS.searchBar },
  searchInput: { ...DS.searchInput },
  listContent: { paddingHorizontal: 20, paddingTop: 6, paddingBottom: 40, gap: 10 },
  gridRow: { gap: 10 },
  gridCard: {
    flex: 1,
    maxWidth: '48.5%',
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  gridCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  gridIconWrap: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridCount: { fontSize: 20, fontWeight: '600', fontVariant: ['tabular-nums'] },
  gridTitle: { fontSize: 15, fontWeight: '600', lineHeight: 20 },
  gridMeta: { fontSize: 12 },
  emptyBox: { paddingVertical: 40, alignItems: 'center' },
  emptyText: { fontSize: 14 },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  checkBtn: { paddingTop: 1 },
  itemBody: { flex: 1, gap: 6 },
  itemTitle: { fontSize: 15, fontWeight: '600', lineHeight: 21 },
  itemNotes: { fontSize: 13, lineHeight: 18 },
  doneText: { textDecorationLine: 'line-through', opacity: 0.65 },
  metaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 2 },
  typeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  typeBadgeText: { fontSize: 11, fontWeight: '600' },
  metaText: { fontSize: 12 },
  domainRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  deleteBtn: { padding: 6 },
});

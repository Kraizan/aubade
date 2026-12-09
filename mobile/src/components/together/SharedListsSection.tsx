import React, { useMemo, useState } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { CoupleTheme, getCardElevation } from '../../theme/coupleTheme';
import { DS, TYPOGRAPHY } from '../../theme/designSystem';
import { SavedLinkItem } from '../../types/app';
import { AllItemsModal, AllListsModal } from './AllListsModals';
import { SavedListItemRow } from './SavedListItemRow';

const LIST_PREVIEW_LIMIT = 4;
const ITEM_PREVIEW_LIMIT = 5;

interface SharedListsSectionProps {
  theme: CoupleTheme;
  items: SavedLinkItem[];
  listNames: string[];
  selectedList: string | null;
  onSelectList: (name: string | null) => void;
  onCreateList: (name: string) => Promise<void>;
  onDeleteList: (name: string) => Promise<void>;
  onToggleItem: (id: string) => void;
  onDeleteItem: (id: string) => void;
  onOpenAdd: () => void;
}

export const SharedListsSection: React.FC<SharedListsSectionProps> = ({
  theme,
  items,
  listNames,
  selectedList,
  onSelectList,
  onCreateList,
  onDeleteList,
  onToggleItem,
  onDeleteItem,
  onOpenAdd,
}) => {
  const [creatingList, setCreatingList] = useState(false);
  const [newListName, setNewListName] = useState('');
  const [pickedItem, setPickedItem] = useState<SavedLinkItem | null>(null);
  const [showCompleted, setShowCompleted] = useState(false);
  const [showAllListsModal, setShowAllListsModal] = useState(false);
  const [showAllItemsModal, setShowAllItemsModal] = useState(false);
  const cardShadow = getCardElevation(theme, false);

  const listStats = useMemo(() => {
    const map: Record<string, { total: number; done: number }> = {};
    for (const it of items) {
      const key = it.listName || 'Links';
      if (!map[key]) map[key] = { total: 0, done: 0 };
      map[key].total += 1;
      if (it.done) map[key].done += 1;
    }
    return map;
  }, [items]);

  const filtered = useMemo(() => {
    if (!selectedList) return items;
    return items.filter((it) => (it.listName || 'Links') === selectedList);
  }, [items, selectedList]);

  const activeItems = useMemo(() => filtered.filter((it) => !it.done), [filtered]);
  const completedItems = useMemo(() => filtered.filter((it) => it.done), [filtered]);

  const previewLists = useMemo(
    () => listNames.slice(0, LIST_PREVIEW_LIMIT),
    [listNames]
  );
  const hiddenListsCount = Math.max(0, listNames.length - LIST_PREVIEW_LIMIT);

  const visibleActiveItems = useMemo(
    () => (selectedList === null ? activeItems.slice(0, ITEM_PREVIEW_LIMIT) : activeItems),
    [selectedList, activeItems]
  );
  const hiddenItemsCount =
    selectedList === null ? Math.max(0, activeItems.length - ITEM_PREVIEW_LIMIT) : 0;

  const handleCreate = async () => {
    const trimmed = newListName.trim();
    if (!trimmed) {
      setCreatingList(false);
      return;
    }
    await onCreateList(trimmed);
    onSelectList(trimmed);
    setNewListName('');
    setCreatingList(false);
  };

  const handlePickForUs = () => {
    if (activeItems.length < 2) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    const pool = activeItems.filter((it) => it.id !== pickedItem?.id);
    const next = (pool.length ? pool : activeItems)[
      Math.floor(Math.random() * (pool.length || activeItems.length))
    ];
    setPickedItem(next);
  };

  const renderItemCard = (item: SavedLinkItem) => (
    <SavedListItemRow
      key={item.id}
      item={item}
      theme={theme}
      showListName={selectedList === null}
      onToggle={onToggleItem}
      onDelete={onDeleteItem}
    />
  );

  return (
    <View style={styles.container}>
      {selectedList === null ? (
        <>
          {/* Overview Header */}
          <View style={styles.headerRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>Shared Lists</Text>
              <Text style={[styles.sectionSub, { color: theme.textMuted }]}>
                {listNames.length} {listNames.length === 1 ? 'list' : 'lists'} · {items.length}{' '}
                {items.length === 1 ? 'item' : 'items'}
              </Text>
            </View>
            <TouchableOpacity
              style={[styles.secondaryBtn, { backgroundColor: theme.surfaceAlt }]}
              onPress={() => setCreatingList((v) => !v)}
            >
              <Ionicons name="folder-open-outline" size={15} color={theme.text} />
              <Text style={[styles.secondaryBtnText, { color: theme.text }]}>New list</Text>
            </TouchableOpacity>
          </View>

          {creatingList && (
            <View style={[styles.newListBox, { backgroundColor: theme.surface }, cardShadow]}>
              <TextInput
                style={[styles.newListInput, { backgroundColor: theme.surfaceAlt, color: theme.text }]}
                placeholder="List name (e.g. Date Spots, Recipes)..."
                placeholderTextColor={theme.textMuted}
                value={newListName}
                onChangeText={setNewListName}
                onSubmitEditing={handleCreate}
                returnKeyType="done"
                autoFocus
              />
              <TouchableOpacity
                style={[styles.newListSave, { backgroundColor: theme.primary }]}
                onPress={handleCreate}
              >
                <Text style={[styles.newListSaveText, { color: theme.primaryText }]}>Create</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* 2-Column List Grid (capped at 4 in overview) */}
          <View style={styles.grid}>
            {previewLists.map((name) => {
              const stat = listStats[name] ?? { total: 0, done: 0 };
              return (
                <TouchableOpacity
                  key={name}
                  style={[
                    styles.gridCard,
                    { backgroundColor: theme.surface, borderColor: theme.divider },
                    cardShadow,
                  ]}
                  onPress={() => {
                    setPickedItem(null);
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
            })}
          </View>

          {hiddenListsCount > 0 && (
            <TouchableOpacity
              style={[styles.moreBanner, { backgroundColor: theme.surfaceAlt }]}
              onPress={() => setShowAllListsModal(true)}
            >
              <Text style={[styles.moreBannerText, { color: theme.text }]}>
                +{hiddenListsCount} more {hiddenListsCount === 1 ? 'list' : 'lists'} · View all
              </Text>
              <Ionicons name="chevron-forward" size={15} color={theme.textMuted} />
            </TouchableOpacity>
          )}

          {items.length > 0 && (
            <View style={styles.subHeaderRow}>
              <Text style={[styles.subSectionLabel, { color: theme.textMuted }]}>
                All saved items
              </Text>
              {activeItems.length >= 2 && (
                <TouchableOpacity
                  style={[styles.pickBtn, { backgroundColor: theme.primarySoft }]}
                  onPress={handlePickForUs}
                >
                  <Ionicons name="dice-outline" size={14} color={theme.primary} />
                  <Text style={[styles.pickBtnText, { color: theme.primary }]}>
                    Pick for Us
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        </>
      ) : (
        /* Focused Single-List Header */
        <View style={styles.focusedHeader}>
          <TouchableOpacity
            style={[styles.backBtn, { backgroundColor: theme.surfaceAlt }]}
            onPress={() => {
              setPickedItem(null);
              onSelectList(null);
            }}
          >
            <Ionicons name="chevron-back" size={17} color={theme.text} />
            <Text style={[styles.backBtnText, { color: theme.text }]}>All Lists</Text>
          </TouchableOpacity>

          <View style={styles.focusedTitleRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.sectionTitle, { color: theme.text }]} numberOfLines={2}>
                {selectedList}
              </Text>
              <Text style={[styles.sectionSub, { color: theme.textMuted }]}>
                {filtered.length} {filtered.length === 1 ? 'item' : 'items'}
                {completedItems.length > 0 ? ` · ${completedItems.length} checked` : ''}
              </Text>
            </View>
            {activeItems.length >= 2 && (
              <TouchableOpacity
                style={[styles.pickBtn, { backgroundColor: theme.primarySoft }]}
                onPress={handlePickForUs}
              >
                <Ionicons name="dice-outline" size={14} color={theme.primary} />
                <Text style={[styles.pickBtnText, { color: theme.primary }]}>Pick for Us</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[styles.iconOnlyBtn, { backgroundColor: theme.surfaceAlt }]}
              onPress={() => onDeleteList(selectedList)}
            >
              <Ionicons name="trash-outline" size={16} color={theme.textMuted} />
            </TouchableOpacity>
          </View>
        </View>
      )}

      {pickedItem && (
        <View style={[styles.pickedBanner, { backgroundColor: theme.primarySoft }]}>
          <Ionicons name="sparkles" size={15} color={theme.primary} />
          <Text style={[styles.pickedBannerText, { color: theme.primary }]} numberOfLines={1}>
            Pick: {pickedItem.title}
          </Text>
          <TouchableOpacity onPress={() => setPickedItem(null)}>
            <Ionicons name="close" size={16} color={theme.primary} />
          </TouchableOpacity>
        </View>
      )}

      {/* Active Items Stack */}
      {visibleActiveItems.length === 0 ? (
        <View style={[styles.emptyCard, { backgroundColor: theme.surface }, cardShadow]}>
          <Ionicons name="list-outline" size={24} color={theme.textMuted} />
          <Text style={[styles.emptyTitle, { color: theme.text }]}>
            {completedItems.length > 0
              ? 'All caught up'
              : selectedList
                ? `No items in "${selectedList}"`
                : 'No saved items yet'}
          </Text>
          <Text style={[styles.emptyHint, { color: theme.textMuted }]}>
            Tap Add item to save a link, place, movie, song, or note.
          </Text>
        </View>
      ) : (
        <View style={styles.itemsStack}>
          {visibleActiveItems.map(renderItemCard)}
          {hiddenItemsCount > 0 && (
            <TouchableOpacity
              style={[styles.moreBanner, { backgroundColor: theme.surfaceAlt }]}
              onPress={() => setShowAllItemsModal(true)}
            >
              <Text style={[styles.moreBannerText, { color: theme.text }]}>
                +{hiddenItemsCount} more {hiddenItemsCount === 1 ? 'item' : 'items'} · View all
              </Text>
              <Ionicons name="chevron-forward" size={15} color={theme.textMuted} />
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Full-width Add button matching Dates tab */}
      <TouchableOpacity
        style={[styles.rowAddBtn, { backgroundColor: theme.surfaceAlt }]}
        onPress={onOpenAdd}
      >
        <Ionicons name="add" size={16} color={theme.primary} />
        <Text style={[styles.rowAddText, { color: theme.primary }]}>Add item</Text>
      </TouchableOpacity>

      {/* Collapsible Completed Section */}
      {completedItems.length > 0 && (
        <View style={[styles.completedSection, { borderTopColor: theme.divider }]}>
          <TouchableOpacity
            style={styles.completedToggle}
            onPress={() => setShowCompleted((v) => !v)}
          >
            <Text style={[styles.completedToggleText, { color: theme.textMuted }]}>
              Completed ({completedItems.length})
            </Text>
            <Ionicons
              name={showCompleted ? 'chevron-up' : 'chevron-down'}
              size={15}
              color={theme.textMuted}
            />
          </TouchableOpacity>
          {showCompleted && (
            <View style={styles.itemsStack}>{completedItems.map(renderItemCard)}</View>
          )}
        </View>
      )}

      <AllListsModal
        visible={showAllListsModal}
        theme={theme}
        listNames={listNames}
        listStats={listStats}
        onClose={() => setShowAllListsModal(false)}
        onSelectList={(name) => {
          setPickedItem(null);
          onSelectList(name);
        }}
        onDeleteList={onDeleteList}
      />

      <AllItemsModal
        visible={showAllItemsModal}
        theme={theme}
        items={items}
        onClose={() => setShowAllItemsModal(false)}
        onToggleItem={onToggleItem}
        onDeleteItem={onDeleteItem}
        onOpenAdd={onOpenAdd}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { gap: 14 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 2,
  },
  sectionTitle: { ...TYPOGRAPHY.sectionTitle },
  sectionSub: { ...TYPOGRAPHY.sectionSub },
  secondaryBtn: { ...DS.sectionActionBtn },
  secondaryBtnText: { ...TYPOGRAPHY.sectionAction },
  rowAddBtn: { ...DS.addRowBtn, marginTop: 4 },
  rowAddText: { ...TYPOGRAPHY.button, fontWeight: '700' },
  newListBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 14,
  },
  newListInput: {
    flex: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
  },
  newListSave: { borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10 },
  newListSaveText: { fontSize: 13, fontWeight: '600' },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  gridCard: {
    flexBasis: '47%',
    flexGrow: 1,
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
  subHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    paddingHorizontal: 2,
  },
  subSectionLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  focusedHeader: { gap: 10 },
  backBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  backBtnText: { fontSize: 13, fontWeight: '600' },
  focusedTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 2,
  },
  iconOnlyBtn: { ...DS.iconBtn },
  pickBtn: { ...DS.sectionActionBtn },
  pickBtnText: { ...TYPOGRAPHY.sectionAction },
  pickedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
  },
  pickedBannerText: { flex: 1, fontSize: 13, fontWeight: '700' },
  completedSection: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10, gap: 10 },
  completedToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  completedToggleText: { fontSize: 12, fontWeight: '600' },
  emptyCard: { ...DS.emptyCard },
  emptyTitle: { ...TYPOGRAPHY.itemTitle, marginTop: 4 },
  emptyHint: { fontSize: 13, textAlign: 'center', lineHeight: 19 },
  itemsStack: { gap: 10 },
  itemCard: {
    ...DS.rowCard,
    alignItems: 'flex-start',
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
  moreBanner: { ...DS.moreBanner },
  moreBannerText: { ...TYPOGRAPHY.button, ...TYPOGRAPHY.numeric },
});

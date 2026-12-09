import React from 'react';
import { Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { CoupleTheme, getCardElevation } from '../../theme/coupleTheme';
import { DS } from '../../theme/designSystem';
import { SavedLinkItem } from '../../types/app';
import { extractDomain, itemTypeIcon, itemTypeLabel } from '../../utils/listHelpers';

interface SavedListItemRowProps {
  item: SavedLinkItem;
  theme: CoupleTheme;
  showListName?: boolean;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
}

export const SavedListItemRow: React.FC<SavedListItemRowProps> = ({
  item,
  theme,
  showListName = false,
  onToggle,
  onDelete,
}) => {
  const domain = extractDomain(item.url);
  const cardShadow = getCardElevation(theme, false);

  return (
    <View
      style={[
        styles.itemCard,
        { backgroundColor: theme.surface, borderColor: theme.divider },
        cardShadow,
      ]}
    >
      <TouchableOpacity
        style={styles.checkBtn}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          onToggle(item.id);
        }}
      >
        <Ionicons
          name={item.done ? 'checkmark-circle' : 'ellipse-outline'}
          size={22}
          color={item.done ? theme.primary : theme.textMuted}
        />
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.itemBody}
        activeOpacity={item.url ? 0.65 : 1}
        disabled={!item.url}
        onPress={() => item.url && Linking.openURL(item.url).catch(() => {})}
      >
        <Text
          style={[
            styles.itemTitle,
            { color: item.done ? theme.textMuted : theme.text },
            item.done && styles.doneText,
          ]}
          numberOfLines={2}
        >
          {item.title}
        </Text>

        {item.notes ? (
          <Text style={[styles.itemNotes, { color: theme.textMuted }]} numberOfLines={2}>
            {item.notes}
          </Text>
        ) : null}

        <View style={styles.metaRow}>
          <View style={[styles.typeBadge, { backgroundColor: theme.surfaceAlt }]}>
            <Ionicons name={itemTypeIcon(item)} size={12} color={theme.primary} />
            <Text style={[styles.typeBadgeText, { color: theme.text }]}>
              {itemTypeLabel(item)}
            </Text>
          </View>

          {showListName && item.listName ? (
            <Text style={[styles.metaText, { color: theme.textMuted }]} numberOfLines={1}>
              {item.listName}
            </Text>
          ) : null}

          {domain ? (
            <View style={styles.domainRow}>
              <Text style={[styles.metaText, { color: theme.primary }]} numberOfLines={1}>
                {domain}
              </Text>
              <Ionicons name="open-outline" size={11} color={theme.primary} />
            </View>
          ) : null}
        </View>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.deleteBtn}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          onDelete(item.id);
        }}
      >
        <Ionicons name="trash-outline" size={17} color={theme.textMuted} />
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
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
});

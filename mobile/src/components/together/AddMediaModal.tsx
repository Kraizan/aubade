import React, { useEffect, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { CoupleTheme } from '../../theme/coupleTheme';
import { DS, TYPOGRAPHY } from '../../theme/designSystem';
import { SavedItemType, SavedLinkItem } from '../../types/app';
import { BottomSheet } from '../common/BottomSheet';

interface Props {
  visible: boolean;
  theme: CoupleTheme;
  listNames: string[];
  initialListName?: string | null;
  onCreateList: (name: string) => Promise<void>;
  onClose: () => void;
  onSave: (item: {
    title: string;
    url?: string;
    notes?: string;
    listName?: string;
    itemType: SavedItemType;
    category: SavedLinkItem['category'];
  }) => Promise<void>;
}

const ITEM_TYPES: {
  id: SavedItemType;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  placeholder: string;
}[] = [
  { id: 'link', label: 'Link', icon: 'link-outline', placeholder: 'Article, reel, or website' },
  { id: 'place', label: 'Place', icon: 'location-outline', placeholder: 'Café, restaurant, or trip spot' },
  { id: 'watch', label: 'Watch / Read', icon: 'film-outline', placeholder: 'Movie, show, or book' },
  { id: 'song', label: 'Song', icon: 'musical-notes-outline', placeholder: 'Song, album, or playlist' },
  { id: 'note', label: 'Note', icon: 'document-text-outline', placeholder: 'Idea, recipe, or reminder' },
];

function detectItemType(raw: string): SavedItemType {
  const lower = raw.toLowerCase();
  if (lower.includes('spotify') || lower.includes('music.apple') || lower.includes('soundcloud')) {
    return 'song';
  }
  if (lower.includes('maps.app') || lower.includes('google.com/maps')) {
    return 'place';
  }
  if (lower.includes('netflix') || lower.includes('youtube') || lower.includes('youtu.be') || lower.includes('primevideo')) {
    return 'watch';
  }
  return 'link';
}

export const AddMediaModal: React.FC<Props> = ({
  visible,
  theme,
  listNames,
  initialListName,
  onCreateList,
  onClose,
  onSave,
}) => {
  const [itemType, setItemType] = useState<SavedItemType>('link');
  const [selectedList, setSelectedList] = useState<string>(initialListName || listNames[0] || '');
  const [addingList, setAddingList] = useState(false);
  const [newListDraft, setNewListDraft] = useState('');
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setItemType('link');
      setSelectedList(initialListName || listNames[0] || '');
      setAddingList(false);
      setNewListDraft('');
      setTitle('');
      setUrl('');
      setNotes('');
      setSaving(false);
    }
  }, [visible, initialListName, listNames]);

  const handleUrlChange = (text: string) => {
    setUrl(text);
    if (text.includes('http')) {
      setItemType(detectItemType(text));
    }
  };

  const handleAddInlineList = async () => {
    const trimmed = newListDraft.trim();
    if (!trimmed) {
      setAddingList(false);
      return;
    }
    await onCreateList(trimmed);
    setSelectedList(trimmed);
    setNewListDraft('');
    setAddingList(false);
  };

  const activeType = ITEM_TYPES.find((t) => t.id === itemType) ?? ITEM_TYPES[0];
  const canSave = title.trim().length > 0 || url.trim().length > 0;

  const handleSave = async () => {
    if (!canSave || saving) return;
    setSaving(true);
    try {
      const normalizedUrl = url.trim()
        ? /^https?:\/\//i.test(url.trim())
          ? url.trim()
          : `https://${url.trim()}`
        : undefined;
      const category: SavedLinkItem['category'] =
        itemType === 'note' ? 'link' : itemType;
      await onSave({
        title: title.trim() || normalizedUrl || '',
        url: normalizedUrl,
        notes: notes.trim() || undefined,
        listName: selectedList || undefined,
        itemType,
        category,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet visible={visible} theme={theme} title="Add to List" onClose={onClose}>
      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <Text style={[styles.label, { color: theme.textMuted }]}>List</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipScroll}
        >
          {listNames.map((name) => {
            const active = selectedList === name;
            return (
              <TouchableOpacity
                key={name}
                style={[
                  styles.chip,
                  { backgroundColor: active ? theme.primary : theme.surfaceAlt },
                ]}
                onPress={() => setSelectedList(name)}
              >
                <Text style={[styles.chipText, { color: active ? theme.primaryText : theme.text }]}>
                  {name}
                </Text>
              </TouchableOpacity>
            );
          })}
          <TouchableOpacity
            style={[
              styles.chip,
              {
                backgroundColor: addingList ? theme.primarySoft : 'transparent',
                borderWidth: 1,
                borderStyle: 'dashed',
                borderColor: theme.divider,
              },
            ]}
            onPress={() => setAddingList((v) => !v)}
          >
            <Ionicons name="add" size={14} color={theme.primary} />
            <Text style={[styles.chipText, { color: theme.primary }]}>New list</Text>
          </TouchableOpacity>
        </ScrollView>

        {addingList && (
          <View style={styles.inlineListRow}>
            <TextInput
              style={[styles.input, { flex: 1, backgroundColor: theme.surfaceAlt, color: theme.text }]}
              placeholder="e.g. Date Spots, Books, Recipes..."
              placeholderTextColor={theme.textMuted}
              value={newListDraft}
              onChangeText={setNewListDraft}
              onSubmitEditing={handleAddInlineList}
              returnKeyType="done"
              autoFocus
            />
            <TouchableOpacity
              style={[styles.inlineAddBtn, { backgroundColor: theme.primary }]}
              onPress={handleAddInlineList}
            >
              <Text style={[styles.chipText, { color: theme.primaryText }]}>Create</Text>
            </TouchableOpacity>
          </View>
        )}

        <Text style={[styles.label, { color: theme.textMuted }]}>What are you saving?</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipScroll}
        >
          {ITEM_TYPES.map((t) => {
            const active = itemType === t.id;
            return (
              <TouchableOpacity
                key={t.id}
                style={[
                  styles.chip,
                  { backgroundColor: active ? theme.primary : theme.surfaceAlt },
                ]}
                onPress={() => setItemType(t.id)}
              >
                <Ionicons
                  name={t.icon}
                  size={14}
                  color={active ? theme.primaryText : theme.textMuted}
                />
                <Text style={[styles.chipText, { color: active ? theme.primaryText : theme.text }]}>
                  {t.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <Text style={[styles.label, { color: theme.textMuted }]}>Title</Text>
        <TextInput
          style={[styles.input, { backgroundColor: theme.surfaceAlt, color: theme.text }]}
          placeholder={activeType.placeholder}
          placeholderTextColor={theme.textMuted}
          value={title}
          onChangeText={setTitle}
        />

        <Text style={[styles.label, { color: theme.textMuted }]}>Link (optional)</Text>
        <TextInput
          style={[styles.input, { backgroundColor: theme.surfaceAlt, color: theme.text }]}
          placeholder="https://..."
          placeholderTextColor={theme.textMuted}
          value={url}
          onChangeText={handleUrlChange}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
        />

        <Text style={[styles.label, { color: theme.textMuted }]}>Note (optional)</Text>
        <TextInput
          style={[styles.input, styles.notesInput, { backgroundColor: theme.surfaceAlt, color: theme.text }]}
          placeholder="Location, why we want it, or extra context..."
          placeholderTextColor={theme.textMuted}
          value={notes}
          onChangeText={setNotes}
          multiline
        />

        <TouchableOpacity
          style={[
            styles.saveBtn,
            { backgroundColor: canSave ? theme.primary : theme.surfaceAlt },
          ]}
          disabled={!canSave || saving}
          onPress={handleSave}
        >
          <Text style={[styles.saveText, { color: canSave ? theme.primaryText : theme.textMuted }]}>
            {saving ? 'Saving...' : 'Save to List'}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  label: { ...TYPOGRAPHY.fieldLabel, marginBottom: 6, marginTop: 10 },
  input: { ...DS.input },
  notesInput: { minHeight: 68, textAlignVertical: 'top' },
  chipScroll: { gap: 8, paddingVertical: 2 },
  chip: { ...DS.chip },
  chipText: { ...TYPOGRAPHY.button },
  inlineListRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  inlineAddBtn: { borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11 },
  saveBtn: {
    marginTop: 18,
    marginBottom: 8,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  saveText: { fontSize: 15, fontWeight: '600' },
});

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
import { MeetupItem } from '../../types/app';
import { BottomSheet } from '../common/BottomSheet';

interface Props {
  visible: boolean;
  theme: CoupleTheme;
  onClose: () => void;
  onSave: (item: Omit<MeetupItem, 'id' | 'done'>) => Promise<void>;
}

const CATEGORIES: {
  id: NonNullable<MeetupItem['category']>;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { id: 'date', label: 'Date', icon: 'heart-outline' },
  { id: 'food', label: 'Food & Coffee', icon: 'cafe-outline' },
  { id: 'trip', label: 'Trip', icon: 'airplane-outline' },
  { id: 'cozy', label: 'Cozy', icon: 'film-outline' },
  { id: 'other', label: 'Other', icon: 'sparkles-outline' },
];

export const AddMeetupModal: React.FC<Props> = ({
  visible,
  theme,
  onClose,
  onSave,
}) => {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<NonNullable<MeetupItem['category']>>('date');
  const [priority, setPriority] = useState(false);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setTitle('');
      setCategory('date');
      setPriority(false);
      setNotes('');
      setSaving(false);
    }
  }, [visible]);

  const canSave = title.trim().length > 0;

  const handleSave = async () => {
    if (!canSave || saving) return;
    setSaving(true);
    try {
      await onSave({
        title: title.trim(),
        category,
        priority,
        notes: notes.trim() || undefined,
        addedBy: 'me',
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet
      visible={visible}
      theme={theme}
      title="Plan for Next Time"
      subtitle="Add something to do when you’re together"
      maxHeight="84%"
      onClose={onClose}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.formBody}
      >
        <View style={styles.fieldGroup}>
          <Text style={[styles.label, { color: theme.textMuted }]}>IDEA</Text>
          <TextInput
            style={[styles.input, { backgroundColor: theme.surfaceAlt, color: theme.text }]}
            placeholder="e.g. Sunset walk, try that ramen spot..."
            placeholderTextColor={theme.textMuted}
            value={title}
            onChangeText={setTitle}
            autoFocus
          />
        </View>

        <View style={styles.fieldGroup}>
          <Text style={[styles.label, { color: theme.textMuted }]}>VIBE</Text>
          <View style={styles.catGrid}>
            {CATEGORIES.map((c) => {
              const active = category === c.id;
              return (
                <TouchableOpacity
                  key={c.id}
                  style={[
                    styles.catPill,
                    { backgroundColor: active ? theme.primarySoft : theme.surfaceAlt },
                  ]}
                  onPress={() => setCategory(c.id)}
                >
                  <Ionicons
                    name={c.icon}
                    size={14}
                    color={active ? theme.primary : theme.textMuted}
                  />
                  <Text
                    style={[
                      styles.catText,
                      { color: active ? theme.primary : theme.textMuted },
                    ]}
                  >
                    {c.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <TouchableOpacity
          style={[
            styles.priorityRow,
            { backgroundColor: priority ? theme.primarySoft : theme.surfaceAlt },
          ]}
          onPress={() => setPriority((p) => !p)}
        >
          <Ionicons
            name={priority ? 'star' : 'star-outline'}
            size={18}
            color={priority ? theme.primary : theme.textMuted}
          />
          <View style={{ flex: 1 }}>
            <Text style={[styles.priorityTitle, { color: theme.text }]}>
              Mark as Must-do
            </Text>
            <Text style={[styles.prioritySub, { color: theme.textMuted }]}>
              Pins this to the top of your meetup list
            </Text>
          </View>
          <Ionicons
            name={priority ? 'checkmark-circle' : 'ellipse-outline'}
            size={20}
            color={priority ? theme.primary : theme.textMuted}
          />
        </TouchableOpacity>

        <View style={styles.fieldGroup}>
          <Text style={[styles.label, { color: theme.textMuted }]}>NOTES (OPTIONAL)</Text>
          <TextInput
            style={[styles.input, { backgroundColor: theme.surfaceAlt, color: theme.text }]}
            placeholder="Neighborhood, link, or little detail..."
            placeholderTextColor={theme.textMuted}
            value={notes}
            onChangeText={setNotes}
            returnKeyType="done"
          />
        </View>
      </ScrollView>

      <TouchableOpacity
        style={[
          styles.saveBtn,
          { backgroundColor: theme.primary, opacity: canSave && !saving ? 1 : 0.45 },
        ]}
        disabled={!canSave || saving}
        onPress={handleSave}
      >
        <Text style={[styles.saveBtnText, { color: theme.primaryText }]}>
          {saving ? 'Adding...' : 'Add to List'}
        </Text>
      </TouchableOpacity>
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  formBody: { gap: 14, paddingBottom: 16 },
  fieldGroup: { gap: 6 },
  label: { fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  input: {
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
  },
  catGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  catPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
  },
  catText: { fontSize: 13, fontWeight: '600' },
  priorityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 14,
  },
  priorityTitle: { fontSize: 13, fontWeight: '600' },
  prioritySub: { fontSize: 11, marginTop: 1 },
  saveBtn: {
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: { fontSize: 15, fontWeight: '700' },
});

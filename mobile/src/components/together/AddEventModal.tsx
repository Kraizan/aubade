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
import { DateEvent } from '../../types/app';
import { BottomSheet } from '../common/BottomSheet';

interface Props {
  visible: boolean;
  theme: CoupleTheme;
  initialEvent?: DateEvent | null;
  onClose: () => void;
  onSave: (event: Omit<DateEvent, 'id'>) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}

const CATEGORIES: {
  id: DateEvent['category'];
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { id: 'meetup', label: 'Meetup', icon: 'airplane-outline' },
  { id: 'anniversary', label: 'Anniversary', icon: 'heart-outline' },
  { id: 'birthday', label: 'Birthday', icon: 'gift-outline' },
  { id: 'special_day', label: 'Special', icon: 'sparkles-outline' },
  { id: 'custom', label: 'Custom', icon: 'pricetag-outline' },
];

export const AddEventModal: React.FC<Props> = ({
  visible,
  theme,
  initialEvent,
  onClose,
  onSave,
  onDelete,
}) => {
  const [title, setTitle] = useState('');
  const [dateISO, setDateISO] = useState('');
  const [recurringYearly, setRecurringYearly] = useState(false);
  const [category, setCategory] = useState<DateEvent['category']>('meetup');
  const [customCategory, setCustomCategory] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      if (initialEvent) {
        setTitle(initialEvent.title);
        setDateISO(initialEvent.dateISO);
        setRecurringYearly(Boolean(initialEvent.recurringYearly));
        setCategory(initialEvent.category);
        setCustomCategory(initialEvent.customCategory ?? '');
        setNotes(initialEvent.notes ?? '');
      } else {
        setTitle('');
        setDateISO(new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10));
        setRecurringYearly(false);
        setCategory('meetup');
        setCustomCategory('');
        setNotes('');
      }
      setSaving(false);
    }
  }, [visible, initialEvent]);

  const shiftDateByDays = (days: number) => {
    const base = /^\d{4}-\d{2}-\d{2}$/.test(dateISO)
      ? new Date(`${dateISO}T12:00:00`)
      : new Date();
    base.setDate(base.getDate() + days);
    setDateISO(base.toISOString().slice(0, 10));
  };

  const setPresetDaysFromNow = (days: number) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    setDateISO(d.toISOString().slice(0, 10));
  };

  const readablePreview = /^\d{4}-\d{2}-\d{2}$/.test(dateISO)
    ? new Date(`${dateISO}T12:00:00`).toLocaleDateString([], {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : 'Invalid date';

  const canSave = title.trim().length > 0 && /^\d{4}-\d{2}-\d{2}$/.test(dateISO.trim());

  const handleSave = async () => {
    if (!canSave || saving) return;
    setSaving(true);
    try {
      await onSave({
        title: title.trim(),
        dateISO: dateISO.trim(),
        category,
        customCategory: category === 'custom' ? customCategory.trim() || undefined : undefined,
        recurringYearly,
        notes: notes.trim() || undefined,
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
      title={initialEvent ? 'Edit Date or Event' : 'New Date or Event'}
      subtitle="Track a meetup, trip, or annual milestone"
      onClose={onClose}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.formBody}
      >
        <View style={styles.fieldGroup}>
          <Text style={[styles.label, { color: theme.textMuted }]}>TITLE</Text>
          <TextInput
            style={[styles.input, { backgroundColor: theme.surfaceAlt, color: theme.text }]}
            placeholder="e.g. Trip to Goa, Her Birthday..."
            placeholderTextColor={theme.textMuted}
            value={title}
            onChangeText={setTitle}
            autoFocus
          />
        </View>

        <View style={styles.fieldGroup}>
          <View style={styles.dateLabelRow}>
            <Text style={[styles.label, { color: theme.textMuted }]}>DATE</Text>
            <Text style={[styles.datePreviewText, { color: theme.primary }]}>
              {readablePreview}
            </Text>
          </View>
          <View style={styles.datePresetRow}>
            {[
              { label: 'Tomorrow', days: 1 },
              { label: '+1 Wk', days: 7 },
              { label: '+1 Mo', days: 30 },
              { label: '+1 Yr', days: 365 },
            ].map((p) => (
              <TouchableOpacity
                key={p.label}
                style={[styles.datePresetBtn, { backgroundColor: theme.surfaceAlt }]}
                onPress={() => setPresetDaysFromNow(p.days)}
              >
                <Text style={[styles.datePresetText, { color: theme.text }]}>{p.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <View style={styles.dateStepperRow}>
            <TouchableOpacity
              style={[styles.stepperBtn, { backgroundColor: theme.surfaceAlt }]}
              onPress={() => shiftDateByDays(-1)}
            >
              <Ionicons name="remove" size={16} color={theme.text} />
            </TouchableOpacity>
            <TextInput
              style={[
                styles.input,
                { flex: 1, backgroundColor: theme.surfaceAlt, color: theme.text, textAlign: 'center' },
              ]}
              placeholder="2026-12-25"
              placeholderTextColor={theme.textMuted}
              value={dateISO}
              onChangeText={setDateISO}
              keyboardType="numbers-and-punctuation"
            />
            <TouchableOpacity
              style={[styles.stepperBtn, { backgroundColor: theme.surfaceAlt }]}
              onPress={() => shiftDateByDays(1)}
            >
              <Ionicons name="add" size={16} color={theme.text} />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.fieldGroup}>
          <Text style={[styles.label, { color: theme.textMuted }]}>FREQUENCY</Text>
          <View style={styles.freqRow}>
            <TouchableOpacity
              style={[
                styles.freqBtn,
                { backgroundColor: !recurringYearly ? theme.primary : theme.surfaceAlt },
              ]}
              onPress={() => setRecurringYearly(false)}
            >
              <Ionicons
                name="calendar-clear-outline"
                size={15}
                color={!recurringYearly ? theme.primaryText : theme.textMuted}
              />
              <Text
                style={[
                  styles.freqText,
                  { color: !recurringYearly ? theme.primaryText : theme.textMuted },
                ]}
              >
                One-time
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.freqBtn,
                { backgroundColor: recurringYearly ? theme.primary : theme.surfaceAlt },
              ]}
              onPress={() => setRecurringYearly(true)}
            >
              <Ionicons
                name="repeat-outline"
                size={15}
                color={recurringYearly ? theme.primaryText : theme.textMuted}
              />
              <Text
                style={[
                  styles.freqText,
                  { color: recurringYearly ? theme.primaryText : theme.textMuted },
                ]}
              >
                Repeats yearly
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.fieldGroup}>
          <Text style={[styles.label, { color: theme.textMuted }]}>CATEGORY</Text>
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
          {category === 'custom' && (
            <TextInput
              style={[styles.input, { backgroundColor: theme.surfaceAlt, color: theme.text, marginTop: 4 }]}
              placeholder="Custom category (e.g. Trip, Concert, Exam)"
              placeholderTextColor={theme.textMuted}
              value={customCategory}
              onChangeText={setCustomCategory}
            />
          )}
        </View>

        <View style={styles.fieldGroup}>
          <Text style={[styles.label, { color: theme.textMuted }]}>NOTES (OPTIONAL)</Text>
          <TextInput
            style={[styles.input, { backgroundColor: theme.surfaceAlt, color: theme.text }]}
            placeholder="e.g. Plan 14 days early, flight details..."
            placeholderTextColor={theme.textMuted}
            value={notes}
            onChangeText={setNotes}
            returnKeyType="done"
          />
        </View>
      </ScrollView>

      <View style={styles.footerRow}>
        {initialEvent && onDelete && (
          <TouchableOpacity
            style={[styles.deleteBtn, { backgroundColor: theme.surfaceAlt }]}
            onPress={async () => {
              await onDelete(initialEvent.id);
              onClose();
            }}
          >
            <Ionicons name="trash-outline" size={18} color={theme.dangerText} />
          </TouchableOpacity>
        )}
        <TouchableOpacity
          style={[
            styles.saveBtn,
            { flex: 1, backgroundColor: theme.primary, opacity: canSave && !saving ? 1 : 0.45 },
          ]}
          disabled={!canSave || saving}
          onPress={handleSave}
        >
          <Text style={[styles.saveBtnText, { color: theme.primaryText }]}>
            {saving ? 'Saving...' : initialEvent ? 'Update Event' : 'Save Event'}
          </Text>
        </TouchableOpacity>
      </View>
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  formBody: { gap: 14, paddingBottom: 16 },
  fieldGroup: { gap: 6 },
  label: { ...TYPOGRAPHY.fieldLabel },
  input: { ...DS.input },
  freqRow: { flexDirection: 'row', gap: 10 },
  freqBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 14,
  },
  freqText: { fontSize: 13, fontWeight: '600' },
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
  dateLabelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  datePreviewText: { fontSize: 12, fontWeight: '700' },
  datePresetRow: { flexDirection: 'row', gap: 6 },
  datePresetBtn: { flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: 'center' },
  datePresetText: { fontSize: 11, fontWeight: '700' },
  dateStepperRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepperBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  footerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  deleteBtn: {
    width: 48,
    height: 48,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  saveBtn: { ...DS.primaryBtn },
  saveBtnText: { ...TYPOGRAPHY.primaryBtnText },
});

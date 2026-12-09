import React, { useEffect, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { CoupleTheme } from '../../theme/coupleTheme';
import { DS, TYPOGRAPHY } from '../../theme/designSystem';
import { BottomSheet } from '../common/BottomSheet';

interface Props {
  visible: boolean;
  theme: CoupleTheme;
  partnerName: string;
  onClose: () => void;
  onSave: (
    idea: string,
    extras?: { url?: string; occasion?: string; notes?: string }
  ) => Promise<void>;
}

const OCCASIONS = ['Just Because', 'Birthday', 'Anniversary', 'Next Meetup'];

export const AddGiftModal: React.FC<Props> = ({
  visible,
  theme,
  partnerName,
  onClose,
  onSave,
}) => {
  const [idea, setIdea] = useState('');
  const [url, setUrl] = useState('');
  const [occasion, setOccasion] = useState<string>('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setIdea('');
      setUrl('');
      setOccasion('');
      setNotes('');
      setSaving(false);
    }
  }, [visible]);

  const canSave = idea.trim().length > 0;

  const handleSave = async () => {
    if (!canSave || saving) return;
    setSaving(true);
    try {
      const normalizedUrl = url.trim()
        ? /^https?:\/\//i.test(url.trim())
          ? url.trim()
          : `https://${url.trim()}`
        : undefined;
      await onSave(idea.trim(), {
        url: normalizedUrl,
        occasion: occasion || undefined,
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
      title={`Gift for ${partnerName}`}
      subtitle="Private to you"
      onClose={onClose}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.formBody}
      >
        <View style={styles.fieldGroup}>
          <Text style={[styles.label, { color: theme.textMuted }]}>GIFT IDEA</Text>
          <TextInput
            style={[styles.input, { backgroundColor: theme.surfaceAlt, color: theme.text }]}
            placeholder="e.g. Silver hoops, polaroid film..."
            placeholderTextColor={theme.textMuted}
            value={idea}
            onChangeText={setIdea}
            autoFocus
          />
        </View>

        <View style={styles.fieldGroup}>
          <Text style={[styles.label, { color: theme.textMuted }]}>LINK (OPTIONAL)</Text>
          <TextInput
            style={[styles.input, { backgroundColor: theme.surfaceAlt, color: theme.text }]}
            placeholder="https://..."
            placeholderTextColor={theme.textMuted}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            value={url}
            onChangeText={setUrl}
          />
        </View>

        <View style={styles.fieldGroup}>
          <Text style={[styles.label, { color: theme.textMuted }]}>OCCASION (OPTIONAL)</Text>
          <View style={styles.occGrid}>
            {OCCASIONS.map((occ) => {
              const active = occasion === occ;
              return (
                <TouchableOpacity
                  key={occ}
                  style={[
                    styles.occPill,
                    { backgroundColor: active ? theme.primarySoft : theme.surfaceAlt },
                  ]}
                  onPress={() => setOccasion(active ? '' : occ)}
                >
                  <Text
                    style={[
                      styles.occText,
                      { color: active ? theme.primary : theme.textMuted },
                    ]}
                  >
                    {occ}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <View style={styles.fieldGroup}>
          <Text style={[styles.label, { color: theme.textMuted }]}>NOTES (OPTIONAL)</Text>
          <TextInput
            style={[styles.input, { backgroundColor: theme.surfaceAlt, color: theme.text }]}
            placeholder="Size, color, or price..."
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
          {saving ? 'Saving...' : 'Save Gift'}
        </Text>
      </TouchableOpacity>
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  formBody: { gap: 14, paddingBottom: 16 },
  fieldGroup: { gap: 6 },
  label: { ...TYPOGRAPHY.fieldLabel },
  input: { ...DS.input },
  occGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  occPill: { ...DS.chip },
  occText: { ...TYPOGRAPHY.button },
  saveBtn: { ...DS.primaryBtn },
  saveBtnText: { ...TYPOGRAPHY.primaryBtnText },
});

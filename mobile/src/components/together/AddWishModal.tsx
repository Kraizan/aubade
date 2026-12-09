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
  onSave: (item: { title: string; url?: string; notes?: string }) => Promise<void>;
}

export const AddWishModal: React.FC<Props> = ({
  visible,
  theme,
  partnerName,
  onClose,
  onSave,
}) => {
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setTitle('');
      setUrl('');
      setNotes('');
      setSaving(false);
    }
  }, [visible]);

  const canSave = title.trim().length > 0;

  const handleSave = async () => {
    if (!canSave || saving) return;
    setSaving(true);
    try {
      const normalizedUrl = url.trim()
        ? /^https?:\/\//i.test(url.trim())
          ? url.trim()
          : `https://${url.trim()}`
        : undefined;
      await onSave({
        title: title.trim(),
        url: normalizedUrl,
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
      title="Add to My Wish List"
      subtitle={`Visible to ${partnerName}`}
      onClose={onClose}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.formBody}
      >
        <View style={styles.fieldGroup}>
          <Text style={[styles.label, { color: theme.textMuted }]}>ITEM</Text>
          <TextInput
            style={[styles.input, { backgroundColor: theme.surfaceAlt, color: theme.text }]}
            placeholder="e.g. Linen tote, AirPods case..."
            placeholderTextColor={theme.textMuted}
            value={title}
            onChangeText={setTitle}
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
          <Text style={[styles.label, { color: theme.textMuted }]}>NOTES (OPTIONAL)</Text>
          <TextInput
            style={[styles.input, { backgroundColor: theme.surfaceAlt, color: theme.text }]}
            placeholder="Size, color, shade..."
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
          {saving ? 'Saving...' : 'Add Wish'}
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
  saveBtn: { ...DS.primaryBtn },
  saveBtnText: { ...TYPOGRAPHY.primaryBtnText },
});

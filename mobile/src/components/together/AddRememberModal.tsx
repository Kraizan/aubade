import React, { useEffect, useState } from 'react';
import {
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
  onClose: () => void;
  onSave: (text: string, label?: string) => Promise<void>;
}

export const AddRememberModal: React.FC<Props> = ({
  visible,
  theme,
  onClose,
  onSave,
}) => {
  const [label, setLabel] = useState('');
  const [value, setValue] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setLabel('');
      setValue('');
      setSaving(false);
    }
  }, [visible]);

  const canSave = value.trim().length > 0;

  const handleSave = async () => {
    if (!canSave || saving) return;
    setSaving(true);
    try {
      await onSave(value.trim(), label.trim() || undefined);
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
      title="Remember"
      onClose={onClose}
    >
      <View style={styles.formBody}>
        <View style={styles.fieldGroup}>
          <Text style={[styles.label, { color: theme.textMuted }]}>DETAIL</Text>
          <TextInput
            style={[styles.input, { backgroundColor: theme.surfaceAlt, color: theme.text }]}
            placeholder="e.g. Size 6.5, Iced oat latte..."
            placeholderTextColor={theme.textMuted}
            value={value}
            onChangeText={setValue}
            autoFocus
          />
        </View>

        <View style={styles.fieldGroup}>
          <Text style={[styles.label, { color: theme.textMuted }]}>LABEL (OPTIONAL)</Text>
          <TextInput
            style={[styles.input, { backgroundColor: theme.surfaceAlt, color: theme.text }]}
            placeholder="e.g. Shoe Size, Coffee, Allergy"
            placeholderTextColor={theme.textMuted}
            value={label}
            onChangeText={setLabel}
            returnKeyType="done"
            onSubmitEditing={handleSave}
          />
        </View>

        <TouchableOpacity
          style={[
            styles.saveBtn,
            { backgroundColor: theme.primary, opacity: canSave && !saving ? 1 : 0.45 },
          ]}
          disabled={!canSave || saving}
          onPress={handleSave}
        >
          <Text style={[styles.saveBtnText, { color: theme.primaryText }]}>
            {saving ? 'Saving...' : 'Save'}
          </Text>
        </TouchableOpacity>
      </View>
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  formBody: { gap: 14 },
  fieldGroup: { gap: 6 },
  label: { ...TYPOGRAPHY.fieldLabel },
  input: { ...DS.input },
  saveBtn: { ...DS.primaryBtn, marginTop: 4 },
  saveBtnText: { ...TYPOGRAPHY.primaryBtnText },
});

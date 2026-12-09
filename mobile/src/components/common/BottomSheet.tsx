import React from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CoupleTheme } from '../../theme/coupleTheme';
import { DS, DS_RADII, TYPOGRAPHY } from '../../theme/designSystem';

interface Props {
  visible: boolean;
  theme: CoupleTheme;
  title: string;
  subtitle?: string;
  onClose: () => void;
  maxHeight?: `${number}%`;
  children: React.ReactNode;
}

export const BottomSheet: React.FC<Props> = ({
  visible,
  theme,
  title,
  subtitle,
  onClose,
  maxHeight = '86%',
  children,
}) => {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View style={[styles.sheet, { backgroundColor: theme.surface, maxHeight }]}>
          <View style={styles.handleWrap}>
            <View style={[styles.handle, { backgroundColor: theme.divider }]} />
          </View>

          <View style={styles.headerRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: theme.text }]}>{title}</Text>
              {subtitle ? (
                <Text style={[styles.subtitle, { color: theme.textMuted }]}>
                  {subtitle}
                </Text>
              ) : null}
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={[styles.closeBtn, { backgroundColor: theme.surfaceAlt }]}
            >
              <Ionicons name="close" size={18} color={theme.text} />
            </TouchableOpacity>
          </View>

          {children}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  sheet: {
    borderTopLeftRadius: DS_RADII.sheet,
    borderTopRightRadius: DS_RADII.sheet,
    paddingHorizontal: 20,
    paddingBottom: 28,
  },
  handleWrap: { alignItems: 'center', paddingTop: 10, paddingBottom: 6 },
  handle: { width: 38, height: 4, borderRadius: 2 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },
  title: { ...TYPOGRAPHY.modalTitle },
  subtitle: { ...TYPOGRAPHY.sectionSub },
  closeBtn: { ...DS.iconBtn },
});

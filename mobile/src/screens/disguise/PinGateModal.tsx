import React, { useState } from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { useApp } from '../../context/AppContext';

interface PinGateModalProps {
  visible: boolean;
  onClose: () => void;
}

export const PinGateModal: React.FC<PinGateModalProps> = ({
  visible,
  onClose,
}) => {
  const { profile, verifyPin, tryBiometricUnlock } = useApp();
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);
  const bioAllowed = profile?.biometricsEnabled !== false;

  const handleDigit = async (digit: string) => {
    if (pin.length >= 4) return;
    Haptics.selectionAsync().catch(() => {});
    const next = pin + digit;
    setPin(next);
    setError(false);

    if (next.length === 4) {
      const result = await verifyPin(next);
      if (result === 'invalid') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(
          () => {}
        );
        setError(true);
        setTimeout(() => setPin(''), 250);
      } else {
        setPin('');
        onClose();
      }
    }
  };

  const handleBackspace = () => {
    setPin((p) => p.slice(0, -1));
    setError(false);
  };

  const handleBio = async () => {
    const ok = await tryBiometricUnlock();
    if (ok) {
      setPin('');
      onClose();
    }
  };

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', bioAllowed ? 'Bio' : '', '0', '⌫'];

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <Text style={styles.title}>Preferences PIN</Text>
          <Text style={styles.subtitle}>Enter 4-digit code</Text>

          <View style={styles.dotsRow}>
            {[0, 1, 2, 3].map((i) => (
              <View
                key={i}
                style={[
                  styles.dot,
                  pin.length > i && styles.dotFilled,
                  error && styles.dotError,
                ]}
              />
            ))}
          </View>

          <View style={styles.grid}>
            {keys.map((k, idx) => (
              <TouchableOpacity
                key={k || `empty-${idx}`}
                style={[styles.keyBtn, !k && { backgroundColor: 'transparent' }]}
                disabled={!k}
                onPress={() => {
                  if (k === '⌫') handleBackspace();
                  else if (k === 'Bio') handleBio();
                  else if (k) handleDigit(k);
                }}
              >
                <Text style={styles.keyText}>{k}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity
            style={styles.cancelBtn}
            onPress={() => {
              setPin('');
              setError(false);
              onClose();
            }}
          >
            <Text style={styles.cancelText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  sheet: {
    width: '100%',
    maxWidth: 320,
    backgroundColor: '#1A1A18',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 20,
    alignItems: 'center',
  },
  title: { color: '#F2F0EC', fontSize: 18, fontWeight: '600' },
  subtitle: { color: '#8E8A82', fontSize: 13, marginTop: 4 },
  dotsRow: { flexDirection: 'row', gap: 16, marginVertical: 20 },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#6E6A63',
  },
  dotFilled: { backgroundColor: '#7DA4E0', borderColor: '#7DA4E0' },
  dotError: { backgroundColor: '#E88D8D', borderColor: '#E88D8D' },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    width: '100%',
    rowGap: 8,
  },
  keyBtn: {
    width: '31%',
    aspectRatio: 1.4,
    backgroundColor: '#242421',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  keyText: { color: '#F2F0EC', fontSize: 18, fontWeight: '600', fontVariant: ['tabular-nums'] },
  cancelBtn: { marginTop: 16, paddingVertical: 8, paddingHorizontal: 16 },
  cancelText: { color: '#8E8A82', fontSize: 14, fontWeight: '500' },
});

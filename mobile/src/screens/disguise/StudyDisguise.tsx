import React, { useEffect, useRef, useState } from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { PinGateModal } from './PinGateModal';

const STORAGE_SESSIONS = 'aubade_study_sessions_v1';

export const StudyDisguise: React.FC = () => {
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [sessions, setSessions] = useState(3);
  const [showPin, setShowPin] = useState(false);

  const tapCountRef = useRef(0);
  const lastTapRef = useRef(0);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_SESSIONS).then((v) => {
      if (v) setSessions(Number(v));
    });
  }, []);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          setSessions((s) => {
            const next = s + 1;
            AsyncStorage.setItem(STORAGE_SESSIONS, String(next)).catch(() => {});
            return next;
          });
          return 25 * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running]);

  const handleSecretTap = () => {
    const now = Date.now();
    tapCountRef.current = now - lastTapRef.current < 1200 ? tapCountRef.current + 1 : 1;
    lastTapRef.current = now;
    if (tapCountRef.current >= 3) {
      tapCountRef.current = 0;
      setShowPin(true);
    }
  };

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.container}>
        <Text style={styles.title}>Focus Timer</Text>
        <Text style={styles.subtitle}>Pomodoro Study Tracker</Text>

        <View style={styles.timerRing}>
          <Text style={styles.timerText}>
            {mins}:{secs}
          </Text>
          <Text style={styles.modeTag}>DEEP FOCUS</Text>
        </View>

        <View style={styles.btnRow}>
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={() => setRunning((r) => !r)}
          >
            <Text style={styles.primaryText}>{running ? 'Pause' : 'Start Focus'}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={() => {
              setRunning(false);
              setSecondsLeft(25 * 60);
            }}
          >
            <Text style={styles.secondaryText}>Reset</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          activeOpacity={0.85}
          style={styles.statsCard}
          onPress={handleSecretTap}
        >
          <Text style={styles.statsLabel}>COMPLETED SESSIONS</Text>
          <Text style={styles.statsVal}>{sessions} · {sessions * 25} mins</Text>
        </TouchableOpacity>
      </View>

      <PinGateModal visible={showPin} onClose={() => setShowPin(false)} />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F8FAFC' },
  container: {
    flex: 1,
    padding: 24,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
  },
  title: { fontSize: 26, fontWeight: '600', color: '#0F172A' },
  subtitle: { fontSize: 14, color: '#64748B' },
  timerRing: {
    width: 216,
    height: 216,
    borderRadius: 108,
    borderWidth: 6,
    borderColor: '#0284C7',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    marginVertical: 12,
  },
  timerText: { fontSize: 44, fontWeight: '600', color: '#0F172A', fontVariant: ['tabular-nums'] },
  modeTag: { fontSize: 12, fontWeight: '500', color: '#0284C7' },
  btnRow: { flexDirection: 'row', gap: 12 },
  primaryBtn: {
    backgroundColor: '#0284C7',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  primaryText: { color: '#FFFFFF', fontWeight: '600', fontSize: 15 },
  secondaryBtn: {
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
  },
  secondaryText: { color: '#334155', fontWeight: '600', fontSize: 15 },
  statsCard: {
    marginTop: 16,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 24,
    paddingVertical: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
  },
  statsLabel: { fontSize: 12, fontWeight: '500', color: '#64748B' },
  statsVal: { fontSize: 18, fontWeight: '600', color: '#0F172A', marginTop: 4, fontVariant: ['tabular-nums'] },
});

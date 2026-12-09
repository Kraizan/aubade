import React, { useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  generatePartnerCode,
  generateRecoveryPhrase,
  useApp,
} from '../context/AppContext';
import { DisguiseTheme, RolePreset } from '../types/app';

export const OnboardingScreen: React.FC = () => {
  const { completeOnboarding } = useApp();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [myName, setMyName] = useState('');
  const [partnerName, setPartnerName] = useState('');
  const [rolePreset, setRolePreset] = useState<RolePreset>('boy');
  const [stealthEnabled, setStealthEnabled] = useState(false);
  const [disguiseTheme, setDisguiseTheme] = useState<DisguiseTheme>('puzzle');
  const [realPin, setRealPin] = useState('');
  const [decoyPin, setDecoyPin] = useState('');
  const [pinError, setPinError] = useState('');
  const [pairMode, setPairMode] = useState<'create' | 'join'>('create');
  const [enteredCode, setEnteredCode] = useState('');
  const [pairError, setPairError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const generatedCode = useMemo(() => generatePartnerCode(), []);
  const recoveryPhrase = useMemo(() => generateRecoveryPhrase(), []);

  const handleStep3Next = () => {
    if (!stealthEnabled) {
      setPinError('');
      setStep(4);
      return;
    }
    if (realPin.length !== 4 || !/^\d{4}$/.test(realPin)) {
      setPinError('Real PIN must be 4 digits.');
      return;
    }
    if (decoyPin.length !== 4 || !/^\d{4}$/.test(decoyPin)) {
      setPinError('Decoy PIN must be 4 digits.');
      return;
    }
    if (realPin === decoyPin) {
      setPinError('Decoy PIN must be different from your Real PIN.');
      return;
    }
    setPinError('');
    setStep(4);
  };

  const handleFinish = async () => {
    if (pairMode === 'join' && enteredCode.trim().length !== 6) {
      setPairError('Enter the 6-character code from your partner.');
      return;
    }
    setPairError('');
    setSubmitting(true);
    const code =
      pairMode === 'create'
        ? generatedCode
        : enteredCode.trim().toUpperCase();
    try {
      await completeOnboarding({
        myName: myName || 'You',
        partnerName: partnerName || (rolePreset === 'boy' ? 'Her' : 'Him'),
        rolePreset,
        stealthEnabled,
        disguiseTheme,
        realPin,
        decoyPin,
        partnerCode: code,
        isPaired: false,
        pairMode,
        recoveryPhrase,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.root}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.progressRow}>
          {[1, 2, 3, 4].map((n) => (
            <View
              key={n}
              style={[styles.progressDot, step >= n && styles.progressDotActive]}
            />
          ))}
        </View>

        {step === 1 && (
          <View style={styles.card}>
            <Text style={styles.kicker}>AUBADE · PRIVATE SETUP</Text>
            <Text style={styles.title}>Your sanctuary for two</Text>
            <Text style={styles.subtitle}>
              This setup runs once. Your space is end-to-end encrypted for just
              the two of you.
            </Text>

            <Text style={styles.label}>Your name (shown only inside)</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., Aarav"
              placeholderTextColor="#8E8A82"
              value={myName}
              onChangeText={setMyName}
            />

            <Text style={styles.label}>Partner&apos;s name</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., Meera"
              placeholderTextColor="#8E8A82"
              value={partnerName}
              onChangeText={setPartnerName}
            />

            <Text style={styles.label}>Choose your home UI focus</Text>
            <View style={styles.rowGap}>
              <TouchableOpacity
                style={[
                  styles.optionCard,
                  rolePreset === 'boy' && styles.optionCardSelected,
                ]}
                onPress={() => setRolePreset('boy')}
              >
                <Text style={styles.optionTitle}>Boy · Look Out For Her</Text>
                <Text style={styles.optionDesc}>
                  Highlights her mood, comfort tips, dates &amp; secret gift
                  radar upfront.
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.optionCard,
                  rolePreset === 'girl' && styles.optionCardSelected,
                ]}
                onPress={() => setRolePreset('girl')}
              >
                <Text style={styles.optionTitle}>
                  Girl · Remember &amp; Feel Close
                </Text>
                <Text style={styles.optionDesc}>
                  Highlights meetup countdown, 1-tap mood/hint drops, his cheat
                  sheet &amp; memories.
                </Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity style={styles.primaryBtn} onPress={() => setStep(2)}>
              <Text style={styles.primaryBtnText}>Continue</Text>
            </TouchableOpacity>
          </View>
        )}

        {step === 2 && (
          <View style={styles.card}>
            <Text style={styles.kicker}>STEP 2 OF 4 · PRIVACY MODE (OPTIONAL)</Text>
            <Text style={styles.title}>Choose how Aubade opens</Text>
            <Text style={styles.subtitle}>
              Open straight into your couple space, or hide behind a working
              cover app. You can change this anytime in Settings.
            </Text>

            <TouchableOpacity
              style={[
                styles.optionCard,
                !stealthEnabled && styles.optionCardSelected,
              ]}
              onPress={() => setStealthEnabled(false)}
            >
              <Text style={styles.optionTitle}>Standard · Open Directly</Text>
              <Text style={styles.optionDesc}>
                Opens straight into Aubade. Best when your phone is already
                private.
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.optionCard,
                stealthEnabled && styles.optionCardSelected,
              ]}
              onPress={() => setStealthEnabled(true)}
            >
              <Text style={styles.optionTitle}>
                Stealth · Disguise + Dual PIN
              </Text>
              <Text style={styles.optionDesc}>
                Opens into a working cover app. Unlock with a secret tap + PIN.
              </Text>
            </TouchableOpacity>

            {stealthEnabled && (
              <>
                <Text style={styles.label}>Pick your cover app</Text>
                {(
                  [
                    {
                      id: 'puzzle',
                      title: '2048 Puzzle Game',
                      desc: 'Playable tile game with saved high scores. Tap BEST 3× to unlock.',
                    },
                    {
                      id: 'study',
                      title: 'Pomodoro Study Timer',
                      desc: 'Working 25m focus timer & session log. Tap SESSIONS 3× to unlock.',
                    },
                    {
                      id: 'notes',
                      title: 'Minimal Notes',
                      desc: 'Plain class & todo notepad. Tap "Notes" header 3× to unlock.',
                    },
                  ] as const
                ).map((item) => (
                  <TouchableOpacity
                    key={item.id}
                    style={[
                      styles.optionCard,
                      disguiseTheme === item.id && styles.optionCardSelected,
                    ]}
                    onPress={() => setDisguiseTheme(item.id)}
                  >
                    <Text style={styles.optionTitle}>{item.title}</Text>
                    <Text style={styles.optionDesc}>{item.desc}</Text>
                  </TouchableOpacity>
                ))}
              </>
            )}

            <View style={styles.btnRow}>
              <TouchableOpacity style={styles.ghostBtn} onPress={() => setStep(1)}>
                <Text style={styles.ghostBtnText}>Back</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.primaryBtn, { flex: 1 }]}
                onPress={() => setStep(3)}
              >
                <Text style={styles.primaryBtnText}>Continue</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {step === 3 && (
          <View style={styles.card}>
            <Text style={styles.kicker}>
              {stealthEnabled
                ? 'STEP 3 OF 4 · DUAL PIN & RECOVERY'
                : 'STEP 3 OF 4 · E2EE RECOVERY KEY'}
            </Text>
            <Text style={styles.title}>
              {stealthEnabled ? 'Lock & Decoy PIN' : 'Save your recovery phrase'}
            </Text>
            <Text style={styles.subtitle}>
              {stealthEnabled
                ? 'Real PIN opens your private sanctuary. Decoy PIN opens an innocent stats screen if anyone forces you to unlock.'
                : 'Your chats and photos are end-to-end encrypted. Keep this 12-word phrase offline in case you switch phones.'}
            </Text>

            {stealthEnabled && (
              <>
                <Text style={styles.label}>Real 4-digit PIN (opens couple space)</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="number-pad"
                  maxLength={4}
                  secureTextEntry
                  placeholder="e.g., 2580"
                  placeholderTextColor="#8E8A82"
                  value={realPin}
                  onChangeText={setRealPin}
                />

                <Text style={styles.label}>Decoy 4-digit PIN (opens innocent screen)</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="number-pad"
                  maxLength={4}
                  secureTextEntry
                  placeholder="e.g., 1111"
                  placeholderTextColor="#8E8A82"
                  value={decoyPin}
                  onChangeText={setDecoyPin}
                />

                {pinError ? <Text style={styles.errorText}>{pinError}</Text> : null}
              </>
            )}

            <View style={styles.phraseBox}>
              <Text style={styles.phraseTitle}>
                12-Word E2EE Recovery Passphrase (save offline)
              </Text>
              <Text style={styles.phraseWords}>{recoveryPhrase.join(' · ')}</Text>
            </View>

            <View style={styles.btnRow}>
              <TouchableOpacity style={styles.ghostBtn} onPress={() => setStep(2)}>
                <Text style={styles.ghostBtnText}>Back</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.primaryBtn, { flex: 1 }]}
                onPress={handleStep3Next}
              >
                <Text style={styles.primaryBtnText}>Continue</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {step === 4 && (
          <View style={styles.card}>
            <Text style={styles.kicker}>STEP 4 OF 4 · 2-PERSON PAIRING</Text>
            <Text style={styles.title}>Connect once with partner code</Text>
            <Text style={styles.subtitle}>
              Strictly 2 people. Pairing exchanges E2EE keys on-device so no one
              else—not even our server—can read your space.
            </Text>

            <View style={styles.segmentRow}>
              <TouchableOpacity
                style={[
                  styles.segmentBtn,
                  pairMode === 'create' && styles.segmentBtnActive,
                ]}
                onPress={() => setPairMode('create')}
              >
                <Text style={styles.segmentText}>Generate Code</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.segmentBtn,
                  pairMode === 'join' && styles.segmentBtnActive,
                ]}
                onPress={() => setPairMode('join')}
              >
                <Text style={styles.segmentText}>Enter Partner Code</Text>
              </TouchableOpacity>
            </View>

            {pairMode === 'create' ? (
              <View style={styles.codeBox}>
                <Text style={styles.codeLabel}>Share this one-time code:</Text>
                <Text style={styles.codeValue}>{generatedCode}</Text>
                <Text style={styles.codeHint}>
                  {stealthEnabled
                    ? 'While waiting for your partner, the app stays disguised on the outside.'
                    : "You'll wait on the pairing screen until your partner enters this code."}
                </Text>
              </View>
            ) : (
              <View>
                <Text style={styles.label}>Enter 6-character partner code</Text>
                <TextInput
                  style={[styles.input, styles.codeInput]}
                  autoCapitalize="characters"
                  maxLength={6}
                  placeholder="ABC123"
                  placeholderTextColor="#8E8A82"
                  value={enteredCode}
                  onChangeText={(t) => {
                    setEnteredCode(t);
                    if (pairError) setPairError('');
                  }}
                />
                {pairError ? <Text style={styles.errorText}>{pairError}</Text> : null}
              </View>
            )}

            <View style={styles.btnRow}>
              <TouchableOpacity
                style={styles.ghostBtn}
                onPress={() => setStep(3)}
                disabled={submitting}
              >
                <Text style={styles.ghostBtnText}>Back</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.primaryBtn, { flex: 1 }]}
                onPress={handleFinish}
                disabled={submitting}
              >
                <Text style={styles.primaryBtnText}>
                  {submitting
                    ? 'Connecting...'
                    : stealthEnabled
                      ? 'Seal Into Disguise'
                      : 'Finish Setup'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#111110' },
  scroll: { padding: 20, paddingBottom: 40 },
  progressRow: { flexDirection: 'row', gap: 8, marginBottom: 20 },
  progressDot: {
    flex: 1,
    height: 4,
    borderRadius: 4,
    backgroundColor: '#242421',
  },
  progressDotActive: { backgroundColor: '#E57A96' },
  card: {
    backgroundColor: '#1A1A18',
    borderRadius: 16,
    padding: 20,
    gap: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  kicker: {
    color: '#E57A96',
    fontSize: 12,
    fontWeight: '600',
  },
  title: { color: '#F2F0EC', fontSize: 22, fontWeight: '600' },
  subtitle: { color: '#8E8A82', fontSize: 14, lineHeight: 20 },
  label: { color: '#F2F0EC', fontSize: 13, fontWeight: '500', marginTop: 4 },
  input: {
    backgroundColor: '#242421',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: '#F2F0EC',
    fontSize: 15,
  },
  codeInput: {
    letterSpacing: 4,
    textAlign: 'center',
    fontSize: 20,
    fontWeight: '600',
  },
  rowGap: { gap: 10 },
  optionCard: {
    backgroundColor: '#242421',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 12,
    padding: 16,
    gap: 4,
  },
  optionCardSelected: {
    borderColor: '#E57A96',
    backgroundColor: '#352128',
  },
  optionTitle: { color: '#F2F0EC', fontSize: 15, fontWeight: '600' },
  optionDesc: { color: '#8E8A82', fontSize: 13, lineHeight: 18 },
  primaryBtn: {
    backgroundColor: '#E57A96',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 8,
  },
  primaryBtnText: { color: '#111110', fontSize: 15, fontWeight: '600' },
  ghostBtn: {
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 18,
    alignItems: 'center',
    marginTop: 8,
  },
  ghostBtnText: { color: '#F2F0EC', fontSize: 15, fontWeight: '500' },
  btnRow: { flexDirection: 'row', gap: 12 },
  errorText: { color: '#E88D8D', fontSize: 13, fontWeight: '500' },
  phraseBox: {
    backgroundColor: '#111110',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    gap: 6,
  },
  phraseTitle: { color: '#D4A857', fontSize: 12, fontWeight: '600' },
  phraseWords: { color: '#F2F0EC', fontSize: 13, lineHeight: 20 },
  segmentRow: { flexDirection: 'row', gap: 8 },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#242421',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  segmentBtnActive: { backgroundColor: '#352128', borderColor: '#E57A96' },
  segmentText: { color: '#F2F0EC', fontSize: 13, fontWeight: '500' },
  codeBox: {
    backgroundColor: '#111110',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  codeLabel: { color: '#8E8A82', fontSize: 13 },
  codeValue: {
    color: '#E57A96',
    fontSize: 28,
    fontWeight: '600',
    letterSpacing: 4,
  },
  codeHint: { color: '#8E8A82', fontSize: 12, textAlign: 'center' },
});

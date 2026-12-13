import React, { useRef, useState } from 'react';
import {
  ActivityIndicator, Keyboard, StyleSheet, Switch, Text, TextInput,
  TouchableOpacity, useColorScheme, View,
} from 'react-native';
import { PairingPage } from '../components/onboarding/PairingPage';
import { generatePartnerCode, generateRecoveryPhrase, useApp } from '../context/AppContext';
import { getCoupleTheme } from '../theme/coupleTheme';
import { DS, DS_RADII, SPACING, TYPOGRAPHY } from '../theme/designSystem';
import type { DisguiseTheme } from '../types/app';

const covers = {
  puzzle: ['2048', 'BEST'],
  notes: ['Notes', 'Notes'],
  study: ['Study', 'COMPLETED SESSIONS'],
} as const;

export function OnboardingScreen() {
  const { completeOnboarding } = useApp();
  const theme = getCoupleTheme('girl', useColorScheme() === 'dark' ? 'dark' : 'light');
  const [myName, setMyName] = useState('');
  const [partnerName, setPartnerName] = useState('');
  const [joining, setJoining] = useState(false);
  const [code, setCode] = useState('');
  const [stealth, setStealth] = useState(false);
  const [cover, setCover] = useState<DisguiseTheme>('puzzle');
  const [pin, setPin] = useState('');
  const [decoy, setDecoy] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const partnerField = useRef<React.ComponentRef<typeof TextInput>>(null);
  const codeField = useRef<React.ComponentRef<typeof TextInput>>(null);
  const pinField = useRef<React.ComponentRef<typeof TextInput>>(null);
  const decoyField = useRef<React.ComponentRef<typeof TextInput>>(null);

  async function submit() {
    if (pending.current) return;
    if (joining && !/^[A-HJ-NP-Z2-9]{6}$/.test(code)) {
      setError('Check the six characters. Invite codes never use I, O, 0 or 1.');
      codeField.current?.focus();
      return;
    }
    if (stealth && (pin.length !== 4 || decoy.length !== 4 || pin === decoy)) {
      setError('Choose two different four-digit PINs.');
      (pin.length !== 4 ? pinField : decoyField).current?.focus();
      return;
    }
    Keyboard.dismiss();
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      await completeOnboarding({
        myName, partnerName, rolePreset: theme.role, themeMode: theme.isDark ? 'dark' : 'light',
        stealthEnabled: stealth, disguiseTheme: cover,
        realPin: stealth ? pin : '', decoyPin: stealth ? decoy : '',
        pairMode: joining ? 'join' : 'create',
        partnerCode: joining ? code : generatePartnerCode(),
        recoveryPhrase: generateRecoveryPhrase(),
      });
    } catch {
      setError(joining
        ? 'Couldn’t join. Check your connection and ask for a fresh code if yours expired or was used.'
        : 'Couldn’t create an invite. Check your connection and try again.');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  const field = {
    editable: !busy, autoCorrect: false, placeholderTextColor: theme.textMuted,
    style: [styles.input, { backgroundColor: theme.surface, color: theme.text, borderColor: theme.borderHighlight }],
    onChange: () => setError(''),
  };
  const label = [TYPOGRAPHY.body, { color: theme.text }];
  const next = () => stealth ? pinField.current?.focus() : Keyboard.dismiss();

  return (
    <PairingPage theme={theme} myName={myName} partnerName={partnerName}
      title="Just you two."
      hint={joining ? 'Enter the code your partner sent you.' : 'Invite your partner to a private chat and shared photo album.'}>
      <View style={[styles.options, { backgroundColor: theme.surfaceAlt }]}>
        {['Invite partner', 'I have a code'].map((text, i) => {
          const selected = joining === (i === 1);
          return (
            <TouchableOpacity key={text} accessibilityRole="radio" accessibilityState={{ checked: selected }}
              style={[styles.option, selected && { backgroundColor: theme.surface }]} disabled={busy}
              onPress={() => { setJoining(i === 1); setError(''); }}>
              <Text style={[TYPOGRAPHY.button, { color: selected ? theme.primary : theme.text }]}>{text}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
      <View style={styles.group}>
        <Text style={label}>Nicknames (optional)</Text>
        <View style={styles.row}>
          <TextInput {...field} accessibilityLabel="Your nickname" placeholder="You" maxLength={32}
            value={myName} onChangeText={setMyName} returnKeyType="next"
            onSubmitEditing={() => partnerField.current?.focus()} />
          <TextInput {...field} ref={partnerField} accessibilityLabel="Partner’s nickname" placeholder="Partner"
            maxLength={32} value={partnerName} onChangeText={setPartnerName}
            returnKeyType={joining || stealth ? 'next' : 'done'}
            onSubmitEditing={() => joining ? codeField.current?.focus() : next()} />
        </View>
      </View>
      {joining && (
        <View style={styles.group}>
          <Text style={label}>Invite code</Text>
          <TextInput {...field} ref={codeField} accessibilityLabel="Six-character invite code"
            style={[field.style, styles.code]} value={code} placeholder="ABC 234"
            autoCapitalize="characters" onSubmitEditing={next}
            onChangeText={text => setCode(text.replace(/[\s-]/g, '').toUpperCase())} />
        </View>
      )}
      <View style={styles.row}>
        <View style={styles.flex}>
          <Text style={label}>Disguise Aubade</Text>
          <Text style={[TYPOGRAPHY.caption, { color: theme.textMuted }]}>
            {stealth ? `The cover opens next. Tap ${covers[cover][1]} three times to unlock.` : 'Show a cover app and require a PIN.'}
          </Text>
        </View>
        <Switch accessibilityLabel="Disguise Aubade" disabled={busy} value={stealth}
          trackColor={{ true: theme.primary, false: theme.textMuted }}
          onValueChange={value => { setStealth(value); setError(''); }} />
      </View>
      {stealth && (
        <View style={styles.group}>
          <View style={styles.row}>
            {(Object.keys(covers) as DisguiseTheme[]).map(id => (
              <TouchableOpacity key={id} disabled={busy} accessibilityRole="radio"
                accessibilityState={{ checked: id === cover }} onPress={() => setCover(id)}
                style={[styles.option, { backgroundColor: id === cover ? theme.primarySoft : theme.surface }]}>
                <Text style={[TYPOGRAPHY.button, { color: id === cover ? theme.primary : theme.text }]}>
                  {covers[id][0]}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={label}>Your PIN opens Aubade. The decoy opens a stats screen. Use four digits each.</Text>
          <View style={styles.row}>
            <TextInput {...field} ref={pinField} accessibilityLabel="Your PIN" placeholder="Your PIN"
              secureTextEntry keyboardType="number-pad" maxLength={4} value={pin}
              onChangeText={text => setPin(text.replace(/\D/g, ''))} onSubmitEditing={() => decoyField.current?.focus()} />
            <TextInput {...field} ref={decoyField} accessibilityLabel="Decoy PIN" placeholder="Decoy PIN"
              secureTextEntry keyboardType="number-pad" maxLength={4} value={decoy}
              onChangeText={text => setDecoy(text.replace(/\D/g, ''))} />
          </View>
        </View>
      )}
      {!!error && <Text accessibilityRole="alert" accessibilityLiveRegion="polite"
        style={[TYPOGRAPHY.body, { color: theme.dangerText }]}>{error}</Text>}
      <TouchableOpacity accessibilityRole="button" accessibilityState={{ busy, disabled: busy }}
        disabled={busy} onPress={submit} style={[DS.primaryBtn, styles.row, { backgroundColor: theme.primary }]}>
        {busy && <ActivityIndicator color={theme.primaryText} />}
        <Text style={[TYPOGRAPHY.primaryBtnText, { color: theme.primaryText }]}>
          {busy ? 'Connecting…' : joining ? 'Join my partner' : 'Get invite code'}
        </Text>
      </TouchableOpacity>
    </PairingPage>
  );
}

const styles = StyleSheet.create({
  group: { gap: SPACING.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  flex: { flex: 1, gap: 3 },
  input: { ...DS.input, flexGrow: 1, flexBasis: 0, minWidth: 0, minHeight: 50, fontSize: 16, borderWidth: 1 },
  code: { flexBasis: 'auto', textAlign: 'center', fontSize: 21, letterSpacing: 5 },
  options: { flexDirection: 'row', padding: 4, borderRadius: DS_RADII.card },
  option: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 48, borderRadius: DS_RADII.md },
});

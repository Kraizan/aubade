import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Share, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { RecoveryPhrase } from '../components/common/RecoveryPhrase';
import { PairingPage } from '../components/onboarding/PairingPage';
import { useApp } from '../context/AppContext';
import { getCoupleTheme } from '../theme/coupleTheme';
import { DS, SPACING, TYPOGRAPHY } from '../theme/designSystem';

export function WaitingForPartnerScreen() {
  const { profile, checkPairingStatus, lockToDisguise, restartOnboarding } = useApp();
  const [confirm, setConfirm] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [offline, setOffline] = useState(false);
  const [shareError, setShareError] = useState(false);
  const [resetError, setResetError] = useState(false);
  const checking = useRef<Promise<boolean> | null>(null);
  const connected = Boolean(profile?.roomId && profile.userId);

  useEffect(() => {
    if (!connected || confirm || resetting) return;
    let active = true;
    async function check() {
      if (!active || checking.current || AppState.currentState !== 'active') return;
      try {
        checking.current = checkPairingStatus();
        await checking.current;
        if (active) setOffline(false);
      } catch {
        if (active) setOffline(true);
      } finally {
        checking.current = null;
      }
    }
    void check();
    const timer = setInterval(check, 4000);
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') void check();
    });
    return () => {
      active = false;
      sub.remove();
      clearInterval(timer);
    };
  }, [checkPairingStatus, confirm, connected, resetting]);

  if (!profile) return null;
  const theme = getCoupleTheme(profile.rolePreset, profile.themeMode);
  const joining = profile.pairMode === 'join';
  const code = profile.partnerCode;
  const link = [TYPOGRAPHY.button, { color: theme.primary }];

  return (
    <PairingPage theme={theme} myName={profile.myName} partnerName={profile.partnerName}
      title={!connected ? 'Invite unavailable' : joining ? 'Code accepted.' : 'Your invite code'}
      hint={!connected ? 'This invite wasn’t registered. Start over with an internet connection.'
        : joining ? 'Ask your partner to open Aubade. You’ll be in as soon as both phones connect.'
        : 'Send this code only to your partner. It’s good for 24 hours. Keep Aubade open while they join.'}>
      {connected && !joining && (
        <>
          <Text selectable accessibilityLabel={`Invite code: ${code.split('').join(' ')}`}
            style={[styles.code, { color: theme.text }]}>{code}</Text>
          <TouchableOpacity accessibilityRole="button" style={[DS.primaryBtn, { backgroundColor: theme.primary }]}
            onPress={async () => {
              setShareError(false);
              try {
                await Share.share({ message: `Open Aubade, choose “I have a code” and enter ${code}` });
              } catch {
                setShareError(true);
              }
            }}>
            <Text style={[TYPOGRAPHY.primaryBtnText, { color: theme.primaryText }]}>Share invite code</Text>
          </TouchableOpacity>
          {shareError && <Text accessibilityRole="alert" style={{ color: theme.dangerText }}>
            Sharing didn’t open. Select the code above to copy it.
          </Text>}
        </>
      )}
      {connected && (
        <>
          <View style={styles.status}>
            <ActivityIndicator color={theme.primary} />
            <Text accessibilityLiveRegion="polite" style={[TYPOGRAPHY.body, { color: theme.textMuted }]}>
              {offline ? 'Connection lost. Retrying…' : joining ? 'Connecting both phones…' : 'Waiting for your partner…'}
            </Text>
          </View>
          <RecoveryPhrase theme={theme} words={profile.recoveryPhrase} />
        </>
      )}
      {profile.stealthEnabled && (
        <TouchableOpacity accessibilityRole="button" style={styles.action} onPress={lockToDisguise}>
          <Text style={link}>Back to cover</Text>
        </TouchableOpacity>
      )}
      <TouchableOpacity accessibilityRole="button" style={styles.action} disabled={resetting}
        onPress={() => setConfirm(true)}>
        <Text style={link}>{resetting ? 'Resetting…' : 'Start over'}</Text>
      </TouchableOpacity>
      {resetError && <Text accessibilityRole="alert" style={{ color: theme.dangerText }}>Couldn’t reset. Try again.</Text>}
      <ConfirmDialog visible={confirm} theme={theme} title="Start over?" destructive
        message="This clears your setup on this phone. You’ll need a new invite to connect."
        confirmLabel="Start over" onCancel={() => setConfirm(false)}
        onConfirm={async () => {
          setResetting(true);
          setConfirm(false);
          try {
            // A poll may already be saving the paired profile. Never erase it.
            if (await checking.current?.catch(() => false)) return;
            await restartOnboarding();
          } catch {
            setResetError(true);
            setResetting(false);
          }
        }} />
    </PairingPage>
  );
}

const styles = StyleSheet.create({
  code: { ...TYPOGRAPHY.numeric, fontSize: 34, fontWeight: '600', letterSpacing: 5, textAlign: 'center' },
  status: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: SPACING.sm },
  action: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
});

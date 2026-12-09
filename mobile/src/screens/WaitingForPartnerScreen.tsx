import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useApp } from '../context/AppContext';

export const WaitingForPartnerScreen: React.FC = () => {
  const { profile, checkPairingStatus, lockToDisguise, unpairAndWipe } = useApp();
  const [checking, setChecking] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const code = profile?.partnerCode ?? '';

  useEffect(() => {
    let active = true;
    const poll = async () => {
      if (!active) return;
      await checkPairingStatus();
    };
    poll();
    const timer = setInterval(poll, 4000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [checkPairingStatus]);

  const handleCheckNow = async () => {
    setChecking(true);
    setStatusNote(null);
    const paired = await checkPairingStatus();
    setChecking(false);
    if (!paired) {
      setStatusNote('Still waiting for your partner to enter this code.');
    }
  };

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.card}>
        <Text style={styles.kicker}>AUBADE · WAITING TO PAIR</Text>
        <Text style={styles.title}>
          Waiting for {profile?.partnerName || 'your partner'}
        </Text>
        <Text style={styles.subtitle}>
          Aubade opens once both of you are paired and your end-to-end
          encryption keys are exchanged.
        </Text>

        <View style={styles.codeBox}>
          <Text style={styles.codeLabel}>YOUR INVITE CODE</Text>
          <Text style={styles.codeValue}>{code}</Text>
        </View>

        <TouchableOpacity
          style={styles.primaryBtn}
          onPress={() => {
            Share.share({
              message: `Join me on Aubade with code: ${code}`,
            }).catch(() => {});
          }}
        >
          <Ionicons name="share-outline" size={16} color="#F6F4F0" />
          <Text style={styles.primaryBtnText}>Share Invite Code</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.secondaryBtn}
          onPress={handleCheckNow}
          disabled={checking}
        >
          {checking ? (
            <ActivityIndicator size="small" color="#1A1917" />
          ) : (
            <Text style={styles.secondaryBtnText}>Check Pairing Status</Text>
          )}
        </TouchableOpacity>

        {statusNote ? <Text style={styles.note}>{statusNote}</Text> : null}

        <View style={styles.footerRow}>
          {profile?.stealthEnabled && (
            <TouchableOpacity onPress={lockToDisguise}>
              <Text style={styles.linkText}>Back to cover</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity onPress={unpairAndWipe}>
            <Text style={styles.linkText}>Start over / Enter code</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#111110',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    backgroundColor: '#1C1B18',
    borderRadius: 20,
    padding: 24,
    gap: 14,
    borderWidth: 1,
    borderColor: 'rgba(246, 244, 240, 0.08)',
  },
  kicker: {
    color: '#A59E92',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.4,
  },
  title: {
    color: '#F6F4F0',
    fontSize: 24,
    fontWeight: '700',
  },
  subtitle: {
    color: '#A59E92',
    fontSize: 14,
    lineHeight: 20,
  },
  codeBox: {
    backgroundColor: '#111110',
    borderRadius: 14,
    paddingVertical: 18,
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 6,
    marginVertical: 4,
    borderWidth: 1,
    borderColor: 'rgba(246, 244, 240, 0.1)',
  },
  codeLabel: {
    color: '#A59E92',
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1.2,
  },
  codeValue: {
    color: '#F6F4F0',
    fontSize: 30,
    fontWeight: '700',
    letterSpacing: 6,
    fontVariant: ['tabular-nums'],
  },
  primaryBtn: {
    backgroundColor: '#C48A78',
    borderRadius: 12,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: {
    color: '#F6F4F0',
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryBtn: {
    backgroundColor: '#F6F4F0',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    color: '#1A1917',
    fontSize: 14,
    fontWeight: '600',
  },
  note: {
    color: '#A59E92',
    fontSize: 12,
    textAlign: 'center',
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  linkText: {
    color: '#A59E92',
    fontSize: 13,
    textDecorationLine: 'underline',
  },
});

import React from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '../context/AppContext';

/**
 * Shown when the user enters their Decoy PIN under pressure.
 * Looks like an ordinary app statistics/preferences view with zero trace of the couple space.
 */
export const DecoySafeScreen: React.FC = () => {
  const { lockToDisguise } = useApp();

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.card}>
        <Text style={styles.title}>App Statistics &amp; Preferences</Text>
        <Text style={styles.subtitle}>Local storage &amp; session summary</Text>

        <View style={styles.row}>
          <Text style={styles.label}>Daily Streak</Text>
          <Text style={styles.val}>4 days</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>Cache Usage</Text>
          <Text style={styles.val}>14.2 MB</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>Sound Effects</Text>
          <Text style={styles.val}>On</Text>
        </View>

        <TouchableOpacity style={styles.btn} onPress={lockToDisguise}>
          <Text style={styles.btnText}>Back to App</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#F6F4F0',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    gap: 12,
    borderWidth: 1,
    borderColor: 'rgba(26, 25, 23, 0.08)',
  },
  title: { fontSize: 20, fontWeight: '600', color: '#1A1917' },
  subtitle: { fontSize: 13, color: '#6E6A63', marginBottom: 4 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(26, 25, 23, 0.08)',
  },
  label: { color: '#6E6A63', fontSize: 14 },
  val: { color: '#1A1917', fontSize: 14, fontWeight: '600', fontVariant: ['tabular-nums'] },
  btn: {
    marginTop: 8,
    backgroundColor: '#1A1917',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  btnText: { color: '#F6F4F0', fontWeight: '600', fontSize: 14 },
});

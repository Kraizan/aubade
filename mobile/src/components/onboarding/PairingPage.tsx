import React from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { CoupleTheme, getCardElevation, getCoupleTheme } from '../../theme/coupleTheme';
import { SPACING, TYPOGRAPHY } from '../../theme/designSystem';

type Props = React.PropsWithChildren<{
  theme: CoupleTheme;
  myName: string;
  partnerName: string;
  title: string;
  hint: string;
}>;

// A pair of photo prints, like the Clicks on the home screen.
function Print({ name, right, theme }: { name: string; right: boolean; theme: CoupleTheme }) {
  const ink = { backgroundColor: theme.primary };
  return (
    <View style={[styles.print, getCardElevation(theme), {
      backgroundColor: theme.surface,
      transform: [{ rotate: right ? '8deg' : '-8deg' }],
    }]}>
      <View style={[styles.face, { backgroundColor: theme.primarySoft }]}>
        <View style={styles.eyes}>
          <View style={[styles.eye, ink]} />
          <View style={[styles.eye, ink, right && styles.wink]} />
        </View>
        <View style={[styles.smile, { borderColor: theme.primary }]} />
      </View>
      <Text numberOfLines={1} style={[TYPOGRAPHY.body, { color: theme.text }]}>{name}</Text>
    </View>
  );
}

export function PairingPage({ theme, myName, partnerName, title, hint, children }: Props) {
  const other = getCoupleTheme(theme.role === 'girl' ? 'boy' : 'girl', theme.isDark ? 'dark' : 'light');
  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: theme.bg }]}>
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag">
          <View style={styles.column}>
            <Text style={[TYPOGRAPHY.sectionTitle, styles.center, { color: theme.primary }]}>Aubade</Text>
            <View style={styles.prints} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <Print theme={theme} name={myName.trim() || 'You'} right={false} />
              <Print theme={other} name={partnerName.trim() || 'Partner'} right />
              <View style={[styles.seal, { backgroundColor: theme.surface }]}>
                <Ionicons name="heart" color={theme.primary} size={22} />
              </View>
            </View>
            <View style={styles.heading}>
              <Text accessibilityRole="header" style={[styles.title, { color: theme.text }]}>{title}</Text>
              <Text style={[TYPOGRAPHY.body, styles.center, { color: theme.textMuted }]}>{hint}</Text>
            </View>
            {children}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: SPACING.xxl },
  column: { width: '100%', maxWidth: 420, alignSelf: 'center', gap: SPACING.lg },
  center: { textAlign: 'center' },
  heading: { gap: SPACING.sm, marginBottom: SPACING.sm },
  title: { ...TYPOGRAPHY.pageTitle, textAlign: 'center', fontSize: 32 },
  prints: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', paddingVertical: 14 },
  print: { width: 108, maxWidth: '45%', padding: 7, gap: 5, borderRadius: 5, alignItems: 'center' },
  face: { width: '100%', aspectRatio: 1.15, justifyContent: 'center', alignItems: 'center', gap: 8 },
  eyes: { flexDirection: 'row', gap: 20, alignItems: 'center' },
  eye: { height: 9, width: 6, borderRadius: 4 },
  wink: { height: 3, width: 10, transform: [{ rotate: '-12deg' }] },
  smile: { width: 18, height: 9, borderWidth: 2, borderTopWidth: 0, borderBottomLeftRadius: 10, borderBottomRightRadius: 10 },
  seal: { position: 'absolute', width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', elevation: 2 },
});

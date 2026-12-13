import React, { useEffect, useState } from 'react';
import { ActivityIndicator, AppState, StyleSheet, useColorScheme, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { AppProvider, useApp } from './src/context/AppContext';
import { OnboardingScreen } from './src/screens/OnboardingScreen';
import { PuzzleDisguise } from './src/screens/disguise/PuzzleDisguise';
import { StudyDisguise } from './src/screens/disguise/StudyDisguise';
import { NotesDisguise } from './src/screens/disguise/NotesDisguise';
import { DecoySafeScreen } from './src/screens/DecoySafeScreen';
import { WaitingForPartnerScreen } from './src/screens/WaitingForPartnerScreen';
import { SanctuaryShell } from './src/screens/sanctuary/SanctuaryShell';

const RootRouter: React.FC = () => {
  const { isReady, unlockState, profile } = useApp();
  const [appInactive, setAppInactive] = useState(
    AppState.currentState !== 'active'
  );

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      setAppInactive(state !== 'active');
    });
    return () => sub.remove();
  }, []);

  const dark = useColorScheme() === 'dark';
  const statusBarStyle: 'light' | 'dark' = !isReady
    ? 'light'
    : unlockState === 'onboarding'
      ? (dark ? 'light' : 'dark')
      : unlockState === 'sanctuary' && (!appInactive || !profile?.stealthEnabled)
        ? (profile?.themeMode === 'dark' ? 'light' : 'dark')
        : 'dark';

  const renderContent = () => {
    if (!isReady) {
      return (
        <View style={styles.loading}>
          <ActivityIndicator size="large" color="#7DA4E0" />
        </View>
      );
    }

    const renderCover = () => {
      const theme = profile?.disguiseTheme ?? 'puzzle';
      if (theme === 'study') return <StudyDisguise />;
      if (theme === 'notes') return <NotesDisguise />;
      return <PuzzleDisguise />;
    };

    if (unlockState === 'onboarding') {
      return <OnboardingScreen />;
    }

    if (unlockState === 'decoy') {
      return <DecoySafeScreen />;
    }

    if (unlockState === 'sanctuary') {
      return (
        <View style={styles.root}>
          {profile?.isPaired ? <SanctuaryShell /> : <WaitingForPartnerScreen />}
          {/* App-switcher privacy shield: overlays cover screen without unmounting Sanctuary when stealth is on */}
          {appInactive && profile?.stealthEnabled && (
            <View style={styles.privacyShield} pointerEvents="none">
              {renderCover()}
            </View>
          )}
        </View>
      );
    }

    return renderCover();
  };

  return (
    <>
      <StatusBar style={statusBarStyle} />
      {renderContent()}
    </>
  );
};

export default function App() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <RootRouter />
      </AppProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  privacyShield: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 9999,
  },
  loading: {
    flex: 1,
    backgroundColor: '#111110',
    justifyContent: 'center',
    alignItems: 'center',
  },
});

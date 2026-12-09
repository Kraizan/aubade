import React, { useCallback, useEffect, useState } from 'react';
import { BackHandler, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { useApp } from '../../context/AppContext';
import { getCardElevation, getCoupleTheme } from '../../theme/coupleTheme';
import { DS, TYPOGRAPHY } from '../../theme/designSystem';
import { HomeTab } from './HomeTab';
import { ChatTab } from './ChatTab';
import { AlbumsTab } from './AlbumsTab';
import { DatesTab } from './DatesTab';
import { SettingsTab } from './SettingsTab';

const MemoHomeTab = React.memo(HomeTab);
const MemoChatTab = React.memo(ChatTab);
const MemoAlbumsTab = React.memo(AlbumsTab);
const MemoDatesTab = React.memo(DatesTab);

type TabId = 'home' | 'chat' | 'albums' | 'dates';

export const SanctuaryShell: React.FC = () => {
  const {
    profile,
    updateProfile,
    switchDevPartnerPerspective,
    setActiveSanctuaryTab,
  } = useApp();
  const [tab, setTab] = useState<TabId>('home');
  const [visitedTabs, setVisitedTabs] = useState<Record<TabId, boolean>>({
    home: true,
    chat: false,
    albums: false,
    dates: false,
  });
  const [settingsOpen, setSettingsOpen] = useState(false);

  const switchTab = useCallback((nextTab: TabId) => {
    setTab(nextTab);
    setVisitedTabs((prev) => (prev[nextTab] ? prev : { ...prev, [nextTab]: true }));
  }, []);

  useEffect(() => {
    setActiveSanctuaryTab(settingsOpen ? 'home' : tab);
  }, [tab, settingsOpen, setActiveSanctuaryTab]);
  const [focusMessageId, setFocusMessageId] = useState<string | null>(null);
  const [pendingChatQuote, setPendingChatQuote] = useState<{
    id: string;
    promptText: string;
    myAnswer?: string;
    partnerAnswer?: string;
  } | null>(null);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (settingsOpen) {
        setSettingsOpen(false);
        return true;
      }
      if (tab !== 'home') {
        switchTab('home');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [tab, settingsOpen, switchTab]);
  const mode = profile?.themeMode ?? 'light';
  const theme = getCoupleTheme(profile?.rolePreset, mode);

  const partnerTimeLine = React.useMemo(() => {
    if (!profile?.partnerTimezone) return null;
    try {
      const t = new Date().toLocaleTimeString([], {
        timeZone: profile.partnerTimezone,
        hour: 'numeric',
        minute: '2-digit',
      });
      return `${t} for ${profile.partnerName}`;
    } catch {
      return null;
    }
  }, [profile?.partnerTimezone, profile?.partnerName]);

  const tabs: {
    id: TabId;
    label: string;
    icon: keyof typeof Ionicons.glyphMap;
    activeIcon: keyof typeof Ionicons.glyphMap;
  }[] = [
    { id: 'home', label: 'Home', icon: theme.icons.home, activeIcon: theme.icons.homeActive },
    { id: 'chat', label: 'Chat', icon: theme.icons.chat, activeIcon: theme.icons.chatActive },
    { id: 'albums', label: 'Memories', icon: theme.icons.albums, activeIcon: theme.icons.albumsActive },
    { id: 'dates', label: 'Together', icon: theme.icons.dates, activeIcon: theme.icons.datesActive },
  ];

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.bg }]}>
      {/* Editorial Header */}
      <View style={[styles.topBar, { borderBottomColor: theme.divider }]}>
        <View style={{ flex: 1, minWidth: 0, paddingRight: 10 }}>
          <Text style={[styles.brand, { color: theme.text }]} numberOfLines={1}>
            {profile?.myName ?? 'You'}{' '}
            <Text style={{ color: theme.primary }}>&amp;</Text>{' '}
            {profile?.partnerName ?? 'Partner'}
          </Text>
          {partnerTimeLine || profile?.parentsAround ? (
            <Text style={[styles.ambientSub, { color: theme.textMuted }]} numberOfLines={1}>
              {[
                partnerTimeLine,
                profile?.parentsAround ? 'Family nearby · Muted' : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </Text>
          ) : null}
        </View>

        <View style={[styles.topActions, { flexShrink: 0 }]}>
          {__DEV__ && profile?.devModeEnabled !== false && (
            <TouchableOpacity
              style={[styles.devBtn, { backgroundColor: theme.primarySoft }]}
              onPress={switchDevPartnerPerspective}
            >
              <Ionicons name="swap-horizontal" size={13} color={theme.primary} />
              <Text style={[styles.devText, { color: theme.primary }]}>
                {profile?.partnerName ?? 'Switch'}
              </Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={[styles.iconBtn, { backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.divider }]}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              updateProfile({ themeMode: mode === 'light' ? 'dark' : 'light' });
            }}
          >
            <Ionicons name={mode === 'light' ? 'moon-outline' : 'sunny-outline'} size={15} color={theme.text} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.iconBtn, { backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.divider }]}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setSettingsOpen(true);
            }}
          >
            <Ionicons name="options-outline" size={16} color={theme.text} />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.content}>
        <View
          style={[styles.tabPane, tab !== 'home' && styles.tabPaneHidden]}
          pointerEvents={tab === 'home' ? 'auto' : 'none'}
        >
          <MemoHomeTab
            onGoToChat={() => switchTab('chat')}
            onDiscussInChat={(quote) => {
              setPendingChatQuote({ id: `prompt-${Date.now()}`, ...quote });
              switchTab('chat');
            }}
            onGoToDates={() => switchTab('dates')}
          />
        </View>
        {visitedTabs.chat && (
          <View
            style={[styles.tabPane, tab !== 'chat' && styles.tabPaneHidden]}
            pointerEvents={tab === 'chat' ? 'auto' : 'none'}
          >
            <MemoChatTab
              focusMessageId={focusMessageId}
              onClearFocusMessage={() => setFocusMessageId(null)}
              pendingQuote={pendingChatQuote}
              onClearPendingQuote={() => setPendingChatQuote(null)}
            />
          </View>
        )}
        {visitedTabs.albums && (
          <View
            style={[styles.tabPane, tab !== 'albums' && styles.tabPaneHidden]}
            pointerEvents={tab === 'albums' ? 'auto' : 'none'}
          >
            <MemoAlbumsTab
              onGoToChat={() => switchTab('chat')}
              isActive={tab === 'albums'}
            />
          </View>
        )}
        {visitedTabs.dates && (
          <View
            style={[styles.tabPane, tab !== 'dates' && styles.tabPaneHidden]}
            pointerEvents={tab === 'dates' ? 'auto' : 'none'}
          >
            <MemoDatesTab
              onJumpToMessage={(msgId) => {
                setFocusMessageId(msgId);
                switchTab('chat');
              }}
            />
          </View>
        )}
      </View>

      {/* Quiet Tab Bar */}
      <View style={[styles.dockOuter, { backgroundColor: theme.tabBg, borderTopColor: theme.divider }]}>
        <View style={styles.tabBar}>
          {tabs.map((t) => {
            const active = tab === t.id;
            return (
              <TouchableOpacity
                key={t.id}
                style={[
                  styles.tabItem,
                  active && { backgroundColor: theme.surfaceAlt, borderRadius: 12 },
                ]}
                onPress={() => {
                  if (tab !== t.id) {
                    Haptics.selectionAsync().catch(() => {});
                    switchTab(t.id);
                  }
                }}
                activeOpacity={0.75}
              >
                <Ionicons
                  name={active ? t.activeIcon : t.icon}
                  size={18}
                  color={active ? theme.primary : theme.textMuted}
                />
                <Text
                  style={[
                    styles.tabLabel,
                    { color: active ? theme.text : theme.textMuted },
                    active && styles.tabLabelActive,
                  ]}
                >
                  {t.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Settings Sheet Modal */}
      <Modal
        visible={settingsOpen}
        animationType="slide"
        onRequestClose={() => setSettingsOpen(false)}
      >
        <SafeAreaView style={[styles.root, { backgroundColor: theme.bg }]}>
          <View style={[DS.modalHeader, { borderBottomColor: theme.divider }]}>
            <Text style={[TYPOGRAPHY.modalTitle, { color: theme.text }]}>Preferences</Text>
            <TouchableOpacity
              style={[DS.iconBtn, { backgroundColor: theme.surfaceAlt }]}
              onPress={() => setSettingsOpen(false)}
            >
              <Ionicons name="close" size={18} color={theme.text} />
            </TouchableOpacity>
          </View>
          <SettingsTab />
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  brand: {
    ...TYPOGRAPHY.pageTitle,
  },
  ambientSub: { ...TYPOGRAPHY.caption, marginTop: 2, ...TYPOGRAPHY.numeric },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconBtn: {
    ...DS.iconBtn,
  },
  devBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 12,
  },
  devText: { fontSize: 12, fontWeight: '500' },
  content: { flex: 1 },
  tabPane: { flex: 1 },
  tabPaneHidden: { display: 'none' },
  dockOuter: {
    borderTopWidth: 1,
    paddingHorizontal: 12,
    paddingTop: 6,
    paddingBottom: 8,
  },
  tabBar: {
    flexDirection: 'row',
    gap: 4,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    gap: 4,
  },
  tabLabel: { fontSize: 11, fontWeight: '500' },
  tabLabelActive: { fontWeight: '600' },
});

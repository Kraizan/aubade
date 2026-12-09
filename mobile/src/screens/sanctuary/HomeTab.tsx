import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Keyboard,
  LayoutAnimation,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  UIManager,
  Vibration,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { useApp } from '../../context/AppContext';
import { getCardElevation, getCoupleTheme, SERIF_FONT } from '../../theme/coupleTheme';
import { DS, TYPOGRAPHY } from '../../theme/designSystem';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}
import { ClicksSection } from '../../components/home/ClicksSection';
import { ClickStoryModal } from '../../components/home/ClickStoryModal';
import { CoupleConnectionCard } from '../../components/home/CoupleConnectionCard';
import { DailyPromptCard } from '../../components/home/DailyPromptCard';
import { BottomSheet } from '../../components/common/BottomSheet';
import { SqueezeType } from '../../types/app';

const SQUEEZE_PAST: Record<SqueezeType, string> = {
  tap: 'sent a quick pulse',
  hug: 'sent a warm heartbeat',
  squeeze: 'sent a deep heartbeat',
  kiss: 'sent a flutter',
};

function formatAgo(iso?: string | null): string {
  if (!iso) return 'Tap or hold to send';
  const mins = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export const HomeTab: React.FC<{
  onGoToChat: () => void;
  onDiscussInChat?: (quote: {
    promptText: string;
    myAnswer?: string;
    partnerAnswer?: string;
  }) => void;
  onGoToDates: () => void;
}> = ({
  onGoToChat,
  onDiscussInChat,
}) => {
  const {
    profile,
    squeeze,
    dailyQuestion,
    promptHistory,
    photoDrop,
    glimpses,
    sendSqueeze,
    sendLivePulse,
    answerDailyQuestion,
    nextDailyQuestion,
    sendMessage,
    sendPhotoDrop,
    saveGlimpseToAlbum,
    reactToGlimpse,
    deleteGlimpse,
    updateProfile,
  } = useApp();

  const [holdStage, setHoldStage] = useState<string | null>(null);
  const [glimpseOpen, setGlimpseOpen] = useState(false);
  const [glimpseIdx, setGlimpseIdx] = useState(0);
  const [clickMenuOpen, setClickMenuOpen] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const holdStartRef = useRef<number>(0);
  const isHoldingRef = useRef<boolean>(false);
  const pulseTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const uiTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const ringAnim = useRef(new Animated.Value(0)).current;
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    const showSub = Keyboard.addListener('keyboardDidShow', (e) => {
      setKeyboardHeight(e.endCoordinates.height);
    });
    const hideSub = Keyboard.addListener('keyboardDidHide', () => {
      setKeyboardHeight(0);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
      if (pulseTimerRef.current) clearInterval(pulseTimerRef.current);
      if (uiTimerRef.current) clearInterval(uiTimerRef.current);
    };
  }, []);

  if (!profile) return null;

  const mode = profile.themeMode ?? 'light';
  const theme = getCoupleTheme(profile.rolePreset, mode);
  const softShadow = getCardElevation(theme, false);
  const heroShadow = getCardElevation(theme, true);

  const triggerHeartbeatTick = () => {
    ringAnim.setValue(0);
    Animated.timing(ringAnim, {
      toValue: 1,
      duration: 620,
      useNativeDriver: true,
    }).start();
    if (Platform.OS === 'android') {
      Vibration.vibrate([0, 60, 80, 110]);
    } else {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
      setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}), 100);
    }
  };

  const handleTouchPressIn = () => {
    if (isHoldingRef.current) return;
    isHoldingRef.current = true;
    holdStartRef.current = Date.now();
    setHoldStage('Warm Heartbeat · 0.0s');
    triggerHeartbeatTick();
    sendLivePulse();
    if (pulseTimerRef.current) clearInterval(pulseTimerRef.current);
    if (uiTimerRef.current) clearInterval(uiTimerRef.current);

    uiTimerRef.current = setInterval(() => {
      const elapsed = Date.now() - holdStartRef.current;
      const secs = (elapsed / 1000).toFixed(1);
      setHoldStage(
        elapsed >= 1400 ? `Deep Heartbeat · ${secs}s` : `Warm Heartbeat · ${secs}s`
      );
    }, 100);

    pulseTimerRef.current = setInterval(() => {
      triggerHeartbeatTick();
      sendLivePulse();
    }, 620);
  };

  const handleTouchPressOut = () => {
    if (!isHoldingRef.current) return;
    isHoldingRef.current = false;
    if (pulseTimerRef.current) {
      clearInterval(pulseTimerRef.current);
      pulseTimerRef.current = null;
    }
    if (uiTimerRef.current) {
      clearInterval(uiTimerRef.current);
      uiTimerRef.current = null;
    }
    const elapsed = Math.max(150, Math.min(12000, Date.now() - holdStartRef.current));
    setHoldStage(null);
    if (elapsed < 350) {
      sendSqueeze('tap', elapsed);
    } else if (elapsed < 1400) {
      sendSqueeze('hug', elapsed);
    } else {
      sendSqueeze('squeeze', elapsed);
    }
  };

  const handleSendGlimpse = async (source: 'camera' | 'library') => {
    try {
      const perm =
        source === 'camera'
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) return;

      const res =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.55 })
          : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.55 });
      if (!res.canceled && res.assets[0]?.uri) {
        await sendPhotoDrop(res.assets[0].uri, 'Just now');
      }
    } catch {}
  };

  const pastVerb = SQUEEZE_PAST[squeeze.lastType ?? 'squeeze'] ?? 'sent a heartbeat';
  const durationBadge =
    squeeze.durationMs && squeeze.durationMs >= 1000
      ? ` (${(squeeze.durationMs / 1000).toFixed(1)}s)`
      : '';

  const squeezeLabel =
    squeeze.lastFrom === 'partner'
      ? `${profile.partnerName} ${pastVerb}${durationBadge} · ${formatAgo(squeeze.lastAt)}`
      : squeeze.lastFrom === 'me'
        ? `You ${pastVerb}${durationBadge} · ${formatAgo(squeeze.lastAt)}`
        : 'Tap for a pulse · Hold for a heartbeat';

  const activeGlimpse = glimpses[glimpseIdx] ?? photoDrop;

  const formatExpiresIn = (expiresAt?: string, createdAt?: string): string => {
    const exp = expiresAt
      ? new Date(expiresAt).getTime()
      : createdAt
        ? new Date(createdAt).getTime() + 86400000
        : Date.now() + 86400000;
    const hrs = Math.max(1, Math.ceil((exp - Date.now()) / 3600000));
    return `${hrs}h left`;
  };

  return (
    <ScrollView
      ref={scrollRef}
      scrollEnabled={!holdStage}
      contentContainerStyle={[
        styles.scroll,
        keyboardHeight > 0 && { paddingBottom: Math.max(24, keyboardHeight - 72) },
      ]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {/* 1. Dual-Avatar Couple Connection Card */}
      <CoupleConnectionCard
        profile={profile}
        theme={theme}
        onUpdateProfile={updateProfile}
      />

      {/* 2. Tactile Heartbeat Hero Card */}
      <View
        style={[
          styles.heartbeatStrip,
          { backgroundColor: theme.heroBg },
          getCardElevation(theme, true),
        ]}
      >
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={[styles.heartbeatKicker, { color: theme.primary }]}>
            {holdStage ? 'Keep holding' : 'Tap or hold'}
          </Text>
          <Text style={[styles.touchTitle, { color: theme.text }]}>
            {holdStage ?? 'Heartbeat'}
          </Text>
          <Text style={[styles.squeezeSub, { color: theme.textMuted }]} numberOfLines={2}>
            {holdStage ? 'Building a deeper haptic beat...' : squeezeLabel}
          </Text>
        </View>

        <View style={styles.pulseWrap}>
          <View
            pointerEvents="none"
            style={[styles.pulseHalo, { backgroundColor: theme.primarySoft }]}
          />
          <Animated.View
            pointerEvents="none"
            style={[
              styles.pulseRing,
              {
                borderColor: theme.primary,
                opacity: ringAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [holdStage ? 0.65 : 0, 0],
                }),
                transform: [
                  {
                    scale: ringAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [1, 1.5],
                    }),
                  },
                ],
              },
            ]}
          />
          <View
            onStartShouldSetResponder={() => true}
            onResponderTerminationRequest={() => false}
            onResponderGrant={handleTouchPressIn}
            onResponderRelease={handleTouchPressOut}
            onResponderTerminate={handleTouchPressOut}
            style={[
              styles.pulsePad,
              {
                backgroundColor: holdStage ? theme.text : theme.primary,
                transform: [{ scale: holdStage ? 0.92 : 1 }],
              },
            ]}
          >
            <Ionicons name="heart" size={24} color={theme.primaryText} />
          </View>
        </View>
      </View>

      {/* 3. Clicks — 24h Temporary Photo Stories */}
      <ClicksSection
        theme={theme}
        softShadow={softShadow}
        partnerName={profile.partnerName}
        glimpses={glimpses}
        photoDrop={photoDrop}
        formatAgo={formatAgo}
        formatExpiresIn={formatExpiresIn}
        onOpenClickMenu={() => setClickMenuOpen(true)}
        onOpenGlimpse={(i) => {
          setGlimpseIdx(i);
          setGlimpseOpen(true);
        }}
        onSaveGlimpseToAlbum={saveGlimpseToAlbum}
        onQuickCamera={() => handleSendGlimpse('camera')}
      />

      <View style={[styles.sectionDivider, { backgroundColor: theme.borderHighlight }]} />

      {/* 4. Tactile Daily Prompt Card */}
      <DailyPromptCard
        theme={theme}
        partnerName={profile.partnerName}
        dailyQuestion={dailyQuestion}
        promptHistory={promptHistory}
        onAnswer={answerDailyQuestion}
        onSkip={nextDailyQuestion}
        onGoToChat={onGoToChat}
        onDiscussInChat={onDiscussInChat}
        onInputFocus={() => {
          setTimeout(() => {
            scrollRef.current?.scrollToEnd({ animated: true });
          }, 300);
        }}
      />

      {/* Full-Screen 24h Click Story Viewer */}
      <ClickStoryModal
        visible={glimpseOpen}
        glimpses={glimpses}
        index={glimpseIdx}
        partnerName={profile.partnerName}
        theme={theme}
        formatAgo={formatAgo}
        formatExpiresIn={formatExpiresIn}
        onChangeIndex={setGlimpseIdx}
        onClose={() => setGlimpseOpen(false)}
        onSaveToAlbum={saveGlimpseToAlbum}
        onReact={reactToGlimpse}
        onDelete={deleteGlimpse}
        onSendClick={() => handleSendGlimpse('camera')}
        onReplyInChat={async (text, click) => {
          await sendMessage(text, {
            replyTo: {
              id: click.id,
              sender: click.sender,
              text: `Click: ${click.caption || 'Photo'}`,
              clickId: click.id,
              imageUri: click.uri,
            },
          });
          setGlimpseOpen(false);
          onGoToChat();
        }}
      />

      {/* Click Source Action Sheet */}
      <BottomSheet
        visible={clickMenuOpen}
        theme={theme}
        title="Send a 24h Click"
        subtitle="Disappears in 24 hours unless saved to Memories"
        onClose={() => setClickMenuOpen(false)}
      >
        <View style={styles.clickMenuCol}>
          <TouchableOpacity
            style={[styles.clickMenuRow, { backgroundColor: theme.surfaceAlt }]}
            onPress={() => {
              setClickMenuOpen(false);
              handleSendGlimpse('camera');
            }}
          >
            <View style={[styles.clickMenuIcon, { backgroundColor: theme.primarySoft }]}>
              <Ionicons name="camera" size={18} color={theme.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.clickMenuTitle, { color: theme.text }]}>Take Photo</Text>
              <Text style={[styles.clickMenuSub, { color: theme.textMuted }]}>
                Capture a live moment right now
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={theme.textMuted} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.clickMenuRow, { backgroundColor: theme.surfaceAlt }]}
            onPress={() => {
              setClickMenuOpen(false);
              handleSendGlimpse('library');
            }}
          >
            <View style={[styles.clickMenuIcon, { backgroundColor: theme.primarySoft }]}>
              <Ionicons name="images-outline" size={18} color={theme.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.clickMenuTitle, { color: theme.text }]}>Choose from Library</Text>
              <Text style={[styles.clickMenuSub, { color: theme.textMuted }]}>
                Pick a photo from your camera roll
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={theme.textMuted} />
          </TouchableOpacity>
        </View>
      </BottomSheet>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  connectionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
  },
  avatarPair: { flexDirection: 'row', alignItems: 'center' },
  avatarCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarOverlap: { marginLeft: -10, borderWidth: 2 },
  avatarInitial: { fontFamily: SERIF_FONT, fontSize: 14, fontWeight: '700' },
  connectionMid: { flex: 1, gap: 2 },
  connectionLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  connectionLabel: { fontSize: 11, fontWeight: '700' },
  connectionVal: { fontSize: 13, fontWeight: '700', flexShrink: 1 },
  connectionPartner: { fontSize: 12, fontWeight: '600', flexShrink: 1 },
  connectionSub: { fontSize: 11 },
  scroll: { ...DS.screenScroll },
  sectionDivider: { height: 1, marginVertical: 2 },
  statusCompactWrap: { gap: 10 },
  statusSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  myStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
  },
  myStatusPrefix: { fontSize: 12, fontWeight: '500' },
  myStatusValue: { fontSize: 12, fontWeight: '700' },
  statusCard: {
    borderRadius: 16,
    padding: 16,
    gap: 10,
  },
  statusHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  partnerMoodPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  liveDot: { width: 6, height: 6, borderRadius: 3 },
  partnerMoodText: { fontSize: 10, fontWeight: '700' },
  statusStrip: { gap: 7 },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
  },
  statusPillText: { fontSize: 12, fontWeight: '600' },
  customStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  customStatusInput: {
    flex: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
  },
  customStatusSave: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
  },
  customStatusSaveText: { fontSize: 12, fontWeight: '700' },
  heartbeatStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: 16,
  },
  heartbeatKicker: { ...TYPOGRAPHY.micro },
  touchTitle: { ...TYPOGRAPHY.sectionTitle },
  squeezeSub: { ...TYPOGRAPHY.caption, lineHeight: 17 },
  pulseWrap: {
    width: 68,
    height: 68,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pulseHalo: {
    position: 'absolute',
    width: 68,
    height: 68,
    borderRadius: 34,
  },
  pulseRing: {
    position: 'absolute',
    width: 54,
    height: 54,
    borderRadius: 27,
    borderWidth: 2,
  },
  pulsePad: {
    width: 54,
    height: 54,
    borderRadius: 27,
    justifyContent: 'center',
    alignItems: 'center',
  },
  microLabel: { ...TYPOGRAPHY.micro, letterSpacing: 0.4 },
  sectionLink: { fontSize: 12, fontWeight: '700' },
  journalBlock: {
    borderWidth: 1,
    padding: 18,
    gap: 12,
  },
  heroOrb: {
    position: 'absolute',
    right: -18,
    top: -24,
    width: 110,
    height: 110,
    borderRadius: 55,
  },
  promptOrb: {
    position: 'absolute',
    left: -30,
    top: -30,
    width: 120,
    height: 120,
    borderRadius: 60,
  },
  clickMenuCol: { gap: 10, paddingBottom: 8 },
  clickMenuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 16,
  },
  clickMenuIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  clickMenuTitle: { fontSize: 15, fontWeight: '700' },
  clickMenuSub: { fontSize: 12, marginTop: 2 },
  promptText: {
    fontFamily: SERIF_FONT,
    fontSize: 20,
    lineHeight: 28,
    fontWeight: '600',
  },
  answerBox: { gap: 10 },
  lockedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  lockedText: { fontSize: 12, fontWeight: '600' },
  answerInput: {
    borderRadius: 14,
    padding: 14,
    minHeight: 74,
    fontSize: 14,
    textAlignVertical: 'top',
  },
  submitBtn: {
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: 'center',
  },
  submitBtnText: { fontSize: 14, fontWeight: '700' },
  answersReveal: { gap: 8 },
  answerCard: { padding: 14, borderRadius: 14, gap: 4 },
  answerAuthorRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  answerDot: { width: 6, height: 6, borderRadius: 3 },
  answerAuthor: { fontSize: 12, fontWeight: '600' },
  answerBody: { fontSize: 14, lineHeight: 20 },
  discussBtn: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 14,
  },
  discussBtnText: { fontSize: 13, fontWeight: '700' },
  viewerBackdrop: { flex: 1, backgroundColor: '#000000' },
  progressRow: {
    flexDirection: 'row',
    gap: 4,
    paddingHorizontal: 16,
    paddingTop: 48,
  },
  progressSeg: { flex: 1, height: 2.5, borderRadius: 2 },
  viewerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 12,
  },
  viewerTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  viewerSub: { color: 'rgba(255,255,255,0.65)', fontSize: 12, marginTop: 2 },
  tapZones: {
    position: 'absolute',
    inset: 0,
    flexDirection: 'row',
  },
  tapZoneHalf: { flex: 1 },
  viewerClose: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.16)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  viewerBody: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  viewerImg: { width: '100%', height: '100%', borderRadius: 16 },
  viewerEmpty: { alignItems: 'center', gap: 12, paddingHorizontal: 32 },
  viewerEmptyText: { color: '#FFFFFF', fontFamily: SERIF_FONT, fontStyle: 'italic', fontSize: 18, textAlign: 'center' },
  viewerFooter: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 34,
    gap: 12,
    alignItems: 'center',
  },
  viewerCaption: {
    color: 'rgba(255,255,255,0.88)',
    fontFamily: SERIF_FONT,
    fontStyle: 'italic',
    fontSize: 15,
    textAlign: 'center',
  },
  viewerBtnsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    width: '100%',
  },
  viewerActionBtn: {
    flex: 1,
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 14,
    borderRadius: 24,
  },
  viewerIconBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.16)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  viewerReplyInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    width: '100%',
  },
  viewerReplyInput: {
    flex: 1,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.14)',
    color: '#FFFFFF',
    paddingHorizontal: 16,
    fontSize: 14,
  },
  viewerReplyText: { fontSize: 13, fontWeight: '700' },
  emojiBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(24,24,27,0.9)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 24,
  },
  emojiBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emojiText: { fontSize: 20 },
  promptHeaderActions: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  historyList: { gap: 10, paddingBottom: 16 },
  historyCard: { padding: 14, borderRadius: 16, gap: 6 },
  historyDate: { fontSize: 11, fontWeight: '700' },
  historyPrompt: { fontFamily: SERIF_FONT, fontSize: 15, fontWeight: '600', lineHeight: 20 },
  historyAns: { fontSize: 13, lineHeight: 18 },
});

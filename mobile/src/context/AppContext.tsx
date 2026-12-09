import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState, Platform, Vibration } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as LocalAuthentication from 'expo-local-authentication';
import * as Haptics from 'expo-haptics';
import * as FileSystem from 'expo-file-system/legacy';
import {
  AISensitivity,
  Album,
  AlbumItem,
  ChatMessage,
  DailyQuestionState,
  DailyPromptEntry,
  DateEvent,
  DisguiseTheme,
  GiftIdea,
  MeetupItem,
  PartnerCheatSheet,
  PartnerFact,
  PhotoDrop,
  RolePreset,
  SavedLinkItem,
  SqueezeState,
  SqueezeType,
  UnlockState,
  UserProfile,
  WishItem,
} from '../types/app';
import {
  decryptWithRoomKey,
  encryptWithRoomKey,
  generatePartnerCode,
  generateRecoveryPhrase,
  generateRoomMasterKey,
  hashPin,
} from '../services/crypto';
import {
  deleteSecureItem,
  getSecureItem,
  setSecureItem,
} from '../services/secureStorage';
import { extractChatInsightsAsync } from '../services/localAI';
import {
  checkPartnerJoinedAndSealKey,
  createCloudCoupleRoom,
  deleteCloudRoom,
  downloadAndDecryptMedia,
  fetchAndUnsealRoomKey,
  fetchCloudMessages,
  fetchCloudRecords,
  joinCloudCoupleRoom,
  saveAlbumMediaRecord,
  saveRecoveryBackupToCloud,
  sendEncryptedMessageToCloud,
  updateCloudMessage,
  deleteCloudMessage,
  subscribeToRoomMessages,
  subscribeToRoomRecords,
  subscribeToLivePulse,
  syncEncryptedRecord,
  syncPushSettingsToCloud,
  uploadEncryptedMediaToSupabase,
} from '../services/supabaseSync';
import {
  configureNotificationHandler,
  presentStealthNotification,
  registerForPushNotificationsAsync,
  StealthNotificationEvent,
} from '../services/notifications';
import {
  DAILY_PROMPTS,
  DEFAULT_ALBUM_ITEMS,
  DEFAULT_ALBUMS,
  DEFAULT_MEETUP_ITEMS,
  DEFAULT_PARTNER_FACTS,
  DEFAULT_SAVED_LINKS,
  DEFAULT_WISH_LIST,
  defaultCheatSheet,
  defaultDates,
  emptyCheatSheet,
  STORAGE_KEYS,
} from '../constants/defaults';

import {
  createStarterWorkspace,
  getInitialWorkspaceDefaults,
  loadWorkspaceFromStorage,
  persistOnboardingWorkspace,
  SECURE_KEYS,
} from './appStorage';

interface OnboardingPayload {
  myName: string;
  partnerName: string;
  rolePreset: RolePreset;
  stealthEnabled: boolean;
  disguiseTheme: DisguiseTheme;
  realPin: string;
  decoyPin: string;
  partnerCode: string;
  isPaired: boolean;
  pairMode: 'create' | 'join';
  recoveryPhrase: string[];
}

interface AppContextValue {
  isReady: boolean;
  unlockState: UnlockState;
  profile: UserProfile | null;
  cheatSheet: PartnerCheatSheet;
  dates: DateEvent[];
  messages: ChatMessage[];
  albums: Album[];
  albumItems: AlbumItem[];
  giftIdeas: GiftIdea[];
  dailyQuestion: DailyQuestionState;
  promptHistory: DailyPromptEntry[];
  squeeze: SqueezeState;
  photoDrop: PhotoDrop | null;
  glimpses: PhotoDrop[];
  meetupItems: MeetupItem[];
  partnerFacts: PartnerFact[];
  savedLinks: SavedLinkItem[];
  wishList: WishItem[];
  completeOnboarding: (payload: OnboardingPayload) => Promise<void>;
  checkPairingStatus: () => Promise<boolean>;
  verifyPin: (pin: string) => Promise<'sanctuary' | 'decoy' | 'invalid'>;
  tryBiometricUnlock: () => Promise<boolean>;
  lockToDisguise: () => void;
  updateProfile: (patch: Partial<UserProfile>) => Promise<void>;
  updateCheatSheet: (patch: Partial<PartnerCheatSheet>) => Promise<void>;
  addDateEvent: (event: Omit<DateEvent, 'id'>) => Promise<void>;
  updateDateEvent: (id: string, patch: Partial<Omit<DateEvent, 'id'>>) => Promise<void>;
  deleteDateEvent: (id: string) => Promise<void>;
  sendMessage: (
    text: string,
    opts?: {
      sender?: 'me' | 'partner';
      messageType?: 'text' | 'voice' | 'image';
      isViewOnce?: boolean;
      isWhisper?: boolean;
      imageUri?: string;
      replyTo?: {
        id: string;
        sender: 'me' | 'partner';
        text: string;
        clickId?: string;
        imageUri?: string;
      };
      voiceDurationSec?: number;
      audioUri?: string;
    }
  ) => Promise<void>;
  editMessage: (messageId: string, newText: string) => Promise<void>;
  deleteMessage: (messageId: string) => Promise<void>;
  markViewOnceRead: (messageId: string) => Promise<void>;
  toggleMessageReaction: (messageId: string, emoji: string) => Promise<void>;
  sendSqueeze: (type?: SqueezeType, durationMs?: number) => Promise<void>;
  sendLivePulse: () => void;
  setActiveSanctuaryTab: (tab: 'home' | 'chat' | 'albums' | 'dates') => void;
  answerDailyQuestion: (answer: string) => Promise<void>;
  nextDailyQuestion: () => Promise<void>;
  sendPhotoDrop: (uri: string, caption?: string) => Promise<void>;
  saveGlimpseToAlbum: (glimpseId: string) => Promise<void>;
  reactToGlimpse: (glimpseId: string, emoji: string) => Promise<void>;
  deleteGlimpse: (glimpseId: string) => Promise<void>;
  toggleMeetupItem: (id: string) => Promise<void>;
  toggleMeetupPriority: (id: string) => Promise<void>;
  deleteMeetupItem: (id: string) => Promise<void>;
  addMeetupItem: (item: string | Omit<MeetupItem, 'id' | 'done'>) => Promise<void>;
  rememberMessageAsFact: (
    text: string,
    options?: { messageId?: string; label?: string }
  ) => Promise<PartnerFact>;
  deletePartnerFact: (id: string) => Promise<void>;
  addSavedLink: (
    input:
      | string
      | {
          title: string;
          url?: string;
          notes?: string;
          listName?: string;
          itemType?: SavedLinkItem['itemType'];
          category?: SavedLinkItem['category'];
        }
  ) => Promise<void>;
  toggleSavedLink: (id: string) => Promise<void>;
  deleteSavedLink: (id: string) => Promise<void>;
  addGiftIdea: (
    idea: string,
    sourceQuote: string,
    extras?: { url?: string; occasion?: string; notes?: string }
  ) => Promise<void>;
  toggleGiftDone: (id: string) => Promise<void>;
  deleteGiftIdea: (id: string) => Promise<void>;
  addWishItem: (item: { title: string; url?: string; notes?: string }) => Promise<void>;
  toggleWishGot: (id: string) => Promise<void>;
  deleteWishItem: (id: string) => Promise<void>;
  addMockAlbumItem: (albumId: string, caption: string) => Promise<void>;
  addAlbumNote: (albumId: string, title: string, noteBody: string) => Promise<void>;
  addAlbumVoiceNote: (albumId: string, caption: string, audioUri: string, durationSec: number) => Promise<void>;
  createAlbum: (title: string) => Promise<Album>;
  renameAlbum: (albumId: string, title: string) => Promise<void>;
  deleteAlbum: (albumId: string) => Promise<void>;
  moveAlbumItem: (itemId: string, targetAlbumId: string) => Promise<void>;
  deleteAlbumItem: (itemId: string) => Promise<void>;
  updateAlbumItemCaption: (itemId: string, caption: string) => Promise<void>;
  updateAlbumNote: (itemId: string, caption: string, noteBody: string) => Promise<void>;
  changePin: (newPin: string, kind: 'real' | 'decoy') => Promise<boolean>;
  uploadPrivateMedia: (params: {
    albumId: string;
    caption: string;
    rawBase64: string;
    localUri: string;
    mimeType: 'image/jpeg' | 'video/mp4';
  }) => Promise<void>;
  switchDevPartnerPerspective: () => Promise<void>;
  unpairAndWipe: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [isReady, setIsReady] = useState(false);
  const [unlockState, setUnlockState] = useState<UnlockState>('sanctuary');
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const unlockStateRef = useRef<UnlockState>('sanctuary');
  const profileRef = useRef<UserProfile | null>(null);
  const activeSanctuaryTabRef = useRef<'home' | 'chat' | 'albums' | 'dates'>('home');
  unlockStateRef.current = unlockState;
  profileRef.current = profile;

  const setActiveSanctuaryTab = useCallback(
    (tab: 'home' | 'chat' | 'albums' | 'dates') => {
      activeSanctuaryTabRef.current = tab;
    },
    []
  );

  useEffect(() => {
    configureNotificationHandler((event) => {
      const p = profileRef.current;
      const inCover = unlockStateRef.current !== 'sanctuary';
      const mutedByParents = Boolean(
        p?.parentsAround && p?.suppressWhenParentsAround !== false
      );
      if (inCover || mutedByParents || p?.notificationsEnabled === false) {
        return true;
      }
      if (AppState.currentState === 'active') {
        if (event === 'message' && activeSanctuaryTabRef.current !== 'chat') {
          return false;
        }
        return true;
      }
      return false;
    });
  }, []);
  const initialDefaults = useMemo(() => getInitialWorkspaceDefaults(__DEV__), []);
  const [cheatSheet, setCheatSheet] = useState<PartnerCheatSheet>(
    defaultCheatSheet('boy')
  );
  const [dates, setDates] = useState<DateEvent[]>(initialDefaults.dates);
  const [messages, setMessages] = useState<ChatMessage[]>(initialDefaults.messages);
  const [albums, setAlbums] = useState<Album[]>(initialDefaults.albums);
  const [albumItems, setAlbumItems] = useState<AlbumItem[]>(
    initialDefaults.albumItems
  );
  const [giftIdeas, setGiftIdeas] = useState<GiftIdea[]>(initialDefaults.giftIdeas);
  const [dailyQuestion, setDailyQuestion] = useState<DailyQuestionState>(
    initialDefaults.dailyQuestion
  );
  const [promptHistory, setPromptHistory] = useState<DailyPromptEntry[]>(
    initialDefaults.promptHistory
  );
  const [squeeze, setSqueeze] = useState<SqueezeState>(initialDefaults.squeeze);
  const [glimpses, setGlimpses] = useState<PhotoDrop[]>(initialDefaults.glimpses);
  const photoDrop = glimpses[0] ?? null;
  const [meetupItems, setMeetupItems] = useState<MeetupItem[]>(
    initialDefaults.meetupItems
  );
  const [partnerFacts, setPartnerFacts] = useState<PartnerFact[]>(
    initialDefaults.partnerFacts
  );
  const [savedLinks, setSavedLinks] = useState<SavedLinkItem[]>(
    initialDefaults.savedLinks
  );
  const [wishList, setWishList] = useState<WishItem[]>(initialDefaults.wishList);
  const roomKeyRef = useRef<string | null>(null);
  const [roomKeyVersion, setRoomKeyVersion] = useState(0);

  // Hydrate persisted state on launch — load directly into the app for now
  useEffect(() => {
    (async () => {
      try {
        const savedProfile = await AsyncStorage.getItem(STORAGE_KEYS.PROFILE);
        const savedKey = await getSecureItem(SECURE_KEYS.ROOM_KEY);
        roomKeyRef.current = savedKey;

        if (savedProfile) {
          const w = await loadWorkspaceFromStorage(savedProfile, savedKey);
          setProfile(w.profile);
          setUnlockState(!__DEV__ && w.profile.stealthEnabled ? 'disguised' : 'sanctuary');
          setCheatSheet(w.cheatSheet);
          setDates(w.dates);
          setMessages(w.messages);
          if (w.albums) setAlbums(w.albums);
          if (w.albumItems) setAlbumItems(w.albumItems);
          if (w.giftIdeas) setGiftIdeas(w.giftIdeas);
          if (w.dailyQuestion) setDailyQuestion(w.dailyQuestion);
          if (w.squeeze) setSqueeze(w.squeeze);
          if (w.glimpses) setGlimpses(w.glimpses);
          if (w.partnerFacts) setPartnerFacts(w.partnerFacts);
          const baseLinks =
            w.savedLinks ?? (__DEV__ ? DEFAULT_SAVED_LINKS : []);
          const withDevSeeds =
            __DEV__ && !baseLinks.some((l) => l.id === 'sl-3')
              ? [
                  ...baseLinks,
                  ...DEFAULT_SAVED_LINKS.filter(
                    (d) => !baseLinks.some((b) => b.id === d.id || b.title === d.title)
                  ),
                ]
              : baseLinks;
          if (w.meetupItems && w.meetupItems.length > 0 && !w.savedLinks?.some((l) => l.id.startsWith('migrated-'))) {
            const existingTitles = new Set(withDevSeeds.map((l) => l.title.toLowerCase()));
            const migrated = w.meetupItems
              .filter((m) => !existingTitles.has(m.title.toLowerCase()))
              .map((m) => ({
                id: `migrated-${m.id}`,
                title: m.title,
                notes: m.notes,
                listName: 'When We Meet',
                itemType: (m.category === 'cozy' ? 'watch' : m.category === 'food' || m.category === 'trip' ? 'place' : 'note') as 'watch' | 'place' | 'note',
                category: 'link' as const,
                done: m.done,
                createdAt: 'Migrated',
              }));
            setSavedLinks([...migrated, ...withDevSeeds]);
          } else {
            setSavedLinks(withDevSeeds);
          }
          if (w.wishList) setWishList(w.wishList);
          if (w.promptHistory) setPromptHistory(w.promptHistory);
        } else if (__DEV__) {
          const roomKey = generateRoomMasterKey();
          roomKeyRef.current = roomKey;
          await setSecureItem(SECURE_KEYS.ROOM_KEY, roomKey);

          const starter = await createStarterWorkspace(roomKey);
          setProfile(starter.profile);
          setCheatSheet(starter.cheatSheet);
          setDates(starter.dates);
          setMessages(starter.messages);
          setGiftIdeas(starter.giftIdeas);
          setUnlockState('sanctuary');
        } else {
          setUnlockState('onboarding');
        }
      } finally {
        setIsReady(true);
      }
    })();
  }, []);

  const lockToDisguise = useCallback(() => {
    setUnlockState((prev) => (prev === 'onboarding' ? 'onboarding' : 'disguised'));
  }, []);

  const completeOnboarding = useCallback(async (payload: OnboardingPayload) => {
    let roomKey = generateRoomMasterKey();
    const salt = generatePartnerCode();
    const hasPins =
      payload.stealthEnabled &&
      payload.realPin.length >= 4 &&
      payload.decoyPin.length >= 4;
    const realHash = hasPins ? await hashPin(payload.realPin, salt) : null;
    const decoyHash = hasPins ? await hashPin(payload.decoyPin, salt) : null;

    // Attempt live Supabase anonymous auth + room creation/joining
    let cloudRoomId: string | undefined;
    let cloudUserId: string | undefined;
    let cloudPaired = payload.isPaired;

    try {
      if (payload.pairMode === 'create') {
        const res = await createCloudCoupleRoom({
          inviteCode: payload.partnerCode,
          rolePreset: payload.rolePreset,
          disguiseTheme: payload.disguiseTheme,
        });
        if (res) {
          cloudRoomId = res.roomId;
          cloudUserId = res.userId;
          await setSecureItem(SECURE_KEYS.IDENTITY_SK, res.secretKey);
        }
      } else {
        const res = await joinCloudCoupleRoom({
          inviteCode: payload.partnerCode,
          rolePreset: payload.rolePreset,
          disguiseTheme: payload.disguiseTheme,
        });
        if (res) {
          cloudRoomId = res.roomId;
          cloudUserId = res.userId;
          await setSecureItem(SECURE_KEYS.IDENTITY_SK, res.secretKey);
          const unsealed = await fetchAndUnsealRoomKey({
            roomId: res.roomId,
            myUserId: res.userId,
            mySecretKeyB64: res.secretKey,
          });
          if (unsealed) {
            roomKey = unsealed;
            cloudPaired = true;
          }
        }
      }
    } catch {
      // Offline fallback — local encrypted vault still works immediately
    }

    await Promise.all([
      setSecureItem(SECURE_KEYS.ROOM_KEY, roomKey),
      ...(realHash && decoyHash
        ? [
            setSecureItem(SECURE_KEYS.PIN_SALT, salt),
            setSecureItem(SECURE_KEYS.REAL_PIN_HASH, realHash),
            setSecureItem(SECURE_KEYS.DECOY_PIN_HASH, decoyHash),
          ]
        : []),
    ]);
    roomKeyRef.current = roomKey;

    if (cloudRoomId) {
      saveRecoveryBackupToCloud({
        roomId: cloudRoomId,
        roomKeyB64: roomKey,
        recoveryPhrase: payload.recoveryPhrase,
      }).catch(() => {});
    }

    const newProfile: UserProfile = {
      roomId: cloudRoomId,
      userId: cloudUserId,
      myName: payload.myName.trim() || 'You',
      partnerName: payload.partnerName.trim() || 'Partner',
      rolePreset: payload.rolePreset,
      themeMode: payload.rolePreset === 'girl' ? 'light' : 'dark',
      stealthEnabled: payload.stealthEnabled,
      disguiseTheme: payload.disguiseTheme,
      partnerCode: payload.partnerCode,
      isPaired: cloudPaired,
      recoveryPhrase: payload.recoveryPhrase,
      aiCooldownEnabled: true,
      aiGiftRadarEnabled: true,
      aiSensitivity: 'medium',
      wifiOnlyHDUpload: true,
      autoCacheCapMB: 300,
      parentsAround: false,
      myMood: __DEV__ ? 'Missing you' : '',
      partnerMood: __DEV__
        ? payload.rolePreset === 'boy'
          ? 'A little stressed'
          : 'Thinking of you'
        : '',
      partnerAvailability: 'free',
      partnerBatteryPct: __DEV__ ? 64 : 0,
      partnerCity: __DEV__ ? 'Mumbai' : '',
      partnerWeather: __DEV__ ? '27°C · Clear' : '',
      devModeEnabled: __DEV__,
    };

    const onboardingDefaults = getInitialWorkspaceDefaults(__DEV__);
    const cs = __DEV__ ? defaultCheatSheet(payload.rolePreset) : emptyCheatSheet();
    const dt = onboardingDefaults.dates;

    // Only seed sample chat & gift items in __DEV__; production starts completely clean
    const starterMessages: ChatMessage[] = __DEV__
      ? (() => {
          const welcomeText = `Hey ${newProfile.myName} ❤️ Our private space is live & end-to-end encrypted.`;
          const hintText =
            payload.rolePreset === 'boy'
              ? "Btw I've been eyeing that white oversized hoodie all week 🥺"
              : 'Btw my favorite cold brew tumbler broke today 😅';
          const enc1 = encryptWithRoomKey(welcomeText, roomKey);
          const enc2 = encryptWithRoomKey(hintText, roomKey);
          return [
            {
              id: 'm-1',
              sender: 'partner',
              text: welcomeText,
              ciphertext: enc1.ciphertext,
              nonce: enc1.nonce,
              createdAt: new Date(Date.now() - 3600_000).toISOString(),
              messageType: 'text',
            },
            {
              id: 'm-2',
              sender: 'partner',
              text: hintText,
              ciphertext: enc2.ciphertext,
              nonce: enc2.nonce,
              createdAt: new Date(Date.now() - 1200_000).toISOString(),
              messageType: 'text',
            },
          ];
        })()
      : [];

    const starterGifts: GiftIdea[] = __DEV__
      ? [
          {
            id: 'g-1',
            idea: 'Iced caramel latte & dark chocolate',
            sourceQuote: 'Btw I have been eyeing that white oversized hoodie',
            detectedAt: 'Today · Sample',
            isDone: false,
          },
        ]
      : [];

    const starterAlbumItems = onboardingDefaults.albumItems;

    setProfile(newProfile);
    setCheatSheet(cs);
    setDates(dt);
    setMessages(starterMessages);
    setAlbums(onboardingDefaults.albums);
    setAlbumItems(starterAlbumItems);
    setGiftIdeas(starterGifts);
    setDailyQuestion(onboardingDefaults.dailyQuestion);
    setPromptHistory(onboardingDefaults.promptHistory);
    setSqueeze(onboardingDefaults.squeeze);
    setGlimpses(onboardingDefaults.glimpses);
    setMeetupItems(onboardingDefaults.meetupItems);
    setPartnerFacts(onboardingDefaults.partnerFacts);
    setSavedLinks(onboardingDefaults.savedLinks);
    setWishList(onboardingDefaults.wishList);

    await persistOnboardingWorkspace({
      profile: newProfile,
      cheatSheet: cs,
      dates: dt,
      messages: starterMessages,
      albums: onboardingDefaults.albums,
      albumItems: starterAlbumItems,
      giftIdeas: starterGifts,
    });

    // Seal into the disguise if stealth is enabled; otherwise enter Aubade directly
    setUnlockState(payload.stealthEnabled ? 'disguised' : 'sanctuary');
  }, []);

  const checkPairingStatus = useCallback(async (): Promise<boolean> => {
    const current = profileRef.current;
    const roomKey = roomKeyRef.current;
    if (!current?.roomId || !current?.userId || !roomKey) return false;
    if (current.isPaired) return true;
    const sk = await getSecureItem(SECURE_KEYS.IDENTITY_SK);
    if (!sk) return false;

    const unsealed = await fetchAndUnsealRoomKey({
      roomId: current.roomId,
      myUserId: current.userId,
      mySecretKeyB64: sk,
    });
    if (unsealed) {
      roomKeyRef.current = unsealed;
      await setSecureItem(SECURE_KEYS.ROOM_KEY, unsealed);
      const updated = { ...current, isPaired: true };
      setProfile(updated);
      AsyncStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(updated)).catch(
        () => {}
      );
      return true;
    }

    const sealed = await checkPartnerJoinedAndSealKey({
      roomId: current.roomId,
      myUserId: current.userId,
      mySecretKeyB64: sk,
      roomMasterKeyB64: roomKey,
    });
    if (sealed) {
      const updated = { ...current, isPaired: true };
      setProfile(updated);
      AsyncStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(updated)).catch(
        () => {}
      );
      return true;
    }
    return false;
  }, []);

  const verifyPin = useCallback(
    async (pin: string): Promise<'sanctuary' | 'decoy' | 'invalid'> => {
      const [salt, realHash, decoyHash] = await Promise.all([
        getSecureItem(SECURE_KEYS.PIN_SALT),
        getSecureItem(SECURE_KEYS.REAL_PIN_HASH),
        getSecureItem(SECURE_KEYS.DECOY_PIN_HASH),
      ]);
      if (!salt) return 'invalid';
      const candidate = await hashPin(pin, salt);
      if (candidate === realHash) {
        setUnlockState('sanctuary');
        return 'sanctuary';
      }
      if (candidate === decoyHash) {
        setUnlockState('decoy');
        return 'decoy';
      }
      return 'invalid';
    },
    []
  );

  const tryBiometricUnlock = useCallback(async (): Promise<boolean> => {
    if (Platform.OS === 'web') return false;
    if (profileRef.current?.biometricsEnabled === false) return false;
    try {
      const hasHw = await LocalAuthentication.hasHardwareAsync();
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      if (!hasHw || !enrolled) return false;
      const res = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Unlock saved preferences',
        fallbackLabel: 'Use PIN',
      });
      if (res.success) {
        setUnlockState('sanctuary');
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }, []);

  const updateProfile = useCallback(
    async (patch: Partial<UserProfile>) => {
      if (!profile) return;
      const next = { ...profile, ...patch };
      setProfile(next);
      await AsyncStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(next));
      if (
        (patch.myMood !== undefined || patch.parentsAround !== undefined) &&
        next.roomId &&
        next.userId &&
        roomKeyRef.current
      ) {
        syncEncryptedRecord({
          roomId: next.roomId,
          ownerId: next.userId,
          roomKeyB64: roomKeyRef.current,
          recordType: 'status_strip',
          data: { mood: next.myMood, parentsAround: next.parentsAround },
        }).catch(() => {});
      }
      if (
        (patch.parentsAround !== undefined ||
          patch.disguiseTheme !== undefined ||
          patch.stealthEnabled !== undefined) &&
        next.roomId
      ) {
        syncPushSettingsToCloud({
          roomId: next.roomId,
          parentsAround: next.parentsAround,
          disguiseTheme: next.disguiseTheme,
          stealthEnabled: Boolean(next.stealthEnabled),
        }).catch(() => {});
      }
    },
    [profile]
  );

  const updateCheatSheet = useCallback(
    async (patch: Partial<PartnerCheatSheet>) => {
      const next = { ...cheatSheet, ...patch };
      setCheatSheet(next);
      await AsyncStorage.setItem(STORAGE_KEYS.CHEAT_SHEET, JSON.stringify(next));
      if (profile?.roomId && profile?.userId && roomKeyRef.current) {
        syncEncryptedRecord({
          roomId: profile.roomId,
          ownerId: profile.userId,
          roomKeyB64: roomKeyRef.current,
          recordType: 'cheat_sheet',
          data: next,
        }).catch(() => {});
      }
    },
    [cheatSheet, profile?.roomId, profile?.userId]
  );

  const addDateEvent = useCallback(
    async (event: Omit<DateEvent, 'id'>) => {
      const next = [...dates, { ...event, id: `d-${Date.now()}` }];
      setDates(next);
      await AsyncStorage.setItem(STORAGE_KEYS.DATES, JSON.stringify(next));
      if (profile?.roomId && profile?.userId && roomKeyRef.current) {
        syncEncryptedRecord({
          roomId: profile.roomId,
          ownerId: profile.userId,
          roomKeyB64: roomKeyRef.current,
          recordType: 'date_event',
          data: next,
        }).catch(() => {});
      }
    },
    [dates, profile?.roomId, profile?.userId]
  );

  const updateDateEvent = useCallback(
    async (id: string, patch: Partial<Omit<DateEvent, 'id'>>) => {
      const next = dates.map((d) => (d.id === id ? { ...d, ...patch } : d));
      setDates(next);
      await AsyncStorage.setItem(STORAGE_KEYS.DATES, JSON.stringify(next));
      if (profile?.roomId && profile?.userId && roomKeyRef.current) {
        syncEncryptedRecord({
          roomId: profile.roomId,
          ownerId: profile.userId,
          roomKeyB64: roomKeyRef.current,
          recordType: 'date_event',
          data: next,
        }).catch(() => {});
      }
    },
    [dates, profile?.roomId, profile?.userId]
  );

  const deleteDateEvent = useCallback(
    async (id: string) => {
      const next = dates.filter((d) => d.id !== id);
      setDates(next);
      await AsyncStorage.setItem(STORAGE_KEYS.DATES, JSON.stringify(next));
      if (profile?.roomId && profile?.userId && roomKeyRef.current) {
        syncEncryptedRecord({
          roomId: profile.roomId,
          ownerId: profile.userId,
          roomKeyB64: roomKeyRef.current,
          recordType: 'date_event',
          data: next,
        }).catch(() => {});
      }
    },
    [dates, profile?.roomId, profile?.userId]
  );

  const addGiftIdea = useCallback(
    async (
      idea: string,
      sourceQuote: string,
      extras?: { url?: string; occasion?: string; notes?: string }
    ) => {
      const next: GiftIdea[] = [
        {
          id: `g-${Date.now()}`,
          idea,
          sourceQuote,
          detectedAt: 'Just now',
          isDone: false,
          url: extras?.url?.trim() || undefined,
          occasion: extras?.occasion?.trim() || undefined,
          notes: extras?.notes?.trim() || undefined,
        },
        ...giftIdeas,
      ];
      setGiftIdeas(next);
      await AsyncStorage.setItem(STORAGE_KEYS.GIFTS, JSON.stringify(next));
    },
    [giftIdeas]
  );

  const toggleGiftDone = useCallback(
    async (id: string) => {
      const next = giftIdeas.map((g) =>
        g.id === id ? { ...g, isDone: !g.isDone } : g
      );
      setGiftIdeas(next);
      await AsyncStorage.setItem(STORAGE_KEYS.GIFTS, JSON.stringify(next));
    },
    [giftIdeas]
  );

  const deleteGiftIdea = useCallback(
    async (id: string) => {
      const next = giftIdeas.filter((g) => g.id !== id);
      setGiftIdeas(next);
      await AsyncStorage.setItem(STORAGE_KEYS.GIFTS, JSON.stringify(next));
    },
    [giftIdeas]
  );

  const addWishItem = useCallback(
    async (item: { title: string; url?: string; notes?: string }) => {
      const trimmed = item.title.trim();
      if (!trimmed) return;
      const next: WishItem[] = [
        {
          id: `w-${Date.now()}`,
          title: trimmed,
          url: item.url?.trim() || undefined,
          notes: item.notes?.trim() || undefined,
          owner: 'me',
          isGot: false,
          createdAt: 'Just now',
        },
        ...wishList,
      ];
      setWishList(next);
      await AsyncStorage.setItem(STORAGE_KEYS.WISH_LIST, JSON.stringify(next));
      if (profile?.roomId && profile?.userId && roomKeyRef.current) {
        syncEncryptedRecord({
          roomId: profile.roomId,
          ownerId: profile.userId,
          roomKeyB64: roomKeyRef.current,
          recordType: 'wish_list',
          data: next,
        }).catch(() => {});
      }
    },
    [wishList, profile?.roomId, profile?.userId]
  );

  const toggleWishGot = useCallback(
    async (id: string) => {
      const next = wishList.map((w) =>
        w.id === id ? { ...w, isGot: !w.isGot } : w
      );
      setWishList(next);
      await AsyncStorage.setItem(STORAGE_KEYS.WISH_LIST, JSON.stringify(next));
    },
    [wishList]
  );

  const deleteWishItem = useCallback(
    async (id: string) => {
      const next = wishList.filter((w) => w.id !== id);
      setWishList(next);
      await AsyncStorage.setItem(STORAGE_KEYS.WISH_LIST, JSON.stringify(next));
      if (profile?.roomId && profile?.userId && roomKeyRef.current) {
        syncEncryptedRecord({
          roomId: profile.roomId,
          ownerId: profile.userId,
          roomKeyB64: roomKeyRef.current,
          recordType: 'wish_list',
          data: next,
        }).catch(() => {});
      }
    },
    [wishList, profile?.roomId, profile?.userId]
  );

  // Register Expo push token & sync stealth notification preferences when paired
  useEffect(() => {
    if (!profile?.isPaired || !profile?.roomId) return;
    if (profile.notificationsEnabled === false) {
      syncPushSettingsToCloud({
        roomId: profile.roomId,
        clearPushToken: true,
        parentsAround: profile.parentsAround,
        disguiseTheme: profile.disguiseTheme,
        stealthEnabled: Boolean(profile.stealthEnabled),
      }).catch(() => {});
      return;
    }
    let cancelled = false;
    registerForPushNotificationsAsync().then((token) => {
      if (cancelled || !token || !profile.roomId) return;
      syncPushSettingsToCloud({
        roomId: profile.roomId,
        pushToken: token,
        parentsAround: profile.parentsAround,
        disguiseTheme: profile.disguiseTheme,
        stealthEnabled: Boolean(profile.stealthEnabled),
      }).catch(() => {});
    });
    return () => {
      cancelled = true;
    };
  }, [
    profile?.isPaired,
    profile?.roomId,
    profile?.notificationsEnabled,
    profile?.stealthEnabled,
  ]);

  const maybeNotifyPartnerEvent = useCallback((event: StealthNotificationEvent) => {
    if (AppState.currentState === 'active') {
      if (!(event === 'message' && activeSanctuaryTabRef.current !== 'chat')) {
        return;
      }
    }
    const p = profileRef.current;
    if (!p || p.notificationsEnabled === false) return;
    if (p.parentsAround && p.suppressWhenParentsAround !== false) return;
    if (event === 'message' && p.notifyMessages === false) return;
    if (event === 'heartbeat' && p.notifyHeartbeats === false) return;
    if (event === 'click' && p.notifyClicks === false) return;
    if (event === 'daily_prompt' && p.notifyDailyPrompt === false) return;

    presentStealthNotification({
      event,
      disguiseTheme: p.disguiseTheme,
      stealthMode: p.notificationStealthMode ?? 'disguised',
      stealthEnabled: Boolean(p.stealthEnabled),
    }).catch(() => {});
  }, []);

  const lastPartnerSqueezeAtRef = useRef<string | null>(null);
  const livePulseSenderRef = useRef<(() => void) | null>(null);
  const lastLivePulseReceivedAtRef = useRef<number>(0);
  const deletedAlbumItemIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    AsyncStorage.getItem('aubade_deleted_album_item_ids')
      .then((raw) => {
        if (!raw) return;
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) {
          deletedAlbumItemIdsRef.current = new Set(arr.filter((x) => typeof x === 'string'));
        }
      })
      .catch(() => {});
  }, []);

  const sendLivePulse = useCallback(() => {
    livePulseSenderRef.current?.();
  }, []);

  const triggerSqueezeHaptic = useCallback(
    async (type: SqueezeType = 'squeeze', durationMs?: number) => {
      try {
        const clampedMs =
          typeof durationMs === 'number' && durationMs >= 350
            ? Math.min(12000, Math.max(350, Math.round(durationMs)))
            : 0;

        if (clampedMs > 0) {
          const beatInterval = 620;
          const beats = Math.max(1, Math.round(clampedMs / beatInterval));
          if (Platform.OS === 'android') {
            // Pure Vibration.vibrate pattern (do NOT call Haptics.impactAsync on Android, as it cancels Vibration.vibrate!)
            const pattern: number[] = [0];
            for (let i = 0; i < beats; i++) {
              pattern.push(130, 80, 220);
              if (i < beats - 1) pattern.push(190);
            }
            Vibration.vibrate(pattern);
            return;
          }
          for (let i = 0; i < beats; i++) {
            const offset = i * beatInterval;
            setTimeout(() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
              setTimeout(() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
              }, 130);
            }, offset);
          }
          return;
        }

        if (Platform.OS === 'android') {
          if (type === 'tap') {
            Vibration.vibrate(75);
          } else if (type === 'hug') {
            Vibration.vibrate([0, 220, 85, 280]);
          } else if (type === 'kiss') {
            Vibration.vibrate([0, 65, 65, 65, 65, 110]);
          } else {
            // Rich single lub-dub heartbeat beat (no Haptics call to avoid cancelling Vibration)
            Vibration.vibrate([0, 130, 80, 220]);
          }
        } else {
          if (type === 'tap') {
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          } else if (type === 'hug') {
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
            setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {}), 180);
          } else if (type === 'kiss') {
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}), 90);
            setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {}), 180);
          } else {
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
            setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {}), 130);
          }
        }
      } catch {}
    },
    []
  );

  // Subscribe to live Supabase Realtime messages & partner pairing when in sanctuary
  useEffect(() => {
    const roomId = profile?.roomId;
    const userId = profile?.userId;
    const roomKey = roomKeyRef.current;
    if (!roomId || !userId || !roomKey || unlockState !== 'sanctuary') return;

    // Self-heal room key if partner sealed a key envelope after we joined
    getSecureItem(SECURE_KEYS.IDENTITY_SK).then(async (sk) => {
      if (!sk) return;
      const unsealed = await fetchAndUnsealRoomKey({
        roomId,
        myUserId: userId,
        mySecretKeyB64: sk,
      }).catch(() => null);
      if (unsealed && unsealed !== roomKeyRef.current) {
        roomKeyRef.current = unsealed;
        await setSecureItem(SECURE_KEYS.ROOM_KEY, unsealed);
        setRoomKeyVersion((v) => v + 1);
        const healedMsgs = await fetchCloudMessages({
          roomId,
          myUserId: userId,
          roomKeyB64: unsealed,
        });
        if (healedMsgs.length > 0) {
          setMessages((prev) => {
            const seen = new Set(prev.map((m) => m.id));
            const merged = [...prev];
            for (const cm of healedMsgs) {
              if (!seen.has(cm.id)) merged.push(cm);
            }
            return merged;
          });
        }
      }
    });

    // Fetch any messages sent while disguised/offline
    fetchCloudMessages({ roomId, myUserId: userId, roomKeyB64: roomKey }).then(
      (cloudMsgs) => {
        if (cloudMsgs.length > 0) {
          setMessages((prev) => {
            const seen = new Set(prev.map((m) => m.id));
            const merged = [...prev];
            for (const cm of cloudMsgs) {
              if (!seen.has(cm.id)) merged.push(cm);
            }
            return merged;
          });
        }
      }
    );

    // If waiting for partner, check if partner joined & seal room key
    if (!profile.isPaired) {
      getSecureItem(SECURE_KEYS.IDENTITY_SK).then((sk) => {
        if (!sk) return;
        checkPartnerJoinedAndSealKey({
          roomId,
          myUserId: userId,
          mySecretKeyB64: sk,
          roomMasterKeyB64: roomKey,
        }).then((sealed) => {
          if (sealed) {
            const updated = { ...profile, isPaired: true };
            setProfile(updated);
            AsyncStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(updated)).catch(
              () => {}
            );
          }
        });
      });
    }

    const unsub = subscribeToRoomMessages({
      roomId,
      myUserId: userId,
      roomKeyB64: roomKey,
      onMessage: async (incoming) => {
        setMessages((prev) => {
          const next = [...prev, incoming];
          AsyncStorage.setItem(STORAGE_KEYS.MESSAGES, JSON.stringify(next)).catch(() => {});
          return next;
        });
        maybeNotifyPartnerEvent('message');
        const aiEntitled = Boolean(profile.isPro && profile.localAiOptIn);
        if (aiEntitled) {
          extractChatInsightsAsync(incoming.text, 'partner', true)
            .then((insights) => {
              if (profile.aiGiftRadarEnabled && insights.giftHint) {
                const hint = insights.giftHint;
                setGiftIdeas((prev) => {
                  if (prev.some((g) => g.idea.toLowerCase() === hint.toLowerCase())) return prev;
                  return [
                    {
                      id: `g-${Date.now()}`,
                      idea: hint,
                      sourceQuote: incoming.text,
                      detectedAt: 'Just now · On-device AI',
                      isDone: false,
                    },
                    ...prev,
                  ];
                });
              }
              if (insights.partnerFact) {
                const pf = insights.partnerFact;
                setPartnerFacts((prev) => {
                  if (
                    prev.some(
                      (f) =>
                        f.label.toLowerCase() === pf.label.toLowerCase() &&
                        f.value.toLowerCase() === pf.value.toLowerCase()
                    )
                  ) {
                    return prev;
                  }
                  const nextFacts: PartnerFact[] = [
                    {
                      id: `pf-${Date.now()}`,
                      category: pf.category,
                      label: pf.label,
                      value: pf.value,
                      sourceQuote: incoming.text,
                      savedAt: 'Auto-saved · On-device AI',
                    },
                    ...prev,
                  ];
                  AsyncStorage.setItem(STORAGE_KEYS.PARTNER_FACTS, JSON.stringify(nextFacts)).catch(() => {});
                  return nextFacts;
                });
              }
              if (insights.meetupIdea) {
                const mu = insights.meetupIdea;
                setMeetupItems((prev) => {
                  if (prev.some((m) => m.title.toLowerCase() === mu.title.toLowerCase())) return prev;
                  const nextMeetups: MeetupItem[] = [
                    {
                      id: `mu-${Date.now()}`,
                      title: mu.title,
                      done: false,
                      category: mu.category,
                      addedBy: 'partner',
                    },
                    ...prev,
                  ];
                  AsyncStorage.setItem(STORAGE_KEYS.MEETUP_LIST, JSON.stringify(nextMeetups)).catch(() => {});
                  return nextMeetups;
                });
              }
            })
            .catch(() => {});
        }
      },
      onUpdate: (updated) => {
        setMessages((prev) => {
          const next = prev.map((m) => (m.id === updated.id ? updated : m));
          AsyncStorage.setItem(STORAGE_KEYS.MESSAGES, JSON.stringify(next)).catch(() => {});
          return next;
        });
      },
      onDelete: (deletedId) => {
        setMessages((prev) => {
          const next = prev.filter((m) => m.id !== deletedId);
          AsyncStorage.setItem(STORAGE_KEYS.MESSAGES, JSON.stringify(next)).catch(() => {});
          return next;
        });
      },
    });

    const unsubRecords = subscribeToRoomRecords({
      roomId,
      myUserId: userId,
      roomKeyB64: roomKey,
      onRecord: (recordType, data) => {
        if (recordType === 'cheat_sheet' && data) {
          setCheatSheet(data as PartnerCheatSheet);
        } else if (recordType === 'date_event' && Array.isArray(data)) {
          setDates(data as DateEvent[]);
        } else if (recordType === 'status_strip' && data) {
          const patch = data as { mood?: string; parentsAround?: boolean };
          setProfile((prev) =>
            prev
              ? {
                  ...prev,
                  partnerMood: patch.mood ?? prev.partnerMood,
                  partnerAvailability: patch.parentsAround
                    ? 'parents_around'
                    : 'free',
                }
              : prev
          );
        } else if (recordType === 'squeeze' && data) {
          const inc = data as SqueezeState;
          if (inc.lastAt && lastPartnerSqueezeAtRef.current === inc.lastAt) return;
          if (inc.lastAt) lastPartnerSqueezeAtRef.current = inc.lastAt;
          const nextSqueeze: SqueezeState = { ...inc, lastFrom: 'partner' };
          setSqueeze(nextSqueeze);
          AsyncStorage.setItem(STORAGE_KEYS.SQUEEZE, JSON.stringify(nextSqueeze)).catch(() => {});
          const feltLiveRecently =
            Date.now() - lastLivePulseReceivedAtRef.current < 2500;
          if (!feltLiveRecently) {
            triggerSqueezeHaptic(inc.lastType ?? 'squeeze', inc.durationMs);
          }
          maybeNotifyPartnerEvent('heartbeat');
        } else if (recordType === 'daily_q' && data) {
          const inc = data as { index: number; prompt: string; myAnswer?: string };
          setDailyQuestion((prev) =>
            prev.index === inc.index
              ? { ...prev, partnerAnswer: inc.myAnswer }
              : { index: inc.index, prompt: inc.prompt, partnerAnswer: inc.myAnswer }
          );
          if (inc.myAnswer) maybeNotifyPartnerEvent('daily_prompt');
        } else if (recordType === 'photo_drop' && data) {
          const inc = data as PhotoDrop;
          const resolveAndApply = async () => {
            let resolvedUri = inc.uri;
            if (
              inc.storagePath &&
              inc.fileKey &&
              inc.fileNonce &&
              (!resolvedUri || resolvedUri.startsWith('file://'))
            ) {
              const dec = await downloadAndDecryptMedia({
                storagePath: inc.storagePath,
                fileKeyB64: inc.fileKey,
                fileNonceB64: inc.fileNonce,
                mimeType: 'image/jpeg',
              }).catch(() => null);
              if (dec) resolvedUri = dec;
            }
            setGlimpses((prev) => {
              const next = [
                { ...inc, uri: resolvedUri, sender: 'partner' as const },
                ...prev.filter((g) => g.id !== inc.id),
              ];
              AsyncStorage.setItem(STORAGE_KEYS.PHOTO_DROP, JSON.stringify(next)).catch(
                () => {}
              );
              return next;
            });
          };
          resolveAndApply();
          maybeNotifyPartnerEvent('click');
        } else if (
          recordType === 'album_items' &&
          (Array.isArray(data) ||
            (data && typeof data === 'object' && Array.isArray((data as { items?: unknown }).items)))
        ) {
          const payloadObj = Array.isArray(data)
            ? { items: data as AlbumItem[], deletedIds: [] as string[] }
            : (data as { items: AlbumItem[]; deletedIds?: string[] });
          if (Array.isArray(payloadObj.deletedIds)) {
            for (const did of payloadObj.deletedIds) {
              deletedAlbumItemIdsRef.current.add(did);
            }
            AsyncStorage.setItem(
              'aubade_deleted_album_item_ids',
              JSON.stringify(Array.from(deletedAlbumItemIdsRef.current))
            ).catch(() => {});
          }
          const incoming = payloadObj.items.filter(
            (it) => !deletedAlbumItemIdsRef.current.has(it.id)
          );
          const mergeAlbumItems = async () => {
            const hydrated = await Promise.all(
              incoming.map(async (it) => {
                if (
                  it.storagePath &&
                  it.fileKey &&
                  it.fileNonce &&
                  (!it.localUri || it.localUri.startsWith('file://'))
                ) {
                  const dec = await downloadAndDecryptMedia({
                    storagePath: it.storagePath,
                    fileKeyB64: it.fileKey,
                    fileNonceB64: it.fileNonce,
                    mimeType: it.mimeType,
                  }).catch(() => null);
                  if (dec) return { ...it, localUri: dec, isCachedLocally: true };
                }
                return it;
              })
            );
            setAlbumItems((prev) => {
              const byId = new Map<string, AlbumItem>();
              for (const p of prev) {
                if (!deletedAlbumItemIdsRef.current.has(p.id)) byId.set(p.id, p);
              }
              for (const h of hydrated) {
                if (deletedAlbumItemIdsRef.current.has(h.id)) continue;
                const existing = byId.get(h.id);
                byId.set(h.id, {
                  ...h,
                  localUri: existing?.localUri?.startsWith('file://')
                    ? existing.localUri
                    : h.localUri ?? existing?.localUri,
                });
              }
              const next = Array.from(byId.values());
              AsyncStorage.setItem(STORAGE_KEYS.ALBUM_ITEMS, JSON.stringify(next)).catch(
                () => {}
              );
              return next;
            });
          };
          mergeAlbumItems();
        } else if (recordType === 'albums' && Array.isArray(data)) {
          const nextAlbums = data as Album[];
          setAlbums(nextAlbums);
          AsyncStorage.setItem(STORAGE_KEYS.ALBUMS, JSON.stringify(nextAlbums)).catch(
            () => {}
          );
        } else if (recordType === 'meetup_list' && Array.isArray(data)) {
          setMeetupItems(data as MeetupItem[]);
        } else if (recordType === 'saved_links' && Array.isArray(data)) {
          setSavedLinks(data as SavedLinkItem[]);
        } else if (recordType === 'wish_list' && Array.isArray(data)) {
          setWishList((prev) => {
            const incoming = data as WishItem[];
            // Keep partner's items from cloud (marked as 'partner') + our local 'me' items
            const myItems = prev.filter((w) => w.owner === 'me');
            const partnerItems = incoming
              .filter((w) => w.owner === 'me')
              .map((w) => ({ ...w, owner: 'partner' as const }));
            return [...partnerItems, ...myItems];
          });
        }
      },
    });

    // Hydrate latest shared encrypted records on unlock & poll every 8s (only when active) as WebSocket fallback
    let syncInFlight = false;
    const syncLatestFromCloud = () => {
      if (syncInFlight || AppState.currentState !== 'active') return;
      const activeKey = roomKeyRef.current;
      if (!activeKey) return;
      syncInFlight = true;
      Promise.allSettled([
        fetchCloudMessages({ roomId, myUserId: userId, roomKeyB64: activeKey }).then(
        (cloudMsgs) => {
          if (cloudMsgs.length === 0) return;
          setMessages((prev) => {
            const seen = new Set(prev.map((m) => m.id));
            let changed = false;
            const merged = [...prev];
            for (const cm of cloudMsgs) {
              if (!seen.has(cm.id)) {
                merged.push(cm);
                changed = true;
              }
            }
            if (!changed) return prev;
            merged.sort(
              (a, b) =>
                new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
            );
            AsyncStorage.setItem(STORAGE_KEYS.MESSAGES, JSON.stringify(merged)).catch(
              () => {}
            );
            return merged;
          });
        }
      ),
      fetchCloudRecords({ roomId, roomKeyB64: activeKey }).then((recs) => {
        const seen = new Set<string>();
        const seenPhotoIds = new Set<string>();
        for (const r of recs) {
          if (
            (r.recordType === 'squeeze' ||
              r.recordType === 'status_strip' ||
              r.recordType === 'photo_drop') &&
            r.ownerId === userId
          ) {
            continue;
          }
          if (r.recordType === 'album_items') {
            const ownerKey = `album_items:${r.ownerId ?? 'anon'}`;
            if (seen.has(ownerKey)) continue;
            seen.add(ownerKey);
          } else if (r.recordType !== 'photo_drop') {
            if (seen.has(r.recordType)) continue;
            seen.add(r.recordType);
          }
          if (r.recordType === 'cheat_sheet' && r.data) {
            setCheatSheet(r.data as PartnerCheatSheet);
          } else if (r.recordType === 'date_event' && Array.isArray(r.data)) {
            setDates(r.data as DateEvent[]);
          } else if (r.recordType === 'meetup_list' && Array.isArray(r.data)) {
            setMeetupItems(r.data as MeetupItem[]);
          } else if (r.recordType === 'saved_links' && Array.isArray(r.data)) {
            setSavedLinks(r.data as SavedLinkItem[]);
          } else if (r.recordType === 'albums' && Array.isArray(r.data)) {
            const nextAlbums = r.data as Album[];
            setAlbums(nextAlbums);
            AsyncStorage.setItem(STORAGE_KEYS.ALBUMS, JSON.stringify(nextAlbums)).catch(
              () => {}
            );
          } else if (
            r.recordType === 'album_items' &&
            (Array.isArray(r.data) ||
              (r.data &&
                typeof r.data === 'object' &&
                Array.isArray((r.data as { items?: unknown }).items)))
          ) {
            const payloadObj = Array.isArray(r.data)
              ? { items: r.data as AlbumItem[], deletedIds: [] as string[] }
              : (r.data as { items: AlbumItem[]; deletedIds?: string[] });
            if (Array.isArray(payloadObj.deletedIds)) {
              for (const did of payloadObj.deletedIds) {
                deletedAlbumItemIdsRef.current.add(did);
              }
              AsyncStorage.setItem(
                'aubade_deleted_album_item_ids',
                JSON.stringify(Array.from(deletedAlbumItemIdsRef.current))
              ).catch(() => {});
            }
            const incoming = payloadObj.items.filter(
              (it) => !deletedAlbumItemIdsRef.current.has(it.id)
            );
            Promise.all(
              incoming.map(async (it) => {
                if (
                  it.storagePath &&
                  it.fileKey &&
                  it.fileNonce &&
                  (!it.localUri || it.localUri.startsWith('file://'))
                ) {
                  const dec = await downloadAndDecryptMedia({
                    storagePath: it.storagePath,
                    fileKeyB64: it.fileKey,
                    fileNonceB64: it.fileNonce,
                    mimeType: it.mimeType,
                  }).catch(() => null);
                  if (dec) return { ...it, localUri: dec, isCachedLocally: true };
                }
                return it;
              })
            ).then((hydrated) => {
              setAlbumItems((prev) => {
                const byId = new Map<string, AlbumItem>();
                for (const p of prev) {
                  if (!deletedAlbumItemIdsRef.current.has(p.id)) byId.set(p.id, p);
                }
                for (const h of hydrated) {
                  if (deletedAlbumItemIdsRef.current.has(h.id)) continue;
                  const existing = byId.get(h.id);
                  byId.set(h.id, {
                    ...h,
                    localUri: existing?.localUri?.startsWith('file://')
                      ? existing.localUri
                      : h.localUri ?? existing?.localUri,
                  });
                }
                const next = Array.from(byId.values());
                AsyncStorage.setItem(
                  STORAGE_KEYS.ALBUM_ITEMS,
                  JSON.stringify(next)
                ).catch(() => {});
                return next;
              });
            });
          } else if (r.recordType === 'photo_drop' && r.data && r.ownerId !== userId) {
            const inc = r.data as PhotoDrop;
            if (!inc?.id || seenPhotoIds.has(inc.id)) continue;
            seenPhotoIds.add(inc.id);
            const expMs = inc.expiresAt
              ? new Date(inc.expiresAt).getTime()
              : new Date(inc.createdAt).getTime() + 86400000;
            if (expMs <= Date.now()) continue;
            (async () => {
              let resolvedUri = inc.uri;
              if (
                inc.storagePath &&
                inc.fileKey &&
                inc.fileNonce &&
                (!resolvedUri || resolvedUri.startsWith('file://'))
              ) {
                const dec = await downloadAndDecryptMedia({
                  storagePath: inc.storagePath,
                  fileKeyB64: inc.fileKey,
                  fileNonceB64: inc.fileNonce,
                  mimeType: 'image/jpeg',
                }).catch(() => null);
                if (dec) resolvedUri = dec;
              }
              setGlimpses((prev) => {
                const existing = prev.find((g) => g.id === inc.id);
                if (
                  existing &&
                  existing.uri &&
                  !existing.uri.startsWith('file://') &&
                  existing.reaction === inc.reaction &&
                  existing.savedToAlbum === inc.savedToAlbum
                ) {
                  return prev;
                }
                const nowMs = Date.now();
                const next = [
                  { ...inc, uri: resolvedUri, sender: 'partner' as const },
                  ...prev.filter((g) => g.id !== inc.id),
                ]
                  .filter((g) => {
                    const exp = g.expiresAt
                      ? new Date(g.expiresAt).getTime()
                      : new Date(g.createdAt).getTime() + 86400000;
                    return exp > nowMs;
                  })
                  .sort(
                    (a, b) =>
                      new Date(b.createdAt).getTime() -
                      new Date(a.createdAt).getTime()
                  );
                AsyncStorage.setItem(STORAGE_KEYS.PHOTO_DROP, JSON.stringify(next)).catch(
                  () => {}
                );
                return next;
              });
            })();
          } else if (r.recordType === 'squeeze' && r.data && r.ownerId !== userId) {
            const inc = r.data as SqueezeState;
            if (inc.lastAt && lastPartnerSqueezeAtRef.current === inc.lastAt) continue;
            if (inc.lastAt) lastPartnerSqueezeAtRef.current = inc.lastAt;
            setSqueeze((prev) => {
              if (prev.lastAt === inc.lastAt && prev.lastFrom === 'partner') {
                return prev;
              }
              if (
                prev.lastAt &&
                inc.lastAt &&
                new Date(prev.lastAt).getTime() >= new Date(inc.lastAt).getTime()
              ) {
                return prev;
              }
              const nextSqueeze: SqueezeState = { ...inc, lastFrom: 'partner' };
              AsyncStorage.setItem(
                STORAGE_KEYS.SQUEEZE,
                JSON.stringify(nextSqueeze)
              ).catch(() => {});
              const isFresh =
                Boolean(inc.lastAt) &&
                Date.now() - new Date(inc.lastAt!).getTime() < 90_000;
              const feltLiveRecently =
                Date.now() - lastLivePulseReceivedAtRef.current < 2500;
              if (isFresh && !feltLiveRecently) {
                triggerSqueezeHaptic(inc.lastType ?? 'squeeze', inc.durationMs);
              }
              return nextSqueeze;
            });
          } else if (
            r.recordType === 'status_strip' &&
            r.data &&
            r.ownerId !== userId
          ) {
            const patch = r.data as { mood?: string; parentsAround?: boolean };
            setProfile((prev) =>
              prev
                ? {
                    ...prev,
                    partnerMood: patch.mood ?? prev.partnerMood,
                    partnerAvailability: patch.parentsAround
                      ? 'parents_around'
                      : 'free',
                  }
                : prev
            );
          }
        }
      }),
      ]).finally(() => {
        syncInFlight = false;
      });
    };

    const livePulse = subscribeToLivePulse({
      roomId,
      myUserId: userId,
      onPartnerPulse: () => {
        lastLivePulseReceivedAtRef.current = Date.now();
        triggerSqueezeHaptic('squeeze');
      },
    });
    livePulseSenderRef.current = livePulse.sendPulse;

    syncLatestFromCloud();
    const pollTimer = setInterval(syncLatestFromCloud, 8000);
    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') syncLatestFromCloud();
    });

    return () => {
      clearInterval(pollTimer);
      appStateSub.remove();
      livePulseSenderRef.current = null;
      livePulse.unsubscribe();
      unsub();
      unsubRecords();
    };
  }, [profile?.roomId, profile?.userId, unlockState, roomKeyVersion, triggerSqueezeHaptic]);

  const sendMessage = useCallback(
    async (
      text: string,
    opts?: {
      sender?: 'me' | 'partner';
      messageType?: 'text' | 'voice' | 'image';
      isViewOnce?: boolean;
      isWhisper?: boolean;
      imageUri?: string;
      replyTo?: {
        id: string;
        sender: 'me' | 'partner';
        text: string;
        clickId?: string;
        imageUri?: string;
      };
      voiceDurationSec?: number;
      audioUri?: string;
    }
  ) => {
      const key = roomKeyRef.current ?? generateRoomMasterKey();
      const { ciphertext, nonce } = encryptWithRoomKey(text, key);
      const sender = opts?.sender ?? 'me';

      const msg: ChatMessage = {
        id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        sender,
        text,
        ciphertext,
        nonce,
        createdAt: new Date().toISOString(),
        messageType: opts?.messageType ?? 'text',
        isViewOnce: opts?.isViewOnce ?? false,
        isWhisper: opts?.isWhisper ?? false,
        imageUri: opts?.imageUri,
        replyTo: opts?.replyTo,
        viewed: false,
        voiceDurationSec: opts?.voiceDurationSec,
        audioUri: opts?.audioUri,
      };

      const next = [...messages, msg];
      setMessages(next);
      await AsyncStorage.setItem(STORAGE_KEYS.MESSAGES, JSON.stringify(next));

      // Opt-In Pro On-Device AI extraction (runs only when user is Pro & opted in)
      const aiEntitled = Boolean(profile?.isPro && profile?.localAiOptIn);
      if (aiEntitled) {
        extractChatInsightsAsync(text, sender, true)
          .then(async (insights) => {
            if (sender === 'partner' && profile?.aiGiftRadarEnabled && insights.giftHint) {
              await addGiftIdea(insights.giftHint, text);
            }
            if (sender === 'partner' && insights.partnerFact) {
              const pf = insights.partnerFact;
              setPartnerFacts((prev) => {
                if (
                  prev.some(
                    (f) =>
                      f.label.toLowerCase() === pf.label.toLowerCase() &&
                      f.value.toLowerCase() === pf.value.toLowerCase()
                  )
                ) {
                  return prev;
                }
                const nextFacts: PartnerFact[] = [
                  {
                    id: `pf-${Date.now()}`,
                    category: pf.category,
                    label: pf.label,
                    value: pf.value,
                    sourceQuote: text,
                    savedAt: 'Auto-saved · On-device AI',
                  },
                  ...prev,
                ];
                AsyncStorage.setItem(STORAGE_KEYS.PARTNER_FACTS, JSON.stringify(nextFacts)).catch(() => {});
                return nextFacts;
              });
            }
            if (insights.meetupIdea) {
              const mu = insights.meetupIdea;
              setMeetupItems((prev) => {
                if (prev.some((m) => m.title.toLowerCase() === mu.title.toLowerCase())) return prev;
                const updated: MeetupItem[] = [
                  {
                    id: `mu-${Date.now()}`,
                    title: mu.title,
                    done: false,
                    category: mu.category,
                    addedBy: sender === 'partner' ? 'partner' : 'me',
                  },
                  ...prev,
                ];
                AsyncStorage.setItem(STORAGE_KEYS.MEETUP_LIST, JSON.stringify(updated)).catch(() => {});
                return updated;
              });
            }
          })
          .catch(() => {});
      }

      // Auto-capture shared URLs (Spotify, Reels, Maps, YouTube) into Saved for Us
      if (/https?:\/\/\S+/i.test(text)) {
        const urlMatch = text.match(/https?:\/\/\S+/i);
        const url = urlMatch ? urlMatch[0] : undefined;
        const lower = text.toLowerCase();
        const category: SavedLinkItem['category'] =
          lower.includes('spotify') || lower.includes('music.apple')
            ? 'song'
            : lower.includes('instagram') || lower.includes('tiktok') || lower.includes('reel')
              ? 'reel'
              : lower.includes('netflix') || lower.includes('youtube')
                ? 'watch'
                : 'link';
        const title = url
          ? text.replace(url, '').trim() || url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]
          : text;
        const linkItem: SavedLinkItem = {
          id: `sl-${Date.now()}`,
          title,
          url,
          category,
          done: false,
          createdAt: 'From Chat',
        };
        setSavedLinks((prev) => {
          const updated = [linkItem, ...prev];
          AsyncStorage.setItem(STORAGE_KEYS.SAVED_LINKS, JSON.stringify(updated)).catch(() => {});
          return updated;
        });
      }

      // Dispatch E2EE message to Supabase Realtime if connected
      if (sender === 'me' && profile?.roomId && profile?.userId && roomKeyRef.current) {
        sendEncryptedMessageToCloud({
          roomId: profile.roomId,
          senderId: profile.userId,
          roomKeyB64: roomKeyRef.current,
          message: msg,
        })
          .then((cloudRes) => {
            if (!cloudRes?.id) return;
            setMessages((prev) => {
              const swapped = prev.map((m) =>
                m.id === msg.id ? { ...m, id: cloudRes.id } : m
              );
              AsyncStorage.setItem(STORAGE_KEYS.MESSAGES, JSON.stringify(swapped)).catch(
                () => {}
              );
              return swapped;
            });
          })
          .catch(() => {});
      }
    },
    [messages, profile?.aiGiftRadarEnabled, profile?.roomId, profile?.userId, addGiftIdea, partnerFacts]
  );

  const editMessage = useCallback(
    async (messageId: string, newText: string) => {
      const trimmed = newText.trim();
      if (!trimmed) return;
      const key = roomKeyRef.current ?? 'local-dev-key';
      const enc = encryptWithRoomKey(trimmed, key);
      let updatedMsg: ChatMessage | undefined;
      setMessages((prev) => {
        const next = prev.map((m) => {
          if (m.id !== messageId) return m;
          updatedMsg = {
            ...m,
            text: trimmed,
            ciphertext: enc.ciphertext,
            nonce: enc.nonce,
          };
          return updatedMsg;
        });
        AsyncStorage.setItem(STORAGE_KEYS.MESSAGES, JSON.stringify(next)).catch(() => {});
        return next;
      });
      if (updatedMsg && profile?.roomId && roomKeyRef.current) {
        updateCloudMessage({
          roomId: profile.roomId,
          messageId,
          roomKeyB64: roomKeyRef.current,
          message: updatedMsg,
        }).catch(() => {});
      }
    },
    [profile?.roomId]
  );

  const deleteMessage = useCallback(
    async (messageId: string) => {
      setMessages((prev) => {
        const next = prev.filter((m) => m.id !== messageId);
        AsyncStorage.setItem(STORAGE_KEYS.MESSAGES, JSON.stringify(next)).catch(() => {});
        return next;
      });
      if (profile?.roomId) {
        deleteCloudMessage({
          roomId: profile.roomId,
          messageId,
        }).catch(() => {});
      }
    },
    [profile?.roomId]
  );

  const markViewOnceRead = useCallback(
    async (messageId: string) => {
      const next = messages.map((m) =>
        m.id === messageId ? { ...m, viewed: true, text: 'Opened view-once item' } : m
      );
      setMessages(next);
      await AsyncStorage.setItem(STORAGE_KEYS.MESSAGES, JSON.stringify(next));
      const updated = next.find((m) => m.id === messageId);
      if (updated && profile?.roomId && roomKeyRef.current) {
        updateCloudMessage({
          roomId: profile.roomId,
          messageId,
          roomKeyB64: roomKeyRef.current,
          message: updated,
          markViewed: true,
        }).catch(() => {});
      }
    },
    [messages, profile?.roomId]
  );

  const toggleMessageReaction = useCallback(
    async (messageId: string, emoji: string) => {
      let updatedMsg: ChatMessage | undefined;
      setMessages((prev) => {
        const next = prev.map((m) => {
          if (m.id !== messageId) return m;
          if (m.reaction === emoji) {
            const { reaction: _removed, ...rest } = m;
            updatedMsg = rest;
            return rest;
          }
          updatedMsg = { ...m, reaction: emoji };
          return updatedMsg;
        });
        AsyncStorage.setItem(STORAGE_KEYS.MESSAGES, JSON.stringify(next)).catch(
          () => {}
        );
        return next;
      });
      if (updatedMsg && profile?.roomId && roomKeyRef.current) {
        updateCloudMessage({
          roomId: profile.roomId,
          messageId,
          roomKeyB64: roomKeyRef.current,
          message: updatedMsg,
        }).catch(() => {});
      }
    },
    [profile?.roomId]
  );

  const sendSqueeze = useCallback(
    async (type: SqueezeType = 'squeeze', durationMs?: number) => {
      if (!durationMs || durationMs < 350) {
        await triggerSqueezeHaptic(type);
      }
      const next: SqueezeState = {
        lastFrom: 'me',
        lastType: type,
        lastAt: new Date().toISOString(),
        countToday: squeeze.countToday + 1,
        ...(durationMs ? { durationMs: Math.round(durationMs) } : {}),
      };
      setSqueeze(next);
      await AsyncStorage.setItem(STORAGE_KEYS.SQUEEZE, JSON.stringify(next));
      if (profile?.roomId && profile?.userId && roomKeyRef.current) {
        syncEncryptedRecord({
          roomId: profile.roomId,
          ownerId: profile.userId,
          roomKeyB64: roomKeyRef.current,
          recordType: 'squeeze',
          data: next,
        }).catch(() => {});
      }
    },
    [squeeze.countToday, profile?.roomId, profile?.userId]
  );

  const rememberMessageAsFact = useCallback(
    async (
      text: string,
      options?: { messageId?: string; label?: string }
    ): Promise<PartnerFact> => {
      const trimmed = text.trim();
      const aiEntitled = Boolean(profile?.isPro && profile?.localAiOptIn);
      const insights =
        !options?.label && aiEntitled
          ? await extractChatInsightsAsync(trimmed, 'partner', true).catch(() => null)
          : null;
      const pf = insights?.partnerFact;
      const fact: PartnerFact = {
        id: `pf-${Date.now()}`,
        category: pf?.category ?? 'note',
        label: options?.label?.trim() || pf?.label || 'Note',
        value: pf?.value ?? trimmed,
        sourceQuote: trimmed,
        messageId: options?.messageId,
        savedAt: aiEntitled && !options?.label ? 'Just now · On-device AI' : 'Just now',
      };
      const next = [fact, ...partnerFacts];
      setPartnerFacts(next);
      await AsyncStorage.setItem(STORAGE_KEYS.PARTNER_FACTS, JSON.stringify(next));
      return fact;
    },
    [partnerFacts, profile?.isPro, profile?.localAiOptIn]
  );

  const deletePartnerFact = useCallback(
    async (id: string) => {
      const next = partnerFacts.filter((f) => f.id !== id);
      setPartnerFacts(next);
      await AsyncStorage.setItem(STORAGE_KEYS.PARTNER_FACTS, JSON.stringify(next));
    },
    [partnerFacts]
  );

  const addSavedLink = useCallback(
    async (
      input:
        | string
        | {
            title: string;
            url?: string;
            notes?: string;
            listName?: string;
            itemType?: SavedLinkItem['itemType'];
            category?: SavedLinkItem['category'];
          }
    ) => {
      let title = '';
      let url: string | undefined;
      let notes: string | undefined;
      let listName: string | undefined;
      let itemType: SavedLinkItem['itemType'];
      let category: SavedLinkItem['category'] = 'link';

      if (typeof input === 'string') {
        const trimmed = input.trim();
        if (!trimmed) return;
        const urlMatch = trimmed.match(/https?:\/\/\S+/i);
        url = urlMatch ? urlMatch[0] : undefined;
        const lower = trimmed.toLowerCase();
        if (lower.includes('spotify') || lower.includes('music.apple') || lower.includes('song')) {
          category = 'song';
          itemType = 'song';
          listName = 'Songs';
        } else if (lower.includes('instagram') || lower.includes('tiktok') || lower.includes('reel')) {
          category = 'reel';
          itemType = 'link';
          listName = 'Links';
        } else if (lower.includes('netflix') || lower.includes('youtube') || lower.includes('movie')) {
          category = 'watch';
          itemType = 'watch';
          listName = 'Watch Together';
        } else {
          itemType = 'link';
          listName = 'Links';
        }
        title = url
          ? trimmed.replace(url, '').trim() || url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]
          : trimmed;
      } else {
        url = input.url?.trim() || undefined;
        notes = input.notes?.trim() || undefined;
        listName = input.listName?.trim() || undefined;
        itemType = input.itemType ?? (input.category === 'place' ? 'place' : input.category === 'watch' ? 'watch' : input.category === 'song' ? 'song' : 'link');
        category = input.category ?? (itemType === 'note' ? 'link' : itemType === 'watch' ? 'watch' : itemType === 'song' ? 'song' : itemType === 'place' ? 'place' : 'link');
        title =
          input.title.trim() ||
          (url ? url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0] : '');
        if (!title) return;
      }

      const item: SavedLinkItem = {
        id: `sl-${Date.now()}`,
        title,
        url,
        notes,
        listName,
        itemType,
        category,
        done: false,
        createdAt: 'Just now',
      };
      const next = [item, ...savedLinks];
      setSavedLinks(next);
      await AsyncStorage.setItem(STORAGE_KEYS.SAVED_LINKS, JSON.stringify(next));
      if (profile?.roomId && profile?.userId && roomKeyRef.current) {
        syncEncryptedRecord({
          roomId: profile.roomId,
          ownerId: profile.userId,
          roomKeyB64: roomKeyRef.current,
          recordType: 'saved_links',
          data: next,
        }).catch(() => {});
      }
    },
    [savedLinks, profile?.roomId, profile?.userId]
  );

  const toggleSavedLink = useCallback(
    async (id: string) => {
      const next = savedLinks.map((it) => (it.id === id ? { ...it, done: !it.done } : it));
      setSavedLinks(next);
      await AsyncStorage.setItem(STORAGE_KEYS.SAVED_LINKS, JSON.stringify(next));
      if (profile?.roomId && profile?.userId && roomKeyRef.current) {
        syncEncryptedRecord({
          roomId: profile.roomId,
          ownerId: profile.userId,
          roomKeyB64: roomKeyRef.current,
          recordType: 'saved_links',
          data: next,
        }).catch(() => {});
      }
    },
    [savedLinks, profile?.roomId, profile?.userId]
  );

  const deleteSavedLink = useCallback(
    async (id: string) => {
      const next = savedLinks.filter((it) => it.id !== id);
      setSavedLinks(next);
      await AsyncStorage.setItem(STORAGE_KEYS.SAVED_LINKS, JSON.stringify(next));
      if (profile?.roomId && profile?.userId && roomKeyRef.current) {
        syncEncryptedRecord({
          roomId: profile.roomId,
          ownerId: profile.userId,
          roomKeyB64: roomKeyRef.current,
          recordType: 'saved_links',
          data: next,
        }).catch(() => {});
      }
    },
    [savedLinks, profile?.roomId, profile?.userId]
  );

  const answerDailyQuestion = useCallback(
    async (answer: string) => {
      const trimmed = answer.trim();
      if (!trimmed) return;
      const next: DailyQuestionState = {
        ...dailyQuestion,
        myAnswer: trimmed,
      };
      setDailyQuestion(next);
      await AsyncStorage.setItem(STORAGE_KEYS.DAILY_Q, JSON.stringify(next));
      if (profile?.roomId && profile?.userId && roomKeyRef.current) {
        syncEncryptedRecord({
          roomId: profile.roomId,
          ownerId: profile.userId,
          roomKeyB64: roomKeyRef.current,
          recordType: 'daily_q',
          data: { index: next.index, prompt: next.prompt, myAnswer: next.myAnswer },
        }).catch(() => {});
      }
    },
    [dailyQuestion, profile?.roomId, profile?.userId]
  );

  const nextDailyQuestion = useCallback(async () => {
    if (dailyQuestion.myAnswer || dailyQuestion.partnerAnswer) {
      const entry: DailyPromptEntry = {
        id: `ph-${Date.now()}`,
        prompt: dailyQuestion.prompt,
        myAnswer: dailyQuestion.myAnswer,
        partnerAnswer: dailyQuestion.partnerAnswer,
        answeredAt: new Date().toLocaleDateString([], { month: 'short', day: 'numeric' }),
      };
      setPromptHistory((prev) => {
        const nextHistory = [entry, ...prev];
        AsyncStorage.setItem(STORAGE_KEYS.PROMPT_HISTORY, JSON.stringify(nextHistory)).catch(() => {});
        return nextHistory;
      });
    }
    const nextIdx = (dailyQuestion.index + 1) % DAILY_PROMPTS.length;
    const next: DailyQuestionState = {
      index: nextIdx,
      prompt: DAILY_PROMPTS[nextIdx],
      partnerAnswer: undefined,
      myAnswer: undefined,
    };
    setDailyQuestion(next);
    await AsyncStorage.setItem(STORAGE_KEYS.DAILY_Q, JSON.stringify(next));
  }, [dailyQuestion]);

  const sendPhotoDrop = useCallback(async (uri: string, caption?: string) => {
    const now = Date.now();
    const item: PhotoDrop = {
      id: `pd-${now}`,
      sender: 'me',
      uri,
      caption: caption?.trim() || 'Right now',
      createdAt: new Date(now).toISOString(),
      expiresAt: new Date(now + 86400000).toISOString(),
    };
    setGlimpses((prev) => {
      const next = [
        item,
        ...prev.filter((g) => {
          const exp = g.expiresAt
            ? new Date(g.expiresAt).getTime()
            : new Date(g.createdAt).getTime() + 86400000;
          return exp > now;
        }),
      ];
      AsyncStorage.setItem(STORAGE_KEYS.PHOTO_DROP, JSON.stringify(next)).catch(() => {});
      return next;
    });
    if (profile?.roomId && profile?.userId && roomKeyRef.current) {
      let cloudItem = item;
      try {
        const rawBase64 = uri.startsWith('data:')
          ? uri.split(',')[1] || ''
          : await FileSystem.readAsStringAsync(uri, {
              encoding: FileSystem.EncodingType.Base64,
            });
        if (rawBase64) {
          const uploaded = await uploadEncryptedMediaToSupabase({
            roomId: profile.roomId,
            albumId: 'alb-fav',
            uploaderId: profile.userId,
            roomKeyB64: roomKeyRef.current,
            rawBase64,
            mimeType: 'image/jpeg',
            caption: item.caption,
          });
          if (uploaded?.storagePath && uploaded.fileKey && uploaded.fileNonce) {
            cloudItem = {
              ...item,
              storagePath: uploaded.storagePath,
              fileKey: uploaded.fileKey,
              fileNonce: uploaded.fileNonce,
            };
            setGlimpses((prev) => {
              const next = prev.map((g) => (g.id === item.id ? cloudItem : g));
              AsyncStorage.setItem(STORAGE_KEYS.PHOTO_DROP, JSON.stringify(next)).catch(
                () => {}
              );
              return next;
            });
          }
        }
      } catch {
        // Fallback to syncing metadata if file read/upload fails
      }
      syncEncryptedRecord({
        roomId: profile.roomId,
        ownerId: profile.userId,
        roomKeyB64: roomKeyRef.current,
        recordType: 'photo_drop',
        data: cloudItem.storagePath ? { ...cloudItem, uri: undefined } : cloudItem,
      }).catch(() => {});
    }
  }, [profile?.roomId, profile?.userId]);

  const reactToGlimpse = useCallback(
    async (glimpseId: string, emoji: string) => {
      const nextGlimpses = glimpses.map((g) =>
        g.id === glimpseId
          ? { ...g, reaction: g.reaction === emoji ? undefined : emoji }
          : g
      );
      setGlimpses(nextGlimpses);
      await AsyncStorage.setItem(
        STORAGE_KEYS.PHOTO_DROP,
        JSON.stringify(nextGlimpses)
      );
      const updated = nextGlimpses.find((g) => g.id === glimpseId);
      if (updated && profile?.roomId && profile?.userId && roomKeyRef.current) {
        syncEncryptedRecord({
          roomId: profile.roomId,
          ownerId: profile.userId,
          roomKeyB64: roomKeyRef.current,
          recordType: 'photo_drop',
          data: updated,
        }).catch(() => {});
      }
    },
    [glimpses, profile?.roomId, profile?.userId]
  );

  const saveGlimpseToAlbum = useCallback(
    async (glimpseId: string) => {
      const target = glimpses.find((g) => g.id === glimpseId);
      if (!target || target.savedToAlbum) return;

      const newAlbumItem: AlbumItem = {
        id: `img-${Date.now()}`,
        albumId: 'alb-fav',
        caption: target.caption || 'Saved Click',
        takenAt: 'Saved from Click',
        mimeType: 'image/jpeg',
        originalSizeMB: 2.8,
        accentColor: '#D93B65',
        isCachedLocally: true,
        localUri: target.uri,
        storagePath: target.storagePath,
        fileKey: target.fileKey,
        fileNonce: target.fileNonce,
      };
      const nextItems = [newAlbumItem, ...albumItems];
      const nextAlbums = albums.map((a) =>
        a.id === 'alb-fav' ? { ...a, itemCount: a.itemCount + 1 } : a
      );
      const nextGlimpses = glimpses.map((g) =>
        g.id === glimpseId ? { ...g, savedToAlbum: true } : g
      );

      setAlbumItems(nextItems);
      setAlbums(nextAlbums);
      setGlimpses(nextGlimpses);
      await Promise.all([
        AsyncStorage.setItem(STORAGE_KEYS.ALBUM_ITEMS, JSON.stringify(nextItems)),
        AsyncStorage.setItem(STORAGE_KEYS.ALBUMS, JSON.stringify(nextAlbums)),
        AsyncStorage.setItem(STORAGE_KEYS.PHOTO_DROP, JSON.stringify(nextGlimpses)),
      ]);
      if (profile?.roomId && profile?.userId && roomKeyRef.current) {
        syncEncryptedRecord({
          roomId: profile.roomId,
          ownerId: profile.userId,
          roomKeyB64: roomKeyRef.current,
          recordType: 'album_items',
          data: {
            items: nextItems.map(({ localUri, ...rest }) =>
              !rest.storagePath && localUri?.startsWith('data:')
                ? { ...rest, localUri }
                : rest
            ),
            deletedIds: Array.from(deletedAlbumItemIdsRef.current),
          },
        }).catch(() => {});
        syncEncryptedRecord({
          roomId: profile.roomId,
          ownerId: profile.userId,
          roomKeyB64: roomKeyRef.current,
          recordType: 'albums',
          data: nextAlbums,
        }).catch(() => {});
      }
    },
    [glimpses, albumItems, albums, profile?.roomId, profile?.userId]
  );

  const deleteGlimpse = useCallback(
    async (glimpseId: string) => {
      const nextGlimpses = glimpses.filter((g) => g.id !== glimpseId);
      setGlimpses(nextGlimpses);
      await AsyncStorage.setItem(STORAGE_KEYS.PHOTO_DROP, JSON.stringify(nextGlimpses));
      if (profile?.roomId && profile?.userId && roomKeyRef.current) {
        syncEncryptedRecord({
          roomId: profile.roomId,
          ownerId: profile.userId,
          roomKeyB64: roomKeyRef.current,
          recordType: 'photo_drop',
          data: nextGlimpses[0] ?? null,
        }).catch(() => {});
      }
    },
    [glimpses, profile?.roomId, profile?.userId]
  );

  const toggleMeetupItem = useCallback(
    async (id: string) => {
      const next = meetupItems.map((it) =>
        it.id === id ? { ...it, done: !it.done } : it
      );
      setMeetupItems(next);
      await AsyncStorage.setItem(STORAGE_KEYS.MEETUP_LIST, JSON.stringify(next));
      if (profile?.roomId && profile?.userId && roomKeyRef.current) {
        syncEncryptedRecord({
          roomId: profile.roomId,
          ownerId: profile.userId,
          roomKeyB64: roomKeyRef.current,
          recordType: 'meetup_list',
          data: next,
        }).catch(() => {});
      }
    },
    [meetupItems, profile?.roomId, profile?.userId]
  );

  const toggleMeetupPriority = useCallback(
    async (id: string) => {
      const next = meetupItems.map((it) =>
        it.id === id ? { ...it, priority: !it.priority } : it
      );
      setMeetupItems(next);
      await AsyncStorage.setItem(STORAGE_KEYS.MEETUP_LIST, JSON.stringify(next));
      if (profile?.roomId && profile?.userId && roomKeyRef.current) {
        syncEncryptedRecord({
          roomId: profile.roomId,
          ownerId: profile.userId,
          roomKeyB64: roomKeyRef.current,
          recordType: 'meetup_list',
          data: next,
        }).catch(() => {});
      }
    },
    [meetupItems, profile?.roomId, profile?.userId]
  );

  const deleteMeetupItem = useCallback(
    async (id: string) => {
      const next = meetupItems.filter((it) => it.id !== id);
      setMeetupItems(next);
      await AsyncStorage.setItem(STORAGE_KEYS.MEETUP_LIST, JSON.stringify(next));
      if (profile?.roomId && profile?.userId && roomKeyRef.current) {
        syncEncryptedRecord({
          roomId: profile.roomId,
          ownerId: profile.userId,
          roomKeyB64: roomKeyRef.current,
          recordType: 'meetup_list',
          data: next,
        }).catch(() => {});
      }
    },
    [meetupItems, profile?.roomId, profile?.userId]
  );

  const addMeetupItem = useCallback(
    async (item: string | Omit<MeetupItem, 'id' | 'done'>) => {
      const payload = typeof item === 'string' ? { title: item } : item;
      const trimmed = payload.title.trim();
      if (!trimmed) return;
      const next: MeetupItem[] = [
        {
          id: `mu-${Date.now()}`,
          title: trimmed,
          done: false,
          category: payload.category ?? 'date',
          priority: payload.priority ?? false,
          notes: payload.notes?.trim() || undefined,
          addedBy: payload.addedBy ?? 'me',
        },
        ...meetupItems,
      ];
      setMeetupItems(next);
      await AsyncStorage.setItem(STORAGE_KEYS.MEETUP_LIST, JSON.stringify(next));
      if (profile?.roomId && profile?.userId && roomKeyRef.current) {
        syncEncryptedRecord({
          roomId: profile.roomId,
          ownerId: profile.userId,
          roomKeyB64: roomKeyRef.current,
          recordType: 'meetup_list',
          data: next,
        }).catch(() => {});
      }
    },
    [meetupItems, profile?.roomId, profile?.userId]
  );

  const createAlbum = useCallback(
    async (title: string): Promise<Album> => {
      const clean = title.trim() || 'Our Moments';
      const newAlb: Album = {
        id: `alb-${Date.now()}`,
        title: clean,
        emoji: '📸',
        itemCount: 0,
      };
      const nextAlbums = [...albums, newAlb];
      setAlbums(nextAlbums);
      await AsyncStorage.setItem(STORAGE_KEYS.ALBUMS, JSON.stringify(nextAlbums));
      return newAlb;
    },
    [albums]
  );

  const renameAlbum = useCallback(
    async (albumId: string, title: string) => {
      const trimmed = title.trim();
      if (!trimmed) return;
      const nextAlbums = albums.map((a) =>
        a.id === albumId ? { ...a, title: trimmed } : a
      );
      setAlbums(nextAlbums);
      await AsyncStorage.setItem(STORAGE_KEYS.ALBUMS, JSON.stringify(nextAlbums));
    },
    [albums]
  );

  const deleteAlbum = useCallback(
    async (albumId: string) => {
      if (albumId === 'alb-fav' || albumId === 'alb-recent') return;
      const nextItems = albumItems.map((it) =>
        it.albumId === albumId ? { ...it, albumId: 'alb-recent' } : it
      );
      const nextAlbums = albums
        .filter((a) => a.id !== albumId)
        .map((a) =>
          a.id === 'alb-recent'
            ? { ...a, itemCount: nextItems.filter((it) => it.albumId === 'alb-recent').length }
            : a
        );
      setAlbumItems(nextItems);
      setAlbums(nextAlbums);
      await Promise.all([
        AsyncStorage.setItem(STORAGE_KEYS.ALBUM_ITEMS, JSON.stringify(nextItems)),
        AsyncStorage.setItem(STORAGE_KEYS.ALBUMS, JSON.stringify(nextAlbums)),
      ]);
    },
    [albums, albumItems]
  );

  const moveAlbumItem = useCallback(
    async (itemId: string, targetAlbumId: string) => {
      const item = albumItems.find((i) => i.id === itemId);
      if (!item || item.albumId === targetAlbumId) return;
      const nextItems = albumItems.map((i) =>
        i.id === itemId ? { ...i, albumId: targetAlbumId } : i
      );
      const nextAlbums = albums.map((a) => ({
        ...a,
        itemCount: nextItems.filter((i) => i.albumId === a.id).length,
      }));
      setAlbumItems(nextItems);
      setAlbums(nextAlbums);
      await Promise.all([
        AsyncStorage.setItem(STORAGE_KEYS.ALBUM_ITEMS, JSON.stringify(nextItems)),
        AsyncStorage.setItem(STORAGE_KEYS.ALBUMS, JSON.stringify(nextAlbums)),
      ]);
    },
    [albumItems, albums]
  );

  const deleteAlbumItem = useCallback(
    async (itemId: string) => {
      deletedAlbumItemIdsRef.current.add(itemId);
      AsyncStorage.setItem(
        'aubade_deleted_album_item_ids',
        JSON.stringify(Array.from(deletedAlbumItemIdsRef.current))
      ).catch(() => {});
      const nextItems = albumItems.filter((i) => i.id !== itemId);
      const nextAlbums = albums.map((a) => ({
        ...a,
        itemCount: nextItems.filter((i) => i.albumId === a.id).length,
      }));
      setAlbumItems(nextItems);
      setAlbums(nextAlbums);
      await Promise.all([
        AsyncStorage.setItem(STORAGE_KEYS.ALBUM_ITEMS, JSON.stringify(nextItems)),
        AsyncStorage.setItem(STORAGE_KEYS.ALBUMS, JSON.stringify(nextAlbums)),
      ]);
      if (profile?.roomId && profile?.userId && roomKeyRef.current) {
        syncEncryptedRecord({
          roomId: profile.roomId,
          ownerId: profile.userId,
          roomKeyB64: roomKeyRef.current,
          recordType: 'album_items',
          data: {
            items: nextItems.map(({ localUri, ...rest }) =>
              !rest.storagePath && localUri?.startsWith('data:')
                ? { ...rest, localUri }
                : rest
            ),
            deletedIds: Array.from(deletedAlbumItemIdsRef.current),
          },
        }).catch(() => {});
        syncEncryptedRecord({
          roomId: profile.roomId,
          ownerId: profile.userId,
          roomKeyB64: roomKeyRef.current,
          recordType: 'albums',
          data: nextAlbums,
        }).catch(() => {});
      }
    },
    [albumItems, albums, profile?.roomId, profile?.userId]
  );

  const updateAlbumItemCaption = useCallback(
    async (itemId: string, nextCaption: string) => {
      const clean = nextCaption.trim();
      if (!clean) return;
      const nextItems = albumItems.map((i) =>
        i.id === itemId ? { ...i, caption: clean } : i
      );
      setAlbumItems(nextItems);
      await AsyncStorage.setItem(STORAGE_KEYS.ALBUM_ITEMS, JSON.stringify(nextItems));
    },
    [albumItems]
  );

  const updateAlbumNote = useCallback(
    async (itemId: string, caption: string, noteBody: string) => {
      const nextItems = albumItems.map((it) =>
        it.id === itemId
          ? {
              ...it,
              caption: caption.trim() || it.caption,
              noteBody: noteBody.trim(),
            }
          : it
      );
      setAlbumItems(nextItems);
      await AsyncStorage.setItem(STORAGE_KEYS.ALBUM_ITEMS, JSON.stringify(nextItems));
    },
    [albumItems]
  );

  const changePin = useCallback(async (newPin: string, kind: 'real' | 'decoy'): Promise<boolean> => {
    const clean = newPin.trim();
    if (!/^\d{4,6}$/.test(clean)) return false;
    let salt = await getSecureItem(SECURE_KEYS.PIN_SALT);
    if (!salt) {
      salt = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      await setSecureItem(SECURE_KEYS.PIN_SALT, salt);
    }
    const hashed = await hashPin(clean, salt);
    await setSecureItem(
      kind === 'real' ? SECURE_KEYS.REAL_PIN_HASH : SECURE_KEYS.DECOY_PIN_HASH,
      hashed
    );
    return true;
  }, []);

  const addAlbumNote = useCallback(
    async (albumId: string, title: string, noteBody: string) => {
      const colors = ['#F4A261', '#E76F51', '#6C63FF', '#2A9D8F'];
      const newItem: AlbumItem = {
        id: `note-${Date.now()}`,
        albumId,
        caption: title.trim() || 'Love note',
        noteBody: noteBody.trim(),
        takenAt: 'Just now',
        mimeType: 'text/note',
        originalSizeMB: 0.1,
        accentColor: colors[Math.floor(Math.random() * colors.length)],
        isCachedLocally: true,
      };
      const nextItems = [newItem, ...albumItems];
      const nextAlbums = albums.map((a) =>
        a.id === albumId ? { ...a, itemCount: a.itemCount + 1 } : a
      );
      setAlbumItems(nextItems);
      setAlbums(nextAlbums);
      await Promise.all([
        AsyncStorage.setItem(STORAGE_KEYS.ALBUM_ITEMS, JSON.stringify(nextItems)),
        AsyncStorage.setItem(STORAGE_KEYS.ALBUMS, JSON.stringify(nextAlbums)),
      ]);
      if (profile?.roomId && profile?.userId && roomKeyRef.current) {
        syncEncryptedRecord({
          roomId: profile.roomId,
          ownerId: profile.userId,
          roomKeyB64: roomKeyRef.current,
          recordType: 'album_items',
          data: {
            items: nextItems.map(({ localUri, ...rest }) =>
              !rest.storagePath && localUri?.startsWith('data:')
                ? { ...rest, localUri }
                : rest
            ),
            deletedIds: Array.from(deletedAlbumItemIdsRef.current),
          },
        }).catch(() => {});
        syncEncryptedRecord({
          roomId: profile.roomId,
          ownerId: profile.userId,
          roomKeyB64: roomKeyRef.current,
          recordType: 'albums',
          data: nextAlbums,
        }).catch(() => {});
      }
    },
    [albumItems, albums, profile?.roomId, profile?.userId]
  );

  const addAlbumVoiceNote = useCallback(
    async (albumId: string, caption: string, audioUri: string, durationSec: number) => {
      const newItem: AlbumItem = {
        id: `voice-${Date.now()}`,
        albumId,
        caption: caption.trim() || 'Voice memory',
        takenAt: 'Just now',
        mimeType: 'audio/m4a',
        originalSizeMB: Number(Math.max(0.2, durationSec * 0.05).toFixed(1)),
        accentColor: '#EC4899',
        isCachedLocally: true,
        localUri: audioUri,
        durationSec,
      };
      const nextItems = [newItem, ...albumItems];
      const nextAlbums = albums.map((a) =>
        a.id === albumId ? { ...a, itemCount: a.itemCount + 1 } : a
      );
      setAlbumItems(nextItems);
      setAlbums(nextAlbums);
      await Promise.all([
        AsyncStorage.setItem(STORAGE_KEYS.ALBUM_ITEMS, JSON.stringify(nextItems)),
        AsyncStorage.setItem(STORAGE_KEYS.ALBUMS, JSON.stringify(nextAlbums)),
      ]);
    },
    [albumItems, albums]
  );

  const addMockAlbumItem = useCallback(
    async (albumId: string, caption: string) => {
      const colors = ['#E76F51', '#2A9D8F', '#6C63FF', '#F4A261', '#EC4899'];
      const newItem: AlbumItem = {
        id: `img-${Date.now()}`,
        albumId,
        caption: caption.trim() || 'Private encrypted memory',
        takenAt: 'Just now',
        mimeType: 'image/jpeg',
        originalSizeMB: Number((2.4 + Math.random() * 4).toFixed(1)),
        accentColor: colors[Math.floor(Math.random() * colors.length)],
        isCachedLocally: true,
      };
      const nextItems = [newItem, ...albumItems];
      const nextAlbums = albums.map((a) =>
        a.id === albumId ? { ...a, itemCount: a.itemCount + 1 } : a
      );
      setAlbumItems(nextItems);
      setAlbums(nextAlbums);
      await Promise.all([
        AsyncStorage.setItem(STORAGE_KEYS.ALBUM_ITEMS, JSON.stringify(nextItems)),
        AsyncStorage.setItem(STORAGE_KEYS.ALBUMS, JSON.stringify(nextAlbums)),
      ]);
    },
    [albumItems, albums]
  );

  const uploadPrivateMedia = useCallback(
    async (params: {
      albumId: string;
      caption: string;
      rawBase64: string;
      localUri: string;
      mimeType: 'image/jpeg' | 'video/mp4';
    }) => {
      let item: AlbumItem | null = null;
      if (profile?.roomId && profile?.userId && roomKeyRef.current) {
        try {
          item = await uploadEncryptedMediaToSupabase({
            roomId: profile.roomId,
            albumId: params.albumId,
            uploaderId: profile.userId,
            roomKeyB64: roomKeyRef.current,
            rawBase64: params.rawBase64,
            mimeType: params.mimeType,
            caption: params.caption,
          });
          if (item?.storagePath && item.fileKey && item.fileNonce) {
            saveAlbumMediaRecord({
              roomId: profile.roomId,
              albumId: params.albumId,
              storagePath: item.storagePath,
              sizeBytes: Math.round(item.originalSizeMB * 1024 * 1024),
              roomKeyB64: roomKeyRef.current,
              meta: {
                fileKey: item.fileKey,
                fileNonce: item.fileNonce,
                mimeType: item.mimeType,
                caption: item.caption,
              },
            }).catch(() => {});
          }
        } catch {
          // Fallback to local vault item if offline
        }
      }

      const finalItem: AlbumItem = item
        ? { ...item, localUri: params.localUri }
        : {
            id: `img-${Date.now()}`,
            albumId: params.albumId,
            caption: params.caption.trim() || 'Private encrypted memory',
            takenAt: 'Just now',
            mimeType: params.mimeType,
            originalSizeMB: 3.4,
            accentColor: '#6366F1',
            isCachedLocally: true,
            localUri: params.localUri,
          };

      const nextItems = [finalItem, ...albumItems];
      const nextAlbums = albums.map((a) =>
        a.id === params.albumId ? { ...a, itemCount: a.itemCount + 1 } : a
      );
      setAlbumItems(nextItems);
      setAlbums(nextAlbums);
      await Promise.all([
        AsyncStorage.setItem(STORAGE_KEYS.ALBUM_ITEMS, JSON.stringify(nextItems)),
        AsyncStorage.setItem(STORAGE_KEYS.ALBUMS, JSON.stringify(nextAlbums)),
      ]);
      if (profile?.roomId && profile?.userId && roomKeyRef.current) {
        syncEncryptedRecord({
          roomId: profile.roomId,
          ownerId: profile.userId,
          roomKeyB64: roomKeyRef.current,
          recordType: 'album_items',
          data: {
            items: nextItems.map(({ localUri, ...rest }) =>
              !rest.storagePath && localUri?.startsWith('data:')
                ? { ...rest, localUri }
                : rest
            ),
            deletedIds: Array.from(deletedAlbumItemIdsRef.current),
          },
        }).catch(() => {});
        syncEncryptedRecord({
          roomId: profile.roomId,
          ownerId: profile.userId,
          roomKeyB64: roomKeyRef.current,
          recordType: 'albums',
          data: nextAlbums,
        }).catch(() => {});
      }
    },
    [albumItems, albums, profile?.roomId, profile?.userId]
  );

  const switchDevPartnerPerspective = useCallback(async () => {
    if (!profile) return;
    const nextRole: RolePreset = profile.rolePreset === 'boy' ? 'girl' : 'boy';
    const nextMode = nextRole === 'girl' ? 'light' : 'dark';
    const nextProfile: UserProfile = {
      ...profile,
      myName: profile.partnerName,
      partnerName: profile.myName,
      rolePreset: nextRole,
      themeMode: nextMode,
      myMood: profile.partnerMood,
      partnerMood: profile.myMood,
      isPaired: true,
    };
    const flippedMessages = messages.map((m) => ({
      ...m,
      sender: (m.sender === 'me' ? 'partner' : 'me') as 'me' | 'partner',
    }));
    const nextCheat = defaultCheatSheet(nextRole);
    const flippedDailyQ: DailyQuestionState = {
      ...dailyQuestion,
      myAnswer: dailyQuestion.partnerAnswer,
      partnerAnswer: dailyQuestion.myAnswer,
    };
    const flippedSqueeze: SqueezeState = {
      ...squeeze,
      lastFrom:
        squeeze.lastFrom === 'me'
          ? 'partner'
          : squeeze.lastFrom === 'partner'
            ? 'me'
            : null,
    };
    const flippedGlimpses: PhotoDrop[] = glimpses.map((g) => ({
      ...g,
      sender: g.sender === 'me' ? 'partner' : 'me',
    }));

    setProfile(nextProfile);
    setMessages(flippedMessages);
    setCheatSheet(nextCheat);
    setDailyQuestion(flippedDailyQ);
    setSqueeze(flippedSqueeze);
    setGlimpses(flippedGlimpses);

    await Promise.all([
      AsyncStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(nextProfile)),
      AsyncStorage.setItem(STORAGE_KEYS.MESSAGES, JSON.stringify(flippedMessages)),
      AsyncStorage.setItem(STORAGE_KEYS.CHEAT_SHEET, JSON.stringify(nextCheat)),
      AsyncStorage.setItem(STORAGE_KEYS.DAILY_Q, JSON.stringify(flippedDailyQ)),
      AsyncStorage.setItem(STORAGE_KEYS.SQUEEZE, JSON.stringify(flippedSqueeze)),
      AsyncStorage.setItem(STORAGE_KEYS.PHOTO_DROP, JSON.stringify(flippedGlimpses)),
    ]);
  }, [profile, messages, dailyQuestion, squeeze, glimpses]);

  const unpairAndWipe = useCallback(async () => {
    if (profile?.roomId) {
      await deleteCloudRoom(profile.roomId).catch(() => {});
    }
    await Promise.all([
      AsyncStorage.multiRemove(Object.values(STORAGE_KEYS)),
      deleteSecureItem(SECURE_KEYS.ROOM_KEY),
      deleteSecureItem(SECURE_KEYS.REAL_PIN_HASH),
      deleteSecureItem(SECURE_KEYS.DECOY_PIN_HASH),
      deleteSecureItem(SECURE_KEYS.PIN_SALT),
      deleteSecureItem(SECURE_KEYS.IDENTITY_SK),
    ]);
    const emptyState = getInitialWorkspaceDefaults(false);
    roomKeyRef.current = null;
    setProfile(null);
    setMessages(emptyState.messages);
    setGiftIdeas(emptyState.giftIdeas);
    setDates(emptyState.dates);
    setAlbumItems(emptyState.albumItems);
    setGlimpses(emptyState.glimpses);
    setMeetupItems(emptyState.meetupItems);
    setPartnerFacts(emptyState.partnerFacts);
    setSavedLinks(emptyState.savedLinks);
    setWishList(emptyState.wishList);
    setPromptHistory(emptyState.promptHistory);
    setSqueeze(emptyState.squeeze);
    setDailyQuestion(emptyState.dailyQuestion);
    setUnlockState('onboarding');
  }, []);

  // Auto-prune 24h expired Clicks on foreground + every 60s
  useEffect(() => {
    const prune = () => {
      const now = Date.now();
      setGlimpses((prev) => {
        const active = prev.filter((g) => {
          const exp = g.expiresAt
            ? new Date(g.expiresAt).getTime()
            : new Date(g.createdAt).getTime() + 86400000;
          return exp > now;
        });
        if (active.length !== prev.length) {
          AsyncStorage.setItem(STORAGE_KEYS.PHOTO_DROP, JSON.stringify(active)).catch(() => {});
          return active;
        }
        return prev;
      });
    };
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        prune();
      } else if (
        state === 'background' &&
        profile?.stealthEnabled &&
        profile?.autoLockOnBackground &&
        unlockState === 'sanctuary'
      ) {
        setUnlockState('disguised');
      }
    });
    const timer = setInterval(prune, 60000);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, [profile?.stealthEnabled, profile?.autoLockOnBackground, unlockState]);

  const value = useMemo<AppContextValue>(
    () => ({
      isReady,
      unlockState,
      profile,
      cheatSheet,
      dates,
      messages,
      albums,
      albumItems,
      giftIdeas,
      dailyQuestion,
      promptHistory,
      squeeze,
      photoDrop,
      glimpses,
      meetupItems,
      partnerFacts,
      savedLinks,
      wishList,
      completeOnboarding,
      checkPairingStatus,
      verifyPin,
      tryBiometricUnlock,
      lockToDisguise,
      updateProfile,
      updateCheatSheet,
      addDateEvent,
      updateDateEvent,
      deleteDateEvent,
      sendMessage,
      editMessage,
      deleteMessage,
      markViewOnceRead,
      toggleMessageReaction,
      sendSqueeze,
      sendLivePulse,
      setActiveSanctuaryTab,
      answerDailyQuestion,
      nextDailyQuestion,
      sendPhotoDrop,
      saveGlimpseToAlbum,
      reactToGlimpse,
      deleteGlimpse,
      toggleMeetupItem,
      toggleMeetupPriority,
      deleteMeetupItem,
      addMeetupItem,
      rememberMessageAsFact,
      deletePartnerFact,
      addSavedLink,
      toggleSavedLink,
      deleteSavedLink,
      addGiftIdea,
      toggleGiftDone,
      deleteGiftIdea,
      addWishItem,
      toggleWishGot,
      deleteWishItem,
      addMockAlbumItem,
      addAlbumNote,
      addAlbumVoiceNote,
      createAlbum,
      renameAlbum,
      deleteAlbum,
      moveAlbumItem,
      deleteAlbumItem,
      updateAlbumItemCaption,
      updateAlbumNote,
      changePin,
      uploadPrivateMedia,
      switchDevPartnerPerspective,
      unpairAndWipe,
    }),
    [
      isReady,
      unlockState,
      profile,
      cheatSheet,
      dates,
      messages,
      albums,
      albumItems,
      giftIdeas,
      dailyQuestion,
      promptHistory,
      squeeze,
      photoDrop,
      glimpses,
      meetupItems,
      partnerFacts,
      savedLinks,
      wishList,
      completeOnboarding,
      checkPairingStatus,
      verifyPin,
      tryBiometricUnlock,
      lockToDisguise,
      updateProfile,
      updateCheatSheet,
      addDateEvent,
      updateDateEvent,
      deleteDateEvent,
      sendMessage,
      editMessage,
      deleteMessage,
      markViewOnceRead,
      toggleMessageReaction,
      sendSqueeze,
      sendLivePulse,
      setActiveSanctuaryTab,
      answerDailyQuestion,
      nextDailyQuestion,
      sendPhotoDrop,
      saveGlimpseToAlbum,
      reactToGlimpse,
      deleteGlimpse,
      toggleMeetupItem,
      toggleMeetupPriority,
      deleteMeetupItem,
      addMeetupItem,
      rememberMessageAsFact,
      deletePartnerFact,
      addSavedLink,
      toggleSavedLink,
      deleteSavedLink,
      addGiftIdea,
      toggleGiftDone,
      deleteGiftIdea,
      addWishItem,
      toggleWishGot,
      deleteWishItem,
      addMockAlbumItem,
      addAlbumNote,
      addAlbumVoiceNote,
      createAlbum,
      renameAlbum,
      deleteAlbum,
      moveAlbumItem,
      deleteAlbumItem,
      updateAlbumItemCaption,
      updateAlbumNote,
      changePin,
      uploadPrivateMedia,
      switchDevPartnerPerspective,
      unpairAndWipe,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

export { generatePartnerCode, generateRecoveryPhrase };

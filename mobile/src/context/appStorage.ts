import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  Album,
  AlbumItem,
  ChatMessage,
  DailyPromptEntry,
  DailyQuestionState,
  DateEvent,
  GiftIdea,
  MeetupItem,
  PartnerCheatSheet,
  PartnerFact,
  PhotoDrop,
  SavedLinkItem,
  SqueezeState,
  UserProfile,
  WishItem,
} from '../types/app';
import {
  decryptWithRoomKey,
  encryptWithRoomKey,
  generatePartnerCode,
  generateRecoveryPhrase,
} from '../services/crypto';
import {
  DAILY_PROMPTS,
  DEFAULT_ALBUMS,
  DEFAULT_ALBUM_ITEMS,
  DEFAULT_MEETUP_ITEMS,
  DEFAULT_PARTNER_FACTS,
  DEFAULT_SAVED_LINKS,
  DEFAULT_WISH_LIST,
  defaultCheatSheet,
  defaultDates,
  emptyCheatSheet,
  STORAGE_KEYS,
} from '../constants/defaults';

export const SECURE_KEYS = {
  ROOM_KEY: 'tf_room_master_key',
  REAL_PIN_HASH: 'tf_real_pin_hash',
  DECOY_PIN_HASH: 'tf_decoy_pin_hash',
  PIN_SALT: 'tf_pin_salt',
  IDENTITY_SK: 'tf_identity_secret_key',
};

export interface HydratedWorkspace {
  profile: UserProfile;
  cheatSheet: PartnerCheatSheet;
  dates: DateEvent[];
  messages: ChatMessage[];
  albums: Album[] | null;
  albumItems: AlbumItem[] | null;
  giftIdeas: GiftIdea[] | null;
  dailyQuestion: DailyQuestionState | null;
  squeeze: SqueezeState | null;
  glimpses: PhotoDrop[] | null;
  meetupItems: MeetupItem[] | null;
  partnerFacts: PartnerFact[] | null;
  savedLinks: SavedLinkItem[] | null;
  wishList: WishItem[] | null;
  promptHistory: DailyPromptEntry[] | null;
}

export async function loadWorkspaceFromStorage(
  savedProfileJson: string,
  roomKey: string | null
): Promise<HydratedWorkspace> {
  const profile: UserProfile = JSON.parse(savedProfileJson);
  const [cs, dt, ms, al, ai, gf, dq, sq, pd, mu, pf, sl, wl, ph] =
    await Promise.all([
      AsyncStorage.getItem(STORAGE_KEYS.CHEAT_SHEET),
      AsyncStorage.getItem(STORAGE_KEYS.DATES),
      AsyncStorage.getItem(STORAGE_KEYS.MESSAGES),
      AsyncStorage.getItem(STORAGE_KEYS.ALBUMS),
      AsyncStorage.getItem(STORAGE_KEYS.ALBUM_ITEMS),
      AsyncStorage.getItem(STORAGE_KEYS.GIFTS),
      AsyncStorage.getItem(STORAGE_KEYS.DAILY_Q),
      AsyncStorage.getItem(STORAGE_KEYS.SQUEEZE),
      AsyncStorage.getItem(STORAGE_KEYS.PHOTO_DROP),
      AsyncStorage.getItem(STORAGE_KEYS.MEETUP_LIST),
      AsyncStorage.getItem(STORAGE_KEYS.PARTNER_FACTS),
      AsyncStorage.getItem(STORAGE_KEYS.SAVED_LINKS),
      AsyncStorage.getItem(STORAGE_KEYS.WISH_LIST),
      AsyncStorage.getItem(STORAGE_KEYS.PROMPT_HISTORY),
    ]);

  let messages: ChatMessage[] = [];
  if (ms) {
    const rawMsgs: ChatMessage[] = JSON.parse(ms);
    const unwrapMessageText = (raw: string): string => {
      const trimmed = raw.trim();
      if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
        try {
          const parsed = JSON.parse(trimmed);
          if (parsed && typeof parsed.text === 'string') {
            return parsed.text;
          }
        } catch {
          // Regular text that happens to look like braces
        }
      }
      return raw;
    };
    messages = rawMsgs.map((m) => {
      const decrypted = roomKey
        ? decryptWithRoomKey(m.ciphertext, m.nonce, roomKey)
        : null;
      return {
        ...m,
        text: unwrapMessageText(decrypted ?? m.text),
      };
    });
  }

  let glimpses: PhotoDrop[] | null = null;
  if (pd) {
    const parsedPd = JSON.parse(pd);
    const list: PhotoDrop[] = Array.isArray(parsedPd) ? parsedPd : [parsedPd];
    const nowMs = Date.now();
    glimpses = list.filter((g) => {
      const exp = g.expiresAt
        ? new Date(g.expiresAt).getTime()
        : new Date(g.createdAt).getTime() + 86400000;
      return exp > nowMs;
    });
  }

  return {
    profile,
    cheatSheet: cs
      ? JSON.parse(cs)
      : __DEV__
        ? defaultCheatSheet(profile.rolePreset)
        : emptyCheatSheet(),
    dates: dt ? JSON.parse(dt) : (__DEV__ ? defaultDates() : []),
    messages,
    albums: al ? JSON.parse(al) : null,
    albumItems: ai ? JSON.parse(ai) : null,
    giftIdeas: gf ? JSON.parse(gf) : null,
    dailyQuestion: dq ? JSON.parse(dq) : null,
    squeeze: sq ? JSON.parse(sq) : null,
    glimpses,
    meetupItems: mu ? JSON.parse(mu) : null,
    partnerFacts: pf ? JSON.parse(pf) : null,
    savedLinks: sl ? JSON.parse(sl) : null,
    wishList: wl ? JSON.parse(wl) : null,
    promptHistory: ph ? JSON.parse(ph) : null,
  };
}

export async function createStarterWorkspace(roomKey: string) {
  const starterProfile: UserProfile = {
    myName: 'Aarav',
    partnerName: 'Meera',
    rolePreset: 'boy',
    themeMode: 'light',
    disguiseTheme: 'puzzle',
    partnerCode: generatePartnerCode(),
    isPaired: true,
    recoveryPhrase: generateRecoveryPhrase(),
    aiCooldownEnabled: true,
    aiGiftRadarEnabled: true,
    aiSensitivity: 'medium',
    wifiOnlyHDUpload: true,
    autoCacheCapMB: 300,
    parentsAround: false,
    myMood: 'Missing you',
    partnerMood: 'A little tired',
    partnerAvailability: 'free',
    partnerBatteryPct: 68,
    partnerCity: 'Mumbai',
    partnerWeather: '27°C · Clear',
    devModeEnabled: __DEV__,
  };

  const cheatSheet = defaultCheatSheet('boy');
  const dates = defaultDates();
  const m1Text = 'Hey! Just got done with class, missing you.';
  const m2Text = "Btw I've been eyeing that white oversized hoodie all week";
  const enc1 = encryptWithRoomKey(m1Text, roomKey);
  const enc2 = encryptWithRoomKey(m2Text, roomKey);

  const messages: ChatMessage[] = [
    {
      id: 'm-1',
      sender: 'partner',
      text: m1Text,
      ciphertext: enc1.ciphertext,
      nonce: enc1.nonce,
      createdAt: new Date(Date.now() - 3600_000).toISOString(),
      messageType: 'text',
    },
    {
      id: 'm-2',
      sender: 'partner',
      text: m2Text,
      ciphertext: enc2.ciphertext,
      nonce: enc2.nonce,
      createdAt: new Date(Date.now() - 1200_000).toISOString(),
      messageType: 'text',
    },
  ];

  const giftIdeas: GiftIdea[] = [
    {
      id: 'g-1',
      idea: 'White oversized hoodie',
      sourceQuote: m2Text,
      detectedAt: 'Today',
      isDone: false,
    },
  ];

  await Promise.all([
    AsyncStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(starterProfile)),
    AsyncStorage.setItem(STORAGE_KEYS.CHEAT_SHEET, JSON.stringify(cheatSheet)),
    AsyncStorage.setItem(STORAGE_KEYS.DATES, JSON.stringify(dates)),
    AsyncStorage.setItem(STORAGE_KEYS.MESSAGES, JSON.stringify(messages)),
    AsyncStorage.setItem(STORAGE_KEYS.GIFTS, JSON.stringify(giftIdeas)),
  ]);

  return { profile: starterProfile, cheatSheet, dates, messages, giftIdeas };
}

export function getInitialWorkspaceDefaults(includeDevSeeds: boolean) {
  return {
    dates: includeDevSeeds ? defaultDates() : ([] as DateEvent[]),
    messages: [] as ChatMessage[],
    albums: includeDevSeeds
      ? DEFAULT_ALBUMS
      : DEFAULT_ALBUMS.map((a) => ({ ...a, itemCount: 0 })),
    albumItems: includeDevSeeds ? DEFAULT_ALBUM_ITEMS : ([] as AlbumItem[]),
    giftIdeas: [] as GiftIdea[],
    dailyQuestion: (includeDevSeeds
      ? {
          index: 0,
          prompt: DAILY_PROMPTS[0],
          partnerAnswer:
            'When you sent that voice note before my exam without me even asking.',
        }
      : {
          index: 0,
          prompt: DAILY_PROMPTS[0],
        }) as DailyQuestionState,
    promptHistory: [] as DailyPromptEntry[],
    squeeze: (includeDevSeeds
      ? {
          lastFrom: 'partner',
          lastType: 'squeeze',
          lastAt: new Date(Date.now() - 8 * 60000).toISOString(),
          countToday: 3,
        }
      : {
          lastFrom: 'me',
          lastType: 'squeeze',
          lastAt: '',
          countToday: 0,
        }) as SqueezeState,
    glimpses: (includeDevSeeds
      ? [
          {
            id: 'pd-1',
            sender: 'partner',
            caption: 'Desk coffee while thinking of you',
            createdAt: new Date(Date.now() - 25 * 60000).toISOString(),
            expiresAt: new Date(Date.now() + 23.5 * 3600000).toISOString(),
          },
        ]
      : []) as PhotoDrop[],
    meetupItems: includeDevSeeds ? DEFAULT_MEETUP_ITEMS : ([] as MeetupItem[]),
    partnerFacts: includeDevSeeds ? DEFAULT_PARTNER_FACTS : ([] as PartnerFact[]),
    savedLinks: includeDevSeeds ? DEFAULT_SAVED_LINKS : ([] as SavedLinkItem[]),
    wishList: includeDevSeeds ? DEFAULT_WISH_LIST : ([] as WishItem[]),
  };
}

export async function persistOnboardingWorkspace(params: {
  profile: UserProfile;
  cheatSheet: PartnerCheatSheet;
  dates: DateEvent[];
  messages: ChatMessage[];
  albums: Album[];
  albumItems: AlbumItem[];
  giftIdeas: GiftIdea[];
}) {
  await Promise.all([
    AsyncStorage.setItem(STORAGE_KEYS.CHEAT_SHEET, JSON.stringify(params.cheatSheet)),
    AsyncStorage.setItem(STORAGE_KEYS.DATES, JSON.stringify(params.dates)),
    AsyncStorage.setItem(STORAGE_KEYS.MESSAGES, JSON.stringify(params.messages)),
    AsyncStorage.setItem(STORAGE_KEYS.ALBUMS, JSON.stringify(params.albums)),
    AsyncStorage.setItem(STORAGE_KEYS.ALBUM_ITEMS, JSON.stringify(params.albumItems)),
    AsyncStorage.setItem(STORAGE_KEYS.GIFTS, JSON.stringify(params.giftIdeas)),
  ]);
  // The profile is the launch marker. Only publish it after setup succeeds.
  await AsyncStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(params.profile));
}

export type RolePreset = 'boy' | 'girl';
export type ThemeMode = 'light' | 'dark';
export type DisguiseTheme = 'puzzle' | 'study' | 'notes';
export type UnlockState = 'onboarding' | 'disguised' | 'decoy' | 'sanctuary';
export type NotificationStealthMode = 'disguised' | 'minimal' | 'silent';
export type AISensitivity = 'low' | 'medium' | 'high';
export type AvailabilityStatus = 'free' | 'busy' | 'studying' | 'parents_around';

export interface PartnerCheatSheet {
  favoriteSnacks: string;
  favoriteFlowersOrGift: string;
  coffeeOrDrinkOrder: string;
  comfortWhenStressed: string;
  sizes: string;
  currentCraving: string;
  howToCheerUp: string;
}

export interface DateEvent {
  id: string;
  title: string;
  dateISO: string; // YYYY-MM-DD
  category: 'anniversary' | 'birthday' | 'special_day' | 'meetup' | 'custom';
  customCategory?: string;
  recurringYearly: boolean;
  notes?: string;
}

export interface ChatMessage {
  id: string;
  sender: 'me' | 'partner';
  text: string;
  /** Stored encrypted representation to demonstrate real E2EE roundtrip */
  ciphertext: string;
  nonce: string;
  createdAt: string;
  messageType: 'text' | 'voice' | 'image';
  isViewOnce?: boolean;
  viewed?: boolean;
  isWhisper?: boolean;
  reaction?: string;
  imageUri?: string;
  replyTo?: {
    id: string;
    sender: 'me' | 'partner';
    text: string;
    clickId?: string;
    imageUri?: string;
    kind?: 'daily_prompt';
    promptText?: string;
    myAnswer?: string;
    partnerAnswer?: string;
  };
  voiceDurationSec?: number;
  audioUri?: string;
  pendingSync?: boolean;
}

export interface AlbumItem {
  id: string;
  albumId: string;
  caption: string;
  takenAt: string;
  mimeType: 'image/jpeg' | 'video/mp4' | 'audio/m4a' | 'text/note';
  originalSizeMB: number;
  accentColor: string;
  isCachedLocally: boolean;
  localUri?: string;
  noteBody?: string;
  durationSec?: number;
  storagePath?: string;
  encryptedMeta?: string;
  fileKey?: string;
  fileNonce?: string;
}

export interface Album {
  id: string;
  title: string;
  emoji: string;
  itemCount: number;
}

export interface GiftIdea {
  id: string;
  idea: string;
  sourceQuote: string;
  detectedAt: string;
  isDone: boolean;
  url?: string;
  occasion?: string;
  notes?: string;
}

export interface WishItem {
  id: string;
  title: string;
  url?: string;
  notes?: string;
  owner: 'me' | 'partner';
  isGot?: boolean;
  createdAt: string;
}

export interface DailyQuestionState {
  index: number;
  prompt: string;
  myAnswer?: string;
  partnerAnswer?: string;
}

export interface DailyPromptEntry {
  id: string;
  prompt: string;
  myAnswer?: string;
  partnerAnswer?: string;
  answeredAt: string;
}

export type SqueezeType = 'tap' | 'hug' | 'squeeze' | 'kiss';

export interface SqueezeState {
  lastFrom: 'me' | 'partner' | null;
  lastType: SqueezeType;
  lastAt: string | null;
  countToday: number;
  durationMs?: number;
}

export interface PartnerFact {
  id: string;
  category: 'size' | 'food' | 'gift' | 'preference' | 'note';
  label: string;
  value: string;
  sourceQuote: string;
  messageId?: string;
  savedAt: string;
}

export type SavedItemType = 'link' | 'place' | 'watch' | 'song' | 'note';

export interface SavedLinkItem {
  id: string;
  title: string;
  url?: string;
  notes?: string;
  listName?: string;
  itemType?: SavedItemType;
  category: 'watch' | 'song' | 'reel' | 'link' | 'place';
  done: boolean;
  createdAt: string;
}

export interface PhotoDrop {
  id: string;
  sender: 'me' | 'partner';
  uri?: string;
  storagePath?: string;
  fileKey?: string;
  fileNonce?: string;
  caption: string;
  createdAt: string;
  expiresAt?: string;
  savedToAlbum?: boolean;
  reaction?: string;
}

export interface MeetupItem {
  id: string;
  title: string;
  done: boolean;
  category?: 'date' | 'food' | 'trip' | 'cozy' | 'other';
  priority?: boolean;
  notes?: string;
  addedBy?: 'me' | 'partner';
}

export interface ConflictAnalysis {
  shouldNudge: boolean;
  severity: 'none' | 'mild' | 'high';
  reason: string;
  rewrites: string[];
}

export interface UserProfile {
  roomId?: string;
  userId?: string;
  myName: string;
  partnerName: string;
  rolePreset: RolePreset;
  themeMode?: ThemeMode;
  stealthEnabled?: boolean;
  disguiseTheme: DisguiseTheme;
  partnerCode: string;
  pairMode?: 'create' | 'join';
  isPaired: boolean;
  recoveryPhrase: string[];
  customStatuses?: string[];
  hiddenPresetStatuses?: string[];
  savedListNames?: string[];
  myStatusNote?: string;
  partnerStatusNote?: string;
  partnerTimezone?: string;
  autoLockOnBackground?: boolean;
  biometricsEnabled?: boolean;
  isPro?: boolean;
  localAiOptIn?: boolean;
  localAiStatus?: 'not_installed' | 'downloading' | 'ready';
  aiCooldownEnabled: boolean;
  aiGiftRadarEnabled: boolean;
  aiSensitivity: AISensitivity;
  wifiOnlyHDUpload: boolean;
  autoCacheCapMB: number;
  parentsAround: boolean;
  myMood: string;
  partnerMood: string;
  partnerAvailability: AvailabilityStatus;
  partnerBatteryPct: number;
  partnerCity: string;
  partnerWeather: string;
  devModeEnabled?: boolean;
  notificationsEnabled?: boolean;
  notifyMessages?: boolean;
  notifyHeartbeats?: boolean;
  notifyClicks?: boolean;
  notifyDailyPrompt?: boolean;
  notificationStealthMode?: NotificationStealthMode;
  suppressWhenParentsAround?: boolean;
}

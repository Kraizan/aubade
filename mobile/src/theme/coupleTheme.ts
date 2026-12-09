import { Platform, ViewStyle } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { RolePreset, ThemeMode } from '../types/app';

export const SERIF_FONT = Platform.OS === 'ios' ? 'Georgia' : 'serif';

export const RADII = {
  panel: 16,
  card: 12,
  control: 8,
} as const;

export interface CoupleTheme {
  id: 'boy_light' | 'boy_dark' | 'girl_light' | 'girl_dark';
  isDark: boolean;
  role: RolePreset;
  bg: string;
  surface: string;
  surfaceAlt: string;
  heroBg: string;
  primary: string;
  primarySoft: string;
  primaryText: string;
  accent: string;
  text: string;
  textMuted: string;
  divider: string;
  borderHighlight: string;
  bubbleMe: string;
  bubbleMeText: string;
  bubblePartner: string;
  bubblePartnerText: string;
  tabBg: string;
  dangerBg: string;
  dangerText: string;
  goldText: string;
  cardRadius: number;
  icons: {
    brand: keyof typeof Ionicons.glyphMap;
    home: keyof typeof Ionicons.glyphMap;
    homeActive: keyof typeof Ionicons.glyphMap;
    chat: keyof typeof Ionicons.glyphMap;
    chatActive: keyof typeof Ionicons.glyphMap;
    albums: keyof typeof Ionicons.glyphMap;
    albumsActive: keyof typeof Ionicons.glyphMap;
    dates: keyof typeof Ionicons.glyphMap;
    datesActive: keyof typeof Ionicons.glyphMap;
  };
}

/**
 * Boy Light — Warm Paper & Indigo Ink
 */
export const BOY_LIGHT: CoupleTheme = {
  id: 'boy_light',
  isDark: false,
  role: 'boy',
  bg: '#F6F4F0',
  surface: '#FFFFFF',
  surfaceAlt: '#ECE9E2',
  heroBg: '#EAECEF',
  primary: '#295296',
  primarySoft: '#E3EAF4',
  primaryText: '#FFFFFF',
  accent: '#295296',
  text: '#1A1917',
  textMuted: '#6E6A63',
  divider: 'rgba(26, 25, 23, 0.08)',
  borderHighlight: 'rgba(26, 25, 23, 0.12)',
  bubbleMe: '#295296',
  bubbleMeText: '#FFFFFF',
  bubblePartner: '#FFFFFF',
  bubblePartnerText: '#1A1917',
  tabBg: '#FFFFFF',
  dangerBg: '#F9E4E4',
  dangerText: '#9E2A2B',
  goldText: '#8C5E1A',
  cardRadius: RADII.panel,
  icons: {
    brand: 'compass-outline',
    home: 'compass-outline',
    homeActive: 'compass',
    chat: 'chatbox-outline',
    chatActive: 'chatbox',
    albums: 'albums-outline',
    albumsActive: 'albums',
    dates: 'calendar-outline',
    datesActive: 'calendar',
  },
};

/**
 * Boy Dark — Warm Graphite & Soft Indigo
 */
export const BOY_DARK: CoupleTheme = {
  id: 'boy_dark',
  isDark: true,
  role: 'boy',
  bg: '#111110',
  surface: '#1A1A18',
  surfaceAlt: '#242421',
  heroBg: '#1F2229',
  primary: '#7DA4E0',
  primarySoft: '#222B3B',
  primaryText: '#111110',
  accent: '#7DA4E0',
  text: '#F2F0EC',
  textMuted: '#8E8A82',
  divider: 'rgba(255, 255, 255, 0.08)',
  borderHighlight: 'rgba(255, 255, 255, 0.12)',
  bubbleMe: '#295296',
  bubbleMeText: '#F2F0EC',
  bubblePartner: '#1F1F1D',
  bubblePartnerText: '#F2F0EC',
  tabBg: '#161614',
  dangerBg: '#32191A',
  dangerText: '#E88D8D',
  goldText: '#D4A857',
  cardRadius: RADII.panel,
  icons: {
    brand: 'compass-outline',
    home: 'compass-outline',
    homeActive: 'compass',
    chat: 'chatbox-outline',
    chatActive: 'chatbox',
    albums: 'albums-outline',
    albumsActive: 'albums',
    dates: 'calendar-outline',
    datesActive: 'calendar',
  },
};

/**
 * Girl Light — Warm Linen & Rosewood
 */
export const GIRL_LIGHT: CoupleTheme = {
  id: 'girl_light',
  isDark: false,
  role: 'girl',
  bg: '#F6F4F0',
  surface: '#FFFFFF',
  surfaceAlt: '#EFEAE5',
  heroBg: '#F4ECEE',
  primary: '#B5385B',
  primarySoft: '#F5E4E9',
  primaryText: '#FFFFFF',
  accent: '#B5385B',
  text: '#1A1917',
  textMuted: '#6E6A63',
  divider: 'rgba(26, 25, 23, 0.08)',
  borderHighlight: 'rgba(26, 25, 23, 0.12)',
  bubbleMe: '#B5385B',
  bubbleMeText: '#FFFFFF',
  bubblePartner: '#FFFFFF',
  bubblePartnerText: '#1A1917',
  tabBg: '#FFFFFF',
  dangerBg: '#F9E4E4',
  dangerText: '#9E2A2B',
  goldText: '#8C5E1A',
  cardRadius: RADII.panel,
  icons: {
    brand: 'heart-outline',
    home: 'heart-outline',
    homeActive: 'heart',
    chat: 'chatbubble-outline',
    chatActive: 'chatbubble',
    albums: 'images-outline',
    albumsActive: 'images',
    dates: 'gift-outline',
    datesActive: 'gift',
  },
};

/**
 * Girl Dark — Warm Charcoal & Dusty Rose
 */
export const GIRL_DARK: CoupleTheme = {
  id: 'girl_dark',
  isDark: true,
  role: 'girl',
  bg: '#111110',
  surface: '#1A1A18',
  surfaceAlt: '#242421',
  heroBg: '#251D20',
  primary: '#E57A96',
  primarySoft: '#352128',
  primaryText: '#111110',
  accent: '#E57A96',
  text: '#F2F0EC',
  textMuted: '#8E8A82',
  divider: 'rgba(255, 255, 255, 0.08)',
  borderHighlight: 'rgba(255, 255, 255, 0.12)',
  bubbleMe: '#9E2E4E',
  bubbleMeText: '#F2F0EC',
  bubblePartner: '#1F1F1D',
  bubblePartnerText: '#F2F0EC',
  tabBg: '#161614',
  dangerBg: '#32191A',
  dangerText: '#E88D8D',
  goldText: '#D4A857',
  cardRadius: RADII.panel,
  icons: {
    brand: 'heart-outline',
    home: 'heart-outline',
    homeActive: 'heart',
    chat: 'chatbubble-outline',
    chatActive: 'chatbubble',
    albums: 'images-outline',
    albumsActive: 'images',
    dates: 'gift-outline',
    datesActive: 'gift',
  },
};

export function getCoupleTheme(
  role: RolePreset = 'boy',
  mode: ThemeMode = 'light'
): CoupleTheme {
  if (role === 'girl') {
    return mode === 'light' ? GIRL_LIGHT : GIRL_DARK;
  }
  return mode === 'light' ? BOY_LIGHT : BOY_DARK;
}

/**
 * Neutral surface elevation following Unslop:
 * - Dark mode: surface steps + quiet hairlines, no shadows
 * - Light mode: quiet hairlines + soft neutral shadow
 */
export function getCardElevation(theme: CoupleTheme, _isHero = false): ViewStyle {
  if (theme.isDark) {
    return {
      borderWidth: 1,
      borderColor: theme.divider,
    };
  }
  return {
    borderWidth: 1,
    borderColor: theme.divider,
    shadowColor: '#000000',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  };
}

import { StyleSheet } from 'react-native';
import { SERIF_FONT } from './coupleTheme';

/**
 * Centralized Design System for Aubade Sanctuary
 * Single source of truth for spacing, radii, typography, and shared primitives.
 */

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
} as const;

export const DS_RADII = {
  sm: 8,
  md: 12,
  row: 14,
  card: 16,
  sheet: 24,
  pill: 999,
} as const;

export const TYPOGRAPHY = StyleSheet.create({
  pageTitle: {
    fontFamily: SERIF_FONT,
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  modalTitle: {
    fontFamily: SERIF_FONT,
    fontSize: 20,
    fontWeight: '700',
  },
  sectionTitle: {
    fontFamily: SERIF_FONT,
    fontSize: 18,
    fontWeight: '700',
  },
  sectionSub: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
  },
  itemTitle: {
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 21,
  },
  body: {
    fontSize: 14,
    fontWeight: '500',
    lineHeight: 20,
  },
  caption: {
    fontSize: 12,
    fontWeight: '500',
  },
  micro: {
    fontSize: 11,
    fontWeight: '600',
  },
  button: {
    fontSize: 13,
    fontWeight: '600',
  },
  sectionAction: {
    fontSize: 13,
    fontWeight: '600',
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  primaryBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
  numeric: {
    fontVariant: ['tabular-nums'],
  },
});

export const DS = StyleSheet.create({
  /** Primary tab ScrollView container */
  screenScroll: {
    paddingHorizontal: SPACING.xl,
    paddingTop: 14,
    paddingBottom: 32,
    gap: SPACING.lg,
  },
  /** Elevated container card (Settings, Wish List, Gifts, Daily Prompt, etc.) */
  card: {
    borderRadius: DS_RADII.card,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  /** Individual list/event item row card */
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    borderRadius: DS_RADII.row,
    padding: 14,
    borderWidth: 1,
  },
  /** Standard full-width "+ Add ..." action bar */
  addRowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: DS_RADII.row,
    marginTop: 2,
  },
  /** Standard 36x36 header / modal icon button */
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: DS_RADII.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  /** Standard section-header action button (New list, View all, Add click, Pick for Us, Edit) */
  sectionActionBtn: {
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 12,
    borderRadius: DS_RADII.md,
  },
  /** Standard pill/button control */
  pillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: DS_RADII.md,
  },
  /** Standard search bar container */
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    borderRadius: DS_RADII.row,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 2,
  },
  /** Standard form text input */
  input: {
    borderRadius: DS_RADII.md,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
  },
  /** Standard modal primary CTA button */
  primaryBtn: {
    borderRadius: DS_RADII.row,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  /** Standard selectable chip/tag inside forms & filters */
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: DS_RADII.md,
  },
  /** Standard full-screen modal header */
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: SPACING.xl,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  /** Standard empty state card */
  emptyCard: {
    borderRadius: DS_RADII.card,
    padding: SPACING.xxl,
    alignItems: 'center',
    gap: 6,
  },
  /** Standard "+N more · View all" overflow banner */
  moreBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: DS_RADII.md,
  },
});

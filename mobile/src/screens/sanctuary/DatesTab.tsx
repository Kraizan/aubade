import React, { useMemo, useState } from 'react';
import {
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useApp } from '../../context/AppContext';
import { getCardElevation, getCoupleTheme, SERIF_FONT } from '../../theme/coupleTheme';
import { DS, TYPOGRAPHY } from '../../theme/designSystem';
import { DateEvent } from '../../types/app';
import { AddEventModal } from '../../components/together/AddEventModal';
import { PartnerVaultSection } from '../../components/together/PartnerVaultSection';
import { SharedListsSection } from '../../components/together/SharedListsSection';
import { AddMediaModal } from '../../components/together/AddMediaModal';
import { AddRememberModal } from '../../components/together/AddRememberModal';
import { AddGiftModal } from '../../components/together/AddGiftModal';
import { AddWishModal } from '../../components/together/AddWishModal';
import { BottomSheet } from '../../components/common/BottomSheet';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import * as Haptics from 'expo-haptics';

function daysUntilISO(dateISO: string, recurringYearly?: boolean): number {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const parts = dateISO.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return 0;
  let target = new Date(parts[0], parts[1] - 1, parts[2]);
  if (recurringYearly) {
    target = new Date(today.getFullYear(), parts[1] - 1, parts[2]);
    if (target.getTime() < today.getTime()) {
      target = new Date(today.getFullYear() + 1, parts[1] - 1, parts[2]);
    }
  }
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

function formatReadableDate(dateISO: string): string {
  const parts = dateISO.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateISO;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function dateIcon(cat: DateEvent['category']): keyof typeof Ionicons.glyphMap {
  if (cat === 'meetup') return 'airplane-outline';
  if (cat === 'anniversary') return 'heart-outline';
  if (cat === 'birthday') return 'gift-outline';
  if (cat === 'custom') return 'pricetag-outline';
  return 'calendar-outline';
}

function extractDomain(url?: string): string | null {
  if (!url) return null;
  return url.replace(/^https?:\/\/(www\.)?/i, '').split('/')[0] || null;
}

interface DatesTabProps {
  onJumpToMessage?: (messageId: string) => void;
}

export const DatesTab: React.FC<DatesTabProps> = ({ onJumpToMessage }) => {
  const {
    profile,
    dates,
    giftIdeas,
    meetupItems,
    partnerFacts,
    savedLinks,
    wishList,
    addDateEvent,
    updateDateEvent,
    deleteDateEvent,
    addGiftIdea,
    toggleGiftDone,
    deleteGiftIdea,
    addWishItem,
    toggleWishGot,
    deleteWishItem,
    toggleMeetupItem,
    toggleMeetupPriority,
    deleteMeetupItem,
    addMeetupItem,
    rememberMessageAsFact,
    deletePartnerFact,
    addSavedLink,
    toggleSavedLink,
    deleteSavedLink,
    updateProfile,
  } = useApp();

  const mode = profile?.themeMode ?? 'light';
  const theme = getCoupleTheme(profile?.rolePreset, mode);
  const partnerName = profile?.partnerName ?? 'Partner';

  const [section, setSection] = useState<'media' | 'partner' | 'plans'>('media');

  // Dates state
  const [showAddDate, setShowAddDate] = useState(false);
  const [editingDate, setEditingDate] = useState<DateEvent | null>(null);
  const [dateFilter, setDateFilter] = useState<'all' | 'once' | 'yearly'>('all');

  // Partner Vault state
  const [showAddRemember, setShowAddRemember] = useState(false);
  const [showAddGift, setShowAddGift] = useState(false);
  const [showAddWish, setShowAddWish] = useState(false);

  // Shared Lists state
  const [selectedList, setSelectedList] = useState<string | null>(null);
  const [showAddMedia, setShowAddMedia] = useState(false);

  // Destructive confirmation state
  const [pendingConfirm, setPendingConfirm] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: () => Promise<void> | void;
  } | null>(null);

  const customListNames = useMemo(() => {
    const base = profile?.savedListNames ?? [
      'When We Meet',
      'Watch Together',
      'Songs',
      'Date Spots',
      'Recipes',
      'Books',
    ];
    const fromItems = savedLinks
      .map((l) => l.listName)
      .filter((n): n is string => Boolean(n));
    return Array.from(new Set([...base, ...fromItems]));
  }, [profile?.savedListNames, savedLinks]);

  const handleCreateList = async (name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    if (customListNames.includes(trimmed)) return;
    await updateProfile({ savedListNames: [...customListNames, trimmed] });
  };

  const handleDeleteList = async (name: string) => {
    setPendingConfirm({
      title: `Delete "${name}"?`,
      message: 'This removes the list from your Shared Lists.',
      confirmLabel: 'Delete',
      onConfirm: async () => {
        const next = customListNames.filter((n) => n !== name);
        await updateProfile({ savedListNames: next });
        if (selectedList === name) setSelectedList(null);
      },
    });
  };

  // Next upcoming meetup or event for Hero Countdown
  const sortedDates = useMemo(() => {
    return [...dates]
      .map((d) => ({
        ...d,
        daysLeft: daysUntilISO(d.dateISO, d.recurringYearly),
      }))
      .sort((a, b) => {
        if (a.daysLeft >= 0 && b.daysLeft < 0) return -1;
        if (a.daysLeft < 0 && b.daysLeft >= 0) return 1;
        return a.daysLeft - b.daysLeft;
      });
  }, [dates]);

  const filteredDates = useMemo(() => {
    if (dateFilter === 'once') return sortedDates.filter((d) => !d.recurringYearly);
    if (dateFilter === 'yearly') return sortedDates.filter((d) => d.recurringYearly);
    return sortedDates;
  }, [sortedDates, dateFilter]);

  const nextMilestone = sortedDates.find((d) => d.category === 'meetup' && d.daysLeft >= 0)
    ?? sortedDates.find((d) => d.daysLeft >= 0)
    ?? sortedDates[0];

  const doneMeetups = meetupItems.filter((m) => m.done).length;
  const meetupProgress = meetupItems.length > 0 ? doneMeetups / meetupItems.length : 0;

  const activeMeetups = useMemo(() => {
    return meetupItems
      .filter((m) => !m.done)
      .sort((a, b) => ((b.priority ? 1 : 0) - (a.priority ? 1 : 0)));
  }, [meetupItems]);

  const completedMeetups = useMemo(() => {
    return meetupItems.filter((m) => m.done);
  }, [meetupItems]);

  return (
    <>
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      {/* Segmented Switcher */}
      <View
        style={[
          styles.segmentBar,
          { backgroundColor: theme.surface },
          getCardElevation(theme, false),
        ]}
      >
        {(
          [
            { id: 'media', label: 'Lists', icon: 'list-outline' as const },
            { id: 'partner', label: partnerName, icon: 'heart-outline' as const },
            { id: 'plans', label: 'Dates', icon: 'calendar-outline' as const },
          ] as const
        ).map((tab) => {
          const active = section === tab.id;
          return (
            <TouchableOpacity
              key={tab.id}
              style={[
                styles.segmentBtn,
                active && { backgroundColor: theme.primary },
              ]}
              onPress={() => setSection(tab.id)}
            >
              <Ionicons
                name={tab.icon}
                size={14}
                color={active ? theme.primaryText : theme.textMuted}
              />
              <Text
                style={[
                  styles.segmentText,
                  { color: active ? theme.primaryText : theme.textMuted },
                ]}
                numberOfLines={1}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {section === 'plans' && (
        <View style={styles.openSection}>
          <View style={styles.cardHeaderRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.cardTitle, { color: theme.text }]}>
                Dates &amp; Events
              </Text>
              <Text style={[styles.cardSub, { color: theme.textMuted }]}>
                Tap any event to edit · One-time &amp; yearly
              </Text>
            </View>
          </View>

          {/* Hero Countdown Banner */}
          {nextMilestone && (
            <TouchableOpacity
              activeOpacity={0.88}
              onPress={() => {
                setEditingDate(nextMilestone);
                setShowAddDate(true);
              }}
              style={[
                styles.heroCard,
                { backgroundColor: theme.heroBg, overflow: 'hidden' },
                getCardElevation(theme, true),
              ]}
            >
              <View style={styles.heroLeft}>
                <Text style={[styles.heroKicker, { color: theme.primary }]}>
                  Next together
                </Text>
                <Text style={[styles.heroTitle, { color: theme.text }]} numberOfLines={1}>
                  {nextMilestone.title}
                </Text>
                <Text style={[styles.heroSub, { color: theme.textMuted }]} numberOfLines={1}>
                  {formatReadableDate(nextMilestone.dateISO)}
                  {nextMilestone.notes ? ` · ${nextMilestone.notes}` : ''}
                </Text>
              </View>
              <View style={[styles.daysBadge, { backgroundColor: theme.primary }]}>
                <Text style={[styles.daysNum, { color: theme.primaryText, fontVariant: ['tabular-nums'] }]}>
                  {Math.max(0, nextMilestone.daysLeft)}
                </Text>
                <Text style={[styles.daysLabel, { color: theme.primaryText }]}>
                  {nextMilestone.daysLeft === 1 ? 'day' : 'days'}
                </Text>
              </View>
            </TouchableOpacity>
          )}

            {/* Repeat Filter */}
            <View style={styles.filterRow}>
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'once', label: 'One-time' },
                  { id: 'yearly', label: 'Yearly' },
                ] as const
              ).map((f) => {
                const active = dateFilter === f.id;
                return (
                  <TouchableOpacity
                    key={f.id}
                    style={[
                      styles.filterChip,
                      {
                        backgroundColor: active ? theme.primary : theme.surfaceAlt,
                      },
                    ]}
                    onPress={() => setDateFilter(f.id)}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        { color: active ? theme.primaryText : theme.textMuted },
                      ]}
                    >
                      {f.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.datesListStack}>
              {(nextMilestone && dateFilter === 'all' && filteredDates.length > 1
                ? filteredDates.filter((d) => d.id !== nextMilestone.id)
                : filteredDates
              ).map((d) => (
                <TouchableOpacity
                  key={d.id}
                  activeOpacity={0.75}
                  onPress={() => {
                    setEditingDate(d);
                    setShowAddDate(true);
                  }}
                  style={[
                    styles.openRowCard,
                    {
                      backgroundColor: theme.surface,
                      borderColor: theme.divider,
                    },
                    getCardElevation(theme, false),
                  ]}
                >
                  <View style={[styles.iconCircle, { backgroundColor: theme.primarySoft }]}>
                    <Ionicons name={dateIcon(d.category)} size={16} color={theme.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.rowTitle, { color: theme.text }]} numberOfLines={1}>
                      {d.title}
                    </Text>
                    <Text style={[styles.rowSub, { color: theme.textMuted }]}>
                      {formatReadableDate(d.dateISO)}
                      {d.recurringYearly ? ' · Yearly' : ' · One-time'}
                      {d.customCategory ? ` · ${d.customCategory}` : ''}
                      {d.notes ? ` · ${d.notes}` : ''}
                    </Text>
                  </View>
                  <View style={[styles.etaBadge, { backgroundColor: theme.surfaceAlt }]}>
                    <Text style={[styles.etaText, { color: theme.text }]}>
                      {d.daysLeft === 0
                        ? 'Today'
                        : d.daysLeft > 0
                          ? `${d.daysLeft}d`
                          : `${Math.abs(d.daysLeft)}d ago`}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity
              style={[styles.rowAddBtn, { backgroundColor: theme.surfaceAlt }]}
              onPress={() => {
                setEditingDate(null);
                setShowAddDate(true);
              }}
            >
              <Ionicons name="add" size={16} color={theme.primary} />
              <Text style={[styles.rowAddText, { color: theme.primary }]}>
                Add event
              </Text>
            </TouchableOpacity>
        </View>
      )}

      {section === 'partner' && (
        <PartnerVaultSection
          theme={theme}
          partnerName={partnerName}
          isProAi={Boolean(profile?.isPro && profile?.localAiOptIn)}
          wishList={wishList}
          partnerFacts={partnerFacts}
          giftIdeas={giftIdeas}
          onToggleWishGot={toggleWishGot}
          onDeleteWish={(id) =>
            setPendingConfirm({
              title: 'Delete wish?',
              message: 'Remove this item from your wish list?',
              confirmLabel: 'Delete',
              onConfirm: () => deleteWishItem(id),
            })
          }
          onOpenAddWish={() => setShowAddWish(true)}
          onDeleteFact={(id) =>
            setPendingConfirm({
              title: 'Delete note?',
              message: 'Remove this remembered note?',
              confirmLabel: 'Delete',
              onConfirm: () => deletePartnerFact(id),
            })
          }
          onOpenAddRemember={() => setShowAddRemember(true)}
          onToggleGiftDone={toggleGiftDone}
          onDeleteGift={(id) =>
            setPendingConfirm({
              title: 'Delete gift idea?',
              message: 'Remove this gift idea?',
              confirmLabel: 'Delete',
              onConfirm: () => deleteGiftIdea(id),
            })
          }
          onOpenAddGift={() => setShowAddGift(true)}
          onJumpToMessage={onJumpToMessage}
        />
      )}

      {section === 'media' && (
        <SharedListsSection
          theme={theme}
          items={savedLinks}
          listNames={customListNames}
          selectedList={selectedList}
          onSelectList={setSelectedList}
          onCreateList={handleCreateList}
          onDeleteList={handleDeleteList}
          onToggleItem={toggleSavedLink}
          onDeleteItem={(id) =>
            setPendingConfirm({
              title: 'Delete item?',
              message: 'Remove this saved item from the list?',
              confirmLabel: 'Delete',
              onConfirm: () => deleteSavedLink(id),
            })
          }
          onOpenAdd={() => setShowAddMedia(true)}
        />
      )}
    </ScrollView>

      <AddEventModal
        visible={showAddDate}
        theme={theme}
        initialEvent={editingDate}
        onClose={() => {
          setShowAddDate(false);
          setEditingDate(null);
        }}
        onSave={async (ev) => {
          if (editingDate) {
            await updateDateEvent(editingDate.id, ev);
          } else {
            await addDateEvent(ev);
          }
        }}
        onDelete={async (id) => {
          setPendingConfirm({
            title: 'Delete event?',
            message: 'Remove this date from your calendar?',
            confirmLabel: 'Delete',
            onConfirm: () => deleteDateEvent(id),
          });
        }}
      />

      <AddMediaModal
        visible={showAddMedia}
        theme={theme}
        listNames={customListNames}
        initialListName={selectedList}
        onCreateList={handleCreateList}
        onClose={() => setShowAddMedia(false)}
        onSave={addSavedLink}
      />

      <AddRememberModal
        visible={showAddRemember}
        theme={theme}
        onClose={() => setShowAddRemember(false)}
        onSave={async (text, label) => {
          await rememberMessageAsFact(text, { label });
        }}
      />

      <AddGiftModal
        visible={showAddGift}
        theme={theme}
        partnerName={partnerName}
        onClose={() => setShowAddGift(false)}
        onSave={async (idea, extras) => {
          await addGiftIdea(idea, 'Added by you', extras);
        }}
      />

      <AddWishModal
        visible={showAddWish}
        theme={theme}
        partnerName={partnerName}
        onClose={() => setShowAddWish(false)}
        onSave={addWishItem}
      />

      <ConfirmDialog
        visible={Boolean(pendingConfirm)}
        theme={theme}
        destructive
        title={pendingConfirm?.title ?? 'Delete?'}
        message={pendingConfirm?.message ?? ''}
        confirmLabel={pendingConfirm?.confirmLabel ?? 'Delete'}
        onCancel={() => setPendingConfirm(null)}
        onConfirm={async () => {
          const action = pendingConfirm?.onConfirm;
          setPendingConfirm(null);
          if (action) await action();
        }}
      />
    </>
  );
};

const styles = StyleSheet.create({
  scroll: { ...DS.screenScroll },
  heroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderRadius: 16,
  },
  heroLeft: { flex: 1, gap: 2 },
  heroKicker: { fontSize: 12, fontWeight: '600' },
  heroTitle: { fontFamily: SERIF_FONT, fontSize: 20, fontWeight: '600' },
  heroSub: { fontSize: 12, fontWeight: '500' },
  daysBadge: {
    minWidth: 62,
    height: 62,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 10,
  },
  daysNum: { fontFamily: SERIF_FONT, fontSize: 22, fontWeight: '600', lineHeight: 24 },
  daysLabel: { fontSize: 11, fontWeight: '500' },
  segmentBar: {
    flexDirection: 'row',
    borderRadius: 22,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: { fontSize: 13, fontWeight: '700' },
  card: { padding: 18, borderRadius: 22, gap: 10 },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  cardTitle: { ...TYPOGRAPHY.sectionTitle },
  cardSub: { ...TYPOGRAPHY.sectionSub },
  rowAddBtn: { ...DS.addRowBtn, marginTop: 4 },
  rowAddText: { ...TYPOGRAPHY.button, fontWeight: '700' },
  countPill: { paddingHorizontal: 11, paddingVertical: 5, borderRadius: 12 },
  countPillText: { fontSize: 12, fontWeight: '700' },
  rowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingVertical: 10,
  },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  rowTitle: { fontSize: 14, fontWeight: '600' },
  rowSub: { fontSize: 12, marginTop: 2 },
  doneText: { textDecorationLine: 'line-through' },
  etaBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  etaText: { fontSize: 11, fontWeight: '700' },
  addDateBox: { gap: 8, marginTop: 2 },
  addRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  input: { borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10, fontSize: 13 },
  addBtn: {
    width: 42,
    height: 42,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  saveDateBtn: {
    paddingHorizontal: 16,
    height: 42,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  saveDateText: { fontSize: 13, fontWeight: '700' },
  completedSection: {
    marginTop: 6,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 2,
  },
  completedToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  completedToggleText: { fontSize: 12, fontWeight: '600' },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 40,
  },
  searchInput: { flex: 1, fontSize: 14 },
  countMuted: { fontSize: 13, fontWeight: '600' },
  rememberHeaderLeft: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  rememberLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  factLabel: { fontSize: 11, fontWeight: '600' },
  wishToggle: {
    flexDirection: 'row',
    borderRadius: 14,
    padding: 3,
    gap: 3,
  },
  wishToggleBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 11,
    alignItems: 'center',
  },
  wishToggleText: { fontSize: 12, fontWeight: '700' },
  cheatTileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  cheatTileVal: {
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  cheatEditCol: { gap: 8 },
  cheatLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  quickAskRow: { gap: 8, paddingVertical: 2 },
  quickAskChip: { paddingHorizontal: 11, paddingVertical: 6, borderRadius: 12 },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  filterChip: { paddingHorizontal: 11, paddingVertical: 6, borderRadius: 12 },
  filterChipText: { fontSize: 12, fontWeight: '600' },
  filterPill: { paddingHorizontal: 13, paddingVertical: 7, borderRadius: 16 },
  progressTrack: { height: 5, borderRadius: 3, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 3 },
  meetupCheckBtn: { paddingVertical: 2 },
  meetupMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  iconActionBtn: { padding: 4 },
  emptyHint: { fontSize: 12, paddingVertical: 8 },
  quickAskText: { fontSize: 12, fontWeight: '600' },
  answerPill: { padding: 12, borderRadius: 14 },
  answerPillText: { fontSize: 13, fontWeight: '600', lineHeight: 19 },
  savedBodyRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  pickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  pickBtnText: { fontSize: 12, fontWeight: '700' },
  pickedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
  },
  pickedBannerText: { flex: 1, fontSize: 13, fontWeight: '700' },
  countdownHero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 18,
    borderWidth: 1,
  },
  microLabel: { fontSize: 11, fontWeight: '600', letterSpacing: 0.3 },
  countdownTitle: { fontFamily: SERIF_FONT, fontSize: 20, fontWeight: '700', lineHeight: 25 },
  countdownBadge: {
    minWidth: 72,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  openSection: {
    gap: 16,
    paddingTop: 2,
  },
  datesListStack: {
    gap: 10,
  },
  openRowCard: {
    ...DS.rowCard,
  },
  countdownNum: { fontFamily: SERIF_FONT, fontSize: 26, fontWeight: '700', lineHeight: 30 },
  countdownUnit: { fontSize: 10, fontWeight: '600', letterSpacing: 0.3, marginTop: 2 },
  planSheetList: { gap: 8, paddingBottom: 8 },
  planSheetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: 14,
  },
  planSheetText: { fontSize: 15, fontWeight: '600' },
});

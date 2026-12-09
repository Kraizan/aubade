import React, { useMemo, useState } from 'react';
import {
  Linking,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { CoupleTheme, getCardElevation } from '../../theme/coupleTheme';
import { DS, TYPOGRAPHY } from '../../theme/designSystem';
import { answerPartnerFactQueryAsync } from '../../services/localAI';
import { GiftIdea, PartnerFact, WishItem } from '../../types/app';
import { extractDomain } from '../../utils/listHelpers';
import { RememberedModal } from './RememberedModal';

const PREVIEW_LIMIT = 4;

interface PartnerVaultSectionProps {
  theme: CoupleTheme;
  partnerName: string;
  isProAi: boolean;
  wishList: WishItem[];
  partnerFacts: PartnerFact[];
  giftIdeas: GiftIdea[];
  onToggleWishGot: (id: string) => void;
  onDeleteWish: (id: string) => void;
  onOpenAddWish: () => void;
  onDeleteFact: (id: string) => void;
  onOpenAddRemember: () => void;
  onToggleGiftDone: (id: string) => void;
  onDeleteGift: (id: string) => void;
  onOpenAddGift: () => void;
  onJumpToMessage?: (msgId: string) => void;
}

export const PartnerVaultSection: React.FC<PartnerVaultSectionProps> = ({
  theme,
  partnerName,
  isProAi,
  wishList,
  partnerFacts,
  giftIdeas,
  onToggleWishGot,
  onDeleteWish,
  onOpenAddWish,
  onDeleteFact,
  onOpenAddRemember,
  onToggleGiftDone,
  onDeleteGift,
  onOpenAddGift,
  onJumpToMessage,
}) => {
  const [wishTab, setWishTab] = useState<'partner' | 'me'>('partner');
  const [askQuery, setAskQuery] = useState('');
  const [askResult, setAskResult] = useState<string | null>(null);
  const [showAllModal, setShowAllModal] = useState(false);
  const cardShadow = getCardElevation(theme, false);

  const visibleWishes = useMemo(
    () => wishList.filter((w) => w.owner === wishTab),
    [wishList, wishTab]
  );

  const filteredFacts = useMemo(() => {
    const q = askQuery.trim().toLowerCase();
    if (!q) return partnerFacts;
    return partnerFacts.filter(
      (f) =>
        f.label.toLowerCase().includes(q) ||
        f.value.toLowerCase().includes(q) ||
        f.sourceQuote.toLowerCase().includes(q)
    );
  }, [partnerFacts, askQuery]);

  const previewFacts = useMemo(
    () => filteredFacts.slice(0, PREVIEW_LIMIT),
    [filteredFacts]
  );
  const hiddenCount = Math.max(0, filteredFacts.length - PREVIEW_LIMIT);

  const handleAsk = async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed) {
      setAskResult(null);
      return;
    }
    const ans = await answerPartnerFactQueryAsync(trimmed, partnerFacts, isProAi);
    setAskResult(ans);
  };

  return (
    <>
      {/* Things to Remember */}
      <View style={styles.openSection}>
        <View style={styles.cardHeaderRow}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>Things to Remember</Text>
            <Text style={[styles.cardSub, { color: theme.textMuted }]}>
              Sizes, favorites &amp; saved moments
            </Text>
          </View>
          {partnerFacts.length > 0 && (
            <TouchableOpacity
              style={[styles.viewAllBtn, { backgroundColor: theme.surfaceAlt }]}
              onPress={() => setShowAllModal(true)}
            >
              <Text style={[styles.viewAllText, { color: theme.text }]}>
                View all ({partnerFacts.length})
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {partnerFacts.length > 0 && (
          <View style={[styles.searchBar, { backgroundColor: theme.surface }, cardShadow]}>
            <Ionicons name="search-outline" size={16} color={theme.textMuted} />
            <TextInput
              style={[styles.searchInput, { color: theme.text }]}
              placeholder={`Search or ask about ${partnerName}...`}
              placeholderTextColor={theme.textMuted}
              returnKeyType="search"
              value={askQuery}
              onChangeText={(val) => {
                setAskQuery(val);
                if (!val.trim()) setAskResult(null);
              }}
              onSubmitEditing={() => handleAsk(askQuery)}
            />
            {askQuery.length > 0 && (
              <TouchableOpacity
                onPress={() => {
                  setAskQuery('');
                  setAskResult(null);
                }}
              >
                <Ionicons name="close-circle" size={17} color={theme.textMuted} />
              </TouchableOpacity>
            )}
          </View>
        )}

        {askResult && (
          <View style={[styles.answerPill, { backgroundColor: theme.primarySoft }]}>
            <Text style={[styles.answerPillText, { color: theme.primary }]}>
              {askResult}
            </Text>
          </View>
        )}

        {previewFacts.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: theme.surface }, cardShadow]}>
            <Ionicons name="bookmark-outline" size={22} color={theme.textMuted} />
            <Text style={[styles.emptyHint, { color: theme.textMuted, textAlign: 'center' }]}>
              {partnerFacts.length === 0
                ? 'Long-press any message in Chat or tap Add note to save details.'
                : 'No matching notes.'}
            </Text>
          </View>
        ) : (
          <View style={styles.factsListWrap}>
            {previewFacts.map((fact, idx) => (
              <View
                key={fact.id}
                style={[
                  styles.factLineRow,
                  idx > 0 && {
                    borderTopWidth: StyleSheet.hairlineWidth,
                    borderTopColor: theme.divider,
                  },
                ]}
              >
                <View style={styles.factLeftCol}>
                  <Text style={[styles.factKeyText, { color: theme.primary }]} numberOfLines={1}>
                    {fact.label}
                  </Text>
                  <Text style={[styles.factValText, { color: theme.text }]} numberOfLines={2}>
                    {fact.value}
                  </Text>
                </View>

                <View style={styles.factActions}>
                  {fact.messageId && onJumpToMessage && (
                    <TouchableOpacity
                      style={[styles.jumpBtn, { backgroundColor: theme.surfaceAlt }]}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        onJumpToMessage(fact.messageId!);
                      }}
                    >
                      <Ionicons name="chatbubble-outline" size={12} color={theme.primary} />
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity
                    style={styles.iconActionBtn}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                      onDeleteFact(fact.id);
                    }}
                  >
                    <Ionicons name="trash-outline" size={15} color={theme.textMuted} />
                  </TouchableOpacity>
                </View>
              </View>
            ))}

            {hiddenCount > 0 && (
              <TouchableOpacity
                style={[styles.moreBanner, { backgroundColor: theme.surfaceAlt }]}
                onPress={() => setShowAllModal(true)}
              >
                <Text style={[styles.moreBannerText, { color: theme.text }]}>
                  +{hiddenCount} more {hiddenCount === 1 ? 'note' : 'notes'} · Open all
                </Text>
                <Ionicons name="chevron-forward" size={15} color={theme.textMuted} />
              </TouchableOpacity>
            )}
          </View>
        )}

        <TouchableOpacity
          style={[styles.rowAddBtn, { backgroundColor: theme.surfaceAlt }]}
          onPress={onOpenAddRemember}
        >
          <Ionicons name="add" size={16} color={theme.primary} />
          <Text style={[styles.rowAddText, { color: theme.primary }]}>Add note</Text>
        </TouchableOpacity>
      </View>

      <View style={[styles.sectionDivider, { backgroundColor: theme.borderHighlight }]} />

      {/* Shared Wish List */}
      <View style={[styles.card, { backgroundColor: theme.surface }, cardShadow]}>
        <View style={styles.cardHeaderRow}>
          <Text style={[styles.cardTitle, { color: theme.text }]}>Wish List</Text>
        </View>

        <View style={[styles.wishToggle, { backgroundColor: theme.surfaceAlt }]}>
          {(
            [
              { id: 'partner', label: `${partnerName}’s` },
              { id: 'me', label: 'Mine' },
            ] as const
          ).map((t) => {
            const active = wishTab === t.id;
            return (
              <TouchableOpacity
                key={t.id}
                style={[styles.wishToggleBtn, active && { backgroundColor: theme.surface }]}
                onPress={() => setWishTab(t.id)}
              >
                <Text
                  style={[
                    styles.wishToggleText,
                    { color: active ? theme.text : theme.textMuted },
                  ]}
                >
                  {t.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {visibleWishes.length === 0 ? (
          <Text style={[styles.emptyHint, { color: theme.textMuted }]}>
            {wishTab === 'partner'
              ? `Nothing on ${partnerName}’s wish list yet.`
              : 'Add something you’d love to get.'}
          </Text>
        ) : (
          visibleWishes.map((w, idx) => {
            const domain = extractDomain(w.url);
            return (
              <View
                key={w.id}
                style={[
                  styles.rowItem,
                  idx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.divider },
                ]}
              >
                {wishTab === 'partner' && (
                  <TouchableOpacity
                    style={styles.meetupCheckBtn}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                      onToggleWishGot(w.id);
                    }}
                  >
                    <Ionicons
                      name={w.isGot ? 'checkmark-circle' : 'ellipse-outline'}
                      size={21}
                      color={w.isGot ? theme.primary : theme.textMuted}
                    />
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  style={{ flex: 1 }}
                  activeOpacity={w.url ? 0.65 : 1}
                  disabled={!w.url}
                  onPress={() => w.url && Linking.openURL(w.url).catch(() => {})}
                >
                  <Text
                    style={[
                      styles.rowTitle,
                      { color: w.isGot && wishTab === 'partner' ? theme.textMuted : theme.text },
                      w.isGot && wishTab === 'partner' && styles.doneText,
                    ]}
                  >
                    {w.title}
                  </Text>
                  {(w.notes || domain) && (
                    <Text style={[styles.rowSub, { color: theme.textMuted }]} numberOfLines={1}>
                      {[w.notes, domain].filter(Boolean).join(' · ')}
                    </Text>
                  )}
                </TouchableOpacity>

                {wishTab === 'me' && (
                  <TouchableOpacity
                    style={styles.iconActionBtn}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                      onDeleteWish(w.id);
                    }}
                  >
                    <Ionicons name="trash-outline" size={16} color={theme.textMuted} />
                  </TouchableOpacity>
                )}
              </View>
            );
          })
        )}

        {wishTab === 'me' && (
          <TouchableOpacity
            style={[styles.rowAddBtn, { backgroundColor: theme.surfaceAlt }]}
            onPress={onOpenAddWish}
          >
            <Ionicons name="add" size={16} color={theme.primary} />
            <Text style={[styles.rowAddText, { color: theme.primary }]}>Add wish</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Gifts for Partner (Private) */}
      <View style={[styles.card, { backgroundColor: theme.surface }, cardShadow]}>
        <View style={styles.cardHeaderRow}>
          <Text style={[styles.cardTitle, { color: theme.text }]}>
            Gifts for {partnerName}
          </Text>
          <Ionicons name="lock-closed-outline" size={15} color={theme.textMuted} />
        </View>

        {giftIdeas.length === 0 ? (
          <Text style={[styles.emptyHint, { color: theme.textMuted }]}>
            Keep secret gift ideas &amp; links here.
          </Text>
        ) : (
          giftIdeas.map((g, idx) => {
            const domain = extractDomain(g.url);
            return (
              <View
                key={g.id}
                style={[
                  styles.rowItem,
                  idx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.divider },
                ]}
              >
                <TouchableOpacity
                  style={styles.meetupCheckBtn}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                    onToggleGiftDone(g.id);
                  }}
                >
                  <Ionicons
                    name={g.isDone ? 'checkmark-circle' : 'ellipse-outline'}
                    size={21}
                    color={g.isDone ? theme.primary : theme.textMuted}
                  />
                </TouchableOpacity>

                <TouchableOpacity
                  style={{ flex: 1 }}
                  activeOpacity={g.url ? 0.65 : 1}
                  disabled={!g.url}
                  onPress={() => g.url && Linking.openURL(g.url).catch(() => {})}
                >
                  <Text
                    style={[
                      styles.rowTitle,
                      { color: g.isDone ? theme.textMuted : theme.text },
                      g.isDone && styles.doneText,
                    ]}
                  >
                    {g.idea}
                  </Text>
                  {(g.occasion || g.notes || domain) && (
                    <Text style={[styles.rowSub, { color: theme.textMuted }]} numberOfLines={1}>
                      {[g.occasion, g.notes, domain].filter(Boolean).join(' · ')}
                    </Text>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.iconActionBtn}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                    onDeleteGift(g.id);
                  }}
                >
                  <Ionicons name="trash-outline" size={16} color={theme.textMuted} />
                </TouchableOpacity>
              </View>
            );
          })
        )}

        <TouchableOpacity
          style={[styles.rowAddBtn, { backgroundColor: theme.surfaceAlt }]}
          onPress={onOpenAddGift}
        >
          <Ionicons name="add" size={16} color={theme.primary} />
          <Text style={[styles.rowAddText, { color: theme.primary }]}>Add gift</Text>
        </TouchableOpacity>
      </View>

      <RememberedModal
        visible={showAllModal}
        theme={theme}
        isProAi={isProAi}
        facts={partnerFacts}
        onClose={() => setShowAllModal(false)}
        onDeleteFact={onDeleteFact}
        onOpenAdd={onOpenAddRemember}
        onJumpToMessage={onJumpToMessage}
      />
    </>
  );
};

const styles = StyleSheet.create({
  card: { ...DS.card },
  sectionDivider: { height: 1, marginVertical: 6 },
  openSection: { gap: 12, paddingHorizontal: 2 },
  cardHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardTitle: { ...TYPOGRAPHY.sectionTitle },
  cardSub: { ...TYPOGRAPHY.sectionSub },
  viewAllBtn: { ...DS.sectionActionBtn },
  viewAllText: { ...TYPOGRAPHY.sectionAction, ...TYPOGRAPHY.numeric },
  searchBar: { ...DS.searchBar },
  searchInput: { ...DS.searchInput },
  answerPill: { borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10 },
  answerPillText: { fontSize: 13, fontWeight: '600', lineHeight: 18 },
  emptyCard: { ...DS.emptyCard },
  factsListWrap: { gap: 4 },
  factLineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 11,
    paddingHorizontal: 2,
  },
  factLeftCol: { flex: 1, gap: 2 },
  factKeyText: { fontSize: 11, fontWeight: '700' },
  factValText: { fontSize: 15, fontWeight: '500', lineHeight: 21 },
  factActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  jumpBtn: {
    width: 28,
    height: 28,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreBanner: { ...DS.moreBanner },
  moreBannerText: { ...TYPOGRAPHY.button, ...TYPOGRAPHY.numeric },
  wishToggle: { flexDirection: 'row', borderRadius: 12, padding: 3, gap: 3 },
  wishToggleBtn: { flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: 'center' },
  wishToggleText: { ...TYPOGRAPHY.button },
  emptyHint: { fontSize: 13, lineHeight: 19, paddingVertical: 6 },
  rowItem: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  meetupCheckBtn: { padding: 2 },
  rowTitle: { fontSize: 14, fontWeight: '600' },
  rowSub: { ...TYPOGRAPHY.caption, marginTop: 2 },
  doneText: { textDecorationLine: 'line-through', opacity: 0.7 },
  iconActionBtn: { padding: 4 },
  rowAddBtn: { ...DS.addRowBtn },
  rowAddText: { ...TYPOGRAPHY.button, fontWeight: '700' },
});

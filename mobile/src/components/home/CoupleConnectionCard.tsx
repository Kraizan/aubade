import React, { useState } from 'react';
import {
  LayoutAnimation,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { CoupleTheme, getCardElevation } from '../../theme/coupleTheme';
import { UserProfile } from '../../types/app';

const PRESET_STATUSES = [
  { label: 'Free', icon: 'sparkles-outline' as const },
  { label: 'Busy', icon: 'time-outline' as const },
  { label: 'Family nearby', icon: 'people-outline' as const },
  { label: 'Miss you', icon: 'heart-outline' as const },
];

interface CoupleConnectionCardProps {
  profile: UserProfile;
  theme: CoupleTheme;
  onUpdateProfile: (patch: Partial<UserProfile>) => Promise<void>;
}

export const CoupleConnectionCard: React.FC<CoupleConnectionCardProps> = ({
  profile,
  theme,
  onUpdateProfile,
}) => {
  const [statusPickerOpen, setStatusPickerOpen] = useState(false);
  const [addingCustomStatus, setAddingCustomStatus] = useState(false);
  const [customStatusDraft, setCustomStatusDraft] = useState('');
  const softShadow = getCardElevation(theme, true);

  const handleSaveCustomStatus = async () => {
    const trimmed = customStatusDraft.trim();
    if (!trimmed) {
      setAddingCustomStatus(false);
      return;
    }
    const existing = profile.customStatuses ?? [];
    const nextCustom = existing.includes(trimmed)
      ? existing
      : [trimmed, ...existing].slice(0, 6);
    await onUpdateProfile({
      myMood: trimmed,
      customStatuses: nextCustom,
      parentsAround: false,
    });
    setCustomStatusDraft('');
    setAddingCustomStatus(false);
  };

  const customStatuses = profile.customStatuses ?? [];

  const handleRemoveCustomStatus = async (label: string) => {
    Haptics.selectionAsync().catch(() => {});
    const nextCustom = customStatuses.filter((s) => s !== label);
    await onUpdateProfile({
      customStatuses: nextCustom,
      ...(profile.myMood === label ? { myMood: '' } : {}),
    });
  };

  return (
    <View style={styles.statusCompactWrap}>
      <TouchableOpacity
        activeOpacity={0.88}
        onPress={() => {
          LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
          Haptics.selectionAsync().catch(() => {});
          setStatusPickerOpen((v) => !v);
          setAddingCustomStatus(false);
        }}
        style={[
          styles.connectionCard,
          {
            backgroundColor: theme.surface,
            borderColor: theme.divider,
            borderRadius: theme.cardRadius,
          },
          softShadow,
        ]}
      >
        <View style={styles.avatarPair}>
          <View style={[styles.avatarCircle, { backgroundColor: theme.primary }]}>
            <Text style={[styles.avatarInitial, { color: theme.primaryText }]}>
              {(profile.myName || 'Y').charAt(0).toUpperCase()}
            </Text>
          </View>
          <View
            style={[
              styles.avatarCircle,
              styles.avatarOverlap,
              { backgroundColor: theme.primarySoft, borderColor: theme.surface },
            ]}
          >
            <Text style={[styles.avatarInitial, { color: theme.primary }]}>
              {(profile.partnerName || 'P').charAt(0).toUpperCase()}
            </Text>
          </View>
        </View>

        <View style={styles.connectionMid}>
          <View style={styles.connectionLine}>
            <Text style={[styles.connectionLabel, { color: theme.textMuted }]}>You</Text>
            <Text style={[styles.connectionVal, { color: theme.text }]} numberOfLines={1}>
              {profile.myMood || 'Tap to set mood'}
            </Text>
          </View>
          {profile.partnerMood ? (
            <View style={styles.connectionLine}>
              <View style={[styles.liveDot, { backgroundColor: '#10B981' }]} />
              <Text style={[styles.connectionPartner, { color: theme.primary }]} numberOfLines={1}>
                {profile.partnerName}: {profile.partnerMood}
              </Text>
            </View>
          ) : (
            <Text style={[styles.connectionSub, { color: theme.textMuted }]}>
              Tap to share how you&apos;re feeling
            </Text>
          )}
        </View>

        <Ionicons
          name={statusPickerOpen ? 'chevron-up' : 'chevron-down'}
          size={16}
          color={theme.textMuted}
        />
      </TouchableOpacity>

      {statusPickerOpen && (
        <View style={[styles.statusCard, { backgroundColor: theme.surface }, softShadow]}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.statusStrip}
          >
            {customStatuses.map((custom) => {
              const active = profile.myMood === custom;
              return (
                <View
                  key={`custom-${custom}`}
                  style={[
                    styles.statusPill,
                    {
                      backgroundColor: active ? theme.primary : theme.surfaceAlt,
                      borderColor: active ? theme.primary : 'transparent',
                    },
                  ]}
                >
                  <TouchableOpacity
                    style={styles.statusPillTap}
                    onPress={() => {
                      onUpdateProfile({ myMood: custom, parentsAround: false });
                      setStatusPickerOpen(false);
                    }}
                  >
                    <Ionicons
                      name="pricetag-outline"
                      size={12}
                      color={active ? theme.primaryText : theme.textMuted}
                    />
                    <Text
                      style={[
                        styles.statusPillText,
                        { color: active ? theme.primaryText : theme.text },
                      ]}
                    >
                      {custom}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    hitSlop={{ top: 6, bottom: 6, left: 4, right: 6 }}
                    onPress={() => handleRemoveCustomStatus(custom)}
                  >
                    <Ionicons
                      name="close"
                      size={12}
                      color={active ? theme.primaryText : theme.textMuted}
                    />
                  </TouchableOpacity>
                </View>
              );
            })}
            {PRESET_STATUSES.map(({ label, icon }) => {
              const active = profile.myMood === label;
              return (
                <TouchableOpacity
                  key={label}
                  style={[
                    styles.statusPill,
                    {
                      backgroundColor: active ? theme.primary : theme.surfaceAlt,
                      borderColor: active ? theme.primary : 'transparent',
                    },
                  ]}
                  onPress={() => {
                    onUpdateProfile({
                      myMood: label,
                      parentsAround: label === 'Family nearby',
                    });
                    setStatusPickerOpen(false);
                  }}
                >
                  <Ionicons
                    name={icon}
                    size={13}
                    color={active ? theme.primaryText : theme.textMuted}
                  />
                  <Text
                    style={[
                      styles.statusPillText,
                      { color: active ? theme.primaryText : theme.text },
                    ]}
                  >
                    {label}
                  </Text>
                </TouchableOpacity>
              );
            })}
            <TouchableOpacity
              style={[
                styles.statusPill,
                {
                  backgroundColor: addingCustomStatus ? theme.primarySoft : 'transparent',
                  borderColor: theme.divider,
                  borderStyle: 'dashed',
                },
              ]}
              onPress={() => setAddingCustomStatus((v) => !v)}
            >
              <Ionicons name="add" size={14} color={theme.primary} />
              <Text style={[styles.statusPillText, { color: theme.primary }]}>Custom</Text>
            </TouchableOpacity>
          </ScrollView>
          {addingCustomStatus && (
            <View style={styles.customStatusRow}>
              <TextInput
                style={[
                  styles.customStatusInput,
                  { backgroundColor: theme.surfaceAlt, color: theme.text },
                ]}
                placeholder="e.g. On a walk, Cooking dinner..."
                placeholderTextColor={theme.textMuted}
                value={customStatusDraft}
                onChangeText={setCustomStatusDraft}
                onSubmitEditing={() => {
                  handleSaveCustomStatus();
                  setStatusPickerOpen(false);
                }}
                returnKeyType="done"
                autoFocus
                maxLength={28}
              />
              <TouchableOpacity
                style={[styles.customStatusSave, { backgroundColor: theme.primary }]}
                onPress={() => {
                  handleSaveCustomStatus();
                  setStatusPickerOpen(false);
                }}
              >
                <Text style={[styles.customStatusSaveText, { color: theme.primaryText }]}>
                  Set
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  statusCompactWrap: { gap: 8 },
  connectionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  avatarPair: { flexDirection: 'row', alignItems: 'center' },
  avatarCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarOverlap: { marginLeft: -10, borderWidth: 2 },
  avatarInitial: { fontSize: 14, fontWeight: '600' },
  connectionMid: { flex: 1, gap: 2 },
  connectionLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  connectionLabel: { fontSize: 12, fontWeight: '500' },
  connectionVal: { fontSize: 14, fontWeight: '600', flexShrink: 1 },
  liveDot: { width: 6, height: 6, borderRadius: 3 },
  connectionPartner: { fontSize: 13, fontWeight: '500', flexShrink: 1 },
  connectionSub: { fontSize: 12 },
  statusCard: { borderRadius: 16, paddingVertical: 10 },
  statusStrip: { paddingHorizontal: 12, gap: 8 },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 18,
    borderWidth: 1,
  },
  statusPillTap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  statusPillText: { fontSize: 12, fontWeight: '600' },
  customStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingTop: 10,
  },
  customStatusInput: {
    flex: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
  },
  customStatusSave: {
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  customStatusSaveText: { fontSize: 12, fontWeight: '600' },
});

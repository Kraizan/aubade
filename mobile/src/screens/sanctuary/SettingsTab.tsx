import React, { useState } from 'react';
import {
  Platform,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { useApp } from '../../context/AppContext';
import { getCardElevation, getCoupleTheme } from '../../theme/coupleTheme';
import { DS, TYPOGRAPHY } from '../../theme/designSystem';
import { AISensitivity, DisguiseTheme, NotificationStealthMode } from '../../types/app';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { RecoveryPhrase } from '../../components/common/RecoveryPhrase';
import { BottomSheet } from '../../components/common/BottomSheet';
import {
  getStealthNotificationCopy,
  presentStealthNotification,
  registerForPushNotificationsAsync,
} from '../../services/notifications';
import {
  deleteLocalModelAsync,
  downloadLocalModelAsync,
  purchaseProEntitlementAsync,
  restoreProEntitlementAsync,
} from '../../services/localAI';
import { getSecureItem } from '../../services/secureStorage';
import { SECURE_KEYS } from '../../context/appStorage';

export const SettingsTab: React.FC = () => {
  const { profile, updateProfile, changePin, unpairAndWipe } = useApp();
  const [confirmWipe, setConfirmWipe] = useState(false);
  const [editingNames, setEditingNames] = useState(false);
  const [myNameDraft, setMyNameDraft] = useState('');
  const [partnerNameDraft, setPartnerNameDraft] = useState('');
  const [tzDraft, setTzDraft] = useState('');
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [enableStealthAfterPin, setEnableStealthAfterPin] = useState(false);
  const [newRealPin, setNewRealPin] = useState('');
  const [newDecoyPin, setNewDecoyPin] = useState('');
  const [pinNotice, setPinNotice] = useState<string | null>(null);
  const [pinSavedToast, setPinSavedToast] = useState(false);
  const [notifTestNote, setNotifTestNote] = useState<string | null>(null);
  const [modelDownloadPct, setModelDownloadPct] = useState<number | null>(null);
  const [proNotice, setProNotice] = useState<string | null>(null);

  if (!profile) return null;
  const mode = profile.themeMode ?? 'light';
  const theme = getCoupleTheme(profile.rolePreset, mode);
  const cardShadow = getCardElevation(theme, false);
  const switchTrack = { false: theme.surfaceAlt, true: theme.primary };
  const switchThumb = Platform.OS === 'android' ? '#FFFFFF' : undefined;

  const sensitivities: AISensitivity[] = ['low', 'medium', 'high'];
  const inviteCode = profile.partnerCode || 'TILE-8421';

  return (
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      {/* Couple Profile */}
      <View style={[styles.card, { backgroundColor: theme.surface }, cardShadow]}>
        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: theme.text }]}>Couple Profile</Text>
            <View style={styles.inviteRow}>
              <Text style={[styles.sub, { color: theme.textMuted }]}>
                Invite code: {inviteCode}
              </Text>
              <TouchableOpacity
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                onPress={() => {
                  Share.share({ message: `Join me on Aubade with code: ${inviteCode}` }).catch(
                    () => {}
                  );
                }}
              >
                <Ionicons name="share-outline" size={14} color={theme.primary} />
              </TouchableOpacity>
            </View>
          </View>
          <TouchableOpacity
            style={[DS.sectionActionBtn, { backgroundColor: theme.surfaceAlt }]}
            onPress={() => {
              if (!editingNames) {
                setMyNameDraft(profile.myName);
                setPartnerNameDraft(profile.partnerName);
                setTzDraft(profile.partnerTimezone ?? '');
              }
              setEditingNames((v) => !v);
            }}
          >
            <Text style={[styles.pillText, { color: theme.primary }]}>
              {editingNames ? 'Cancel' : 'Edit'}
            </Text>
          </TouchableOpacity>
        </View>

        {editingNames ? (
          <View style={styles.profileForm}>
            <TextInput
              style={[styles.input, { backgroundColor: theme.surfaceAlt, color: theme.text }]}
              placeholder="Your name"
              placeholderTextColor={theme.textMuted}
              value={myNameDraft}
              onChangeText={setMyNameDraft}
            />
            <TextInput
              style={[styles.input, { backgroundColor: theme.surfaceAlt, color: theme.text }]}
              placeholder="Partner's name"
              placeholderTextColor={theme.textMuted}
              value={partnerNameDraft}
              onChangeText={setPartnerNameDraft}
            />
            <TextInput
              style={[styles.input, { backgroundColor: theme.surfaceAlt, color: theme.text }]}
              placeholder="Partner timezone (e.g. America/New_York)"
              placeholderTextColor={theme.textMuted}
              value={tzDraft}
              onChangeText={setTzDraft}
              autoCapitalize="none"
            />
            <TouchableOpacity
              style={[styles.pill, { backgroundColor: theme.primary, paddingVertical: 12 }]}
              onPress={async () => {
                await updateProfile({
                  myName: myNameDraft.trim() || profile.myName,
                  partnerName: partnerNameDraft.trim() || profile.partnerName,
                  partnerTimezone: tzDraft.trim() || undefined,
                });
                setEditingNames(false);
              }}
            >
              <Text style={[styles.pillText, { color: theme.primaryText }]}>Save Profile</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <Text style={[styles.label, { color: theme.textMuted }]}>
            {profile.myName} &amp; {profile.partnerName}
            {profile.partnerTimezone ? ` · ${profile.partnerTimezone}` : ''}
          </Text>
        )}
      </View>

      {/* Privacy & Disguise */}
      <View style={[styles.card, { backgroundColor: theme.surface }, cardShadow]}>
        <Text style={[styles.title, { color: theme.text }]}>Privacy &amp; Disguise</Text>
        <View style={styles.switchRow}>
          <View style={{ flex: 1, paddingRight: 10 }}>
            <Text style={[styles.label, { color: theme.text }]}>Stealth Disguise Mode</Text>
            <Text style={[styles.sub, { color: theme.textMuted }]}>
              Hide Aubade behind a working cover app &amp; PIN
            </Text>
          </View>
          <Switch
            trackColor={switchTrack}
            thumbColor={switchThumb}
            value={Boolean(profile.stealthEnabled)}
            onValueChange={async (v) => {
              if (!v) {
                updateProfile({ stealthEnabled: false });
                return;
              }
              const existingPin = await getSecureItem(SECURE_KEYS.REAL_PIN_HASH);
              if (existingPin) {
                updateProfile({ stealthEnabled: true });
              } else {
                setNewRealPin('');
                setNewDecoyPin('');
                setPinNotice(null);
                setEnableStealthAfterPin(true);
                setPinModalOpen(true);
              }
            }}
          />
        </View>

        {profile.stealthEnabled && (
          <>
            <Text style={[styles.sub, { color: theme.textMuted }]}>Cover app</Text>
            <View style={styles.row}>
              {(
                [
                  { id: 'puzzle', label: '2048' },
                  { id: 'notes', label: 'Notes' },
                  { id: 'study', label: 'Study' },
                ] as { id: DisguiseTheme; label: string }[]
              ).map((d) => {
                const active = profile.disguiseTheme === d.id;
                return (
                  <TouchableOpacity
                    key={d.id}
                    style={[
                      styles.pill,
                      { flex: 1, backgroundColor: active ? theme.primary : theme.surfaceAlt },
                    ]}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      updateProfile({ disguiseTheme: d.id });
                    }}
                  >
                    <Text style={[styles.pillText, { color: active ? theme.primaryText : theme.text }]}>
                      {d.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={[styles.switchRow, styles.switchRowBorder, { borderTopColor: theme.divider }]}>
              <Text style={[styles.label, { color: theme.text }]}>Auto-Lock on Background</Text>
              <Switch
                trackColor={switchTrack}
                thumbColor={switchThumb}
                value={Boolean(profile.autoLockOnBackground)}
                onValueChange={(v) => updateProfile({ autoLockOnBackground: v })}
              />
            </View>
            <View style={[styles.switchRow, styles.switchRowBorder, { borderTopColor: theme.divider }]}>
              <Text style={[styles.label, { color: theme.text }]}>Face ID / Touch ID Unlock</Text>
              <Switch
                trackColor={switchTrack}
                thumbColor={switchThumb}
                value={profile.biometricsEnabled !== false}
                onValueChange={(v) => updateProfile({ biometricsEnabled: v })}
              />
            </View>

            <TouchableOpacity
              style={[styles.pill, { backgroundColor: theme.surfaceAlt, paddingVertical: 12 }]}
              onPress={() => {
                setNewRealPin('');
                setNewDecoyPin('');
                setPinNotice(null);
                setEnableStealthAfterPin(false);
                setPinModalOpen(true);
              }}
            >
              <Text style={[styles.pillText, { color: theme.text }]}>
                {pinSavedToast ? 'PINs updated' : 'Change Secret & Decoy PINs'}
              </Text>
            </TouchableOpacity>
          </>
        )}
      </View>

      {profile.recoveryPhrase?.length > 0 && (
        <RecoveryPhrase theme={theme} words={profile.recoveryPhrase} />
      )}

      {/* Notifications & Stealth */}
      <View style={[styles.card, { backgroundColor: theme.surface }, cardShadow]}>
        <View style={styles.switchRow}>
          <View style={{ flex: 1, paddingRight: 10 }}>
            <Text style={[styles.title, { color: theme.text }]}>Notifications</Text>
            <Text style={[styles.sub, { color: theme.textMuted }]}>
              Lock-screen safe · Never shows names or messages
            </Text>
          </View>
          <Switch
            trackColor={switchTrack}
            thumbColor={switchThumb}
            value={profile.notificationsEnabled !== false}
            onValueChange={async (v) => {
              await updateProfile({ notificationsEnabled: v });
              if (v) {
                await registerForPushNotificationsAsync();
              }
            }}
          />
        </View>

        {profile.notificationsEnabled !== false && (
          <>
            <Text style={[styles.sub, { color: theme.textMuted }]}>Lock-screen style</Text>
            <View style={styles.row}>
              {(
                [
                  { id: 'disguised', label: 'Disguised' },
                  { id: 'minimal', label: 'Minimal' },
                  { id: 'silent', label: 'Silent' },
                ] as { id: NotificationStealthMode; label: string }[]
              ).map((opt) => {
                const active = (profile.notificationStealthMode ?? 'disguised') === opt.id;
                return (
                  <TouchableOpacity
                    key={opt.id}
                    style={[
                      styles.pill,
                      { flex: 1, backgroundColor: active ? theme.primary : theme.surfaceAlt },
                    ]}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      updateProfile({ notificationStealthMode: opt.id });
                    }}
                  >
                    <Text style={[styles.pillText, { color: active ? theme.primaryText : theme.text }]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {(() => {
              const preview = getStealthNotificationCopy(
                'message',
                profile.disguiseTheme,
                profile.notificationStealthMode ?? 'disguised'
              );
              return (
                <View style={[styles.previewBox, { backgroundColor: theme.surfaceAlt }]}>
                  <Text style={[styles.previewLabel, { color: theme.textMuted }]}>
                    Lock-screen preview
                  </Text>
                  <Text style={[styles.previewText, { color: theme.text }]}>
                    {preview.title} — {preview.body}
                  </Text>
                </View>
              );
            })()}

            <View style={[styles.switchRow, styles.switchRowBorder, { borderTopColor: theme.divider }]}>
              <Text style={[styles.label, { color: theme.text }]}>Mute when Family nearby</Text>
              <Switch
                trackColor={switchTrack}
                thumbColor={switchThumb}
                value={profile.suppressWhenParentsAround !== false}
                onValueChange={(v) => updateProfile({ suppressWhenParentsAround: v })}
              />
            </View>
            <View style={[styles.switchRow, styles.switchRowBorder, { borderTopColor: theme.divider }]}>
              <Text style={[styles.label, { color: theme.text }]}>Messages</Text>
              <Switch
                trackColor={switchTrack}
                thumbColor={switchThumb}
                value={profile.notifyMessages !== false}
                onValueChange={(v) => updateProfile({ notifyMessages: v })}
              />
            </View>
            <View style={[styles.switchRow, styles.switchRowBorder, { borderTopColor: theme.divider }]}>
              <Text style={[styles.label, { color: theme.text }]}>Heartbeats</Text>
              <Switch
                trackColor={switchTrack}
                thumbColor={switchThumb}
                value={profile.notifyHeartbeats !== false}
                onValueChange={(v) => updateProfile({ notifyHeartbeats: v })}
              />
            </View>
            <View style={[styles.switchRow, styles.switchRowBorder, { borderTopColor: theme.divider }]}>
              <Text style={[styles.label, { color: theme.text }]}>24h Clicks</Text>
              <Switch
                trackColor={switchTrack}
                thumbColor={switchThumb}
                value={profile.notifyClicks !== false}
                onValueChange={(v) => updateProfile({ notifyClicks: v })}
              />
            </View>
            <View style={[styles.switchRow, styles.switchRowBorder, { borderTopColor: theme.divider }]}>
              <Text style={[styles.label, { color: theme.text }]}>Daily prompt</Text>
              <Switch
                trackColor={switchTrack}
                thumbColor={switchThumb}
                value={profile.notifyDailyPrompt !== false}
                onValueChange={(v) => updateProfile({ notifyDailyPrompt: v })}
              />
            </View>

            <TouchableOpacity
              style={[styles.pill, { backgroundColor: theme.surfaceAlt, paddingVertical: 12 }]}
              onPress={async () => {
                await registerForPushNotificationsAsync();
                await presentStealthNotification({
                  event: 'message',
                  disguiseTheme: profile.disguiseTheme,
                  stealthMode: profile.notificationStealthMode ?? 'disguised',
                });
                setNotifTestNote('Discreet test notification sent');
                setTimeout(() => setNotifTestNote(null), 2500);
              }}
            >
              <Text style={[styles.pillText, { color: theme.text }]}>
                {notifTestNote ?? 'Send test notification'}
              </Text>
            </TouchableOpacity>
          </>
        )}
      </View>

      {/* 4-Theme Visual Swatch Selector */}
      <View style={[styles.card, { backgroundColor: theme.surface }, cardShadow]}>
        <Text style={[styles.title, { color: theme.text }]}>Theme</Text>
        <View style={styles.themeGrid}>
          {(
            [
              [
                { label: 'Nordic Sky', role: 'boy', mode: 'light', bg: '#F6F4F0', dot: '#295296' },
                { label: 'Obsidian', role: 'boy', mode: 'dark', bg: '#111110', dot: '#7DA4E0' },
              ],
              [
                { label: 'Blush Linen', role: 'girl', mode: 'light', bg: '#F6F4F0', dot: '#B5385B' },
                { label: 'Velvet Berry', role: 'girl', mode: 'dark', bg: '#111110', dot: '#E57A96' },
              ],
            ] as const
          ).map((pair, rowIdx) => (
            <View key={rowIdx} style={styles.themeRow}>
              {pair.map((opt) => {
                const active = profile.rolePreset === opt.role && mode === opt.mode;
                return (
                  <TouchableOpacity
                    key={opt.label}
                    style={[
                      styles.themePill,
                      {
                        backgroundColor: active ? theme.primarySoft : theme.surfaceAlt,
                        borderWidth: 1.5,
                        borderColor: active ? theme.primary : 'transparent',
                      },
                    ]}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      updateProfile({ rolePreset: opt.role, themeMode: opt.mode });
                    }}
                  >
                    <View style={[styles.swatchCircle, { backgroundColor: opt.bg }]}>
                      <View style={[styles.swatchInner, { backgroundColor: opt.dot }]} />
                    </View>
                    <Text style={[styles.pillText, { color: active ? theme.primary : theme.text }]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          ))}
        </View>
      </View>

      {/* Paywalled Opt-In On-Device AI (Pro) */}
      <View style={[styles.card, { backgroundColor: theme.surface }, cardShadow]}>
        <View style={styles.switchRow}>
          <View style={{ flex: 1, paddingRight: 10 }}>
            <Text style={[styles.title, { color: theme.text }]}>On-Device AI</Text>
            <Text style={[styles.sub, { color: theme.textMuted }]}>
              Optional ~850 MB local model (E2EE stays on phone)
            </Text>
          </View>
          <View
            style={[
              styles.proBadge,
              { backgroundColor: profile.isPro ? theme.primarySoft : theme.surfaceAlt },
            ]}
          >
            <Text
              style={[
                styles.proBadgeText,
                { color: profile.isPro ? theme.primary : theme.textMuted },
              ]}
            >
              {profile.isPro ? 'Pro' : 'Free'}
            </Text>
          </View>
        </View>

        {!profile.isPro ? (
          <>
            <Text style={[styles.sub, { color: theme.textMuted, lineHeight: 18 }]}>
              Conflict Cool-Down, Auto-Remember, Auto Gift Ideas, and Reunion Plan Spotter powered by an optional on-device model.
            </Text>
            <View style={styles.row}>
              <TouchableOpacity
                style={[styles.pill, { flex: 1, backgroundColor: theme.primary, paddingVertical: 12 }]}
                onPress={async () => {
                  const res = await purchaseProEntitlementAsync();
                  if (res.ok) {
                    await updateProfile({ isPro: true });
                    setProNotice(null);
                  } else {
                    setProNotice(res.message ?? 'Could not complete purchase');
                  }
                }}
              >
                <Text style={[styles.pillText, { color: theme.primaryText }]}>
                  {__DEV__ && profile.devModeEnabled !== false
                    ? 'Unlock Pro (Dev Preview)'
                    : 'Upgrade to Pro'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.pill, { backgroundColor: theme.surfaceAlt, paddingVertical: 12 }]}
                onPress={async () => {
                  const res = await restoreProEntitlementAsync();
                  if (res.ok) {
                    await updateProfile({ isPro: true });
                  }
                  setProNotice(res.message ?? null);
                }}
              >
                <Text style={[styles.pillText, { color: theme.text }]}>Restore</Text>
              </TouchableOpacity>
            </View>
            {proNotice && (
              <Text style={[styles.sub, { color: theme.textMuted }]}>{proNotice}</Text>
            )}
          </>
        ) : (
          <>
            <View style={[styles.switchRow, styles.switchRowBorder, { borderTopColor: theme.divider }]}>
              <Text style={[styles.label, { color: theme.text }]}>Opt In to Local AI Model</Text>
              <Switch
                trackColor={switchTrack}
                thumbColor={switchThumb}
                value={Boolean(profile.localAiOptIn)}
                onValueChange={async (v) => {
                  if (!v) {
                    await deleteLocalModelAsync();
                    setModelDownloadPct(null);
                    await updateProfile({ localAiOptIn: false, localAiStatus: 'not_installed' });
                    return;
                  }
                  await updateProfile({ localAiOptIn: true, localAiStatus: 'downloading' });
                  setModelDownloadPct(0);
                  const res = await downloadLocalModelAsync((pct) => setModelDownloadPct(pct));
                  setModelDownloadPct(null);
                  if (!res.ok) {
                    setProNotice(res.error ?? 'Model download failed.');
                  } else {
                    setProNotice(null);
                  }
                  await updateProfile({
                    localAiOptIn: res.ok,
                    localAiStatus: res.ok ? 'ready' : 'not_installed',
                  });
                }}
              />
            </View>

            {modelDownloadPct !== null && (
              <Text style={[styles.sub, { color: theme.primary }]}>
                Downloading model: {Math.round(modelDownloadPct * 100)}%
              </Text>
            )}
            {proNotice && (
              <Text style={[styles.sub, { color: theme.textMuted }]}>{proNotice}</Text>
            )}

            {profile.localAiOptIn && (
              <>
                <View style={[styles.switchRow, styles.switchRowBorder, { borderTopColor: theme.divider }]}>
                  <Text style={[styles.label, { color: theme.text }]}>Conflict Cool-Down</Text>
                  <Switch
                    trackColor={switchTrack}
                    thumbColor={switchThumb}
                    value={profile.aiCooldownEnabled}
                    onValueChange={(v) => updateProfile({ aiCooldownEnabled: v })}
                  />
                </View>
                <View style={[styles.switchRow, styles.switchRowBorder, { borderTopColor: theme.divider }]}>
                  <Text style={[styles.label, { color: theme.text }]}>Auto Gift Ideas</Text>
                  <Switch
                    trackColor={switchTrack}
                    thumbColor={switchThumb}
                    value={profile.aiGiftRadarEnabled}
                    onValueChange={(v) => updateProfile({ aiGiftRadarEnabled: v })}
                  />
                </View>
                <Text style={[styles.sub, { color: theme.textMuted }]}>Sensitivity</Text>
                <View style={styles.row}>
                  {sensitivities.map((s) => {
                    const active = profile.aiSensitivity === s;
                    return (
                      <TouchableOpacity
                        key={s}
                        style={[
                          styles.pill,
                          { flex: 1, backgroundColor: active ? theme.primary : theme.surfaceAlt },
                        ]}
                        onPress={() => updateProfile({ aiSensitivity: s })}
                      >
                        <Text style={[styles.pillText, { color: active ? theme.primaryText : theme.text }]}>
                          {s.charAt(0).toUpperCase() + s.slice(1)}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            )}

            {__DEV__ && profile.devModeEnabled !== false && (
              <TouchableOpacity
                style={[styles.pill, { backgroundColor: theme.surfaceAlt, paddingVertical: 11 }]}
                onPress={() => updateProfile({ isPro: false, localAiOptIn: false })}
              >
                <Text style={[styles.pillText, { color: theme.textMuted }]}>
                  Switch Back to Free Tier
                </Text>
              </TouchableOpacity>
            )}
          </>
        )}
      </View>

      {/* Preferences */}
      <View style={[styles.card, { backgroundColor: theme.surface }, cardShadow]}>
        <Text style={[styles.title, { color: theme.text }]}>Preferences</Text>
        <View style={styles.switchRow}>
          <Text style={[styles.label, { color: theme.text }]}>Wi-Fi Only HD Uploads</Text>
          <Switch
            trackColor={switchTrack}
            thumbColor={switchThumb}
            value={profile.wifiOnlyHDUpload}
            onValueChange={(v) => updateProfile({ wifiOnlyHDUpload: v })}
          />
        </View>
        {__DEV__ && (
          <View style={[styles.switchRow, styles.switchRowBorder, { borderTopColor: theme.divider }]}>
            <Text style={[styles.label, { color: theme.text }]}>Dev Partner Switcher</Text>
            <Switch
              trackColor={switchTrack}
              thumbColor={switchThumb}
              value={profile.devModeEnabled !== false}
              onValueChange={(v) => updateProfile({ devModeEnabled: v })}
            />
          </View>
        )}
      </View>

      <TouchableOpacity
        style={[styles.wipeBtn, { backgroundColor: theme.dangerBg }]}
        onPress={() => setConfirmWipe(true)}
      >
        <Text style={[styles.wipeBtnText, { color: theme.dangerText }]}>
          Reset Workspace
        </Text>
      </TouchableOpacity>

      <Text style={[styles.footerText, { color: theme.textMuted }]}>
        Aubade · End-to-end encrypted
      </Text>

      <ConfirmDialog
        visible={confirmWipe}
        theme={theme}
        icon="warning-outline"
        title="Reset Workspace?"
        message="This clears local messages, memories, and resets your workspace."
        confirmLabel="Reset"
        destructive
        onCancel={() => setConfirmWipe(false)}
        onConfirm={() => {
          setConfirmWipe(false);
          unpairAndWipe();
        }}
      />

      <BottomSheet
        visible={pinModalOpen}
        theme={theme}
        title={enableStealthAfterPin ? 'Set Stealth PINs' : 'Change PINs'}
        subtitle="Use two different 4–6 digit PINs for your sanctuary and decoy."
        onClose={() => {
          setEnableStealthAfterPin(false);
          setPinModalOpen(false);
        }}
      >
        <View style={styles.profileForm}>
          <Text style={[styles.sub, { color: theme.textMuted }]}>Secret PIN</Text>
          <TextInput
            style={[styles.input, { backgroundColor: theme.surfaceAlt, color: theme.text }]}
            placeholder="4–6 digits (leave blank to keep)"
            placeholderTextColor={theme.textMuted}
            value={newRealPin}
            onChangeText={(t) => {
              setNewRealPin(t);
              if (pinNotice) setPinNotice(null);
            }}
            keyboardType="number-pad"
            secureTextEntry
            maxLength={6}
          />
          <Text style={[styles.sub, { color: theme.textMuted }]}>Decoy PIN</Text>
          <TextInput
            style={[styles.input, { backgroundColor: theme.surfaceAlt, color: theme.text }]}
            placeholder="4–6 digits (leave blank to keep)"
            placeholderTextColor={theme.textMuted}
            value={newDecoyPin}
            onChangeText={(t) => {
              setNewDecoyPin(t);
              if (pinNotice) setPinNotice(null);
            }}
            keyboardType="number-pad"
            secureTextEntry
            maxLength={6}
          />
          {pinNotice && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Ionicons name="alert-circle-outline" size={14} color={theme.dangerText} />
              <Text style={{ color: theme.dangerText, fontSize: 12, fontWeight: '600' }}>
                {pinNotice}
              </Text>
            </View>
          )}
          <TouchableOpacity
            style={[styles.pill, { backgroundColor: theme.primary, paddingVertical: 13 }]}
            onPress={async () => {
              const r = newRealPin.trim();
              const d = newDecoyPin.trim();
              if (enableStealthAfterPin && !r) {
                setPinNotice('Enter a 4–6 digit Secret PIN to enable Stealth Mode.');
                return;
              }
              if (!r && !d) {
                setPinNotice('Enter a new Secret PIN or Decoy PIN (4–6 digits).');
                return;
              }
              if ((r && !/^\d{4,6}$/.test(r)) || (d && !/^\d{4,6}$/.test(d))) {
                setPinNotice('PINs must be 4 to 6 numeric digits.');
                return;
              }
              if (r && d && r === d) {
                setPinNotice('Secret PIN and Decoy PIN must be different.');
                return;
              }
              if (r) {
                const ok = await changePin(r, 'real');
                if (!ok) {
                  setPinNotice('Could not update Secret PIN.');
                  return;
                }
              }
              if (d) {
                const ok = await changePin(d, 'decoy');
                if (!ok) {
                  setPinNotice('Could not update Decoy PIN.');
                  return;
                }
              }
              if (enableStealthAfterPin) {
                updateProfile({ stealthEnabled: true });
                setEnableStealthAfterPin(false);
              }
              setPinModalOpen(false);
              setPinSavedToast(true);
              setTimeout(() => setPinSavedToast(false), 2500);
            }}
          >
            <Text style={[styles.pillText, { color: theme.primaryText, fontSize: 14 }]}>
              Save PINs
            </Text>
          </TouchableOpacity>
        </View>
      </BottomSheet>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: { ...DS.screenScroll },
  card: { ...DS.card },
  title: { ...TYPOGRAPHY.sectionTitle },
  sub: { ...TYPOGRAPHY.caption },
  inviteRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  row: { flexDirection: 'row', gap: 8 },
  themeGrid: { gap: 10 },
  themeRow: { flexDirection: 'row', gap: 10 },
  themePill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 14,
  },
  swatchCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(128,128,128,0.3)',
  },
  swatchInner: { width: 12, height: 12, borderRadius: 6 },
  pill: { ...DS.pillBtn },
  pillText: { ...TYPOGRAPHY.button },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  switchRowBorder: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 12 },
  label: { ...TYPOGRAPHY.body },
  wipeBtn: { paddingVertical: 14, borderRadius: 14, alignItems: 'center' },
  wipeBtnText: { fontWeight: '600', fontSize: 14 },
  proBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  proBadgeText: { fontSize: 12, fontWeight: '700' },
  profileForm: { gap: 10 },
  input: { ...DS.input },
  previewBox: { padding: 12, borderRadius: 12, gap: 2 },
  previewLabel: { fontSize: 11, fontWeight: '500' },
  previewText: { fontSize: 13, fontWeight: '600' },
  footerText: { fontSize: 12, textAlign: 'center', marginTop: 4 },
});

import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
} from 'expo-audio';
import { CoupleTheme, SERIF_FONT } from '../../theme/coupleTheme';
import { DS, TYPOGRAPHY } from '../../theme/designSystem';
import { Album } from '../../types/app';

type AddMode = 'media' | 'note' | 'voice';

function formatDuration(sec?: number): string {
  const s = Math.max(0, Math.round(sec ?? 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem < 10 ? '0' : ''}${rem}`;
}

interface AddMemorySheetProps {
  visible: boolean;
  albums: Album[];
  openAlbumId: string | null;
  theme: CoupleTheme;
  onClose: () => void;
  onUploadMedia: (params: {
    albumId: string;
    caption: string;
    rawBase64: string;
    localUri: string;
    mimeType: 'image/jpeg' | 'video/mp4';
  }) => Promise<void>;
  onAddMockMedia: (albumId: string, caption: string) => Promise<void>;
  onAddNote: (albumId: string, title: string, noteBody: string) => Promise<void>;
  onAddVoiceNote: (
    albumId: string,
    caption: string,
    audioUri: string,
    durationSec: number
  ) => Promise<void>;
}

export const AddMemorySheet: React.FC<AddMemorySheetProps> = ({
  visible,
  albums,
  openAlbumId,
  theme,
  onClose,
  onUploadMedia,
  onAddMockMedia,
  onAddNote,
  onAddVoiceNote,
}) => {
  const [addMode, setAddMode] = useState<AddMode>('media');
  const [selectedAlbumId, setSelectedAlbumId] = useState<string>(
    openAlbumId ?? albums[0]?.id ?? 'alb-fav'
  );
  const [caption, setCaption] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [uploading, setUploading] = useState(false);

  // Voice recording + import
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSec, setRecordSec] = useState(0);
  const [audioUri, setAudioUri] = useState<string | null>(null);
  const [audioLabel, setAudioLabel] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (visible) {
      setSelectedAlbumId(openAlbumId ?? albums[0]?.id ?? 'alb-fav');
      setAddMode('media');
      setCaption('');
      setNoteBody('');
      setAudioUri(null);
      setAudioLabel(null);
      setErrorMsg(null);
      setRecordSec(0);
    }
  }, [visible, openAlbumId, albums]);

  useEffect(() => {
    return () => {
      if (recordTimerRef.current) clearInterval(recordTimerRef.current);
    };
  }, []);

  const destAlbumId = openAlbumId ?? selectedAlbumId;
  const destAlbumTitle =
    albums.find((a) => a.id === destAlbumId)?.title ?? 'Album';

  const handleClose = async () => {
    if (isRecording) {
      if (recordTimerRef.current) {
        clearInterval(recordTimerRef.current);
        recordTimerRef.current = null;
      }
      setIsRecording(false);
      try {
        await recorder.stop();
      } catch {
        // ignore
      }
    }
    onClose();
  };

  const handlePickOrCapture = async (modeType: 'camera' | 'library') => {
    try {
      const perm =
        modeType === 'camera'
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!perm.granted) {
        await onAddMockMedia(destAlbumId, caption || 'Private memory');
        onClose();
        return;
      }

      const result =
        modeType === 'camera'
          ? await ImagePicker.launchCameraAsync({
              mediaTypes: ['images', 'videos'],
              quality: 1,
              base64: true,
            })
          : await ImagePicker.launchImageLibraryAsync({
              mediaTypes: ['images', 'videos'],
              quality: 1,
              base64: true,
            });

      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      setUploading(true);
      await onUploadMedia({
        albumId: destAlbumId,
        caption:
          caption.trim() ||
          (asset.type === 'video' ? 'Video memory' : 'Photo memory'),
        rawBase64: asset.base64 ?? '',
        localUri: asset.uri,
        mimeType: asset.type === 'video' ? 'video/mp4' : 'image/jpeg',
      });
      onClose();
    } finally {
      setUploading(false);
    }
  };

  const handleSaveNote = async () => {
    if (!noteBody.trim() && !caption.trim()) return;
    await onAddNote(
      destAlbumId,
      caption.trim() || 'Love Note',
      noteBody.trim() || caption.trim()
    );
    onClose();
  };

  const toggleRecording = async () => {
    if (isRecording) {
      if (recordTimerRef.current) {
        clearInterval(recordTimerRef.current);
        recordTimerRef.current = null;
      }
      setIsRecording(false);
      try {
        await recorder.stop();
        if (recorder.uri) {
          setAudioUri(recorder.uri);
          setAudioLabel(`Recorded · ${formatDuration(recordSec)}`);
        }
      } catch {
        // ignore
      }
      return;
    }

    setErrorMsg(null);
    const perm = await requestRecordingPermissionsAsync();
    if (!perm.granted) {
      setErrorMsg('Allow microphone access to record a voice memory.');
      return;
    }
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    setAudioUri(null);
    setAudioLabel(null);
    setRecordSec(0);
    await recorder.prepareToRecordAsync();
    recorder.record();
    setIsRecording(true);
    recordTimerRef.current = setInterval(() => {
      setRecordSec((s) => s + 1);
    }, 1000);
  };

  const handleImportAudioFile = async () => {
    try {
      setErrorMsg(null);
      const res = await DocumentPicker.getDocumentAsync({
        type: 'audio/*',
        copyToCacheDirectory: true,
      });
      if (res.canceled || !res.assets?.[0]) return;
      const file = res.assets[0];
      setAudioUri(file.uri);
      setAudioLabel(file.name || 'Imported audio');
      if (!caption.trim() && file.name) {
        setCaption(file.name.replace(/\.[^/.]+$/, ''));
      }
      setRecordSec(0);
    } catch {
      setErrorMsg('Could not read that audio file.');
    }
  };

  const handleSaveVoiceNote = async () => {
    if (!audioUri) return;
    await onAddVoiceNote(
      destAlbumId,
      caption.trim() || audioLabel || 'Voice Note',
      audioUri,
      Math.max(1, recordSec)
    );
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <Pressable style={styles.backdropDismiss} onPress={handleClose} />

        <View style={[styles.sheetCard, { backgroundColor: theme.surface }]}>
          <View style={[styles.handleBar, { backgroundColor: theme.divider }]} />

          <View style={styles.headerRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: theme.text }]}>
                Add Memory
              </Text>
              {openAlbumId ? (
                <View style={styles.targetBadgeRow}>
                  <Ionicons name="folder-open" size={12} color={theme.primary} />
                  <Text style={[styles.targetBadgeText, { color: theme.primary }]}>
                    {destAlbumTitle}
                  </Text>
                </View>
              ) : (
                <Text style={[styles.subTitle, { color: theme.textMuted }]}>
                  Pick an album &amp; memory type
                </Text>
              )}
            </View>
            <TouchableOpacity
              style={[styles.closeBtn, { backgroundColor: theme.surfaceAlt }]}
              onPress={handleClose}
            >
              <Ionicons name="close" size={18} color={theme.textMuted} />
            </TouchableOpacity>
          </View>

          {/* Show Album Selector ONLY when opened from root */}
          {!openAlbumId && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.pickerRow}
            >
              {albums.map((a) => {
                const chosen = destAlbumId === a.id;
                return (
                  <TouchableOpacity
                    key={a.id}
                    style={[
                      styles.pickerChip,
                      {
                        backgroundColor: chosen
                          ? theme.primary
                          : theme.surfaceAlt,
                      },
                    ]}
                    onPress={() => setSelectedAlbumId(a.id)}
                  >
                    <Text
                      style={[
                        styles.pickerChipText,
                        { color: chosen ? theme.primaryText : theme.text },
                      ]}
                    >
                      {a.title}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}

          {/* Crisp 3-Tab Switcher (No Cramped Text) */}
          <View style={[styles.modeSwitch, { backgroundColor: theme.surfaceAlt }]}>
            {(
              [
                { id: 'media', label: 'Media', icon: 'images-outline' },
                { id: 'note', label: 'Note', icon: 'document-text-outline' },
                { id: 'voice', label: 'Voice', icon: 'mic-outline' },
              ] as const
            ).map((m) => {
              const active = addMode === m.id;
              return (
                <TouchableOpacity
                  key={m.id}
                  style={[
                    styles.modeBtn,
                    active && { backgroundColor: theme.primary },
                  ]}
                  onPress={() => setAddMode(m.id)}
                >
                  <Ionicons
                    name={m.icon}
                    size={15}
                    color={active ? theme.primaryText : theme.textMuted}
                  />
                  <Text
                    style={[
                      styles.modeBtnText,
                      { color: active ? theme.primaryText : theme.textMuted },
                    ]}
                  >
                    {m.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Fixed-Height Body so switching tabs never jumps the modal shape */}
          <View style={styles.stableBody}>
            <TextInput
              style={[
                styles.input,
                { backgroundColor: theme.surfaceAlt, color: theme.text },
              ]}
              placeholder={
                addMode === 'note'
                  ? 'Note title (e.g. Why I miss you)'
                  : addMode === 'voice'
                    ? 'Voice note title...'
                    : 'Write a caption (optional)...'
              }
              placeholderTextColor={theme.textMuted}
              value={caption}
              onChangeText={setCaption}
            />

            {addMode === 'media' && (
              <View style={styles.mediaCardsRow}>
                <TouchableOpacity
                  style={[styles.mediaTile, { backgroundColor: theme.primarySoft }]}
                  onPress={() => handlePickOrCapture('camera')}
                  disabled={uploading}
                >
                  <View style={[styles.tileIconCircle, { backgroundColor: theme.primary }]}>
                    <Ionicons name="camera" size={20} color={theme.primaryText} />
                  </View>
                  <Text style={[styles.tileTitle, { color: theme.text }]}>
                    Camera
                  </Text>
                  <Text style={[styles.tileSub, { color: theme.textMuted }]}>
                    Snap or film
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.mediaTile, { backgroundColor: theme.surfaceAlt }]}
                  onPress={() => handlePickOrCapture('library')}
                  disabled={uploading}
                >
                  <View style={[styles.tileIconCircle, { backgroundColor: theme.surface }]}>
                    <Ionicons name="images" size={20} color={theme.primary} />
                  </View>
                  <Text style={[styles.tileTitle, { color: theme.text }]}>
                    Library
                  </Text>
                  <Text style={[styles.tileSub, { color: theme.textMuted }]}>
                    Photos &amp; videos
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {addMode === 'note' && (
              <View style={styles.noteTabWrap}>
                <TextInput
                  style={[
                    styles.noteTextArea,
                    { backgroundColor: theme.surfaceAlt, color: theme.text },
                  ]}
                  placeholder="Write a letter, memory, or inside joke..."
                  placeholderTextColor={theme.textMuted}
                  multiline
                  value={noteBody}
                  onChangeText={setNoteBody}
                />
                <TouchableOpacity
                  style={[
                    styles.primarySubmitBtn,
                    {
                      backgroundColor:
                        noteBody.trim() || caption.trim()
                          ? theme.primary
                          : theme.surfaceAlt,
                    },
                  ]}
                  onPress={handleSaveNote}
                  disabled={!noteBody.trim() && !caption.trim()}
                >
                  <Text
                    style={[
                      styles.actionBtnText,
                      {
                        color:
                          noteBody.trim() || caption.trim()
                            ? theme.primaryText
                            : theme.textMuted,
                      },
                    ]}
                  >
                    Save Note
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {addMode === 'voice' && (
              <View style={styles.voiceTabWrap}>
                <View style={styles.voiceRow}>
                  <TouchableOpacity
                    style={[
                      styles.mediaTile,
                      {
                        backgroundColor: isRecording
                          ? theme.dangerBg
                          : theme.primarySoft,
                      },
                    ]}
                    onPress={toggleRecording}
                  >
                    <View
                      style={[
                        styles.tileIconCircle,
                        { backgroundColor: isRecording ? theme.dangerText : theme.primary },
                      ]}
                    >
                      <Ionicons
                        name={isRecording ? 'stop' : 'mic'}
                        size={20}
                        color="#FFFFFF"
                      />
                    </View>
                    <Text style={[styles.tileTitle, { color: theme.text }]}>
                      {isRecording ? formatDuration(recordSec) : 'Record'}
                    </Text>
                    <Text style={[styles.tileSub, { color: theme.textMuted }]}>
                      {isRecording ? 'Tap to stop' : 'Use microphone'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.mediaTile, { backgroundColor: theme.surfaceAlt }]}
                    onPress={handleImportAudioFile}
                    disabled={isRecording}
                  >
                    <View style={[styles.tileIconCircle, { backgroundColor: theme.surface }]}>
                      <Ionicons name="folder-open" size={20} color={theme.primary} />
                    </View>
                    <Text style={[styles.tileTitle, { color: theme.text }]}>
                      From Phone
                    </Text>
                    <Text style={[styles.tileSub, { color: theme.textMuted }]} numberOfLines={1}>
                      {audioLabel ?? 'Audio files'}
                    </Text>
                  </TouchableOpacity>
                </View>

                {errorMsg && (
                  <View style={[styles.errorBanner, { backgroundColor: theme.dangerBg }]}>
                    <Ionicons name="alert-circle-outline" size={14} color={theme.dangerText} />
                    <Text style={[styles.errorText, { color: theme.dangerText }]}>{errorMsg}</Text>
                  </View>
                )}

                <TouchableOpacity
                  style={[
                    styles.primarySubmitBtn,
                    {
                      backgroundColor:
                        audioUri && !isRecording ? theme.primary : theme.surfaceAlt,
                    },
                  ]}
                  onPress={handleSaveVoiceNote}
                  disabled={!audioUri || isRecording}
                >
                  <Text
                    style={[
                      styles.actionBtnText,
                      {
                        color:
                          audioUri && !isRecording ? theme.primaryText : theme.textMuted,
                      },
                    ]}
                  >
                    {audioUri && !isRecording ? 'Save Voice Note' : 'Record or Pick Audio'}
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>

          {uploading && (
            <View style={styles.uploadingRow}>
              <ActivityIndicator size="small" color={theme.primary} />
              <Text style={[styles.uploadingText, { color: theme.textMuted }]}>
                Encrypting &amp; saving...
              </Text>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.48)',
    justifyContent: 'flex-end',
  },
  backdropDismiss: { flex: 1 },
  sheetCard: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 34,
    gap: 14,
  },
  handleBar: {
    alignSelf: 'center',
    width: 38,
    height: 4,
    borderRadius: 2,
    marginBottom: 2,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  title: { ...TYPOGRAPHY.modalTitle },
  subTitle: { ...TYPOGRAPHY.sectionSub },
  targetBadgeRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 3 },
  targetBadgeText: { fontSize: 12, fontWeight: '700' },
  closeBtn: { ...DS.iconBtn },
  pickerRow: { gap: 8 },
  pickerChip: { paddingHorizontal: 13, paddingVertical: 8, borderRadius: 16 },
  pickerChipText: { fontSize: 12, fontWeight: '700' },
  modeSwitch: {
    flexDirection: 'row',
    borderRadius: 16,
    padding: 4,
    gap: 4,
  },
  modeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
  },
  modeBtnText: { fontSize: 13, fontWeight: '700' },
  stableBody: {
    height: 245,
    gap: 12,
  },
  input: {
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
  },
  mediaCardsRow: {
    flex: 1,
    flexDirection: 'row',
    gap: 12,
  },
  mediaTile: {
    flex: 1,
    borderRadius: 20,
    padding: 14,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  tileIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 2,
  },
  tileTitle: { fontSize: 14, fontWeight: '700' },
  tileSub: { fontSize: 11, fontWeight: '500', textAlign: 'center' },
  noteTabWrap: {
    flex: 1,
    justifyContent: 'space-between',
    gap: 10,
  },
  noteTextArea: {
    flex: 1,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: SERIF_FONT,
    fontSize: 15,
    textAlignVertical: 'top',
  },
  voiceTabWrap: {
    flex: 1,
    justifyContent: 'space-between',
    gap: 10,
  },
  voiceRow: {
    flex: 1,
    flexDirection: 'row',
    gap: 12,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  errorText: { fontSize: 12, fontWeight: '600', flex: 1 },
  primarySubmitBtn: {
    height: 46,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnText: { fontSize: 14, fontWeight: '700' },
  uploadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    justifyContent: 'center',
  },
  uploadingText: { fontSize: 12, fontWeight: '600' },
});

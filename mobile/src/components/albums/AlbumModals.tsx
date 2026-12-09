import React from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { BottomSheet } from '../common/BottomSheet';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { getCoupleTheme } from '../../theme/coupleTheme';
import { Album } from '../../types/app';

interface AlbumModalsProps {
  theme: ReturnType<typeof getCoupleTheme>;
  activeAlbum: Album | null;
  newAlbumOpen: boolean;
  newAlbumTitle: string;
  onChangeNewAlbumTitle: (text: string) => void;
  onCloseNewAlbum: () => void;
  onCreateAlbum: () => void;
  albumMenuOpen: boolean;
  onCloseAlbumMenu: () => void;
  onOpenAddMemory: () => void;
  onStartRename: () => void;
  onRequestDeleteAlbum: () => void;
  renameOpen: boolean;
  renameTitle: string;
  onChangeRenameTitle: (text: string) => void;
  onCloseRename: () => void;
  onSaveRename: () => void;
  confirmDeleteAlbumOpen: boolean;
  onCancelDeleteAlbum: () => void;
  onConfirmDeleteAlbum: () => void;
}

export function AlbumModals({
  theme,
  activeAlbum,
  newAlbumOpen,
  newAlbumTitle,
  onChangeNewAlbumTitle,
  onCloseNewAlbum,
  onCreateAlbum,
  albumMenuOpen,
  onCloseAlbumMenu,
  onOpenAddMemory,
  onStartRename,
  onRequestDeleteAlbum,
  renameOpen,
  renameTitle,
  onChangeRenameTitle,
  onCloseRename,
  onSaveRename,
  confirmDeleteAlbumOpen,
  onCancelDeleteAlbum,
  onConfirmDeleteAlbum,
}: AlbumModalsProps) {
  return (
    <>
      <BottomSheet
        visible={newAlbumOpen}
        theme={theme}
        title="New Album"
        subtitle="Group photos, videos, notes & voice memories"
        onClose={onCloseNewAlbum}
      >
        <TextInput
          style={[styles.input, { backgroundColor: theme.surfaceAlt, color: theme.text }]}
          placeholder="e.g. Goa Trip, Coffee Dates, Milestones..."
          placeholderTextColor={theme.textMuted}
          value={newAlbumTitle}
          onChangeText={onChangeNewAlbumTitle}
          onSubmitEditing={onCreateAlbum}
          returnKeyType="done"
          autoFocus
        />
        <TouchableOpacity
          style={[
            styles.primaryBtn,
            {
              backgroundColor: newAlbumTitle.trim() ? theme.primary : theme.surfaceAlt,
              marginTop: 14,
            },
          ]}
          onPress={onCreateAlbum}
          disabled={!newAlbumTitle.trim()}
        >
          <Text
            style={[
              styles.primaryBtnText,
              { color: newAlbumTitle.trim() ? theme.primaryText : theme.textMuted },
            ]}
          >
            Create Album
          </Text>
        </TouchableOpacity>
      </BottomSheet>

      <BottomSheet
        visible={albumMenuOpen}
        theme={theme}
        title={activeAlbum?.title ?? 'Album'}
        onClose={onCloseAlbumMenu}
      >
        <View style={styles.sheetMenuList}>
          <TouchableOpacity
            style={[styles.sheetMenuRow, { backgroundColor: theme.surfaceAlt }]}
            onPress={onOpenAddMemory}
          >
            <Ionicons name="add-circle-outline" size={18} color={theme.primary} />
            <Text style={[styles.sheetMenuText, { color: theme.primary }]}>Add Memory</Text>
          </TouchableOpacity>

          {activeAlbum && (
            <TouchableOpacity
              style={[styles.sheetMenuRow, { backgroundColor: theme.surfaceAlt }]}
              onPress={onStartRename}
            >
              <Ionicons name="pencil-outline" size={18} color={theme.text} />
              <Text style={[styles.sheetMenuText, { color: theme.text }]}>Rename Album</Text>
            </TouchableOpacity>
          )}

          {activeAlbum &&
            activeAlbum.id !== 'alb-fav' &&
            activeAlbum.id !== 'alb-recent' && (
              <TouchableOpacity
                style={[styles.sheetMenuRow, { backgroundColor: theme.surfaceAlt }]}
                onPress={onRequestDeleteAlbum}
              >
                <Ionicons name="trash-outline" size={18} color={theme.dangerText} />
                <Text style={[styles.sheetMenuText, { color: theme.dangerText }]}>Delete Album</Text>
              </TouchableOpacity>
            )}
        </View>
      </BottomSheet>

      <BottomSheet
        visible={renameOpen}
        theme={theme}
        title="Rename Album"
        onClose={onCloseRename}
      >
        <TextInput
          style={[styles.input, { backgroundColor: theme.surfaceAlt, color: theme.text }]}
          placeholder="Album name"
          placeholderTextColor={theme.textMuted}
          value={renameTitle}
          onChangeText={onChangeRenameTitle}
          autoFocus
        />
        <TouchableOpacity
          style={[
            styles.primaryBtn,
            {
              backgroundColor: renameTitle.trim() ? theme.primary : theme.surfaceAlt,
              marginTop: 14,
            },
          ]}
          disabled={!renameTitle.trim()}
          onPress={onSaveRename}
        >
          <Text
            style={[
              styles.primaryBtnText,
              { color: renameTitle.trim() ? theme.primaryText : theme.textMuted },
            ]}
          >
            Save Name
          </Text>
        </TouchableOpacity>
      </BottomSheet>

      <ConfirmDialog
        visible={confirmDeleteAlbumOpen}
        title={`Delete "${activeAlbum?.title ?? 'Album'}"?`}
        message="Items inside will be moved to Recent Uploads so nothing is lost."
        confirmLabel="Delete Album"
        destructive
        theme={theme}
        onCancel={onCancelDeleteAlbum}
        onConfirm={onConfirmDeleteAlbum}
      />
    </>
  );
}

const styles = StyleSheet.create({
  input: { borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14 },
  primaryBtn: {
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
  },
  primaryBtnText: { fontSize: 14, fontWeight: '700' },
  sheetMenuList: { gap: 10 },
  sheetMenuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: 14,
  },
  sheetMenuText: { fontSize: 14, fontWeight: '700' },
});

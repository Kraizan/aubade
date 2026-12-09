import React, { useEffect, useRef, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { PinGateModal } from './PinGateModal';

const STORAGE_NOTES = 'aubade_plain_notes_v1';

export const NotesDisguise: React.FC = () => {
  const [noteText, setNoteText] = useState(
    'Exam Prep Checklist:\n- Chapter 4 organic chem summary\n- Finish lab report before Friday\n- Buy new notebook & pens'
  );
  const [showPin, setShowPin] = useState(false);

  const tapCountRef = useRef(0);
  const lastTapRef = useRef(0);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_NOTES).then((v) => {
      if (v) setNoteText(v);
    });
  }, []);

  const handleChange = (txt: string) => {
    setNoteText(txt);
    AsyncStorage.setItem(STORAGE_NOTES, txt).catch(() => {});
  };

  const handleSecretTap = () => {
    const now = Date.now();
    tapCountRef.current = now - lastTapRef.current < 1200 ? tapCountRef.current + 1 : 1;
    lastTapRef.current = now;
    if (tapCountRef.current >= 3) {
      tapCountRef.current = 0;
      setShowPin(true);
    }
  };

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.header}>
        <TouchableOpacity activeOpacity={0.8} onPress={handleSecretTap}>
          <Text style={styles.title}>Notes</Text>
        </TouchableOpacity>
        <Text style={styles.badge}>Saved locally</Text>
      </View>

      <ScrollView style={styles.body} contentContainerStyle={{ flexGrow: 1 }}>
        <TextInput
          style={styles.editor}
          multiline
          textAlignVertical="top"
          value={noteText}
          onChangeText={handleChange}
          placeholder="Write a quick note..."
          placeholderTextColor="#94A3B8"
        />
      </ScrollView>

      <PinGateModal visible={showPin} onClose={() => setShowPin(false)} />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFBEB' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#FDE68A',
  },
  title: { fontSize: 22, fontWeight: '600', color: '#78350F' },
  badge: { fontSize: 12, color: '#92400E', fontWeight: '500' },
  body: { flex: 1, padding: 20 },
  editor: {
    flex: 1,
    minHeight: 340,
    fontSize: 16,
    lineHeight: 24,
    color: '#451A03',
  },
});

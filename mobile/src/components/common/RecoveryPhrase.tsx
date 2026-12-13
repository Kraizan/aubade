import React, { useEffect, useState } from 'react';
import { AppState, Text, TouchableOpacity, View } from 'react-native';
import { CoupleTheme } from '../../theme/coupleTheme';
import { DS, SPACING, TYPOGRAPHY } from '../../theme/designSystem';

export function RecoveryPhrase({ words, theme }: { words: string[]; theme: CoupleTheme }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!visible) return;
    const sub = AppState.addEventListener('change', state => {
      if (state !== 'active') setVisible(false);
    });
    return () => sub.remove();
  }, [visible]);

  return (
    <View style={{ gap: SPACING.sm }}>
      <TouchableOpacity accessibilityRole="button" accessibilityState={{ expanded: visible }}
        style={[DS.pillBtn, { minHeight: 48, backgroundColor: theme.surfaceAlt }]}
        onPress={() => setVisible(!visible)}>
        <Text style={[TYPOGRAPHY.button, { color: theme.text }]}>
          {visible ? 'Hide recovery phrase' : 'Show recovery phrase'}
        </Text>
      </TouchableOpacity>
      {visible && (
        <View style={[DS.card, { backgroundColor: theme.surface }]}>
          <Text style={[TYPOGRAPHY.body, { color: theme.textMuted }]}>
            Write these words down in order. Keep them offline and never send them as an invite.
          </Text>
          <Text style={[TYPOGRAPHY.itemTitle, { color: theme.text }]}>{words.join(' · ')}</Text>
        </View>
      )}
    </View>
  );
}

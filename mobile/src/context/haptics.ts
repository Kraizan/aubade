import { Platform, Vibration } from 'react-native';
import * as Haptics from 'expo-haptics';
import { SqueezeType } from '../types/app';

/**
 * Triggers tactile heartbeat / touch feedback on Android & iOS.
 * On Android, uses pure Vibration.vibrate (without calling Haptics.impactAsync)
 * because expo-haptics cancels ongoing Vibration.vibrate patterns.
 */
export async function playSqueezeHaptic(
  type: SqueezeType = 'squeeze',
  durationMs?: number
): Promise<void> {
  try {
    const clampedMs =
      typeof durationMs === 'number' && durationMs >= 350
        ? Math.min(12000, Math.max(350, Math.round(durationMs)))
        : 0;

    if (clampedMs > 0) {
      const beatInterval = 620;
      const beats = Math.max(1, Math.round(clampedMs / beatInterval));
      if (Platform.OS === 'android') {
        const pattern: number[] = [0];
        for (let i = 0; i < beats; i++) {
          pattern.push(130, 80, 220);
          if (i < beats - 1) pattern.push(190);
        }
        Vibration.vibrate(pattern);
        return;
      }
      for (let i = 0; i < beats; i++) {
        const offset = i * beatInterval;
        setTimeout(() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
          setTimeout(() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
          }, 130);
        }, offset);
      }
      return;
    }

    if (Platform.OS === 'android') {
      if (type === 'tap') {
        Vibration.vibrate(75);
      } else if (type === 'hug') {
        Vibration.vibrate([0, 220, 85, 280]);
      } else if (type === 'kiss') {
        Vibration.vibrate([0, 65, 65, 65, 65, 110]);
      } else {
        Vibration.vibrate([0, 130, 80, 220]);
      }
      return;
    }

    if (type === 'tap') {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } else if (type === 'hug') {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {}), 180);
    } else if (type === 'kiss') {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}), 90);
      setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {}), 180);
    } else {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {}), 130);
    }
  } catch {
    // Ignore on unsupported devices/simulators
  }
}

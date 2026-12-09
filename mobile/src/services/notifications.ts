import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { DisguiseTheme, NotificationStealthMode } from '../types/app';

export type StealthNotificationEvent =
  | 'message'
  | 'heartbeat'
  | 'click'
  | 'daily_prompt';

let handlerConfigured = false;

/**
 * Configure foreground notification behavior.
 * Notifications are suppressed when the user is on the cover screen
 * or has "Family nearby" enabled, so nothing ever pops up unexpectedly.
 */
export function configureNotificationHandler(
  shouldSuppress: (event?: string) => boolean
) {
  if (handlerConfigured) return;
  handlerConfigured = true;

  Notifications.setNotificationHandler({
    handleNotification: async (notification) => {
      const event = notification.request.content.data?.event as
        | string
        | undefined;
      if (shouldSuppress(event)) {
        return {
          shouldShowBanner: false,
          shouldShowList: false,
          shouldPlaySound: false,
          shouldSetBadge: false,
        };
      }
      return {
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      };
    },
  });
}

/**
 * Generates cover-app-safe notification copy so zero relationship data,
 * sender names, or message contents ever appear on the lock screen.
 */
export function getStealthNotificationCopy(
  event: StealthNotificationEvent,
  disguiseTheme: DisguiseTheme = 'puzzle',
  stealthMode: NotificationStealthMode = 'disguised',
  stealthEnabled: boolean = false
): { title: string; body: string } {
  if (!stealthEnabled) {
    const standardMap: Record<StealthNotificationEvent, string> = {
      message: 'New encrypted message from your partner',
      heartbeat: 'Your partner sent you a heartbeat',
      click: 'Your partner shared a new moment',
      daily_prompt: 'Today’s couple question is ready',
    };
    return {
      title: 'Aubade',
      body: standardMap[event],
    };
  }

  if (stealthMode === 'minimal' || stealthMode === 'silent') {
    const minimalMap: Record<StealthNotificationEvent, string> = {
      message: '1 new update available',
      heartbeat: 'Activity synced',
      click: 'Item saved',
      daily_prompt: 'Daily check-in ready',
    };
    return {
      title: 'Notification',
      body: minimalMap[event],
    };
  }

  if (disguiseTheme === 'notes') {
    const notesMap: Record<StealthNotificationEvent, string> = {
      message: 'Synced 1 quick note',
      heartbeat: 'Reminder updated',
      click: 'Attachment saved to notebook',
      daily_prompt: 'Daily note prompt ready',
    };
    return { title: 'Quick Notes', body: notesMap[event] };
  }

  if (disguiseTheme === 'study') {
    const studyMap: Record<StealthNotificationEvent, string> = {
      message: 'Focus session check-in',
      heartbeat: 'Break timer reminder',
      click: 'Flashcard deck updated',
      daily_prompt: 'Daily review question ready',
    };
    return { title: 'Study Timer', body: studyMap[event] };
  }

  const puzzleMap: Record<StealthNotificationEvent, string> = {
    message: 'Your daily board is ready',
    heartbeat: 'New score milestone tip',
    click: 'Board snapshot saved',
    daily_prompt: 'Daily puzzle challenge ready',
  };
  return { title: '2048', body: puzzleMap[event] };
}

export async function registerForPushNotificationsAsync(): Promise<string | null> {
  if (Platform.OS === 'web') return null;

  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'General updates',
        importance: Notifications.AndroidImportance.DEFAULT,
        vibrationPattern: [0, 120],
      });
      await Notifications.setNotificationChannelAsync('silent', {
        name: 'Silent updates',
        importance: Notifications.AndroidImportance.LOW,
        sound: null,
        enableVibrate: false,
      });
    }

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    if (finalStatus !== 'granted') return null;

    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ??
      Constants.easConfig?.projectId;

    const tokenRes = await Notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined
    );
    return tokenRes.data || null;
  } catch {
    return null;
  }
}

export async function presentStealthNotification(params: {
  event: StealthNotificationEvent;
  disguiseTheme: DisguiseTheme;
  stealthMode: NotificationStealthMode;
  stealthEnabled?: boolean;
  silent?: boolean;
}): Promise<void> {
  if (Platform.OS === 'web') return;
  const { title, body } = getStealthNotificationCopy(
    params.event,
    params.disguiseTheme,
    params.stealthMode,
    Boolean(params.stealthEnabled)
  );
  const isSilent = params.silent || params.stealthMode === 'silent';

  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: isSilent ? false : 'default',
        data: { event: params.event },
      },
      trigger: null,
    });
  } catch {
    // Ignore in unsupported simulators
  }
}

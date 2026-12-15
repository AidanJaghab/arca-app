import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

let enabled = true;

export const setHaptics = (on: boolean) => {
  enabled = on;
};

const run = (fn: () => Promise<void>) => {
  if (!enabled || Platform.OS === 'web') return;
  try {
    fn().catch(() => undefined);
  } catch {}
};

export const haptic = {
  tap: () => run(() => Haptics.selectionAsync()),
  set: () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)),
  pr: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  done: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  rest: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
};

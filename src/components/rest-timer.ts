import * as Notifications from 'expo-notifications';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Vibration } from 'react-native';

import { haptic } from './haptics';

const native = Platform.OS !== 'web';

if (native) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

let notificationsOn = true;

export const setRestNotifications = (on: boolean) => {
  notificationsOn = on;
};

async function schedule(seconds: number, exercise: string) {
  if (!native || !notificationsOn) return null;
  try {
    const current = await Notifications.getPermissionsAsync();
    const granted = current.granted || (await Notifications.requestPermissionsAsync()).granted;
    if (!granted) return null;
    return await Notifications.scheduleNotificationAsync({
      content: { title: 'Rest is up', body: `Next set: ${exercise}`, sound: true },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds },
    });
  } catch {
    return null;
  }
}

export function useRestTimer() {
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [exercise, setExercise] = useState('');
  const [total, setTotal] = useState(0);
  const scheduled = useRef<string | null>(null);

  const cancel = useCallback(() => {
    const id = scheduled.current;
    scheduled.current = null;
    if (native && id) Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined);
  }, []);

  const start = useCallback(
    (seconds: number, next: string, extend = false) => {
      cancel();
      const t = Date.now();
      setExercise(next);
      setTotal((prev) => (extend ? Math.max(prev, seconds) : seconds));
      setNow(t);
      setEndsAt(t + seconds * 1000);
      schedule(seconds, next).then((id) => {
        scheduled.current = id;
      });
    },
    [cancel],
  );

  const skip = useCallback(() => {
    cancel();
    setEndsAt(null);
  }, [cancel]);

  useEffect(() => {
    if (endsAt === null) return;
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t >= endsAt) {
        haptic.rest();
        Vibration.vibrate([0, 400, 200, 400, 200, 400]);
        scheduled.current = null;
        setEndsAt(null);
      }
    }, 250);
    return () => clearInterval(id);
  }, [endsAt]);

  const remaining = endsAt === null ? 0 : Math.max(0, Math.ceil((endsAt - now) / 1000));
  return { active: endsAt !== null, remaining, total: Math.max(total, remaining), exercise, start, skip };
}

export const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

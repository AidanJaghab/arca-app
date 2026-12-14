import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, useState } from 'react';

export function usePersisted<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(initial);
  const [ready, setReady] = useState(false);
  const ref = useRef<T>(initial);

  useEffect(() => {
    AsyncStorage.getItem(key)
      .then((raw) => {
        if (raw) {
          ref.current = JSON.parse(raw) as T;
          setValue(ref.current);
        }
      })
      .catch(() => undefined)
      .finally(() => setReady(true));
  }, [key]);

  const update = useCallback(
    (fn: (prev: T) => T) => {
      ref.current = fn(ref.current);
      setValue(ref.current);
      AsyncStorage.setItem(key, JSON.stringify(ref.current)).catch(() => undefined);
      return ref.current;
    },
    [key],
  );

  const read = useCallback(() => ref.current, []);

  return { value, ready, update, read };
}

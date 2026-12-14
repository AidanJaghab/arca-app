import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import type { DayType, Emphasis, LoggedSet, Session } from '@/engine/types';

const KEY = 'arca.sessions.v1';

type Store = {
  ready: boolean;
  sessions: Session[];
  start: (dayType: DayType, emphasis: Emphasis) => Session;
  logSet: (sessionId: string, exercise: string, set: LoggedSet) => void;
  removeLastSet: (sessionId: string, exercise: string) => void;
  finish: (sessionId: string) => void;
  discard: (sessionId: string) => void;
};

const SessionsContext = createContext<Store | null>(null);

const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export function SessionsProvider({ children }: { children: ReactNode }) {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => setSessions(raw ? (JSON.parse(raw) as Session[]) : []))
      .catch(() => setSessions([]))
      .finally(() => setReady(true));
  }, []);

  const update = useCallback((fn: (prev: Session[]) => Session[]) => {
    setSessions((prev) => {
      const next = fn(prev);
      AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => undefined);
      return next;
    });
  }, []);

  const editSession = useCallback(
    (id: string, fn: (s: Session) => Session) => update((prev) => prev.map((s) => (s.id === id ? fn(s) : s))),
    [update],
  );

  const store = useMemo<Store>(
    () => ({
      ready,
      sessions,
      start: (dayType, emphasis) => {
        const session: Session = {
          id: newId(),
          date: new Date().toISOString(),
          dayType,
          emphasis,
          status: 'in_progress',
          exercises: [],
        };
        update((prev) => [session, ...prev]);
        return session;
      },
      logSet: (sessionId, exercise, set) =>
        editSession(sessionId, (s) => {
          const found = s.exercises.some((e) => e.name === exercise);
          const exercises = found
            ? s.exercises.map((e) => (e.name === exercise ? { ...e, sets: [...e.sets, set] } : e))
            : [...s.exercises, { name: exercise, sets: [set] }];
          return { ...s, exercises };
        }),
      removeLastSet: (sessionId, exercise) =>
        editSession(sessionId, (s) => ({
          ...s,
          exercises: s.exercises
            .map((e) => (e.name === exercise ? { ...e, sets: e.sets.slice(0, -1) } : e))
            .filter((e) => e.sets.length > 0),
        })),
      finish: (sessionId) => editSession(sessionId, (s) => ({ ...s, status: 'completed' })),
      discard: (sessionId) => update((prev) => prev.filter((s) => s.id !== sessionId)),
    }),
    [ready, sessions, update, editSession],
  );

  return <SessionsContext.Provider value={store}>{children}</SessionsContext.Provider>;
}

export function useSessions() {
  const store = useContext(SessionsContext);
  if (!store) throw new Error('useSessions must be used inside SessionsProvider');
  return store;
}

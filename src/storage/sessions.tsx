import { createContext, useContext, useMemo, type ReactNode } from 'react';

import type { Area, DayType, Emphasis, LoggedSet, Session } from '@/engine/types';

import { usePersisted } from './persisted';

export type ChatAction = { label: string; send: string };

export type ChatMessage = {
  id: string;
  from: 'user' | 'arca';
  text: string;
  card?: { sessionId: string };
  actions?: ChatAction[];
};

export type Settings = { gym?: string; injuries: Area[] };

type Store = {
  ready: boolean;
  settings: Settings;
  readSettings: () => Settings;
  setGym: (gym: string | undefined) => void;
  addInjury: (area: Area) => void;
  clearInjury: (area: Area) => void;
  sessions: Session[];
  messages: ChatMessage[];
  readSessions: () => Session[];
  start: (dayType: DayType, emphasis: Emphasis) => Session;
  logSet: (sessionId: string, exercise: string, set: LoggedSet) => Session;
  setFocus: (sessionId: string, exercise: string | undefined) => void;
  undoLast: (sessionId: string) => { exercise: string; set: LoggedSet } | null;
  finish: (sessionId: string) => void;
  discard: (sessionId: string) => void;
  addMessages: (messages: Omit<ChatMessage, 'id'>[]) => void;
};

const Context = createContext<Store | null>(null);

const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export function SessionsProvider({ children }: { children: ReactNode }) {
  const sessions = usePersisted<Session[]>('arca.sessions.v1', []);
  const chat = usePersisted<ChatMessage[]>('arca.chat.v1', []);
  const settings = usePersisted<Settings>('arca.settings.v1', { injuries: [] });

  const store = useMemo<Store>(() => {
    const edit = (id: string, fn: (s: Session) => Session) =>
      sessions.update((prev) => prev.map((s) => (s.id === id ? fn(s) : s))).find((s) => s.id === id) as Session;

    return {
      ready: sessions.ready && chat.ready && settings.ready,
      settings: settings.value,
      readSettings: settings.read,
      setGym: (gym) => {
        settings.update((prev) => ({ ...prev, gym }));
        sessions.update((prev) => prev.map((s) => (s.status === 'in_progress' ? { ...s, gym } : s)));
      },
      addInjury: (area) => {
        settings.update((prev) => ({ ...prev, injuries: [...new Set([...prev.injuries, area])] }));
      },
      clearInjury: (area) => {
        settings.update((prev) => ({ ...prev, injuries: prev.injuries.filter((a) => a !== area) }));
      },
      sessions: sessions.value,
      messages: chat.value,
      readSessions: sessions.read,
      start: (dayType, emphasis) => {
        const session: Session = {
          id: newId(),
          date: new Date().toISOString(),
          dayType,
          emphasis,
          status: 'in_progress',
          exercises: [],
          gym: settings.read().gym,
        };
        sessions.update((prev) => [session, ...prev]);
        return session;
      },
      logSet: (sessionId, exercise, set) =>
        edit(sessionId, (s) => {
          const found = s.exercises.some((e) => e.name === exercise);
          const exercises = found
            ? s.exercises.map((e) => (e.name === exercise ? { ...e, sets: [...e.sets, set] } : e))
            : [...s.exercises, { name: exercise, sets: [set] }];
          return { ...s, exercises, focus: exercise };
        }),
      setFocus: (sessionId, exercise) => {
        edit(sessionId, (s) => ({ ...s, focus: exercise }));
      },
      undoLast: (sessionId) => {
        const session = sessions.read().find((s) => s.id === sessionId);
        if (!session) return null;
        let latest: { exercise: string; set: LoggedSet } | null = null;
        for (const e of session.exercises) {
          const s = e.sets[e.sets.length - 1];
          if (s && (!latest || s.loggedAt > latest.set.loggedAt)) latest = { exercise: e.name, set: s };
        }
        if (!latest) return null;
        const target = latest;
        edit(sessionId, (s) => ({
          ...s,
          exercises: s.exercises
            .map((e) => (e.name === target.exercise ? { ...e, sets: e.sets.slice(0, -1) } : e))
            .filter((e) => e.sets.length > 0),
        }));
        return target;
      },
      finish: (sessionId) => {
        edit(sessionId, (s) => ({ ...s, status: 'completed', focus: undefined }));
      },
      discard: (sessionId) => {
        sessions.update((prev) => prev.filter((s) => s.id !== sessionId));
      },
      addMessages: (messages) => {
        chat.update((prev) => [...prev, ...messages.map((m) => ({ ...m, id: newId() }))].slice(-300));
      },
    };
  }, [sessions, chat, settings]);

  return <Context.Provider value={store}>{children}</Context.Provider>;
}

export function useStore() {
  const store = useContext(Context);
  if (!store) throw new Error('useStore must be used inside SessionsProvider');
  return store;
}

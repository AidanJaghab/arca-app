import { createContext, useContext, useEffect, useMemo, useRef, type ReactNode } from 'react';

import { useAuth } from '@/auth/auth';
import { setHaptics } from '@/components/haptics';
import { setRestNotifications } from '@/components/rest-timer';
import { setCustomExercises, type CustomExercise } from '@/engine/catalog';
import type { ChartSpec } from '@/engine/parse';
import { isIdle, lastActivity } from '@/engine/stats';
import type { Area, DayType, Emphasis, LoggedSet, Session } from '@/engine/types';
import { setBodyweight, setUnit, type Unit } from '@/engine/units';
import { supabase } from '@/lib/supabase';

import { mergeSessions, stamp } from './merge';
import { usePersisted } from './persisted';

export type ChatAction = { label: string; send: string };

export type ChatMessage = {
  id: string;
  from: 'user' | 'arca';
  text: string;
  card?: { sessionId: string };
  summary?: { sessionId: string };
  past?: { sessionId: string };
  chart?: ChartSpec;
  list?: { title: string; items: { name: string; detail: string; value?: string }[] };
  actions?: ChatAction[];
};

export type Settings = {
  gym?: string;
  injuries: Area[];
  units?: Unit;
  daysPerWeek?: number;
  restScale?: number;
  restSeconds?: number;
  onboarded?: boolean;
  bodyweights?: { date: string; lb: number }[];
  gymEquipment?: Record<string, string[]>;
  pendingMinutes?: number;
  haptics?: boolean;
  customExercises?: CustomExercise[];
  name?: string;
  notifications?: boolean;
};

type SyncState = { dirty: string[]; deleted: string[]; settings: boolean };

type Store = {
  ready: boolean;
  settings: Settings;
  readSettings: () => Settings;
  setGym: (gym: string | undefined) => void;
  setGymEquipment: (gym: string | undefined, equipment: string[] | undefined) => void;
  setTimebox: (sessionId: string | null, minutes: number | undefined) => void;
  addInjury: (area: Area) => void;
  clearInjury: (area: Area) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  logBodyweight: (lb: number) => void;
  deleteSet: (sessionId: string, exercise: string, index: number) => void;
  sessions: Session[];
  messages: ChatMessage[];
  readSessions: () => Session[];
  start: (dayType: DayType, emphasis: Emphasis) => Session;
  logSet: (sessionId: string, exercise: string, set: LoggedSet) => Session;
  setFocus: (sessionId: string, exercise: string | undefined) => void;
  undoLast: (sessionId: string) => { exercise: string; set: LoggedSet } | null;
  finish: (sessionId: string) => void;
  reopen: (sessionId: string) => void;
  addExtra: (sessionId: string, exercise: string) => void;
  replaceExtra: (sessionId: string, from: string, to: string) => void;
  addCustomExercise: (exercise: CustomExercise) => void;
  setPendingSwap: (sessionId: string, from: string | undefined) => void;
  closeIdle: () => Session | null;
  swap: (sessionId: string, from: string, to: string) => void;
  discard: (sessionId: string) => void;
  addMessages: (messages: Omit<ChatMessage, 'id'>[]) => void;
  pending: number;
};

const Context = createContext<Store | null>(null);

const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const now = () => new Date().toISOString();
const EMPTY_SYNC: SyncState = { dirty: [], deleted: [], settings: false };

export function SessionsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const sessions = usePersisted<Session[]>('arca.sessions.v1', []);
  const chat = usePersisted<ChatMessage[]>('arca.chat.v1', []);
  const settings = usePersisted<Settings>('arca.settings.v1', { injuries: [] });
  const sync = usePersisted<SyncState>('arca.sync.v1', EMPTY_SYNC);
  const ready = sessions.ready && chat.ready && settings.ready && sync.ready;
  setUnit(settings.value.units ?? 'lb');
  setHaptics(settings.value.haptics ?? true);
  setRestNotifications(settings.value.notifications ?? true);
  setCustomExercises(settings.value.customExercises);
  setBodyweight(settings.value.bodyweights?.at(-1)?.lb);

  const { update: updateSessions, read: readSessions } = sessions;
  const { update: updateSettings, read: readSettings } = settings;
  const { update: updateSync, read: readSync } = sync;
  const { update: updateChat } = chat;

  const flushing = useRef(false);
  const lastUser = useRef<string | null>(null);

  const store = useMemo<Store>(() => {
    const dirty = (id: string) =>
      updateSync((p) => ({ ...p, dirty: p.dirty.includes(id) ? p.dirty : [...p.dirty, id] }));
    const settingsDirty = () => updateSync((p) => ({ ...p, settings: true }));
    const edit = (id: string, fn: (s: Session) => Session) => {
      const next = updateSessions((prev) => prev.map((s) => (s.id === id ? { ...fn(s), updatedAt: now() } : s)));
      dirty(id);
      return next.find((s) => s.id === id) as Session;
    };

    return {
      ready,
      pending: sync.value.dirty.length + sync.value.deleted.length,
      settings: settings.value,
      readSettings,
      setGym: (gym) => {
        updateSettings((prev) => ({ ...prev, gym }));
        settingsDirty();
        const open = readSessions().find((s) => s.status === 'in_progress');
        if (open) edit(open.id, (s) => ({ ...s, gym, equipment: readSettings().gymEquipment?.[gym ?? ''] }));
      },
      setGymEquipment: (gym, equipment) => {
        const key = gym ?? '';
        updateSettings((prev) => {
          const all = { ...(prev.gymEquipment ?? {}) };
          if (equipment) all[key] = equipment;
          else delete all[key];
          return { ...prev, gymEquipment: all };
        });
        settingsDirty();
        const open = readSessions().find((s) => s.status === 'in_progress');
        if (open && (open.gym ?? '') === key) edit(open.id, (s) => ({ ...s, equipment }));
      },
      setTimebox: (sessionId, minutes) => {
        if (!sessionId) {
          updateSettings((prev) => ({ ...prev, pendingMinutes: minutes }));
          return;
        }
        edit(sessionId, (s) => ({ ...s, timebox: minutes ? { minutes, from: now() } : undefined }));
      },
      addInjury: (area) => {
        updateSettings((prev) => ({ ...prev, injuries: [...new Set([...prev.injuries, area])] }));
        settingsDirty();
      },
      clearInjury: (area) => {
        updateSettings((prev) => ({ ...prev, injuries: prev.injuries.filter((a) => a !== area) }));
        settingsDirty();
      },
      updateSettings: (patch) => {
        updateSettings((prev) => ({ ...prev, ...patch }));
        settingsDirty();
      },
      logBodyweight: (lb) => {
        updateSettings((prev) => ({ ...prev, bodyweights: [...(prev.bodyweights ?? []), { date: now(), lb }].slice(-365) }));
        settingsDirty();
      },
      deleteSet: (sessionId, exercise, index) => {
        edit(sessionId, (s) => ({
          ...s,
          exercises: s.exercises
            .map((e) => (e.name === exercise ? { ...e, sets: e.sets.filter((_, i) => i !== index) } : e))
            .filter((e) => e.sets.length > 0),
        }));
      },
      sessions: sessions.value,
      messages: chat.value,
      readSessions,
      start: (dayType, emphasis) => {
        const t = now();
        const session: Session = {
          id: newId(),
          date: t,
          updatedAt: t,
          dayType,
          emphasis,
          status: 'in_progress',
          exercises: [],
          gym: readSettings().gym,
          equipment: readSettings().gymEquipment?.[readSettings().gym ?? ''],
          timebox: readSettings().pendingMinutes ? { minutes: readSettings().pendingMinutes as number, from: t } : undefined,
        };
        if (readSettings().pendingMinutes) updateSettings((prev) => ({ ...prev, pendingMinutes: undefined }));
        updateSessions((prev) => [session, ...prev]);
        dirty(session.id);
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
        const session = readSessions().find((s) => s.id === sessionId);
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
        edit(sessionId, (s) => ({ ...s, status: 'completed', focus: undefined, finishedAt: now() }));
      },
      addCustomExercise: (exercise) => {
        const list = [...(readSettings().customExercises ?? []).filter((x) => x.name !== exercise.name), exercise];
        updateSettings((prev) => ({ ...prev, customExercises: list }));
        setCustomExercises(list);
        settingsDirty();
      },
      setPendingSwap: (sessionId, from) => {
        edit(sessionId, (s) => ({ ...s, pendingSwap: from }));
      },
      closeIdle: () => {
        const open = readSessions().find((s) => isIdle(s));
        if (!open) return null;
        const last = lastActivity(open);
        if (last === null) {
          updateSessions((prev) => prev.filter((s) => s.id !== open.id));
          updateSync((p) => ({ ...p, dirty: p.dirty.filter((x) => x !== open.id), deleted: [...p.deleted, open.id] }));
          return { ...open, exercises: [] };
        }
        const finishedAt = new Date(last + 2 * 60000).toISOString();
        edit(open.id, (s) => ({ ...s, status: 'completed', focus: undefined, pendingSwap: undefined, finishedAt }));
        return { ...open, status: 'completed', finishedAt };
      },
      replaceExtra: (sessionId, from, to) => {
        edit(sessionId, (s) => ({ ...s, extras: [...new Set([...(s.extras ?? []).filter((x) => x !== from), to])], focus: to, pendingSwap: undefined }));
      },
      addExtra: (sessionId, exercise) => {
        edit(sessionId, (s) => ({ ...s, extras: [...new Set([...(s.extras ?? []), exercise])], focus: exercise }));
      },
      swap: (sessionId, from, to) => {
        edit(sessionId, (s) => {
          const swaps = { ...(s.swaps ?? {}) };
          if (from === to) delete swaps[from];
          else swaps[from] = to;
          return { ...s, swaps, focus: to, pendingSwap: undefined };
        });
      },
      reopen: (sessionId) => {
        edit(sessionId, (s) => ({ ...s, status: 'in_progress', finishedAt: undefined }));
      },
      discard: (sessionId) => {
        updateSessions((prev) => prev.filter((s) => s.id !== sessionId));
        updateSync((p) => ({ ...p, dirty: p.dirty.filter((x) => x !== sessionId), deleted: [...p.deleted, sessionId] }));
      },
      addMessages: (messages) => {
        updateChat((prev) => [...prev, ...messages.map((m) => ({ ...m, id: newId() }))].slice(-300));
      },
    };
  }, [ready, sessions.value, chat.value, settings.value, sync.value, updateSessions, readSessions, updateSettings, readSettings, updateSync, updateChat]);

  useEffect(() => {
    if (!ready) return;
    const previous = lastUser.current;
    lastUser.current = userId;
    if (previous && !userId) {
      updateSessions(() => []);
      updateChat(() => []);
      updateSettings(() => ({ injuries: [] }));
      updateSync(() => EMPTY_SYNC);
    }
  }, [ready, userId, updateSessions, updateChat, updateSettings, updateSync]);

  useEffect(() => {
    if (!supabase || !userId || !ready) return;
    const client = supabase;
    let cancelled = false;
    (async () => {
      const workouts = await client.from('workouts').select('data');
      if (cancelled || workouts.error) return;
      const remote = (workouts.data ?? []).map((r) => r.data as Session);
      const { merged, toPush } = mergeSessions(readSessions(), remote);
      updateSessions(() => merged);
      updateSync((p) => ({ ...p, dirty: [...new Set([...p.dirty, ...toPush.map((s) => s.id)])] }));

      const profile = await client.from('profiles').select('settings').maybeSingle();
      if (cancelled) return;
      const remoteSettings = profile.data?.settings as Settings | undefined;
      if (remoteSettings && Array.isArray(remoteSettings.injuries)) updateSettings(() => remoteSettings);
      else updateSync((p) => ({ ...p, settings: true }));
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, ready, readSessions, updateSessions, updateSync, updateSettings]);

  useEffect(() => {
    if (!supabase || !userId || !ready) return;
    const client = supabase;
    const timer = setTimeout(async () => {
      if (flushing.current) return;
      flushing.current = true;
      try {
        const { dirty, deleted, settings: settingsDirty } = readSync();
        const rows = readSessions()
          .filter((s) => dirty.includes(s.id))
          .map((s) => ({ user_id: userId, id: s.id, data: s, updated_at: stamp(s) }));
        if (rows.length > 0) {
          const { error } = await client.from('workouts').upsert(rows);
          if (error) return;
        }
        if (deleted.length > 0) {
          const { error } = await client.from('workouts').delete().in('id', deleted);
          if (error) return;
        }
        if (settingsDirty) {
          const { error } = await client
            .from('profiles')
            .upsert({ user_id: userId, settings: readSettings(), updated_at: now() });
          if (error) return;
        }
        const pushed = new Map(rows.map((r) => [r.id, r.updated_at]));
        const latest = new Map(readSessions().map((x) => [x.id, stamp(x)]));
        updateSync((p) => ({
          dirty: p.dirty.filter((id) => !pushed.has(id) || pushed.get(id) !== latest.get(id)),
          deleted: p.deleted.filter((id) => !deleted.includes(id)),
          settings: settingsDirty ? false : p.settings,
        }));
      } finally {
        flushing.current = false;
      }
    }, 800);
    return () => clearTimeout(timer);
  }, [userId, ready, sync.value, readSync, readSessions, readSettings, updateSync]);

  return <Context.Provider value={store}>{children}</Context.Provider>;
}

export function useStore() {
  const store = useContext(Context);
  if (!store) throw new Error('useStore must be used inside SessionsProvider');
  return store;
}

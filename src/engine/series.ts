import { estMax, working } from './coach';
import { anchorFor, done, liftHistory, strengthScore, weekStart } from './stats';
import type { DayType, LoggedSet, Muscle, Session } from './types';

const DAY = 86400000;

export type Point = { date: string; value: number };

export type LiftSeries = { name: string; unit: 'lb' | 'reps'; points: Point[]; best: LoggedSet | null };

export function liftSeries(sessions: Session[], name: string): LiftSeries {
  const history = liftHistory(sessions, name);
  const withEst = history.filter((p) => p.est !== null);
  if (withEst.length >= Math.max(1, Math.ceil(history.length / 2))) {
    return {
      name,
      unit: 'lb',
      points: withEst.map((p) => ({ date: p.date, value: p.est as number })),
      best: withEst.reduce<LoggedSet | null>((b, p) => (!b || (p.est as number) > (estMax(b, name) ?? 0) ? p.best : b), null),
    };
  }
  return {
    name,
    unit: 'reps',
    points: history.map((p) => ({ date: p.date, value: p.topReps })),
    best: history.reduce<LoggedSet | null>((b, p) => (!b || p.topReps > b.reps ? p.best : b), null),
  };
}

const weekKeys = (weeks: number, now: Date) =>
  Array.from({ length: weeks }, (_, i) => {
    const d = weekStart(now);
    d.setDate(d.getDate() - (weeks - 1 - i) * 7);
    return d.getTime();
  });

const countable = (sessions: Session[]) => sessions.filter((s) => s.status === 'completed' || s.status === 'in_progress');

export function weeklyVolume(sessions: Session[], weeks = 12, now = new Date()): Point[] {
  return weekKeys(weeks, now).map((start) => ({
    date: new Date(start).toISOString(),
    value: countable(sessions)
      .filter((s) => {
        const t = new Date(s.date).getTime();
        return t >= start && t < start + 7 * DAY;
      })
      .reduce((n, s) => n + s.exercises.reduce((m, e) => m + working(e.sets).length, 0), 0),
  }));
}

export function muscleSeries(sessions: Session[], muscle: Muscle, weeks = 8, now = new Date()): Point[] {
  return weekKeys(weeks, now).map((start) => {
    let value = 0;
    for (const s of countable(sessions)) {
      const t = new Date(s.date).getTime();
      if (t < start || t >= start + 7 * DAY) continue;
      for (const e of s.exercises) if (anchorFor(e.name)?.muscles.includes(muscle)) value += working(e.sets).length;
    }
    return { date: new Date(start).toISOString(), value };
  });
}

export function strengthSeries(sessions: Session[], weeks = 12, now = new Date()): Point[] {
  return weekKeys(weeks, now)
    .map((start) => {
      const end = new Date(Math.min(start + 7 * DAY - 1, now.getTime()));
      return { date: end.toISOString(), value: strengthScore(sessions, end).score };
    })
    .filter((p) => p.value > 0);
}

export type PR = { name: string; set: LoggedSet; date: string; value: number; unit: 'lb' | 'reps' };

export function prsSince(sessions: Session[], days: number, now = new Date()): PR[] {
  const from = now.getTime() - days * DAY;
  const names = [...new Set(done(sessions).flatMap((s) => s.exercises.map((e) => e.name)))];
  const out: PR[] = [];
  for (const name of names) {
    const series = liftSeries(sessions, name);
    let best = -Infinity;
    series.points.forEach((p, i) => {
      if (i > 0 && p.value > best && new Date(p.date).getTime() >= from) {
        const set = liftHistory(sessions, name).find((h) => h.date === p.date)?.best;
        if (set) out.push({ name, set, date: p.date, value: p.value, unit: series.unit });
      }
      best = Math.max(best, p.value);
    });
  }
  return out.sort((a, b) => b.date.localeCompare(a.date));
}

export function bodyweightSeries(weights: { date: string; lb: number }[] = []): Point[] {
  return weights.map((w) => ({ date: w.date, value: w.lb }));
}

export type LoggedExercise = { name: string; last: string; sessions: number; best: LoggedSet | null; value: number | null; unit: 'lb' | 'reps' };

export function loggedExercises(sessions: Session[]): LoggedExercise[] {
  const names = [...new Set(done(sessions).flatMap((s) => s.exercises.filter((e) => working(e.sets).length > 0).map((e) => e.name)))];
  return names
    .map((name) => {
      const series = liftSeries(sessions, name);
      const last = series.points.at(-1);
      return {
        name,
        last: last?.date ?? '',
        sessions: series.points.length,
        best: series.best,
        value: series.points.length ? Math.max(...series.points.map((p) => p.value)) : null,
        unit: series.unit,
      };
    })
    .sort((a, b) => b.last.localeCompare(a.last));
}

export function lastSession(sessions: Session[], dayType?: DayType) {
  return done(sessions).find((s) => !dayType || s.dayType === dayType) ?? null;
}

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

export function consistency(sessions: Session[], weeks = 16, now = new Date()) {
  const first = weekStart(now);
  first.setDate(first.getDate() - (weeks - 1) * 7);
  const start = first.getTime();
  const days = new Map<string, number>();
  for (const s of done(sessions)) {
    const d = new Date(s.date);
    if (d.getTime() < start) continue;
    const k = dayKey(d);
    days.set(k, (days.get(k) ?? 0) + s.exercises.reduce((n, e) => n + working(e.sets).length, 0));
  }
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const date = new Date(first);
      date.setDate(first.getDate() + w * 7 + d);
      return { date: date.toISOString(), sets: days.get(dayKey(date)) ?? 0, future: date.getTime() > now.getTime() };
    }),
  );
}

const MUSCLE_WORDS: Record<string, Muscle> = {
  chest: 'chest', pecs: 'chest', pec: 'chest',
  back: 'back', lats: 'back', lat: 'back',
  shoulders: 'shoulders', shoulder: 'shoulders', delts: 'shoulders', delt: 'shoulders',
  traps: 'traps', trap: 'traps',
  biceps: 'biceps', bicep: 'biceps', bis: 'biceps',
  triceps: 'triceps', tricep: 'triceps', tris: 'triceps',
  forearms: 'forearms', forearm: 'forearms', grip: 'forearms',
  core: 'core', abs: 'core',
  quads: 'quads', quad: 'quads',
  hamstrings: 'hamstrings', hamstring: 'hamstrings', hams: 'hamstrings',
  glutes: 'glutes', glute: 'glutes',
  adductors: 'adductors', adductor: 'adductors',
  calves: 'calves', calf: 'calves',
};

export function muscleInText(text: string): Muscle | null {
  for (const w of text.toLowerCase().split(/[^a-z]+/)) if (MUSCLE_WORDS[w]) return MUSCLE_WORDS[w];
  return null;
}

export function headlineLift(sessions: Session[], now = new Date()) {
  const lifts = loggedExercises(sessions).filter((e) => e.unit === 'lb' && e.value !== null);
  if (!lifts.length) return null;
  const pick = [...lifts].sort((a, b) => b.sessions - a.sessions || b.last.localeCompare(a.last))[0];
  const points = liftSeries(sessions, pick.name).points;
  const latest = Math.max(...points.map((p) => p.value));
  const cutoff = now.getTime() - 30 * DAY;
  const before = points.filter((p) => new Date(p.date).getTime() <= cutoff);
  const base = before.length ? Math.max(...before.map((p) => p.value)) : null;
  return { name: pick.name, value: latest, change: base === null ? null : latest - base };
}

import { e1rm, estMax, isPR, working } from './coach';
import { anchorByName, isBodyweight } from './catalog';
import { sameLift } from './matching';
import { ALL_ANCHORS } from './program';
import type { Anchor, LoggedSet, Muscle, Session } from './types';

export const MUSCLES: Muscle[] = ['chest', 'back', 'shoulders', 'traps', 'biceps', 'triceps', 'forearms', 'core', 'quads', 'hamstrings', 'glutes', 'adductors', 'calves'];

export const WEEKLY_SET_TARGET: [number, number] = [10, 20];

export function anchorFor(exercise: string): Anchor | null {
  return anchorByName(exercise);
}

export const done = (sessions: Session[]) =>
  sessions.filter((s) => s.status === 'completed').sort((a, b) => b.date.localeCompare(a.date));

export function weekStart(d: Date) {
  const start = new Date(d);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  return start;
}

export function weeklyMuscleSets(sessions: Session[], now = new Date()) {
  const from = now.getTime() - 7 * 86400000;
  const counts = Object.fromEntries(MUSCLES.map((m) => [m, 0])) as Record<Muscle, number>;
  for (const s of sessions) {
    if (s.status !== 'completed' && s.status !== 'in_progress') continue;
    if (new Date(s.date).getTime() < from) continue;
    for (const ex of s.exercises) {
      const anchor = anchorFor(ex.name);
      if (!anchor) continue;
      for (const m of anchor.muscles) counts[m] += working(ex.sets).length;
    }
  }
  return counts;
}

export function workoutsThisWeek(sessions: Session[], now = new Date()) {
  const from = weekStart(now).getTime();
  return done(sessions).filter((s) => new Date(s.date).getTime() >= from).length;
}

export function weekStreak(sessions: Session[], now = new Date()) {
  const weeks = new Set(done(sessions).map((s) => weekStart(new Date(s.date)).getTime()));
  const cursor = weekStart(now);
  if (!weeks.has(cursor.getTime())) cursor.setDate(cursor.getDate() - 7);
  let streak = 0;
  while (weeks.has(cursor.getTime())) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 7);
  }
  return streak;
}

export type LiftPoint = { date: string; best: LoggedSet; e1rm: number; est: number | null; topReps: number };

export function liftHistory(sessions: Session[], anchorName: string): LiftPoint[] {
  const points: LiftPoint[] = [];
  for (const s of [...done(sessions)].reverse()) {
    const sets = s.exercises.filter((e) => sameLift(e.name, anchorName)).flatMap((e) => working(e.sets));
    const bodyweight = isBodyweight(anchorName);
    const loaded = bodyweight ? sets : sets.filter((x) => x.weightLb > 0);
    if (loaded.length === 0) continue;
    const score = (x: LoggedSet) => (bodyweight ? (x.weightLb + 1) * (1 + x.reps / 30) : e1rm(x));
    const best = loaded.reduce((a, b) => (score(b) > score(a) ? b : a));
    const ests = loaded.map((x) => estMax(x, anchorName)).filter((v): v is number => v !== null);
    points.push({ date: s.date, best, e1rm: Math.round(score(best)), est: ests.length ? Math.max(...ests) : null, topReps: Math.max(...loaded.map((x) => x.reps)) });
  }
  return points;
}

export type LiftRecord = { anchor: Anchor; best: LoggedSet; e1rm: number; est: number | null; heaviest: number; date: string; sessions: number };

export function personalRecords(sessions: Session[]): LiftRecord[] {
  const out: LiftRecord[] = [];
  const names = [...new Set(sessions.flatMap((s) => s.exercises.map((e) => e.name)))];
  for (const name of names) {
    const anchor = anchorByName(name);
    if (!anchor) continue;
    const history = liftHistory(sessions, anchor.name);
    if (history.length === 0) continue;
    const top = history.reduce((a, b) => (b.e1rm > a.e1rm ? b : a));
    out.push({
      anchor,
      best: top.best,
      e1rm: top.e1rm,
      est: history.reduce<number | null>((m, h) => (h.est !== null && (m === null || h.est > m) ? h.est : m), null),
      heaviest: Math.max(...history.map((h) => h.best.weightLb)),
      date: top.date,
      sessions: history.length,
    });
  }
  return out;
}

export const IDLE_MINUTES = 120;

export function lastActivity(s: Session) {
  const times = s.exercises.flatMap((e) => e.sets.map((x) => new Date(x.loggedAt).getTime())).filter(Number.isFinite);
  return times.length ? Math.max(...times) : null;
}

export function durationMinutes(s: Session) {
  if (!s.finishedAt) return null;
  const start = new Date(s.date).getTime();
  const last = lastActivity(s);
  const end = Math.min(new Date(s.finishedAt).getTime(), last !== null ? last + 3 * 60000 : Infinity);
  return Math.max(1, Math.round((end - start) / 60000));
}

export function isIdle(s: Session, now = Date.now()) {
  if (s.status !== 'in_progress') return false;
  const last = lastActivity(s) ?? new Date(s.date).getTime();
  return now - last > IDLE_MINUTES * 60000;
}

const csvCell = (v: string | number | undefined) => {
  const text = v === undefined ? '' : String(v);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

export function toCSV(sessions: Session[]) {
  const rows = [['Date', 'Day', 'Emphasis', 'Gym', 'Exercise', 'Set', 'Weight (lb)', 'Reps', 'Reps left', 'Type', 'Note']];
  for (const s of [...done(sessions)].reverse()) {
    for (const ex of s.exercises) {
      ex.sets.forEach((set, i) => {
        rows.push([
          s.date.slice(0, 10),
          s.dayType,
          s.emphasis,
          s.gym ?? '',
          ex.name,
          String(i + 1),
          String(set.weightLb),
          String(set.reps),
          set.rir === undefined ? '' : String(set.rir),
          set.type ?? 'working',
          set.note ?? '',
        ]);
      });
    }
  }
  return rows.map((r) => r.map(csvCell).join(',')).join('\n');
}

export type Summary = { minutes: number | null; sets: number; volumeLb: number; exercises: number; prs: { name: string; set: LoggedSet }[] };

export function sessionSummary(session: Session, sessions: Session[]): Summary {
  let sets = 0;
  let volumeLb = 0;
  const prs: Summary['prs'] = [];
  for (const ex of session.exercises) {
    const work = working(ex.sets);
    sets += work.length;
    for (const s of work) volumeLb += Math.max(0, s.weightLb) * s.reps;
    const best = work.filter((s) => isPR(sessions, ex.name, s)).sort((a, b) => e1rm(b) - e1rm(a))[0];
    if (best) prs.push({ name: ex.name, set: best });
  }
  return { minutes: durationMinutes(session), sets, volumeLb: Math.round(volumeLb), exercises: session.exercises.filter((e) => working(e.sets).length > 0).length, prs };
}

export function weekDays(sessions: Session[], now = new Date()) {
  const start = weekStart(now).getTime();
  const days = Array<boolean>(7).fill(false);
  for (const s of done(sessions)) {
    const d = new Date(s.date);
    d.setHours(0, 0, 0, 0);
    const i = Math.round((d.getTime() - start) / 86400000);
    if (i >= 0 && i < 7) days[i] = true;
  }
  return days;
}

export function lastTime(sessions: Session[], anchorName: string, excludeId?: string) {
  const prior = done(sessions).filter((s) => s.id !== excludeId);
  for (const s of prior) {
    const sets = s.exercises.filter((e) => sameLift(e.name, anchorName)).flatMap((e) => working(e.sets));
    if (sets.length > 0) return { date: s.date, sets };
  }
  return null;
}

export function lastNote(sessions: Session[], anchorName: string) {
  let found: { at: string; note: string } | null = null;
  for (const s of sessions) {
    for (const e of s.exercises) {
      if (!sameLift(e.name, anchorName)) continue;
      for (const set of e.sets) {
        if (set.note && (!found || set.loggedAt > found.at)) found = { at: set.loggedAt, note: set.note };
      }
    }
  }
  return found?.note ?? null;
}

const MAIN_LIFTS = ALL_ANCHORS.filter((a) => a.role === 'primary');

function bestAt(sessions: Session[], name: string, cutoff: number) {
  let best = 0;
  for (const s of done(sessions)) {
    if (new Date(s.date).getTime() > cutoff) continue;
    for (const e of s.exercises) {
      if (!sameLift(e.name, name)) continue;
      for (const set of working(e.sets)) if (set.weightLb > 0) best = Math.max(best, e1rm(set));
    }
  }
  return best;
}

export function strengthScore(sessions: Session[], now = new Date()) {
  const cutoff = now.getTime() - 28 * 86400000;
  let score = 0;
  let change = 0;
  for (const a of MAIN_LIFTS) {
    const current = bestAt(sessions, a.name, now.getTime());
    const before = bestAt(sessions, a.name, cutoff);
    score += current;
    if (before > 0) change += current - before;
  }
  return { score: Math.round(score), change: Math.round(change), lifts: MAIN_LIFTS.map((a) => a.name) };
}

const DAY = 86400000;

export type Plateau = { name: string; best: LoggedSet; bestDate: string; sessionsSince: number; days: number };

export function plateauFor(sessions: Session[], name: string, now = new Date()): Plateau | null {
  const history = liftHistory(sessions, name);
  if (history.length < 4) return null;
  let peak = 0;
  history.forEach((p, i) => {
    if (p.e1rm > history[peak].e1rm) peak = i;
  });
  const since = history.length - 1 - peak;
  const days = Math.round((now.getTime() - new Date(history[peak].date).getTime()) / DAY);
  const recent = now.getTime() - new Date(history[history.length - 1].date).getTime() < 30 * DAY;
  if (since < 3 || days < 21 || !recent) return null;
  return { name, best: history[peak].best, bestDate: history[peak].date, sessionsSince: since, days };
}

export function insights(sessions: Session[], now = new Date()) {
  const names = [...new Set(done(sessions).flatMap((s) => s.exercises.map((e) => e.name)))];
  const plateaus = names.map((n) => plateauFor(sessions, n, now)).filter((p): p is Plateau => p !== null);

  const gains: { name: string; change: number }[] = [];
  for (const n of names) {
    const history = liftHistory(sessions, n);
    const recent = history.filter((p) => now.getTime() - new Date(p.date).getTime() <= 28 * DAY);
    const before = history.filter((p) => now.getTime() - new Date(p.date).getTime() > 28 * DAY);
    if (recent.length === 0 || before.length === 0) continue;
    const change = Math.max(...recent.map((p) => p.e1rm)) - Math.max(...before.map((p) => p.e1rm));
    if (change > 0) gains.push({ name: n, change });
  }
  gains.sort((a, b) => b.change - a.change);

  const month = sessions.filter((s) => s.status === 'completed' && now.getTime() - new Date(s.date).getTime() <= 28 * DAY);
  const trained = new Set(month.flatMap((s) => s.exercises.flatMap((e) => anchorByName(e.name)?.muscles ?? [])));
  const week = weeklyMuscleSets(sessions, now);
  const dayOfWeek = (now.getDay() + 6) % 7;
  const under =
    dayOfWeek >= 3
      ? MUSCLES.filter((m) => trained.has(m) && week[m] < WEEKLY_SET_TARGET[0]).map((m) => ({ muscle: m, sets: week[m] }))
      : [];

  return { plateaus, gains: gains.slice(0, 3), under };
}

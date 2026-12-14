import { e1rm, isPR, working } from './coach';
import { anchorByName } from './catalog';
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
  const from = weekStart(now).getTime();
  const counts = Object.fromEntries(MUSCLES.map((m) => [m, 0])) as Record<Muscle, number>;
  for (const s of done(sessions)) {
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

export type LiftPoint = { date: string; best: LoggedSet; e1rm: number };

export function liftHistory(sessions: Session[], anchorName: string): LiftPoint[] {
  const points: LiftPoint[] = [];
  for (const s of [...done(sessions)].reverse()) {
    const sets = s.exercises.filter((e) => sameLift(e.name, anchorName)).flatMap((e) => working(e.sets));
    const loaded = sets.filter((x) => x.weightLb > 0);
    if (loaded.length === 0) continue;
    const best = loaded.reduce((a, b) => (e1rm(b) > e1rm(a) ? b : a));
    points.push({ date: s.date, best, e1rm: Math.round(e1rm(best)) });
  }
  return points;
}

export type LiftRecord = { anchor: Anchor; best: LoggedSet; e1rm: number; heaviest: number; date: string; sessions: number };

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
      heaviest: Math.max(...history.map((h) => h.best.weightLb)),
      date: top.date,
      sessions: history.length,
    });
  }
  return out;
}

export function durationMinutes(s: Session) {
  if (!s.finishedAt) return null;
  return Math.max(1, Math.round((new Date(s.finishedAt).getTime() - new Date(s.date).getTime()) / 60000));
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

function scoreAt(sessions: Session[], cutoff: number) {
  let total = 0;
  for (const a of MAIN_LIFTS) {
    let best = 0;
    for (const s of done(sessions)) {
      if (new Date(s.date).getTime() > cutoff) continue;
      for (const e of s.exercises) {
        if (!sameLift(e.name, a.name)) continue;
        for (const set of working(e.sets)) if (set.weightLb > 0) best = Math.max(best, e1rm(set));
      }
    }
    total += best;
  }
  return Math.round(total);
}

export function strengthScore(sessions: Session[], now = new Date()) {
  const score = scoreAt(sessions, now.getTime());
  const before = scoreAt(sessions, now.getTime() - 28 * 86400000);
  return { score, change: before > 0 ? score - before : 0, lifts: MAIN_LIFTS.map((a) => a.name) };
}

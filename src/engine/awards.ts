import { e1rm, working } from './coach';
import { anchorFor, done, liftHistory, MUSCLES, weekStart, weeklyMuscleSets, workoutsThisWeek, WEEKLY_SET_TARGET } from './stats';
import type { Session } from './types';

const DAY = 86400000;

export function rings(sessions: Session[], daysPerWeek: number, now = new Date()) {
  const from = weekStart(now).getTime();
  const workouts = workoutsThisWeek(sessions, now);

  const week = weeklyMuscleSets(sessions, now);
  const recent = done(sessions).filter((s) => now.getTime() - new Date(s.date).getTime() <= 28 * DAY);
  const trained = new Set(recent.flatMap((s) => s.exercises.flatMap((e) => (working(e.sets).length > 0 ? (anchorFor(e.name)?.muscles ?? []) : []))));
  const onTarget = MUSCLES.filter((m) => week[m] >= WEEKLY_SET_TARGET[0]).length;
  const muscleGoal = Math.max(1, trained.size);

  const thisWeekSets = done(sessions)
    .filter((s) => new Date(s.date).getTime() >= from)
    .reduce((n, s) => n + s.exercises.reduce((m, e) => m + working(e.sets).length, 0), 0);
  const prior: number[] = [];
  for (let w = 1; w <= 4; w++) {
    const start = from - w * 7 * DAY;
    const end = start + 7 * DAY;
    const sets = done(sessions)
      .filter((s) => {
        const t = new Date(s.date).getTime();
        return t >= start && t < end;
      })
      .reduce((n, s) => n + s.exercises.reduce((m, e) => m + working(e.sets).length, 0), 0);
    if (sets > 0) prior.push(sets);
  }
  const setGoal = prior.length ? Math.round(prior.reduce((a, b) => a + b, 0) / prior.length) : daysPerWeek * 15;

  return {
    workouts: { value: workouts, goal: daysPerWeek },
    muscles: { value: onTarget, goal: muscleGoal },
    sets: { value: thisWeekSets, goal: setGoal, fromHistory: prior.length > 0 },
  };
}

export function longestStreak(sessions: Session[]) {
  const weeks = [...new Set(done(sessions).map((s) => weekStart(new Date(s.date)).getTime()))].sort((a, b) => a - b);
  let best = 0;
  let run = 0;
  let last = -Infinity;
  for (const w of weeks) {
    run = Math.round((w - last) / (7 * DAY)) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    last = w;
  }
  return best;
}

export function prCount(sessions: Session[]) {
  const names = [...new Set(done(sessions).flatMap((s) => s.exercises.map((e) => e.name)))];
  let count = 0;
  for (const n of names) {
    let best = 0;
    liftHistory(sessions, n).forEach((p, i) => {
      if (i > 0 && p.e1rm > best) count += 1;
      best = Math.max(best, p.e1rm);
    });
  }
  return count;
}

function bestE1rm(sessions: Session[], name: string) {
  let best = 0;
  for (const s of done(sessions)) for (const e of s.exercises) if (e.name === name) for (const set of working(e.sets)) best = Math.max(best, e1rm(set));
  return best;
}

function perfectWeek(sessions: Session[], daysPerWeek: number) {
  const counts = new Map<number, number>();
  for (const s of done(sessions)) {
    const w = weekStart(new Date(s.date)).getTime();
    counts.set(w, (counts.get(w) ?? 0) + 1);
  }
  return [...counts.values()].some((n) => n >= daysPerWeek);
}

export type Award = { id: string; title: string; detail: string; earned: boolean; kind: 'workouts' | 'streak' | 'pr' | 'week' | 'club' };

export function awards(sessions: Session[], daysPerWeek: number): Award[] {
  const total = done(sessions).length;
  const streak = longestStreak(sessions);
  const prs = prCount(sessions);
  const big3 = bestE1rm(sessions, 'Back Squat') + bestE1rm(sessions, 'Bench Press') + bestE1rm(sessions, 'Deadlift');
  const list: Award[] = [
    ...[1, 10, 25, 50, 100].map((n) => ({
      id: `w${n}`,
      title: n === 1 ? 'First Workout' : `${n} Workouts`,
      detail: total >= n ? 'Earned' : `${total}/${n}`,
      earned: total >= n,
      kind: 'workouts' as const,
    })),
    ...[4, 8, 12].map((n) => ({
      id: `s${n}`,
      title: `${n}-Week Streak`,
      detail: streak >= n ? 'Earned' : `Best ${streak}/${n}`,
      earned: streak >= n,
      kind: 'streak' as const,
    })),
    ...[1, 10, 50].map((n) => ({
      id: `p${n}`,
      title: n === 1 ? 'First PR' : `${n} PRs`,
      detail: prs >= n ? 'Earned' : `${prs}/${n}`,
      earned: prs >= n,
      kind: 'pr' as const,
    })),
    { id: 'perfect', title: 'Perfect Week', detail: `${daysPerWeek} workouts in a week`, earned: perfectWeek(sessions, daysPerWeek), kind: 'week' },
    { id: 'club', title: '1,000 lb Club', detail: 'Squat + bench + deadlift est. max', earned: big3 >= 1000, kind: 'club' },
  ];
  return list.sort((a, b) => Number(b.earned) - Number(a.earned));
}

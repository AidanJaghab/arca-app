import { describe, expect, test } from '@jest/globals';

import { awards, longestStreak, prCount, rings } from '../awards';
import type { LoggedSet, Session } from '../types';

const set = (weightLb: number, reps: number, at: string): LoggedSet => ({ weightLb, reps, loggedAt: at });
const s = (date: string, ex: Record<string, [number, number][]>): Session => ({
  id: date,
  date,
  dayType: 'legs',
  emphasis: 'heavy',
  status: 'completed',
  exercises: Object.entries(ex).map(([name, sets]) => ({ name, sets: sets.map(([w, r], i) => set(w, r, `${date.slice(0, 10)}T15:${10 + i}:00Z`)) })),
});

describe('streaks and PRs', () => {
  test('longest run of consecutive training weeks', () => {
    const list = [s('2026-10-05T15:00:00Z', {}), s('2026-10-13T15:00:00Z', {}), s('2026-10-20T15:00:00Z', {}), s('2026-11-10T15:00:00Z', {}), s('2026-11-17T15:00:00Z', {})];
    expect(longestStreak(list)).toBe(3);
  });

  test('counts each new best after the first session', () => {
    const list = [s('2026-11-01T15:00:00Z', { Deadlift: [[300, 5]] }), s('2026-11-08T15:00:00Z', { Deadlift: [[310, 5]] }), s('2026-11-15T15:00:00Z', { Deadlift: [[305, 5]] }), s('2026-11-22T15:00:00Z', { Deadlift: [[320, 5]] })];
    expect(prCount(list)).toBe(2);
  });
});

describe('awards', () => {
  test('first workout and 1,000 lb club', () => {
    const list = [s('2026-11-01T15:00:00Z', { 'Back Squat': [[315, 3]], 'Bench Press': [[225, 3]], Deadlift: [[405, 3]] })];
    const a = awards(list, 4);
    expect(a.find((x) => x.id === 'w1')?.earned).toBe(true);
    expect(a.find((x) => x.id === 'club')?.earned).toBe(true);
    expect(a.find((x) => x.id === 'w10')?.detail).toBe('1/10');
    expect(a[0].earned).toBe(true);
  });
});

describe('rings', () => {
  test('workouts against your weekly target, sets against your own average', () => {
    const now = new Date('2026-12-10T12:00:00');
    const list = [
      s('2026-12-08T15:00:00', { 'Back Squat': [[225, 5], [225, 5], [225, 5]] }),
      s('2026-12-01T15:00:00', { 'Back Squat': [[225, 5], [225, 5], [225, 5], [225, 5], [225, 5], [225, 5]] }),
    ];
    const r = rings(list, 4, now);
    expect(r.workouts).toEqual({ value: 1, goal: 4 });
    expect(r.sets).toEqual({ value: 3, goal: 6, fromHistory: true });
  });
});

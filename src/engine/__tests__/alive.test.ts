import { describe, expect, test } from '@jest/globals';

import { planSession } from '../coach';
import { sessionProgress } from '../flow';
import { sessionSummary, weekDays } from '../stats';
import type { LoggedSet, Session } from '../types';

const set = (weightLb: number, reps: number, loggedAt: string, type?: 'warmup'): LoggedSet => ({ weightLb, reps, loggedAt, type });

const session = (date: string, exercises: Record<string, LoggedSet[]>, extra: Partial<Session> = {}): Session => ({
  id: date,
  date,
  dayType: 'pull_1',
  emphasis: 'heavy',
  status: 'completed',
  exercises: Object.entries(exercises).map(([name, sets]) => ({ name, sets })),
  ...extra,
});

describe('workout summary', () => {
  const old = session('2026-12-01T15:00:00Z', { Deadlift: [set(225, 5, '2026-12-01T15:10:00Z')] });
  const today = session(
    '2026-12-08T15:00:00Z',
    {
      Deadlift: [set(135, 5, '2026-12-08T15:05:00Z', 'warmup'), set(245, 5, '2026-12-08T15:10:00Z'), set(235, 5, '2026-12-08T15:15:00Z')],
      'Pull-up': [set(0, 10, '2026-12-08T15:30:00Z')],
    },
    { finishedAt: '2026-12-08T15:52:00Z' },
  );

  test('counts working sets, volume and minutes, skipping warm-ups', () => {
    const s = sessionSummary(today, [old, today]);
    expect(s.sets).toBe(3);
    expect(s.volumeLb).toBe(245 * 5 + 235 * 5);
    expect(s.minutes).toBe(52);
    expect(s.exercises).toBe(2);
  });

  test('lists one PR per lift, the best set', () => {
    const s = sessionSummary(today, [old, today]);
    expect(s.prs).toEqual([{ name: 'Deadlift', set: today.exercises[0].sets[1] }]);
  });

  test('first time on a lift is not a PR', () => {
    expect(sessionSummary(old, [old]).prs).toEqual([]);
  });
});

describe('week strip', () => {
  test('marks the days trained this week, Monday first', () => {
    const days = weekDays(
      [session('2026-12-07T15:00:00', {}), session('2026-12-09T15:00:00', {}), session('2026-12-04T15:00:00', {}), session('2026-12-10T15:00:00', {}, { status: 'in_progress' })],
      new Date('2026-12-10T12:00:00'),
    );
    expect(days).toEqual([true, false, true, false, false, false, false]);
  });
});

describe('workout progress', () => {
  test('counts logged sets against the plan', () => {
    const open = session('2026-12-08T15:00:00Z', { Deadlift: [set(225, 5, '2026-12-08T15:10:00Z')] }, { status: 'in_progress' });
    const plan = planSession(open, [open], []);
    const p = sessionProgress(plan, open);
    expect(p.done).toBe(1);
    expect(p.total).toBeGreaterThan(1);
    expect(p.fraction).toBeCloseTo(1 / p.total);
  });
});

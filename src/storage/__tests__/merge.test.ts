import { describe, expect, test } from '@jest/globals';

import type { Session } from '@/engine/types';

import { mergeSessions } from '../merge';

const s = (id: string, date: string, updatedAt?: string, reps = 5): Session => ({
  id,
  date,
  updatedAt,
  dayType: 'push',
  emphasis: 'heavy',
  status: 'completed',
  exercises: [{ name: 'Dip', sets: [{ weightLb: 0, reps, loggedAt: date }] }],
});

describe('mergeSessions', () => {
  test('keeps workouts from both sides', () => {
    const { merged, toPush } = mergeSessions([s('a', '2026-12-01')], [s('b', '2026-12-02')]);
    expect(merged.map((x) => x.id)).toEqual(['b', 'a']);
    expect(toPush.map((x) => x.id)).toEqual(['a']);
  });

  test('newer local edit wins and is pushed', () => {
    const local = s('a', '2026-12-01', '2026-12-03T10:00:00Z', 8);
    const remote = s('a', '2026-12-01', '2026-12-02T10:00:00Z', 5);
    const { merged, toPush } = mergeSessions([local], [remote]);
    expect(merged[0].exercises[0].sets[0].reps).toBe(8);
    expect(toPush).toHaveLength(1);
  });

  test('newer remote edit wins and nothing is pushed', () => {
    const local = s('a', '2026-12-01', '2026-12-02T10:00:00Z', 5);
    const remote = s('a', '2026-12-01', '2026-12-03T10:00:00Z', 8);
    const { merged, toPush } = mergeSessions([local], [remote]);
    expect(merged[0].exercises[0].sets[0].reps).toBe(8);
    expect(toPush).toHaveLength(0);
  });
});

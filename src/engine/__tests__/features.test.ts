import { afterEach, describe, expect, test } from '@jest/globals';

import { isPR, platesPerSide, prescribeAnchor, warmupRamp } from '../coach';
import { setsLogged } from '../flow';
import { setText, targetLine } from '../format';
import { LIBRARY } from '../library';
import { parseMessage } from '../parse';
import { ALL_ANCHORS, TEMPLATES } from '../program';
import { durationMinutes, liftHistory, personalRecords, toCSV, weekStreak, weeklyMuscleSets, workoutsThisWeek } from '../stats';
import type { LoggedSet, Session } from '../types';
import { setUnit, toLb } from '../units';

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

afterEach(() => setUnit('lb'));

describe('warm-up sets', () => {
  test('parse with a w prefix', () => {
    expect(parseMessage('w 135x5')).toMatchObject({ kind: 'log', weightLb: 135, reps: 5, warmup: true });
    expect(parseMessage('warmup 95 x 8')).toMatchObject({ kind: 'log', warmup: true });
    expect(parseMessage('warmup')).toEqual({ kind: 'warmup' });
  });

  test('do not count toward sets or progression', () => {
    const s = session('2026-12-01T10:00:00Z', {
      Deadlift: [set(135, 5, 'a', 'warmup'), set(245, 5, 'b'), set(245, 5, 'c'), set(245, 5, 'd')],
    });
    expect(setsLogged(s, 'Deadlift')).toBe(3);
    expect(prescribeAnchor(TEMPLATES.pull_1[0], 'heavy', [s]).loadLb).toBe(255);
  });

  test('are never PRs', () => {
    const past = session('2026-12-01T10:00:00Z', { Deadlift: [set(225, 5, '2026-12-01T10:00:00Z')] });
    expect(isPR([past], 'Deadlift', set(300, 5, '2026-12-05T10:00:00Z', 'warmup'))).toBe(false);
  });

  test('ramp climbs to the working weight', () => {
    expect(warmupRamp(225, true).map((r) => r.weightLb)).toEqual([45, 90, 135, 170, 190]);
    expect(warmupRamp(60, false).map((r) => r.weightLb)).toEqual([30, 45]);
  });

  test('show in set text', () => {
    expect(setText(set(135, 5, 'a', 'warmup'))).toBe('Warm-up 135 x 5');
  });
});

describe('kg', () => {
  test('displays loads in kg rounded to 2.5', () => {
    setUnit('kg');
    const p = prescribeAnchor(TEMPLATES.pull_1[0], 'heavy', [session('2026-12-01T10:00:00Z', { Deadlift: [set(225, 5, 'a'), set(225, 5, 'b'), set(225, 5, 'c')] })]);
    expect(targetLine(p)).toBe('3 x 3-5 at 107.5 kg');
    expect(Math.round(toLb(100))).toBe(220);
  });

  test('uses kg plates and a 20 kg bar', () => {
    setUnit('kg');
    expect(platesPerSide(100)?.plates).toEqual([25, 15]);
  });
});

describe('bodyweight', () => {
  test.each(['weigh 182', 'bodyweight 182.5', 'i weigh 182 lbs'])('%s', (text) => {
    expect(parseMessage(text).kind).toBe('bodyweight');
  });
  test('bw x 8 is still a set', () => expect(parseMessage('bw x 8').kind).toBe('log'));
});

describe('stats', () => {
  const now = new Date('2026-12-16T12:00:00');
  const mon = session('2026-12-14T15:00:00', { Deadlift: [set(225, 5, 'a'), set(235, 5, 'b')], 'Pull-Up': [set(0, 8, 'c')] }, { finishedAt: '2026-12-14T15:52:00' });
  const lastWeek = session('2026-12-08T15:00:00', { Deadlift: [set(215, 5, 'd')] });
  const old = session('2026-11-20T15:00:00', { Deadlift: [set(205, 5, 'e')] });
  const all = [mon, lastWeek, old];

  test('weekly sets per muscle count working sets this week', () => {
    const counts = weeklyMuscleSets(all, now);
    expect(counts.hamstrings).toBe(2);
    expect(counts.biceps).toBe(1);
    expect(counts.chest).toBe(0);
  });

  test('workouts this week and streak', () => {
    expect(workoutsThisWeek(all, now)).toBe(1);
    expect(weekStreak(all, now)).toBe(2);
  });

  test('lift history keeps the best set per workout, oldest first', () => {
    expect(liftHistory(all, 'Deadlift').map((p) => p.best.weightLb)).toEqual([205, 215, 235]);
  });

  test('records list the best lift', () => {
    const dl = personalRecords(all).find((r) => r.anchor.name === 'Deadlift');
    expect(dl?.best.weightLb).toBe(235);
    expect(dl?.sessions).toBe(3);
  });

  test('duration in minutes', () => expect(durationMinutes(mon)).toBe(52));

  test('csv export has a header and one row per set', () => {
    const csv = toCSV(all).split('\n');
    expect(csv[0]).toContain('Exercise');
    expect(csv).toHaveLength(6);
  });
});

test('every exercise has cues and swaps', () => {
  for (const a of ALL_ANCHORS) {
    expect(LIBRARY[a.name]?.cues.length).toBeGreaterThan(0);
    expect(LIBRARY[a.name]?.swaps.length).toBeGreaterThan(0);
  }
});

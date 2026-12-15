import { describe, expect, test } from '@jest/globals';

import { parseMessage } from '../parse';
import { consistency, liftSeries, muscleSeries, prsSince, weeklyVolume } from '../series';
import type { LoggedSet, Session } from '../types';

const set = (weightLb: number, reps: number, at: string): LoggedSet => ({ weightLb, reps, loggedAt: at });
const s = (date: string, name: string, w: number, reps = 5): Session => ({
  id: date,
  date,
  dayType: 'push',
  emphasis: 'heavy',
  status: 'completed',
  exercises: [{ name, sets: [set(w, reps, `${date.slice(0, 10)}T15:10:00Z`), set(w, reps, `${date.slice(0, 10)}T15:14:00Z`)] }],
});

describe('chat commands', () => {
  test('charts', () => {
    expect(parseMessage('show my bench')).toEqual({ kind: 'chart', spec: { kind: 'lift', name: 'Bench Press' } });
    expect(parseMessage("how's my back volume")).toEqual({ kind: 'chart', spec: { kind: 'muscle', muscle: 'back' } });
    expect(parseMessage('PRs this month')).toEqual({ kind: 'chart', spec: { kind: 'prs', days: 30 } });
    expect(parseMessage('show my bodyweight')).toEqual({ kind: 'chart', spec: { kind: 'bodyweight' } });
    expect(parseMessage('show my progress')).toEqual({ kind: 'chart', spec: { kind: 'volume' } });
    expect(parseMessage('show my lat pulldown')).toEqual({ kind: 'chart', spec: { kind: 'lift', name: 'Lat Pulldown' } });
  });

  test('exercise lists', () => {
    expect(parseMessage('show my exercises')).toEqual({ kind: 'exercises', mine: true, muscle: undefined, equipment: undefined });
    expect(parseMessage('back exercises')).toMatchObject({ kind: 'exercises', muscle: 'back', mine: false });
    expect(parseMessage('cable shoulder exercises')).toMatchObject({ kind: 'exercises', muscle: 'shoulders', equipment: 'cable' });
    expect(parseMessage('find lunges')).toMatchObject({ kind: 'exercises', query: 'lunges' });
    expect(parseMessage('add an exercise')).toEqual({ kind: 'add_prompt' });
  });

  test('history', () => {
    expect(parseMessage('what did I do last pull day')).toEqual({ kind: 'history', dayTypes: ['pull_1', 'pull_2'] });
    expect(parseMessage('show last push')).toEqual({ kind: 'history', dayTypes: ['push'] });
    expect(parseMessage('what did i do last workout')).toEqual({ kind: 'history', dayTypes: undefined });
  });

  test('does not steal normal messages', () => {
    expect(parseMessage('my shoulder hurts').kind).toBe('injury');
    expect(parseMessage('225x5').kind).toBe('log');
    expect(parseMessage('hack squat 180x10').kind).toBe('log');
    expect(parseMessage('pull 2').kind).toBe('start');
    expect(parseMessage("what's today?").kind).toBe('suggest');
  });
});

describe('series', () => {
  const list = [s('2026-11-02T15:00:00Z', 'Bench Press', 205), s('2026-11-16T15:00:00Z', 'Bench Press', 215), s('2026-12-07T15:00:00Z', 'Bench Press', 225)];
  const now = new Date('2026-12-10T12:00:00Z');

  test('lift series is estimated max over time', () => {
    const series = liftSeries(list, 'Bench Press');
    expect(series.unit).toBe('lb');
    expect(series.points.map((p) => p.value)).toEqual([239, 251, 263]);
  });

  test('PRs in a window', () => {
    expect(prsSince(list, 30, now).map((p) => p.date)).toEqual(['2026-12-07T15:00:00Z', '2026-11-16T15:00:00Z']);
    expect(prsSince(list, 7, now)).toHaveLength(1);
  });

  test('weekly volume and muscle series line up by week', () => {
    const v = weeklyVolume(list, 6, now);
    expect(v).toHaveLength(6);
    expect(v.at(-1)?.value).toBe(2);
    expect(muscleSeries(list, 'chest', 6, now).at(-1)?.value).toBe(2);
  });

  test('consistency grid has 7 days per week', () => {
    const grid = consistency(list, 4, now);
    expect(grid).toHaveLength(4);
    expect(grid.every((w) => w.length === 7)).toBe(true);
    expect(grid.flat().filter((d) => d.sets > 0)).toHaveLength(2);
  });
});

describe('consistency across daylight saving', () => {
  test('finds workouts before the clocks changed', () => {
    const list = [s('2026-10-20T15:00:00Z', 'Bench Press', 205), s('2026-12-07T15:00:00Z', 'Bench Press', 225)];
    const grid = consistency(list, 18, new Date('2026-12-14T20:00:00Z'));
    expect(grid.flat().filter((d) => d.sets > 0)).toHaveLength(2);
  });
});

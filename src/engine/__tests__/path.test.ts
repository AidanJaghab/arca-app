import { describe, expect, test } from '@jest/globals';
import { headlineLift } from '../series';

import { intensity, mapData, muscleBreakdown, muscleForSlug, muscleHeadline, pathHeadline, trainedMuscles, trainingPath } from '../path';
import { MUSCLES } from '../stats';
import type { LoggedSet, Muscle, Session } from '../types';

const set = (at: string): LoggedSet => ({ weightLb: 100, reps: 8, loggedAt: at });
const day = (y: number, m: number, d: number, sets: number, name = 'Barbell Row'): Session => {
  const date = new Date(y, m - 1, d, 18, 0, 0).toISOString();
  return { id: date, date, dayType: 'pull_2', emphasis: 'heavy', status: 'completed', exercises: [{ name, sets: Array.from({ length: sets }, () => set(date)) }] };
};
const empty = () => Object.fromEntries(MUSCLES.map((m) => [m, 0])) as Record<Muscle, number>;

describe('training path', () => {
  const thu = new Date(2026, 11, 17, 20, 0, 0);

  test('needs two prior weeks before drawing a band', () => {
    const p = trainingPath([day(2026, 12, 8, 10), day(2026, 12, 15, 6)], thu);
    expect(p.ready).toBe(false);
    if (!p.ready) {
      expect(p.weeksNeeded).toBe(1);
      expect(p.current).toEqual([0, 6, 6, 6]);
    }
    expect(pathHeadline(p).title).toBe('Building your path');
  });

  test('band is your usual pace by weekday, plus or minus 20 percent', () => {
    const history = [day(2026, 12, 1, 10), day(2026, 12, 3, 10), day(2026, 12, 8, 10), day(2026, 12, 10, 10)];
    const p = trainingPath([...history, day(2026, 12, 15, 10), day(2026, 12, 17, 10)], thu);
    expect(p.ready).toBe(true);
    if (!p.ready) return;
    expect(p.today).toBe(3);
    expect(p.usual).toEqual([0, 10, 10, 20, 20, 20, 20]);
    expect(p.low[6]).toBeCloseTo(16);
    expect(p.high[6]).toBeCloseTo(24);
    expect(p.current).toEqual([0, 10, 10, 20]);
    expect(p.status).toBe('on_track');
    expect(p.setsToPath).toBe(0);
  });

  test('behind your pace says how many sets bring you back', () => {
    const history = [day(2026, 12, 1, 10), day(2026, 12, 3, 10), day(2026, 12, 8, 10), day(2026, 12, 10, 10)];
    const p = trainingPath([...history, day(2026, 12, 15, 6)], thu);
    if (!p.ready) throw new Error('not ready');
    expect(p.status).toBe('behind');
    expect(p.setsToPath).toBe(10);
    expect(pathHeadline(p).detail).toBe('About 10 more sets this week keeps you in your path.');
  });

  test('projection follows your usual pattern from today', () => {
    const history = [day(2026, 12, 1, 10), day(2026, 12, 5, 10), day(2026, 12, 8, 10), day(2026, 12, 12, 10)];
    const p = trainingPath([...history, day(2026, 12, 15, 12)], thu);
    if (!p.ready) throw new Error('not ready');
    expect(p.projection).toEqual([12, 12, 22, 22]);
  });
});

describe('muscle map', () => {
  test('intensity steps match the legend', () => {
    expect([0, 1, 5, 6, 9, 10, 25].map(intensity)).toEqual([0, 1, 1, 2, 2, 3, 3]);
  });

  test('core lights abs and obliques, untrained muscles stay grey', () => {
    const week = { ...empty(), core: 4, back: 12 };
    expect(mapData(week)).toEqual([
      { slug: 'upper-back', intensity: 3 },
      { slug: 'abs', intensity: 1 },
      { slug: 'obliques', intensity: 1 },
    ]);
    expect(muscleForSlug('obliques')).toBe('core');
    expect(muscleForSlug('head')).toBeNull();
  });

  test('headline names the best covered and the furthest behind of muscles you train', () => {
    const trained = trainedMuscles([day(2026, 12, 1, 3), day(2026, 12, 2, 3, 'Bench Press')]);
    expect(trained.has('back')).toBe(true);
    expect(trained.has('chest')).toBe(true);
    expect(trained.has('calves')).toBe(false);
    const week = { ...empty(), back: 14, biceps: 12, chest: 0, triceps: 3, shoulders: 3 };
    expect(muscleHeadline(week, trained)).toBe('Back is covered. Chest is due.');
    expect(muscleHeadline(empty(), new Set())).toBe('Log a workout to light up the map.');
  });
});

describe('muscle breakdown', () => {
  test('lists this week’s exercises that hit a muscle, most sets first', () => {
    const now = new Date(2026, 11, 17, 20);
    const list = [day(2026, 12, 15, 4), day(2026, 12, 16, 2, 'Lat Pulldown'), day(2026, 12, 16, 3, 'Bench Press'), day(2026, 12, 1, 5)];
    expect(muscleBreakdown(list, 'back', now)).toEqual([
      { name: 'Barbell Row', sets: 4 },
      { name: 'Lat Pulldown', sets: 2 },
    ]);
  });
});

describe('headline lift', () => {
  test('most logged weighted lift, best estimate, change against 30 days ago', () => {
    const at = (d: string, w: number, r: number, name = 'Bench Press'): Session => ({
      id: d + name,
      date: d,
      dayType: 'push',
      emphasis: 'heavy',
      status: 'completed',
      exercises: [{ name, sets: [{ weightLb: w, reps: r, loggedAt: d }] }],
    });
    const list = [at('2026-10-20T15:00:00Z', 200, 5), at('2026-11-30T15:00:00Z', 205, 5), at('2026-12-10T15:00:00Z', 215, 5), at('2026-12-10T15:00:00Z', 300, 5, 'Back Squat')];
    const h = headlineLift(list, new Date('2026-12-14T15:00:00Z'));
    expect(h?.name).toBe('Bench Press');
    expect(h?.value).toBeGreaterThan(240);
    expect(h?.change).toBeGreaterThan(0);
    expect(headlineLift([])).toBeNull();
  });
});

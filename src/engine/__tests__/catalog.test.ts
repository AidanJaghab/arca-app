import { describe, expect, test } from '@jest/globals';

import { alternatives, CATALOG, exerciseInText, findExercise, searchExercises, splitSwap, toAnchor } from '../catalog';
import { planSession } from '../coach';
import { parseMessage } from '../parse';
import { ALL_ANCHORS } from '../program';
import { liftHistory, weeklyMuscleSets } from '../stats';
import type { LoggedSet, Session } from '../types';

const set = (weightLb: number, reps: number, loggedAt: string): LoggedSet => ({ weightLb, reps, loggedAt });

const session = (date: string, exercises: Record<string, LoggedSet[]>, extra: Partial<Session> = {}): Session => ({
  id: date,
  date,
  dayType: 'legs',
  emphasis: 'heavy',
  status: 'completed',
  exercises: Object.entries(exercises).map(([name, sets]) => ({ name, sets })),
  ...extra,
});

describe('catalog', () => {
  test('is large and every row parsed cleanly', () => {
    expect(CATALOG.length).toBeGreaterThan(250);
    for (const e of CATALOG) {
      expect(e.equipment).toBeDefined();
      expect(e.muscles.every(Boolean)).toBe(true);
      expect(e.areas.every(Boolean)).toBe(true);
    }
  });

  test('names are unique', () => {
    const names = CATALOG.map((e) => e.name.toLowerCase());
    expect(new Set(names).size).toBe(names.length);
  });

  test('covers every equipment type', () => {
    const kinds = new Set(CATALOG.map((e) => e.equipment));
    for (const k of ['barbell', 'dumbbell', 'machine', 'plate_loaded', 'cable', 'smith', 'bodyweight', 'kettlebell', 'band', 'ez_bar', 'trap_bar', 'landmine']) {
      expect(kinds.has(k as never)).toBe(true);
    }
  });

  test('includes every program lift, and keeps its program settings', () => {
    for (const a of ALL_ANCHORS) {
      const e = findExercise(a.name);
      expect(e).not.toBeNull();
      expect(toAnchor(e!)).toBe(a);
    }
  });
});

describe('finding exercises in text', () => {
  test('longest name wins', () => {
    expect(exerciseInText('hammer curl 40x10')?.name).toBe('Hammer Curl');
    expect(exerciseInText('curl 30x12')?.name).toBe('Curl');
    expect(exerciseInText('romanian deadlift 185x8')?.name).toBe('Romanian Deadlift');
    expect(exerciseInText('deadlift 315x5')?.name).toBe('Deadlift');
    expect(exerciseInText('seated leg curl 90x12')?.name).toBe('Seated Leg Curl');
  });

  test('aliases work', () => {
    expect(exerciseInText('rdl 185x8')?.name).toBe('Romanian Deadlift');
    expect(exerciseInText('hex bar deadlift')?.name).toBe('Trap Bar Deadlift');
    expect(exerciseInText('pec deck 120x12')?.name).toBe('Pec Deck');
    expect(exerciseInText('hammer strength row')?.name).toBe('Plate Loaded Row');
    expect(exerciseInText('pullups')?.name).toBe('Pull-Up');
  });

  test('plain set text has no exercise', () => {
    expect(exerciseInText('225x5 2 left')).toBeNull();
  });

  test('search filters by muscle and equipment', () => {
    const cable = searchExercises('', { muscle: 'shoulders', equipment: 'cable' });
    expect(cable.length).toBeGreaterThan(2);
    expect(cable.every((e) => e.equipment === 'cable' && e.muscles.includes('shoulders'))).toBe(true);
    expect(searchExercises('hack').map((e) => e.name)).toContain('Hack Squat');
  });
});

describe('swaps', () => {
  test('alternatives share the movement and lead with different equipment', () => {
    const alts = alternatives('Lat Pulldown');
    expect(alts.length).toBeGreaterThan(2);
    expect(alts.every((e) => e.pattern === 'vertical_pull')).toBe(true);
    expect(alts[0].equipment).not.toBe('machine');
  });

  test('parses swap commands', () => {
    expect(parseMessage('swap to leg press')).toEqual({ kind: 'swap', rest: 'to leg press' });
    expect(parseMessage('swap')).toEqual({ kind: 'swap', rest: '' });
  });

  test('splits on the right "to" even when names contain one', () => {
    expect(splitSwap('to leg press', ['Back Squat'])).toEqual({ from: '', to: 'leg press' });
    expect(splitSwap('low to high cable fly for pec deck', ['Low to High Cable Fly'])).toEqual({ from: 'low to high cable fly', to: 'pec deck' });
    expect(splitSwap('low to high cable fly', ['Low to High Cable Fly'])).toEqual({ from: 'low to high cable fly', to: '' });
  });
});

describe('planning with any exercise', () => {
  const open = (extra: Partial<Session>) => session('2026-12-10T15:00:00Z', {}, { status: 'in_progress', ...extra });

  test('an added exercise with no history starts at calibration, never a borrowed weight', () => {
    const past = session('2026-12-01T15:00:00Z', { 'Back Squat': [set(275, 5, '2026-12-01T15:10:00Z')] });
    const today = open({ extras: ['Hack Squat'] });
    const hack = planSession(today, [past, today]).find((p) => p.anchor.name === 'Hack Squat');
    expect(hack).toBeDefined();
    expect(hack?.loadLb).toBeNull();
    expect(['calibration', 'no_history']).toContain(hack?.basis);
  });

  test('an added exercise uses its own history from any day', () => {
    const past = session('2026-12-01T15:00:00Z', { 'Hammer Curl': [set(40, 12, '2026-12-01T15:10:00Z'), set(40, 12, '2026-12-01T15:12:00Z'), set(40, 12, '2026-12-01T15:14:00Z')] }, { dayType: 'pull_2', emphasis: 'heavy' });
    const today = open({ extras: ['Hammer Curl'] });
    const p = planSession(today, [past, today]).find((x) => x.anchor.name === 'Hammer Curl');
    expect(p?.loadLb).not.toBeNull();
  });

  test('a swap replaces the program lift in place', () => {
    const today = open({ swaps: { 'Back Squat': 'Hack Squat' } });
    const names = planSession(today, [today]).map((p) => p.anchor.name);
    expect(names[0]).toBe('Hack Squat');
    expect(names).not.toContain('Back Squat');
  });

  test('sets already logged on a swapped lift stay in the plan', () => {
    const today = open({ swaps: { 'Back Squat': 'Hack Squat' }, exercises: [{ name: 'Back Squat', sets: [set(225, 5, '2026-12-10T15:05:00Z')] }] });
    expect(planSession(today, [today]).map((p) => p.anchor.name)).toContain('Back Squat');
  });
});

describe('history stays separate', () => {
  test('leg curls do not count as curls', () => {
    const s = session('2026-12-01T15:00:00Z', { 'Leg Curl': [set(100, 10, '2026-12-01T15:10:00Z')], 'Romanian Deadlift': [set(185, 8, '2026-12-01T15:20:00Z')] });
    expect(liftHistory([s], 'Curl')).toEqual([]);
    expect(liftHistory([s], 'Deadlift')).toEqual([]);
  });

  test('added exercises count toward weekly muscle sets', () => {
    const s = session('2026-12-08T15:00:00Z', { 'Hip Adduction': [set(100, 12, '2026-12-08T15:10:00Z')], 'Cable Crunch': [set(80, 12, '2026-12-08T15:20:00Z')] });
    const counts = weeklyMuscleSets([s], new Date('2026-12-10T12:00:00Z'));
    expect(counts.adductors).toBe(1);
    expect(counts.core).toBe(1);
  });
});

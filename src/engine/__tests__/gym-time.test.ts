import { describe, expect, test } from '@jest/globals';

import { availableSwap, GYM_PRESETS, hasEquipment } from '../catalog';
import { minutesLeft, planSession } from '../coach';
import { currentPrescription } from '../flow';
import { parseMessage } from '../parse';
import { insights, plateauFor, strengthScore } from '../stats';
import type { LoggedSet, Session } from '../types';

const set = (weightLb: number, reps: number, loggedAt: string): LoggedSet => ({ weightLb, reps, loggedAt });
const hotel = GYM_PRESETS.find((p) => p.label === 'Hotel gym')!.equipment;
const dumbbells = GYM_PRESETS.find((p) => p.label === 'Dumbbells only')!.equipment;

const open = (extra: Partial<Session> = {}): Session => ({
  id: 'today',
  date: '2026-12-10T15:00:00Z',
  dayType: 'legs',
  emphasis: 'heavy',
  status: 'in_progress',
  exercises: [],
  ...extra,
});

describe('gym equipment', () => {
  test('bodyweight is always available', () => {
    expect(hasEquipment('Pull-Up', [])).toBe(true);
    expect(hasEquipment('Back Squat', ['dumbbell'])).toBe(false);
    expect(hasEquipment('Back Squat', undefined)).toBe(true);
  });

  test('missing barbell swaps squats for something the gym has', () => {
    const plan = planSession(open({ equipment: dumbbells }), []);
    const first = plan[0];
    expect(first.autoSwap).toEqual({ from: 'Back Squat', missing: 'barbell' });
    expect(hasEquipment(first.anchor.name, dumbbells)).toBe(true);
    expect(first.anchor.muscles[0]).toBe('quads');
    expect(first.loadLb).toBeNull();
  });

  test('every lift in every program day has a swap at a hotel gym', () => {
    for (const day of ['push', 'pull_1', 'pull_2', 'shoulders', 'legs'] as const) {
      const plan = planSession(open({ dayType: day, equipment: hotel }), []);
      for (const p of plan) expect(hasEquipment(p.anchor.name, hotel)).toBe(true);
    }
  });

  test('prefers a swap you have history on', () => {
    const past: Session = { ...open({ id: 'past', status: 'completed', date: '2026-12-01T15:00:00Z' }), exercises: [{ name: 'Goblet Squat', sets: [set(70, 10, '2026-12-01T15:10:00Z')] }] };
    expect(availableSwap('Back Squat', dumbbells, ['Goblet Squat'])?.name).toBe('Goblet Squat');
    expect(planSession(open({ equipment: dumbbells }), [past])[0].anchor.name).toBe('Goblet Squat');
  });

  test('your own swap beats the automatic one', () => {
    const plan = planSession(open({ equipment: dumbbells, swaps: { 'Back Squat': 'Bulgarian Split Squat' } }), []);
    expect(plan[0].anchor.name).toBe('Bulgarian Split Squat');
    expect(plan[0].autoSwap).toBeUndefined();
  });
});

describe('time boxes', () => {
  const start = new Date('2026-12-10T15:00:00Z').getTime();

  test('parses how long you have', () => {
    expect(parseMessage('I only have 40 min')).toEqual({ kind: 'timebox', minutes: 40 });
    expect(parseMessage('got 30 minutes')).toEqual({ kind: 'timebox', minutes: 30 });
    expect(parseMessage('45 min')).toEqual({ kind: 'timebox', minutes: 45 });
    expect(parseMessage('i have an hour')).toEqual({ kind: 'timebox', minutes: 60 });
    expect(parseMessage('no time limit')).toEqual({ kind: 'timebox', minutes: null });
    expect(parseMessage('225x5')).toMatchObject({ kind: 'log' });
  });

  test('cuts isolation first and keeps the main lift whole', () => {
    const full = planSession(open(), [], [], start);
    const boxed = planSession(open({ timebox: { minutes: 25, from: '2026-12-10T15:00:00Z' } }), [], [], start);
    expect(minutesLeft(boxed, open())).toBeLessThan(minutesLeft(full, open()));
    const main = boxed.find((p) => p.anchor.role === 'primary');
    expect(main?.cut).toBeFalsy();
    expect(main?.sets).toBe(full.find((p) => p.anchor.role === 'primary')?.sets);
    const cutRoles = boxed.filter((p) => p.cut).map((p) => p.anchor.role);
    expect(cutRoles.length).toBeGreaterThan(0);
    const firstSecondaryCut = cutRoles.indexOf('secondary');
    if (firstSecondaryCut >= 0) expect(boxed.filter((p) => p.anchor.role === 'isolation').every((p) => p.cut)).toBe(true);
  });

  test('a generous box changes nothing', () => {
    const boxed = planSession(open({ timebox: { minutes: 180, from: '2026-12-10T15:00:00Z' } }), [], [], start);
    expect(boxed.some((p) => p.cut)).toBe(false);
  });

  test('never cuts a lift you already started', () => {
    const s = open({ timebox: { minutes: 10, from: '2026-12-10T15:00:00Z' }, exercises: [{ name: 'Calf', sets: [set(100, 15, '2026-12-10T15:05:00Z')] }] });
    expect(planSession(s, [], [], start).find((p) => p.anchor.name === 'Calf')?.cut).toBeFalsy();
  });

  test('cut lifts are skipped when picking what is next', () => {
    const s = open({ timebox: { minutes: 15, from: '2026-12-10T15:00:00Z' } });
    const plan = planSession(s, [], [], start);
    expect(currentPrescription(plan, s)?.cut).toBeFalsy();
  });
});


describe('plateaus', () => {
  const s = (date: string, w: number, reps = 5): Session => ({
    id: date,
    date,
    dayType: 'push',
    emphasis: 'heavy',
    status: 'completed',
    exercises: [{ name: 'Bench Press', sets: [set(w, reps, `${date.slice(0, 10)}T15:10:00Z`)] }],
  });

  test('flags a lift with no new best in 3 sessions over 3 weeks', () => {
    const history = [s('2026-11-01T15:00:00Z', 205), s('2026-11-10T15:00:00Z', 225), s('2026-11-18T15:00:00Z', 220), s('2026-11-26T15:00:00Z', 225, 4), s('2026-12-05T15:00:00Z', 215)];
    const p = plateauFor(history, 'Bench Press', new Date('2026-12-10T12:00:00Z'));
    expect(p).toMatchObject({ name: 'Bench Press', sessionsSince: 3 });
    expect(p?.best.weightLb).toBe(225);
  });

  test('a lift still going up is not a plateau', () => {
    const history = [s('2026-11-01T15:00:00Z', 205), s('2026-11-10T15:00:00Z', 210), s('2026-11-18T15:00:00Z', 215), s('2026-11-26T15:00:00Z', 220), s('2026-12-05T15:00:00Z', 225)];
    expect(plateauFor(history, 'Bench Press', new Date('2026-12-10T12:00:00Z'))).toBeNull();
  });

  test('a short stall is not a plateau yet', () => {
    const history = [s('2026-12-01T15:00:00Z', 225), s('2026-12-03T15:00:00Z', 220), s('2026-12-05T15:00:00Z', 220), s('2026-12-08T15:00:00Z', 215)];
    expect(plateauFor(history, 'Bench Press', new Date('2026-12-10T12:00:00Z'))).toBeNull();
  });

  test('insights list gains over the last 4 weeks', () => {
    const history = [s('2026-10-20T15:00:00Z', 200), s('2026-12-05T15:00:00Z', 215)];
    expect(insights(history, new Date('2026-12-10T12:00:00Z')).gains[0].name).toBe('Bench Press');
  });
});


describe('strength score change', () => {
  test('only counts lifts that had history 4 weeks ago', () => {
    const mk = (id: string, date: string, name: string, w: number): Session => ({
      id, date, dayType: 'legs', emphasis: 'heavy', status: 'completed',
      exercises: [{ name, sets: [set(w, 1, `${date.slice(0, 10)}T15:10:00Z`)] }],
    });
    const s = strengthScore(
      [mk('a', '2026-10-20T15:00:00Z', 'Deadlift', 300), mk('b', '2026-12-05T15:00:00Z', 'Deadlift', 330), mk('c', '2026-12-06T15:00:00Z', 'Back Squat', 300)],
      new Date('2026-12-10T12:00:00Z'),
    );
    expect(s.change).toBe(Math.round(30 * (1 + 1 / 30)));
  });
});

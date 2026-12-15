import { describe, expect, test } from '@jest/globals';

import { alternatives, exerciseMatch, findExercise, setCustomExercises } from '../catalog';
import { estMax } from '../coach';
import { setText } from '../format';
import { parseMessage } from '../parse';
import { durationMinutes, isIdle, liftHistory, personalRecords, weeklyMuscleSets } from '../stats';
import type { LoggedSet, Session } from '../types';
import { setBodyweight } from '../units';

const set = (weightLb: number, reps: number, loggedAt: string): LoggedSet => ({ weightLb, reps, loggedAt });

describe('swap options exist for every row', () => {
  test('chest supported row and t-bar row have alternatives', () => {
    expect(alternatives('Chest Supported Row').length).toBeGreaterThan(3);
    expect(alternatives('T-Bar Row').length).toBeGreaterThan(3);
  });
});

describe('variant names', () => {
  test('a descriptor before a known lift is reported as a variant', () => {
    expect(exerciseMatch('incline hammer curl 30x10')).toMatchObject({ exercise: { name: 'Hammer Curl' }, variant: ['incline'] });
    expect(exerciseMatch('seated t bar row')).toMatchObject({ exercise: { name: 'Chest Supported T-Bar Row' }, variant: [] });
    expect(exerciseMatch('hammer curl 30x10 felt easy')).toMatchObject({ variant: [] });
    expect(exerciseMatch('did hammer curl')).toMatchObject({ variant: [] });
  });

  test('a saved variant becomes its own exercise', () => {
    setCustomExercises([{ name: 'Incline Hammer Curl', base: 'Hammer Curl' }]);
    expect(findExercise('Incline Hammer Curl')?.muscles).toEqual(findExercise('Hammer Curl')?.muscles);
    expect(exerciseMatch('incline hammer curl 30x10')?.exercise.name).toBe('Incline Hammer Curl');
    setCustomExercises([]);
  });

  test('parses new exercise with a set', () => {
    expect(parseMessage('new exercise Incline Hammer Curl 30x10')).toEqual({ kind: 'new_exercise', name: 'Incline Hammer Curl', set: { weightLb: 30, reps: 10 } });
  });
});

describe('bodyweight lifts', () => {
  test('bw+25x8 is added load', () => {
    expect(parseMessage('bw+25x8')).toMatchObject({ kind: 'log', weightLb: 25, reps: 8, added: true });
    expect(parseMessage('bw x 10')).toMatchObject({ kind: 'log', weightLb: 0, reps: 10 });
    expect(parseMessage('315x15')).not.toHaveProperty('added');
  });

  test('shows BW plus added load', () => {
    expect(setText(set(25, 8, ''), 'Pull-Up')).toBe('BW+25 x 8');
    expect(setText(set(0, 10, ''), 'Pull-Up')).toBe('BW x 10');
  });

  test('estimated max uses bodyweight plus load, and none above 12 reps', () => {
    setBodyweight(180);
    expect(estMax(set(20, 6, ''), 'Pull-Up')).toBe(Math.round(200 * 1.2));
    expect(estMax(set(0, 15, ''), 'Pull-Up')).toBeNull();
    expect(estMax(set(135, 15, ''), 'Barbell Row')).toBeNull();
    setBodyweight(undefined);
    expect(estMax(set(20, 6, ''), 'Pull-Up')).toBeNull();
  });

  test('records never show a huge e1RM from high reps', () => {
    const s: Session = { id: 'a', date: '2026-12-10T15:00:00Z', dayType: 'pull_1', emphasis: 'heavy', status: 'completed', exercises: [{ name: 'Pull-Up', sets: [set(0, 15, '2026-12-10T15:10:00Z')] }] };
    expect(personalRecords([s])[0].est).toBeNull();
    expect(liftHistory([s], 'Pull-Up')[0].topReps).toBe(15);
  });
});

describe('workout length', () => {
  const s: Session = {
    id: 'a',
    date: '2026-12-10T15:00:00Z',
    finishedAt: '2026-12-10T16:45:00Z',
    dayType: 'pull_1',
    emphasis: 'heavy',
    status: 'completed',
    exercises: [{ name: 'Deadlift', sets: [set(315, 5, '2026-12-10T15:10:00Z'), set(315, 5, '2026-12-10T15:40:00Z')] }],
  };

  test('ends shortly after the last set, not when done was tapped', () => {
    expect(durationMinutes(s)).toBe(43);
  });

  test('an open workout with no activity for 2 hours is idle', () => {
    const open = { ...s, status: 'in_progress' as const, finishedAt: undefined };
    expect(isIdle(open, new Date('2026-12-10T17:00:00Z').getTime())).toBe(false);
    expect(isIdle(open, new Date('2026-12-10T17:41:00Z').getTime())).toBe(true);
  });
});

describe('muscle set counting', () => {
  test('a full pull day counts every back set, including a workout still open', () => {
    const now = new Date('2026-12-14T20:00:00Z');
    const open: Session = {
      id: 'b',
      date: '2026-12-14T18:00:00Z',
      dayType: 'pull_2',
      emphasis: 'heavy',
      status: 'in_progress',
      exercises: ['Barbell Row', 'Lat Pulldown', 'Chest Supported Row'].map((name, i) => ({ name, sets: [1, 2, 3].map((k) => set(100, 8, `2026-12-14T18:${10 + i * 10 + k}:00Z`)) })),
    };
    const yesterday: Session = { ...open, id: 'c', date: '2026-12-13T18:00:00Z', status: 'completed', exercises: [{ name: 'Pull-Up', sets: [set(0, 8, '2026-12-13T18:10:00Z'), set(0, 8, '2026-12-13T18:12:00Z')] }] };
    expect(weeklyMuscleSets([open, yesterday], now).back).toBe(11);
  });
});

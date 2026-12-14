import { describe, expect, test } from '@jest/globals';

import { nextEmphasis, planDay, prescribeAnchor } from '../coach';
import { targetLine } from '../format';
import { matches } from '../matching';
import { TEMPLATES } from '../program';
import type { Emphasis, LoggedSet, Session } from '../types';

const set = (weightLb: number, reps: number): LoggedSet => ({ weightLb, reps, loggedAt: '2026-12-01T12:00:00Z' });

const session = (
  date: string,
  emphasis: Emphasis,
  exercises: Record<string, [number, number][]>,
  dayType: Session['dayType'] = 'pull_1',
): Session => ({
  id: date,
  date,
  dayType,
  emphasis,
  status: 'completed',
  exercises: Object.entries(exercises).map(([name, sets]) => ({ name, sets: sets.map(([w, r]) => set(w, r)) })),
});

const deadlift = TEMPLATES.pull_1[0];

describe('matches', () => {
  const cases: [string, string, boolean][] = [
    ['Assisted Dips', 'Dip', true],
    ['Assisted Dip', 'Dip', true],
    ['EZ Bar Overhead Triceps Extension', 'Overhead Tricep', true],
    ['EZ-Bar Overhead Triceps Extension', 'Overhead Tricep', true],
    ['Hammer Strength Isolateral Horizontal Bench Press', 'Lateral', false],
    ['Hammer Strength Iso-Lateral Horizontal Bench Press', 'Lateral', true],
    ['Behind-the-Back Cable Lateral Raise', 'Lateral', true],
    ['Incline Dumbbell Press', 'Overhead Press', false],
    ['Standing Barbell Overhead Press', 'Overhead Press', true],
    ['Incline Dumbbell Press', 'Dumbbell Press', true],
    ['Pendlay Row', 'Pendlay', true],
    ['Hammer Strength Iso-Lateral D.Y. Row', 'Pendlay', false],
    ['Front Squat', 'Back Squat', false],
    ['Back Squat', 'Back Squat', true],
  ];
  test.each(cases)('%s vs %s', (exercise, anchor, want) => {
    expect(matches(exercise, anchor)).toBe(want);
  });
});

describe('nextEmphasis', () => {
  test('no history means calibration', () => expect(nextEmphasis([])).toBe('calibration'));
  test('calibration is followed by heavy', () => expect(nextEmphasis(['calibration'])).toBe('heavy'));
  test('rotation advances from the newest', () => {
    expect(nextEmphasis(['heavy', 'calibration'])).toBe('moderate_hypertrophy');
    expect(nextEmphasis(['moderate_hypertrophy', 'heavy'])).toBe('high_volume');
    expect(nextEmphasis(['high_volume', 'moderate_hypertrophy'])).toBe('heavy');
  });
});

describe('prescribeAnchor', () => {
  test('never invents a load without history', () => {
    const p = prescribeAnchor(deadlift, 'heavy', []);
    expect(p.loadLb).toBeNull();
    expect(p.basis).toBe('no_history');
  });

  test('calibration gives no load', () => {
    const p = prescribeAnchor(deadlift, 'calibration', []);
    expect(p.loadLb).toBeNull();
    expect(p.repRange).toEqual([5, 5]);
  });

  test('converts from calibration top set for first heavy day', () => {
    const cal = session('2026-12-01', 'calibration', { Deadlift: [[185, 5], [225, 5], [245, 5]] });
    const p = prescribeAnchor(deadlift, 'heavy', [cal]);
    expect(p.basis).toBe('conversion');
    expect(p.loadLb).toBe(235);
    expect(p.repRange).toEqual([3, 5]);
  });

  test('adds load when every set hits the top of the range', () => {
    const heavy = session('2026-12-05', 'heavy', { Deadlift: [[245, 5], [245, 5], [245, 5]] });
    const p = prescribeAnchor(deadlift, 'heavy', [heavy]);
    expect(p.basis).toBe('progression');
    expect(p.loadLb).toBe(255);
  });

  test('keeps load when reps fall short', () => {
    const heavy = session('2026-12-05', 'heavy', { Deadlift: [[245, 5], [245, 4], [245, 3]] });
    expect(prescribeAnchor(deadlift, 'heavy', [heavy]).loadLb).toBe(245);
  });

  test('ignores a different emphasis for progression', () => {
    const heavy = session('2026-12-05', 'heavy', { Deadlift: [[245, 5], [245, 5], [245, 5]] });
    const p = prescribeAnchor(deadlift, 'high_volume', [heavy]);
    expect(p.basis).toBe('conversion');
    expect(p.loadLb).toBe(160);
  });

  test('progresses backoffs, not the top set, on moderate days', () => {
    const mod = session('2026-12-08', 'moderate_hypertrophy', { Deadlift: [[255, 5], [205, 12], [205, 12]] });
    const p = prescribeAnchor(deadlift, 'moderate_hypertrophy', [mod]);
    expect(p.topSet).toBe(true);
    expect(p.topSetLb).toBe(255);
    expect(p.loadLb).toBe(215);
  });
});

describe('planDay', () => {
  test('rotation is tracked per day type', () => {
    const pushHeavy = session('2026-12-02', 'heavy', { 'Incline Dumbbell Press': [[60, 6]] }, 'push');
    expect(planDay('push', [pushHeavy]).emphasis).toBe('moderate_hypertrophy');
    expect(planDay('pull_1', [pushHeavy]).emphasis).toBe('calibration');
  });

  test('in-progress sessions do not advance the rotation', () => {
    const open: Session = { ...session('2026-12-02', 'calibration', {}), status: 'in_progress' };
    expect(planDay('pull_1', [open]).emphasis).toBe('calibration');
  });
});

describe('bodyweight', () => {
  test('shows bodyweight instead of 0 lb', () => {
    const cal = session('2026-12-01', 'calibration', { 'Pull-Up': [[0, 8], [0, 7]] });
    const p = prescribeAnchor(TEMPLATES.pull_1[2], 'heavy', [cal]);
    expect(p.loadLb).toBe(0);
    expect(p.reason).toContain('Same as your bodyweight x 8');
    expect(targetLine(p)).toBe('3 x 8-10 at bodyweight');
  });
});

import { describe, expect, test } from '@jest/globals';

import { isPR, planSession, platesPerSide, prescribeAnchor, restSeconds } from '../coach';
import { parseMessage } from '../parse';
import { TEMPLATES } from '../program';
import type { Emphasis, Session } from '../types';

const done = (
  date: string,
  dayType: Session['dayType'],
  emphasis: Emphasis,
  exercises: Record<string, [number, number][]>,
  gym?: string,
): Session => ({
  id: date,
  date,
  dayType,
  emphasis,
  gym,
  status: 'completed',
  exercises: Object.entries(exercises).map(([name, sets]) => ({
    name,
    sets: sets.map(([weightLb, reps], i) => ({ weightLb, reps, loggedAt: `${date}T10:0${i}:00Z` })),
  })),
});

const pulldown = TEMPLATES.pull_2[1];
const row = TEMPLATES.pull_2[0];

describe('per-gym machine baselines', () => {
  const home = done('2026-12-01', 'pull_2', 'heavy', { 'Lat Pulldown': [[120, 10], [120, 10], [120, 10]], 'Barbell Row': [[135, 6], [135, 6], [135, 6]] }, 'Equinox');

  test('same gym progresses as normal', () => {
    expect(prescribeAnchor(pulldown, 'heavy', [home], 'Equinox').loadLb).toBe(125);
  });

  test('a new gym never reuses machine weights', () => {
    const p = prescribeAnchor(pulldown, 'heavy', [home], 'Planet Fitness');
    expect(p.basis).toBe('new_gym');
    expect(p.loadLb).toBeNull();
  });

  test('free weights carry over between gyms', () => {
    expect(prescribeAnchor(row, 'heavy', [home], 'Planet Fitness').loadLb).toBe(140);
  });

  test('progression keeps the sets it came from for why', () => {
    const p = prescribeAnchor(row, 'heavy', [home], 'Equinox');
    expect(p.source?.sets.map((s) => s.reps)).toEqual([6, 6, 6]);
  });
});

describe('injuries', () => {
  test('a sore shoulder skips shoulder lifts only', () => {
    const open: Session = { id: 'o', date: '2026-12-14', dayType: 'pull_2', emphasis: 'heavy', status: 'in_progress', exercises: [] };
    const plan = planSession(open, [], ['shoulder']);
    expect(plan.filter((p) => p.skipped).map((p) => p.anchor.name)).toEqual(['Lat Pulldown']);
  });

  test.each([
    ['my shoulder hurts', 'injury', 'shoulder'],
    ['lower back is sore today', 'injury', 'back'],
    ['tweaked my knee', 'injury', 'knee'],
    ['shoulder is better', 'recovered', 'shoulder'],
    ['knee feels fine now', 'recovered', 'knee'],
  ])('%s', (text, kind, area) => {
    expect(parseMessage(text)).toEqual({ kind, area });
  });

  test('back day is still a day, not an injury', () => {
    expect(parseMessage('back day').kind).toBe('start');
  });
});

describe('commands', () => {
  test.each([
    ['why', { kind: 'why' }],
    ['why this weight?', { kind: 'why' }],
    ['plates 225', { kind: 'plates', total: 225, bar: undefined }],
    ['plates 135 bar 25', { kind: 'plates', total: 135, bar: 25 }],
    ['gym Equinox', { kind: 'gym', name: 'Equinox' }],
    ["I'm at Planet Fitness", { kind: 'gym', name: 'Planet Fitness' }],
    ['gym', { kind: 'gym', name: '' }],
  ])('%s', (text, want) => {
    expect(parseMessage(text)).toEqual(want);
  });
});

describe('plates', () => {
  test('225 is two 45s a side', () => expect(platesPerSide(225)?.plates).toEqual([45, 45]));
  test('185 is 45 + 25 a side', () => expect(platesPerSide(185)?.plates).toEqual([45, 25]));
  test('custom bar', () => expect(platesPerSide(65, 25)?.plates).toEqual([10, 10]));
  test('below the bar', () => expect(platesPerSide(30)).toBeNull());
  test('leftover is reported', () => expect(platesPerSide(226)?.leftover).toBe(1));
});

describe('PRs and rest', () => {
  test('beating the best estimated max is a PR', () => {
    const past = done('2026-12-01', 'pull_1', 'heavy', { Deadlift: [[225, 5]] });
    expect(isPR([past], 'Deadlift', { weightLb: 235, reps: 5, loggedAt: '2026-12-10T10:00:00Z' })).toBe(true);
    expect(isPR([past], 'Deadlift', { weightLb: 205, reps: 5, loggedAt: '2026-12-10T10:00:00Z' })).toBe(false);
  });

  test('the first set ever is not called a PR', () => {
    expect(isPR([], 'Deadlift', { weightLb: 225, reps: 5, loggedAt: '2026-12-10T10:00:00Z' })).toBe(false);
  });

  test('heavy compounds rest longest', () => {
    expect(restSeconds(prescribeAnchor(TEMPLATES.pull_1[0], 'heavy', []))).toBe(180);
    expect(restSeconds(prescribeAnchor(TEMPLATES.pull_2[3], 'heavy', []))).toBe(75);
  });
});

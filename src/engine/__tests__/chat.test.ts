import { describe, expect, test } from '@jest/globals';

import { planDay } from '../coach';
import { anchorInText, currentPrescription, nextPrescription, suggestDay } from '../flow';
import { detectDay, parseMessage } from '../parse';
import type { Session } from '../types';

describe('parseMessage logs sets', () => {
  test.each([
    ['225x5', 225, 5, undefined],
    ['225 x 5', 225, 5, undefined],
    ['225 for 5', 225, 5, undefined],
    ['225 lbs for 5 reps, 2 left', 225, 5, 2],
    ['5 reps at 135', 135, 5, undefined],
    ['deadlift 245x3 rir 1', 245, 3, 1],
    ['bw x 8', 0, 8, undefined],
    ['42.5 x 12 1 in the tank', 42.5, 12, 1],
  ])('%s', (text, weightLb, reps, rir) => {
    const intent = parseMessage(text);
    expect(intent).toMatchObject({ kind: 'log', weightLb, reps });
    if (intent.kind === 'log') expect(intent.rir).toBe(rir);
  });

  test('keeps a note', () => {
    const intent = parseMessage('185x8 note: seat 4');
    expect(intent).toMatchObject({ kind: 'log', weightLb: 185, reps: 8, note: 'seat 4' });
  });
});

describe('parseMessage commands', () => {
  test.each([
    ['undo', 'undo'],
    ['next', 'next'],
    ["what's next", 'next'],
    ['done', 'finish'],
    ['finished', 'finish'],
    ["what's today", 'suggest'],
    ['what should I train', 'suggest'],
    ['help', 'help'],
    ['pull day', 'ambiguous_pull'],
    ['how much protein should I eat', 'unknown'],
  ])('%s -> %s', (text, kind) => {
    expect(parseMessage(text).kind).toBe(kind);
  });

  test.each([
    ['push day', 'push'],
    ['pull 1', 'pull_1'],
    ['hinge day', 'pull_1'],
    ['back and biceps', 'pull_2'],
    ['pull 2 today', 'pull_2'],
    ['shoulders', 'shoulders'],
    ['legs', 'legs'],
    ['lets train legs', 'legs'],
  ])('%s starts %s', (text, dayType) => {
    expect(parseMessage(text)).toEqual({ kind: 'start', dayType });
  });

  test('lateral does not mean lat pulldown', () => {
    expect(detectDay('lateral raises')).toBe(null);
  });
});

const open = (dayType: Session['dayType'], exercises: Session['exercises'] = [], focus?: string): Session => ({
  id: 'open',
  date: '2026-12-14T15:00:00Z',
  dayType,
  emphasis: 'calibration',
  status: 'in_progress',
  exercises,
  focus,
});

const set = (weightLb: number, reps: number) => ({ weightLb, reps, loggedAt: `${weightLb}-${reps}` });

describe('workout flow', () => {
  const plan = planDay('pull_1', []).prescriptions;

  test('starts on the first exercise', () => {
    expect(currentPrescription(plan, open('pull_1'))?.anchor.name).toBe('Deadlift');
  });

  test('moves on once the sets are done', () => {
    const s = open('pull_1', [{ name: 'Deadlift', sets: [set(135, 5), set(185, 5), set(225, 5), set(245, 5)] }]);
    expect(currentPrescription(plan, s)?.anchor.name).toBe('Hip Extension');
  });

  test('focus overrides order', () => {
    expect(currentPrescription(plan, open('pull_1', [], 'Pull-Up'))?.anchor.name).toBe('Pull-Up');
  });

  test('next skips ahead', () => {
    expect(nextPrescription(plan, open('pull_1'), 'Deadlift')?.anchor.name).toBe('Hip Extension');
  });

  test('finds the exercise named in a message', () => {
    expect(anchorInText('curls 30x12', 'pull_2')?.name).toBe('Curl');
    expect(anchorInText('pulldown 120x10', 'pull_2')?.name).toBe('Lat Pulldown');
    expect(anchorInText('chest 100x10', 'push')).toBe(null);
    expect(anchorInText('225x5', 'pull_1')).toBe(null);
  });

  test('suggests the day trained longest ago', () => {
    const done = (dayType: Session['dayType'], date: string): Session => ({
      ...open(dayType),
      id: date,
      date,
      status: 'completed',
    });
    expect(suggestDay([])).toBe('push');
    expect(suggestDay([done('push', '2026-12-10')])).toBe('pull_1');
  });
});

import { describe, expect, test } from '@jest/globals';

import { BARS, platesPerSide } from '../coach';
import { parseMessage } from '../parse';
import { lastNote, lastTime, strengthScore } from '../stats';
import type { LoggedSet, Session } from '../types';

const set = (weightLb: number, reps: number, loggedAt: string, extra: Partial<LoggedSet> = {}): LoggedSet => ({ weightLb, reps, loggedAt, ...extra });

const session = (date: string, exercises: Record<string, LoggedSet[]>, extra: Partial<Session> = {}): Session => ({
  id: date,
  date,
  dayType: 'pull_1',
  emphasis: 'heavy',
  status: 'completed',
  exercises: Object.entries(exercises).map(([name, sets]) => ({ name, sets })),
  ...extra,
});

describe('notes come back', () => {
  test('returns the newest note on that lift', () => {
    const a = session('2026-12-01T15:00:00Z', { 'Lat Pulldown': [set(120, 10, '2026-12-01T15:10:00Z', { note: 'seat 3' })] });
    const b = session('2026-12-05T15:00:00Z', { 'Lat Pulldown': [set(130, 10, '2026-12-05T15:10:00Z', { note: 'seat 4, wide grip' }), set(130, 9, '2026-12-05T15:12:00Z')] });
    expect(lastNote([a, b], 'Lat Pulldown')).toBe('seat 4, wide grip');
    expect(lastNote([a, b], 'Deadlift')).toBeNull();
  });
});

describe('last time', () => {
  test('shows the most recent finished session, working sets only', () => {
    const a = session('2026-12-01T15:00:00Z', { Deadlift: [set(225, 5, '2026-12-01T15:10:00Z')] });
    const b = session('2026-12-05T15:00:00Z', { Deadlift: [set(135, 5, '2026-12-05T15:05:00Z', { type: 'warmup' }), set(235, 5, '2026-12-05T15:10:00Z')] });
    const open = session('2026-12-08T15:00:00Z', { Deadlift: [set(245, 5, '2026-12-08T15:10:00Z')] }, { status: 'in_progress' });
    const last = lastTime([a, b, open], 'Deadlift', open.id);
    expect(last?.date).toBe(b.date);
    expect(last?.sets.map((s) => s.weightLb)).toEqual([235]);
  });
});

describe('machine taken', () => {
  test('moves on like next', () => {
    expect(parseMessage('machine taken')).toEqual({ kind: 'next' });
    expect(parseMessage('bench is occupied')).toEqual({ kind: 'next' });
  });
});

describe('reopen', () => {
  test('parses', () => {
    expect(parseMessage('reopen')).toEqual({ kind: 'reopen' });
    expect(parseMessage("I'm not done")).toEqual({ kind: 'reopen' });
  });
});

describe('specialty bars', () => {
  test('parses bar names', () => {
    expect(parseMessage('plates 95 ez')).toMatchObject({ kind: 'plates', total: 95, barName: 'ez' });
    expect(parseMessage('plates 315 hex bar')).toMatchObject({ kind: 'plates', total: 315, barName: 'trap' });
    expect(parseMessage('plates 135 smith')).toMatchObject({ kind: 'plates', barName: 'smith' });
    expect(parseMessage('plates 225')).toMatchObject({ kind: 'plates', total: 225, barName: undefined });
  });

  test('loads an EZ bar and a trap bar', () => {
    expect(platesPerSide(95, BARS.ez.lb)?.plates).toEqual([35]);
    expect(platesPerSide(315, BARS.trap.lb)?.plates).toEqual([45, 45, 35, 5]);
  });
});

describe('strength score', () => {
  test('adds best estimated maxes across main lifts and tracks the change', () => {
    const old = session('2026-11-01T15:00:00Z', { Deadlift: [set(300, 1, '2026-11-01T15:10:00Z')] });
    const recent = session('2026-12-08T15:00:00Z', {
      Deadlift: [set(330, 1, '2026-12-08T15:10:00Z')],
      'Back Squat': [set(270, 1, '2026-12-08T15:30:00Z'), set(135, 5, '2026-12-08T15:20:00Z', { type: 'warmup' })],
      Curl: [set(40, 10, '2026-12-08T15:40:00Z')],
    });
    const s = strengthScore([old, recent], new Date('2026-12-10T12:00:00Z'));
    expect(s.score).toBe(Math.round(330 * (1 + 1 / 30) + 270 * (1 + 1 / 30)));
    expect(s.change).toBe(s.score - Math.round(300 * (1 + 1 / 30)));
  });
});

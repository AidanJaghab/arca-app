import { describe, expect, test } from '@jest/globals';

import { exerciseInText } from '../catalog';
import { planSession } from '../coach';
import { placeholderFor, restText } from '../format';
import { parseMessage } from '../parse';
import type { Session } from '../types';

const open = (extra: Partial<Session> = {}): Session => ({
  id: 'today',
  date: '2026-12-10T15:00:00Z',
  dayType: 'pull_2',
  emphasis: 'heavy',
  status: 'in_progress',
  exercises: [],
  ...extra,
});

describe('input placeholder', () => {
  test('no workout asks for a day', () => {
    expect(placeholderFor(null)).toMatch(/today/);
  });

  test('calibration asks for weight and reps, never a made-up number', () => {
    const plan = planSession(open({ extras: ['T-Bar Row'] }), []);
    const tbar = plan.find((p) => p.anchor.name === 'T-Bar Row')!;
    expect(placeholderFor(tbar)).toBe('weight x reps');
  });

  test('a known load shows that load and the low end of the reps', () => {
    const p = { ...planSession(open(), [])[0], loadLb: 185, repRange: [6, 8] as [number, number] };
    expect(placeholderFor(p)).toBe('185x6');
  });

  test('bodyweight lifts suggest bw', () => {
    const plan = planSession(open({ dayType: 'pull_1' }), []);
    const pull = plan.find((p) => p.anchor.name === 'Pull-Up')!;
    expect(placeholderFor({ ...pull, loadLb: null })).toMatch(/^bw x \d+$/);
  });
});

describe('seated t bar row', () => {
  test('matches the chest supported machine', () => {
    expect(exerciseInText('Seated t bar row')?.name).toBe('Chest Supported T-Bar Row');
    expect(exerciseInText('t bar row 90x10')?.name).toBe('T-Bar Row');
  });
});

describe('rest command', () => {
  test('reads seconds, minutes and m:ss', () => {
    expect(parseMessage('rest 90')).toEqual({ kind: 'rest', seconds: 90 });
    expect(parseMessage('rest 2')).toEqual({ kind: 'rest', seconds: 120 });
    expect(parseMessage('rest 3 min')).toEqual({ kind: 'rest', seconds: 180 });
    expect(parseMessage('set rest to 2:30')).toEqual({ kind: 'rest', seconds: 150 });
    expect(parseMessage('rest timer 45s')).toEqual({ kind: 'rest', seconds: 45 });
    expect(parseMessage('rest auto')).toEqual({ kind: 'rest', seconds: null });
  });

  test('keeps it between 15 seconds and 10 minutes', () => {
    expect(parseMessage('rest 5s')).toEqual({ kind: 'rest', seconds: 15 });
    expect(parseMessage('rest 900')).toEqual({ kind: 'rest', seconds: 600 });
  });

  test('formats nicely', () => {
    expect(restText(90)).toBe('1:30');
    expect(restText(120)).toBe('2 min');
    expect(restText(45)).toBe('45s');
  });
});

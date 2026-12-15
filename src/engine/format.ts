import { lbText } from './coach';
import type { LoggedSet, Prescription, RepRange } from './types';
import { findExercise, isBodyweight } from './catalog';
import { shown, shownLoad } from './units';

export const rangeText = ([lo, hi]: RepRange) => (lo === hi ? `${lo}` : `${lo}-${hi}`);

export function targetLine(p: Prescription) {
  const reps = rangeText(p.repRange);
  if (p.emphasis === 'calibration') return `${p.sets} sets of ${reps}`;
  const work = `${p.sets} x ${reps}${p.loadLb !== null ? ` at ${lbText(p.loadLb)}` : ''}`;
  if (!p.topSet) return work;
  const top = p.topSetLb !== null ? `Top set ${lbText(p.topSetLb)}` : 'Work up to 1 top set';
  return `${top} (2 reps left), then ${work}`;
}

export function setText(s: LoggedSet, name?: string) {
  const bodyweight = name ? isBodyweight(name) : false;
  const weight = s.weightLb === 0 ? 'BW' : bodyweight ? `BW+${shown(s.weightLb)}` : `${shown(s.weightLb)}`;
  const tag = s.type === 'warmup' ? 'Warm-up ' : '';
  const rir = s.rir !== undefined ? ` · ${s.rir} left` : '';
  const note = s.note ? ` · ${s.note}` : '';
  return `${tag}${weight} x ${s.reps}${rir}${note}`;
}

export function placeholderFor(p: Prescription | null): string {
  if (!p) return 'Push, legs, what’s today?';
  const reps = p.repRange[0];
  const bodyweight = findExercise(p.anchor.name)?.equipment === 'bodyweight';
  if (p.loadLb !== null && p.loadLb > 0) return `${shownLoad(p.loadLb)}x${reps}`;
  if (bodyweight) return `bw x ${reps}`;
  return 'weight x reps';
}

export function restText(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m === 0 ? `${s}s` : s === 0 ? `${m} min` : `${m}:${String(s).padStart(2, '0')}`;
}

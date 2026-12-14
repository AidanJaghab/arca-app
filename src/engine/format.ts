import { lbText } from './coach';
import type { LoggedSet, Prescription, RepRange } from './types';
import { shown } from './units';

export const rangeText = ([lo, hi]: RepRange) => (lo === hi ? `${lo}` : `${lo}-${hi}`);

export function targetLine(p: Prescription) {
  const reps = rangeText(p.repRange);
  if (p.emphasis === 'calibration') return `${p.sets} sets of ${reps}`;
  const work = `${p.sets} x ${reps}${p.loadLb !== null ? ` at ${lbText(p.loadLb)}` : ''}`;
  if (!p.topSet) return work;
  const top = p.topSetLb !== null ? `Top set ${lbText(p.topSetLb)}` : 'Work up to 1 top set';
  return `${top} (2 reps left), then ${work}`;
}

export function setText(s: LoggedSet) {
  const weight = s.weightLb === 0 ? 'BW' : `${shown(s.weightLb)}`;
  const tag = s.type === 'warmup' ? 'Warm-up ' : '';
  const rir = s.rir !== undefined ? ` · ${s.rir} left` : '';
  const note = s.note ? ` · ${s.note}` : '';
  return `${tag}${weight} x ${s.reps}${rir}${note}`;
}

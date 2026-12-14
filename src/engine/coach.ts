import { matches } from './matching';
import {
  CALIBRATION_RANGES,
  CONVERSION,
  EMPHASIS_LABELS,
  HINGE_OVERRIDES,
  REP_RANGES,
  ROTATION,
  TEMPLATES,
} from './program';
import type { Anchor, DayType, Emphasis, LoggedSet, Prescription, Session } from './types';

type Actual = { date: string; emphasis: Emphasis; sets: LoggedSet[] };

export const lbText = (lb: number) => (lb === 0 ? 'bodyweight' : `${lb} lb`);

export const roundLoad = (lb: number) => Math.round(lb / 5) * 5;

const day = (iso: string) => iso.slice(0, 10);

export function completedOfType(sessions: Session[], dayType: DayType): Session[] {
  return sessions
    .filter((s) => s.dayType === dayType && s.status === 'completed')
    .sort((x, y) => y.date.localeCompare(x.date));
}

export function nextEmphasis(history: Emphasis[]): Emphasis {
  const last = history.find((e) => ROTATION.includes(e));
  if (!last) return history.includes('calibration') ? 'heavy' : 'calibration';
  return ROTATION[(ROTATION.indexOf(last) + 1) % ROTATION.length];
}

export function lastActual(
  completed: Session[],
  anchorName: string,
  emphasis?: Emphasis,
): Actual | null {
  for (const s of completed) {
    if (emphasis && s.emphasis !== emphasis) continue;
    for (const ex of s.exercises) {
      if (matches(ex.name, anchorName) && ex.sets.length > 0) {
        return { date: s.date, emphasis: s.emphasis, sets: ex.sets };
      }
    }
  }
  return null;
}

function workSets(sets: LoggedSet[], hasTopSet: boolean) {
  const top = Math.max(...sets.map((s) => s.weightLb));
  const backoffs = hasTopSet ? sets.filter((s) => s.weightLb < top) : sets;
  const pool = backoffs.length > 0 ? backoffs : sets;
  const weight = Math.max(...pool.map((s) => s.weightLb));
  return { top, weight, sets: pool.filter((s) => s.weightLb === weight) };
}

function calibrationPrescription(anchor: Anchor): Prescription {
  const primary = anchor.role === 'primary';
  return {
    anchor,
    emphasis: 'calibration',
    sets: primary ? 4 : 2,
    repRange: CALIBRATION_RANGES[anchor.role],
    topSet: false,
    topSetLb: null,
    loadLb: null,
    basis: 'calibration',
    reason: primary
      ? 'Ramp up in sets of 5. Stop at the first set you could do 2 more reps with. That set becomes your baseline.'
      : `Find a weight you can lift for ${CALIBRATION_RANGES[anchor.role].join('-')} reps with 2 reps left. 2 sets.`,
  };
}

export function prescribeAnchor(anchor: Anchor, emphasis: Emphasis, completed: Session[]): Prescription {
  if (emphasis === 'calibration') return calibrationPrescription(anchor);

  const repRange = (anchor.lowRepHinge && HINGE_OVERRIDES[emphasis]) || REP_RANGES[emphasis][anchor.role];
  const topSet = anchor.role === 'primary' && emphasis !== 'heavy';
  const sets = topSet ? 2 : 3;
  const label = EMPHASIS_LABELS[emphasis].toLowerCase();
  const base = { anchor, emphasis, sets, repRange, topSet };

  const same = lastActual(completed, anchor.name, emphasis);
  if (same) {
    const work = workSets(same.sets, topSet);
    const hitTop = work.sets.length >= sets && work.sets.every((s) => s.reps >= repRange[1]);
    const reps = work.sets.map((s) => s.reps).join(', ');
    return {
      ...base,
      topSetLb: topSet && work.top > work.weight ? work.top : null,
      loadLb: hitTop ? work.weight + anchor.loadStepLb : work.weight,
      basis: 'progression',
      reason: hitTop
        ? `Last ${label} day you hit ${repRange[1]}+ reps on every set at ${lbText(work.weight)}. Add ${anchor.loadStepLb} lb and build back up from ${repRange[0]} reps.`
        : `Last ${label} day: ${reps} reps at ${lbText(work.weight)}. Same weight, beat those reps. Add ${anchor.loadStepLb} lb once every set hits ${repRange[1]}.`,
    };
  }

  const latest = lastActual(completed, anchor.name);
  if (latest) {
    const ref = latest.sets.reduce((best, s) => (s.weightLb > best.weightLb ? s : best));
    const pct = CONVERSION[emphasis];
    return {
      ...base,
      topSetLb: null,
      loadLb: roundLoad(ref.weightLb * pct),
      basis: 'conversion',
      reason: `First ${label} day for this lift. ${ref.weightLb === 0 ? 'Same as' : `Starting at ${Math.round(pct * 100)}% of`} your ${lbText(ref.weightLb)} x ${ref.reps} from ${day(latest.date)}. Adjust by feel.`,
    };
  }

  return {
    ...base,
    topSetLb: null,
    loadLb: null,
    basis: 'no_history',
    reason: 'No logged sets for this lift yet. Work up to a weight you could lift for 2 more reps, log it, and Arca will use it from then on.',
  };
}

export function planDay(dayType: DayType, sessions: Session[]) {
  const completed = completedOfType(sessions, dayType);
  const emphasis = nextEmphasis(completed.map((s) => s.emphasis));
  return {
    dayType,
    emphasis,
    prescriptions: TEMPLATES[dayType].map((anchor) => prescribeAnchor(anchor, emphasis, completed)),
  };
}

export function planSession(session: Session, sessions: Session[]) {
  const completed = completedOfType(sessions, session.dayType);
  return TEMPLATES[session.dayType].map((anchor) => prescribeAnchor(anchor, session.emphasis, completed));
}

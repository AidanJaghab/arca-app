import { anchorByName, availableSwap, findExercise, hasEquipment, isBodyweight } from './catalog';
import { sameLift } from './matching';
import {
  CALIBRATION_RANGES,
  CONVERSION,
  EMPHASIS_LABELS,
  HINGE_OVERRIDES,
  REP_RANGES,
  ROTATION,
  TEMPLATES,
} from './program';
import type { Anchor, Area, DayType, Emphasis, LoggedSet, Prescription, Session } from './types';
import { getBodyweight, getUnit, stepText, weightText } from './units';

type Actual = { date: string; emphasis: Emphasis; sets: LoggedSet[] };

export const lbText = (lb: number) => weightText(lb, true);

export const working = (sets: LoggedSet[]) => sets.filter((s) => s.type !== 'warmup');

export const roundLoad = (lb: number) => Math.round(lb / 5) * 5;

const sameGym = (s: Session, gym: string | undefined) => (s.gym ?? '') === (gym ?? '');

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
      const sets = working(ex.sets);
      if (sameLift(ex.name, anchorName) && sets.length > 0) {
        return { date: s.date, emphasis: s.emphasis, sets };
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
    source: null,
    skipped: null,
  };
}

export function prescribeAnchor(
  anchor: Anchor,
  emphasis: Emphasis,
  completed: Session[],
  gym?: string,
): Prescription {
  if (emphasis === 'calibration') return calibrationPrescription(anchor);

  const repRange = (anchor.lowRepHinge && HINGE_OVERRIDES[emphasis]) || REP_RANGES[emphasis][anchor.role];
  const topSet = anchor.role === 'primary' && emphasis !== 'heavy';
  const sets = topSet ? 2 : 3;
  const label = EMPHASIS_LABELS[emphasis].toLowerCase();
  const base = { anchor, emphasis, sets, repRange, topSet, skipped: null };
  const pool = anchor.machine ? completed.filter((s) => sameGym(s, gym)) : completed;

  const same = lastActual(pool, anchor.name, emphasis);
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
        ? `Last ${label} day you hit ${repRange[1]}+ reps on every set at ${lbText(work.weight)}. Add ${stepText(anchor.loadStepLb)} and build back up from ${repRange[0]} reps.`
        : `Last ${label} day: ${reps} reps at ${lbText(work.weight)}. Same weight, beat those reps. Add ${stepText(anchor.loadStepLb)} once every set hits ${repRange[1]}.`,
      source: { date: same.date, sets: same.sets },
    };
  }

  const latest = lastActual(pool, anchor.name);
  if (latest) {
    const ref = latest.sets.reduce((best, s) => (s.weightLb > best.weightLb ? s : best));
    const pct = CONVERSION[emphasis];
    return {
      ...base,
      topSetLb: null,
      loadLb: roundLoad(ref.weightLb * pct),
      basis: 'conversion',
      reason: `First ${label} day for this lift. ${ref.weightLb === 0 ? 'Same as' : `Starting at ${Math.round(pct * 100)}% of`} your ${lbText(ref.weightLb)} x ${ref.reps}. Adjust by feel.`,
      source: { date: latest.date, sets: latest.sets },
    };
  }

  if (anchor.machine && lastActual(completed, anchor.name)) {
    return {
      ...base,
      topSetLb: null,
      loadLb: null,
      basis: 'new_gym',
      reason: `Machines differ between gyms, so your old numbers don't carry over. Find a weight for ${repRange[0]}-${repRange[1]} reps with 2 left and Arca tracks this gym separately.`,
      source: null,
    };
  }

  return {
    ...base,
    topSetLb: null,
    loadLb: null,
    basis: 'no_history',
    reason: 'No logged sets for this lift yet. Work up to a weight you could lift for 2 more reps, log it, and Arca will use it from then on.',
    source: null,
  };
}

function withInjuries(prescriptions: Prescription[], injuries: Area[]) {
  return prescriptions.map((p) => ({ ...p, skipped: p.anchor.areas.find((a) => injuries.includes(a)) ?? null }));
}

export function planDay(dayType: DayType, sessions: Session[], gym?: string, injuries: Area[] = []) {
  const completed = completedOfType(sessions, dayType);
  const emphasis = nextEmphasis(completed.map((s) => s.emphasis));
  return {
    dayType,
    emphasis,
    prescriptions: withInjuries(
      TEMPLATES[dayType].map((anchor) => prescribeAnchor(anchor, emphasis, completed, gym)),
      injuries,
    ),
  };
}

export function planSession(session: Session, sessions: Session[], injuries: Area[] = [], now = Date.now()) {
  const completed = completedOfType(sessions, session.dayType);
  const everything = sessions.filter((s) => s.status === 'completed').sort((x, y) => y.date.localeCompare(x.date));
  const used = [...new Set(everything.flatMap((s) => s.exercises.map((e) => e.name)))];
  const swaps = session.swaps ?? {};
  const template = TEMPLATES[session.dayType].map((anchor) => {
    const chosen = swaps[anchor.name];
    let swapped = chosen ? anchorByName(chosen) : null;
    let autoSwap: Prescription['autoSwap'];
    if (!swapped && session.equipment && !hasEquipment(anchor.name, session.equipment)) {
      const alt = availableSwap(anchor.name, session.equipment, used);
      swapped = alt ? anchorByName(alt.name) : null;
      if (swapped) autoSwap = { from: anchor.name, missing: findExercise(anchor.name)?.equipment ?? 'equipment' };
    }
    if (!swapped) return prescribeAnchor(anchor, session.emphasis, completed, session.gym);
    const role = swapped.role === 'isolation' ? 'isolation' : anchor.role;
    const p = prescribeAnchor({ ...swapped, role }, session.emphasis, everything, session.gym);
    return autoSwap ? { ...p, autoSwap } : p;
  });
  const planned = new Set(template.map((p) => p.anchor.name));
  const extraNames = [...new Set([...(session.extras ?? []), ...session.exercises.map((e) => e.name)])].filter((n) => !planned.has(n));
  const extras = extraNames.map((name) => {
    const anchor: Anchor = anchorByName(name) ?? { name, role: 'secondary', loadStepLb: 5, areas: [], muscles: [] };
    return prescribeAnchor(anchor, session.emphasis, everything, session.gym);
  });
  const all = withInjuries([...template, ...extras], injuries);
  return session.timebox && session.status === 'in_progress' ? fitToTime(all, session, session.timebox, now) : all;
}

const WORK_SECONDS = 45;

export function setSeconds(p: Prescription) {
  return restSeconds(p) + WORK_SECONDS;
}

const doneSets = (session: Session, name: string) => working(session.exercises.find((e) => e.name === name)?.sets ?? []).length;
const plannedSets = (p: Prescription) => (p.topSet ? p.sets + 1 : p.sets);

export function minutesLeft(plan: Prescription[], session: Session, restOverride?: number) {
  let seconds = 0;
  for (const p of plan) {
    if (p.skipped || p.cut) continue;
    const each = restOverride ? restOverride + WORK_SECONDS : setSeconds(p);
    seconds += Math.max(0, plannedSets(p) - doneSets(session, p.anchor.name)) * each;
  }
  return Math.round(seconds / 60);
}

export function fitToTime(plan: Prescription[], session: Session, box: { minutes: number; from: string }, now = Date.now()) {
  const budget = box.minutes - Math.max(0, (now - new Date(box.from).getTime()) / 60000);
  const out = plan.map((p) => ({ ...p }));
  const untouched = (p: Prescription) => doneSets(session, p.anchor.name) === 0;
  const order: Prescription['anchor']['role'][] = ['isolation', 'secondary'];
  for (const role of order) {
    for (let i = out.length - 1; i >= 0 && minutesLeft(out, session) > budget; i--) {
      const p = out[i];
      if (p.anchor.role !== role || p.skipped || p.cut || !untouched(p)) continue;
      if (p.sets > 2 && role === 'secondary') out[i] = { ...p, sets: 2 };
      else out[i] = { ...p, cut: true };
    }
  }
  for (let i = out.length - 1; i >= 0 && minutesLeft(out, session) > budget; i--) {
    const p = out[i];
    if (p.anchor.role === 'primary' && !p.skipped && !p.topSet && p.sets > 2 && untouched(p)) out[i] = { ...p, sets: p.sets - 1 };
  }
  return out;
}

export function restSeconds(p: Prescription) {
  if (p.anchor.role === 'primary') return p.emphasis === 'heavy' ? 180 : 150;
  return p.anchor.role === 'secondary' ? 120 : 75;
}

export const e1rm = (s: LoggedSet) => s.weightLb * (1 + s.reps / 30);

export const REP_CUTOFF = 12;

export function estMax(s: LoggedSet, name: string): number | null {
  if (s.reps > REP_CUTOFF) return null;
  if (isBodyweight(name)) {
    const bw = getBodyweight();
    return bw ? Math.round((bw + s.weightLb) * (1 + s.reps / 30)) : null;
  }
  return s.weightLb > 0 ? Math.round(e1rm(s)) : null;
}

export function priorBest(sessions: Session[], anchorName: string, before: string): LoggedSet | null {
  let best: LoggedSet | null = null;
  for (const s of sessions) {
    for (const ex of s.exercises) {
      if (!sameLift(ex.name, anchorName)) continue;
      for (const set of ex.sets) {
        if (set.loggedAt >= before || set.weightLb <= 0 || set.type === 'warmup') continue;
        if (!best || e1rm(set) > e1rm(best)) best = set;
      }
    }
  }
  return best;
}

export function isPR(sessions: Session[], anchorName: string, set: LoggedSet) {
  if (set.weightLb <= 0 || set.type === 'warmup') return false;
  const best = priorBest(sessions, anchorName, set.loggedAt);
  return best !== null && e1rm(set) > e1rm(best);
}

export const BARS = {
  standard: { lb: 45, kg: 20, label: 'Olympic bar' },
  ez: { lb: 25, kg: 10, label: 'EZ bar' },
  trap: { lb: 55, kg: 25, label: 'Trap bar' },
  womens: { lb: 35, kg: 15, label: "Women's bar" },
} as const;

export type BarName = keyof typeof BARS;

const PLATES = { lb: [45, 35, 25, 10, 5, 2.5], kg: [25, 20, 15, 10, 5, 2.5, 1.25] };

export function platesPerSide(total: number, bar = getUnit() === 'kg' ? 20 : 45) {
  let left = (total - bar) / 2;
  if (left < 0) return null;
  const plates: number[] = [];
  for (const p of PLATES[getUnit()]) {
    while (left >= p - 1e-9) {
      plates.push(p);
      left -= p;
    }
  }
  return { plates, leftover: Math.round(left * 2 * 100) / 100 };
}

export function warmupRamp(loadLb: number, barbell: boolean) {
  const round = (x: number) => Math.max(barbell ? 45 : 5, roundLoad(x));
  const steps: [number, number][] = barbell
    ? [[0, 10], [0.4, 5], [0.6, 3], [0.75, 2], [0.85, 1]]
    : [[0.5, 8], [0.75, 3]];
  const ramp = steps.map(([pct, reps]) => ({ weightLb: pct === 0 ? 45 : round(loadLb * pct), reps }));
  return ramp.filter((r, i) => r.weightLb < loadLb && (i === 0 || r.weightLb > ramp[i - 1].weightLb));
}

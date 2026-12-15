import { working } from './coach';
import { anchorFor, MUSCLES, weekStart, WEEKLY_SET_TARGET } from './stats';
import type { Muscle, Session } from './types';

const LOOKBACK = 6;
const MIN_WEEKS = 2;
const BAND = 0.2;

export type PathStatus = 'behind' | 'on_track' | 'ahead';

export type TrainingPath =
  | { ready: false; current: number[]; today: number; weeksLogged: number; weeksNeeded: number }
  | {
      ready: true;
      today: number;
      current: number[];
      low: number[];
      high: number[];
      usual: number[];
      projection: number[];
      status: PathStatus;
      setsToPath: number;
      weeksUsed: number;
    };

const counted = (sessions: Session[]) => sessions.filter((s) => s.status === 'completed' || s.status === 'in_progress');

const setsIn = (s: Session) => s.exercises.reduce((n, e) => n + working(e.sets).length, 0);

function cumulativeWeek(sessions: Session[], start: Date) {
  const end = new Date(start);
  end.setDate(end.getDate() + 7);
  const days = Array(7).fill(0) as number[];
  for (const s of counted(sessions)) {
    const t = new Date(s.date).getTime();
    if (t < start.getTime() || t >= end.getTime()) continue;
    const d = (new Date(s.date).getDay() + 6) % 7;
    days[d] += setsIn(s);
  }
  for (let i = 1; i < 7; i++) days[i] += days[i - 1];
  return days;
}

export function trainingPath(sessions: Session[], now = new Date()): TrainingPath {
  const thisWeek = weekStart(now);
  const today = (now.getDay() + 6) % 7;
  const current = cumulativeWeek(sessions, thisWeek).slice(0, today + 1);

  const prior: number[][] = [];
  for (let w = 1; w <= LOOKBACK; w++) {
    const start = new Date(thisWeek);
    start.setDate(start.getDate() - 7 * w);
    const week = cumulativeWeek(sessions, start);
    if (week[6] > 0) prior.push(week);
  }

  if (prior.length < MIN_WEEKS) {
    return { ready: false, current, today, weeksLogged: prior.length, weeksNeeded: MIN_WEEKS - prior.length };
  }

  const usual = Array.from({ length: 7 }, (_, d) => prior.reduce((n, w) => n + w[d], 0) / prior.length);
  const low = usual.map((v) => v * (1 - BAND));
  const high = usual.map((v) => v * (1 + BAND));
  const now_ = current[today];
  const status: PathStatus = now_ < low[today] ? 'behind' : now_ > high[today] && now_ > 0 ? 'ahead' : 'on_track';
  const projection = usual.slice(today).map((v) => Math.max(now_, now_ + (v - usual[today])));
  const setsToPath = Math.max(0, Math.ceil(low[6] - now_));

  return { ready: true, today, current, low, high, usual, projection, status, setsToPath, weeksUsed: prior.length };
}

export function pathHeadline(p: TrainingPath) {
  if (!p.ready) {
    return {
      title: 'Building your path',
      detail: `Log ${p.weeksNeeded} more ${p.weeksNeeded === 1 ? 'week' : 'weeks'} of training and your path appears here.`,
    };
  }
  const left = p.setsToPath;
  const more = `About ${left} more ${left === 1 ? 'set' : 'sets'} this week keeps you in your path.`;
  if (p.status === 'behind') return { title: 'Behind your pace', detail: left > 0 ? more : 'You are close to your usual week.' };
  if (p.status === 'ahead') return { title: 'Ahead of your pace', detail: 'Already past your usual week so far. Rest counts too.' };
  return { title: 'On track', detail: left > 0 ? more : 'You have hit your usual week.' };
}

export type MapSlug =
  | 'chest'
  | 'upper-back'
  | 'deltoids'
  | 'trapezius'
  | 'biceps'
  | 'triceps'
  | 'forearm'
  | 'abs'
  | 'obliques'
  | 'quadriceps'
  | 'hamstring'
  | 'gluteal'
  | 'adductors'
  | 'calves';

export const MUSCLE_SLUGS: Record<Muscle, MapSlug[]> = {
  chest: ['chest'],
  back: ['upper-back'],
  shoulders: ['deltoids'],
  traps: ['trapezius'],
  biceps: ['biceps'],
  triceps: ['triceps'],
  forearms: ['forearm'],
  core: ['abs', 'obliques'],
  quads: ['quadriceps'],
  hamstrings: ['hamstring'],
  glutes: ['gluteal'],
  adductors: ['adductors'],
  calves: ['calves'],
};

export function muscleForSlug(slug: string): Muscle | null {
  return MUSCLES.find((m) => (MUSCLE_SLUGS[m] as string[]).includes(slug)) ?? null;
}

export function intensity(sets: number) {
  if (sets <= 0) return 0;
  if (sets <= 5) return 1;
  if (sets < WEEKLY_SET_TARGET[0]) return 2;
  return 3;
}

export function mapData(week: Record<Muscle, number>) {
  return MUSCLES.flatMap((m) => MUSCLE_SLUGS[m].map((slug) => ({ slug, intensity: intensity(week[m]) }))).filter((d) => d.intensity > 0);
}

export function trainedMuscles(sessions: Session[]) {
  const set = new Set<Muscle>();
  for (const s of counted(sessions)) for (const e of s.exercises) if (working(e.sets).length) for (const m of anchorFor(e.name)?.muscles ?? []) set.add(m);
  return set;
}

const NAMES: Record<Muscle, string> = {
  chest: 'Chest',
  back: 'Back',
  shoulders: 'Shoulders',
  traps: 'Traps',
  biceps: 'Biceps',
  triceps: 'Triceps',
  forearms: 'Forearms',
  core: 'Core',
  quads: 'Quads',
  hamstrings: 'Hamstrings',
  glutes: 'Glutes',
  adductors: 'Adductors',
  calves: 'Calves',
};

const verb = (m: Muscle) => (m.endsWith('s') ? 'are' : 'is');

export const muscleName = (m: Muscle) => NAMES[m];

export function muscleHeadline(week: Record<Muscle, number>, trained: Set<Muscle>) {
  const pool = MUSCLES.filter((m) => trained.has(m));
  if (pool.length === 0) return 'Log a workout to light up the map.';
  const covered = pool.filter((m) => week[m] >= WEEKLY_SET_TARGET[0]).sort((a, b) => week[b] - week[a]);
  const due = pool.filter((m) => week[m] < WEEKLY_SET_TARGET[0]).sort((a, b) => week[a] - week[b]);
  if (covered.length && due.length) return `${NAMES[covered[0]]} ${verb(covered[0])} covered. ${NAMES[due[0]]} ${verb(due[0])} due.`;
  if (covered.length) return 'Every muscle you train is in the zone.';
  return `Nothing in the 10 to 20 set zone yet. ${NAMES[due[0]]} ${verb(due[0])} furthest behind.`;
}

export function muscleBreakdown(sessions: Session[], muscle: Muscle, now = new Date()) {
  const from = now.getTime() - 7 * 86400000;
  const byName = new Map<string, number>();
  for (const s of counted(sessions)) {
    if (new Date(s.date).getTime() < from) continue;
    for (const e of s.exercises) {
      if (!anchorFor(e.name)?.muscles.includes(muscle)) continue;
      const n = working(e.sets).length;
      if (n) byName.set(e.name, (byName.get(e.name) ?? 0) + n);
    }
  }
  return [...byName.entries()].map(([name, sets]) => ({ name, sets })).sort((a, b) => b.sets - a.sets);
}

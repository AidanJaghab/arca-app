import { exerciseInText, type Equipment } from './catalog';
import { muscleInText } from './series';
import type { Area, DayType, Muscle } from './types';

export type Intent =
  | { kind: 'log'; weightLb: number; reps: number; rir?: number; note?: string; text: string; warmup?: boolean; added?: boolean }
  | { kind: 'chart'; spec: ChartSpec }
  | { kind: 'exercises'; query?: string; muscle?: Muscle; equipment?: Equipment; mine?: boolean }
  | { kind: 'add_prompt' }
  | { kind: 'history'; dayTypes?: DayType[] }
  | { kind: 'new_exercise'; name: string; set?: { weightLb: number; reps: number } }
  | { kind: 'warmup' }
  | { kind: 'bodyweight'; value: number }
  | { kind: 'start'; dayType: DayType }
  | { kind: 'ambiguous_pull' }
  | { kind: 'suggest' }
  | { kind: 'next' }
  | { kind: 'undo' }
  | { kind: 'finish' }
  | { kind: 'discard' }
  | { kind: 'help' }
  | { kind: 'why' }
  | { kind: 'plates'; total: number; bar?: number; barName?: 'ez' | 'trap' | 'womens' | 'smith' }
  | { kind: 'reopen' }
  | { kind: 'rest'; seconds: number | null }
  | { kind: 'timebox'; minutes: number | null }
  | { kind: 'swap'; rest: string }
  | { kind: 'injury'; area: Area }
  | { kind: 'recovered'; area: Area }
  | { kind: 'gym'; name: string }
  | { kind: 'unknown' };

const AREA_WORDS: [Area, string[]][] = [
  ['shoulder', ['shoulder', 'shoulders', 'rotator cuff']],
  ['elbow', ['elbow', 'elbows', 'tennis elbow']],
  ['wrist', ['wrist', 'wrists']],
  ['back', ['back', 'lower back', 'low back', 'spine']],
  ['hip', ['hip', 'hips', 'groin']],
  ['knee', ['knee', 'knees']],
  ['ankle', ['ankle', 'ankles', 'achilles']],
];

const PAIN = /\b(hurt|hurts|hurting|pain|painful|sore|tweaked|injur\w*|ache|aches|aching|strain\w*|pulled|bothering|messed up)\b/;
const BETTER = /\b(better|fine|healed|good now|recovered|ok now|okay now|all good|no longer hurts|doesn't hurt|doesnt hurt)\b/;

function areaIn(t: string): Area | null {
  for (const [area, words] of AREA_WORDS) {
    if (words.some((w) => new RegExp(`\\b${w}\\b`).test(t))) return area;
  }
  return null;
}

const DAY_PHRASES: [DayType, string[]][] = [
  ['pull_1', ['pull 1', 'pull1', 'pull one', 'first pull', 'hinge', 'deadlift']],
  ['pull_2', ['pull 2', 'pull2', 'pull two', 'second pull', 'back and bicep', 'back day', 'row', 'lat', 'bicep']],
  ['push', ['push', 'chest', 'bench', 'incline', 'tricep']],
  ['shoulders', ['shoulder', 'delt', 'ohp', 'overhead press']],
  ['legs', ['leg', 'squat', 'quad', 'hamstring', 'calf', 'calves']],
];

const has = (t: string, words: string[]) => words.some((w) => new RegExp(`\\b${w}\\b`).test(t));

export function detectDay(text: string): DayType | 'ambiguous_pull' | null {
  const t = ` ${text.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ')} `;
  let best: { len: number; day: DayType } | null = null;
  for (const [day, phrases] of DAY_PHRASES) {
    for (const p of phrases) {
      if (new RegExp(`\\b${p}s?\\b`).test(t) && (!best || p.length > best.len)) best = { len: p.length, day };
    }
  }
  if (best) return best.day;
  return /\bpull/.test(t) ? 'ambiguous_pull' : null;
}

const SET = /(\d+(?:\.\d+)?)\s*(?:lbs?|pounds?)?\s*(?:x|×|\*|for|by)\s*(\d+)(?:\s*reps?)?/i;
const SET_REVERSED = /(\d+)\s*reps?\s*(?:at|@|with)\s*(\d+(?:\.\d+)?)/i;
const BODYWEIGHT = /\b(?:bw|bodyweight)\s*(?:\+\s*(\d+(?:\.\d+)?)\s*(?:lbs?|kg)?\s*)?(?:x|×|\*|for)\s*(\d+)/i;
const RIR = /(?:\brir\s*(\d+))|(?:(\d+)\s*(?:reps?\s*)?(?:left|in (?:the )?tank|rir)\b)/i;
const NOTE = /\bnote:?\s*(.+)$/i;

function parseSet(text: string): Intent | null {
  let weightLb: number;
  let reps: number;
  let rest = text;
  const bw = text.match(BODYWEIGHT);
  const fwd = text.match(SET);
  const rev = text.match(SET_REVERSED);
  if (bw) {
    weightLb = bw[1] ? Number(bw[1]) : 0;
    reps = Number(bw[2]);
    rest = text.replace(bw[0], ' ');
  } else if (rev) {
    weightLb = Number(rev[2]);
    reps = Number(rev[1]);
    rest = text.replace(rev[0], ' ');
  } else if (fwd) {
    weightLb = Number(fwd[1]);
    reps = Number(fwd[2]);
    rest = text.replace(fwd[0], ' ');
  } else {
    return null;
  }
  if (!(reps > 0) || reps > 100 || weightLb > 2000) return null;

  const noteMatch = rest.match(NOTE);
  const note = noteMatch?.[1].trim() || undefined;
  if (noteMatch) rest = rest.replace(noteMatch[0], ' ');
  const rirMatch = rest.match(RIR);
  const rirValue = rirMatch ? Number(rirMatch[1] ?? rirMatch[2]) : undefined;
  const rir = rirValue !== undefined && rirValue <= 10 ? rirValue : undefined;

  const added = Boolean(bw?.[1]) || /(^|\s)\+\s*\d/.test(text);
  return { kind: 'log', weightLb, reps, rir, note, text, ...(added ? { added } : {}) };
}

export function parseMessage(input: string): Intent {
  const text = input.trim();
  const t = text.toLowerCase();
  if (!t) return { kind: 'unknown' };

  const created = text.match(/^(?:new|create|save) exercise:?\s+(.+)$/i);
  if (created) {
    const set = parseSet(created[1]);
    const name = created[1].replace(SET, '').replace(BODYWEIGHT, '').trim();
    return { kind: 'new_exercise', name, ...(set && set.kind === 'log' ? { set: { weightLb: set.weightLb, reps: set.reps } } : {}) };
  }

  const query = parseQuery(t);
  if (query) return query;

  const warm = text.match(/^(?:w|wu|warm ?-?up)[:\s]+(.+)$/i);
  if (warm) {
    const inner = parseSet(warm[1]);
    if (inner && inner.kind === 'log') return { ...inner, warmup: true, text };
  }

  const set = parseSet(text);
  if (set) return set;

  if (/^warm ?-?ups?\??$/.test(t)) return { kind: 'warmup' };

  const weigh = t.match(/^(?:weigh(?:ed)?(?: in)?(?: at)?|body ?weight(?: is)?|bw(?: is)?|i weigh)\s*(\d+(?:\.\d+)?)\s*(?:lbs?|kg|pounds?)?$/);
  if (weigh) return { kind: 'bodyweight', value: Number(weigh[1]) };

  const plates = t.match(/^plates?\s+(\d+(?:\.\d+)?)(?:\s*(?:lbs?)?\s*(?:bar|on|with)\s*(\d+(?:\.\d+)?))?/);
  if (plates) {
    const named = t.match(/\b(ez|curl bar|trap|hex|women'?s|smith)\b/);
    const barName = named
      ? named[1] === 'curl bar' ? 'ez' : named[1] === 'hex' ? 'trap' : named[1].startsWith('women') ? 'womens' : (named[1] as 'ez' | 'trap' | 'smith')
      : undefined;
    return { kind: 'plates', total: Number(plates[1]), bar: plates[2] ? Number(plates[2]) : undefined, barName };
  }

  const gym = text.match(/^(?:gym|i'?m at|i am at|at|switch(?:ing)? to|new gym:?)\s+(.+)$/i);
  if (gym && !detectDay(gym[1])) return { kind: 'gym', name: gym[1].trim() };
  if (t === 'gym' || t === 'which gym') return { kind: 'gym', name: '' };

  const area = areaIn(t);
  if (area && BETTER.test(t)) return { kind: 'recovered', area };
  if (area && PAIN.test(t)) return { kind: 'injury', area };

  if (/^why\b/.test(t) || has(t, ['why this weight', 'where does', 'how did you get'])) return { kind: 'why' };

  if (/^(?:set )?rest(?: timer)?(?: to)? (?:auto|automatic|default)$/.test(t)) return { kind: 'rest', seconds: null };
  const restCmd = t.match(/^(?:set )?rest(?: timer)?(?: to)? (\d{1,2}):(\d{2})$/) ?? t.match(/^(?:set )?rest(?: timer)?(?: to)? (\d{1,3})\s*(s|sec|secs|seconds|m|min|mins|minutes)?$/);
  if (restCmd) {
    const seconds = restCmd[2] && /^\d/.test(restCmd[2])
      ? Number(restCmd[1]) * 60 + Number(restCmd[2])
      : restCmd[2]?.startsWith('m') || (!restCmd[2] && Number(restCmd[1]) <= 10)
        ? Number(restCmd[1]) * 60
        : Number(restCmd[1]);
    return { kind: 'rest', seconds: Math.max(15, Math.min(600, seconds)) };
  }
  if (/\b(no time limit|take my time|all the time|no rush)\b/.test(t)) return { kind: 'timebox', minutes: null };
  const box =
    t.match(/\b(?:i (?:only )?(?:have|got)|only|just|got|done in|out in|leave in|short on time,?)\s*(?:about |like |around )?(\d{1,3})\s*(?:min|mins|minutes)\b/) ??
    t.match(/^(\d{1,3})\s*(?:min|mins|minutes)(?: left| only| today)?$/);
  if (box) return { kind: 'timebox', minutes: Number(box[1]) };
  if (/\b(?:i (?:only )?have|got|only) (?:an|one) hour\b/.test(t)) return { kind: 'timebox', minutes: 60 };
  if (/\b(?:i (?:only )?have|got|only) (?:a )?half (?:an )?hour\b/.test(t)) return { kind: 'timebox', minutes: 30 };
  if (/\bshort on time\b/.test(t)) return { kind: 'timebox', minutes: 30 };
  const swap = t.match(/^(?:swap|replace|substitute|sub|alternatives?|other options|something else)\b(?:\s+out\b)?\s*(.*)$/);
  if (swap) return { kind: 'swap', rest: swap[1].trim() };
  if (/^(reopen|resume|unfinish|not done|keep going|i'?m not done)\b/.test(t) || has(t, ['reopen'])) return { kind: 'reopen' };
  if (has(t, ['undo', 'delete last', 'remove last', 'oops'])) return { kind: 'undo' };
  if (has(t, ['discard', 'cancel workout', 'scrap'])) return { kind: 'discard' };
  if (has(t, ['done', 'finish', 'finished', 'end workout', "that's it", 'thats it'])) return { kind: 'finish' };
  if (has(t, ['next', 'skip', 'move on', 'taken', 'occupied', 'busy', 'in use', 'come back'])) return { kind: 'next' };
  if (has(t, ['help', 'commands', 'how do i'])) return { kind: 'help' };
  if (has(t, ['today', "what's today", 'whats today', 'what should i', 'what do i', 'workout', 'train', 'lift'])) {
    const day = detectDay(t);
    if (day === 'ambiguous_pull') return { kind: 'ambiguous_pull' };
    if (day) return { kind: 'start', dayType: day };
    return { kind: 'suggest' };
  }

  const day = detectDay(t);
  if (day === 'ambiguous_pull') return { kind: 'ambiguous_pull' };
  if (day) return { kind: 'start', dayType: day };
  return { kind: 'unknown' };
}

export type ChartSpec =
  | { kind: 'lift'; name: string }
  | { kind: 'muscle'; muscle: Muscle }
  | { kind: 'prs'; days: number }
  | { kind: 'bodyweight' }
  | { kind: 'volume' }
  | { kind: 'strength' };

const EQUIPMENT_WORDS: Record<string, Equipment> = {
  barbell: 'barbell', dumbbell: 'dumbbell', dumbbells: 'dumbbell', machine: 'machine', machines: 'machine', cable: 'cable', cables: 'cable',
  smith: 'smith', bodyweight: 'bodyweight', kettlebell: 'kettlebell', band: 'band', bands: 'band', landmine: 'landmine',
};

function dayTypesIn(t: string): DayType[] | undefined {
  if (/\bpull ?1\b/.test(t)) return ['pull_1'];
  if (/\bpull ?2\b/.test(t)) return ['pull_2'];
  if (/\bpull\b/.test(t)) return ['pull_1', 'pull_2'];
  if (/\bpush\b/.test(t)) return ['push'];
  if (/\blegs?\b/.test(t)) return ['legs'];
  if (/\bshoulders?\b/.test(t)) return ['shoulders'];
  return undefined;
}

function parseQuery(t: string): Intent | null {
  if (/^add (?:an? |new )?exercises?$/.test(t)) return { kind: 'add_prompt' };

  if (/\b(?:what did i do|show me|show|last|previous)\b/.test(t) && /\b(?:last|previous)\s+(?:push|pull ?[12]?|legs?|shoulders?|workout|session|time i trained)\b/.test(t)) {
    return { kind: 'history', dayTypes: dayTypesIn(t.replace(/^.*?\b(?:last|previous)\b/, '')) };
  }

  const search = t.match(/^(?:find|search|look up)(?: for)?\s+(.+?)(?:\s+exercises?)?$/);
  if (search) {
    const q = search[1];
    const muscle = muscleInText(q) ?? undefined;
    const equipment = Object.entries(EQUIPMENT_WORDS).find(([w]) => new RegExp(`\\b${w}\\b`).test(q))?.[1];
    return { kind: 'exercises', query: muscle || equipment ? undefined : q, muscle, equipment };
  }
  if (/\bexercises\b|\bexercise list\b|\bmy lifts\b/.test(t)) {
    const muscle = muscleInText(t) ?? undefined;
    const equipment = Object.entries(EQUIPMENT_WORDS).find(([w]) => new RegExp(`\\b${w}\\b`).test(t))?.[1];
    const mine = /\b(my|i(?:'ve| have)? done|logged)\b/.test(t) && !muscle && !equipment;
    return { kind: 'exercises', muscle, equipment, mine };
  }

  const asking =
    /^(?:show|chart|graph|plot|see|view|how'?s|how is|how are|how has|how have)\b/.test(t) ||
    /\b(?:chart|graph|trend|progress|volume|prs|records)\b/.test(t);
  if (!asking || /\b(?:hurts?|pain|sore|tweaked|injur\w*|better|healed)\b/.test(t)) return null;
  if (/\b(?:prs?|records?|personal bests?)\b/.test(t)) {
    const days = /\bweek\b/.test(t) ? 7 : /\byear\b/.test(t) ? 365 : /\b(?:all|ever|time)\b/.test(t) ? 3650 : 30;
    return { kind: 'chart', spec: { kind: 'prs', days } };
  }
  if (/\b(?:body ?weight|weigh-?ins?|my weight)\b/.test(t)) return { kind: 'chart', spec: { kind: 'bodyweight' } };
  if (/\bstrength\b/.test(t)) return { kind: 'chart', spec: { kind: 'strength' } };
  const lift = exerciseInText(t);
  if (lift) return { kind: 'chart', spec: { kind: 'lift', name: lift.name } };
  const muscle = muscleInText(t);
  if (muscle) return { kind: 'chart', spec: { kind: 'muscle', muscle } };
  if (/\b(?:volume|sets per week|weekly sets|progress|stats)\b/.test(t)) return { kind: 'chart', spec: { kind: 'volume' } };
  return null;
}

import { BARS, isPR, planDay, planSession, platesPerSide, priorBest, restSeconds, warmupRamp } from '@/engine/coach';
import { anchorInText, currentPrescription, nextPrescription, setsLogged, suggestDay, targetSets } from '@/engine/flow';
import { setText, targetLine } from '@/engine/format';
import { parseMessage } from '@/engine/parse';
import { lastNote } from '@/engine/stats';
import { BARBELL, DAY_LABELS, DAY_TYPES, EMPHASIS_LABELS } from '@/engine/program';
import type { Area, DayType, Prescription, Session } from '@/engine/types';
import { getUnit, shown, shownLoad, toLb, weightText } from '@/engine/units';
import type { ChatAction, ChatMessage, useStore } from '@/storage/sessions';

type Store = ReturnType<typeof useStore>;
type Reply = Omit<ChatMessage, 'id'>;
export type Response = { replies: Reply[]; rest?: { seconds: number; exercise: string } };

const SHORT_LABELS: Record<DayType, string> = {
  push: 'Push',
  pull_1: 'Pull 1',
  pull_2: 'Pull 2',
  shoulders: 'Shoulders',
  legs: 'Legs',
};

export const DAY_ACTIONS: ChatAction[] = DAY_TYPES.map((d) => ({ label: SHORT_LABELS[d], send: SHORT_LABELS[d] }));

export const GREETING: Reply = {
  from: 'arca',
  text: 'What are we training?',
  actions: [{ label: "What's today?", send: "What's today?" }, ...DAY_ACTIONS],
};

const arca = (text: string, extra: Partial<Reply> = {}): Reply => ({ from: 'arca', text, ...extra });
const only = (...replies: Reply[]): Response => ({ replies });
const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function repChoices(p: Prescription, weight: number | null): ChatAction[] {
  if (weight === null) return [];
  const [lo, hi] = p.repRange;
  const reps = [...new Set([lo, Math.round((lo + hi) / 2), hi])];
  const w = weight === 0 ? 'bw' : `${shownLoad(weight)}`;
  return reps.map((r) => ({ label: `${weight === 0 ? 'BW' : shownLoad(weight)} x ${r}`, send: `${w}x${r}` }));
}

function exercisePrompt(p: Prescription, session: Session, lead = '', history: Session[] = []): Reply {
  const done = setsLogged(session, p.anchor.name);
  const progress = done > 0 ? ` (${done}/${targetSets(p)})` : '';
  const why = p.source || p.basis === 'new_gym' ? [{ label: 'Why?', send: 'why' }] : [];
  const warm =
    done === 0 && p.anchor.role === 'primary' && p.loadLb !== null && p.loadLb > 0
      ? [{ label: 'Warm-up', send: 'warmup' }]
      : [];
  const note = done === 0 ? lastNote(history, p.anchor.name) : null;
  return arca(`${lead}${p.anchor.name}${progress}: ${targetLine(p)}${note ? `\nYour note: ${note}` : ''}`, {
    actions: [...repChoices(p, p.loadLb), ...warm, ...why, { label: 'Next exercise', send: 'next' }],
  });
}

const noWorkout = () =>
  arca('No workout open. Pick a day.', {
    actions: [{ label: "What's today?", send: "What's today?" }, ...DAY_ACTIONS],
  });

const DAY_ONLY = /^(push|pull|pull ?[12]|pull (one|two)|shoulders?|legs?|back and biceps?|hinge)( day)?$/;

function skippedLine(plan: Prescription[]) {
  const skipped = plan.filter((p) => p.skipped);
  if (skipped.length === 0) return null;
  const areas = [...new Set(skipped.map((p) => p.skipped))].join(' and ');
  return arca(`Skipping ${skipped.map((p) => p.anchor.name).join(', ')} for your ${areas}.`);
}

export function respond(input: string, store: Store): Response {
  const prompt = (p: Prescription, s: Session, lead = '') => exercisePrompt(p, s, lead, store.readSessions());
  const intent = parseMessage(input);
  const open = store.readSessions().find((s) => s.status === 'in_progress');
  const plan = (s: Session) => planSession(s, store.readSessions(), store.readSettings().injuries);

  if (open && (intent.kind === 'start' || intent.kind === 'unknown') && !DAY_ONLY.test(input.trim().toLowerCase())) {
    const named = anchorInText(input, open.dayType);
    const p = named ? plan(open).find((x) => x.anchor.name === named.name) : undefined;
    if (p) {
      store.setFocus(open.id, p.anchor.name);
      return only(prompt(p, open, p.skipped ? `Heads up, this loads your ${p.skipped}. ` : ''));
    }
  }

  switch (intent.kind) {
    case 'log': {
      if (!open) return only(noWorkout());
      const prescriptions = plan(open);
      const named = anchorInText(intent.text, open.dayType);
      const current = named
        ? prescriptions.find((p) => p.anchor.name === named.name)
        : currentPrescription(prescriptions, open);
      if (!current) return only(arca('All exercises done.', { actions: [{ label: 'Finish workout', send: 'done' }] }));

      const set = {
        weightLb: intent.weightLb === 0 ? 0 : toLb(intent.weightLb),
        reps: intent.reps,
        rir: intent.rir,
        note: intent.note,
        loggedAt: new Date().toISOString(),
        ...(intent.warmup ? { type: 'warmup' as const } : {}),
      };
      if (intent.warmup) {
        store.logSet(open.id, current.anchor.name, set);
        return only(arca(`${current.anchor.name} ${setText(set)}`));
      }
      const before = priorBest(store.readSessions(), current.anchor.name, set.loggedAt);
      const updated = store.logSet(open.id, current.anchor.name, set);
      const pr = before && isPR(store.readSessions(), current.anchor.name, set) ? `\nNew PR. Beat ${setText(before)}.` : '';
      const count = setsLogged(updated, current.anchor.name);
      const target = targetSets(current);
      const logged = `${current.anchor.name} ${setText(set)} (${count}/${target})${pr}`;
      const rest = {
        seconds: Math.round(restSeconds(current) * (store.readSettings().restScale ?? 1)),
        exercise: current.anchor.name,
      };

      if (count < target) {
        return {
          replies: [arca(logged, { actions: [...repChoices(current, set.weightLb), { label: 'Next exercise', send: 'next' }] })],
          rest,
        };
      }
      const next = nextPrescription(plan(updated), updated, current.anchor.name);
      if (!next || setsLogged(updated, next.anchor.name) >= targetSets(next)) {
        store.setFocus(open.id, undefined);
        return only(arca(`${logged}\nAll exercises done.`, { actions: [{ label: 'Finish workout', send: 'done' }] }));
      }
      store.setFocus(open.id, next.anchor.name);
      return { replies: [prompt(next, updated, `${logged}\nNext: `)], rest: { ...rest, exercise: next.anchor.name } };
    }

    case 'start': {
      if (open && open.dayType === intent.dayType) {
        const current = currentPrescription(plan(open), open);
        return only(current ? prompt(current, open) : noWorkout());
      }
      if (open) {
        return only(arca(`${DAY_LABELS[open.dayType]} is still open.`, {
          actions: [
            { label: 'Finish it', send: 'done' },
            { label: 'Discard it', send: 'discard' },
          ],
        }));
      }
      const { emphasis } = planDay(intent.dayType, store.readSessions(), store.readSettings().gym);
      const session = store.start(intent.dayType, emphasis);
      const prescriptions = plan(session);
      const first = currentPrescription(prescriptions, session);
      const skipped = skippedLine(prescriptions);
      return only(
        arca('', { card: { sessionId: session.id } }),
        ...(skipped ? [skipped] : []),
        first ? prompt(first, session) : arca('Every lift today is skipped. Try another day.'),
      );
    }

    case 'ambiguous_pull':
      return only(arca('Which pull?', {
        actions: [
          { label: 'Pull 1', send: 'Pull 1' },
          { label: 'Pull 2', send: 'Pull 2' },
        ],
      }));

    case 'suggest': {
      if (open) {
        const current = currentPrescription(plan(open), open);
        if (current) return only(prompt(current, open));
      }
      const d = suggestDay(store.readSessions());
      const { emphasis } = planDay(d, store.readSessions());
      return only(arca(`Today: ${DAY_LABELS[d]} · ${EMPHASIS_LABELS[emphasis]}`, {
        actions: [{ label: `Start ${SHORT_LABELS[d]}`, send: SHORT_LABELS[d] }, ...DAY_ACTIONS.filter((a) => a.send !== SHORT_LABELS[d])],
      }));
    }

    case 'next': {
      if (!open) return only(noWorkout());
      const prescriptions = plan(open);
      const current = currentPrescription(prescriptions, open);
      const next = current ? nextPrescription(prescriptions, open, current.anchor.name) : null;
      if (!next) return only(arca('Last exercise.', { actions: [{ label: 'Finish workout', send: 'done' }] }));
      store.setFocus(open.id, next.anchor.name);
      const unfinished = current && !current.skipped && setsLogged(open, current.anchor.name) < targetSets(current);
      return only(prompt(next, open, unfinished ? `${current.anchor.name} comes back after this.\nNext: ` : 'Next: '));
    }

    case 'why': {
      if (!open) return only(arca('Start a workout and ask why on any lift.'));
      const current = currentPrescription(plan(open), open);
      if (!current) return only(arca('No lift in progress.'));
      const from = current.source
        ? `\nFrom ${day(current.source.date)}: ${current.source.sets.map(setText).join(', ')}`
        : '';
      return only(arca(`${current.anchor.name}: ${current.reason}${from}`));
    }

    case 'warmup': {
      if (!open) return only(noWorkout());
      const current = currentPrescription(plan(open), open);
      if (!current) return only(arca('No lift in progress.'));
      if (current.loadLb === null || current.loadLb === 0) {
        return only(arca(`${current.anchor.name}: start light and add weight each set of 5 until it feels like you have 2 reps left.`));
      }
      const ramp = warmupRamp(current.loadLb, BARBELL.has(current.anchor.name));
      const lines = ramp.map((r) => `${shownLoad(r.weightLb)} x ${r.reps}`).join(', ');
      return only(arca(`${current.anchor.name} warm-up to ${weightText(current.loadLb, true)}: ${lines}. Log each with w first, like w ${shownLoad(ramp[0].weightLb)}x${ramp[0].reps}.`, {
        actions: ramp.map((r) => ({ label: `w ${shownLoad(r.weightLb)} x ${r.reps}`, send: `w ${shownLoad(r.weightLb)}x${r.reps}` })),
      }));
    }

    case 'bodyweight': {
      const lb = toLb(intent.value);
      const previous = store.readSettings().bodyweights?.at(-1);
      store.logBodyweight(lb);
      const change = previous ? shown(lb) - shown(previous.lb) : 0;
      const delta = previous ? ` (${change >= 0 ? '+' : ''}${Math.round(change * 10) / 10} since last time)` : '';
      return only(arca(`Bodyweight ${shown(lb)} ${getUnit()} saved${delta}.`));
    }

    case 'plates': {
      const unit = getUnit();
      if (intent.barName === 'smith' && intent.bar === undefined) {
        return only(arca(`Smith bars range from about 15 to 45 ${unit}, it's usually printed on the machine. Say "plates ${intent.total} bar 25" with yours.`));
      }
      const named = intent.barName && intent.barName !== 'smith' ? BARS[intent.barName] : null;
      const bar = intent.bar ?? (named ? named[unit] : BARS.standard[unit]);
      const label = intent.bar !== undefined ? `${bar} ${unit} bar` : named ? `${named.label} (${bar} ${unit})` : `${bar} ${unit} bar`;
      const result = platesPerSide(intent.total, bar);
      if (!result) return only(arca(`${intent.total} ${unit} is lighter than the ${label}.`));
      const side = result.plates.length > 0 ? `${result.plates.join(' + ')} each side` : 'just the bar';
      const short = result.leftover > 0 ? ` (${result.leftover} ${unit} short, no plate that small)` : '';
      return only(arca(`${intent.total} ${unit} on the ${label}: ${side}${short}`, {
        actions: named || intent.bar !== undefined ? [] : [
          { label: 'EZ bar', send: `plates ${intent.total} ez` },
          { label: 'Trap bar', send: `plates ${intent.total} trap` },
        ],
      }));
    }

    case 'injury': {
      store.addInjury(intent.area);
      const area: Area = intent.area;
      const note = 'Sharp pain or pain that lasts more than a few days is worth getting checked by a physio or doctor.';
      if (!open) {
        return only(arca(`Noted. I'll skip lifts that load your ${area} until you say "${area} is better". ${note}`));
      }
      const prescriptions = plan(open);
      const skipped = prescriptions.filter((p) => p.skipped === area).map((p) => p.anchor.name);
      const list = skipped.length > 0 ? `Skipping ${skipped.join(', ')}.` : 'Nothing today loads it.';
      if (prescriptions.find((p) => p.anchor.name === open.focus)?.skipped) store.setFocus(open.id, undefined);
      const refreshed = store.readSessions().find((s) => s.id === open.id) ?? open;
      const current = currentPrescription(prescriptions, refreshed);
      return only(
        arca(`Noted. ${list} Say "${area} is better" when it is. ${note}`),
        ...(current ? [prompt(current, refreshed, 'Next: ')] : []),
      );
    }

    case 'recovered':
      store.clearInjury(intent.area);
      return only(arca(`Good. ${cap(intent.area)} lifts are back in.`));

    case 'gym': {
      if (!intent.name) {
        const gym = store.readSettings().gym;
        return only(arca(gym ? `Gym: ${gym}. Say "gym <name>" to switch.` : 'No gym set. Say "gym <name>", like gym Equinox.'));
      }
      store.setGym(intent.name);
      const text = `Gym set to ${intent.name}. Machine weights are tracked separately here. Free weights carry over.`;
      const refreshed = store.readSessions().find((s) => s.status === 'in_progress');
      const current = refreshed ? currentPrescription(plan(refreshed), refreshed) : null;
      return only(arca(text), ...(current && refreshed ? [prompt(current, refreshed)] : []));
    }

    case 'undo': {
      if (!open) return only(noWorkout());
      const removed = store.undoLast(open.id);
      if (!removed) return only(arca('Nothing to undo.'));
      store.setFocus(open.id, removed.exercise);
      return only(arca(`Removed ${removed.exercise} ${setText(removed.set)}`));
    }

    case 'finish': {
      if (!open) return only(noWorkout());
      const sets = open.exercises.reduce((n, e) => n + e.sets.length, 0);
      if (sets === 0) {
        store.discard(open.id);
        return only(arca('Nothing logged. Closed.'));
      }
      store.finish(open.id);
      const next = planDay(open.dayType, store.readSessions()).emphasis;
      return only(arca(`Next ${DAY_LABELS[open.dayType]}: ${EMPHASIS_LABELS[next]}.`, {
        summary: { sessionId: open.id },
        actions: [{ label: "What's today?", send: "What's today?" }],
      }));
    }

    case 'reopen': {
      if (open) return only(arca(`You already have ${DAY_LABELS[open.dayType]} open.`));
      const last = store.readSessions().filter((x) => x.status === 'completed').sort((a, b) => b.date.localeCompare(a.date))[0];
      if (!last || Date.now() - new Date(last.finishedAt ?? last.date).getTime() > 12 * 3600000) {
        return only(arca('Nothing to reopen. You can reopen a workout up to 12 hours after finishing it.'));
      }
      store.reopen(last.id);
      const reopened = store.readSessions().find((x) => x.id === last.id) ?? last;
      const current = currentPrescription(plan(reopened), reopened);
      return only(
        arca(`Reopened ${DAY_LABELS[last.dayType]}.`, { card: { sessionId: last.id } }),
        ...(current ? [prompt(current, reopened)] : []),
      );
    }

    case 'discard': {
      if (!open) return only(noWorkout());
      store.discard(open.id);
      return only(arca('Discarded.'));
    }

    case 'help':
      return only(arca(
        [
          'Days: push, pull 1, pull 2, shoulders, legs',
          'Sets: 225x5 · 225x5 2 left · bw x 10 · curl 30x12 · 185x8 note: seat 4',
          'Switch lift: say its name, like lat pulldown',
          'Warm-up sets: w 135x5 · warmup',
          'why · plates 225 · plates 95 ez · gym Equinox · weigh 182 · my shoulder hurts · shoulder is better',
          'machine taken · reopen',
          'next · undo · done · discard',
        ].join('\n'),
      ));

    default:
      return only(arca('Questions are coming soon. Try a day, a set like 225x5, or help.', {
        actions: [{ label: 'Help', send: 'help' }],
      }));
  }
}

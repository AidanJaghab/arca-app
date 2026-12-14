import { planDay, planSession } from '@/engine/coach';
import { anchorInText, currentPrescription, nextPrescription, setsLogged, suggestDay, targetSets } from '@/engine/flow';
import { setText, targetLine } from '@/engine/format';
import { parseMessage } from '@/engine/parse';
import { DAY_LABELS, DAY_TYPES, EMPHASIS_LABELS } from '@/engine/program';
import type { DayType, Emphasis, Prescription, Session } from '@/engine/types';
import type { ChatAction, ChatMessage, useStore } from '@/storage/sessions';

type Store = ReturnType<typeof useStore>;
type Reply = Omit<ChatMessage, 'id'>;

const SHORT_LABELS: Record<DayType, string> = {
  push: 'Push',
  pull_1: 'Pull 1',
  pull_2: 'Pull 2',
  shoulders: 'Shoulders',
  legs: 'Legs',
};

export const ABOUT: Record<Emphasis, string> = {
  calibration: 'First time on this day, so we find honest starting weights. Stop every lift with about 2 reps left.',
  heavy: 'Heavy day: fewer reps, more weight, long rests.',
  moderate_hypertrophy: 'Moderate day: one heavier set, then moderate reps.',
  high_volume: 'High volume day: one lighter primer, then high reps.',
};

export const DAY_ACTIONS: ChatAction[] = DAY_TYPES.map((d) => ({ label: SHORT_LABELS[d], send: SHORT_LABELS[d] }));

export const GREETING: Reply = {
  from: 'arca',
  text: "I'm Arca. Tell me what you're training, or ask what's today. Log sets by typing them, like 225x5.",
  actions: [{ label: "What's today?", send: "What's today?" }, ...DAY_ACTIONS],
};

const arca = (text: string, extra: Partial<Reply> = {}): Reply => ({ from: 'arca', text, ...extra });

function repChoices(p: Prescription, weight: number | null): ChatAction[] {
  if (weight === null) return [];
  const [lo, hi] = p.repRange;
  const reps = [...new Set([lo, Math.round((lo + hi) / 2), hi])];
  const w = weight === 0 ? 'bw' : `${weight}`;
  return reps.map((r) => ({ label: `${weight === 0 ? 'BW' : weight} x ${r}`, send: `${w}x${r}` }));
}

function exercisePrompt(p: Prescription, session: Session, lead = ''): Reply {
  const done = setsLogged(session, p.anchor.name);
  const progress = done > 0 ? ` (${done} of ${targetSets(p)} sets done)` : '';
  const hint = p.loadLb === null ? ' Type your set like 135x5.' : '';
  return arca(`${lead}${p.anchor.name}${progress}: ${targetLine(p)}. ${p.reason}${hint}`, {
    actions: [...repChoices(p, p.loadLb), { label: 'Next exercise', send: 'next' }],
  });
}

function openSession(store: Store) {
  return store.readSessions().find((s) => s.status === 'in_progress');
}

const noWorkout = () =>
  arca('No workout is open. Which day are you training?', {
    actions: [{ label: "What's today?", send: "What's today?" }, ...DAY_ACTIONS],
  });

export function respond(input: string, store: Store): Reply[] {
  const intent = parseMessage(input);
  const open = openSession(store);

  switch (intent.kind) {
    case 'log': {
      if (!open) return [noWorkout()];
      const plan = planSession(open, store.readSessions());
      const named = anchorInText(intent.text, open.dayType);
      const current = named ? plan.find((p) => p.anchor.name === named.name) : currentPrescription(plan, open);
      if (!current) {
        return [arca('Every exercise is done. Name the exercise to add another set, or say done to finish.', {
          actions: [{ label: 'Finish workout', send: 'done' }],
        })];
      }
      const set = {
        weightLb: intent.weightLb,
        reps: intent.reps,
        rir: intent.rir,
        note: intent.note,
        loggedAt: new Date().toISOString(),
      };
      const updated = store.logSet(open.id, current.anchor.name, set);
      const count = setsLogged(updated, current.anchor.name);
      const target = targetSets(current);
      const logged = `Logged ${current.anchor.name}: ${setText(set)} (set ${count} of ${target}).`;
      if (count < target) {
        return [arca(logged, {
          actions: [...repChoices(current, set.weightLb), { label: 'Next exercise', send: 'next' }],
        })];
      }
      const next = nextPrescription(plan, updated, current.anchor.name);
      if (!next || setsLogged(updated, next.anchor.name) >= targetSets(next)) {
        store.setFocus(open.id, undefined);
        return [arca(`${logged} That's every exercise. Say done to save the workout.`, {
          actions: [{ label: 'Finish workout', send: 'done' }],
        })];
      }
      store.setFocus(open.id, next.anchor.name);
      return [exercisePrompt(next, updated, `${logged}\n\nNext up: `)];
    }

    case 'start': {
      if (open && open.dayType === intent.dayType) {
        const current = currentPrescription(planSession(open, store.readSessions()), open);
        return current ? [exercisePrompt(current, open, "You're already on this one. ")] : [noWorkout()];
      }
      if (open) {
        return [arca(`Your ${DAY_LABELS[open.dayType]} workout is still open. Finish it or discard it first.`, {
          actions: [
            { label: 'Finish it', send: 'done' },
            { label: 'Discard it', send: 'discard' },
          ],
        })];
      }
      const { emphasis } = planDay(intent.dayType, store.readSessions());
      const session = store.start(intent.dayType, emphasis);
      const first = planSession(session, store.readSessions())[0];
      return [
        arca(`${DAY_LABELS[intent.dayType]}, ${EMPHASIS_LABELS[emphasis].toLowerCase()} day. ${ABOUT[emphasis]}`, {
          card: { sessionId: session.id },
        }),
        exercisePrompt(first, session, 'First up: '),
      ];
    }

    case 'ambiguous_pull':
      return [arca('Pull 1 (hinge) or Pull 2 (back and biceps)?', {
        actions: [
          { label: 'Pull 1', send: 'Pull 1' },
          { label: 'Pull 2', send: 'Pull 2' },
        ],
      })];

    case 'suggest': {
      if (open) {
        const current = currentPrescription(planSession(open, store.readSessions()), open);
        if (current) return [exercisePrompt(current, open, `You're mid ${DAY_LABELS[open.dayType]}. `)];
      }
      const day = suggestDay(store.readSessions());
      const { emphasis } = planDay(day, store.readSessions());
      return [arca(
        `Today: ${DAY_LABELS[day]}, ${EMPHASIS_LABELS[emphasis].toLowerCase()} day. It's the one you've gone longest without.`,
        { actions: [{ label: `Start ${SHORT_LABELS[day]}`, send: SHORT_LABELS[day] }, ...DAY_ACTIONS.filter((a) => a.send !== SHORT_LABELS[day])] },
      )];
    }

    case 'next': {
      if (!open) return [noWorkout()];
      const plan = planSession(open, store.readSessions());
      const current = currentPrescription(plan, open);
      const next = current ? nextPrescription(plan, open, current.anchor.name) : null;
      if (!next) {
        return [arca("That's the last exercise. Say done to save the workout.", {
          actions: [{ label: 'Finish workout', send: 'done' }],
        })];
      }
      store.setFocus(open.id, next.anchor.name);
      return [exercisePrompt(next, open, 'Next up: ')];
    }

    case 'undo': {
      if (!open) return [noWorkout()];
      const removed = store.undoLast(open.id);
      if (!removed) return [arca('Nothing logged yet, so nothing to undo.')];
      store.setFocus(open.id, removed.exercise);
      return [arca(`Removed ${removed.exercise}: ${setText(removed.set)}.`)];
    }

    case 'finish': {
      if (!open) return [noWorkout()];
      const sets = open.exercises.reduce((n, e) => n + e.sets.length, 0);
      if (sets === 0) {
        store.discard(open.id);
        return [arca('Nothing was logged, so I closed it without saving.')];
      }
      store.finish(open.id);
      const next = planDay(open.dayType, store.readSessions()).emphasis;
      return [arca(
        `Saved. ${sets} sets across ${open.exercises.length} exercises. Next ${DAY_LABELS[open.dayType]} day is ${EMPHASIS_LABELS[next].toLowerCase()}.`,
        { actions: [{ label: "What's next time?", send: "What's today?" }] },
      )];
    }

    case 'discard': {
      if (!open) return [noWorkout()];
      store.discard(open.id);
      return [arca(`Discarded your ${DAY_LABELS[open.dayType]} workout. Nothing was saved.`)];
    }

    case 'help':
      return [arca(
        'Name a day to start (push, pull 1, pull 2, shoulders, legs). Log sets like 225x5, 225 for 5, 2 left, or bw x 10. Add "note: seat 4" to save a note. Put an exercise name in front to log to it, like curl 30x12. Say next, undo, done or discard.',
      )];

    default:
      return [arca(
        "I can't answer questions yet. That comes with the AI coach. For now, name a day, log a set like 225x5, or say next, undo or done.",
        { actions: [{ label: 'Help', send: 'help' }] },
      )];
  }
}

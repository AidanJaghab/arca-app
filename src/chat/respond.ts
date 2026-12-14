import { planDay, planSession } from '@/engine/coach';
import { anchorInText, currentPrescription, nextPrescription, setsLogged, suggestDay, targetSets } from '@/engine/flow';
import { setText, targetLine } from '@/engine/format';
import { parseMessage } from '@/engine/parse';
import { DAY_LABELS, DAY_TYPES, EMPHASIS_LABELS } from '@/engine/program';
import type { DayType, Prescription, Session } from '@/engine/types';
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

export const DAY_ACTIONS: ChatAction[] = DAY_TYPES.map((d) => ({ label: SHORT_LABELS[d], send: SHORT_LABELS[d] }));

export const GREETING: Reply = {
  from: 'arca',
  text: 'What are we training?',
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
  const progress = done > 0 ? ` (${done}/${targetSets(p)})` : '';
  return arca(`${lead}${p.anchor.name}${progress}: ${targetLine(p)}`, {
    actions: [...repChoices(p, p.loadLb), { label: 'Next exercise', send: 'next' }],
  });
}

function openSession(store: Store) {
  return store.readSessions().find((s) => s.status === 'in_progress');
}

const noWorkout = () =>
  arca('No workout open. Pick a day.', {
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
        return [arca('All exercises done.', {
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
      const logged = `${current.anchor.name} ${setText(set)} (${count}/${target})`;
      if (count < target) {
        return [arca(logged, {
          actions: [...repChoices(current, set.weightLb), { label: 'Next exercise', send: 'next' }],
        })];
      }
      const next = nextPrescription(plan, updated, current.anchor.name);
      if (!next || setsLogged(updated, next.anchor.name) >= targetSets(next)) {
        store.setFocus(open.id, undefined);
        return [arca(`${logged}\nAll exercises done.`, {
          actions: [{ label: 'Finish workout', send: 'done' }],
        })];
      }
      store.setFocus(open.id, next.anchor.name);
      return [exercisePrompt(next, updated, `${logged}\nNext: `)];
    }

    case 'start': {
      if (open && open.dayType === intent.dayType) {
        const current = currentPrescription(planSession(open, store.readSessions()), open);
        return current ? [exercisePrompt(current, open)] : [noWorkout()];
      }
      if (open) {
        return [arca(`${DAY_LABELS[open.dayType]} is still open.`, {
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
        arca('', { card: { sessionId: session.id } }),
        exercisePrompt(first, session),
      ];
    }

    case 'ambiguous_pull':
      return [arca('Which pull?', {
        actions: [
          { label: 'Pull 1', send: 'Pull 1' },
          { label: 'Pull 2', send: 'Pull 2' },
        ],
      })];

    case 'suggest': {
      if (open) {
        const current = currentPrescription(planSession(open, store.readSessions()), open);
        if (current) return [exercisePrompt(current, open)];
      }
      const day = suggestDay(store.readSessions());
      const { emphasis } = planDay(day, store.readSessions());
      return [arca(
        `Today: ${DAY_LABELS[day]} · ${EMPHASIS_LABELS[emphasis]}`,
        { actions: [{ label: `Start ${SHORT_LABELS[day]}`, send: SHORT_LABELS[day] }, ...DAY_ACTIONS.filter((a) => a.send !== SHORT_LABELS[day])] },
      )];
    }

    case 'next': {
      if (!open) return [noWorkout()];
      const plan = planSession(open, store.readSessions());
      const current = currentPrescription(plan, open);
      const next = current ? nextPrescription(plan, open, current.anchor.name) : null;
      if (!next) {
        return [arca('Last exercise.', {
          actions: [{ label: 'Finish workout', send: 'done' }],
        })];
      }
      store.setFocus(open.id, next.anchor.name);
      return [exercisePrompt(next, open, 'Next: ')];
    }

    case 'undo': {
      if (!open) return [noWorkout()];
      const removed = store.undoLast(open.id);
      if (!removed) return [arca('Nothing to undo.')];
      store.setFocus(open.id, removed.exercise);
      return [arca(`Removed ${removed.exercise} ${setText(removed.set)}`)];
    }

    case 'finish': {
      if (!open) return [noWorkout()];
      const sets = open.exercises.reduce((n, e) => n + e.sets.length, 0);
      if (sets === 0) {
        store.discard(open.id);
        return [arca('Nothing logged. Closed.')];
      }
      store.finish(open.id);
      const next = planDay(open.dayType, store.readSessions()).emphasis;
      return [arca(
        `Saved. ${sets} sets. Next ${DAY_LABELS[open.dayType]}: ${EMPHASIS_LABELS[next]}.`,
        { actions: [{ label: "What's today?", send: "What's today?" }] },
      )];
    }

    case 'discard': {
      if (!open) return [noWorkout()];
      store.discard(open.id);
      return [arca('Discarded.')];
    }

    case 'help':
      return [arca(
        'Days: push, pull 1, pull 2, shoulders, legs\nSets: 225x5 · 225x5 2 left · bw x 10 · curl 30x12 · 185x8 note: seat 4\nCommands: next · undo · done · discard',
      )];

    default:
      return [arca(
        'Questions are coming soon. Try a day, a set like 225x5, or next, undo, done.',
        { actions: [{ label: 'Help', send: 'help' }] },
      )];
  }
}

import { BARS, isPR, minutesLeft, planDay, planSession, platesPerSide, priorBest, restSeconds, warmupRamp } from '@/engine/coach';
import { anchorInText, currentPrescription, nextPrescription, setsLogged, suggestDay, targetSets } from '@/engine/flow';
import { restText, setText, targetLine } from '@/engine/format';
import { alternatives, EQUIPMENT_LABELS, exerciseInText, exerciseMatch, findExercise, isBodyweight, searchExercises, splitSwap } from '@/engine/catalog';
import { parseMessage } from '@/engine/parse';
import { lastNote, plateauFor } from '@/engine/stats';
import { lastSession, liftSeries, loggedExercises, muscleSeries, prsSince, strengthSeries, weeklyVolume } from '@/engine/series';
import type { ChartSpec } from '@/engine/parse';
import { BARBELL, DAY_LABELS, DAY_TYPES, EMPHASIS_LABELS, TEMPLATES } from '@/engine/program';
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
  const stall = done === 0 ? plateauFor(history, p.anchor.name) : null;
  const stallLine = stall ? `\nNo new best in ${stall.sessionsSince} sessions (best ${setText(stall.best)}). Options are on its page in Exercises.` : '';
  return arca(`${lead}${p.anchor.name}${progress}: ${targetLine(p)}${note ? `\nYour note: ${note}` : ''}${stallLine}`, {
    actions: [...repChoices(p, p.loadLb), ...warm, ...why, { label: 'Next exercise', send: 'next' }, { label: 'Swap', send: `swap ${p.anchor.name}` }],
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

  const pending = open?.pendingSwap;
  if (open && pending) store.setPendingSwap(open.id, undefined);

  const applySwap = (s: Session, name: string, targetName: string) => {
    const original = Object.entries(s.swaps ?? {}).find(([, to]) => to === name)?.[0] ?? name;
    if (TEMPLATES[s.dayType].some((a) => a.name === original)) store.swap(s.id, original, targetName);
    else store.replaceExtra(s.id, name, targetName);
    const refreshed = store.readSessions().find((x) => x.id === s.id) ?? s;
    return { session: refreshed, p: plan(refreshed).find((x) => x.anchor.name === targetName) ?? null };
  };

  type Resolved = { p: Prescription; session: Session; added: boolean; swappedFrom?: string };

  const resolve = (text: string, s: Session): Resolved | { ask: Reply } | null => {
    const prescriptions = plan(s);
    const clean = text.replace(/\bnote:?.*$/i, '');
    const match = exerciseMatch(clean, prescriptions.map((x) => x.anchor.name));
    if (match) {
      let found = match.exercise;
      if (match.variant.length > 0) {
        const variantName = [...match.variant.map((w) => w.charAt(0).toUpperCase() + w.slice(1)), found.name].join(' ');
        const existing = findExercise(variantName);
        if (existing) found = existing;
        else {
          const setPart = text.match(/\b(?:bw\s*(?:\+\s*\d+(?:\.\d+)?)?\s*[x×]\s*\d+|\d+(?:\.\d+)?\s*[x×]\s*\d+)/i)?.[0] ?? '';
          const plain = text.replace(new RegExp(`\\b${match.variant.join('\\s+')}\\s+`, 'i'), '').trim();
          return {
            ask: arca(`Log it as ${found.name}, or save ${variantName} as its own exercise?`, {
              actions: [
                { label: found.name, send: plain },
                { label: `New: ${variantName}`, send: `new exercise ${variantName}${setPart ? ` ${setPart}` : ''}` },
              ],
            }),
          };
        }
      }
      if (pending && pending !== found.name && prescriptions.some((x) => x.anchor.name === pending)) {
        const swapped = applySwap(s, pending, found.name);
        if (swapped.p) return { p: swapped.p, session: swapped.session, added: false, swappedFrom: pending };
      }
      const hit = prescriptions.find((x) => x.anchor.name === found.name);
      if (hit) return { p: hit, session: s, added: false };
      store.addExtra(s.id, found.name);
      const refreshed = store.readSessions().find((x) => x.id === s.id) ?? s;
      const p = plan(refreshed).find((x) => x.anchor.name === found.name);
      return p ? { p, session: refreshed, added: true } : null;
    }
    const named = anchorInText(clean, s.dayType);
    const p = named ? prescriptions.find((x) => x.anchor.name === named.name) : undefined;
    return p ? { p, session: s, added: false } : null;
  };

  if (open && ['start', 'unknown', 'ambiguous_pull', 'suggest'].includes(intent.kind) && !DAY_ONLY.test(input.trim().toLowerCase())) {
    const r = resolve(input, open);
    if (r && 'ask' in r) return only(r.ask);
    if (r) {
      if (!r.added && !r.swappedFrom) store.setFocus(open.id, r.p.anchor.name);
      const lead = r.swappedFrom ? `Swapped ${r.swappedFrom} for ${r.p.anchor.name}.\n` : r.added ? 'Added to today. ' : r.p.skipped ? `Heads up, this loads your ${r.p.skipped}. ` : '';
      return only(prompt(r.p, r.session, lead));
    }
  }

  switch (intent.kind) {
    case 'chart':
      return only(chartReply(intent.spec, store));

    case 'exercises': {
      if (intent.mine) {
        const logged = loggedExercises(store.readSessions());
        if (logged.length === 0) return only(arca('Nothing logged yet. Start a workout and your exercises show up here.', { actions: DAY_ACTIONS }));
        return only(
          arca(`You've logged ${logged.length} exercises. Tap one for its chart.`, {
            list: {
              title: 'Your exercises',
              items: logged.map((e) => ({
                name: e.name,
                detail: `${e.sessions} ${e.sessions === 1 ? 'workout' : 'workouts'} · last ${new Date(e.last).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`,
                value: e.value === null ? undefined : e.unit === 'lb' ? `${shown(e.value)} ${getUnit()}` : `${e.value} reps`,
              })),
            },
          }),
        );
      }
      const found = searchExercises(intent.query ?? '', { muscle: intent.muscle, equipment: intent.equipment });
      const label = [intent.equipment ? EQUIPMENT_LABELS[intent.equipment] : '', intent.muscle ?? '', intent.query ?? ''].filter(Boolean).join(' ');
      if (found.length === 0) return only(arca(`No exercises match ${label || 'that'}.`));
      return only(
        arca(`${found.length} ${label} exercises${found.length > 15 ? ', top 15 shown' : ''}. Tap one to see it, or type its name during a workout to add it.`, {
          list: {
            title: label ? `${label.charAt(0).toUpperCase()}${label.slice(1)} exercises` : 'Exercises',
            items: found.slice(0, 15).map((e) => ({ name: e.name, detail: `${EQUIPMENT_LABELS[e.equipment]} · ${e.muscles.join(', ')}` })),
          },
        }),
      );
    }

    case 'add_prompt':
      return only(
        open
          ? arca('Type the exercise name, like hack squat or cable fly, and it goes into today. Add a set too, like hack squat 180x10.')
          : arca('Start a workout first, then type any exercise name to add it.', { actions: DAY_ACTIONS }),
      );

    case 'history': {
      const all = store.readSessions();
      const types = intent.dayTypes;
      const last = types ? types.map((d) => lastSession(all, d)).filter((x): x is Session => x !== null).sort((a, b) => b.date.localeCompare(a.date))[0] : lastSession(all);
      if (!last) return only(arca(types ? `No ${types.map((d) => SHORT_LABELS[d]).join(' or ')} workouts yet.` : 'No workouts yet.'));
      const when = new Date(last.date).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
      return only(arca(`Last ${SHORT_LABELS[last.dayType]}, ${when}:`, { past: { sessionId: last.id } }));
    }

    case 'log': {
      if (!open) return only(noWorkout());
      const r = resolve(intent.text, open);
      if (r && 'ask' in r) return only(r.ask);
      const current = r ? r.p : currentPrescription(plan(open), open);
      if (!current) return only(arca('All exercises done.', { actions: [{ label: 'Finish workout', send: 'done' }] }));

      const set = {
        weightLb: intent.weightLb === 0 ? 0 : toLb(intent.weightLb),
        reps: intent.reps,
        rir: intent.rir,
        note: intent.note,
        loggedAt: new Date().toISOString(),
        ...(intent.warmup ? { type: 'warmup' as const } : {}),
      };
      if (isBodyweight(current.anchor.name) && !intent.added && set.weightLb > 100) {
        return only(
          arca(`${shown(set.weightLb)} ${getUnit()} added to ${current.anchor.name}? For a weighted set type bw+${shown(set.weightLb)}x${set.reps}. For another lift, put its name first.`, {
            actions: [
              { label: `${current.anchor.name} BW × ${set.reps}`, send: `bw x ${set.reps}` },
              { label: `BW+${shown(set.weightLb)} × ${set.reps}`, send: `bw+${shown(set.weightLb)}x${set.reps}` },
            ],
          }),
        );
      }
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
        seconds: store.readSettings().restSeconds ?? Math.round(restSeconds(current) * (store.readSettings().restScale ?? 1)),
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
      const inline = input.match(/(\d{1,3})\s*(?:min|mins|minutes)\b/i);
      if (inline) store.setTimebox(null, Number(inline[1]));
      const { emphasis } = planDay(intent.dayType, store.readSessions(), store.readSettings().gym);
      const session = store.start(intent.dayType, emphasis);
      const prescriptions = plan(session);
      const first = currentPrescription(prescriptions, session);
      const skipped = skippedLine(prescriptions);
      const swapped = prescriptions.filter((p) => p.autoSwap);
      const cut = prescriptions.filter((p) => p.cut);
      const notes = [
        swapped.length ? `No ${swapped.map((p) => p.autoSwap?.missing.replace('_', ' ')).filter((v, i, a) => a.indexOf(v) === i).join(' or ')} here, so ${swapped.map((p) => `${p.anchor.name} replaces ${p.autoSwap?.from}`).join(', ')}.` : '',
        session.timebox ? `Fit to ${session.timebox.minutes} minutes${cut.length ? `, cut ${cut.map((p) => p.anchor.name).join(', ')}` : ''}.` : '',
      ].filter(Boolean);
      return only(
        arca('', { card: { sessionId: session.id } }),
        ...(notes.length ? [arca(notes.join('\n'))] : []),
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
      const reply = prompt(next, open, unfinished ? `${current.anchor.name} comes back after this.\nNext: ` : 'Next: ');
      if (unfinished) reply.actions = [...(reply.actions ?? []), { label: `Swap ${current.anchor.name}`, send: `swap ${current.anchor.name}` }];
      return only(reply);
    }

    case 'why': {
      if (!open) return only(arca('Start a workout and ask why on any lift.'));
      const current = currentPrescription(plan(open), open);
      if (!current) return only(arca('No lift in progress.'));
      const from = current.source
        ? `\nFrom ${day(current.source.date)}: ${current.source.sets.map((x) => setText(x, current.anchor.name)).join(', ')}`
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
      const ramp = warmupRamp(current.loadLb, BARBELL.has(current.anchor.name) || findExercise(current.anchor.name)?.equipment === 'barbell');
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
      const known = store.readSettings().gymEquipment?.[intent.name];
      const refreshed = store.readSessions().find((s) => s.status === 'in_progress');
      const swapped = refreshed ? plan(refreshed).filter((p) => p.autoSwap) : [];
      const swapText = swapped.length ? ` Swapped for this gym: ${swapped.map((p) => `${p.autoSwap?.from} → ${p.anchor.name}`).join(', ')}.` : '';
      const setup = known ? '' : ' Set its equipment in Profile so I only pick lifts it has.';
      const text = `Gym set to ${intent.name}. Machine weights are tracked separately here.${swapText}${setup}`;
      const current = refreshed ? currentPrescription(plan(refreshed), refreshed) : null;
      return only(arca(text, refreshed && swapped.length ? { card: { sessionId: refreshed.id } } : {}), ...(current && refreshed ? [prompt(current, refreshed)] : []));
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

    case 'swap': {
      if (!open) return only(noWorkout());
      const prescriptions = plan(open);
      const planned = prescriptions.map((x) => x.anchor.name);
      const { from, to } = splitSwap(intent.rest, planned);
      const fromEx = from ? exerciseInText(from, planned) : null;
      const subject = (fromEx && prescriptions.find((x) => x.anchor.name === fromEx.name)) || currentPrescription(prescriptions, open);
      if (!subject) return only(arca('No lift in progress to swap.'));
      const name = subject.anchor.name;
      if (!to) {
        const options = alternatives(name);
        store.setPendingSwap(open.id, name);
        if (options.length === 0) return only(arca(`What should replace ${name}? Type the exercise name.`));
        return only(
          arca(`Swap ${name} for one of these, or type any exercise:`, {
            actions: options.map((o) => ({ label: o.name, send: `swap ${name} for ${o.name}` })),
          }),
        );
      }
      const target = exerciseInText(to);
      if (!target) return only(arca(`I don't have "${to}". Try a different name, or say "new exercise ${to}".`));
      if (target.name === name) return only(prompt(subject, open));
      const swapped = applySwap(open, name, target.name);
      if (!swapped.p) return only(arca('Could not swap that.'));
      const next = swapped.p;
      const fresh = next.basis === 'calibration' || next.basis === 'no_history' || next.basis === 'new_gym';
      return only(prompt(next, swapped.session, `Swapped ${name} for ${target.name}.${fresh ? ' No history on it yet, so start with a calibration set.' : ''}\n`));
    }

    case 'new_exercise': {
      const base = exerciseInText(intent.name);
      if (!base) return only(arca(`What is ${intent.name} closest to? Say it like "new exercise ${intent.name}" with a known lift in the name, like "Seated T-Bar Row".`));
      const name = intent.name.replace(/\b([a-z])/g, (m) => m.toUpperCase());
      store.addCustomExercise({ name, base: base.name });
      if (!open) return only(arca(`Saved ${name} as its own exercise. It works like ${base.name} and keeps its own history.`));
      store.addExtra(open.id, name);
      if (intent.set) {
        const set = { weightLb: toLb(intent.set.weightLb), reps: intent.set.reps, loggedAt: new Date().toISOString() };
        store.logSet(open.id, name, set);
        const refreshed = store.readSessions().find((x) => x.id === open.id) ?? open;
        const p = plan(refreshed).find((x) => x.anchor.name === name);
        const rest = p ? { seconds: store.readSettings().restSeconds ?? Math.round(restSeconds(p) * (store.readSettings().restScale ?? 1)), exercise: name } : undefined;
        return { replies: [arca(`Saved ${name} as its own exercise.\n${name} ${setText(set, name)} (1/${p ? targetSets(p) : 1})`)], rest };
      }
      const refreshed = store.readSessions().find((x) => x.id === open.id) ?? open;
      const p = plan(refreshed).find((x) => x.anchor.name === name);
      return only(p ? prompt(p, refreshed, `Saved ${name} as its own exercise.\n`) : arca(`Saved ${name}.`));
    }

    case 'rest': {
      store.updateSettings({ restSeconds: intent.seconds ?? undefined });
      return only(
        arca(intent.seconds ? `Rest timer set to ${restText(intent.seconds)} for every set. Say "rest auto" to go back to timing by lift.` : 'Rest timer back to auto: longer after heavy main lifts, shorter after isolation.'),
      );
    }

    case 'timebox': {
      if (!open) {
        store.setTimebox(null, intent.minutes ?? undefined);
        return only(arca(intent.minutes ? `Got it, ${intent.minutes} minutes. Pick a day and I'll fit it.` : 'No time limit.', { actions: DAY_ACTIONS }));
      }
      const before = plan(open);
      store.setTimebox(open.id, intent.minutes ?? undefined);
      const refreshed = store.readSessions().find((x) => x.id === open.id) ?? open;
      const after = plan(refreshed);
      const left = minutesLeft(after, refreshed);
      if (!intent.minutes) return only(arca(`No time limit. Full workout is back, about ${minutesLeft(before.map((p) => ({ ...p, cut: false })), refreshed)} minutes left.`, { card: { sessionId: open.id } }));
      const cut = after.filter((p) => p.cut).map((p) => p.anchor.name);
      const trimmed = after.filter((p) => !p.cut && before.find((b) => b.anchor.name === p.anchor.name && b.sets > p.sets)).map((p) => `${p.anchor.name} to ${p.sets} sets`);
      const changes = [cut.length ? `Cut ${cut.join(', ')}.` : '', trimmed.length ? `Trimmed ${trimmed.join(', ')}.` : ''].filter(Boolean).join(' ');
      const over = left > intent.minutes ? ' Main lifts alone run a bit over, so keep rests tight.' : '';
      return only(
        arca(`${intent.minutes} minutes. ${changes || 'Everything fits.'} About ${left} minutes of work left, main lifts kept.${over}`, { card: { sessionId: open.id } }),
      );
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
          'show my bench · how is my back volume · PRs this month · show my exercises · back exercises · what did I do last pull day · rest 90 · rest 2:30 · rest auto · i have 40 min · no time limit · machine taken · reopen · swap · swap to leg press · add any exercise by name, like hack squat',
          'next · undo · done · discard',
        ].join('\n'),
      ));

    default:
      return only(arca('Questions are coming soon. Try a day, a set like 225x5, or help.', {
        actions: [{ label: 'Help', send: 'help' }],
      }));
  }
}

export function idleNote(closed: Session): Reply {
  const day = DAY_LABELS[closed.dayType].split(' (')[0];
  if (closed.exercises.length === 0) return arca(`Cleared the empty ${day} workout from earlier.`);
  const at = closed.finishedAt ? new Date(closed.finishedAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : '';
  return arca(`Your ${day} workout sat idle for 2 hours, so I closed it at ${at}, right after your last set.`, { summary: { sessionId: closed.id } });
}

const shortDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

export function chartReply(spec: ChartSpec, store: Store): Reply {
  const sessions = store.readSessions();
  switch (spec.kind) {
    case 'lift': {
      const series = liftSeries(sessions, spec.name);
      if (series.points.length === 0) return arca(`No sets logged for ${spec.name} yet.`);
      const first = series.points[0];
      const last = series.points.at(-1) as { date: string; value: number };
      const value = (v: number) => (series.unit === 'lb' ? `${shown(v)} ${getUnit()}` : `${v} reps`);
      const change = series.points.length > 1 ? `, ${last.value - first.value >= 0 ? '+' : '−'}${series.unit === 'lb' ? shown(Math.abs(last.value - first.value)) : Math.abs(last.value - first.value)} since ${shortDate(first.date)}` : '';
      const label = series.unit === 'lb' ? 'est. max' : 'best reps';
      return arca(`${spec.name} ${label} ${value(last.value)}${change}.`, { chart: spec });
    }
    case 'muscle': {
      const points = muscleSeries(sessions, spec.muscle);
      const now = points.at(-1)?.value ?? 0;
      const prior = points.slice(-5, -1).filter((p) => p.value > 0);
      const avg = prior.length ? Math.round(prior.reduce((n, p) => n + p.value, 0) / prior.length) : null;
      const name = spec.muscle.charAt(0).toUpperCase() + spec.muscle.slice(1);
      return arca(`${name}: ${now} sets this week${avg !== null ? `, ${avg} a week lately` : ''}. Research points to 10 to 20 hard sets a week for growth.`, { chart: spec });
    }
    case 'prs': {
      const prs = prsSince(sessions, spec.days);
      const span = spec.days === 7 ? 'this week' : spec.days === 30 ? 'in the last 30 days' : spec.days === 365 ? 'this year' : 'all time';
      if (prs.length === 0) return arca(`No PRs ${span} yet.`);
      return arca(`${prs.length} ${prs.length === 1 ? 'PR' : 'PRs'} ${span}.`, { chart: spec });
    }
    case 'bodyweight': {
      const weights = store.readSettings().bodyweights ?? [];
      if (weights.length === 0) return arca('No weigh-ins yet. Type weigh 182 to log one.');
      const last = weights.at(-1) as { date: string; lb: number };
      const diff = weights.length > 1 ? `, ${last.lb - weights[0].lb >= 0 ? '+' : '−'}${shown(Math.abs(last.lb - weights[0].lb))} since ${shortDate(weights[0].date)}` : '';
      return arca(`Bodyweight ${shown(last.lb)} ${getUnit()}${diff}.`, { chart: spec });
    }
    case 'strength': {
      const points = strengthSeries(sessions);
      if (points.length === 0) return arca('No strength score yet. It builds from your main lifts.');
      return arca(`Strength score ${shown(points.at(-1)?.value ?? 0)}.`, { chart: spec });
    }
    case 'volume': {
      const points = weeklyVolume(sessions);
      const now = points.at(-1)?.value ?? 0;
      const prior = points.slice(-5, -1).filter((p) => p.value > 0);
      const avg = prior.length ? Math.round(prior.reduce((n, p) => n + p.value, 0) / prior.length) : null;
      return arca(`${now} sets this week${avg !== null ? `, ${avg} a week on average lately` : ''}.`, { chart: spec });
    }
  }
}

import { completedOfType, working } from './coach';
import { DAY_TYPES, TEMPLATES } from './program';
import type { Anchor, DayType, Prescription, Session } from './types';

const words = (s: string) => s.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
const stem = (w: string) => (w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w);

export function setsLogged(session: Session | undefined, name: string) {
  const sets = session?.exercises.find((e) => e.name === name)?.sets ?? [];
  return working(sets).length;
}

export function targetSets(p: Prescription) {
  return p.topSet ? p.sets + 1 : p.sets;
}

export function currentPrescription(prescriptions: Prescription[], session: Session): Prescription | null {
  const focused = prescriptions.find((p) => p.anchor.name === session.focus);
  if (focused) return focused;
  return prescriptions.find((p) => !p.skipped && !p.cut && setsLogged(session, p.anchor.name) < targetSets(p)) ?? null;
}

export function nextPrescription(prescriptions: Prescription[], session: Session, from: string): Prescription | null {
  const start = prescriptions.findIndex((p) => p.anchor.name === from);
  const after = prescriptions.slice(start + 1).filter((p) => !p.skipped && !p.cut);
  return after.find((p) => setsLogged(session, p.anchor.name) < targetSets(p)) ?? after[0] ?? null;
}

export function anchorInText(text: string, dayType: DayType): Anchor | null {
  const said = new Set(words(text).map(stem));
  let best: { anchor: Anchor; score: number } | null = null;
  let tie = false;
  for (const anchor of TEMPLATES[dayType]) {
    const score = words(anchor.name).map(stem).filter((w) => said.has(w)).length;
    if (score === 0) continue;
    if (!best || score > best.score) {
      best = { anchor, score };
      tie = false;
    } else if (score === best.score) {
      tie = true;
    }
  }
  return best && !tie ? best.anchor : null;
}

export function suggestDay(sessions: Session[]): DayType {
  const lastDone = (d: DayType) => completedOfType(sessions, d)[0]?.date ?? '';
  return [...DAY_TYPES].sort((a, b) => lastDone(a).localeCompare(lastDone(b)))[0];
}

export function sessionProgress(plan: Prescription[], session: Session) {
  let done = 0;
  let total = 0;
  for (const p of plan) {
    if (p.skipped || p.cut) continue;
    const target = targetSets(p);
    total += target;
    done += Math.min(target, setsLogged(session, p.anchor.name));
  }
  return { done, total, fraction: total === 0 ? 0 : done / total };
}

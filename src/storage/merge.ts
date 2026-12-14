import type { Session } from '@/engine/types';

export const stamp = (s: Session) => s.updatedAt ?? s.date;

export function mergeSessions(local: Session[], remote: Session[]) {
  const byId = new Map<string, Session>();
  const toPush: Session[] = [];
  const remoteIds = new Map(remote.map((s) => [s.id, s]));

  for (const r of remote) byId.set(r.id, r);
  for (const l of local) {
    const r = remoteIds.get(l.id);
    if (!r || stamp(l) > stamp(r)) {
      byId.set(l.id, l);
      toPush.push(l);
    }
  }

  const merged = [...byId.values()].sort((a, b) => b.date.localeCompare(a.date));
  return { merged, toPush };
}

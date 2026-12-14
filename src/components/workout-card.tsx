import { StyleSheet, Text, View } from 'react-native';

import { planSession } from '@/engine/coach';
import { currentPrescription, setsLogged, targetSets } from '@/engine/flow';
import { setText, targetLine } from '@/engine/format';
import { DAY_LABELS, EMPHASIS_LABELS } from '@/engine/program';
import type { Area, Session } from '@/engine/types';

import { usePalette } from './theme';

export function WorkoutCard({ session, sessions, injuries }: { session: Session; sessions: Session[]; injuries: Area[] }) {
  const c = usePalette();
  const plan = planSession(session, sessions, session.status === 'in_progress' ? injuries : []);
  const live = session.status === 'in_progress';
  const current = live ? currentPrescription(plan, session) : null;

  return (
    <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }]}>
      <View style={styles.header}>
        <View style={{ flexShrink: 1 }}>
          <Text style={[styles.title, { color: c.text }]}>{DAY_LABELS[session.dayType]}</Text>
          {session.gym && <Text style={{ color: c.muted, fontSize: 13 }}>{session.gym}</Text>}
        </View>
        <Text style={[styles.chip, { backgroundColor: c.chip, color: c.accent }]}>
          {live ? EMPHASIS_LABELS[session.emphasis] : 'Saved'}
        </Text>
      </View>
      {plan.map((p) => {
        const sets = session.exercises.find((e) => e.name === p.anchor.name)?.sets ?? [];
        const done = setsLogged(session, p.anchor.name) >= targetSets(p);
        const active = current?.anchor.name === p.anchor.name;
        if (!live && sets.length === 0) return null;
        return (
          <View
            key={p.anchor.name}
            style={[styles.row, active && { borderLeftColor: c.accent, backgroundColor: c.chip }]}>
            <Text style={[styles.name, { color: p.skipped && live ? c.muted : c.text }]}>
              {done && live ? '✓ ' : ''}
              {p.anchor.name}
            </Text>
            {live && p.skipped && <Text style={{ color: c.muted }}>Skipped for your {p.skipped}</Text>}
            {live && !p.skipped && <Text style={{ color: c.accent, fontWeight: '600' }}>{targetLine(p)}</Text>}
            {sets.map((s, i) => (
              <Text key={s.loggedAt} style={{ color: c.muted }}>
                {i + 1}. {setText(s)}
              </Text>
            ))}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 6, alignSelf: 'stretch' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  title: { fontSize: 18, fontWeight: '700' },
  chip: { fontSize: 12, fontWeight: '700', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, overflow: 'hidden' },
  row: { paddingVertical: 6, paddingHorizontal: 10, borderLeftWidth: 3, borderLeftColor: 'transparent', borderRadius: 6, gap: 2 },
  name: { fontSize: 15, fontWeight: '600' },
});

import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, LinearTransition, ZoomIn } from 'react-native-reanimated';

import { planSession } from '@/engine/coach';
import { currentPrescription, sessionProgress, setsLogged, targetSets } from '@/engine/flow';
import { setText, targetLine } from '@/engine/format';
import { DAY_LABELS, EMPHASIS_LABELS } from '@/engine/program';
import type { Area, Session } from '@/engine/types';

import { clock } from './rest-timer';
import { GrowBar } from './motion';
import { usePalette } from './theme';

function Elapsed({ since, color }: { since: string; color: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const seconds = Math.max(0, Math.floor((now - new Date(since).getTime()) / 1000));
  const h = Math.floor(seconds / 3600);
  const text = h > 0 ? `${h}:${clock(seconds % 3600).padStart(5, '0')}` : clock(seconds);
  return <Text style={{ color, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{text}</Text>;
}

export function WorkoutCard({ session, sessions, injuries }: { session: Session; sessions: Session[]; injuries: Area[] }) {
  const c = usePalette();
  const plan = planSession(session, sessions, session.status === 'in_progress' ? injuries : []);
  const live = session.status === 'in_progress';
  const current = live ? currentPrescription(plan, session) : null;
  const progress = sessionProgress(plan, session);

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
      {live && (
        <View style={styles.progress}>
          <GrowBar fraction={progress.fraction} color={c.accent} track={c.border} height={6} duration={500} />
          <Text style={{ color: c.muted, fontSize: 13, fontVariant: ['tabular-nums'] }}>
            {progress.done}/{progress.total}
          </Text>
          <Elapsed since={session.date} color={c.muted} />
        </View>
      )}
      {plan.map((p) => {
        const sets = session.exercises.find((e) => e.name === p.anchor.name)?.sets ?? [];
        const done = setsLogged(session, p.anchor.name) >= targetSets(p);
        const active = current?.anchor.name === p.anchor.name;
        if (!live && sets.length === 0) return null;
        return (
          <Animated.View
            key={p.anchor.name}
            layout={LinearTransition.duration(220)}
            style={[styles.row, active && { borderLeftColor: c.accent, backgroundColor: c.chip }]}>
            <View style={styles.nameRow}>
              {done && live && (
                <Animated.View entering={ZoomIn.springify()} style={[styles.check, { backgroundColor: c.accent }]}>
                  <Text style={{ color: c.accentText, fontSize: 11, fontWeight: '900' }}>✓</Text>
                </Animated.View>
              )}
              <Text style={[styles.name, { color: p.skipped && live ? c.muted : c.text }]}>{p.anchor.name}</Text>
            </View>
            {live && p.skipped && <Text style={{ color: c.muted }}>Skipped for your {p.skipped}</Text>}
            {live && !p.skipped && <Text style={{ color: c.accent, fontWeight: '600' }}>{targetLine(p)}</Text>}
            {sets.map((s, i) => (
              <Animated.Text key={s.loggedAt} entering={FadeIn.duration(300)} style={{ color: c.muted }}>
                {i + 1}. {setText(s)}
              </Animated.Text>
            ))}
          </Animated.View>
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
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  check: { width: 16, height: 16, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  progress: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 4 },
});

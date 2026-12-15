import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { completedOfType, minutesLeft, planDay } from '@/engine/coach';
import { suggestDay } from '@/engine/flow';
import { DAY_LABELS, EMPHASIS_LABELS } from '@/engine/program';
import { weekDays } from '@/engine/stats';
import type { Session } from '@/engine/types';
import { useStore } from '@/storage/sessions';

import { PressableScale } from './motion';
import { usePalette } from './theme';

const ago = (iso: string) => {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  return days <= 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`;
};

export function TodayCard({ onStart, compact = false }: { onStart: (text: string) => void; compact?: boolean }) {
  const c = usePalette();
  const { sessions, settings } = useStore();
  const day = suggestDay(sessions);
  const { emphasis, prescriptions } = planDay(day, sessions, settings.gym, settings.injuries);
  const draft: Session = { id: 'draft', date: new Date().toISOString(), dayType: day, emphasis, status: 'in_progress', exercises: [] };
  const minutes = settings.pendingMinutes ?? minutesLeft(prescriptions, draft);
  const last = completedOfType(sessions, day)[0];
  const week = weekDays(sessions);
  const trained = week.filter(Boolean).length;
  const target = settings.daysPerWeek ?? 4;

  if (compact) {
    return (
      <Animated.View entering={FadeInDown.duration(250)} style={[styles.compact, { backgroundColor: c.card }]}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.kicker, { color: c.muted, opacity: 1 }]}>UP NEXT</Text>
          <Text style={{ color: c.text, fontWeight: '700', fontSize: 16 }} numberOfLines={1}>
            {DAY_LABELS[day].split(' (')[0]} · {EMPHASIS_LABELS[emphasis]} · {minutes} min
          </Text>
        </View>
        <PressableScale onPress={() => onStart(DAY_LABELS[day].split(' (')[0])} style={[styles.compactStart, { backgroundColor: c.accent }]}>
          <Text style={{ color: c.accentText, fontWeight: '700' }}>Start</Text>
        </PressableScale>
      </Animated.View>
    );
  }

  return (
    <Animated.View entering={FadeInDown.duration(350)} style={[styles.card, { backgroundColor: c.accent }]}>
      <View style={styles.top}>
        <Text style={[styles.kicker, { color: c.accentText }]}>UP NEXT</Text>
        <Text style={[styles.kicker, { color: c.accentText }]}>
          {trained}/{target} this week
        </Text>
      </View>
      <Text style={[styles.day, { color: c.accentText }]}>{DAY_LABELS[day]}</Text>
      <Text style={{ color: c.accentText, opacity: 0.85 }}>
        {EMPHASIS_LABELS[emphasis]} · about {minutes} min · {last ? `last done ${ago(last.date)}` : 'first time'}
      </Text>
      <View style={styles.row}>
        <PressableScale onPress={() => onStart(DAY_LABELS[day].split(' (')[0])} style={[styles.start, { backgroundColor: c.accentText }]}>
          <Text style={{ color: c.accent, fontWeight: '800', fontSize: 16 }}>Start</Text>
        </PressableScale>
        <PressableScale onPress={() => onStart('I only have 30 min')} style={styles.ghost}>
          <Text style={{ color: c.accentText, fontWeight: '700' }}>Short on time</Text>
        </PressableScale>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  compact: { marginHorizontal: 12, marginBottom: 6, borderRadius: 16, paddingVertical: 10, paddingLeft: 16, paddingRight: 10, flexDirection: 'row', alignItems: 'center', gap: 12 },
  compactStart: { paddingHorizontal: 18, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  card: { marginHorizontal: 12, marginBottom: 8, borderRadius: 22, padding: 18, gap: 4 },
  top: { flexDirection: 'row', justifyContent: 'space-between' },
  kicker: { fontSize: 12, fontWeight: '800', letterSpacing: 1, opacity: 0.8 },
  day: { fontSize: 28, fontWeight: '900', letterSpacing: -0.5, marginTop: 2 },
  row: { flexDirection: 'row', gap: 10, marginTop: 12 },
  start: { flex: 1, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  ghost: { paddingHorizontal: 16, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.18)' },
});

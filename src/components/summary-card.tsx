import { SymbolView } from 'expo-symbols';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';

import { setText } from '@/engine/format';
import { DAY_LABELS, EMPHASIS_LABELS } from '@/engine/program';
import { sessionSummary } from '@/engine/stats';
import type { Session } from '@/engine/types';
import { getUnit, shown } from '@/engine/units';

import { CountUp } from './motion';
import { usePalette } from './theme';

const thousands = (n: number) => n.toLocaleString();

export function SummaryCard({ session, sessions }: { session: Session; sessions: Session[] }) {
  const c = usePalette();
  const s = sessionSummary(session, sessions);
  const tiles = [
    { label: 'minutes', value: s.minutes ?? 0 },
    { label: `${getUnit()} moved`, value: Math.round(shown(s.volumeLb)), format: thousands },
    { label: 'sets', value: s.sets },
    { label: 'exercises', value: s.exercises },
  ];

  return (
    <Animated.View entering={FadeInDown.duration(400)} style={[styles.card, { backgroundColor: c.accent }]}>
      <View style={styles.header}>
        <Animated.View entering={ZoomIn.delay(150).springify()} style={styles.badge}>
          <SymbolView name={{ ios: 'checkmark', android: 'check', web: 'check' }} tintColor={c.accent} size={22} />
        </Animated.View>
        <View style={{ flexShrink: 1 }}>
          <Text style={[styles.title, { color: c.accentText }]}>Workout complete</Text>
          <Text style={{ color: c.accentText, opacity: 0.8 }}>
            {DAY_LABELS[session.dayType]} · {EMPHASIS_LABELS[session.emphasis]}
          </Text>
        </View>
      </View>

      <View style={styles.tiles}>
        {tiles.map((t, i) => (
          <Animated.View key={t.label} entering={FadeInDown.delay(200 + i * 80)} style={styles.tile}>
            <Text style={[styles.value, { color: c.accentText }]}>
              <CountUp value={t.value} format={t.format} />
            </Text>
            <Text style={{ color: c.accentText, opacity: 0.8, fontSize: 13 }}>{t.label}</Text>
          </Animated.View>
        ))}
      </View>

      {s.prs.length > 0 && (
        <View style={[styles.prs, { backgroundColor: 'rgba(255,255,255,0.14)' }]}>
          {s.prs.map((p, i) => (
            <Animated.View key={p.name} entering={FadeInDown.delay(550 + i * 100)} style={styles.pr}>
              <SymbolView name={{ ios: 'trophy.fill', android: 'emoji_events', web: 'emoji_events' }} tintColor="#FDE68A" size={18} />
              <Text style={{ color: c.accentText, fontWeight: '700', flexShrink: 1 }}>
                New PR · {p.name} {setText(p.set)}
              </Text>
            </Animated.View>
          ))}
        </View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 20, padding: 18, gap: 16, alignSelf: 'stretch' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  badge: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 20, fontWeight: '800' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 14 },
  tile: { width: '50%', gap: 2 },
  value: { fontSize: 28, fontWeight: '800', fontVariant: ['tabular-nums'] },
  prs: { borderRadius: 12, padding: 12, gap: 8 },
  pr: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});

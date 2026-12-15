import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { working } from '@/engine/coach';
import { setText } from '@/engine/format';
import type { ChartSpec } from '@/engine/parse';
import { DAY_LABELS, EMPHASIS_LABELS } from '@/engine/program';
import { bodyweightSeries, liftSeries, muscleSeries, prsSince, strengthSeries, weeklyVolume, type Point } from '@/engine/series';
import { durationMinutes } from '@/engine/stats';
import { getUnit, shown } from '@/engine/units';
import { useStore, type ChatMessage } from '@/storage/sessions';

import { BarChart, LineChart } from './charts';
import { PressableScale } from './motion';
import { usePalette } from './theme';

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const short = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

export function useChartData(spec: ChartSpec) {
  const { sessions, settings } = useStore();
  const lb = (v: number) => `${shown(v)}`;
  switch (spec.kind) {
    case 'lift': {
      const s = liftSeries(sessions, spec.name);
      return { title: spec.name, subtitle: s.unit === 'lb' ? 'Estimated max' : 'Best reps', points: s.points, unit: s.unit === 'lb' ? getUnit() : 'reps', type: 'line' as const, fmt: s.unit === 'lb' ? lb : String };
    }
    case 'muscle': {
      const points = muscleSeries(sessions, spec.muscle);
      return { title: `${cap(spec.muscle)} volume`, subtitle: 'Hard sets per week', points, unit: 'sets', type: 'bar' as const, band: [10, 20] as [number, number], fmt: String };
    }
    case 'volume': {
      const points = weeklyVolume(sessions);
      return { title: 'Weekly volume', subtitle: 'Working sets per week', points, unit: 'sets', type: 'bar' as const, fmt: String };
    }
    case 'strength': {
      const points = strengthSeries(sessions);
      return { title: 'Strength score', subtitle: 'Best est. maxes on main lifts', points, unit: getUnit(), type: 'line' as const, fmt: lb };
    }
    case 'bodyweight': {
      const points = bodyweightSeries(settings.bodyweights);
      return { title: 'Bodyweight', subtitle: 'Weigh-ins', points, unit: getUnit(), type: 'line' as const, fmt: lb };
    }
    case 'prs': {
      const prs = prsSince(sessions, spec.days);
      const points: Point[] = prs.map((p) => ({ date: p.date, value: p.value }));
      return { title: 'Personal records', subtitle: spec.days === 7 ? 'This week' : spec.days === 30 ? 'Last 30 days' : spec.days === 365 ? 'This year' : 'All time', points, unit: '', type: 'prs' as const, prs, fmt: String };
    }
  }
}

export function ChartCard({ spec }: { spec: ChartSpec }) {
  const c = usePalette();
  const data = useChartData(spec);
  const last = data.points.at(-1);
  const first = data.points.find((p) => p.value > 0) ?? data.points[0];
  const delta = data.type === 'line' && last && first && data.points.length > 1 ? last.value - first.value : null;
  const open = () => (spec.kind === 'lift' ? router.push({ pathname: '/lift/[name]', params: { name: spec.name } }) : router.push({ pathname: '/stats', params: { focus: spec.kind } }));

  return (
    <Animated.View entering={FadeInDown.duration(350)} style={{ alignSelf: 'stretch' }}>
      <PressableScale onPress={open} scaleTo={0.98} style={[styles.card, { backgroundColor: c.card }]}>
        <View style={styles.head}>
          <View style={{ flexShrink: 1 }}>
            <Text style={[styles.title, { color: c.text }]}>{data.title}</Text>
            <Text style={{ color: c.muted, fontSize: 13 }}>{data.subtitle}</Text>
          </View>
          <SymbolView name={{ ios: 'arrow.up.left.and.arrow.down.right', android: 'open_in_full', web: 'open_in_full' }} tintColor={c.muted} size={16} />
        </View>

        {data.type !== 'prs' && last && (
          <View style={styles.valueRow}>
            <Text style={[styles.value, { color: c.text }]}>
              {data.fmt(last.value)}
              <Text style={[styles.unit, { color: c.muted }]}> {data.unit}</Text>
            </Text>
            {delta !== null && delta !== 0 && (
              <Text style={{ color: delta > 0 ? c.accent : c.muted, fontWeight: '700' }}>
                {delta > 0 ? '▲' : '▼'} {data.fmt(Math.abs(delta))} since {short(first.date)}
              </Text>
            )}
          </View>
        )}

        {data.type === 'line' && data.points.length > 0 && <LineChart points={data.points} height={96} compact />}
        {data.type === 'bar' && <BarChart points={data.points} height={84} band={'band' in data ? data.band : undefined} />}
        {data.type === 'prs' &&
          'prs' in data &&
          data.prs.slice(0, 5).map((p, i) => (
            <View key={`${p.name}${p.date}`} style={[styles.pr, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.border }]}>
              <View style={[styles.trophy, { backgroundColor: c.chip }]}>
                <SymbolView name={{ ios: 'trophy.fill', android: 'emoji_events', web: 'emoji_events' }} tintColor={c.accent} size={14} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: c.text, fontWeight: '600' }}>{p.name}</Text>
                <Text style={{ color: c.muted, fontSize: 13 }}>
                  {setText(p.set, p.name)} · {short(p.date)}
                </Text>
              </View>
              <Text style={{ color: c.accent, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{p.unit === 'lb' ? `${shown(p.value)} ${getUnit()}` : `${p.value} reps`}</Text>
            </View>
          ))}
      </PressableScale>
    </Animated.View>
  );
}

export function ListCard({ list }: { list: NonNullable<ChatMessage['list']> }) {
  const c = usePalette();
  return (
    <Animated.View entering={FadeInDown.duration(350)} style={[styles.card, { backgroundColor: c.card, alignSelf: 'stretch', paddingVertical: 6 }]}>
      {list.items.map((item, i) => (
        <PressableScale
          key={item.name}
          scaleTo={0.98}
          onPress={() => router.push({ pathname: '/lift/[name]', params: { name: item.name } })}
          style={[styles.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.border }]}>
          <View style={{ flex: 1, gap: 1 }}>
            <Text style={{ color: c.text, fontSize: 16, fontWeight: '600' }}>{item.name}</Text>
            <Text style={{ color: c.muted, fontSize: 13 }} numberOfLines={1}>
              {item.detail}
            </Text>
          </View>
          {item.value && <Text style={{ color: c.accent, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{item.value}</Text>}
          <Text style={{ color: c.muted, fontSize: 18 }}>›</Text>
        </PressableScale>
      ))}
    </Animated.View>
  );
}

export function PastCard({ sessionId }: { sessionId: string }) {
  const c = usePalette();
  const { sessions } = useStore();
  const s = sessions.find((x) => x.id === sessionId);
  if (!s) return null;
  const minutes = durationMinutes(s);
  const sets = s.exercises.reduce((n, e) => n + working(e.sets).length, 0);
  return (
    <Animated.View entering={FadeInDown.duration(350)} style={{ alignSelf: 'stretch' }}>
      <PressableScale onPress={() => router.push({ pathname: '/workout/[id]', params: { id: s.id } })} scaleTo={0.98} style={[styles.card, { backgroundColor: c.card }]}>
        <View style={styles.head}>
          <View>
            <Text style={[styles.title, { color: c.text }]}>{DAY_LABELS[s.dayType].split(' (')[0]}</Text>
            <Text style={{ color: c.muted, fontSize: 13 }}>
              {EMPHASIS_LABELS[s.emphasis]} · {sets} sets{minutes ? ` · ${minutes} min` : ''}
            </Text>
          </View>
          <Text style={{ color: c.muted, fontSize: 18 }}>›</Text>
        </View>
        {s.exercises
          .filter((e) => working(e.sets).length > 0)
          .map((e) => (
            <View key={e.name} style={{ gap: 2 }}>
              <Text style={{ color: c.text, fontWeight: '600' }}>{e.name}</Text>
              <Text style={{ color: c.muted, fontSize: 14 }}>{working(e.sets).map((x) => setText(x, e.name)).join(' · ')}</Text>
            </View>
          ))}
      </PressableScale>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 18, padding: 16, gap: 10 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 },
  title: { fontSize: 17, fontWeight: '700' },
  valueRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' },
  value: { fontSize: 30, fontWeight: '700', fontVariant: ['tabular-nums'], letterSpacing: -0.6 },
  unit: { fontSize: 15, fontWeight: '600' },
  pr: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  trophy: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11 },
});

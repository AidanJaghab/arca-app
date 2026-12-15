import { router, Stack, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { respond } from '@/chat/respond';
import { LineChart } from '@/components/charts';
import { PressableScale } from '@/components/motion';
import { usePalette } from '@/components/theme';
import { alternatives, EQUIPMENT_LABELS, findExercise } from '@/engine/catalog';
import { planSession } from '@/engine/coach';
import { setText } from '@/engine/format';
import { LIBRARY } from '@/engine/library';
import { DAY_LABELS } from '@/engine/program';
import { liftSeries, type Point } from '@/engine/series';
import { liftHistory, plateauFor } from '@/engine/stats';
import { getUnit, shown } from '@/engine/units';
import { useStore } from '@/storage/sessions';

const short = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export default function Lift() {
  const c = usePalette();
  const { name } = useLocalSearchParams<{ name: string }>();
  const store = useStore();
  const { sessions } = store;
  const [scrub, setScrub] = useState<Point | null>(null);
  const exercise = findExercise(name);
  const series = liftSeries(sessions, name);
  const history = liftHistory(sessions, name);
  const stall = plateauFor(sessions, name);
  const swaps = alternatives(name);
  const open = sessions.find((s) => s.status === 'in_progress');
  const inPlan = open ? planSession(open, sessions, store.settings.injuries).some((p) => p.anchor.name === name) : false;
  const unit = series.unit === 'lb' ? getUnit() : 'reps';
  const fmt = (v: number) => (series.unit === 'lb' ? `${shown(v)}` : `${v}`);
  const first = series.points[0];
  const last = series.points.at(-1);
  const now = scrub ?? last;
  const change = first && last && series.points.length > 1 ? last.value - first.value : null;

  const add = () => {
    const { replies } = respond(name, store);
    store.addMessages([{ from: 'user', text: `Add ${name}` }, ...replies]);
    router.navigate('/');
  };

  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={styles.page}>
      <Stack.Screen options={{ title: '', headerTransparent: false }} />

      <Animated.View entering={FadeInDown.duration(400)} style={{ gap: 10 }}>
        <Text style={[styles.title, { color: c.text }]}>{name}</Text>
        {exercise && (
          <View style={styles.tags}>
            {[EQUIPMENT_LABELS[exercise.equipment], ...exercise.muscles.map(cap)].map((t) => (
              <Text key={t} style={[styles.tag, { backgroundColor: c.card, color: c.muted }]}>
                {t}
              </Text>
            ))}
          </View>
        )}
      </Animated.View>

      <View style={[styles.card, { backgroundColor: c.card }]}>
        {series.points.length === 0 ? (
          <View style={{ gap: 6, paddingVertical: 8 }}>
            <Text style={{ color: c.text, fontSize: 17, fontWeight: '600' }}>No sets logged yet</Text>
            <Text style={{ color: c.muted }}>Log it in the chat, like {name.toLowerCase()} 100x8. The first session is a calibration set, so Arca never guesses a weight.</Text>
          </View>
        ) : (
          <>
            <Text style={[styles.label, { color: c.muted }]}>{scrub ? short(scrub.date).toUpperCase() : series.unit === 'lb' ? 'ESTIMATED MAX' : 'BEST REPS'}</Text>
            <View style={styles.headRow}>
              <Text style={[styles.big, { color: c.text }]}>
                {now ? fmt(now.value) : '0'}
                <Text style={[styles.unit, { color: c.muted }]}> {unit}</Text>
              </Text>
              {!scrub && change !== null && change !== 0 && (
                <Text style={{ color: change > 0 ? c.accent : c.muted, fontWeight: '700', fontSize: 15 }}>
                  {change > 0 ? '▲' : '▼'} {fmt(Math.abs(change))} since {short(first.date)}
                </Text>
              )}
            </View>
            <LineChart points={series.points} height={190} scrub onScrub={setScrub} format={fmt} />
            <Text style={{ color: c.muted, fontSize: 13 }}>
              {series.unit === 'lb'
                ? 'Estimated one-rep max from your best set each workout, sets of 12 reps or fewer.'
                : 'Most reps in a set each workout. Log your bodyweight in Profile to see an estimated max.'}{' '}
              Touch and drag to see each workout.
            </Text>
          </>
        )}
      </View>

      {series.points.length > 0 && (
        <View style={styles.bento}>
          {[
            { label: 'BEST SET', value: series.best ? setText(series.best, name) : '—' },
            { label: 'WORKOUTS', value: String(history.length) },
            { label: 'LAST', value: last ? short(last.date) : '—' },
          ].map((t) => (
            <View key={t.label} style={[styles.tile, { backgroundColor: c.card }]}>
              <Text style={[styles.tileValue, { color: c.text }]} numberOfLines={1} adjustsFontSizeToFit>
                {t.value}
              </Text>
              <Text style={[styles.label, { color: c.muted }]}>{t.label}</Text>
            </View>
          ))}
        </View>
      )}

      {open && !inPlan && (
        <PressableScale onPress={add} style={[styles.button, { backgroundColor: c.accent }]}>
          <Text style={{ color: c.accentText, fontWeight: '700', fontSize: 16 }}>Add to {DAY_LABELS[open.dayType].split(' (')[0]}</Text>
        </PressableScale>
      )}

      {stall && (
        <View style={[styles.card, { backgroundColor: c.card }]}>
          <View style={styles.row}>
            <View style={[styles.icon, { backgroundColor: c.bg }]}>
              <SymbolView name={{ ios: 'equal', android: 'drag_handle', web: 'drag_handle' }} tintColor={c.muted} size={15} />
            </View>
            <Text style={{ color: c.text, fontWeight: '700', fontSize: 16 }}>Stalled for {stall.sessionsSince} sessions</Text>
          </View>
          <Text style={{ color: c.muted }}>
            Your best is still {setText(stall.best, name)} from {stall.days} days ago. Common fixes: one lighter week, a few weeks on a variation below, or checking sleep and protein.
          </Text>
        </View>
      )}

      {history.length > 0 && (
        <View style={{ gap: 8 }}>
          <Text style={[styles.section, { color: c.text }]}>History</Text>
          <View style={[styles.card, { backgroundColor: c.card, paddingVertical: 4 }]}>
            {[...history].reverse().map((p, i) => (
              <View key={p.date} style={[styles.listRow, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.border }]}>
                <Text style={{ color: c.text, fontSize: 16 }}>{new Date(p.date).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</Text>
                <Text style={{ color: c.muted, fontSize: 16, fontVariant: ['tabular-nums'] }}>{setText(p.best, name)}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {LIBRARY[name] && (
        <View style={{ gap: 8 }}>
          <Text style={[styles.section, { color: c.text }]}>Form</Text>
          <View style={[styles.card, { backgroundColor: c.card }]}>
            {LIBRARY[name].cues.map((cue, i) => (
              <View key={cue} style={styles.row}>
                <Text style={[styles.cueNumber, { color: c.accent, backgroundColor: c.chip }]}>{i + 1}</Text>
                <Text style={{ color: c.text, flex: 1, fontSize: 15 }}>{cue}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {swaps.length > 0 && (
        <View style={{ gap: 8 }}>
          <Text style={[styles.section, { color: c.text }]}>Swaps</Text>
          <View style={[styles.card, { backgroundColor: c.card, paddingVertical: 4 }]}>
            {swaps.map((x, i) => (
              <Pressable
                key={x.name}
                onPress={() => router.push({ pathname: '/lift/[name]', params: { name: x.name } })}
                style={({ pressed }) => [styles.listRow, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.border }, { opacity: pressed ? 0.6 : 1 }]}>
                <Text style={{ color: c.text, fontSize: 16 }}>{x.name}</Text>
                <Text style={{ color: c.muted }}>{EQUIPMENT_LABELS[x.equipment]} ›</Text>
              </Pressable>
            ))}
          </View>
          <Text style={{ color: c.muted, fontSize: 13, marginLeft: 4 }}>Same movement on other equipment. Each one keeps its own history.</Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 16, paddingTop: 4, gap: 20, paddingBottom: 56 },
  title: { fontSize: 34, fontWeight: '800', letterSpacing: -0.8 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tag: { fontSize: 13, fontWeight: '600', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, overflow: 'hidden' },
  card: { borderRadius: 20, padding: 16, gap: 12 },
  label: { fontSize: 12, fontWeight: '700', letterSpacing: 0.8 },
  headRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10, flexWrap: 'wrap', marginTop: -6 },
  big: { fontSize: 44, fontWeight: '700', letterSpacing: -1.2, fontVariant: ['tabular-nums'] },
  unit: { fontSize: 17, fontWeight: '600', letterSpacing: 0 },
  bento: { flexDirection: 'row', gap: 10 },
  tile: { flex: 1, borderRadius: 18, padding: 14, gap: 4 },
  tileValue: { fontSize: 18, fontWeight: '700', fontVariant: ['tabular-nums'] },
  button: { height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  icon: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  section: { fontSize: 22, fontWeight: '700', letterSpacing: -0.4, marginLeft: 4 },
  listRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, gap: 12 },
  cueNumber: { width: 24, height: 24, borderRadius: 12, textAlign: 'center', lineHeight: 24, fontWeight: '800', overflow: 'hidden', fontSize: 13 },
});

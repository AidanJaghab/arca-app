import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';

import { BarChart, Heatmap, LineChart } from '@/components/charts';
import { CloseButton } from '@/components/header';
import { CountUp, PressableScale } from '@/components/motion';
import { Rings } from '@/components/rings';
import { usePalette, type Palette } from '@/components/theme';
import { LargeTitle, Segmented } from '@/components/ui';
import { awards, rings, type Award } from '@/engine/awards';
import { setText } from '@/engine/format';
import { bodyweightSeries, consistency, liftSeries, loggedExercises, prsSince, strengthSeries, weeklyVolume, type Point } from '@/engine/series';
import { done, insights, MUSCLES, weeklyMuscleSets, WEEKLY_SET_TARGET } from '@/engine/stats';
import { getUnit, shown } from '@/engine/units';
import { useStore } from '@/storage/sessions';

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const short = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
const kicker = () => new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
const weekLabel = (iso: string) => {
  const d = new Date(iso);
  return `${d.getMonth() + 1}/${d.getDate()}`;
};

const SYMBOLS: Record<Award['kind'], { ios: string; android: string; web: string }> = {
  workouts: { ios: 'dumbbell.fill', android: 'fitness_center', web: 'fitness_center' },
  streak: { ios: 'flame.fill', android: 'local_fire_department', web: 'local_fire_department' },
  pr: { ios: 'trophy.fill', android: 'emoji_events', web: 'emoji_events' },
  week: { ios: 'calendar', android: 'event_available', web: 'event_available' },
  club: { ios: 'star.fill', android: 'star', web: 'star' },
};

function Section({ title, children, onLayout, action }: { title: string; children: ReactNode; onLayout?: (y: number) => void; action?: ReactNode }) {
  const c = usePalette();
  return (
    <Animated.View entering={FadeInDown.duration(400)} onLayout={(e) => onLayout?.(e.nativeEvent.layout.y)} style={{ gap: 8 }}>
      <View style={styles.sectionHead}>
        <Text style={[styles.sectionTitle, { color: c.text }]}>{title}</Text>
        {action}
      </View>
      <View style={[styles.card, { backgroundColor: c.card }]}>{children}</View>
    </Animated.View>
  );
}

function Headline({ label, value, unit, delta, note }: { label: string; value: string; unit?: string; delta?: { text: string; up: boolean } | null; note?: string }) {
  const c = usePalette();
  return (
    <View style={{ gap: 2 }}>
      <Text style={[styles.label, { color: c.muted }]}>{label}</Text>
      <View style={styles.headRow}>
        <Text style={[styles.big, { color: c.text }]}>
          {value}
          {unit && <Text style={[styles.unit, { color: c.muted }]}> {unit}</Text>}
        </Text>
        {delta && <Text style={{ color: delta.up ? c.accent : c.muted, fontWeight: '700', fontSize: 15 }}>{delta.text}</Text>}
      </View>
      {note && <Text style={{ color: c.muted, fontSize: 13 }}>{note}</Text>}
    </View>
  );
}

function Medal({ award, c, delay }: { award: Award; c: Palette; delay: number }) {
  return (
    <Animated.View entering={ZoomIn.delay(delay).springify()} style={styles.medal}>
      <View style={[styles.medalOuter, { backgroundColor: award.earned ? c.ring1 : c.ringTrack }]}>
        <View style={[styles.medalInner, { backgroundColor: award.earned ? c.ring2 : c.card, borderColor: award.earned ? c.ring3 : c.border }]}>
          <SymbolView name={SYMBOLS[award.kind] as never} tintColor={award.earned ? '#FFFFFF' : c.muted} size={24} />
        </View>
      </View>
      <Text style={[styles.medalTitle, { color: award.earned ? c.text : c.muted }]} numberOfLines={2}>
        {award.title}
      </Text>
      <Text style={{ color: c.muted, fontSize: 12, textAlign: 'center' }} numberOfLines={1}>
        {award.detail}
      </Text>
    </Animated.View>
  );
}

const delta = (points: Point[], fmt: (v: number) => string) => {
  const first = points.find((p) => p.value > 0);
  const last = points.at(-1);
  if (!first || !last || points.length < 2 || last.value === first.value) return null;
  const d = last.value - first.value;
  return { text: `${d > 0 ? '▲' : '▼'} ${fmt(Math.abs(d))}`, up: d > 0 };
};

export default function Stats() {
  const c = usePalette();
  const { sessions, settings } = useStore();
  const { focus } = useLocalSearchParams<{ focus?: string }>();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [focusY, setFocusY] = useState<number | null>(null);
  useEffect(() => {
    if (focusY === null) return;
    const id = setTimeout(() => scroll.current?.scrollTo({ y: Math.max(0, focusY - 12), animated: true }), 350);
    return () => clearTimeout(id);
  }, [focusY]);
  const [range, setRange] = useState(12);
  const [pickedWeek, setPickedWeek] = useState<number | null>(null);
  const [scrubStrength, setScrubStrength] = useState<Point | null>(null);
  const [scrubLift, setScrubLift] = useState<Point | null>(null);
  const [scrubWeight, setScrubWeight] = useState<Point | null>(null);
  const [allAwards, setAllAwards] = useState(false);
  const logged = loggedExercises(sessions);
  const [lift, setLift] = useState<string | null>(null);
  const target = settings.daysPerWeek ?? 4;
  const finished = done(sessions);

  const jump = (key: string) => (y: number) => {
    if (focus === key && focusY === null) setFocusY(y);
  };

  if (finished.length === 0) {
    return (
      <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={styles.page}>
        <LargeTitle title="Stats" kicker={kicker()} right={<CloseButton />} />
        <View style={[styles.card, { backgroundColor: c.card, alignItems: 'center', paddingVertical: 28 }]}>
          <Rings rings={[0, 0, 0].map((_, i) => ({ fraction: 0, color: [c.ring1, c.ring2, c.ring3][i], track: c.ringTrack }))} size={120} stroke={14} />
          <Text style={[styles.sectionTitle, { color: c.text, marginTop: 8 }]}>Charts start after one workout</Text>
          <Text style={{ color: c.muted, textAlign: 'center' }}>Everything you log in the chat shows up here.</Text>
        </View>
      </ScrollView>
    );
  }

  const r = rings(sessions, target);
  const volume = weeklyVolume(sessions, range);
  const volumeAvg = (() => {
    const prior = volume.slice(0, -1).filter((p) => p.value > 0);
    return prior.length ? Math.round(prior.reduce((n, p) => n + p.value, 0) / prior.length) : null;
  })();
  const shownWeek = pickedWeek !== null ? volume[pickedWeek] : volume.at(-1);
  const strength = strengthSeries(sessions, range);
  const strengthNow = scrubStrength ?? strength.at(-1);
  const selected = lift ?? logged[0]?.name ?? null;
  const ls = selected ? liftSeries(sessions, selected) : null;
  const liftNow = scrubLift ?? ls?.points.at(-1);
  const liftFmt = (v: number) => (ls?.unit === 'lb' ? `${shown(v)}` : `${v}`);
  const weights = bodyweightSeries(settings.bodyweights);
  const weightNow = scrubWeight ?? weights.at(-1);
  const muscles = weeklyMuscleSets(sessions);
  const grid = consistency(sessions, 18);
  const notes = insights(sessions);
  const prs = prsSince(sessions, 30);
  const medals = awards(sessions, target);

  return (
    <ScrollView ref={scroll} style={{ backgroundColor: c.bg }} contentContainerStyle={styles.page}>
      <LargeTitle title="Stats" kicker={kicker()} right={<CloseButton />} />

      <Section title="This Week">
        <View style={styles.activity}>
          <Rings
            rings={[
              { fraction: r.workouts.value / r.workouts.goal, color: c.ring1, track: c.ringTrack },
              { fraction: r.muscles.value / r.muscles.goal, color: c.ring2, track: c.ringTrack },
              { fraction: r.sets.value / r.sets.goal, color: c.ring3, track: c.ringTrack },
            ]}
            size={126}
            stroke={15}
          />
          <View style={{ gap: 10, flex: 1 }}>
            {[
              { label: 'Workouts', v: r.workouts.value, g: r.workouts.goal, color: c.ring1 },
              { label: 'Muscles on target', v: r.muscles.value, g: r.muscles.goal, color: c.ring2 },
              { label: 'Sets', v: r.sets.value, g: r.sets.goal, color: c.ring3 },
            ].map((m) => (
              <View key={m.label}>
                <Text style={{ color: c.text, fontSize: 14, fontWeight: '600' }}>{m.label}</Text>
                <Text style={[styles.metric, { color: m.color }]}>
                  <CountUp value={m.v} />/{m.g}
                </Text>
              </View>
            ))}
          </View>
        </View>
      </Section>

      <Segmented
        options={[
          { label: '8 weeks', value: 8 },
          { label: '12 weeks', value: 12 },
          { label: '6 months', value: 26 },
        ]}
        value={range}
        onChange={(v) => {
          setPickedWeek(null);
          setRange(v);
        }}
      />

      <Section title="Volume" onLayout={jump('volume')}>
        <Headline
          label={pickedWeek !== null && shownWeek ? `WEEK OF ${short(shownWeek.date).toUpperCase()}` : 'THIS WEEK'}
          value={String(shownWeek?.value ?? 0)}
          unit="sets"
          note={volumeAvg !== null ? `${volumeAvg} a week on average. Touch a bar for that week.` : undefined}
        />
        <BarChart
          key={`v${range}`}
          points={volume}
          height={150}
          average={volumeAvg}
          labels={volume.map((p) => weekLabel(p.date))}
          onPick={setPickedWeek}
        />
      </Section>

      {strength.length > 0 && (
        <Section title="Strength" onLayout={jump('strength')}>
          <Headline
            label={scrubStrength ? short(scrubStrength.date).toUpperCase() : 'STRENGTH SCORE'}
            value={strengthNow ? shown(strengthNow.value).toLocaleString() : '0'}
            unit={getUnit()}
            delta={scrubStrength ? null : delta(strength, (v) => `${shown(v)} ${getUnit()}`)}
            note="Best estimated maxes on your main lifts, added up."
          />
          <LineChart key={`s${range}`} points={strength} height={150} scrub onScrub={setScrubStrength} format={(v) => `${shown(v)}`} />
        </Section>
      )}

      {ls && (
        <Section
          title="Lifts"
          onLayout={jump('lift')}
          action={
            <Pressable onPress={() => router.push({ pathname: '/lift/[name]', params: { name: ls.name } })}>
              <Text style={{ color: c.accent, fontSize: 16 }}>Open</Text>
            </Pressable>
          }>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {logged.map((e) => {
              const on = e.name === ls.name;
              return (
                <PressableScale
                  key={e.name}
                  onPress={() => {
                    setScrubLift(null);
                    setLift(e.name);
                  }}
                  style={[styles.chip, { backgroundColor: on ? c.accent : c.bg }]}>
                  <Text style={{ color: on ? c.accentText : c.text, fontWeight: '600' }}>{e.name}</Text>
                </PressableScale>
              );
            })}
          </ScrollView>
          <Headline
            label={scrubLift ? short(scrubLift.date).toUpperCase() : ls.unit === 'lb' ? 'ESTIMATED MAX' : 'BEST REPS'}
            value={liftNow ? liftFmt(liftNow.value) : '0'}
            unit={ls.unit === 'lb' ? getUnit() : 'reps'}
            delta={scrubLift ? null : delta(ls.points, (v) => `${liftFmt(v)} ${ls.unit === 'lb' ? getUnit() : 'reps'}`)}
            note={ls.best ? `Best set ${setText(ls.best, ls.name)}` : undefined}
          />
          <LineChart key={ls.name} points={ls.points} height={160} scrub onScrub={setScrubLift} format={liftFmt} />
        </Section>
      )}

      <Section title="Muscles" onLayout={jump('muscle')}>
        <Text style={{ color: c.muted, fontSize: 13 }}>Hard sets in the last 7 days. The shaded zone is the 10 to 20 a week research supports for growth.</Text>
        {MUSCLES.filter((m) => muscles[m] > 0 || ['chest', 'back', 'shoulders', 'quads', 'hamstrings', 'biceps', 'triceps'].includes(m)).map((m) => {
          const max = 24;
          return (
            <View key={m} style={styles.muscleRow}>
              <Text style={[styles.muscleName, { color: c.text }]}>{cap(m)}</Text>
              <View style={[styles.track, { backgroundColor: c.ringTrack }]}>
                <View style={[styles.zone, { left: `${(WEEKLY_SET_TARGET[0] / max) * 100}%`, width: `${((WEEKLY_SET_TARGET[1] - WEEKLY_SET_TARGET[0]) / max) * 100}%`, backgroundColor: c.accent }]} />
                <Animated.View
                  entering={FadeInDown.duration(500)}
                  style={[styles.fill, { width: `${Math.min(1, muscles[m] / max) * 100}%`, backgroundColor: muscles[m] >= WEEKLY_SET_TARGET[0] ? c.accent : c.muted }]}
                />
              </View>
              <Text style={[styles.count, { color: muscles[m] >= WEEKLY_SET_TARGET[0] ? c.accent : c.muted }]}>{muscles[m]}</Text>
            </View>
          );
        })}
      </Section>

      <Section title="Consistency">
        <View style={styles.headRow}>
          <Text style={[styles.big, { color: c.text }]}>
            {grid.flat().filter((d) => d.sets > 0).length}
            <Text style={[styles.unit, { color: c.muted }]}> days in 18 weeks</Text>
          </Text>
        </View>
        <View style={{ alignItems: 'center' }}>
          <Heatmap weeks={grid} size={14} gap={4} />
        </View>
      </Section>

      {weights.length > 0 && (
        <Section title="Bodyweight" onLayout={jump('bodyweight')}>
          <Headline
            label={scrubWeight ? short(scrubWeight.date).toUpperCase() : 'LATEST'}
            value={weightNow ? `${shown(weightNow.value)}` : '0'}
            unit={getUnit()}
            delta={scrubWeight ? null : delta(weights, (v) => `${shown(v)} ${getUnit()}`)}
          />
          {weights.length > 1 && <LineChart points={weights} height={130} scrub onScrub={setScrubWeight} format={(v) => `${shown(v)}`} />}
        </Section>
      )}

      {(notes.plateaus.length > 0 || notes.gains.length > 0) && (
        <Section title="Insights">
          {notes.gains.map((g) => (
            <Pressable key={g.name} onPress={() => router.push({ pathname: '/lift/[name]', params: { name: g.name } })} style={styles.insight}>
              <View style={[styles.icon, { backgroundColor: c.chip }]}>
                <SymbolView name={{ ios: 'arrow.up.right', android: 'trending_up', web: 'trending_up' }} tintColor={c.accent} size={15} />
              </View>
              <Text style={{ color: c.text, flex: 1, fontSize: 15 }}>
                <Text style={{ fontWeight: '700' }}>{g.name}</Text> up {shown(g.change)} {getUnit()} in 4 weeks
              </Text>
            </Pressable>
          ))}
          {notes.plateaus.map((p) => (
            <Pressable key={p.name} onPress={() => router.push({ pathname: '/lift/[name]', params: { name: p.name } })} style={styles.insight}>
              <View style={[styles.icon, { backgroundColor: c.bg }]}>
                <SymbolView name={{ ios: 'equal', android: 'drag_handle', web: 'drag_handle' }} tintColor={c.muted} size={15} />
              </View>
              <Text style={{ color: c.text, flex: 1, fontSize: 15 }}>
                <Text style={{ fontWeight: '700' }}>{p.name}</Text> has no new best in {p.sessionsSince} sessions. Best is {setText(p.best, p.name)}.
              </Text>
            </Pressable>
          ))}
        </Section>
      )}

      <Section title="Records" onLayout={jump('prs')}>
        <Text style={[styles.label, { color: c.muted }]}>LAST 30 DAYS</Text>
        {prs.length === 0 && <Text style={{ color: c.muted }}>No PRs in the last 30 days yet.</Text>}
        {prs.slice(0, 8).map((p, i) => (
          <Pressable
            key={`${p.name}${p.date}`}
            onPress={() => router.push({ pathname: '/lift/[name]', params: { name: p.name } })}
            style={[styles.pr, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.border }]}>
            <View style={[styles.icon, { backgroundColor: c.chip }]}>
              <SymbolView name={{ ios: 'trophy.fill', android: 'emoji_events', web: 'emoji_events' }} tintColor={c.accent} size={14} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: c.text, fontWeight: '600' }}>{p.name}</Text>
              <Text style={{ color: c.muted, fontSize: 13 }}>
                {setText(p.set, p.name)} · {short(p.date)}
              </Text>
            </View>
            <Text style={{ color: c.accent, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{p.unit === 'lb' ? `${shown(p.value)} ${getUnit()}` : `${p.value} reps`}</Text>
          </Pressable>
        ))}
      </Section>

      <Section
        title="Awards"
        action={
          <Pressable onPress={() => setAllAwards(!allAwards)}>
            <Text style={{ color: c.accent, fontSize: 16 }}>{allAwards ? 'Show Less' : 'Show All'}</Text>
          </Pressable>
        }>
        <View style={styles.medals}>
          {(allAwards ? medals : medals.slice(0, 6)).map((a, i) => (
            <Medal key={a.id} award={a} c={c} delay={i * 40} />
          ))}
        </View>
      </Section>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 16, gap: 24, paddingBottom: 56 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 4 },
  sectionTitle: { fontSize: 22, fontWeight: '700', letterSpacing: -0.4 },
  card: { borderRadius: 20, padding: 16, gap: 14 },
  activity: { flexDirection: 'row', alignItems: 'center', gap: 22 },
  metric: { fontSize: 24, fontWeight: '700', fontVariant: ['tabular-nums'], letterSpacing: -0.4 },
  label: { fontSize: 12, fontWeight: '700', letterSpacing: 0.8 },
  headRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' },
  big: { fontSize: 36, fontWeight: '700', letterSpacing: -1, fontVariant: ['tabular-nums'] },
  unit: { fontSize: 16, fontWeight: '600', letterSpacing: 0 },
  chip: { borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  muscleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  muscleName: { width: 92, fontSize: 15 },
  track: { flex: 1, height: 10, borderRadius: 5, overflow: 'hidden' },
  zone: { position: 'absolute', top: 0, bottom: 0, opacity: 0.18 },
  fill: { height: 10, borderRadius: 5 },
  count: { width: 26, textAlign: 'right', fontWeight: '700', fontVariant: ['tabular-nums'] },
  insight: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  icon: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  pr: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  medals: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 18 },
  medal: { width: '33.33%', alignItems: 'center', gap: 6, paddingHorizontal: 4 },
  medalOuter: { width: 68, height: 68, borderRadius: 34, alignItems: 'center', justifyContent: 'center' },
  medalInner: { width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
  medalTitle: { fontSize: 13, fontWeight: '700', textAlign: 'center' },
});

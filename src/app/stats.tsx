import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';

import { CountUp } from '@/components/motion';
import { Rings } from '@/components/rings';
import { CloseButton } from '@/components/header';
import { usePalette, type Palette } from '@/components/theme';
import { Bar, Card, LargeTitle } from '@/components/ui';
import { awards, rings, type Award } from '@/engine/awards';
import { working } from '@/engine/coach';
import { setText } from '@/engine/format';
import { DAY_LABELS, EMPHASIS_LABELS } from '@/engine/program';
import { done, durationMinutes, insights, MUSCLES, personalRecords, strengthScore, weekDays, weekStreak, WEEKLY_SET_TARGET, weeklyMuscleSets } from '@/engine/stats';
import { getUnit, shown } from '@/engine/units';
import { useStore } from '@/storage/sessions';

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const when = (iso: string) => new Date(iso).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
const kicker = () => new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });

const SYMBOLS: Record<Award['kind'], { ios: string; android: string; web: string }> = {
  workouts: { ios: 'dumbbell.fill', android: 'fitness_center', web: 'fitness_center' },
  streak: { ios: 'flame.fill', android: 'local_fire_department', web: 'local_fire_department' },
  pr: { ios: 'trophy.fill', android: 'emoji_events', web: 'emoji_events' },
  week: { ios: 'calendar', android: 'event_available', web: 'event_available' },
  club: { ios: 'star.fill', android: 'star', web: 'star' },
};

function Metric({ label, value, goal, unit, color }: { label: string; value: number; goal: number; unit: string; color: string }) {
  const c = usePalette();
  return (
    <View>
      <Text style={[styles.metricLabel, { color: c.text }]}>{label}</Text>
      <Text style={[styles.metricValue, { color }]}>
        <CountUp value={value} />/{goal}
        <Text style={styles.metricUnit}> {unit}</Text>
      </Text>
    </View>
  );
}

function Medal({ award, c, delay }: { award: Award; c: Palette; delay: number }) {
  return (
    <Animated.View entering={ZoomIn.delay(delay).springify()} style={styles.medal}>
      <View style={[styles.medalOuter, { backgroundColor: award.earned ? c.ring1 : c.ringTrack }]}>
        <View style={[styles.medalInner, { backgroundColor: award.earned ? c.ring2 : c.card, borderColor: award.earned ? c.ring3 : c.border }]}>
          <SymbolView name={SYMBOLS[award.kind] as never} tintColor={award.earned ? '#FFFFFF' : c.muted} size={26} />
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

export default function Progress() {
  const c = usePalette();
  const { sessions, settings } = useStore();
  const [allAwards, setAllAwards] = useState(false);
  const [allWorkouts, setAllWorkouts] = useState(false);
  const finished = done(sessions);
  const target = settings.daysPerWeek ?? 4;

  if (finished.length === 0) {
    return (
      <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={styles.page}>
        <LargeTitle title="Stats" kicker={kicker()} right={<CloseButton />} />
        <View style={[styles.emptyCard, { backgroundColor: c.card }]}>
          <Rings
            rings={[
              { fraction: 0, color: c.ring1, track: c.ringTrack },
              { fraction: 0, color: c.ring2, track: c.ringTrack },
              { fraction: 0, color: c.ring3, track: c.ringTrack },
            ]}
            size={120}
            stroke={14}
          />
          <Text style={[styles.emptyTitle, { color: c.text }]}>Your rings fill as you train</Text>
          <Text style={{ color: c.muted, textAlign: 'center' }}>
            Tell the Coach what you&apos;re training. Workouts, muscles on target and sets show up here.
          </Text>
        </View>
      </ScrollView>
    );
  }

  const r = rings(sessions, target);
  const muscles = weeklyMuscleSets(sessions);
  const records = personalRecords(sessions);
  const weights = settings.bodyweights ?? [];
  const latest = weights.at(-1);
  const first = weights[0];
  const days = weekDays(sessions);
  const strength = strengthScore(sessions);
  const notes = insights(sessions);
  const medals = awards(sessions, target);
  const shownMedals = allAwards ? medals : medals.slice(0, 6);
  const today = (new Date().getDay() + 6) % 7;
  const streak = weekStreak(sessions);
  const list = allWorkouts ? finished : finished.slice(0, 5);

  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={styles.page}>
      <LargeTitle title="Stats" kicker={kicker()} right={<CloseButton />} />

      <Card title="This Week">
        <View style={styles.activity}>
          <Rings
            rings={[
              { fraction: r.workouts.value / r.workouts.goal, color: c.ring1, track: c.ringTrack },
              { fraction: r.muscles.value / r.muscles.goal, color: c.ring2, track: c.ringTrack },
              { fraction: r.sets.value / r.sets.goal, color: c.ring3, track: c.ringTrack },
            ]}
          />
          <View style={{ gap: 10, flexShrink: 1 }}>
            <Metric label="Workouts" value={r.workouts.value} goal={r.workouts.goal} unit="" color={c.ring1} />
            <Metric label="Muscles on target" value={r.muscles.value} goal={r.muscles.goal} unit="" color={c.ring2} />
            <Metric label="Sets" value={r.sets.value} goal={r.sets.goal} unit="" color={c.ring3} />
          </View>
        </View>
        <View style={[styles.week, { borderColor: c.border }]}>
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
            <View key={i} style={styles.day}>
              <Text style={{ color: i === today ? c.text : c.muted, fontSize: 12, fontWeight: i === today ? '800' : '600' }}>{d}</Text>
              <View
                style={[
                  styles.dayDot,
                  days[i]
                    ? { backgroundColor: c.ring1 }
                    : { borderWidth: 3, borderColor: i === today ? c.ring2 : c.ringTrack },
                ]}
              />
            </View>
          ))}
        </View>
        <Text style={{ color: c.muted, fontSize: 13 }}>
          Muscles on target means {WEEKLY_SET_TARGET[0]}+ hard sets this week. Sets are compared with your {r.sets.fromHistory ? 'weekly average over the last 4 weeks' : 'weekly plan'}.
          {streak > 1 ? ` ${streak}-week streak.` : ''}
        </Text>
      </Card>

      {strength.score > 0 && (
        <Card title="Strength">
          <View style={styles.scoreRow}>
            <View>
              <Text style={[styles.metricLabel, { color: c.text }]}>Strength score</Text>
              <Text style={[styles.bigNumber, { color: c.accent }]}>
                <CountUp value={Math.round(shown(strength.score))} format={(n) => n.toLocaleString()} duration={1100} />
              </Text>
            </View>
            {strength.change !== 0 && (
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={[styles.metricLabel, { color: c.text }]}>4 weeks</Text>
                <Text style={[styles.change, { color: strength.change > 0 ? c.accent : c.muted }]}>
                  {strength.change > 0 ? '+' : '−'}
                  {Math.abs(Math.round(shown(strength.change)))}
                  <Text style={styles.metricUnit}> {getUnit()}</Text>
                </Text>
              </View>
            )}
          </View>
          <Text style={{ color: c.muted, fontSize: 13 }}>Your best estimated maxes added up across {strength.lifts.join(', ')}.</Text>
        </Card>
      )}

      {(notes.plateaus.length > 0 || notes.gains.length > 0 || notes.under.length > 0) && (
        <Card title="Insights">
          {notes.gains.map((g) => (
            <Pressable key={g.name} onPress={() => router.push({ pathname: '/lift/[name]', params: { name: g.name } })} style={styles.insight}>
              <View style={[styles.icon, { backgroundColor: c.chip }]}>
                <SymbolView name={{ ios: 'arrow.up.right', android: 'trending_up', web: 'trending_up' }} tintColor={c.accent} size={16} />
              </View>
              <Text style={{ color: c.text, flexShrink: 1, fontSize: 15 }}>
                <Text style={{ fontWeight: '700' }}>{g.name}</Text> est. max up {shown(g.change)} {getUnit()} in 4 weeks
              </Text>
            </Pressable>
          ))}
          {notes.plateaus.map((p) => (
            <Pressable key={p.name} onPress={() => router.push({ pathname: '/lift/[name]', params: { name: p.name } })} style={styles.insight}>
              <View style={[styles.icon, { backgroundColor: c.bg }]}>
                <SymbolView name={{ ios: 'equal', android: 'drag_handle', web: 'drag_handle' }} tintColor={c.muted} size={16} />
              </View>
              <Text style={{ color: c.text, flexShrink: 1, fontSize: 15 }}>
                <Text style={{ fontWeight: '700' }}>{p.name}</Text> has no new best in {p.sessionsSince} sessions. Best is still {setText(p.best)}.
              </Text>
            </Pressable>
          ))}
          {notes.under.length > 0 && (
            <View style={styles.insight}>
              <View style={[styles.icon, { backgroundColor: c.bg }]}>
                <SymbolView name={{ ios: 'exclamationmark', android: 'priority_high', web: 'priority_high' }} tintColor={c.muted} size={16} />
              </View>
              <Text style={{ color: c.text, flexShrink: 1, fontSize: 15 }}>
                Under {WEEKLY_SET_TARGET[0]} sets this week: {notes.under.map((u) => `${u.muscle} ${u.sets}`).join(', ')}
              </Text>
            </View>
          )}
        </Card>
      )}

      <Card
        title="Awards"
        action={
          medals.length > 6 ? (
            <Pressable onPress={() => setAllAwards(!allAwards)}>
              <Text style={{ color: c.accent, fontSize: 16 }}>{allAwards ? 'Show Less' : 'Show All'}</Text>
            </Pressable>
          ) : undefined
        }>
        <View style={styles.medals}>
          {shownMedals.map((a, i) => (
            <Medal key={a.id} award={a} c={c} delay={i * 50} />
          ))}
        </View>
      </Card>

      <Card title="Sets per Muscle">
        {MUSCLES.filter((m) => muscles[m] > 0 || ['chest', 'back', 'shoulders', 'quads', 'hamstrings'].includes(m)).map((m) => (
          <View key={m} style={styles.muscle}>
            <Text style={[styles.muscleName, { color: c.text }]}>{cap(m)}</Text>
            <Bar fraction={muscles[m] / WEEKLY_SET_TARGET[1]} color={muscles[m] >= WEEKLY_SET_TARGET[0] ? c.ring2 : c.muted} track={c.ringTrack} />
            <Text style={[styles.count, { color: c.muted }]}>{muscles[m]}</Text>
          </View>
        ))}
        <Text style={{ color: c.muted, fontSize: 13 }}>
          Research supports roughly {WEEKLY_SET_TARGET[0]} to {WEEKLY_SET_TARGET[1]} hard sets per muscle each week for growth.
        </Text>
      </Card>

      {latest && (
        <Card title="Bodyweight">
          <Text style={[styles.bigNumber, { color: c.text }]}>
            {shown(latest.lb)}
            <Text style={styles.metricUnit}> {getUnit()}</Text>
          </Text>
          {first && first !== latest && (
            <Text style={{ color: c.muted }}>
              {shown(latest.lb) - shown(first.lb) >= 0 ? '+' : ''}
              {Math.round((shown(latest.lb) - shown(first.lb)) * 10) / 10} {getUnit()} since {when(first.date)}
            </Text>
          )}
        </Card>
      )}

      <Card title="Best Lifts">
        {records.map((rec, i) => (
          <Pressable
            key={rec.anchor.name}
            onPress={() => router.push({ pathname: '/lift/[name]', params: { name: rec.anchor.name } })}
            style={({ pressed }) => [styles.listRow, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.border }, { opacity: pressed ? 0.6 : 1 }]}>
            <View style={{ flexShrink: 1, gap: 2 }}>
              <Text style={[styles.rowTitle, { color: c.text }]}>{rec.anchor.name}</Text>
              <Text style={{ color: c.muted }}>Best {setText(rec.best, rec.anchor.name)}</Text>
            </View>
            <Text style={[styles.rowValue, { color: c.accent }]}>
              {rec.est !== null ? shown(rec.est) : rec.best.reps}
              <Text style={{ fontSize: 13, color: c.muted }}> {rec.est !== null ? getUnit() : 'reps'}</Text>
            </Text>
          </Pressable>
        ))}
      </Card>

      <Card
        title="Workouts"
        action={
          finished.length > 5 ? (
            <Pressable onPress={() => setAllWorkouts(!allWorkouts)}>
              <Text style={{ color: c.accent, fontSize: 16 }}>{allWorkouts ? 'Show Less' : 'Show More'}</Text>
            </Pressable>
          ) : undefined
        }>
        {list.map((s, i) => {
          const minutes = durationMinutes(s);
          const sets = s.exercises.reduce((n, e) => n + working(e.sets).length, 0);
          return (
            <Animated.View key={s.id} entering={FadeInDown.delay(i * 40)}>
              <Pressable
                onPress={() => router.push({ pathname: '/workout/[id]', params: { id: s.id } })}
                style={({ pressed }) => [styles.workoutRow, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.border }, { opacity: pressed ? 0.6 : 1 }]}>
                <View style={[styles.workoutIcon, { backgroundColor: c.chip }]}>
                  <SymbolView name={{ ios: 'dumbbell.fill', android: 'fitness_center', web: 'fitness_center' }} tintColor={c.accent} size={20} />
                </View>
                <View style={{ flex: 1, gap: 1 }}>
                  <Text style={[styles.rowTitle, { color: c.text }]}>{DAY_LABELS[s.dayType].split(' (')[0]}</Text>
                  <Text style={[styles.rowValue, { color: c.accent }]}>
                    {minutes ?? sets}
                    <Text style={{ fontSize: 13 }}>{minutes ? ' MIN' : ' SETS'}</Text>
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 2 }}>
                  <Text style={{ color: c.muted, fontSize: 13 }}>{when(s.date)}</Text>
                  <Text style={{ color: c.muted, fontSize: 13 }}>{EMPHASIS_LABELS[s.emphasis]}</Text>
                </View>
              </Pressable>
            </Animated.View>
          );
        })}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 16, gap: 22, paddingBottom: 48 },
  emptyCard: { borderRadius: 16, padding: 24, alignItems: 'center', gap: 10 },
  emptyTitle: { fontSize: 20, fontWeight: '700', textAlign: 'center', marginTop: 6 },
  activity: { flexDirection: 'row', alignItems: 'center', gap: 20 },
  metricLabel: { fontSize: 15, fontWeight: '600' },
  metricValue: { fontSize: 26, fontWeight: '700', fontVariant: ['tabular-nums'], letterSpacing: -0.5 },
  metricUnit: { fontSize: 15, fontWeight: '600' },
  bigNumber: { fontSize: 40, fontWeight: '700', fontVariant: ['tabular-nums'], letterSpacing: -1 },
  change: { fontSize: 26, fontWeight: '700', fontVariant: ['tabular-nums'] },
  scoreRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  week: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth },
  day: { alignItems: 'center', gap: 6 },
  dayDot: { width: 26, height: 26, borderRadius: 13 },
  insight: { flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 2 },
  icon: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  medals: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 18 },
  medal: { width: '33.33%', alignItems: 'center', gap: 6, paddingHorizontal: 4 },
  medalOuter: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
  medalInner: { width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
  medalTitle: { fontSize: 13, fontWeight: '700', textAlign: 'center' },
  muscle: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  muscleName: { width: 96, fontSize: 15 },
  count: { width: 26, textAlign: 'right', fontVariant: ['tabular-nums'] },
  listRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingVertical: 10 },
  rowTitle: { fontSize: 16, fontWeight: '600' },
  rowValue: { fontSize: 22, fontWeight: '700', fontVariant: ['tabular-nums'] },
  workoutRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  workoutIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});

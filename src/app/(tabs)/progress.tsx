import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';

import { CountUp } from '@/components/motion';
import { Bar, Card, Stat } from '@/components/ui';
import { usePalette } from '@/components/theme';
import { working } from '@/engine/coach';
import { setText } from '@/engine/format';
import { DAY_LABELS, EMPHASIS_LABELS } from '@/engine/program';
import {
  done,
  durationMinutes,
  MUSCLES,
  personalRecords,
  WEEKLY_SET_TARGET,
  weekDays,
  weekStreak,
  weeklyMuscleSets,
  workoutsThisWeek,
} from '@/engine/stats';
import { getUnit, shown } from '@/engine/units';
import { useStore } from '@/storage/sessions';

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const when = (iso: string) => new Date(iso).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });

export default function Progress() {
  const c = usePalette();
  const { sessions, settings } = useStore();
  const finished = done(sessions);
  const target = settings.daysPerWeek ?? 4;
  const muscles = weeklyMuscleSets(sessions);
  const records = personalRecords(sessions);
  const weights = settings.bodyweights ?? [];
  const latest = weights.at(-1);
  const first = weights[0];
  const days = weekDays(sessions);
  const today = (new Date().getDay() + 6) % 7;

  if (finished.length === 0) {
    return (
      <View style={[styles.empty, { backgroundColor: c.bg }]}>
        <Animated.Text entering={FadeInDown.duration(400)} style={[styles.emptyTitle, { color: c.text }]}>
          Your progress starts with one workout
        </Animated.Text>
        <Animated.Text entering={FadeInDown.delay(120).duration(400)} style={{ color: c.muted, textAlign: 'center' }}>
          Tell the Coach what you&apos;re training. Records, charts and streaks show up here after you finish.
        </Animated.Text>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Card title="This week">
        <View style={styles.week}>
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
            <View key={i} style={styles.day}>
              <Text style={{ color: i === today ? c.accent : c.muted, fontSize: 12, fontWeight: i === today ? '800' : '600' }}>{d}</Text>
              {days[i] ? (
                <Animated.View entering={ZoomIn.delay(i * 60).springify()} style={[styles.dayDot, { backgroundColor: c.accent }]}>
                  <Text style={{ color: c.accentText, fontWeight: '900', fontSize: 13 }}>✓</Text>
                </Animated.View>
              ) : (
                <View style={[styles.dayDot, { borderWidth: i === today ? 2 : 1, borderColor: i === today ? c.accent : c.border }]} />
              )}
            </View>
          ))}
        </View>
        <View style={styles.stats}>
          <Stat label="workouts" value={`${workoutsThisWeek(sessions)}/${target}`} />
          <Stat label="week streak" value={<CountUp value={weekStreak(sessions)} />} />
          <Stat label="all time" value={<CountUp value={finished.length} />} />
        </View>
      </Card>

      <Card title="Sets per muscle this week">
        {MUSCLES.map((m) => (
          <View key={m} style={styles.muscle}>
            <Text style={[styles.muscleName, { color: c.text }]}>{cap(m)}</Text>
            <Bar
              fraction={muscles[m] / WEEKLY_SET_TARGET[1]}
              color={muscles[m] >= WEEKLY_SET_TARGET[0] ? c.accent : c.muted}
              track={c.border}
            />
            <Text style={[styles.count, { color: c.muted }]}>{muscles[m]}</Text>
          </View>
        ))}
        <Text style={{ color: c.muted, fontSize: 13 }}>
          Research supports roughly {WEEKLY_SET_TARGET[0]} to {WEEKLY_SET_TARGET[1]} hard sets per muscle each week for growth. Blue bars are in that range.
        </Text>
      </Card>

      {latest && (
        <Card title="Bodyweight">
          <Text style={{ color: c.text, fontSize: 22, fontWeight: '700' }}>
            {shown(latest.lb)} {getUnit()}
          </Text>
          {first && first !== latest && (
            <Text style={{ color: c.muted }}>
              {shown(latest.lb) - shown(first.lb) >= 0 ? '+' : ''}
              {Math.round((shown(latest.lb) - shown(first.lb)) * 10) / 10} {getUnit()} since {when(first.date)}
            </Text>
          )}
        </Card>
      )}

      <Card title="Best lifts">
        {records.map((r) => (
          <Pressable
            key={r.anchor.name}
            onPress={() => router.push({ pathname: '/lift/[name]', params: { name: r.anchor.name } })}
            style={({ pressed }) => [styles.listRow, { borderColor: c.border, opacity: pressed ? 0.6 : 1 }]}>
            <View style={{ flexShrink: 1 }}>
              <Text style={[styles.rowTitle, { color: c.text }]}>{r.anchor.name}</Text>
              <Text style={{ color: c.muted }}>
                Best {setText(r.best)} · est. max {shown(r.e1rm)} {getUnit()}
              </Text>
            </View>
            <Text style={{ color: c.accent, fontWeight: '700' }}>›</Text>
          </Pressable>
        ))}
      </Card>

      <Card title="Workouts">
        {finished.map((s) => {
          const minutes = durationMinutes(s);
          const sets = s.exercises.reduce((n, e) => n + working(e.sets).length, 0);
          return (
            <Pressable
              key={s.id}
              onPress={() => router.push({ pathname: '/workout/[id]', params: { id: s.id } })}
              style={({ pressed }) => [styles.listRow, { borderColor: c.border, opacity: pressed ? 0.6 : 1 }]}>
              <View style={{ flexShrink: 1 }}>
                <Text style={[styles.rowTitle, { color: c.text }]}>
                  {DAY_LABELS[s.dayType]} · {EMPHASIS_LABELS[s.emphasis]}
                </Text>
                <Text style={{ color: c.muted }}>
                  {when(s.date)} · {sets} sets{minutes ? ` · ${minutes} min` : ''}
                  {s.gym ? ` · ${s.gym}` : ''}
                </Text>
              </View>
              <Text style={{ color: c.accent, fontWeight: '700' }}>›</Text>
            </Pressable>
          );
        })}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, gap: 14, paddingBottom: 40 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 8 },
  emptyTitle: { fontSize: 20, fontWeight: '700', textAlign: 'center' },
  stats: { flexDirection: 'row', gap: 12 },
  week: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  day: { alignItems: 'center', gap: 6 },
  dayDot: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  muscle: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  muscleName: { width: 96, fontSize: 15 },
  count: { width: 26, textAlign: 'right', fontVariant: ['tabular-nums'] },
  listRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth },
  rowTitle: { fontSize: 16, fontWeight: '600' },
});

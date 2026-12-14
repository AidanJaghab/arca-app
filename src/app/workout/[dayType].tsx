import { Stack, router, useLocalSearchParams } from 'expo-router';
import { Alert, Pressable, ScrollView, StyleSheet, Text } from 'react-native';

import { ExerciseCard } from '@/components/exercise-card';
import { usePalette } from '@/components/theme';
import { planDay } from '@/engine/coach';
import { DAY_LABELS, DAY_TYPES, EMPHASIS_LABELS } from '@/engine/program';
import type { DayType, Emphasis } from '@/engine/types';
import { useSessions } from '@/storage/sessions';

const ABOUT: Record<Emphasis, string> = {
  calibration: 'First time on this day. Find honest starting weights. No max-outs: stop each lift with about 2 reps left.',
  heavy: 'Heavy day. Fewer reps, more weight, long rests.',
  moderate_hypertrophy: 'Moderate day. One heavier set, then moderate reps.',
  high_volume: 'High volume day. One lighter primer, then high reps at lower weight.',
};

export default function Workout() {
  const c = usePalette();
  const { dayType } = useLocalSearchParams<{ dayType: string }>();
  const { sessions, start, logSet, removeLastSet, finish, discard } = useSessions();

  if (!DAY_TYPES.includes(dayType as DayType)) {
    return <Text style={{ color: c.text, padding: 16 }}>Unknown day.</Text>;
  }
  const type = dayType as DayType;

  const open = sessions.find((s) => s.status === 'in_progress');
  const mine = open?.dayType === type ? open : undefined;
  const blocked = open && !mine;
  const plan = planDay(type, sessions);
  const emphasis = mine?.emphasis ?? plan.emphasis;

  const button = (label: string, onPress: () => void, color: string, text: string) => (
    <Pressable onPress={onPress} style={[styles.button, { backgroundColor: color }]}>
      <Text style={[styles.buttonText, { color: text }]}>{label}</Text>
    </Pressable>
  );

  return (
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: DAY_LABELS[type] }} />
      <Text style={[styles.emphasis, { color: c.text }]}>{EMPHASIS_LABELS[emphasis]}</Text>
      <Text style={{ color: c.muted }}>{ABOUT[emphasis]}</Text>

      {blocked && (
        <Text style={{ color: c.danger }}>
          Your {DAY_LABELS[open.dayType]} workout is still open. Finish or discard it first.
        </Text>
      )}

      {plan.prescriptions.map((p) => (
        <ExerciseCard
          key={p.anchor.name}
          prescription={p}
          logged={mine?.exercises.find((e) => e.name === p.anchor.name)?.sets ?? []}
          active={!!mine}
          onLog={(set) => mine && logSet(mine.id, p.anchor.name, set)}
          onUndo={() => mine && removeLastSet(mine.id, p.anchor.name)}
        />
      ))}

      {!open && button('Start workout', () => start(type, plan.emphasis), c.accent, c.accentText)}

      {mine &&
        button(
          'Finish workout',
          () => {
            if (mine.exercises.length === 0) discard(mine.id);
            else finish(mine.id);
            router.back();
          },
          c.accent,
          c.accentText,
        )}

      {mine &&
        button(
          'Discard workout',
          () =>
            Alert.alert('Discard this workout?', 'Every set you logged today will be deleted.', [
              { text: 'Keep', style: 'cancel' },
              { text: 'Discard', style: 'destructive', onPress: () => discard(mine.id) },
            ]),
          c.card,
          c.danger,
        )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, gap: 12, paddingBottom: 48 },
  emphasis: { fontSize: 24, fontWeight: '700' },
  button: { borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  buttonText: { fontSize: 17, fontWeight: '700' },
});

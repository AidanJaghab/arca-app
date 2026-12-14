import { Link, router } from 'expo-router';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { usePalette } from '@/components/theme';
import { planDay } from '@/engine/coach';
import { DAY_LABELS, DAY_TYPES, EMPHASIS_LABELS, TEMPLATES } from '@/engine/program';
import { useSessions } from '@/storage/sessions';

export default function Home() {
  const c = usePalette();
  const { ready, sessions } = useSessions();

  if (!ready) return <ActivityIndicator style={{ marginTop: 48 }} />;

  const open = sessions.find((s) => s.status === 'in_progress');

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text style={[styles.lead, { color: c.muted }]}>Pick today&apos;s day. Arca shows what&apos;s due.</Text>

      {open && (
        <Pressable
          onPress={() => router.push(`/workout/${open.dayType}`)}
          style={[styles.card, { backgroundColor: c.accent, borderColor: c.accent }]}>
          <Text style={[styles.title, { color: c.accentText }]}>Resume {DAY_LABELS[open.dayType]}</Text>
          <Text style={{ color: c.accentText }}>Workout in progress</Text>
        </Pressable>
      )}

      {DAY_TYPES.map((dayType) => {
        const { emphasis } = planDay(dayType, sessions);
        return (
          <Pressable
            key={dayType}
            onPress={() => router.push(`/workout/${dayType}`)}
            style={({ pressed }) => [
              styles.card,
              { backgroundColor: c.card, borderColor: c.border, opacity: pressed ? 0.7 : 1 },
            ]}>
            <View style={styles.row}>
              <Text style={[styles.title, { color: c.text }]}>{DAY_LABELS[dayType]}</Text>
              <Text style={[styles.chip, { backgroundColor: c.chip, color: c.accent }]}>
                {EMPHASIS_LABELS[emphasis]}
              </Text>
            </View>
            <Text style={{ color: c.muted }} numberOfLines={1}>
              {TEMPLATES[dayType].map((a) => a.name).join(' · ')}
            </Text>
          </Pressable>
        );
      })}

      <Link href="/history" style={[styles.link, { color: c.accent }]}>
        View history
      </Link>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, gap: 12 },
  lead: { fontSize: 15, marginBottom: 4 },
  card: { borderWidth: 1, borderRadius: 14, padding: 16, gap: 6 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  title: { fontSize: 18, fontWeight: '600', flexShrink: 1 },
  chip: { fontSize: 13, fontWeight: '600', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, overflow: 'hidden' },
  link: { fontSize: 16, fontWeight: '600', textAlign: 'center', paddingVertical: 12 },
});

import { FlatList, StyleSheet, Text, View } from 'react-native';

import { usePalette } from '@/components/theme';
import { DAY_LABELS, EMPHASIS_LABELS } from '@/engine/program';
import { setText } from '@/engine/format';
import { useStore } from '@/storage/sessions';

export default function History() {
  const c = usePalette();
  const done = useStore().sessions.filter((s) => s.status === 'completed');

  return (
    <FlatList
      data={done}
      keyExtractor={(s) => s.id}
      contentContainerStyle={styles.page}
      ListEmptyComponent={<Text style={{ color: c.muted }}>No finished workouts yet.</Text>}
      renderItem={({ item }) => (
        <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }]}>
          <Text style={[styles.title, { color: c.text }]}>
            {DAY_LABELS[item.dayType]} · {EMPHASIS_LABELS[item.emphasis]}
          </Text>
          <Text style={{ color: c.muted }}>{new Date(item.date).toLocaleDateString()}</Text>
          {item.exercises.map((e) => (
            <Text key={e.name} style={{ color: c.text }}>
              {e.name}: {e.sets.map(setText).join(', ')}
            </Text>
          ))}
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, gap: 12 },
  card: { borderWidth: 1, borderRadius: 14, padding: 16, gap: 4 },
  title: { fontSize: 17, fontWeight: '600' },
});

import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { PressableScale } from '@/components/motion';
import { usePalette } from '@/components/theme';
import { LargeTitle } from '@/components/ui';
import { CATALOG, EQUIPMENT_LABELS, searchExercises, type Equipment } from '@/engine/catalog';
import { MUSCLES } from '@/engine/stats';
import type { Muscle } from '@/engine/types';
import { useStore } from '@/storage/sessions';

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const EQUIPMENT = Object.keys(EQUIPMENT_LABELS) as Equipment[];

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const c = usePalette();
  return (
    <PressableScale
      onPress={onPress}
      style={[styles.chip, { backgroundColor: on ? c.accent : c.card }]}>
      <Text style={{ color: on ? c.accentText : c.text, fontWeight: '600', fontSize: 14 }}>{label}</Text>
    </PressableScale>
  );
}

export default function Library() {
  const c = usePalette();
  const { sessions } = useStore();
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState<Muscle | undefined>();
  const [equipment, setEquipment] = useState<Equipment | undefined>();
  const [mine, setMine] = useState(false);

  const logged = useMemo(() => {
    const names = new Set<string>();
    for (const s of sessions) for (const e of s.exercises) if (e.sets.length > 0) names.add(e.name);
    return names;
  }, [sessions]);

  const results = searchExercises(query, { muscle, equipment }).filter((e) => !mine || logged.has(e.name));
  const sorted = [...results].sort((a, b) => Number(logged.has(b.name)) - Number(logged.has(a.name)) || a.name.localeCompare(b.name));

  return (
    <FlatList
      data={sorted}
      keyExtractor={(e) => e.name}
      style={{ backgroundColor: c.bg }}
      contentContainerStyle={styles.page}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      initialNumToRender={20}
      ListHeaderComponent={
        <View style={{ gap: 10, marginBottom: 6 }}>
          <LargeTitle title="Exercises" />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={`Search ${CATALOG.length} exercises`}
            placeholderTextColor={c.muted}
            autoCorrect={false}
            clearButtonMode="while-editing"
            style={[styles.search, { color: c.text, backgroundColor: c.card }]}
          />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} keyboardShouldPersistTaps="handled">
            <Chip label="Logged" on={mine} onPress={() => setMine(!mine)} />
            {MUSCLES.map((m) => (
              <Chip key={m} label={cap(m)} on={muscle === m} onPress={() => setMuscle(muscle === m ? undefined : m)} />
            ))}
          </ScrollView>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} keyboardShouldPersistTaps="handled">
            {EQUIPMENT.map((k) => (
              <Chip key={k} label={EQUIPMENT_LABELS[k]} on={equipment === k} onPress={() => setEquipment(equipment === k ? undefined : k)} />
            ))}
          </ScrollView>
          <Text style={{ color: c.muted, fontSize: 13 }}>
            {sorted.length} {sorted.length === 1 ? 'exercise' : 'exercises'}
          </Text>
        </View>
      }
      ListEmptyComponent={<Text style={{ color: c.muted, textAlign: 'center', marginTop: 24 }}>Nothing matches. Try fewer filters.</Text>}
      renderItem={({ item }) => (
        <PressableScale
          scaleTo={0.98}
          onPress={() => router.push({ pathname: '/lift/[name]', params: { name: item.name } })}
          style={[styles.row, { backgroundColor: c.card }]}>
          <View style={{ flexShrink: 1, gap: 2 }}>
            <Text style={[styles.name, { color: c.text }]}>{item.name}</Text>
            <Text style={{ color: c.muted }}>
              {EQUIPMENT_LABELS[item.equipment]} · {item.muscles.map(cap).join(', ')}
            </Text>
          </View>
          {logged.has(item.name) && <Text style={[styles.tag, { backgroundColor: c.chip, color: c.accent }]}>Logged</Text>}
        </PressableScale>
      )}
    />
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 16, gap: 8, paddingBottom: 40 },
  search: { borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11, fontSize: 16 },
  chips: { gap: 8, paddingRight: 16 },
  chip: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  row: { borderRadius: 14, padding: 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  name: { fontSize: 16, fontWeight: '600' },
  tag: { fontSize: 12, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, overflow: 'hidden' },
});

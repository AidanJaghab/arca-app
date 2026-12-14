import { router } from 'expo-router';
import { Pressable, SectionList, StyleSheet, Text, View } from 'react-native';

import { usePalette } from '@/components/theme';
import { DAY_LABELS, DAY_TYPES, TEMPLATES } from '@/engine/program';
import { personalRecords } from '@/engine/stats';
import { useStore } from '@/storage/sessions';

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export default function Library() {
  const c = usePalette();
  const { sessions } = useStore();
  const logged = new Set(personalRecords(sessions).map((r) => r.anchor.name));
  const sections = DAY_TYPES.map((d) => ({ title: DAY_LABELS[d], data: TEMPLATES[d] }));

  return (
    <SectionList
      sections={sections}
      keyExtractor={(a) => a.name}
      contentContainerStyle={styles.page}
      stickySectionHeadersEnabled={false}
      renderSectionHeader={({ section }) => <Text style={[styles.section, { color: c.muted }]}>{section.title}</Text>}
      renderItem={({ item }) => (
        <Pressable
          onPress={() => router.push({ pathname: '/lift/[name]', params: { name: item.name } })}
          style={({ pressed }) => [styles.row, { backgroundColor: c.card, borderColor: c.border, opacity: pressed ? 0.7 : 1 }]}>
          <View style={{ flexShrink: 1, gap: 2 }}>
            <Text style={[styles.name, { color: c.text }]}>{item.name}</Text>
            <Text style={{ color: c.muted }}>
              {item.muscles.map(cap).join(', ')}
              {item.machine ? ' · machine' : ''}
            </Text>
          </View>
          {logged.has(item.name) && <Text style={[styles.tag, { backgroundColor: c.chip, color: c.accent }]}>Logged</Text>}
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, gap: 8, paddingBottom: 40 },
  section: { fontSize: 13, fontWeight: '700', textTransform: 'uppercase', marginTop: 12, marginBottom: 2 },
  row: { borderWidth: 1, borderRadius: 14, padding: 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  name: { fontSize: 16, fontWeight: '600' },
  tag: { fontSize: 12, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, overflow: 'hidden' },
});

import { Stack, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/ui';
import { usePalette } from '@/components/theme';
import { setText } from '@/engine/format';
import { LIBRARY } from '@/engine/library';
import { liftHistory } from '@/engine/stats';
import { getUnit, shown } from '@/engine/units';
import { useStore } from '@/storage/sessions';

const short = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: 'numeric', day: 'numeric' });

export default function Lift() {
  const c = usePalette();
  const { name } = useLocalSearchParams<{ name: string }>();
  const { sessions } = useStore();
  const history = liftHistory(sessions, name);
  const recent = history.slice(-12);
  const top = Math.max(1, ...recent.map((p) => p.e1rm));
  const low = Math.min(...recent.map((p) => p.e1rm));
  const floor = recent.length > 1 ? low * 0.85 : 0;
  const first = history[0];
  const last = history.at(-1);

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Stack.Screen options={{ title: name }} />

      {last && first && (
        <Card title="Estimated max">
          <Text style={{ color: c.text, fontSize: 30, fontWeight: '800' }}>
            {shown(last.e1rm)} {getUnit()}
          </Text>
          {history.length > 1 && (
            <Text style={{ color: c.muted }}>
              {last.e1rm - first.e1rm >= 0 ? '+' : ''}
              {shown(last.e1rm - first.e1rm)} {getUnit()} since {short(first.date)}
            </Text>
          )}
          <View style={styles.chart}>
            {recent.map((p) => (
              <View key={p.date} style={styles.col}>
                <View style={styles.barArea}>
                  <View
                    style={[
                      styles.bar,
                      {
                        height: `${Math.max(8, ((p.e1rm - floor) / (top - floor || 1)) * 100)}%`,
                        backgroundColor: p.e1rm === top ? c.accent : c.chip,
                      },
                    ]}
                  />
                </View>
                <Text style={[styles.label, { color: c.muted }]}>{short(p.date)}</Text>
              </View>
            ))}
          </View>
          <Text style={{ color: c.muted, fontSize: 13 }}>Estimated one-rep max from your best set each workout (Epley formula).</Text>
        </Card>
      )}

      <Card title="History">
        {[...history].reverse().map((p) => (
          <View key={p.date} style={[styles.row, { borderColor: c.border }]}>
            <Text style={{ color: c.text }}>{new Date(p.date).toLocaleDateString()}</Text>
            <Text style={{ color: c.muted }}>{setText(p.best)}</Text>
          </View>
        ))}
        {history.length === 0 && <Text style={{ color: c.muted }}>No logged sets yet.</Text>}
      </Card>

      {LIBRARY[name] && (
        <Card title="Form cues">
          {LIBRARY[name].cues.map((cue) => (
            <Text key={cue} style={{ color: c.text }}>
              • {cue}
            </Text>
          ))}
        </Card>
      )}

      {LIBRARY[name] && (
        <Card title="Swap options">
          <Text style={{ color: c.muted }}>Same movement pattern, if your gym doesn&apos;t have this or it&apos;s taken:</Text>
          {LIBRARY[name].swaps.map((swap) => (
            <Text key={swap} style={{ color: c.text }}>
              • {swap}
            </Text>
          ))}
        </Card>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, gap: 14, paddingBottom: 40 },
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: 160, marginTop: 8 },
  col: { flex: 1, maxWidth: 44, alignItems: 'center', gap: 4, height: '100%' },
  barArea: { flex: 1, width: '100%', justifyContent: 'flex-end' },
  bar: { width: '100%', borderRadius: 4 },
  label: { fontSize: 10 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth },
});

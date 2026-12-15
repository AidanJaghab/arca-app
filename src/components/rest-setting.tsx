import { StyleSheet, Text, View } from 'react-native';

import { restText } from '@/engine/format';
import { useStore } from '@/storage/sessions';

import { PressableScale } from './motion';
import { clock } from './rest-timer';
import { usePalette } from './theme';
import { Segmented } from './ui';

const PRESETS = [45, 60, 90, 120, 180, 300];
const clamp = (n: number) => Math.max(15, Math.min(600, n));

export function RestSetting() {
  const c = usePalette();
  const store = useStore();
  const custom = store.settings.restSeconds;
  const set = (restSeconds: number | undefined) => store.updateSettings({ restSeconds });

  return (
    <View style={{ gap: 12 }}>
      <Segmented
        options={[
          { label: 'Auto', value: 'auto' },
          { label: 'Custom', value: 'custom' },
        ]}
        value={custom ? 'custom' : 'auto'}
        onChange={(v) => set(v === 'custom' ? (custom ?? 120) : undefined)}
      />
      {custom ? (
        <>
          <View style={styles.stepper}>
            <PressableScale onPress={() => set(clamp(custom - 15))} style={[styles.round, { backgroundColor: c.chip }]}>
              <Text style={[styles.sign, { color: c.accent }]}>−</Text>
            </PressableScale>
            <View style={{ alignItems: 'center', minWidth: 120 }}>
              <Text style={[styles.value, { color: c.text }]}>{clock(custom)}</Text>
              <Text style={{ color: c.muted, fontSize: 13 }}>every set</Text>
            </View>
            <PressableScale onPress={() => set(clamp(custom + 15))} style={[styles.round, { backgroundColor: c.chip }]}>
              <Text style={[styles.sign, { color: c.accent }]}>+</Text>
            </PressableScale>
          </View>
          <View style={styles.presets}>
            {PRESETS.map((p) => {
              const on = p === custom;
              return (
                <PressableScale key={p} onPress={() => set(p)} style={[styles.preset, { backgroundColor: on ? c.accent : c.chip }]}>
                  <Text style={{ color: on ? c.accentText : c.accent, fontWeight: '700' }}>{restText(p)}</Text>
                </PressableScale>
              );
            })}
          </View>
        </>
      ) : (
        <>
          <Segmented
            options={[
              { label: 'Shorter', value: 0.75 },
              { label: 'Standard', value: 1 },
              { label: 'Longer', value: 1.25 },
            ]}
            value={store.settings.restScale ?? 1}
            onChange={(restScale) => store.updateSettings({ restScale })}
          />
          <Text style={{ color: c.muted, fontSize: 13 }}>Auto times rest by lift: about 3 min after heavy main lifts, 2 after other compounds, 75 s after isolation.</Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8 },
  round: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  sign: { fontSize: 28, fontWeight: '600', marginTop: -2 },
  value: { fontSize: 44, fontWeight: '800', fontVariant: ['tabular-nums'], letterSpacing: -1 },
  presets: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  preset: { borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
});

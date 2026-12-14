import { StyleSheet, Text, View } from 'react-native';

import { ALWAYS_AVAILABLE, EQUIPMENT_LABELS, GYM_PRESETS, type Equipment } from '@/engine/catalog';
import { useStore } from '@/storage/sessions';

import { PressableScale } from './motion';
import { usePalette } from './theme';

const TOGGLES = (Object.keys(EQUIPMENT_LABELS) as Equipment[]).filter((e) => !ALWAYS_AVAILABLE.includes(e));

export function EquipmentPicker() {
  const c = usePalette();
  const store = useStore();
  const gym = store.settings.gym;
  const saved = store.settings.gymEquipment?.[gym ?? ''];
  const have = new Set(saved ?? GYM_PRESETS[0].equipment);
  const same = (list: string[]) => list.length === have.size && list.every((e) => have.has(e));

  const set = (list: string[]) => store.setGymEquipment(gym, list === GYM_PRESETS[0].equipment ? undefined : list);
  const toggle = (e: Equipment) => {
    const next = new Set(have);
    if (next.has(e)) next.delete(e);
    else next.add(e);
    store.setGymEquipment(gym, [...new Set([...next, ...ALWAYS_AVAILABLE])]);
  };

  return (
    <View style={{ gap: 12 }}>
      <View style={styles.wrap}>
        {GYM_PRESETS.map((p) => {
          const on = same(p.equipment);
          return (
            <PressableScale
              key={p.label}
              onPress={() => set(p.equipment)}
              style={[styles.preset, { backgroundColor: on ? c.accent : c.bg, borderColor: on ? c.accent : c.border }]}>
              <Text style={{ color: on ? c.accentText : c.text, fontWeight: '700' }}>{p.label}</Text>
            </PressableScale>
          );
        })}
      </View>
      <View style={styles.wrap}>
        {TOGGLES.map((e) => {
          const on = have.has(e);
          return (
            <PressableScale
              key={e}
              onPress={() => toggle(e)}
              style={[styles.toggle, { backgroundColor: on ? c.chip : c.bg, borderColor: on ? c.accent : c.border }]}>
              <Text style={{ color: on ? c.accent : c.muted, fontWeight: '600' }}>
                {on ? '✓ ' : ''}
                {EQUIPMENT_LABELS[e]}
              </Text>
            </PressableScale>
          );
        })}
      </View>
      <Text style={{ color: c.muted, fontSize: 13 }}>
        Lifts that need missing equipment get swapped for the closest match you have. A new lift always starts with a calibration set.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  preset: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  toggle: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
});

import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Segmented } from '@/components/ui';
import { usePalette } from '@/components/theme';
import type { Unit } from '@/engine/units';
import { useStore } from '@/storage/sessions';

const STEPS = 3;

export default function Onboarding() {
  const c = usePalette();
  const store = useStore();
  const [step, setStep] = useState(0);
  const [units, setUnits] = useState<Unit>(store.settings.units ?? 'lb');
  const [days, setDays] = useState(store.settings.daysPerWeek ?? 4);
  const [gym, setGym] = useState(store.settings.gym ?? '');

  const finish = () => {
    store.updateSettings({ units, daysPerWeek: days, onboarded: true });
    if (gym.trim()) store.setGym(gym.trim());
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
        <View style={styles.dots}>
          {Array.from({ length: STEPS }, (_, i) => (
            <View key={i} style={[styles.dot, { backgroundColor: i <= step ? c.accent : c.border }]} />
          ))}
        </View>

        {step === 0 && (
          <View style={styles.block}>
            <Text style={[styles.title, { color: c.text }]}>Arca never guesses your weights.</Text>
            <Text style={[styles.body, { color: c.muted }]}>
              Every weight comes from sets you actually logged. Your first time on each day is a calibration: you work up to
              honest numbers, and Arca builds from there.
            </Text>
            <Text style={[styles.body, { color: c.muted }]}>
              Text it like a coach. Type 225x5 to log a set, ask why on any weight, and tell it when something hurts.
            </Text>
          </View>
        )}

        {step === 1 && (
          <View style={styles.block}>
            <Text style={[styles.title, { color: c.text }]}>Your setup</Text>
            <Text style={[styles.label, { color: c.muted }]}>Units</Text>
            <Segmented
              options={[
                { label: 'Pounds (lb)', value: 'lb' as const },
                { label: 'Kilograms (kg)', value: 'kg' as const },
              ]}
              value={units}
              onChange={setUnits}
            />
            <Text style={[styles.label, { color: c.muted }]}>Workouts per week</Text>
            <Segmented options={[3, 4, 5, 6].map((n) => ({ label: String(n), value: n }))} value={days} onChange={setDays} />
            <Text style={[styles.hint, { color: c.muted }]}>
              Arca rotates push, two pull days, shoulders and legs, each cycling heavy, moderate and high volume.
            </Text>
          </View>
        )}

        {step === 2 && (
          <View style={styles.block}>
            <Text style={[styles.title, { color: c.text }]}>Where do you train?</Text>
            <Text style={[styles.body, { color: c.muted }]}>
              Machines differ between gyms, so Arca tracks machine weights separately for each one. You can skip this and
              add it later.
            </Text>
            <TextInput
              value={gym}
              onChangeText={setGym}
              placeholder="Gym name, like Equinox"
              placeholderTextColor={c.muted}
              style={[styles.input, { borderColor: c.border, color: c.text, backgroundColor: c.card }]}
            />
          </View>
        )}

        <View style={styles.actions}>
          {step < STEPS - 1 ? (
            <Button label="Continue" onPress={() => setStep(step + 1)} />
          ) : (
            <Button label="Start training" onPress={finish} />
          )}
          {step > 0 && <Button label="Back" onPress={() => setStep(step - 1)} kind="plain" />}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 24, gap: 24, flexGrow: 1, justifyContent: 'space-between' },
  dots: { flexDirection: 'row', gap: 6, justifyContent: 'center' },
  dot: { width: 28, height: 4, borderRadius: 2 },
  block: { gap: 14 },
  title: { fontSize: 30, fontWeight: '800', letterSpacing: -0.5 },
  body: { fontSize: 17, lineHeight: 24 },
  label: { fontSize: 13, fontWeight: '600', marginTop: 6 },
  hint: { fontSize: 14, lineHeight: 20 },
  input: { height: 52, borderWidth: 1, borderRadius: 12, paddingHorizontal: 16, fontSize: 16 },
  actions: { gap: 10 },
});

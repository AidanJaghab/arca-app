import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import type { LoggedSet, Prescription } from '@/engine/types';

import { usePalette } from './theme';

type Props = {
  prescription: Prescription;
  logged: LoggedSet[];
  active: boolean;
  onLog: (set: LoggedSet) => void;
  onUndo: () => void;
};

const range = ([lo, hi]: [number, number]) => (lo === hi ? `${lo}` : `${lo}-${hi}`);

export function targetLine(p: Prescription) {
  const reps = range(p.repRange);
  if (p.emphasis === 'calibration') return `${p.sets} sets of ${reps}`;
  const work = `${p.sets} x ${reps}${p.loadLb !== null ? ` at ${p.loadLb} lb` : ''}`;
  if (!p.topSet) return work;
  const top = p.topSetLb !== null ? `Top set ${p.topSetLb} lb` : 'Work up to 1 top set';
  return `${top} (2 reps left), then ${work}`;
}

export function ExerciseCard({ prescription: p, logged, active, onLog, onUndo }: Props) {
  const c = usePalette();
  const last = logged[logged.length - 1];
  const [weight, setWeight] = useState(String(last?.weightLb ?? p.loadLb ?? ''));
  const [reps, setReps] = useState('');
  const [rir, setRir] = useState('');
  const [note, setNote] = useState('');

  const w = Number(weight);
  const r = Number(reps);
  const valid = weight.trim() !== '' && reps.trim() !== '' && w >= 0 && r > 0;

  const submit = () => {
    if (!valid) return;
    onLog({
      weightLb: w,
      reps: r,
      rir: rir.trim() === '' ? undefined : Number(rir),
      note: note.trim() || undefined,
      loggedAt: new Date().toISOString(),
    });
    setReps('');
    setRir('');
    setNote('');
  };

  const input = [styles.input, { borderColor: c.border, color: c.text, backgroundColor: c.bg }];

  return (
    <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }]}>
      <Text style={[styles.name, { color: c.text }]}>{p.anchor.name}</Text>
      <Text style={[styles.target, { color: c.accent }]}>{targetLine(p)}</Text>
      <Text style={{ color: c.muted }}>{p.reason}</Text>

      {logged.length > 0 && (
        <View style={styles.sets}>
          {logged.map((s, i) => (
            <Text key={s.loggedAt} style={{ color: c.text }}>
              Set {i + 1}: {s.weightLb} lb x {s.reps}
              {s.rir !== undefined ? ` · ${s.rir} left` : ''}
              {s.note ? ` · ${s.note}` : ''}
            </Text>
          ))}
          {active && (
            <Pressable onPress={onUndo}>
              <Text style={{ color: c.danger }}>Undo last set</Text>
            </Pressable>
          )}
        </View>
      )}

      {active && (
        <>
          <View style={styles.row}>
            <Field label="lb" value={weight} onChange={setWeight} style={input} />
            <Field label="reps" value={reps} onChange={setReps} style={input} />
            <Field label="reps left" value={rir} onChange={setRir} style={input} />
          </View>
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="Note (optional)"
            placeholderTextColor={c.muted}
            style={input}
          />
          <Pressable
            onPress={submit}
            disabled={!valid}
            style={[styles.button, { backgroundColor: c.accent, opacity: valid ? 1 : 0.4 }]}>
            <Text style={[styles.buttonText, { color: c.accentText }]}>Log set</Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

function Field({
  label,
  value,
  onChange,
  style,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  style: object[];
}) {
  const c = usePalette();
  return (
    <View style={styles.field}>
      <TextInput value={value} onChangeText={onChange} keyboardType="decimal-pad" style={style} />
      <Text style={[styles.label, { color: c.muted }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 14, padding: 16, gap: 8 },
  name: { fontSize: 18, fontWeight: '600' },
  target: { fontSize: 15, fontWeight: '600' },
  sets: { gap: 4, paddingTop: 4 },
  row: { flexDirection: 'row', gap: 8 },
  field: { flex: 1, gap: 2 },
  label: { fontSize: 12, textAlign: 'center' },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16 },
  button: { borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  buttonText: { fontSize: 16, fontWeight: '700' },
});

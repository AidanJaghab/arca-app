import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { GrowBar, PressableScale } from './motion';
import { lift, usePalette } from './theme';

export function Card({ children, title, action }: { children: ReactNode; title?: string; action?: ReactNode }) {
  const c = usePalette();
  return (
    <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }, lift(c)]}>
      {(title || action) && (
        <View style={styles.cardHeader}>
          {title && <Text style={[styles.cardTitle, { color: c.text }]}>{title}</Text>}
          {action}
        </View>
      )}
      {children}
    </View>
  );
}

export function Stat({ label, value }: { label: string; value: ReactNode }) {
  const c = usePalette();
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, { color: c.text }]}>{value}</Text>
      <Text style={{ color: c.muted, fontSize: 13 }}>{label}</Text>
    </View>
  );
}

export function Bar({ fraction, color, track }: { fraction: number; color: string; track: string }) {
  return <GrowBar fraction={fraction} color={color} track={track} />;
}

export function Row({ label, value, onPress }: { label: string; value?: string; onPress?: () => void }) {
  const c = usePalette();
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={({ pressed }) => [styles.row, { borderColor: c.border, opacity: pressed ? 0.6 : 1 }]}>
      <Text style={{ color: c.text, fontSize: 16, flexShrink: 1 }}>{label}</Text>
      {value !== undefined && <Text style={{ color: c.muted, fontSize: 16 }}>{value}</Text>}
    </Pressable>
  );
}

export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: { label: string; value: T }[];
  value: T;
  onChange: (v: T) => void;
}) {
  const c = usePalette();
  return (
    <View style={[styles.segmented, { backgroundColor: c.bg, borderColor: c.border }]}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            onPress={() => onChange(o.value)}
            style={[styles.segment, on && { backgroundColor: c.accent }]}>
            <Text style={{ color: on ? c.accentText : c.text, fontWeight: '600' }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Button({ label, onPress, kind = 'primary', disabled }: { label: string; onPress: () => void; kind?: 'primary' | 'plain' | 'danger'; disabled?: boolean }) {
  const c = usePalette();
  const bg = kind === 'primary' ? c.accent : c.card;
  const fg = kind === 'primary' ? c.accentText : kind === 'danger' ? c.danger : c.text;
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      scaleTo={0.97}
      style={[styles.button, { backgroundColor: bg, borderColor: c.border, opacity: disabled ? 0.4 : 1 }]}>
      <Text style={{ color: fg, fontWeight: '700', fontSize: 16 }}>{label}</Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 20, padding: 18, gap: 12 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontSize: 17, fontWeight: '800', letterSpacing: -0.2 },
  stat: { flex: 1, gap: 2 },
  statValue: { fontSize: 26, fontWeight: '800' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  segmented: { flexDirection: 'row', borderWidth: 1, borderRadius: 10, padding: 3, gap: 3 },
  segment: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 8 },
  button: { height: 50, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
});

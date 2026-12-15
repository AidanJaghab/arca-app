import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GrowBar, PressableScale } from './motion';
import { lift, usePalette } from './theme';

export function Card({ children, title, action }: { children: ReactNode; title?: string; action?: ReactNode }) {
  const c = usePalette();
  return (
    <View style={{ gap: 8 }}>
      {(title || action) && (
        <View style={styles.cardHeader}>
          {title && <Text style={[styles.cardTitle, { color: c.text }]}>{title}</Text>}
          {action}
        </View>
      )}
      <View style={[styles.card, { backgroundColor: c.card }, lift(c)]}>{children}</View>
    </View>
  );
}

export function LargeTitle({ title, kicker, right, inset = true }: { title: string; kicker?: string; right?: ReactNode; inset?: boolean }) {
  const c = usePalette();
  const top = useSafeAreaInsets().top;
  return (
    <View style={{ paddingTop: (inset ? top : 0) + 12, marginBottom: 4, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
      <View style={{ gap: 2, flexShrink: 1 }}>
        {kicker && <Text style={[styles.kicker, { color: c.muted }]}>{kicker}</Text>}
        <Text style={[styles.large, { color: c.text }]}>{title}</Text>
      </View>
      {right && <View style={{ marginBottom: 6 }}>{right}</View>}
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
    <View style={[styles.segmented, { backgroundColor: c.segTrack }]}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            onPress={() => onChange(o.value)}
            style={[styles.segment, on && { backgroundColor: c.segOn, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: 1 }]}>
            <Text style={{ color: c.text, fontWeight: on ? '700' : '500' }}>{o.label}</Text>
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
      style={[styles.button, { backgroundColor: kind === 'primary' ? bg : c.bg, opacity: disabled ? 0.4 : 1 }]}>
      <Text style={{ color: fg, fontWeight: '700', fontSize: 16 }}>{label}</Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, padding: 16, gap: 12 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 4 },
  cardTitle: { fontSize: 22, fontWeight: '700', letterSpacing: -0.4 },
  kicker: { fontSize: 13, fontWeight: '600', letterSpacing: 0.4, textTransform: 'uppercase' },
  large: { fontSize: 34, fontWeight: '800', letterSpacing: -0.8 },
  stat: { flex: 1, gap: 2 },
  statValue: { fontSize: 28, fontWeight: '700', fontVariant: ['tabular-nums'], letterSpacing: -0.5 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  segmented: { flexDirection: 'row', borderRadius: 10, padding: 2, gap: 2 },
  segment: { flex: 1, alignItems: 'center', paddingVertical: 7, borderRadius: 8 },
  button: { height: 50, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});

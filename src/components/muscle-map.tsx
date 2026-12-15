import { useState } from 'react';
import { Text, View } from 'react-native';
import Body, { type ExtendedBodyPart, type Slug } from 'react-native-body-highlighter';

import { mapData, MUSCLE_SLUGS, muscleForSlug } from '@/engine/path';
import type { Muscle } from '@/engine/types';

import { usePalette } from './theme';

const ALL: Slug[] = ['abs', 'adductors', 'ankles', 'biceps', 'calves', 'chest', 'deltoids', 'feet', 'forearm', 'gluteal', 'hair', 'hamstring', 'hands', 'head', 'knees', 'lower-back', 'neck', 'obliques', 'quadriceps', 'tibialis', 'trapezius', 'triceps', 'upper-back'];

const alpha = (hex: string, a: number) => {
  const n = parseInt(hex.replace('#', ''), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
};

export function MuscleMap({ week, selected, onSelect }: { week: Record<Muscle, number>; selected: Muscle | null; onSelect: (m: Muscle | null) => void }) {
  const c = usePalette();
  const [width, setWidth] = useState(0);
  const colors = [alpha(c.accent, 0.35), alpha(c.accent, 0.65), c.accent];
  const level = new Map(mapData(week).map((d) => [d.slug as string, d.intensity]));
  const chosen = new Set<string>(selected ? MUSCLE_SLUGS[selected] : []);
  const data: ExtendedBodyPart[] = ALL.map((slug) => {
    const l = level.get(slug) ?? 0;
    const fill = l ? colors[l - 1] : c.border;
    return { slug, styles: chosen.has(slug) ? { fill, stroke: c.text, strokeWidth: 2 } : { fill } };
  });
  const scale = width > 0 ? Math.min(0.9, (width / 2 - 4) / 200) : 0;
  const press = (b: ExtendedBodyPart) => {
    const m = b.slug ? muscleForSlug(b.slug) : null;
    onSelect(m && m !== selected ? m : null);
  };
  const side = (s: 'front' | 'back', label: string) => (
    <View style={{ alignItems: 'center' }}>
      <Body data={data} side={s} scale={scale} colors={colors} defaultFill={c.border} border={c.card} onBodyPartPress={press} />
      <Text style={{ color: c.muted, fontSize: 12, marginTop: 2 }}>{label}</Text>
    </View>
  );
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ gap: 12 }}>
      {scale > 0 && (
        <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
          {side('front', 'Front')}
          {side('back', 'Back')}
        </View>
      )}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
        {[
          { label: '0', color: c.border },
          { label: '1-5', color: colors[0] },
          { label: '6-9', color: colors[1] },
          { label: '10-20 sets', color: colors[2] },
        ].map((l) => (
          <View key={l.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ width: 12, height: 8, borderRadius: 2, backgroundColor: l.color }} />
            <Text style={{ color: c.muted, fontSize: 12 }}>{l.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

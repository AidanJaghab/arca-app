import { useEffect, useMemo, useState } from 'react';
import { PanResponder, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import type { Point } from '@/engine/series';

import { haptic } from './haptics';
import { usePalette } from './theme';

const useWidth = () => {
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width));
  return { width, onLayout };
};

function niceRange(values: number[], padRatio = 0.12) {
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const span = hi - lo || Math.max(1, Math.abs(hi) * 0.1);
  return { min: lo - span * padRatio, max: hi + span * padRatio };
}

function Reveal({ children, width, height, duration = 900 }: { children: React.ReactNode; width: number; height: number; duration?: number }) {
  const w = useSharedValue(0);
  useEffect(() => {
    w.set(withTiming(1, { duration, easing: Easing.out(Easing.cubic) }));
  }, [w, duration]);
  const style = useAnimatedStyle(() => ({ width: w.value * width }));
  return <Animated.View style={[{ height, overflow: 'hidden' }, style]}>{children}</Animated.View>;
}

type ScrubBox = { xy: { x: number; y: number }[]; points: Point[]; scrub: boolean; onScrub?: (p: Point | null) => void; active: number | null };

function makeScrubber(setActive: (i: number | null) => void) {
  const box: ScrubBox = { xy: [], points: [], scrub: false, active: null };
  const pick = (px: number) => {
    if (box.points.length === 0) return;
    let best = 0;
    box.xy.forEach((p, i) => {
      if (Math.abs(p.x - px) < Math.abs(box.xy[best].x - px)) best = i;
    });
    if (best !== box.active) {
      box.active = best;
      setActive(best);
      haptic.tap();
      box.onScrub?.(box.points[best]);
    }
  };
  const responder = PanResponder.create({
    onStartShouldSetPanResponder: () => box.scrub,
    onMoveShouldSetPanResponder: (_, g) => box.scrub && Math.abs(g.dx) > Math.abs(g.dy),
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => pick(e.nativeEvent.locationX),
    onPanResponderMove: (e) => pick(e.nativeEvent.locationX),
    onPanResponderRelease: () => {
      box.active = null;
      setActive(null);
      box.onScrub?.(null);
    },
  });
  return {
    responder,
    update: (next: Omit<ScrubBox, 'active'>) => {
      box.xy = next.xy;
      box.points = next.points;
      box.scrub = next.scrub;
      box.onScrub = next.onScrub;
    },
  };
}

export function LineChart({
  points,
  color,
  height = 160,
  format = (v: number) => String(Math.round(v)),
  scrub = false,
  onScrub,
  band,
  compact = false,
}: {
  points: Point[];
  color?: string;
  height?: number;
  format?: (v: number) => string;
  scrub?: boolean;
  onScrub?: (p: Point | null) => void;
  band?: [number, number];
  compact?: boolean;
}) {
  const c = usePalette();
  const stroke = color ?? c.accent;
  const { width, onLayout } = useWidth();
  const [active, setActive] = useState<number | null>(null);
  const values = points.map((p) => p.value);
  const range = niceRange(band ? [...values, ...band] : values);
  const pad = compact ? 6 : 10;
  const plotW = Math.max(1, width - (compact ? 0 : 36));
  const x = (i: number) => (points.length === 1 ? plotW / 2 : pad + (i * (plotW - pad * 2)) / (points.length - 1));
  const y = (v: number) => pad + (1 - (v - range.min) / (range.max - range.min)) * (height - pad * 2);
  const xy = points.map((p, i) => ({ x: x(i), y: y(p.value) }));

  const columns = useMemo(() => {
    if (xy.length < 2 || plotW <= 1) return [];
    const n = Math.min(90, Math.max(20, Math.round(plotW / 4)));
    const out: { left: number; top: number; w: number }[] = [];
    const x0 = xy[0].x;
    const span = xy.at(-1)!.x - x0;
    for (let k = 0; k < n; k++) {
      const px = x0 + (span * (k + 0.5)) / n;
      let j = 0;
      while (j < xy.length - 2 && xy[j + 1].x < px) j++;
      const a = xy[j];
      const b = xy[j + 1];
      const t = b.x === a.x ? 0 : (px - a.x) / (b.x - a.x);
      const left = Math.round(x0 + (span * k) / n);
      const right = Math.round(x0 + (span * (k + 1)) / n);
      out.push({ left, top: a.y + (b.y - a.y) * t, w: Math.max(1, right - left) });
    }
    return out;
  }, [xy, plotW]);

  const [scrubber] = useState(() => makeScrubber(setActive));
  useEffect(() => {
    scrubber.update({ xy, points, scrub, onScrub });
  });
  const responder = scrubber.responder;

  const grid = compact ? [] : [range.max - (range.max - range.min) * 0.12, (range.max + range.min) / 2, range.min + (range.max - range.min) * 0.12];

  return (
    <View onLayout={onLayout} style={{ height }}>
      {width > 0 && points.length > 0 && (
        <>
          {grid.map((g, i) => (
            <View key={i} style={[styles.grid, { top: y(g), width: plotW, borderColor: c.border }]}>
              <Text style={[styles.gridLabel, { color: c.muted, left: plotW + 6 }]}>{format(Math.round(g))}</Text>
            </View>
          ))}
          {band && (
            <View
              style={{
                position: 'absolute',
                left: 0,
                width: plotW,
                top: y(band[1]),
                height: Math.max(2, y(band[0]) - y(band[1])),
                backgroundColor: stroke,
                opacity: 0.08,
                borderRadius: 6,
              }}
            />
          )}
          <Reveal width={plotW} height={height}>
            {columns.map((col, i) => (
              <View key={i} style={{ position: 'absolute', left: col.left, width: col.w, top: col.top, bottom: 0, backgroundColor: stroke, opacity: 0.1 }} />
            ))}
            {columns.map((col, i) => (
              <View key={`g${i}`} style={{ position: 'absolute', left: col.left, width: col.w, top: col.top, height: Math.max(0, (height - col.top) * 0.4), backgroundColor: stroke, opacity: 0.1 }} />
            ))}
            {xy.slice(1).map((b, i) => {
              const a = xy[i];
              const len = Math.hypot(b.x - a.x, b.y - a.y);
              const angle = Math.atan2(b.y - a.y, b.x - a.x);
              const w = compact ? 2.5 : 3;
              return (
                <View
                  key={i}
                  style={{
                    position: 'absolute',
                    left: (a.x + b.x) / 2 - len / 2,
                    top: (a.y + b.y) / 2 - w / 2,
                    width: len + 1,
                    height: w,
                    borderRadius: w / 2,
                    backgroundColor: stroke,
                    transform: [{ rotate: `${angle}rad` }],
                  }}
                />
              );
            })}
            {xy.length === 1 && <View style={[styles.dot, { left: xy[0].x - 5, top: xy[0].y - 5, backgroundColor: stroke }]} />}
          </Reveal>
          {active === null && xy.length > 1 && (
            <View style={[styles.endDot, { left: xy.at(-1)!.x - 6, top: xy.at(-1)!.y - 6, borderColor: stroke, backgroundColor: c.card }]} />
          )}
          {active !== null && (
            <>
              <View style={[styles.cursor, { left: xy[active].x, height, backgroundColor: c.muted }]} />
              <View style={[styles.endDot, { left: xy[active].x - 7, top: xy[active].y - 7, width: 14, height: 14, borderRadius: 7, borderColor: c.card, backgroundColor: stroke }]} />
            </>
          )}
          {scrub && <View {...responder.panHandlers} style={StyleSheet.absoluteFill} />}
        </>
      )}
    </View>
  );
}

function Bar({ h, color, delay, radius, dim }: { h: number; color: string; delay: number; radius: number; dim: boolean }) {
  const v = useSharedValue(0);
  useEffect(() => {
    v.set(withDelay(delay, withTiming(h, { duration: 700, easing: Easing.out(Easing.cubic) })));
  }, [h, delay, v]);
  const style = useAnimatedStyle(() => ({ height: v.value }));
  return <Animated.View style={[{ width: '100%', backgroundColor: color, borderRadius: radius, opacity: dim ? 0.38 : 1 }, style]} />;
}

export function BarChart({
  points,
  height = 150,
  color,
  band,
  average,
  labels,
  highlightLast = true,
  format = (v: number) => String(Math.round(v)),
  onPick,
}: {
  points: Point[];
  height?: number;
  color?: string;
  band?: [number, number];
  average?: number | null;
  labels?: string[];
  highlightLast?: boolean;
  format?: (v: number) => string;
  onPick?: (i: number | null) => void;
}) {
  const c = usePalette();
  const fill = color ?? c.accent;
  const [picked, setPicked] = useState<number | null>(null);
  const max = Math.max(1, ...points.map((p) => p.value), band?.[1] ?? 0, average ?? 0) * 1.08;
  const yOf = (v: number) => height - (v / max) * height;
  const gap = points.length > 16 ? 3 : 6;
  return (
    <View>
      <View style={{ height, flexDirection: 'row', alignItems: 'flex-end', gap }}>
        {band && (
          <View style={{ position: 'absolute', left: 0, right: 0, top: yOf(band[1]), height: yOf(band[0]) - yOf(band[1]), backgroundColor: fill, opacity: 0.08, borderRadius: 6 }} />
        )}
        {average !== undefined && average !== null && average > 0 && (
          <View style={[styles.avg, { top: yOf(average), borderColor: c.muted }]}>
            <Text style={[styles.avgLabel, { color: c.muted, backgroundColor: c.card }]}>avg {format(average)}</Text>
          </View>
        )}
        {points.map((p, i) => {
          const last = i === points.length - 1;
          const on = picked === null ? (highlightLast ? last : true) : picked === i;
          return (
            <View
              key={p.date}
              style={{ flex: 1, height, justifyContent: 'flex-end' }}
              onStartShouldSetResponder={() => true}
              onResponderGrant={() => {
                setPicked(i);
                haptic.tap();
                onPick?.(i);
              }}
              onResponderRelease={() => {
                setPicked(null);
                onPick?.(null);
              }}>
              <Bar h={Math.max(p.value > 0 ? 4 : 3, (p.value / max) * height)} color={p.value > 0 ? fill : c.ringTrack} delay={i * 25} radius={points.length > 16 ? 3 : 6} dim={!on && p.value > 0} />
            </View>
          );
        })}
      </View>
      {labels && labels.length > 0 && (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
          {[labels[0], labels[Math.floor(labels.length / 2)], labels.at(-1)].map((l, i) => (
            <Text key={i} style={{ color: c.muted, fontSize: 11, fontVariant: ['tabular-nums'] }}>
              {l}
            </Text>
          ))}
        </View>
      )}
    </View>
  );
}

export function Heatmap({ weeks, size = 14, gap = 4 }: { weeks: { date: string; sets: number; future: boolean }[][]; size?: number; gap?: number }) {
  const c = usePalette();
  const max = Math.max(1, ...weeks.flat().map((d) => d.sets));
  return (
    <View style={{ flexDirection: 'row', gap }}>
      {weeks.map((week, w) => (
        <View key={w} style={{ gap }}>
          {week.map((d) => {
            const level = d.sets === 0 ? 0 : 0.35 + 0.65 * (d.sets / max);
            return (
              <View
                key={d.date}
                style={{ width: size, height: size, borderRadius: size * 0.3, backgroundColor: d.future ? 'transparent' : d.sets === 0 ? c.ringTrack : c.accent, opacity: d.sets === 0 ? 1 : level }}
              />
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { position: 'absolute', left: 0, borderTopWidth: StyleSheet.hairlineWidth, borderStyle: 'dashed' },
  gridLabel: { position: 'absolute', top: -7, fontSize: 11, fontVariant: ['tabular-nums'] },
  dot: { position: 'absolute', width: 10, height: 10, borderRadius: 5 },
  endDot: { position: 'absolute', width: 12, height: 12, borderRadius: 6, borderWidth: 3 },
  cursor: { position: 'absolute', top: 0, width: StyleSheet.hairlineWidth * 2, opacity: 0.6 },
  avg: { position: 'absolute', left: 0, right: 0, borderTopWidth: 1, borderStyle: 'dashed', opacity: 0.8, zIndex: 2 },
  avgLabel: { position: 'absolute', right: 0, top: -9, fontSize: 11, paddingHorizontal: 4, fontVariant: ['tabular-nums'] },
});

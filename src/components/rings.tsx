import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

function Ring({ size, stroke, fraction, color, track, delay }: { size: number; stroke: number; fraction: number; color: string; track: string; delay: number }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.set(withDelay(delay, withTiming(Math.max(0, Math.min(1, fraction)), { duration: 1100, easing: Easing.out(Easing.cubic) })));
  }, [fraction, delay, p]);
  const r = (size - stroke) / 2;

  const first = useAnimatedStyle(() => ({ transform: [{ rotate: `${Math.min(p.value, 0.5) * 360}deg` }] }));
  const second = useAnimatedStyle(() => ({ transform: [{ rotate: `${Math.max(0, p.value - 0.5) * 360}deg` }], opacity: p.value > 0.5 ? 1 : 0 }));
  const cap = useAnimatedStyle(() => {
    const a = p.value * Math.PI * 2;
    return {
      opacity: p.value > 0.005 ? 1 : 0,
      transform: [{ translateX: r * Math.sin(a) }, { translateY: -r * Math.cos(a) }],
    };
  });
  const startCap = useAnimatedStyle(() => ({ opacity: p.value > 0.005 ? 1 : 0 }));

  const circle = { width: size, height: size, borderRadius: size / 2, borderWidth: stroke };
  return (
    <View style={{ width: size, height: size, position: 'absolute' }}>
      <View style={[circle, { borderColor: track, position: 'absolute' }]} />
      <View style={[styles.clip, { left: size / 2, width: size / 2, height: size }]}>
        <Animated.View style={[{ position: 'absolute', left: -size / 2, width: size, height: size }, first]}>
          <View style={[styles.clip, { left: 0, width: size / 2, height: size }]}>
            <View style={[circle, { borderColor: color }]} />
          </View>
        </Animated.View>
      </View>
      <View style={[styles.clip, { left: 0, width: size / 2, height: size }]}>
        <Animated.View style={[{ position: 'absolute', left: 0, width: size, height: size }, second]}>
          <View style={[styles.clip, { left: size / 2, width: size / 2, height: size }]}>
            <View style={[circle, { borderColor: color, marginLeft: -size / 2 }]} />
          </View>
        </Animated.View>
      </View>
      <Animated.View style={[styles.cap, { width: stroke, height: stroke, borderRadius: stroke / 2, backgroundColor: color, left: size / 2 - stroke / 2, top: 0 }, startCap]} />
      <Animated.View
        style={[styles.cap, { width: stroke, height: stroke, borderRadius: stroke / 2, backgroundColor: color, left: size / 2 - stroke / 2, top: size / 2 - stroke / 2 }, cap]}
      />
    </View>
  );
}

export type RingData = { fraction: number; color: string; track: string };

export function Rings({ rings, size = 132, stroke = 16, gap = 3 }: { rings: RingData[]; size?: number; stroke?: number; gap?: number }) {
  return (
    <View style={{ width: size, height: size }}>
      {rings.map((ring, i) => {
        const s = size - i * 2 * (stroke + gap);
        const offset = i * (stroke + gap);
        return (
          <View key={i} style={{ position: 'absolute', left: offset, top: offset, width: s, height: s }}>
            <Ring size={s} stroke={stroke} fraction={ring.fraction} color={ring.color} track={ring.track} delay={i * 120} />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { position: 'absolute', top: 0, overflow: 'hidden' },
  cap: { position: 'absolute' },
});

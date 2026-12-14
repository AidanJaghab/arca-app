import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import { haptic } from './haptics';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function PressableScale({
  children,
  style,
  scaleTo = 0.95,
  ...props
}: Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle>; scaleTo?: number; children: ReactNode }) {
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <AnimatedPressable
      {...props}
      onPressIn={(e) => {
        haptic.tap();
        scale.set(withSpring(scaleTo, { damping: 20, stiffness: 400 }));
        props.onPressIn?.(e);
      }}
      onPressOut={(e) => {
        scale.set(withSpring(1, { damping: 12, stiffness: 300 }));
        props.onPressOut?.(e);
      }}
      style={[style, animated]}>
      {children}
    </AnimatedPressable>
  );
}

export function GrowBar({
  fraction,
  color,
  track,
  height = 8,
  duration = 700,
  linear = false,
}: {
  fraction: number;
  color: string;
  track: string;
  height?: number;
  duration?: number;
  linear?: boolean;
}) {
  const target = Math.max(0, Math.min(1, fraction));
  const width = useSharedValue(linear ? target : 0);
  useEffect(() => {
    width.set(withTiming(target, { duration, easing: linear ? Easing.linear : Easing.out(Easing.cubic) }));
  }, [target, duration, linear, width]);
  const fill = useAnimatedStyle(() => ({ width: `${width.value * 100}%` }));
  return (
    <View style={[styles.track, { backgroundColor: track, height, borderRadius: height / 2 }]}>
      <Animated.View style={[{ height, borderRadius: height / 2, backgroundColor: color }, fill]} />
    </View>
  );
}

export function CountUp({ value, format = String, duration = 800 }: { value: number; format?: (n: number) => string; duration?: number }) {
  const reduced = useReducedMotion();
  const [shownValue, setShown] = useState(0);
  useEffect(() => {
    if (reduced) return;
    const start = Date.now();
    let frame = 0;
    const tick = () => {
      const t = Math.min(1, (Date.now() - start) / duration);
      setShown(Math.round(value * (1 - Math.pow(1 - t, 3))));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, duration, reduced]);
  return <>{format(reduced ? value : shownValue)}</>;
}

function Dot({ delay, color }: { delay: number; color: string }) {
  const y = useSharedValue(0);
  useEffect(() => {
    y.set(withDelay(delay, withRepeat(withSequence(withTiming(-4, { duration: 280 }), withTiming(0, { duration: 280 })), -1)));
  }, [delay, y]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }], opacity: 0.5 + (-y.value / 4) * 0.5 }));
  return <Animated.View style={[styles.dot, { backgroundColor: color }, style]} />;
}

export function TypingDots({ color, background, border }: { color: string; background: string; border: string }) {
  return (
    <View style={[styles.typing, { backgroundColor: background, borderColor: border }]}>
      <Dot delay={0} color={color} />
      <Dot delay={140} color={color} />
      <Dot delay={280} color={color} />
    </View>
  );
}

export function Pulse({ active, children }: { active: boolean; children: ReactNode }) {
  const scale = useSharedValue(1);
  useEffect(() => {
    scale.set(active ? withRepeat(withSequence(withTiming(1.08, { duration: 400 }), withTiming(1, { duration: 400 })), -1) : withTiming(1));
  }, [active, scale]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

const noise = (n: number) => {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
};

type Particle = { x: number; delay: number; fall: number; sway: number; phase: number; spin: number; size: number; color: string; round: boolean };

function Piece({ p, progress, height }: { p: Particle; progress: SharedValue<number>; height: number }) {
  const style = useAnimatedStyle(() => {
    const t = Math.max(0, Math.min(1, (progress.value - p.delay) / (1 - p.delay)));
    return {
      opacity: t === 0 ? 0 : t < 0.85 ? 1 : 1 - (t - 0.85) / 0.15,
      transform: [
        { translateX: Math.sin(p.phase + t * 6) * p.sway },
        { translateY: t * (height + 60) * p.fall },
        { rotate: `${p.spin * t}deg` },
        { rotateX: `${t * 720}deg` },
      ],
    };
  });
  return (
    <Animated.View
      style={[
        styles.piece,
        { left: `${p.x * 100}%`, width: p.size, height: p.round ? p.size : p.size * 0.45, borderRadius: p.round ? p.size / 2 : 1.5, backgroundColor: p.color },
        style,
      ]}
    />
  );
}

export function Celebration({ burst, colors }: { burst: number; colors: string[] }) {
  const reduced = useReducedMotion();
  const progress = useSharedValue(0);
  const [height, setHeight] = useState(800);
  const particles = useMemo<Particle[]>(() => {
    if (burst === 0) return [];
    return Array.from({ length: 70 }, (_, i) => ({
      x: noise(burst * 97 + i),
      delay: noise(burst * 13 + i * 5) * 0.35,
      fall: 0.85 + noise(burst * 131 + i * 3) * 0.3,
      sway: 12 + noise(burst * 71 + i * 2) * 28,
      phase: noise(burst * 29 + i) * 6.28,
      spin: (noise(burst * 53 + i * 7) - 0.5) * 1080,
      size: 7 + noise(burst * 17 + i * 11) * 6,
      color: colors[i % colors.length],
      round: i % 4 === 0,
    }));
  }, [burst, colors]);
  useEffect(() => {
    if (burst === 0 || reduced) return;
    progress.set(0);
    progress.set(withTiming(1, { duration: 3200, easing: Easing.in(Easing.quad) }));
  }, [burst, reduced, progress]);
  if (burst === 0 || reduced) return null;
  return (
    <View pointerEvents="none" style={styles.burst} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
      {particles.map((p, i) => (
        <Piece key={`${burst}-${i}`} p={p} progress={progress} height={height} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { overflow: 'hidden', flex: 1 },
  typing: { flexDirection: 'row', gap: 5, borderWidth: 1, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 14, alignSelf: 'flex-start' },
  dot: { width: 7, height: 7, borderRadius: 3.5 },
  burst: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden' },
  piece: { position: 'absolute', top: -24 },
});

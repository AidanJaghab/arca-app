import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState, type ReactNode } from 'react';
import { Alert, Image, Pressable, type StyleProp, type ViewStyle, Text, useColorScheme, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/auth';
import { useStore } from '@/storage/sessions';

import { haptic } from './haptics';
import { usePalette } from './theme';

export function Wordmark() {
  const c = usePalette();
  const dark = useColorScheme() === 'dark';
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Image source={dark ? require('../../assets/images/logo-dark.png') : require('../../assets/images/logo-light.png')} style={{ width: 34, height: 19 }} resizeMode="contain" />
      <Text style={{ color: c.text, fontSize: 22, fontWeight: '800', letterSpacing: -0.6 }}>Arca</Text>
    </View>
  );
}

export function initials(name?: string, email?: string | null) {
  const source = name?.trim() || email?.split('@')[0] || '';
  const parts = source.split(/[\s._-]+/).filter(Boolean);
  const letters = (parts[0]?.[0] ?? '') + (parts.length > 1 ? (parts.at(-1)?.[0] ?? '') : '');
  return letters.toUpperCase() || 'A';
}

function go(path: '/stats' | '/profile') {
  try {
    router.push(path);
  } catch (e) {
    Alert.alert('Could not open', String(e));
  }
  haptic.tap();
}

function Tappable({ label, onTap, style, children }: { label: string; onTap: () => void; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const [down, setDown] = useState(false);
  const tap = Gesture.Tap()
    .runOnJS(true)
    .maxDuration(1500)
    .onBegin(() => setDown(true))
    .onFinalize(() => setDown(false))
    .onEnd((_e, ok) => {
      if (ok) onTap();
    });
  return (
    <GestureDetector gesture={tap}>
      <View accessible accessibilityRole="button" accessibilityLabel={label} style={[style, { opacity: down ? 0.5 : 1 }]}>
        {children}
      </View>
    </GestureDetector>
  );
}

export function TopBar() {
  const c = usePalette();
  const { settings } = useStore();
  const { user } = useAuth();
  const top = useSafeAreaInsets().top;
  return (
    <View style={{ paddingTop: top + 6, paddingBottom: 8, paddingHorizontal: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: c.bg }}>
      <Pressable accessibilityLabel="Stats" accessibilityRole="button" onPress={() => go('/stats')} hitSlop={14} style={({ pressed }) => ({ width: 36, height: 36, alignItems: 'flex-start', justifyContent: 'center', opacity: pressed ? 0.5 : 1 })}>
        <View pointerEvents="none">
          <SymbolView name={{ ios: 'chart.bar.fill', android: 'bar_chart', web: 'bar_chart' }} tintColor={c.accent} size={22} />
        </View>
      </Pressable>
      <Wordmark />
      <Tappable label="Profile" onTap={() => go('/profile')} style={{ paddingLeft: 64, paddingVertical: 14, marginVertical: -14 }}>
        <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: c.accent }}>
          <Text style={{ color: c.accentText, fontWeight: '700', fontSize: 14 }}>{initials(settings.name, user?.email)}</Text>
        </View>
      </Tappable>
    </View>
  );
}

export function closeModal() {
  if (router.canDismiss()) router.dismiss();
  else if (router.canGoBack()) router.back();
  else router.replace('/');
}

export function CloseButton() {
  const c = usePalette();
  return (
    <Tappable label="Close" onTap={closeModal} style={{ paddingLeft: 24, marginRight: 20, paddingBottom: 12, paddingTop: 4 }}>
      <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: c.card }}>
        <SymbolView name={{ ios: 'xmark', android: 'close', web: 'close' }} tintColor={c.muted} size={15} weight="bold" />
      </View>
    </Tappable>
  );
}

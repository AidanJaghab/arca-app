import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Text, View } from 'react-native';

import { useAuth } from '@/auth/auth';
import { useStore } from '@/storage/sessions';

import { PressableScale } from './motion';
import { usePalette } from './theme';

export function Wordmark() {
  const c = usePalette();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
      <View style={{ width: 11, height: 11, borderRadius: 3, backgroundColor: c.accent, transform: [{ rotate: '45deg' }] }} />
      <Text style={{ color: c.text, fontSize: 22, fontWeight: '800', letterSpacing: -0.6 }}>arca</Text>
    </View>
  );
}

export function initials(name?: string, email?: string | null) {
  const source = name?.trim() || email?.split('@')[0] || '';
  const parts = source.split(/[\s._-]+/).filter(Boolean);
  const letters = (parts[0]?.[0] ?? '') + (parts.length > 1 ? (parts.at(-1)?.[0] ?? '') : '');
  return letters.toUpperCase() || 'A';
}

export function HeaderActions() {
  const c = usePalette();
  const { settings } = useStore();
  const { user } = useAuth();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginRight: 4 }}>
      <PressableScale accessibilityLabel="Stats" onPress={() => router.push('/stats')} style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: c.card }}>
        <SymbolView name={{ ios: 'chart.bar.fill', android: 'bar_chart', web: 'bar_chart' }} tintColor={c.accent} size={18} />
      </PressableScale>
      <PressableScale accessibilityLabel="Profile" onPress={() => router.push('/profile')} style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: c.accent }}>
        <Text style={{ color: c.accentText, fontWeight: '700', fontSize: 14 }}>{initials(settings.name, user?.email)}</Text>
      </PressableScale>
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
    <PressableScale
      accessibilityLabel="Close"
      accessibilityRole="button"
      onPress={closeModal}
      hitSlop={12}
      style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: c.card }}>
      <View pointerEvents="none">
        <SymbolView name={{ ios: 'xmark', android: 'close', web: 'close' }} tintColor={c.muted} size={15} weight="bold" />
      </View>
    </PressableScale>
  );
}

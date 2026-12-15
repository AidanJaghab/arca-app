import { Tabs } from 'expo-router/js-tabs';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Text, View, type ColorValue } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';

import { usePalette } from '@/components/theme';
import { weekStreak } from '@/engine/stats';
import { useStore } from '@/storage/sessions';

const icon = (name: SymbolViewProps['name']) =>
  function TabIcon({ color }: { color: ColorValue }) {
    return <SymbolView name={name} tintColor={color} size={24} />;
  };

function Wordmark() {
  const c = usePalette();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: c.accent, transform: [{ rotate: '45deg' }] }} />
      <Text style={{ color: c.text, fontSize: 22, fontWeight: '900', letterSpacing: -0.6 }}>arca</Text>
    </View>
  );
}

function Streak() {
  const c = usePalette();
  const { sessions } = useStore();
  const streak = weekStreak(sessions);
  if (streak === 0) return null;
  return (
    <Animated.View key={streak} entering={ZoomIn.springify()} style={{ marginRight: 16 }}>
      <View
        accessibilityLabel={`${streak} week streak`}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: c.chip, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
        <SymbolView name={{ ios: 'flame.fill', android: 'local_fire_department', web: 'local_fire_department' }} tintColor={c.accent} size={16} />
        <Text style={{ color: c.accent, fontWeight: '800', fontVariant: ['tabular-nums'] }}>{streak}</Text>
      </View>
    </Animated.View>
  );
}

export default function TabsLayout() {
  const c = usePalette();
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: c.bg },
        headerTintColor: c.text,
        headerTitleStyle: { fontWeight: '800' },
        headerShadowVisible: false,
        tabBarActiveTintColor: c.accent,
        tabBarInactiveTintColor: c.muted,
        tabBarStyle: { backgroundColor: c.card, borderTopColor: c.border },
        tabBarLabelStyle: { fontWeight: '600' },
        sceneStyle: { backgroundColor: c.bg },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Coach',
          headerTitle: () => <Wordmark />,
          headerTitleAlign: 'left',
          headerRight: () => <Streak />,
          tabBarIcon: icon({ ios: 'bubble.left.and.bubble.right.fill', android: 'chat', web: 'chat' }),
        }}
      />
      <Tabs.Screen
        name="progress"
        options={{
          title: 'Summary',
          headerShown: false,
          tabBarIcon: icon({ ios: 'circle.circle.fill', android: 'donut_large', web: 'donut_large' }),
        }}
      />
      <Tabs.Screen
        name="library"
        options={{
          title: 'Exercises',
          headerShown: false,
          tabBarIcon: icon({ ios: 'dumbbell.fill', android: 'fitness_center', web: 'fitness_center' }),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          headerShown: false,
          tabBarIcon: icon({ ios: 'person.crop.circle.fill', android: 'person', web: 'person' }),
        }}
      />
    </Tabs>
  );
}

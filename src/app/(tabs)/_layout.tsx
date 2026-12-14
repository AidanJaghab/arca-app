import { Tabs } from 'expo-router/js-tabs';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import type { ColorValue } from 'react-native';

import { usePalette } from '@/components/theme';

const icon = (name: SymbolViewProps['name']) =>
  function TabIcon({ color }: { color: ColorValue }) {
    return <SymbolView name={name} tintColor={color} size={24} />;
  };

export default function TabsLayout() {
  const c = usePalette();
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: c.bg },
        headerTintColor: c.text,
        headerShadowVisible: false,
        tabBarActiveTintColor: c.accent,
        tabBarInactiveTintColor: c.muted,
        tabBarStyle: { backgroundColor: c.bg, borderTopColor: c.border },
        sceneStyle: { backgroundColor: c.bg },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Coach',
          headerTitle: 'Arca',
          tabBarIcon: icon({ ios: 'bubble.left.and.bubble.right.fill', android: 'chat', web: 'chat' }),
        }}
      />
      <Tabs.Screen
        name="progress"
        options={{
          title: 'Progress',
          tabBarIcon: icon({ ios: 'chart.line.uptrend.xyaxis', android: 'trending_up', web: 'trending_up' }),
        }}
      />
      <Tabs.Screen
        name="library"
        options={{
          title: 'Exercises',
          tabBarIcon: icon({ ios: 'book.fill', android: 'menu_book', web: 'menu_book' }),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: icon({ ios: 'person.crop.circle.fill', android: 'person', web: 'person' }),
        }}
      />
    </Tabs>
  );
}

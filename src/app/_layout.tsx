import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { usePalette } from '@/components/theme';
import { SessionsProvider } from '@/storage/sessions';

export default function RootLayout() {
  const c = usePalette();
  return (
    <SessionsProvider>
      <StatusBar style="auto" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: c.bg },
          headerTintColor: c.text,
          headerShadowVisible: false,
          contentStyle: { backgroundColor: c.bg },
        }}>
        <Stack.Screen name="index" options={{ title: 'Arca' }} />
        <Stack.Screen name="workout/[dayType]" options={{ title: 'Workout' }} />
        <Stack.Screen name="history" options={{ title: 'History' }} />
      </Stack>
    </SessionsProvider>
  );
}

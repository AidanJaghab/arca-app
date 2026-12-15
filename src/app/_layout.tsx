import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { AuthProvider, useAuth } from '@/auth/auth';
import { HeaderActions, Wordmark } from '@/components/header';
import { usePalette } from '@/components/theme';
import { SessionsProvider, useStore } from '@/storage/sessions';

function Navigator() {
  const c = usePalette();
  const { configured, ready, user } = useAuth();
  const store = useStore();

  if (!ready || !store.ready) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, justifyContent: 'center' }}>
        <ActivityIndicator />
      </View>
    );
  }

  const signedIn = !configured || user !== null;
  const onboarded = store.settings.onboarded === true;

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: c.bg },
        headerTintColor: c.text,
        headerShadowVisible: false,
        contentStyle: { backgroundColor: c.bg },
      }}>
      <Stack.Protected guard={signedIn && onboarded}>
        <Stack.Screen
          name="index"
          options={{ title: 'Arca', headerTitle: () => <Wordmark />, headerTitleAlign: 'left', headerRight: () => <HeaderActions /> }}
        />
        <Stack.Screen name="stats" options={{ headerShown: false, presentation: 'modal', gestureEnabled: true }} />
        <Stack.Screen name="profile" options={{ headerShown: false, presentation: 'modal', gestureEnabled: true }} />
        <Stack.Screen name="workout/[id]" options={{ title: 'Workout' }} />
        <Stack.Screen name="lift/[name]" options={{ title: 'Lift' }} />
      </Stack.Protected>
      <Stack.Protected guard={signedIn && !onboarded}>
        <Stack.Screen name="onboarding" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="sign-in" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Screen name="reset-password" options={{ title: 'Reset password' }} />
      <Stack.Screen name="auth-callback" options={{ headerShown: false }} />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AuthProvider>
        <SessionsProvider>
          <StatusBar style="auto" />
          <Navigator />
        </SessionsProvider>
      </AuthProvider>
    </GestureHandlerRootView>
  );
}

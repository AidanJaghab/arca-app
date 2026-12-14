import * as AppleAuthentication from 'expo-apple-authentication';
import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useColorScheme,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/auth';
import { usePalette } from '@/components/theme';

export default function SignIn() {
  const c = usePalette();
  const scheme = useColorScheme();
  const auth = useAuth();
  const [mode, setMode] = useState<'sign-in' | 'sign-up'>('sign-in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const run = async (fn: () => Promise<string | null>) => {
    setBusy(true);
    setNote(null);
    const result = await fn();
    setBusy(false);
    if (result) setNote(result);
  };

  const validEmail = /^\S+@\S+\.\S+$/.test(email.trim());
  const canSubmit = validEmail && password.length >= 8 && !busy;
  const input = [styles.input, { borderColor: c.border, backgroundColor: c.card, color: c.text }];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
          <View style={styles.brand}>
            <Text style={[styles.logo, { color: c.text }]}>Arca</Text>
            <Text style={[styles.tagline, { color: c.muted }]}>Never guesses your weights.</Text>
          </View>

          {auth.appleAvailable && (
            <AppleAuthentication.AppleAuthenticationButton
              buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
              buttonStyle={
                scheme === 'dark'
                  ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE
                  : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK
              }
              cornerRadius={12}
              style={styles.apple}
              onPress={() => run(auth.signInWithApple)}
            />
          )}

          {auth.googleEnabled && (
            <Pressable
              onPress={() => run(auth.signInWithGoogle)}
              disabled={busy}
              style={({ pressed }) => [
                styles.secondary,
                { borderColor: c.border, backgroundColor: pressed ? c.card : c.bg },
              ]}>
              <Text style={[styles.google, { color: c.text }]}>G</Text>
              <Text style={[styles.secondaryText, { color: c.text }]}>Continue with Google</Text>
            </Pressable>
          )}

          {(auth.appleAvailable || auth.googleEnabled) && (
            <View style={styles.divider}>
              <View style={[styles.line, { backgroundColor: c.border }]} />
              <Text style={{ color: c.muted }}>or</Text>
              <View style={[styles.line, { backgroundColor: c.border }]} />
            </View>
          )}

          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="Email"
            placeholderTextColor={c.muted}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
            style={input}
          />
          <TextInput
            value={password}
            onChangeText={setPassword}
            placeholder={mode === 'sign-up' ? 'Password (8+ characters)' : 'Password'}
            placeholderTextColor={c.muted}
            secureTextEntry
            autoComplete={mode === 'sign-up' ? 'new-password' : 'current-password'}
            textContentType={mode === 'sign-up' ? 'newPassword' : 'password'}
            style={input}
          />

          <Pressable
            onPress={() =>
              run(() => (mode === 'sign-in' ? auth.signIn(email, password) : auth.signUp(email, password)))
            }
            disabled={!canSubmit}
            style={[styles.primary, { backgroundColor: c.accent, opacity: canSubmit ? 1 : 0.4 }]}>
            {busy ? (
              <ActivityIndicator color={c.accentText} />
            ) : (
              <Text style={[styles.primaryText, { color: c.accentText }]}>
                {mode === 'sign-in' ? 'Sign in' : 'Create account'}
              </Text>
            )}
          </Pressable>

          {note && <Text style={[styles.note, { color: c.muted }]}>{note}</Text>}

          <View style={styles.links}>
            <Pressable onPress={() => setMode(mode === 'sign-in' ? 'sign-up' : 'sign-in')}>
              <Text style={{ color: c.accent, fontWeight: '600' }}>
                {mode === 'sign-in' ? 'New here? Create an account' : 'Have an account? Sign in'}
              </Text>
            </Pressable>
            {mode === 'sign-in' && (
              <Pressable
                onPress={() =>
                  validEmail ? run(() => auth.resetPassword(email)) : setNote('Enter your email first.')
                }>
                <Text style={{ color: c.muted }}>Forgot password?</Text>
              </Pressable>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 24, gap: 12, flexGrow: 1, justifyContent: 'center' },
  brand: { alignItems: 'center', marginBottom: 24, gap: 6 },
  logo: { fontSize: 44, fontWeight: '800', letterSpacing: -1 },
  tagline: { fontSize: 16 },
  apple: { height: 50, width: '100%' },
  secondary: {
    height: 50,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  google: { fontSize: 18, fontWeight: '800' },
  secondaryText: { fontSize: 17, fontWeight: '600' },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 8 },
  line: { flex: 1, height: 1 },
  input: { height: 50, borderWidth: 1, borderRadius: 12, paddingHorizontal: 16, fontSize: 16 },
  primary: { height: 50, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  primaryText: { fontSize: 17, fontWeight: '700' },
  note: { textAlign: 'center', fontSize: 14 },
  links: { alignItems: 'center', gap: 12, marginTop: 8 },
});

import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { usePalette } from '@/components/theme';
import { supabase } from '@/lib/supabase';

export default function ResetPassword() {
  const c = usePalette();
  const { code } = useLocalSearchParams<{ code?: string }>();
  const [password, setPassword] = useState('');
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase || !code) return;
    supabase.auth.exchangeCodeForSession(code).then(({ error }) => {
      if (error) setNote('This reset link expired. Request a new one from the sign-in screen.');
    });
  }, [code]);

  const save = async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.updateUser({ password });
    if (error) setNote(error.message);
    else router.replace('/');
  };

  return (
    <View style={[styles.page, { backgroundColor: c.bg }]}>
      <Text style={[styles.title, { color: c.text }]}>Set a new password</Text>
      <TextInput
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        placeholder="New password (8+ characters)"
        placeholderTextColor={c.muted}
        textContentType="newPassword"
        style={[styles.input, { borderColor: c.border, backgroundColor: c.card, color: c.text }]}
      />
      <Pressable
        onPress={save}
        disabled={password.length < 8}
        style={[styles.button, { backgroundColor: c.accent, opacity: password.length >= 8 ? 1 : 0.4 }]}>
        <Text style={{ color: c.accentText, fontWeight: '700', fontSize: 17 }}>Save password</Text>
      </Pressable>
      {note && <Text style={{ color: c.muted, textAlign: 'center' }}>{note}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, padding: 24, gap: 12, justifyContent: 'center' },
  title: { fontSize: 24, fontWeight: '700', marginBottom: 8 },
  input: { height: 50, borderWidth: 1, borderRadius: 12, paddingHorizontal: 16, fontSize: 16 },
  button: { height: 50, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});

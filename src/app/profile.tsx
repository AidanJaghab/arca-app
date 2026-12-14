import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/auth/auth';
import { usePalette } from '@/components/theme';
import { useStore } from '@/storage/sessions';

export default function Profile() {
  const c = usePalette();
  const auth = useAuth();
  const store = useStore();
  const done = store.sessions.filter((s) => s.status === 'completed').length;

  const row = (label: string, value: string) => (
    <View style={[styles.row, { borderColor: c.border }]}>
      <Text style={{ color: c.muted }}>{label}</Text>
      <Text style={{ color: c.text, fontWeight: '600', flexShrink: 1, textAlign: 'right' }}>{value}</Text>
    </View>
  );

  const confirmDelete = () =>
    Alert.alert('Delete your account?', 'This permanently deletes your account and every workout. It cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const error = await auth.deleteAccount();
          if (error) Alert.alert('Could not delete account', error);
        },
      },
    ]);

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }]}>
        {row('Account', auth.user?.email ?? (auth.configured ? 'Signed in' : 'This phone only'))}
        {row('Workouts saved', String(done))}
        {row('Gym', store.settings.gym ?? 'Not set')}
        {row('Injuries', store.settings.injuries.length > 0 ? store.settings.injuries.join(', ') : 'None')}
        {auth.user &&
          row('Cloud backup', store.pending > 0 ? `${store.pending} change${store.pending === 1 ? '' : 's'} waiting` : 'Up to date')}
      </View>

      {!auth.configured && (
        <Text style={[styles.hint, { color: c.muted }]}>
          Accounts aren&apos;t connected yet. Your workouts are saved on this phone.
        </Text>
      )}

      <Text style={[styles.hint, { color: c.muted }]}>
        Change your gym or injuries in the chat: &quot;gym Equinox&quot;, &quot;my knee hurts&quot;, &quot;knee is better&quot;.
      </Text>

      {auth.user && (
        <>
          <Pressable onPress={auth.signOut} style={[styles.button, { backgroundColor: c.card, borderColor: c.border }]}>
            <Text style={{ color: c.text, fontWeight: '700', fontSize: 16 }}>Sign out</Text>
          </Pressable>
          <Pressable onPress={confirmDelete} style={[styles.button, { borderColor: c.border }]}>
            <Text style={{ color: c.danger, fontWeight: '700', fontSize: 16 }}>Delete account</Text>
          </Pressable>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, gap: 14 },
  card: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 16 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  hint: { fontSize: 14, lineHeight: 20, paddingHorizontal: 4 },
  button: { borderWidth: 1, borderRadius: 12, height: 50, alignItems: 'center', justifyContent: 'center' },
});

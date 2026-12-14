import Constants from 'expo-constants';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';

import { useAuth } from '@/auth/auth';
import { EquipmentPicker } from '@/components/equipment-picker';
import { Button, Card, Row, Segmented } from '@/components/ui';
import { usePalette } from '@/components/theme';
import { done, toCSV } from '@/engine/stats';
import type { Area } from '@/engine/types';
import { getUnit, shown } from '@/engine/units';
import { useStore } from '@/storage/sessions';

export default function Profile() {
  const c = usePalette();
  const auth = useAuth();
  const store = useStore();
  const { settings } = store;
  const [gym, setGym] = useState(settings.gym ?? '');
  const latest = settings.bodyweights?.at(-1);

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

  const exportData = () => Share.share({ title: 'Arca workouts.csv', message: toCSV(store.sessions) });

  return (
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <Card title="Account">
        <Row label={auth.user?.email ?? (auth.configured ? 'Signed in' : 'This phone only')} />
        <Row label="Workouts saved" value={String(done(store.sessions).length)} />
        {auth.user && (
          <Row
            label="Cloud backup"
            value={store.pending > 0 ? `${store.pending} change${store.pending === 1 ? '' : 's'} waiting` : 'Up to date'}
          />
        )}
      </Card>

      <Card title="Training">
        <Text style={[styles.label, { color: c.muted }]}>Units</Text>
        <Segmented
          options={[
            { label: 'lb', value: 'lb' as const },
            { label: 'kg', value: 'kg' as const },
          ]}
          value={settings.units ?? 'lb'}
          onChange={(units) => store.updateSettings({ units })}
        />
        <Text style={[styles.label, { color: c.muted }]}>Workouts per week</Text>
        <Segmented
          options={[3, 4, 5, 6].map((n) => ({ label: String(n), value: n }))}
          value={settings.daysPerWeek ?? 4}
          onChange={(daysPerWeek) => store.updateSettings({ daysPerWeek })}
        />
        <Text style={[styles.label, { color: c.muted }]}>Rest timer</Text>
        <Segmented
          options={[
            { label: 'Shorter', value: 0.75 },
            { label: 'Standard', value: 1 },
            { label: 'Longer', value: 1.25 },
          ]}
          value={settings.restScale ?? 1}
          onChange={(restScale) => store.updateSettings({ restScale })}
        />
        <Text style={[styles.label, { color: c.muted }]}>Haptics</Text>
        <Segmented
          options={[
            { label: 'On', value: 'on' },
            { label: 'Off', value: 'off' },
          ]}
          value={settings.haptics === false ? 'off' : 'on'}
          onChange={(v) => store.updateSettings({ haptics: v === 'on' })}
        />
        <Text style={[styles.label, { color: c.muted }]}>Gym</Text>
        <TextInput
          value={gym}
          onChangeText={setGym}
          onEndEditing={() => store.setGym(gym.trim() || undefined)}
          placeholder="Where you train, like Equinox"
          placeholderTextColor={c.muted}
          returnKeyType="done"
          style={[styles.input, { borderColor: c.border, color: c.text, backgroundColor: c.bg }]}
        />
        <Text style={{ color: c.muted, fontSize: 13 }}>Machine weights are tracked separately for each gym.</Text>
      </Card>

      <Card title={`Equipment${settings.gym ? ` at ${settings.gym}` : ''}`}>
        <EquipmentPicker />
      </Card>

      <Card title="Injuries">
        {settings.injuries.length === 0 ? (
          <Text style={{ color: c.muted }}>None. Tell the coach &quot;my shoulder hurts&quot; to skip lifts that load it.</Text>
        ) : (
          settings.injuries.map((area: Area) => (
            <View key={area} style={styles.injury}>
              <Text style={{ color: c.text, fontSize: 16 }}>{area.charAt(0).toUpperCase() + area.slice(1)}</Text>
              <Pressable onPress={() => store.clearInjury(area)}>
                <Text style={{ color: c.accent, fontWeight: '600' }}>Mark better</Text>
              </Pressable>
            </View>
          ))
        )}
      </Card>

      <Card title="Bodyweight">
        <Text style={{ color: c.muted }}>
          {latest ? `${shown(latest.lb)} ${getUnit()} on ${new Date(latest.date).toLocaleDateString()}.` : 'Not logged yet.'} Tell the coach
          &quot;weigh 182&quot; to log it.
        </Text>
      </Card>

      <Card title="Data">
        <Row label="Export workouts (CSV)" value="›" onPress={exportData} />
      </Card>

      {auth.user && (
        <>
          <Button label="Sign out" onPress={auth.signOut} kind="plain" />
          <Button label="Delete account" onPress={confirmDelete} kind="danger" />
        </>
      )}

      <Text style={[styles.version, { color: c.muted }]}>Arca {Constants.expoConfig?.version ?? ''}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, gap: 14, paddingBottom: 40 },
  label: { fontSize: 13, fontWeight: '600', marginTop: 4 },
  input: { height: 46, borderWidth: 1, borderRadius: 10, paddingHorizontal: 14, fontSize: 16 },
  injury: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6 },
  version: { textAlign: 'center', fontSize: 13 },
});

import Constants from 'expo-constants';
import { SymbolView } from 'expo-symbols';
import { useState, type ReactNode } from 'react';
import { Alert, Pressable, ScrollView, Share, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/auth';
import { EquipmentPicker } from '@/components/equipment-picker';
import { haptic } from '@/components/haptics';
import { CloseButton, initials } from '@/components/header';
import { CountUp, PressableScale } from '@/components/motion';
import { RestSetting } from '@/components/rest-setting';
import { usePalette, type Palette } from '@/components/theme';
import { Segmented } from '@/components/ui';
import { GYM_PRESETS } from '@/engine/catalog';
import { restText } from '@/engine/format';
import { consistency } from '@/engine/series';
import { done, toCSV, weekStreak, workoutsThisWeek } from '@/engine/stats';
import { getUnit, shown, toLb } from '@/engine/units';
import { useStore } from '@/storage/sessions';

function Glow({ color, x, y, size }: { color: string; x: number; y: number; size: number }) {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: x, top: y, width: size, height: size }}>
      {Array.from({ length: 24 }, (_, i) => {
        const s = size * (1 - i * 0.04);
        return (
          <View
            key={i}
            style={{ position: 'absolute', left: (size - s) / 2, top: (size - s) / 2, width: s, height: s, borderRadius: s / 2, backgroundColor: color, opacity: 0.011 }}
          />
        );
      })}
    </View>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  const c = usePalette();
  return (
    <View style={{ gap: 8 }}>
      <Text style={[styles.groupTitle, { color: c.muted }]}>{title}</Text>
      <View style={[styles.group, { backgroundColor: c.card }]}>{children}</View>
    </View>
  );
}

function Setting({
  label,
  value,
  icon,
  first,
  children,
  right,
  onPress,
  danger,
}: {
  label: string;
  value?: string;
  icon: { ios: string; android: string; web: string };
  first?: boolean;
  children?: ReactNode;
  right?: ReactNode;
  onPress?: () => void;
  danger?: boolean;
}) {
  const c = usePalette();
  const [open, setOpen] = useState(false);
  const expandable = Boolean(children);
  const press = () => {
    haptic.tap();
    if (expandable) setOpen(!open);
    onPress?.();
  };
  return (
    <View style={!first && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.border, marginLeft: 52 }}>
      <Pressable onPress={expandable || onPress ? press : undefined} style={({ pressed }) => [styles.row, !first && { marginLeft: -52 }, { opacity: pressed ? 0.6 : 1 }]}>
        <View style={[styles.icon, { backgroundColor: danger ? 'transparent' : c.chip }]}>
          <SymbolView name={icon as never} tintColor={danger ? c.danger : c.accent} size={16} />
        </View>
        <Text style={[styles.label, { color: danger ? c.danger : c.text }]}>{label}</Text>
        {right ?? (
          <View style={styles.valueWrap}>
            {value !== undefined && (
              <Text style={[styles.value, { color: c.muted }]} numberOfLines={1}>
                {value}
              </Text>
            )}
            {(expandable || onPress) && !danger && (
              <SymbolView
                name={{ ios: expandable ? (open ? 'chevron.up' : 'chevron.down') : 'chevron.right', android: expandable ? (open ? 'expand_less' : 'expand_more') : 'chevron_right', web: expandable ? (open ? 'expand_less' : 'expand_more') : 'chevron_right' }}
                tintColor={c.muted}
                size={12}
                weight="semibold"
              />
            )}
          </View>
        )}
      </Pressable>
      {open && (
        <Animated.View entering={FadeIn.duration(200)} style={[styles.expanded, !first && { marginLeft: -52 }]}>
          {children}
        </Animated.View>
      )}
    </View>
  );
}

function Grid({ c }: { c: Palette }) {
  const { sessions } = useStore();
  const weeks = consistency(sessions, 18);
  const trained = weeks.flat().filter((d) => d.sets > 0).length;
  const max = Math.max(1, ...weeks.flat().map((d) => d.sets));
  return (
    <View style={[styles.gridCard, { backgroundColor: c.card }]}>
      <View style={styles.gridHead}>
        <Text style={[styles.tileLabel, { color: c.muted }]}>CONSISTENCY</Text>
        <Text style={{ color: c.muted, fontSize: 13 }}>
          <Text style={{ color: c.text, fontWeight: '700' }}>{trained}</Text> days in 18 weeks
        </Text>
      </View>
      <View style={styles.grid}>
        {weeks.map((week, w) => (
          <View key={w} style={styles.gridCol}>
            {week.map((d, i) => {
              const level = d.sets === 0 ? 0 : 0.35 + 0.65 * (d.sets / max);
              return (
                <Animated.View
                  key={d.date}
                  entering={FadeIn.delay(w * 35 + i * 8).duration(260)}
                  style={[styles.cell, { backgroundColor: d.future ? 'transparent' : d.sets === 0 ? c.ringTrack : c.accent, opacity: d.sets === 0 ? 1 : level }]}
                />
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}

function Tile({ label, value, suffix, c, delay }: { label: string; value: number; suffix?: string; c: Palette; delay: number }) {
  return (
    <Animated.View entering={FadeInDown.delay(delay).duration(400)} style={[styles.tile, { backgroundColor: c.card }]}>
      <Text style={[styles.tileValue, { color: c.text }]}>
        <CountUp value={value} />
        {suffix && <Text style={[styles.tileSuffix, { color: c.muted }]}>{suffix}</Text>}
      </Text>
      <Text style={[styles.tileLabel, { color: c.muted }]}>{label}</Text>
    </Animated.View>
  );
}

export default function Profile() {
  const c = usePalette();
  const auth = useAuth();
  const store = useStore();
  const { settings } = store;
  const top = useSafeAreaInsets().top;
  const [name, setName] = useState(settings.name ?? '');
  const [gym, setGym] = useState(settings.gym ?? '');
  const [weight, setWeight] = useState('');
  const finished = done(store.sessions);
  const first = finished.at(-1)?.date;
  const since = first ?? (auth.user?.created_at as string | undefined);
  const latest = settings.bodyweights?.at(-1);
  const target = settings.daysPerWeek ?? 4;
  const equipment = settings.gymEquipment?.[settings.gym ?? ''];
  const preset = GYM_PRESETS.find((p) => equipment && p.equipment.length === equipment.length && p.equipment.every((e) => equipment.includes(e)));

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
  const saveWeight = () => {
    const v = Number(weight);
    if (v > 50 && v < 700) {
      store.logBodyweight(toLb(v));
      setWeight('');
      haptic.set();
    }
  };

  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={[styles.page, { paddingTop: Math.max(top, 12) }]} keyboardShouldPersistTaps="handled">
      <Glow color={c.accent} x={-60} y={-160} size={380} />
      <Glow color={c.ring3} x={180} y={-120} size={300} />

      <View style={styles.topBar}>
        <CloseButton />
      </View>

      <Animated.View entering={FadeInDown.duration(450)} style={styles.hero}>
        <View style={[styles.avatar, { backgroundColor: c.accent }]}>
          <Text style={styles.avatarText}>{initials(settings.name, auth.user?.email)}</Text>
        </View>
        <TextInput
          value={name}
          onChangeText={setName}
          onEndEditing={() => store.updateSettings({ name: name.trim() || undefined })}
          placeholder="Your name"
          placeholderTextColor={c.muted}
          style={[styles.name, { color: c.text }]}
          returnKeyType="done"
        />
        <Text style={{ color: c.muted, fontSize: 15 }}>
          {since ? `Member since ${new Date(since).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}` : 'New member'}
          {auth.user?.email ? ` · ${auth.user.email}` : ''}
        </Text>
      </Animated.View>

      <View style={styles.bento}>
        <Tile label="WEEK STREAK" value={weekStreak(store.sessions)} c={c} delay={80} />
        <Tile label="WORKOUTS" value={finished.length} c={c} delay={140} />
        <Tile label="THIS WEEK" value={workoutsThisWeek(store.sessions)} suffix={`/${target}`} c={c} delay={200} />
      </View>

      <Grid c={c} />

      <Group title="Training">
        <Setting first label="Units" value={settings.units ?? 'lb'} icon={{ ios: 'scalemass', android: 'scale', web: 'scale' }}>
          <Segmented
            options={[
              { label: 'lb', value: 'lb' as const },
              { label: 'kg', value: 'kg' as const },
            ]}
            value={settings.units ?? 'lb'}
            onChange={(units) => store.updateSettings({ units })}
          />
        </Setting>
        <Setting label="Days per week" value={String(target)} icon={{ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }}>
          <Segmented options={[2, 3, 4, 5, 6].map((n) => ({ label: String(n), value: n }))} value={target} onChange={(daysPerWeek) => store.updateSettings({ daysPerWeek })} />
        </Setting>
        <Setting label="Rest timer" value={settings.restSeconds ? restText(settings.restSeconds) : 'Auto'} icon={{ ios: 'timer', android: 'timer', web: 'timer' }}>
          <RestSetting />
        </Setting>
        <Setting label="Bodyweight" value={latest ? `${shown(latest.lb)} ${getUnit()}` : 'Not set'} icon={{ ios: 'figure.stand', android: 'accessibility', web: 'accessibility' }}>
          <View style={styles.inline}>
            <TextInput
              value={weight}
              onChangeText={setWeight}
              keyboardType="decimal-pad"
              placeholder={`Today's weight in ${getUnit()}`}
              placeholderTextColor={c.muted}
              onSubmitEditing={saveWeight}
              style={[styles.field, { color: c.text, backgroundColor: c.bg }]}
            />
            <PressableScale onPress={saveWeight} style={[styles.save, { backgroundColor: c.accent }]}>
              <Text style={{ color: c.accentText, fontWeight: '700' }}>Log</Text>
            </PressableScale>
          </View>
          <Text style={{ color: c.muted, fontSize: 13 }}>Used for pull-ups, dips and other bodyweight lifts.</Text>
        </Setting>
        <Setting label="Injuries" value={settings.injuries.length ? settings.injuries.join(', ') : 'None'} icon={{ ios: 'bandage', android: 'healing', web: 'healing' }}>
          {settings.injuries.length === 0 ? (
            <Text style={{ color: c.muted }}>Tell the coach &quot;my shoulder hurts&quot; and lifts that load it get skipped.</Text>
          ) : (
            settings.injuries.map((area) => (
              <View key={area} style={styles.injury}>
                <Text style={{ color: c.text, fontSize: 16 }}>{area.charAt(0).toUpperCase() + area.slice(1)}</Text>
                <Pressable onPress={() => store.clearInjury(area)} hitSlop={8}>
                  <Text style={{ color: c.accent, fontWeight: '600' }}>Mark better</Text>
                </Pressable>
              </View>
            ))
          )}
        </Setting>
      </Group>

      <Group title="Gym and equipment">
        <Setting first label="Gym" value={settings.gym ?? 'Not set'} icon={{ ios: 'building.2', android: 'apartment', web: 'apartment' }}>
          <View style={styles.inline}>
            <TextInput
              value={gym}
              onChangeText={setGym}
              onSubmitEditing={() => store.setGym(gym.trim() || undefined)}
              onEndEditing={() => store.setGym(gym.trim() || undefined)}
              placeholder="Where you train, like Equinox"
              placeholderTextColor={c.muted}
              style={[styles.field, { color: c.text, backgroundColor: c.bg }]}
            />
          </View>
          <Text style={{ color: c.muted, fontSize: 13 }}>Machine weights are tracked per gym. Free weights carry over.</Text>
        </Setting>
        <Setting label="Equipment" value={equipment ? (preset?.label ?? `${equipment.length} types`) : 'Full gym'} icon={{ ios: 'dumbbell', android: 'fitness_center', web: 'fitness_center' }}>
          <EquipmentPicker />
        </Setting>
      </Group>

      <Group title="App">
        <Setting
          first
          label="Haptics"
          icon={{ ios: 'hand.tap', android: 'vibration', web: 'vibration' }}
          right={<Switch value={settings.haptics !== false} onValueChange={(v) => store.updateSettings({ haptics: v })} trackColor={{ true: c.accent }} />}
        />
        <Setting
          label="Rest notifications"
          icon={{ ios: 'bell', android: 'notifications', web: 'notifications' }}
          right={<Switch value={settings.notifications !== false} onValueChange={(v) => store.updateSettings({ notifications: v })} trackColor={{ true: c.accent }} />}
        />
      </Group>

      <Group title="Account">
        <Setting
          first
          label={auth.user ? 'Cloud backup' : 'Storage'}
          value={auth.user ? (store.pending > 0 ? `${store.pending} waiting` : 'Up to date') : 'This phone only'}
          icon={{ ios: 'icloud', android: 'cloud', web: 'cloud' }}
        />
        <Setting label="Export workouts" value="CSV" onPress={exportData} icon={{ ios: 'square.and.arrow.up', android: 'ios_share', web: 'ios_share' }} />
        {auth.user && <Setting label="Sign out" onPress={auth.signOut} icon={{ ios: 'rectangle.portrait.and.arrow.right', android: 'logout', web: 'logout' }} />}
        {auth.user && <Setting label="Delete account" onPress={confirmDelete} danger icon={{ ios: 'trash', android: 'delete', web: 'delete' }} />}
      </Group>

      <Text style={[styles.version, { color: c.muted }]}>Arca {Constants.expoConfig?.version ?? ''}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 20, gap: 24, paddingBottom: 56 },
  topBar: { flexDirection: 'row', justifyContent: 'flex-end' },
  hero: { gap: 6, marginTop: -8 },
  avatar: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  avatarText: { color: '#FFFFFF', fontSize: 24, fontWeight: '700' },
  name: { fontSize: 38, fontWeight: '800', letterSpacing: -1, padding: 0 },
  bento: { flexDirection: 'row', gap: 10 },
  tile: { flex: 1, borderRadius: 20, paddingVertical: 16, paddingHorizontal: 14, gap: 4 },
  tileValue: { fontSize: 32, fontWeight: '700', letterSpacing: -1, fontVariant: ['tabular-nums'] },
  tileSuffix: { fontSize: 18, fontWeight: '600' },
  tileLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.8 },
  gridCard: { borderRadius: 20, padding: 16, gap: 14 },
  gridHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  grid: { flexDirection: 'row', justifyContent: 'space-between' },
  gridCol: { gap: 4 },
  cell: { width: 14, height: 14, borderRadius: 4 },
  groupTitle: { fontSize: 13, fontWeight: '600', letterSpacing: 0.4, textTransform: 'uppercase', marginLeft: 16 },
  group: { borderRadius: 20, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 13, minHeight: 52 },
  icon: { width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 16, flex: 1 },
  valueWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, maxWidth: '55%' },
  value: { fontSize: 16 },
  expanded: { paddingHorizontal: 16, paddingBottom: 16, gap: 10 },
  inline: { flexDirection: 'row', gap: 8 },
  field: { flex: 1, height: 44, borderRadius: 12, paddingHorizontal: 14, fontSize: 16 },
  save: { paddingHorizontal: 18, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  injury: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4 },
  version: { textAlign: 'center', fontSize: 13 },
});

export function ErrorBoundary({ error, retry }: { error: Error; retry: () => Promise<void> }) {
  return (
    <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 80, gap: 12 }}>
      <Text style={{ fontSize: 20, fontWeight: '700', color: '#FF3B30' }}>Profile failed to load</Text>
      <Text selectable style={{ fontSize: 14, color: '#888' }}>{String(error?.message ?? error)}</Text>
      <Text selectable style={{ fontSize: 11, color: '#888' }}>{error?.stack?.split('\n').slice(0, 8).join('\n')}</Text>
      <Pressable onPress={retry}><Text style={{ color: '#0A84FF', fontSize: 17 }}>Try again</Text></Pressable>
    </ScrollView>
  );
}

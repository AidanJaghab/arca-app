import { Stack, router, useLocalSearchParams } from "expo-router";
import {
  Alert,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { Button, Card } from "@/components/ui";
import { usePalette } from "@/components/theme";
import { working } from "@/engine/coach";
import { setText } from "@/engine/format";
import { DAY_LABELS, EMPHASIS_LABELS } from "@/engine/program";
import { durationMinutes } from "@/engine/stats";
import { useStore } from "@/storage/sessions";

export default function Workout() {
  const c = usePalette();
  const { id } = useLocalSearchParams<{ id: string }>();
  const store = useStore();
  const session = store.sessions.find((s) => s.id === id);

  if (!session) {
    return (
      <Text style={{ color: c.muted, padding: 16 }}>
        This workout was deleted.
      </Text>
    );
  }

  const minutes = durationMinutes(session);
  const sets = session.exercises.reduce(
    (n, e) => n + working(e.sets).length,
    0,
  );
  const title = `${DAY_LABELS[session.dayType]} · ${EMPHASIS_LABELS[session.emphasis]}`;

  const share = () =>
    Share.share({
      message: [
        `${title} on Arca`,
        `${sets} sets${minutes ? ` in ${minutes} min` : ""}`,
        ...session.exercises.map(
          (e) => `${e.name}: ${working(e.sets).map((x) => setText(x, e.name)).join(", ")}`,
        ),
      ].join("\n"),
    });

  const removeSet = (exercise: string, index: number) =>
    Alert.alert("Delete this set?", undefined, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => store.deleteSet(session.id, exercise, index),
      },
    ]);

  const removeWorkout = () =>
    Alert.alert(
      "Delete this workout?",
      "Every set in it is removed. This cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            store.discard(session.id);
            router.back();
          },
        },
      ],
    );

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Stack.Screen options={{ title: DAY_LABELS[session.dayType] }} />
      <Card>
        <Text style={[styles.title, { color: c.text }]}>{title}</Text>
        <Text style={{ color: c.muted }}>
          {new Date(session.date).toLocaleString(undefined, {
            weekday: "long",
            month: "short",
            day: "numeric",
            hour: "numeric",
            minute: "2-digit",
          })}
        </Text>
        <Text style={{ color: c.muted }}>
          {sets} sets{minutes ? ` · ${minutes} min` : ""}
          {session.gym ? ` · ${session.gym}` : ""}
        </Text>
      </Card>

      {session.exercises.map((e) => (
        <Card key={e.name} title={e.name}>
          <View>
            {e.sets.map((s, i) => (
              <View
                key={s.loggedAt}
                style={[
                  styles.set,
                  i > 0 && {
                    borderTopWidth: StyleSheet.hairlineWidth,
                    borderColor: c.border,
                  },
                ]}
              >
                <Text
                  style={{
                    color: s.type === "warmup" ? c.muted : c.text,
                    flexShrink: 1,
                  }}
                >
                  {setText(s)}
                </Text>
                <Pressable onPress={() => removeSet(e.name, i)} hitSlop={10}>
                  <Text style={{ color: c.danger }}>Delete</Text>
                </Pressable>
              </View>
            ))}
          </View>
        </Card>
      ))}

      <Button label="Share workout" onPress={share} kind="plain" />
      <Button label="Delete workout" onPress={removeWorkout} kind="danger" />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, gap: 14, paddingBottom: 40 },
  title: { fontSize: 20, fontWeight: "700" },
  set: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
    paddingVertical: 11,
  },
});

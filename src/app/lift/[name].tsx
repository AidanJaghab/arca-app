import { router, Stack, useLocalSearchParams } from "expo-router";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { respond } from "@/chat/respond";
import { PressableScale } from "@/components/motion";
import { Button, Card } from "@/components/ui";
import { usePalette } from "@/components/theme";
import { setText } from "@/engine/format";
import { alternatives, EQUIPMENT_LABELS, findExercise } from "@/engine/catalog";
import { planSession } from "@/engine/coach";
import { DAY_LABELS } from "@/engine/program";
import { LIBRARY } from "@/engine/library";
import { liftHistory, plateauFor } from "@/engine/stats";
import { getUnit, shown } from "@/engine/units";
import { useStore } from "@/storage/sessions";

const short = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, {
    month: "numeric",
    day: "numeric",
  });

export default function Lift() {
  const c = usePalette();
  const { name } = useLocalSearchParams<{ name: string }>();
  const store = useStore();
  const { sessions } = store;
  const exercise = findExercise(name);
  const swaps = alternatives(name);
  const stall = plateauFor(sessions, name);
  const open = sessions.find((s) => s.status === "in_progress");
  const inPlan = open
    ? planSession(open, sessions, store.settings.injuries).some(
        (p) => p.anchor.name === name,
      )
    : false;
  const add = () => {
    const { replies } = respond(name, store);
    store.addMessages([{ from: "user", text: `Add ${name}` }, ...replies]);
    router.navigate("/");
  };
  const history = liftHistory(sessions, name);
  const recent = history.slice(-12);
  const top = Math.max(1, ...recent.map((p) => p.e1rm));
  const low = Math.min(...recent.map((p) => p.e1rm));
  const floor = recent.length > 1 ? low * 0.85 : 0;
  const first = history[0];
  const last = history.at(-1);

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Stack.Screen options={{ title: name }} />

      {exercise && (
        <View style={styles.tags}>
          {[
            EQUIPMENT_LABELS[exercise.equipment],
            ...exercise.muscles.map(
              (m) => m.charAt(0).toUpperCase() + m.slice(1),
            ),
            exercise.compound ? "Compound" : "Isolation",
          ].map((t) => (
            <Text
              key={t}
              style={[styles.tag, { backgroundColor: c.chip, color: c.accent }]}
            >
              {t}
            </Text>
          ))}
        </View>
      )}

      {stall && (
        <Card title="Stalled">
          <Text style={{ color: c.text }}>
            No new best in {stall.sessionsSince} sessions over {stall.days}{" "}
            days. Your best is still {setText(stall.best)}.
          </Text>
          <Text style={{ color: c.muted }}>
            Common fixes: one lighter week to shed fatigue, a few weeks on a
            variation from the swap list below, or checking sleep and protein.
            Arca keeps prescribing from your logged sets either way.
          </Text>
        </Card>
      )}

      {open && !inPlan && (
        <Button label={`Add to ${DAY_LABELS[open.dayType]}`} onPress={add} />
      )}
      {open && inPlan && (
        <Text style={{ color: c.muted }}>
          Already in today&apos;s {DAY_LABELS[open.dayType]}. Type its name in
          the Coach to jump to it.
        </Text>
      )}

      {last && first && last.est !== null && first.est !== null && (
        <Card title="Estimated max">
          <Text style={{ color: c.text, fontSize: 30, fontWeight: "800" }}>
            {shown(last.est)} {getUnit()}
          </Text>
          {history.length > 1 && (
            <Text style={{ color: c.muted }}>
              {last.est - first.est >= 0 ? "+" : ""}
              {shown(last.est - first.est)} {getUnit()} since{" "}
              {short(first.date)}
            </Text>
          )}
          <View style={styles.chart}>
            {recent.map((p) => (
              <View key={p.date} style={styles.col}>
                <View style={styles.barArea}>
                  <View
                    style={[
                      styles.bar,
                      {
                        height: `${Math.max(8, ((p.e1rm - floor) / (top - floor || 1)) * 100)}%`,
                        backgroundColor: p.e1rm === top ? c.accent : c.chip,
                      },
                    ]}
                  />
                </View>
                <Text style={[styles.label, { color: c.muted }]}>
                  {short(p.date)}
                </Text>
              </View>
            ))}
          </View>
          <Text style={{ color: c.muted, fontSize: 13 }}>
            Estimated one-rep max from your best set each workout (Epley
            formula).
          </Text>
        </Card>
      )}

      <Card title="History">
        <View>
          {[...history].reverse().map((p, i) => (
            <View
              key={p.date}
              style={[
                styles.row,
                i > 0 && {
                  borderTopWidth: StyleSheet.hairlineWidth,
                  borderColor: c.border,
                },
              ]}
            >
              <Text style={{ color: c.text }}>
                {new Date(p.date).toLocaleDateString()}
              </Text>
              <Text style={{ color: c.muted }}>{setText(p.best)}</Text>
            </View>
          ))}
        </View>
        {history.length === 0 && (
          <Text style={{ color: c.muted }}>No logged sets yet.</Text>
        )}
      </Card>

      {LIBRARY[name] && (
        <Card title="Form cues">
          {LIBRARY[name].cues.map((cue) => (
            <Text key={cue} style={{ color: c.text }}>
              • {cue}
            </Text>
          ))}
        </Card>
      )}

      {swaps.length > 0 && (
        <Card title="Swap options">
          <Text style={{ color: c.muted }}>
            Same movement, if your gym doesn&apos;t have this or it&apos;s
            taken. Each one keeps its own history.
          </Text>
          <View>
            {swaps.map((x, i) => (
              <PressableScale
                key={x.name}
                scaleTo={0.98}
                onPress={() =>
                  router.push({
                    pathname: "/lift/[name]",
                    params: { name: x.name },
                  })
                }
                style={[
                  styles.row,
                  i > 0 && {
                    borderTopWidth: StyleSheet.hairlineWidth,
                    borderColor: c.border,
                  },
                ]}
              >
                <Text style={{ color: c.text, fontWeight: "600" }}>
                  {x.name}
                </Text>
                <Text style={{ color: c.muted }}>
                  {EQUIPMENT_LABELS[x.equipment]} ›
                </Text>
              </PressableScale>
            ))}
          </View>
        </Card>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, gap: 14, paddingBottom: 40 },
  chart: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 6,
    height: 160,
    marginTop: 8,
  },
  col: { flex: 1, maxWidth: 44, alignItems: "center", gap: 4, height: "100%" },
  barArea: { flex: 1, width: "100%", justifyContent: "flex-end" },
  bar: { width: "100%", borderRadius: 4 },
  label: { fontSize: 10 },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  tag: {
    fontSize: 13,
    fontWeight: "700",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 11,
  },
});

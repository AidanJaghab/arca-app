import { useRef, useState } from "react";
import { SymbolView } from "expo-symbols";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router } from "expo-router";
import {
  Directions,
  Gesture,
  GestureDetector,
} from "react-native-gesture-handler";
import Animated, {
  FadeIn,
  FadeInDown,
  FadeInUp,
} from "react-native-reanimated";

import { GREETING, idleNote, respond } from "@/chat/respond";
import { haptic } from "@/components/haptics";
import { TopBar } from "@/components/header";
import {
  Celebration,
  GrowBar,
  PressableScale,
  Pulse,
  TypingDots,
} from "@/components/motion";
import { clock, useRestTimer } from "@/components/rest-timer";
import { ChartCard, ListCard, PastCard } from "@/components/chat-cards";
import { SummaryCard } from "@/components/summary-card";
import { TodayCard } from "@/components/today-card";
import { usePalette } from "@/components/theme";
import { WorkoutCard } from "@/components/workout-card";
import { lbText, planSession } from "@/engine/coach";
import { currentPrescription, setsLogged, targetSets } from "@/engine/flow";
import { placeholderFor, setText } from "@/engine/format";
import { lastTime, sessionSummary } from "@/engine/stats";
import { useStore, type ChatMessage } from "@/storage/sessions";

export default function Chat() {
  const c = usePalette();
  const store = useStore();
  const [draft, setDraft] = useState("");
  const list = useRef<FlatList<ChatMessage>>(null);
  const timer = useRestTimer();
  const [typing, setTyping] = useState(false);
  const [burst, setBurst] = useState(0);
  const seen = useRef<Set<string> | null>(null);
  const swipeUp = Gesture.Fling()
    .direction(Directions.UP)
    .runOnJS(true)
    .onEnd(() => {
      haptic.tap();
      router.push("/stats");
    });

  if (!store.ready) return <ActivityIndicator style={{ marginTop: 48 }} />;
  if (seen.current === null)
    seen.current = new Set(store.messages.map((m) => m.id));

  const messages: ChatMessage[] =
    store.messages.length > 0
      ? store.messages
      : [{ ...GREETING, id: "greeting" }];
  const lastArca = [...messages].reverse().find((m) => m.from === "arca");
  const open = store.sessions.find((s) => s.status === "in_progress");
  const current = open
    ? currentPrescription(
        planSession(open, store.sessions, store.settings.injuries),
        open,
      )
    : null;
  const previous =
    open && current
      ? lastTime(store.sessions, current.anchor.name, open.id)
      : null;

  const scroll = () =>
    setTimeout(() => list.current?.scrollToEnd({ animated: true }), 60);

  const send = (text: string) => {
    const clean = text.trim();
    if (!clean || typing) return;
    const closed = store.closeIdle();
    const intro = [
      ...(store.messages.length === 0 ? [GREETING] : []),
      ...(closed ? [idleNote(closed)] : []),
    ];
    const { replies, rest } = respond(clean, store);
    store.addMessages([...intro, { from: "user", text: clean }]);
    setDraft("");
    setTyping(true);
    scroll();
    const wait =
      380 + Math.min(420, replies.reduce((n, r) => n + r.text.length, 0) * 3);
    setTimeout(() => {
      store.addMessages(replies);
      setTyping(false);
      const finished = replies.find((r) => r.summary);
      const prInSummary = finished?.summary
        ? (() => {
            const all = store.readSessions();
            const session = all.find(
              (x) => x.id === finished.summary?.sessionId,
            );
            return session
              ? sessionSummary(session, all).prs.length > 0
              : false;
          })()
        : false;
      const pr = replies.some((r) => r.text.includes("New PR")) || prInSummary;
      if (pr) haptic.pr();
      else if (finished) haptic.done();
      else if (rest) haptic.set();
      if (pr || finished) setBurst((b) => b + 1);
      if (rest) timer.start(rest.seconds, rest.exercise);
      else if (/^(done|finish|discard)/i.test(clean)) timer.skip();
      scroll();
    }, wait);
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={0}
    >
      <TopBar />
      <FlatList
        ref={list}
        data={messages}
        keyExtractor={(m) => m.id}
        contentContainerStyle={styles.list}
        onContentSizeChange={() =>
          list.current?.scrollToEnd({ animated: false })
        }
        keyboardShouldPersistTaps="handled"
        ListFooterComponent={
          typing ? (
            <Animated.View
              entering={FadeIn.duration(150)}
              style={{ marginTop: 12 }}
            >
              <TypingDots
                color={c.muted}
                background={c.card}
                border={c.border}
              />
            </Animated.View>
          ) : undefined
        }
        renderItem={({ item }) => {
          const mine = item.from === "user";
          const session = item.card
            ? store.sessions.find((s) => s.id === item.card?.sessionId)
            : undefined;
          const finished = item.summary
            ? store.sessions.find((s) => s.id === item.summary?.sessionId)
            : undefined;
          const fresh = !seen.current?.has(item.id);
          return (
            <Animated.View
              entering={
                fresh
                  ? mine
                    ? FadeInUp.duration(220)
                    : FadeInDown.duration(320)
                  : undefined
              }
              style={[styles.message, mine ? styles.mine : styles.theirs]}
            >
              {item.text !== "" && (
                <View
                  style={[
                    styles.bubble,
                    mine
                      ? { backgroundColor: c.accent }
                      : { backgroundColor: c.card },
                  ]}
                >
                  <Text
                    style={[
                      styles.text,
                      { color: mine ? c.accentText : c.text },
                    ]}
                  >
                    {item.text}
                  </Text>
                </View>
              )}
              {session && (
                <WorkoutCard
                  session={session}
                  sessions={store.sessions}
                  injuries={store.settings.injuries}
                />
              )}
              {finished && (
                <SummaryCard session={finished} sessions={store.sessions} />
              )}
              {item.chart && <ChartCard spec={item.chart} />}
              {item.list && <ListCard list={item.list} />}
              {item.past && <PastCard sessionId={item.past.sessionId} />}
              {!typing &&
                item === lastArca &&
                item.actions &&
                item.actions.length > 0 && (
                  <View style={styles.actions}>
                    {item.actions.map((a, i) => (
                      <Animated.View
                        key={a.label}
                        entering={FadeIn.delay(
                          fresh ? 150 + i * 60 : 0,
                        ).duration(250)}
                      >
                        <PressableScale
                          onPress={() => send(a.send)}
                          style={[styles.action, { backgroundColor: c.chip }]}
                        >
                          <Text style={{ color: c.accent, fontWeight: "600" }}>
                            {a.label}
                          </Text>
                        </PressableScale>
                      </Animated.View>
                    ))}
                  </View>
                )}
            </Animated.View>
          );
        }}
      />

      <GestureDetector gesture={swipeUp}>
        <View>
          <View style={styles.grabberZone}>
            <View style={[styles.grabber, { backgroundColor: c.border }]} />
          </View>
          {timer.active && (
            <Animated.View
              entering={FadeInDown.duration(250)}
              style={[styles.restWrap, { backgroundColor: c.accent }]}
            >
              <View style={styles.rest}>
                <Pulse active={timer.remaining <= 10}>
                  <Text
                    style={{
                      color: c.accentText,
                      fontWeight: "800",
                      fontSize: 24,
                      fontVariant: ["tabular-nums"],
                    }}
                  >
                    {clock(timer.remaining)}
                  </Text>
                </Pulse>
                <Text
                  style={{ color: c.accentText, flex: 1, fontWeight: "600" }}
                  numberOfLines={1}
                >
                  Rest · {current?.anchor.name ?? timer.exercise} next
                </Text>
                <PressableScale
                  onPress={() =>
                    timer.start(timer.remaining + 30, timer.exercise, true)
                  }
                  style={styles.restButton}
                >
                  <Text style={{ color: c.accentText, fontWeight: "700" }}>
                    +30s
                  </Text>
                </PressableScale>
                <PressableScale onPress={timer.skip} style={styles.restButton}>
                  <Text style={{ color: c.accentText, fontWeight: "700" }}>
                    Skip
                  </Text>
                </PressableScale>
              </View>
              {previous && (
                <Text
                  style={{ color: c.accentText, opacity: 0.85, fontSize: 13 }}
                  numberOfLines={1}
                >
                  Last time:{" "}
                  {previous.sets
                    .map((x) => setText(x, current?.anchor.name))
                    .join(", ")}
                </Text>
              )}
              <GrowBar
                fraction={timer.total ? timer.remaining / timer.total : 0}
                color={c.accentText}
                track="rgba(255,255,255,0.25)"
                height={4}
                duration={1000}
                linear
              />
            </Animated.View>
          )}

          {!timer.active && open && current && (
            <View
              style={[
                styles.now,
                { backgroundColor: c.card, borderColor: c.border },
              ]}
            >
              <Text
                style={{ color: c.accent, fontWeight: "700" }}
                numberOfLines={1}
              >
                {current.anchor.name} · set{" "}
                {Math.min(
                  setsLogged(open, current.anchor.name) + 1,
                  targetSets(current),
                )}
                /{targetSets(current)}
                {current.loadLb !== null ? ` · ${lbText(current.loadLb)}` : ""}
              </Text>
              {previous && (
                <Text
                  style={{ color: c.muted, fontSize: 13 }}
                  numberOfLines={1}
                >
                  Last time:{" "}
                  {previous.sets
                    .map((x) => setText(x, current?.anchor.name))
                    .join(", ")}
                </Text>
              )}
            </View>
          )}

          {!open && !typing && !timer.active && <TodayCard onStart={send} compact={store.messages.length > 1} />}

          <View
            style={[
              styles.inputBar,
              { borderColor: c.border, backgroundColor: c.bg },
            ]}
          >
            <TextInput
              value={draft}
              onChangeText={setDraft}
              onSubmitEditing={() => send(draft)}
              placeholder={
                open
                  ? current
                    ? placeholderFor(current)
                    : "done"
                  : placeholderFor(null)
              }
              placeholderTextColor={c.muted}
              returnKeyType="send"
              style={[styles.input, { color: c.text, backgroundColor: c.card }]}
            />
            <PressableScale
              onPress={() => send(draft)}
              disabled={!draft.trim() || typing}
              scaleTo={0.88}
              accessibilityLabel="Send"
              style={[
                styles.send,
                { backgroundColor: c.accent, opacity: draft.trim() ? 1 : 0.35 },
              ]}
            >
              <SymbolView
                name={{
                  ios: "arrow.up",
                  android: "arrow_upward",
                  web: "arrow_upward",
                }}
                tintColor={c.accentText}
                size={20}
              />
            </PressableScale>
          </View>
        </View>
      </GestureDetector>
      <Celebration
        burst={burst}
        colors={[c.accent, "#93C5FD", "#1E3A8A", "#CBD5E1", "#FDE68A"]}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  list: { padding: 14, gap: 12 },
  message: { gap: 8, maxWidth: "100%" },
  mine: { alignItems: "flex-end" },
  theirs: { alignItems: "flex-start" },
  bubble: {
    borderRadius: 20,
    paddingHorizontal: 15,
    paddingVertical: 10,
    maxWidth: "86%",
  },
  text: { fontSize: 16, lineHeight: 22 },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  action: { borderRadius: 999, paddingHorizontal: 15, paddingVertical: 9 },
  now: { borderTopWidth: 1, paddingHorizontal: 16, paddingVertical: 8 },
  restWrap: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
    gap: 8,
  },
  rest: { flexDirection: "row", alignItems: "center", gap: 10 },
  restButton: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.2)",
  },
  inputBar: {
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 10,
    paddingBottom: 10,
    paddingTop: 4,
  },
  grabberZone: { alignItems: "center", paddingTop: 6, paddingBottom: 6 },
  grabber: { width: 36, height: 5, borderRadius: 3 },
  input: {
    flex: 1,
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 16,
  },
  send: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
});

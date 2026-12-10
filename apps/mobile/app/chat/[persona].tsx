/**
 * A conversation with a guide.
 *
 * Composition (docs/design-system.md, Guides: "someone who knows my week"):
 * the guide's words sit on the page like a letter, not in a bubble; yours sit
 * to the right on a quiet surface. The opening line is in the serif. What the
 * guide did in the app shows as a plain line with its Undo. The guide's colour
 * appears once, as the dot by their name; nothing else is tinted by it.
 */

import { reportGuideReply } from "../../lib/report";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FlatList, Pressable, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack, useLocalSearchParams } from "expo-router";
import { useAuth } from "../../lib/auth";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, { FadeIn, LinearTransition } from "react-native-reanimated";
import { GUIDES, getGreeting, getIntroduction, resolveGuideId, DEFAULT_GUIDE } from "@kinextion/ai-core";
import { createSentenceSplitter } from "@kinextion/shared";
import * as SecureStore from "expo-secure-store";

import { ChatError, streamChat, type ChatAction, type ChatTurn } from "../../lib/api";
import { useApi } from "../../hooks/useApi";
import { useAppState } from "../../lib/store";
import { KeyboardSpace } from "../../components/KeyboardSpace";
import { Divider, TextLink, Txt, TypingDots } from "../../components/ui";
import { ConnectOffer } from "../../components/ConnectOffer";
import { VoiceDock, type VoiceState } from "../../components/VoiceDock";
import { hasMet, markMet } from "../../lib/guides-met";
import { createSpeaker, useListener, voiceSupported, type Speaker } from "../../lib/voice";
import { color, guideColor, radius, space, type } from "../../theme";
import { markActivityLogged } from "../../lib/activity";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  /** Set when the turn failed — renders as a retryable error bubble. */
  error?: boolean;
  /** What the guide did in the app during this reply. */
  actions?: ShownAction[];
}

interface ShownAction extends ChatAction {
  id: string;
  undone?: boolean;
}

/** Talking is the default; typing is a tap away and remembered per device. */
type InputMode = "voice" | "type";
const MODE_KEY = "chat.inputMode";
const SPEAK_KEY = "chat.speakAloud";

/** Conversation starters, tuned per guide. */
const OPENERS: Record<string, string[]> = {
  altheo: [
    "Should I train or rest today?",
    "I keep skipping the same workout",
    "Build me a 20-minute session",
  ],
  kairo: [
    "I'm feeling off this week",
    "Why can't I stay consistent?",
    "Something's weighing on me",
  ],
};

export default function ChatScreen() {
  const { getToken } = useAuth();
  const api = useApi();
  const { refresh } = useAppState();
  const { persona, topicId, intro, ask } = useLocalSearchParams<{
    persona: string;
    topicId?: string;
    /** A first message to send straight away, from a 'Start with' line or an observation on Today. */
    ask?: string;
    /** "build": straight from onboarding, to make the first habit by talking. */
    intro?: string;
  }>();
  const guideId = resolveGuideId(persona) ?? DEFAULT_GUIDE;
  const guide = { ...GUIDES[guideId], color: guideColor[guideId] };

  const [messages, setMessages] = useState<Message[]>(() => [
    {
      id: "greeting",
      role: "assistant",
      content:
        intro === "build"
          ? "Welcome. Tell me one thing you'd like to do more of, even something small, and I'll set it up with you. Say it out loud or type it, whichever's easier."
          : getGreeting(guideId),
    },
  ]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  // Server-assigned once the first message lands; threading it back is what
  // lets the guide keep its memory of this conversation across turns.
  const conversationIdRef = useRef<string | null>(null);

  const listRef = useRef<FlatList<Message>>(null);
  const abortRef = useRef<AbortController | null>(null);

  // ── Voice ──────────────────────────────────────────────────────────────
  const [mode, setMode] = useState<InputMode>(voiceSupported ? "voice" : "type");
  const [speakAloud, setSpeakAloud] = useState(true);
  const [speaking, setSpeaking] = useState(false);
  const [premium, setPremium] = useState(false);
  // The phone's recogniser, or (in Expo Go) the API listening for it.
  const [canListen, setCanListen] = useState(voiceSupported);
  // Set once the saved mode and the API's voice setup are both known.
  const [voiceReady, setVoiceReady] = useState(false);
  const speakerRef = useRef<Speaker | null>(null);
  // Once they've tapped to talk, the conversation is hands-free: after the
  // guide finishes speaking, it listens again.
  const handsFree = useRef(false);
  const sendRef = useRef<(text: string, spoken?: boolean) => void>(() => {});

  const listener = useListener({ onFinal: (text) => sendRef.current(text, true), getToken });

  useEffect(() => {
    void (async () => {
      let saved: string | null = null;
      let canHear = voiceSupported;
      try {
        const [m, s, met] = await Promise.all([SecureStore.getItemAsync(MODE_KEY), SecureStore.getItemAsync(SPEAK_KEY), hasMet(guideId)]);
        saved = m;
        if (s === "off") setSpeakAloud(false);
        // The first time they open this guide, the guide says hi and who they are.
        // Set before voiceReady, so a voice greeting says the introduction too.
        if (!met) {
          setMessages((ms) =>
            ms.length === 1 && ms[0].id === "greeting"
              ? [{ ...ms[0], content: intro === "build" ? `Hi, I'm ${guide.name}, one of your two guides. ${ms[0].content}` : getIntroduction(guideId) }]
              : ms
          );
          markMet(guideId);
        }
      } catch {
        // first run, or storage unavailable: keep the defaults
      }
      try {
        const v = await api.getVoice();
        setPremium(v.premium);
        canHear = canHear || Boolean(v.listening);
      } catch {
        // offline: whatever this build can do on its own
      }
      setCanListen(canHear);
      // Talking is the default wherever listening works; typing only when they chose it.
      setMode(canHear && saved !== "type" ? "voice" : "type");
      setVoiceReady(true);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const remember = (key: string, value: string) => void SecureStore.setItemAsync(key, value).catch(() => {});

  const stopVoice = useCallback(() => {
    handsFree.current = false;
    speakerRef.current?.stop();
    speakerRef.current = null;
    listener.cancel();
  }, [listener]);

  // Cancel any in-flight request if the screen goes away, so we stop paying
  // for tokens the user will never see — and stop talking and listening.
  useEffect(
    () => () => {
      abortRef.current?.abort();
      speakerRef.current?.stop();
      listener.cancel();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const scrollToEnd = useCallback(() => {
    requestAnimationFrame(() => listRef.current?.scrollToEnd({ animated: true }));
  }, []);

  const send = useCallback(
    async (text: string, spoken = false) => {
      const trimmed = text.trim();
      if (!trimmed || sending) return;

      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

      const userMsg: Message = {
        id: `u-${Date.now()}`,
        role: "user",
        content: trimmed,
      };
      const replyId = `a-${Date.now()}`;

      // Build the API payload from what's on screen, minus the local greeting
      // (the model wrote it, but it was never part of a real exchange) and any
      // failed turns.
      const history: ChatTurn[] = messages
        .filter((m) => m.id !== "greeting" && !m.error && m.content.trim())
        .map((m) => ({ role: m.role, content: m.content }));

      setMessages((prev) => [...prev, userMsg, { id: replyId, role: "assistant", content: "" }]);
      setInput("");
      setSending(true);
      scrollToEnd();

      const controller = new AbortController();
      abortRef.current = controller;
      // Once the guide has changed something, Today should show it.
      let acted = false;

      // In voice mode the reply is spoken sentence by sentence as it streams.
      speakerRef.current?.stop();
      const aloud = mode === "voice" && speakAloud;
      const splitter = createSentenceSplitter();
      let heard = 0;
      const speaker = aloud
        ? createSpeaker({
            persona: guideId,
            premium,
            getToken,
            onSpeaking: setSpeaking,
            onIdle: () => {
              if (speakerRef.current === speaker) speakerRef.current = null;
              if (handsFree.current) void listener.start();
            },
          })
        : null;
      speakerRef.current = speaker;

      const settle = (content: string, error = false) =>
        setMessages((prev) => prev.map((m) => (m.id === replyId ? { ...m, content, error } : m)));

      try {
        const result = await streamChat({
          guide: guideId,
          messages: [...history, { role: "user", content: trimmed }],
          signal: controller.signal,
          token: await getToken(),
          conversationId: conversationIdRef.current,
          topicId,
          voice: spoken || mode === "voice",
          onDelta: (full) => {
            setMessages((prev) =>
              prev.map((m) => (m.id === replyId ? { ...m, content: full } : m))
            );
            if (speaker) {
              splitter.push(full.slice(heard)).forEach((s) => speaker.say(s));
              heard = full.length;
            }
          },
          onAction: (action) => {
            if (action.kind === "workout_logged") void markActivityLogged();
            acted = true;
            void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            setMessages((prev) =>
              prev.map((m) =>
                m.id === replyId
                  ? {
                      ...m,
                      actions: [
                        ...(m.actions ?? []),
                        { ...action, id: `${replyId}-${m.actions?.length ?? 0}` },
                      ],
                    }
                  : m
              )
            );
          },
        });
        conversationIdRef.current = result.conversationId;
        if (speaker) {
          splitter.flush().forEach((s) => speaker.say(s));
          speaker.end();
        } else if (handsFree.current && mode === "voice") {
          void listener.start();
        }
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch (err) {
        speaker?.stop();
        if (controller.signal.aborted) {
          // Stopped by the user: keep whatever streamed, drop an empty bubble.
          setMessages((prev) => prev.filter((m) => m.id !== replyId || m.content.trim()));
          return;
        }
        const message = err instanceof ChatError ? err.message : "Something went wrong. Try again.";
        settle(message, true);
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      } finally {
        if (abortRef.current === controller) abortRef.current = null;
        setSending(false);
        scrollToEnd();
        if (acted) void refresh();
      }
    },
    [guideId, messages, scrollToEnd, sending, getToken, refresh, mode, speakAloud, premium, listener]
  );
  sendRef.current = (text, spoken) => void send(text, spoken);

  const voiceState: VoiceState =
    listener.state === "listening"
      ? "listening"
      : speaking
        ? "speaking"
        : sending || listener.state === "transcribing"
          ? "thinking"
          : "idle";

  /**
   * Opening a guide in voice mode starts the conversation like a call: the
   * greeting is said out loud, then it listens. Only on a fresh chat; a
   * conversation already under way waits for a tap.
   */
  const opened = useRef(false);

  // Arriving with a question: it's said for them, and the guide answers it.
  const asked = useRef(false);
  useEffect(() => {
    if (!voiceReady || !ask || asked.current) return;
    asked.current = true;
    opened.current = true;
    handsFree.current = mode === "voice";
    void send(ask);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voiceReady]);

  useEffect(() => {
    if (!voiceReady || mode !== "voice" || opened.current) return;
    opened.current = true;
    const greeting = messages.length === 1 ? messages.find((m) => m.id === "greeting")?.content : undefined;
    if (!greeting) return;
    handsFree.current = true;
    if (!speakAloud) {
      void listener.start();
      return;
    }
    const speaker = createSpeaker({
      persona: guideId,
      premium,
      getToken,
      onSpeaking: setSpeaking,
      onIdle: () => {
        if (speakerRef.current === speaker) speakerRef.current = null;
        if (handsFree.current) void listener.start();
      },
    });
    speakerRef.current = speaker;
    const splitter = createSentenceSplitter();
    [...splitter.push(greeting), ...splitter.flush()].forEach((s) => speaker.say(s));
    speaker.end();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voiceReady, mode]);

  /** The orb: talk, finish talking, or cut in on the guide. */
  const onOrb = useCallback(() => {
    listener.clearError();
    if (voiceState === "listening") return listener.stop();
    if (voiceState === "speaking") {
      speakerRef.current?.stop();
      speakerRef.current = null;
    }
    if (voiceState === "thinking") return;
    handsFree.current = true;
    void listener.start();
  }, [listener, voiceState]);

  const switchMode = (next: InputMode) => {
    stopVoice();
    setMode(next);
    remember(MODE_KEY, next);
  };

  /** Undo one card. The message stays; the card shows it was undone. */
  const undo = useCallback(
    async (messageId: string, action: ShownAction) => {
      if (!action.undo || action.undone) return;
      const mark = (undone: boolean) =>
        setMessages((prev) =>
          prev.map((m) =>
            m.id === messageId
              ? { ...m, actions: m.actions?.map((a) => (a.id === action.id ? { ...a, undone } : a)) }
              : m
          )
        );
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      mark(true);
      try {
        await api.undoChatAction(action.undo);
        void refresh();
      } catch {
        mark(false);
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      }
    },
    [api, refresh]
  );

  /** Drop the failed exchange and replay the user's last message. */
  const retry = useCallback(() => {
    const lastUser = [...messages].reverse().find((m) => m.role === "user");
    if (!lastUser) return;
    setMessages((prev) => {
      const idx = prev.findIndex((m) => m.id === lastUser.id);
      return idx === -1 ? prev : prev.slice(0, idx);
    });
    void send(lastUser.content);
  }, [messages, send]);

  const showOpeners = messages.length === 1 && !sending;
  const openers = useMemo(() => OPENERS[guideId] ?? [], [guideId]);

  const status =
    voiceState === "listening" ? "Listening" : voiceState === "speaking" ? "Speaking" : sending ? "Thinking" : guide.role;

  return (
    <>
      <Stack.Screen
        options={{
          headerStyle: { backgroundColor: color.bg },
          headerShadowVisible: false,
          headerTintColor: color.text,
          headerTitle: () => (
            <View style={{ alignItems: "center" }} accessible accessibilityLabel={`${guide.name}, ${status}`}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: guide.color }} />
                <Txt variant="bodyStrong">{guide.name}</Txt>
              </View>
              <Txt variant="small" c={color.textMuted} style={{ fontSize: 12, lineHeight: 15 }}>
                {status}
              </Txt>
            </View>
          ),
        }}
      />
      <SafeAreaView edges={["bottom"]} style={{ flex: 1, backgroundColor: color.bg }}>
        <KeyboardSpace>
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(m) => m.id}
            contentContainerStyle={{ paddingHorizontal: space.gutter, paddingTop: space.xl, paddingBottom: space.lg }}
            onContentSizeChange={scrollToEnd}
            keyboardDismissMode="interactive"
            renderItem={({ item, index }) => (
              <MessageView
                message={item}
                opening={item.id === "greeting"}
                streaming={sending && index === messages.length - 1 && !item.content}
                onRetry={item.error ? retry : undefined}
                onUndo={(a) => undo(item.id, a)}
                onReport={
                  item.role === "assistant" && item.content && !item.error
                    ? () => void reportGuideReply((reason) => api.reportGuideReply({ persona: guideId, reply: item.content, reason }))
                    : undefined
                }
              />
            )}
            ListFooterComponent={
              showOpeners && openers.length > 0 ? (
                <Animated.View entering={FadeIn.duration(400).delay(200)} style={{ marginTop: space.xxl }}>
                  <Txt variant="label" c={color.textMuted} style={{ marginBottom: space.sm }}>
                    Or start with
                  </Txt>
                  <Divider />
                  {openers.map((o) => (
                    <View key={o}>
                      <Pressable
                        onPress={() => void send(o)}
                        accessibilityRole="button"
                        style={({ pressed }) => [{ paddingVertical: space.md, minHeight: 48, justifyContent: "center" }, pressed && { opacity: 0.55 }]}
                      >
                        <Txt variant="body" c={color.textMuted}>
                          {o}
                        </Txt>
                      </Pressable>
                      <Divider />
                    </View>
                  ))}
                </Animated.View>
              ) : undefined
            }
          />

          {mode === "voice" ? (
            <VoiceDock
              state={voiceState}
              partial={listener.partial}
              volume={listener.volume}
              accent={guide.color}
              speakAloud={speakAloud}
              error={listener.error}
              onOrb={onOrb}
              onKeyboard={() => switchMode("type")}
              onToggleSpeech={() => {
                const next = !speakAloud;
                if (!next) speakerRef.current?.stop();
                setSpeakAloud(next);
                remember(SPEAK_KEY, next ? "on" : "off");
              }}
            />
          ) : (
            <Composer
              value={input}
              onChange={setInput}
              onSend={() => send(input)}
              onStop={() => abortRef.current?.abort()}
              onVoice={canListen ? () => switchMode("voice") : undefined}
              sending={sending}
              placeholder={guideId === "altheo" ? "Ask about training, sleep, or today's plan" : "Say what's actually on your mind"}
            />
          )}
        </KeyboardSpace>
      </SafeAreaView>
    </>
  );
}

// ─── Messages ─────────────────────────────────────────────────────────────────
/**
 * Guides sometimes answer in light markdown. Show **bold** as bold and
 * "- item" as a bullet rather than printing the symbols.
 */
function renderInline(text: string) {
  const lines = text.replace(/^\s*[-*]\s+/gm, "• ");
  return lines.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") && part.length > 4 ? (
      <Txt key={i} variant="bodyStrong" style={{ fontSize: 17, lineHeight: 26 }}>
        {part.slice(2, -2)}
      </Txt>
    ) : (
      part
    )
  );
}

function MessageView({
  message,
  opening,
  streaming,
  onRetry,
  onUndo,
  onReport,
}: {
  message: Message;
  /** The greeting: set in the serif, like the first line of a letter. */
  opening: boolean;
  streaming: boolean;
  onRetry?: () => void;
  onUndo: (action: ShownAction) => void;
  /** Press and hold a reply to report it. */
  onReport?: () => void;
}) {
  if (message.role === "user") {
    return (
      <Animated.View
        entering={FadeIn.duration(200)}
        layout={LinearTransition.duration(200)}
        style={{ alignSelf: "flex-end", maxWidth: "84%", marginBottom: space.xl }}
      >
        <View style={{ backgroundColor: color.surfaceAlt, borderRadius: radius.lg, paddingHorizontal: space.lg, paddingVertical: space.md }}>
          <Txt variant="body">{message.content}</Txt>
        </View>
      </Animated.View>
    );
  }

  return (
    <Animated.View entering={FadeIn.duration(320)} layout={LinearTransition.duration(200)} style={{ marginBottom: space.xxl }}>
      {message.error ? (
        <Txt variant="label" c={color.red} style={{ marginBottom: space.xs }}>
          Couldn&apos;t send
        </Txt>
      ) : null}

      {streaming ? (
        <View style={{ paddingVertical: space.sm }}>
          <TypingDots accent={color.textMuted} />
        </View>
      ) : opening ? (
        <Txt variant="title" style={{ fontSize: 24, lineHeight: 31 }}>
          {message.content}
        </Txt>
      ) : (
        <Pressable
          onLongPress={onReport}
          delayLongPress={400}
          disabled={!onReport}
          accessibilityHint={onReport ? "Press and hold to report this reply" : undefined}
          accessibilityActions={onReport ? [{ name: "report", label: "Report this reply" }] : undefined}
          onAccessibilityAction={(e) => e.nativeEvent.actionName === "report" && onReport?.()}
        >
          <Txt variant="body" c={message.error ? color.textMuted : color.text} style={{ fontSize: 17, lineHeight: 26 }}>
            {renderInline(message.content)}
          </Txt>
        </Pressable>
      )}

      {message.actions?.length ? (
        <View style={{ marginTop: space.lg }}>
          {message.actions.map((a) => (
            <ActionLine key={a.id} action={a} onUndo={() => onUndo(a)} />
          ))}
        </View>
      ) : null}

      {onRetry ? (
        <View style={{ alignSelf: "flex-start", marginTop: space.sm }}>
          <TextLink label="Try again" onPress={onRetry} />
        </View>
      ) : null}
    </Animated.View>
  );
}

// ─── What the guide did ───────────────────────────────────────────────────────
/**
 * "Added: Push-ups" — what the guide just did in the app, with its Undo. A
 * line on the page with a hairline above: a record, not a card. Green tick,
 * because green means done.
 */
function ActionLine({ action, onUndo }: { action: ShownAction; onUndo: () => void }) {
  if (action.kind === "connect_offer" && action.connectTopic) {
    return <ConnectOffer topicId={action.connectTopic} reason={action.detail} />;
  }
  return (
    <Animated.View entering={FadeIn.duration(240)}>
      <Divider />
      <View
        style={{ flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.md, opacity: action.undone ? 0.6 : 1 }}
        accessible
        accessibilityLabel={`${action.title}${action.detail ? `. ${action.detail}` : ""}${action.undone ? ". Undone" : ""}`}
      >
        <Ionicons name={action.undone ? "arrow-undo-outline" : "checkmark"} size={18} color={action.undone ? color.textFaint : color.green} />
        <View style={{ flex: 1 }}>
          <Txt variant="bodyStrong" c={action.undone ? color.textMuted : color.text} style={{ textDecorationLine: action.undone ? "line-through" : "none" }}>
            {action.title}
          </Txt>
          {action.detail && !action.undone ? (
            <Txt variant="small" c={color.textMuted} style={{ marginTop: 2 }}>
              {action.detail}
            </Txt>
          ) : null}
        </View>
        {action.undo && !action.undone ? (
          <TextLink label="Undo" onPress={onUndo} />
        ) : action.undone ? (
          <Txt variant="small" c={color.textMuted}>
            Undone
          </Txt>
        ) : null}
      </View>
    </Animated.View>
  );
}

// ─── Composer ─────────────────────────────────────────────────────────────────
function Composer({
  value,
  onChange,
  onSend,
  onStop,
  onVoice,
  sending,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  onSend: () => void;
  onStop: () => void;
  /** Switch back to talking. */
  onVoice?: () => void;
  sending: boolean;
  placeholder: string;
}) {
  const canSend = value.trim().length > 0 && !sending;

  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "flex-end",
        gap: space.sm,
        paddingHorizontal: space.lg,
        paddingVertical: space.md,
        borderTopWidth: 1,
        borderTopColor: color.border,
        backgroundColor: color.bg,
      }}
    >
      {onVoice ? (
        <Pressable
          onPress={onVoice}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Talk instead"
          style={({ pressed }) => [{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }, pressed && { opacity: 0.5 }]}
        >
          <Ionicons name="mic-outline" size={22} color={color.textMuted} />
        </Pressable>
      ) : null}
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={color.textFaint}
        multiline
        maxLength={2000}
        editable={!sending}
        selectionColor={color.text}
        accessibilityLabel="Message"
        style={[
          type.body,
          {
            flex: 1,
            backgroundColor: color.surface,
            borderRadius: radius.xl,
            paddingHorizontal: space.lg,
            paddingTop: 11,
            paddingBottom: 11,
            color: color.text,
            maxHeight: 120,
          },
        ]}
      />
      <Pressable
        onPress={() => {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          sending ? onStop() : onSend();
        }}
        disabled={!canSend && !sending}
        accessibilityRole="button"
        accessibilityLabel={sending ? "Stop" : "Send"}
        style={({ pressed }) => [
          {
            width: 44,
            height: 44,
            borderRadius: 22,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: canSend ? color.ink : color.surfaceAlt,
          },
          pressed && { opacity: 0.7 },
        ]}
      >
        <Ionicons name={sending ? "stop" : "arrow-up"} size={20} color={canSend ? color.onInk : sending ? color.text : color.textFaint} />
      </Pressable>
    </View>
  );
}

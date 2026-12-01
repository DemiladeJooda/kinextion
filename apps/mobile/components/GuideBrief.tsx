/**
 * The first thing on Today: one of your guides, with one thing for today.
 *
 * It's the daily recommendation (generated and stored server-side, with real
 * outcomes written back, see MicroRecommendation's history), but said by the
 * guide it belongs to, next to your own face. Body things come from Althea,
 * mind and mood from Kairo. It opens the day with something useful and
 * personal instead of a count of what's left, and it's one tap from a
 * conversation about it.
 *
 * Choosing between two is still offered first (Possibilities, in Zoe
 * Chance's 4Ps): picking feels like your decision, and the pick teaches it.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, { FadeIn } from "react-native-reanimated";
import { GUIDES, type GuideId } from "@kinextion/ai-core";

import { useApi } from "../hooks/useApi";
import type { RemoteRecommendation } from "../services";
import { Divider, TextLink, Txt, TypingDots } from "./ui";
import { Together, type Me } from "./Presence";
import { categoryColor, color, font, guideColor, space, type Category } from "../theme";

type Phase = "loading" | "ready" | "error";

/** Whose advice this is. */
export function guideFor(category: string | undefined): GuideId {
  return category === "physical" ? "altheo" : "kairo";
}

/** Opens a guide with a first message already said. */
export function askHref(guide: GuideId, question: string): string {
  return `/chat/${guide}?ask=${encodeURIComponent(question)}`;
}

export function GuideBrief({ me }: { me: Me }) {
  const api = useApi();
  const router = useRouter();
  const [rec, setRec] = useState<RemoteRecommendation | null>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const requestId = useRef(0);

  const load = useCallback(
    async (options: { refresh?: boolean } = {}) => {
      const id = ++requestId.current;
      if (!options.refresh) setPhase("loading");
      setBusy(true);
      try {
        const result = await api.requestRecommendation(options);
        if (id !== requestId.current) return;
        setRec(result.recommendation);
        setPhase("ready");
      } catch (err) {
        if (id !== requestId.current) return;
        setErrorMsg(err instanceof Error ? err.message : "Couldn't load today's note.");
        setPhase("error");
      } finally {
        if (id === requestId.current) setBusy(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  useEffect(() => {
    void load();
  }, [load]);

  const respond = async () => {
    if (!rec || busy) return;
    const previous = rec;
    setRec({ ...rec, acted: true });
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    try {
      await api.sendRecommendationFeedback(previous.id, "acted");
    } catch {
      setRec(previous);
      setErrorMsg("That didn't save. Tap again?");
    }
  };

  const choose = async (option: "primary" | "alternative") => {
    if (!rec || busy) return;
    const previous = rec;
    const now = new Date().toISOString();
    setRec(
      option === "alternative" && previous.alternative
        ? {
            ...previous,
            content: previous.alternative,
            category: previous.alternativeCategory ?? previous.category,
            context: previous.alternativeContext ?? null,
            alternative: previous.content,
            alternativeCategory: previous.category,
            alternativeContext: previous.context,
            chosenAt: now,
          }
        : { ...previous, chosenAt: now }
    );
    void Haptics.selectionAsync();
    try {
      setRec(await api.chooseRecommendation(previous.id, option));
    } catch {
      setRec(previous);
      setErrorMsg("That didn't save. Tap again?");
    }
  };

  const guide = guideFor(rec?.category);
  const accent = guideColor[guide];
  const name = GUIDES[guide].name;
  const choosing = Boolean(rec?.alternative && !rec?.chosenAt);
  const done = rec?.acted ?? false;

  return (
    <View style={{ gap: space.md }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
        <Together id={guide} portrait={me.portrait} name={me.firstName} size={30} />
        <Txt variant="small" c={color.textMuted} style={{ flex: 1 }}>
          {phase === "loading" ? `${name} is reading your day` : `${name}, for today`}
        </Txt>
      </View>

      <View style={{ borderLeftWidth: 2, borderLeftColor: accent, paddingLeft: space.lg, gap: space.sm }}>
        {phase === "loading" ? (
          <View style={{ paddingVertical: space.md }}>
            <TypingDots accent={accent} />
          </View>
        ) : phase === "error" || !rec ? (
          <View style={{ gap: space.sm }}>
            <Txt variant="body" c={color.textMuted}>
              {errorMsg || "Couldn't load today's note."}
            </Txt>
            <TextLink label="Try again" onPress={() => void load()} />
          </View>
        ) : choosing ? (
          <Animated.View entering={FadeIn.duration(300)}>
            <Txt variant="body" c={color.textMuted}>
              Two small things for today. Which sounds easier?
            </Txt>
            <View style={{ marginTop: space.sm }}>
              {(
                [
                  ["primary", rec.content, rec.context, rec.category],
                  ["alternative", rec.alternative ?? "", rec.alternativeContext ?? null, rec.alternativeCategory ?? rec.category],
                ] as const
              ).map(([option, content, why, category], i) => (
                <View key={option}>
                  {i > 0 ? <Divider /> : null}
                  <Pressable
                    onPress={() => void choose(option)}
                    disabled={busy}
                    accessibilityRole="button"
                    accessibilityLabel={`Pick: ${content}`}
                    style={({ pressed }) => [{ flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.md }, pressed && { opacity: 0.55 }]}
                  >
                    <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: categoryColor[category as Category] ?? accent }} />
                    <View style={{ flex: 1 }}>
                      <Txt variant="bodyStrong">{content}</Txt>
                      {why ? (
                        <Txt variant="small" c={color.textMuted}>
                          {why}
                        </Txt>
                      ) : null}
                    </View>
                    <Ionicons name="chevron-forward" size={16} color={color.textFaint} />
                  </Pressable>
                </View>
              ))}
            </View>
          </Animated.View>
        ) : (
          <Animated.View entering={FadeIn.duration(300)} style={{ gap: space.sm }}>
            <Txt
              style={[
                { fontFamily: font.serif, fontSize: 21, lineHeight: 28, color: color.text },
                done ? { color: color.textMuted } : null,
              ]}
            >
              {rec.content}
            </Txt>
            {rec.context ? (
              <Txt variant="small" c={color.textMuted}>
                {rec.context}
              </Txt>
            ) : null}
            {done ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs, marginTop: space.xs }}>
                <Ionicons name="checkmark-circle" size={16} color={color.green} />
                <Txt variant="small" c={color.green}>
                  Done. {name} will remember that this one worked.
                </Txt>
              </View>
            ) : (
              <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: space.xl, rowGap: space.sm, marginTop: space.xs }}>
                <TextLink label="I did it" onPress={() => void respond()} />
                <TextLink
                  label={`Talk it over with ${name}`}
                  muted
                  onPress={() => router.push(askHref(guide, `About today's suggestion, "${rec.content}". Can we talk it through?`) as never)}
                />
                <TextLink
                  label="Something else"
                  muted
                  onPress={() => {
                    void Haptics.selectionAsync();
                    void load({ refresh: true });
                  }}
                />
              </View>
            )}
            {errorMsg && phase === "ready" ? (
              <Txt variant="small" c={color.red}>
                {errorMsg}
              </Txt>
            ) : null}
          </Animated.View>
        )}
      </View>
    </View>
  );
}

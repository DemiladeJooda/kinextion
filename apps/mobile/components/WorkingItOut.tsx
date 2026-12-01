/**
 * "Working it out" on the Today screen.
 *
 * The guides open these in conversation: a back that aches after work, waking
 * at 3am. The app's part is the follow-through a chat window can't do — on
 * the check-back day it asks one question, "better, same or worse?", right
 * where the person already is, and the answer is waiting for the guide next
 * time they talk.
 */

import { useCallback, useState } from "react";
import { View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import Animated, { FadeIn } from "react-native-reanimated";
import { GUIDES } from "@kinextion/ai-core";

import { Button, Label, Row, TextLink, Txt } from "./ui";
import { useApi } from "../hooks/useApi";
import type { InvestigationAnswer, RemoteInvestigation } from "../services";
import { color, space } from "../theme";

/** Active investigations, refreshed whenever the screen comes into focus. */
export function useInvestigations() {
  const api = useApi();
  const [items, setItems] = useState<RemoteInvestigation[]>([]);

  useFocusEffect(
    useCallback(() => {
      api
        .listInvestigations()
        .then(setItems)
        .catch(() => {});
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])
  );

  const replace = (next: RemoteInvestigation) =>
    setItems((list) => list.map((i) => (i.id === next.id ? next : i)));

  return { items, replace };
}

const ANSWERS: { answer: InvestigationAnswer; label: string }[] = [
  { answer: "better", label: "Better" },
  { answer: "same", label: "Same" },
  { answer: "worse", label: "Worse" },
];

function guideName(id: RemoteInvestigation["guide"]): string {
  return GUIDES[id].name;
}

/** What happens next, said plainly. No AI call: the guide picks it up later. */
function afterAnswer(answer: InvestigationAnswer, guide: string): string {
  if (answer === "better") return `Good. Keep it going. ${guide} will pick it up from here next time you talk.`;
  if (answer === "same") return `Then it probably isn't the main thing. ${guide} can help you try the next most likely one.`;
  return `Stop that one. Talk it through with ${guide} before trying anything else.`;
}

/** The check-back question. One per day, the oldest due first. */
export function CheckBack({
  investigation,
  onAnswered,
}: {
  investigation: RemoteInvestigation;
  onAnswered: (next: RemoteInvestigation) => void;
}) {
  const api = useApi();
  const router = useRouter();
  const [sending, setSending] = useState<InvestigationAnswer | null>(null);
  const [answered, setAnswered] = useState<InvestigationAnswer | null>(null);
  const [failed, setFailed] = useState(false);
  const guide = guideName(investigation.guide);

  const answer = async (a: InvestigationAnswer) => {
    setSending(a);
    setFailed(false);
    try {
      const next = await api.checkInInvestigation(investigation.id, a);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setAnswered(a);
      // Let the reply be read before the block changes shape.
      setTimeout(() => onAnswered(next), 4000);
    } catch {
      setFailed(true);
    } finally {
      setSending(null);
    }
  };

  return (
    <View style={{ gap: space.md }}>
      <Label>Working it out with {guide}</Label>
      <Txt variant="title">{investigation.concern}</Txt>
      {investigation.experiment ? (
        <Txt variant="body" c={color.textMuted}>
          You&apos;ve been trying: {investigation.experiment.charAt(0).toLowerCase() + investigation.experiment.slice(1)}.
          How has it been?
        </Txt>
      ) : null}

      {answered ? (
        <Animated.View entering={FadeIn.duration(240)} style={{ gap: space.sm }}>
          <Txt variant="body">{afterAnswer(answered, guide)}</Txt>
          {answered !== "better" ? (
            <TextLink label={`Talk it through with ${guide}`} onPress={() => router.push(`/chat/${investigation.guide}` as never)} />
          ) : null}
        </Animated.View>
      ) : (
        <View style={{ flexDirection: "row", gap: space.sm }}>
          {ANSWERS.map((a) => (
            <Button
              key={a.answer}
              label={a.label}
              variant="secondary"
              loading={sending === a.answer}
              disabled={sending !== null}
              onPress={() => void answer(a.answer)}
              style={{ flex: 1, paddingHorizontal: space.sm }}
            />
          ))}
        </View>
      )}

      {failed ? (
        <Txt variant="small" c={color.red}>
          That didn&apos;t save. Try again in a moment.
        </Txt>
      ) : null}
    </View>
  );
}

function shortDay(key: string): string {
  return new Date(`${key}T12:00:00Z`).toLocaleDateString(undefined, { weekday: "long", timeZone: "UTC" });
}

/** An investigation in progress, as one quiet row that opens the guide. */
export function OngoingRow({ investigation }: { investigation: RemoteInvestigation }) {
  const router = useRouter();
  const detail = investigation.experiment
    ? `Trying: ${investigation.experiment}${investigation.checkBackOn ? ` · check in ${shortDay(investigation.checkBackOn)}` : ""}`
    : `With ${guideName(investigation.guide)} · still looking`;
  return (
    <Row
      title={investigation.concern}
      detail={detail}
      onPress={() => router.push(`/chat/${investigation.guide}` as never)}
      accessibilityLabel={`${investigation.concern}. ${detail}. Opens ${guideName(investigation.guide)}.`}
    />
  );
}

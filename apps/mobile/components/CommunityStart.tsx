/**
 * Community, before there is one.
 *
 * A new person used to land on "No community yet" and nothing to do. The
 * backend has always let you found a community and invite people to it; the
 * phone just never showed it. This is that: what a week in a community is
 * like, the communities you're founding and how close each is to real, and
 * the two ways in: start one, or use an invite someone sent you.
 *
 * Teal throughout, the community colour. Rows, not cards (design system v2).
 */

import { useEffect, useRef, useState } from "react";
import { Share, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import {
  FOUNDING_QUORUM,
  INVITE_TTL_DAYS,
  MIN_RESPONSE_SECONDS,
  type CommunityDetail,
  type InvitePreview,
} from "@kinextion/shared";

import { Button, Divider, Field, Notice, Txt } from "./ui";
import { useApi } from "../hooks/useApi";
import { color, font, space, tint } from "../theme";

const ACCENT = color.teal;

/** The four beats of every community's week, in the viewer's own words of time. */
const WEEK = [
  { when: "Wednesday", what: "1. Suggest a topic", detail: "Tell Kairo, your guide, what you'd like the group to talk about. It's anonymous." },
  { when: "Friday evening", what: "2. Vote on the question", detail: "Kairo turns everyone's ideas into four questions. The group votes, and one wins." },
  {
    when: "Monday",
    what: "3. Record your answer",
    detail: `Answer the question on video or audio, at least ${Math.round(MIN_RESPONSE_SECONDS / 60)} minutes. Once you post, everyone else's answers unlock.`,
  },
  { when: "Sunday night", what: "4. See the results", detail: "Answers close and you see where the group landed. On Wednesday, it starts again." },
];

export function WeekExplainer() {
  return (
    <View accessible accessibilityLabel={`How a week works. ${WEEK.map((w) => `${w.when}: ${w.what}. ${w.detail}`).join(" ")}`}>
      {WEEK.map((w, i) => {
        const last = i === WEEK.length - 1;
        return (
          <Animated.View key={w.when} entering={FadeInDown.delay(i * 110).duration(420)} style={{ flexDirection: "row", gap: space.lg }}>
            <View style={{ width: 14, alignItems: "center" }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, marginTop: 7, backgroundColor: tint(ACCENT, 0.5 + i * 0.15) }} />
              {last ? null : <View style={{ flex: 1, width: 1, marginVertical: space.xs, backgroundColor: tint(ACCENT, 0.3) }} />}
            </View>
            <View style={{ flex: 1, paddingBottom: last ? 0 : space.lg }}>
              <Txt variant="small" c={color.textFaint}>
                {w.when}
              </Txt>
              <Txt variant="bodyStrong" style={{ marginTop: 2 }}>
                {w.what}
              </Txt>
              <Txt variant="small" c={color.textMuted} style={{ marginTop: 2 }}>
                {w.detail}
              </Txt>
            </View>
          </Animated.View>
        );
      })}
    </View>
  );
}

/** Six dots, one per founder needed: the plainest way to say "nearly there". */
function FounderDots({ have }: { have: number }) {
  return (
    <View style={{ flexDirection: "row", gap: 6 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {Array.from({ length: FOUNDING_QUORUM }, (_, i) => (
        <View
          key={i}
          style={{
            width: 10,
            height: 10,
            borderRadius: 5,
            backgroundColor: i < have ? ACCENT : "transparent",
            borderWidth: 1,
            borderColor: i < have ? ACCENT : color.borderStrong,
          }}
        />
      ))}
    </View>
  );
}

function inviteMessage(name: string, token: string) {
  return (
    `I'm starting a small community on Kinextion called "${name}". It only becomes real once ${FOUNDING_QUORUM} of us join. Want to be one?\n\n` +
    `Open this on your phone: kinextion://invite/${token}\n` +
    `Or paste this code in Community → I have an invite: ${token}\n\n` +
    `It works once and lasts ${INVITE_TTL_DAYS} days.`
  );
}

/** One community you're founding: how many have joined, and a way to ask the next person. */
export function FormingCommunity({ detail, last }: { detail: CommunityDetail; last: boolean }) {
  const api = useApi();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { community } = detail;
  const have = Math.min(FOUNDING_QUORUM, community.memberCount);
  const needed = community.foundersNeeded ?? Math.max(0, FOUNDING_QUORUM - have);

  async function invite() {
    setBusy(true);
    setError(null);
    try {
      const { token } = await api.createInvite(community.id);
      await Share.share({ message: inviteMessage(community.name, token) });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't make an invite. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <View>
      <View style={{ paddingVertical: space.lg, gap: space.md }}>
        <View style={{ flexDirection: "row", alignItems: "flex-start", gap: space.md }}>
          <View style={{ flex: 1 }}>
            <Txt variant="heading" numberOfLines={2}>
              {community.name}
            </Txt>
            {community.description ? (
              <Txt variant="small" c={color.textMuted} numberOfLines={2} style={{ marginTop: 2 }}>
                {community.description}
              </Txt>
            ) : null}
          </View>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }} accessible accessibilityLabel={`${have} of ${FOUNDING_QUORUM} founders. ${needed} more to go.`}>
          <FounderDots have={have} />
          <Txt variant="small" c={color.textMuted}>
            {needed === 0 ? "Ready" : `${needed} more to make it real`}
          </Txt>
        </View>
        <Button label="Invite a founder" icon="paper-plane-outline" variant="secondary" loading={busy} onPress={invite} />
        {error ? <Notice>{error}</Notice> : null}
      </View>
      {last ? null : <Divider />}
    </View>
  );
}

/** Name it, say what it's for, and it exists as a forming community with you as steward. */
export function StartCommunityForm({ onCreated, onCancel }: { onCreated: (d: CommunityDetail) => void; onCancel: () => void }) {
  const api = useApi();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ok = name.trim().length >= 2;

  async function create() {
    setBusy(true);
    setError(null);
    try {
      const d = await api.createCommunity({ name: name.trim(), ...(description.trim() ? { description: description.trim() } : {}) });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onCreated(d);
    } catch (err) {
      setError(err instanceof Error ? err.message : "That didn't work. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Animated.View entering={FadeIn.duration(220)} style={{ gap: space.lg }}>
      <Txt variant="small" c={color.textMuted}>
        Start with people who already know you: friends, a team, a group chat that never quite talks. It becomes real once {FOUNDING_QUORUM} of you have joined.
      </Txt>
      <Field label="What's it called?" value={name} onChangeText={setName} placeholder="Sunday runners, the old flat, Mum's side" maxLength={60} accent={ACCENT} autoFocus />
      <Field
        label="Who's it for? (optional)"
        value={description}
        onChangeText={setDescription}
        placeholder="A line so the people you invite know what this is"
        multiline
        maxLength={280}
        accent={ACCENT}
      />
      {error ? <Notice>{error}</Notice> : null}
      <Button label="Start it" loading={busy} disabled={!ok} onPress={create} />
      <Button label="Not now" variant="ghost" onPress={onCancel} />
    </Animated.View>
  );
}

/** Pull the token out of whatever was pasted: the whole message, the link, or just the code. */
export function inviteTokenFrom(text: string): string | null {
  const link = text.match(/invite\/([A-Za-z0-9_-]{8,})/);
  if (link) return link[1];
  const bare = text.trim().match(/^[A-Za-z0-9_-]{8,}$/);
  return bare ? bare[0] : null;
}

/** Paste an invite, see what it is, then join. Also used by the invite deep link. */
export function JoinWithInvite({ initialToken, onJoined, onCancel }: { initialToken?: string; onJoined: () => void; onCancel?: () => void }) {
  const api = useApi();
  const router = useRouter();
  const [text, setText] = useState(initialToken ?? "");
  const [preview, setPreview] = useState<{ token: string; invite: InvitePreview } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const autoLooked = useRef(false);

  async function look(raw = text) {
    const token = inviteTokenFrom(raw);
    if (!token) {
      setError("That doesn't look like an invite. Paste the whole message or the code in it.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      setPreview({ token, invite: await api.previewInvite(token) });
    } catch {
      // The API says "Invite not found" for used, expired and mistyped alike, on purpose.
      setError("That invite didn't work. It may have been used already, run out, or been copied wrong. Ask for a new one.");
    } finally {
      setBusy(false);
    }
  }

  // Arriving from a link, go straight to what the invite is.
  useEffect(() => {
    if (initialToken && !autoLooked.current) {
      autoLooked.current = true;
      void look(initialToken);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialToken]);

  async function accept() {
    if (!preview) return;
    setBusy(true);
    setError(null);
    try {
      const joined = await api.acceptInvite(preview.token);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      if (joined.community.status === "active") router.push(`/group/${joined.community.id}` as never);
      onJoined();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't join. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (preview) {
    const c = preview.invite.community;
    return (
      <Animated.View entering={FadeIn.duration(220)} style={{ gap: space.lg }}>
        <View>
          <Txt variant="small" c={color.textMuted}>
            {preview.invite.invitedBy ? `${preview.invite.invitedBy} invited you to` : "You're invited to"}
          </Txt>
          <Txt variant="title" style={{ fontFamily: font.serif, marginTop: space.xs }}>
            {c.name}
          </Txt>
          {c.description ? (
            <Txt variant="body" c={color.textMuted} style={{ marginTop: space.sm }}>
              {c.description}
            </Txt>
          ) : null}
        </View>
        {c.status === "forming" ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
            <FounderDots have={Math.min(FOUNDING_QUORUM, c.memberCount)} />
            <Txt variant="small" c={color.textMuted}>
              You'd be founder {Math.min(FOUNDING_QUORUM, c.memberCount + 1)} of {FOUNDING_QUORUM}
            </Txt>
          </View>
        ) : (
          <Txt variant="small" c={color.textMuted}>
            {c.memberCount} people, already meeting each week.
          </Txt>
        )}
        {error ? <Notice>{error}</Notice> : null}
        <Button label="Join" loading={busy} onPress={accept} />
        <Button label="Not this one" variant="ghost" onPress={() => (onCancel ? onCancel() : setPreview(null))} />
      </Animated.View>
    );
  }

  return (
    <Animated.View entering={FadeIn.duration(220)} style={{ gap: space.lg }}>
      <Field label="Paste the invite" value={text} onChangeText={setText} placeholder="The message, the link, or just the code" multiline maxLength={600} accent={ACCENT} autoFocus={!initialToken} />
      {error ? <Notice>{error}</Notice> : null}
      <Button label="Look it up" loading={busy} disabled={text.trim().length < 8} onPress={() => void look()} />
      {onCancel ? <Button label="Not now" variant="ghost" onPress={onCancel} /> : null}
    </Animated.View>
  );
}

/** The two ways in, as quiet rows under the explainer. */
export function WaysIn({ onStart, onJoin }: { onStart: () => void; onJoin: () => void }) {
  return (
    <View style={{ gap: space.md }}>
      <Button label="Start a community" icon="add" onPress={onStart} />
      <Button label="I have an invite" icon="mail-open-outline" variant="secondary" onPress={onJoin} />
      <View style={{ flexDirection: "row", gap: space.sm, alignItems: "flex-start", marginTop: space.xs }}>
        <Ionicons name="lock-closed-outline" size={13} color={color.textFaint} style={{ marginTop: 2 }} />
        <Txt variant="small" c={color.textFaint} style={{ flex: 1 }}>
          Communities are invite-only. Six people who know each other have to say it's real before it exists.
        </Txt>
      </View>
    </View>
  );
}

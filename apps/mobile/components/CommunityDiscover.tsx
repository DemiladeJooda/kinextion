/**
 * What communities made public, browsed like a film app: one answer up top,
 * playing quietly, then a row of covers for each conversation.
 *
 * Public, no-session data (the same /api/discover a signed-out browser gets),
 * so this never shows anything from a room you're not in or a response someone
 * didn't choose to publish. No view counts and no ranking by popularity: the
 * point is the thought, not who's popular.
 */

import { useCallback, useRef, useState } from "react";
import { Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { VideoView, useVideoPlayer } from "expo-video";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useReducedMotion } from "react-native-reanimated";
import * as Crypto from "expo-crypto";

import { useApi } from "../hooks/useApi";
import type { DiscoverRow } from "../services";
import { SectionTitle, Txt } from "./ui";
import { VideoCover } from "./VideoCover";
import { PREVIEW_ROWS, isPreview } from "../lib/discover-preview";
import { color, radius, space } from "../theme";

type Item = DiscoverRow["responses"][number];

const length = (sec: number) => (sec < 60 ? `${Math.round(sec)} sec` : `${Math.round(sec / 60)} min`);
const who = (item: Item) => item.speaker.displayName ?? "A member";

export function CommunityDiscover({ gutter = space.xl }: { gutter?: number }) {
  const api = useApi();
  const router = useRouter();
  const [rows, setRows] = useState<DiscoverRow[]>([]);
  // Stable for the life of the screen, so re-fetching doesn't reshuffle voices
  // mid-browse. Same contract as the public web Discover page.
  const seed = useRef(Crypto.randomUUID());

  useFocusEffect(
    useCallback(() => {
      let here = true;
      api
        .getDiscover(seed.current)
        .then((data) => data.rows.filter((r) => r.responses.length > 0))
        .catch(() => [])
        // Until someone makes an answer public, a labelled preview holds the space.
        .then((real) => here && setRows(real.length ? real : PREVIEW_ROWS));
      return () => {
        here = false;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])
  );

  const top = rows.find((r) => r.responses.some((i) => i.kind === "video")) ?? rows[0];
  if (!top) return null;
  const featured = top.responses.find((i) => i.kind === "video") ?? top.responses[0]!;
  const rest = top.responses.filter((i) => i.id !== featured.id);
  const preview = isPreview(featured.id);
  // Every answer opens the same place: this conversation, one voice at a time.
  const watch = (start: string) => router.push(feedHref(top.topic.topicKey, start) as never);

  return (
    <View style={{ marginHorizontal: -gutter }}>
      <View style={{ paddingHorizontal: gutter }}>
        <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" }}>
          <SectionTitle>Conversations</SectionTitle>
          <Pressable onPress={() => router.push("/discover/conversations" as never)} accessibilityRole="button" accessibilityLabel="Find more conversations" hitSlop={10} style={({ pressed }) => [{ flexDirection: "row", alignItems: "center", gap: 4, marginBottom: space.md }, pressed && { opacity: 0.6 }]}>
            <Txt variant="small" c={color.text}>
              Find more
            </Txt>
            <Ionicons name="chevron-forward" size={14} color={color.text} />
          </Pressable>
        </View>
        <Txt variant="body" c={color.textMuted} style={{ marginTop: -space.sm, marginBottom: space.lg }}>
          {preview ? "A preview of what you'll see once people share their answers." : "What one community talked about this week."}
        </Txt>
        <Featured row={top} item={featured} seed={seed.current} onPress={() => watch(featured.id)} />
      </View>

      {rest.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={112 + space.md} decelerationRate="fast" contentContainerStyle={{ paddingHorizontal: gutter, gap: space.md, paddingTop: space.md }}>
          {rest.map((item) => (
            <Pressable
              key={item.id}
              onPress={() => watch(item.id)}
              accessibilityRole="button"
              accessibilityLabel={`${who(item)}, ${item.kind}, ${length(item.durationSec)}`}
              style={({ pressed }) => [pressed && { opacity: 0.75, transform: [{ scale: 0.98 }] }]}
            >
              <VideoCover id={item.id} style={{ width: 112, height: 150, justifyContent: "space-between", padding: space.sm }}>
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                  <PlayMark kind={item.kind} size={26} />
                  {isPreview(item.id) ? <PreviewTag /> : null}
                </View>
                <View>
                  <Txt variant="bodyStrong" c="#FFFFFF" numberOfLines={1}>
                    {who(item)}
                  </Txt>
                  <Txt variant="small" c="rgba(255,255,255,0.75)">
                    {length(item.durationSec)}
                  </Txt>
                </View>
              </VideoCover>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}
      <Txt variant="small" c={color.textFaint} style={{ paddingHorizontal: gutter, marginTop: space.md }}>
        {preview ? "Preview: these aren't real answers yet." : "Shared by each person after their week closed."}
      </Txt>
    </View>
  );
}

/** One conversation in the feed, starting from a given answer. */
export const feedHref = (topicKey: string, start?: string) =>
  `/discover/feed?topic=${encodeURIComponent(topicKey)}${start ? `&start=${encodeURIComponent(start)}` : ""}`;

/** Says plainly that this isn't a real person's answer. */
export function PreviewTag({ style }: { style?: object }) {
  return (
    <View style={[{ paddingVertical: 3, paddingHorizontal: space.sm, borderRadius: radius.pill, backgroundColor: "rgba(0,0,0,0.55)" }, style]}>
      <Txt variant="small" c="#FFFFFF">
        Preview
      </Txt>
    </View>
  );
}

function PlayMark({ kind, size = 30 }: { kind: Item["kind"]; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: "rgba(255,255,255,0.94)", alignItems: "center", justifyContent: "center" }}>
      <Ionicons name={kind === "video" ? "play" : "mic"} size={size * 0.5} color="#05081A" style={{ marginLeft: kind === "video" ? 2 : 0 }} />
    </View>
  );
}

/** The big one. A video plays silently behind the question while you're here. */
function Featured({ row, item, seed, onPress }: { row: DiscoverRow; item: Item; seed: string; onPress: () => void }) {
  const api = useApi();
  const { width } = useWindowDimensions();
  const reduced = useReducedMotion();
  const [playing, setPlaying] = useState(false);
  const player = useVideoPlayer(null, (p) => {
    p.loop = true;
    p.muted = true;
  });

  useFocusEffect(
    useCallback(() => {
      if (item.kind !== "video" || reduced || isPreview(item.id)) return;
      let here = true;
      // A fresh link each time: they expire.
      api
        .getDiscoverResponse(item.id, seed)
        .then((view) => player.replaceAsync({ uri: view.playback.url }))
        .then(() => {
          if (!here) return;
          player.play();
        })
        .catch(() => undefined);
      return () => {
        here = false;
        setPlaying(false);
        try {
          player.pause();
        } catch {
          // The player is already gone with the screen.
        }
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [item.id, reduced])
  );

  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`Play ${who(item)} on: ${row.topic.text}`} style={({ pressed }) => [pressed && { opacity: 0.85 }]}>
      <VideoCover id={item.id} style={{ height: Math.min(440, width * 1.08), borderRadius: radius.xl }}>
        {item.kind === "video" ? (
          <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, opacity: playing ? 1 : 0 }}>
            <VideoView player={player} style={{ flex: 1 }} contentFit="cover" nativeControls={false} onFirstFrameRender={() => setPlaying(true)} />
          </View>
        ) : null}
        <LinearGradient pointerEvents="none" colors={["rgba(5,8,26,0)", "rgba(5,8,26,0.92)"]} start={{ x: 0, y: 0.3 }} end={{ x: 0, y: 1 }} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} />
        {isPreview(item.id) ? <PreviewTag style={{ position: "absolute", top: space.lg, left: space.lg }} /> : null}
        <View style={{ flex: 1, justifyContent: "flex-end", padding: space.xl, gap: space.sm }}>
          <Txt variant="title" c="#FFFFFF">
            {row.topic.text}
          </Txt>
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.md, marginTop: space.sm }}>
            <PlayMark kind={item.kind} size={42} />
            <View style={{ flex: 1 }}>
              <Txt variant="bodyStrong" c="#FFFFFF">
                {who(item)}
              </Txt>
              <Txt variant="small" c="rgba(255,255,255,0.75)">
                {`${row.community.name} · ${length(item.durationSec)}`}
              </Txt>
            </View>
          </View>
        </View>
      </VideoCover>
    </Pressable>
  );
}

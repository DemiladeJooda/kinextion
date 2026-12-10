/**
 * One conversation, one voice at a time.
 *
 * Opened on a question (`?topic=`), optionally at a given answer (`&start=`):
 * the question is the headline and every answer to it is a full-screen page,
 * swiped up like a reel. "Swipe up" is said on screen, with a count, because a
 * vertical pager is invisible until you try it. After the last answer comes the
 * next conversation, so it never just stops.
 *
 * Without a topic it plays everything, moving between conversations.
 *
 * Only what people chose to make public after their week closed. Report and
 * block are on every answer (App Review 1.2).
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, View, useWindowDimensions } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { VideoView, useVideoPlayer } from "expo-video";
import { useEvent } from "expo";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import * as Crypto from "expo-crypto";
import type { DiscoverItem, DiscoverRow } from "@kinextion/shared";

import { EmptyState, Txt } from "../../components/ui";
import { VideoCover } from "../../components/VideoCover";
import { PreviewTag, feedHref } from "../../components/CommunityDiscover";
import { useApi } from "../../hooks/useApi";
import { useDiscover } from "../../hooks/useDiscover";
import { reportOrBlockPerson } from "../../lib/report";
import { isPreview } from "../../lib/discover-preview";
import { color, font, radius, space } from "../../theme";

interface Entry {
  item: DiscoverItem;
  topic: DiscoverRow["topic"];
  community: DiscoverRow["community"];
}

type Page = { kind: "answer"; entry: Entry } | { kind: "end" };

const length = (sec: number) => (sec < 60 ? `${Math.round(sec)} sec` : `${Math.round(sec / 60)} min`);
const entriesOf = (row: DiscoverRow): Entry[] => row.responses.map((item) => ({ item, topic: row.topic, community: row.community }));

/** Take one from each conversation in turn, so the feed keeps changing topic. */
function interleave(rows: readonly DiscoverRow[]): Entry[] {
  const queues = rows.map(entriesOf);
  const out: Entry[] = [];
  for (let i = 0; queues.some((q) => i < q.length); i++) {
    for (const q of queues) if (q[i]) out.push(q[i]!);
  }
  return out;
}

export default function DiscoverFeedScreen() {
  const api = useApi();
  const router = useRouter();
  const { topic, start } = useLocalSearchParams<{ topic?: string; start?: string }>();
  // Opened from a link there may be nothing behind it, so land on Connect.
  const leave = () => (router.canGoBack() ? router.back() : router.replace("/(tabs)/community" as never));
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const seed = useRef(Crypto.randomUUID());
  const rows = useDiscover(seed.current);
  const [blocked, setBlocked] = useState<string[]>([]);
  const [active, setActive] = useState(0);
  const [swiped, setSwiped] = useState(false);
  const [pageHeight, setPageHeight] = useState(windowHeight);
  const [loadingMedia, setLoadingMedia] = useState(false);
  const [failed, setFailed] = useState(false);

  const row = rows?.find((r) => r.topic.topicKey === topic);
  const entries = useMemo(() => {
    if (!rows) return null;
    return (row ? entriesOf(row) : interleave(rows)).filter((e) => !blocked.includes(e.item.id));
  }, [rows, row, blocked]);
  // After this conversation, the next one along (wrapping round).
  const next = row && rows && rows.length > 1 ? rows[(rows.indexOf(row) + 1) % rows.length] : undefined;
  const pages = useMemo<Page[] | null>(() => (entries ? [...entries.map((entry) => ({ kind: "answer" as const, entry })), ...(row ? [{ kind: "end" as const }] : [])] : null), [entries, row]);
  const startIndex = Math.max(0, entries?.findIndex((e) => e.item.id === start) ?? 0);

  // Land on the answer that was tapped.
  useEffect(() => {
    if (entries) setActive(startIndex);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entries === null]);

  const player = useVideoPlayer(null, (p) => {
    p.loop = true;
  });
  const { isPlaying } = useEvent(player, "playingChange", { isPlaying: player.playing });

  const current = entries?.[active];

  // One player for the whole feed: the page in view gets it. Links expire, so
  // each one is fetched fresh as you arrive.
  useEffect(() => {
    setFailed(false);
    player.pause();
    if (!current || isPreview(current.item.id)) {
      setLoadingMedia(false);
      return;
    }
    let here = true;
    setLoadingMedia(true);
    api
      .getDiscoverResponse(current.item.id, seed.current)
      .then((view) => (here ? player.replaceAsync({ uri: view.playback.url }) : undefined))
      .then(() => {
        if (here) player.play();
      })
      .catch(() => here && setFailed(true))
      .finally(() => here && setLoadingMedia(false));
    return () => {
      here = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.item.id]);

  useEffect(() => () => {
    try {
      player.pause();
    } catch {
      // Already released with the screen.
    }
  }, [player]);

  const onViewable = useRef(({ viewableItems }: { viewableItems: { index?: number | null }[] }) => {
    const first = viewableItems[0];
    if (first?.index == null) return;
    setActive((was) => {
      if (first.index !== was) setSwiped(true);
      return first.index!;
    });
  }).current;

  const report = useCallback(
    (entry: Entry) =>
      void reportOrBlockPerson({
        name: entry.item.speaker.displayName,
        report: (input) => api.reportResponse(entry.item.id, input),
        block: () => api.blockAuthor({ responseId: entry.item.id }),
        onBlocked: () => setBlocked((b) => [...b, entry.item.id]),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const toggle = () => (player.playing ? player.pause() : player.play());

  const back = (
    <Pressable
      onPress={leave}
      accessibilityRole="button"
      accessibilityLabel="Back"
      hitSlop={8}
      style={{ position: "absolute", top: insets.top + space.sm, left: space.lg, padding: space.sm, borderRadius: radius.pill, backgroundColor: color.scrim }}
    >
      <Ionicons name="chevron-back" size={20} color={color.text} />
    </Pressable>
  );

  if (!pages || !entries) {
    return (
      <View style={{ flex: 1, backgroundColor: color.bg, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={color.textFaint} />
        {back}
      </View>
    );
  }

  if (entries.length === 0) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: color.bg, paddingHorizontal: space.xl, justifyContent: "center" }}>
        <EmptyState icon="chatbubbles-outline" title="Nothing public yet" body="When someone chooses to share their answer after their week ends, it shows up here for everyone." />
        {back}
      </SafeAreaView>
    );
  }

  const total = entries.length;

  return (
    <View style={{ flex: 1, backgroundColor: "#000" }} onLayout={(e) => setPageHeight(e.nativeEvent.layout.height)}>
      <FlatList
        data={pages}
        keyExtractor={(p) => (p.kind === "end" ? "end" : p.entry.item.id)}
        pagingEnabled
        showsVerticalScrollIndicator={false}
        decelerationRate="fast"
        initialScrollIndex={startIndex}
        getItemLayout={(_d, index) => ({ length: pageHeight, offset: pageHeight * index, index })}
        onViewableItemsChanged={onViewable}
        viewabilityConfig={{ itemVisiblePercentThreshold: 60 }}
        windowSize={3}
        renderItem={({ item: page, index }) => {
          if (page.kind === "end") {
            return (
              <EndPage
                height={pageHeight}
                top={insets.top}
                next={next}
                onNext={(r) => router.replace(feedHref(r.topic.topicKey) as never)}
                onMore={() => router.replace("/discover/conversations" as never)}
              />
            );
          }
          const { entry } = page;
          const here = index === active;
          const sample = isPreview(entry.item.id);
          const more = index < total - 1 || !!row;
          return (
            <Pressable onPress={toggle} accessibilityRole="button" accessibilityLabel={`${entry.topic.text}. ${entry.item.speaker.displayName ?? "A member"}. Answer ${index + 1} of ${total}. ${here && isPlaying ? "Pause" : "Play"}`} style={{ height: pageHeight }}>
              <VideoCover id={entry.item.id} style={{ flex: 1, borderRadius: 0 }}>
                {here && entry.item.kind === "video" ? (
                  <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}>
                    <VideoView player={player} style={{ flex: 1 }} contentFit="cover" nativeControls={false} />
                  </View>
                ) : null}
                <LinearGradient pointerEvents="none" colors={["rgba(5,8,26,0.85)", "rgba(5,8,26,0)", "rgba(5,8,26,0)", "rgba(5,8,26,0.9)"]} locations={[0, 0.35, 0.6, 1]} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} />

                {/* The opinion is the headline. */}
                <View style={{ paddingTop: insets.top + 64, paddingHorizontal: space.xl }}>
                  <Txt variant="small" c="rgba(255,255,255,0.7)">
                    {`The question · Answer ${index + 1} of ${total}`}
                  </Txt>
                  <Txt variant="title" c="#FFFFFF" style={{ fontFamily: font.serif, fontSize: 30, lineHeight: 36, marginTop: space.xs }}>
                    {entry.topic.text}
                  </Txt>
                </View>

                <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
                  {here && loadingMedia ? <ActivityIndicator color="#FFFFFF" /> : null}
                  {here && failed ? <Txt variant="small" c="#FFFFFF">This one couldn&apos;t be played.</Txt> : null}
                  {sample ? (
                    <View style={{ alignItems: "center", gap: space.sm }}>
                      <PreviewTag />
                      <Txt variant="small" c="rgba(255,255,255,0.8)">
                        Real answers play here
                      </Txt>
                    </View>
                  ) : null}
                  {here && !sample && !loadingMedia && !failed && !isPlaying ? (
                    <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: "rgba(255,255,255,0.92)", alignItems: "center", justifyContent: "center" }}>
                      <Ionicons name="play" size={30} color="#05081A" style={{ marginLeft: 3 }} />
                    </View>
                  ) : null}
                  {entry.item.kind === "audio" && here && isPlaying ? <Ionicons name="mic" size={40} color="rgba(255,255,255,0.85)" /> : null}
                </View>

                <View style={{ paddingHorizontal: space.xl, paddingBottom: insets.bottom + space.lg }}>
                  <View style={{ flexDirection: "row", alignItems: "flex-end", gap: space.md }}>
                    <View style={{ flex: 1 }}>
                      <Txt variant="heading" c="#FFFFFF">
                        {entry.item.speaker.displayName ?? "A member"}
                      </Txt>
                      <Txt variant="small" c="rgba(255,255,255,0.75)" style={{ marginTop: 2 }}>
                        {`${entry.community.name} · ${entry.item.kind === "video" ? "Video" : "Audio"} · ${length(entry.item.durationSec)}`}
                      </Txt>
                    </View>
                    {sample ? null : (
                      <Pressable onPress={() => report(entry)} accessibilityRole="button" accessibilityLabel="Report or block" hitSlop={8} style={{ padding: space.sm, borderRadius: radius.pill, backgroundColor: color.scrim }}>
                        <Ionicons name="flag-outline" size={18} color={color.text} />
                      </Pressable>
                    )}
                  </View>
                  {/* Said until they've swiped once, so the next answer isn't a secret. */}
                  {here && more && !swiped ? (
                    <Animated.View entering={FadeIn.delay(600).duration(400)} exiting={FadeOut} style={{ alignItems: "center", marginTop: space.lg, gap: 2 }}>
                      <Ionicons name="chevron-up" size={22} color="#FFFFFF" />
                      <Txt variant="small" c="#FFFFFF">
                        {index < total - 1 ? "Swipe up for the next answer" : "Swipe up for another conversation"}
                      </Txt>
                    </Animated.View>
                  ) : null}
                </View>
              </VideoCover>
            </Pressable>
          );
        }}
      />
      {back}
    </View>
  );
}

/** After the last answer: where to go next, so the conversation hands on to another. */
function EndPage({ height, top, next, onNext, onMore }: { height: number; top: number; next?: DiscoverRow; onNext: (row: DiscoverRow) => void; onMore: () => void }) {
  return (
    <View style={{ height, backgroundColor: color.bg, paddingTop: top + 80, paddingHorizontal: space.xl, gap: space.xl }}>
      <View style={{ gap: space.xs }}>
        <Ionicons name="checkmark-circle-outline" size={28} color={color.teal} />
        <Txt variant="title" style={{ fontFamily: font.serif, fontSize: 28, lineHeight: 34 }}>
          You&apos;ve heard everyone on this one.
        </Txt>
      </View>
      {next ? (
        <Pressable onPress={() => onNext(next)} accessibilityRole="button" accessibilityLabel={`Next conversation: ${next.topic.text}`} style={({ pressed }) => [{ borderRadius: radius.xl, overflow: "hidden" }, pressed && { opacity: 0.85 }]}>
          <VideoCover id={next.responses[0]!.id} style={{ padding: space.xl, gap: space.sm, borderRadius: radius.xl }}>
            <Txt variant="small" c="rgba(255,255,255,0.75)">
              Next conversation
            </Txt>
            <Txt variant="title" c="#FFFFFF" style={{ fontFamily: font.serif, fontSize: 24, lineHeight: 30 }}>
              {next.topic.text}
            </Txt>
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm, marginTop: space.sm }}>
              <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: "rgba(255,255,255,0.92)", alignItems: "center", justifyContent: "center" }}>
                <Ionicons name="play" size={16} color="#05081A" style={{ marginLeft: 2 }} />
              </View>
              <Txt variant="small" c="#FFFFFF">
                {`${next.community.name} · ${next.responses.length} answers`}
              </Txt>
            </View>
          </VideoCover>
        </Pressable>
      ) : null}
      <Pressable onPress={onMore} accessibilityRole="button" hitSlop={8} style={({ pressed }) => [{ flexDirection: "row", alignItems: "center", gap: space.sm }, pressed && { opacity: 0.6 }]}>
        <Ionicons name="search" size={18} color={color.text} />
        <Txt variant="bodyStrong">Find a conversation you want to hear</Txt>
      </Pressable>
    </View>
  );
}

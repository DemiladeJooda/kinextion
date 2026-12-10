/**
 * Something to listen to while they do the thing.
 *
 * At the top, featured music: one release large, the rest in a row, with their
 * covers. Labelled "Featured" while we choose them and "Sponsored" once someone
 * pays, and the same for everyone (see placements.ts in shared).
 *
 * Under it, one goal at a time and a shelf: shows with their covers, playlists
 * other people made, and their own playlist. Each opens in the app they
 * already use.
 */

import { useCallback, useState } from "react";
import { Alert, Image, Linking, Platform, Pressable, ScrollView, Share, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import {
  SPONSORED_KIND_LABEL,
  connectTopicsFor,
  playlistLink,
  playlistsUrl,
  showUrl,
  type ConnectMatch,
  type ConnectTopic,
  type SponsoredMedia,
} from "@kinextion/shared";

import { useApi } from "../hooks/useApi";
import { usePlacements } from "../hooks/usePlacements";
import { listenWith, useOwnPlaylist } from "../lib/listening";
import { Chip, SectionTitle, Txt } from "./ui";
import { brand, color, font, radius, space, tint } from "../theme";

export function ConnectPicks({ gutter = space.xl }: { gutter?: number }) {
  const api = useApi();
  const { media } = usePlacements();
  const [matches, setMatches] = useState<ConnectMatch[]>([]);
  const [chosen, setChosen] = useState<string | null>(null);

  // On focus, so a habit added a minute ago already counts.
  useFocusEffect(
    useCallback(() => {
      let live = true;
      void (async () => {
        const [habits, me] = await Promise.all([api.listHabits(false).catch(() => []), api.getMyProfile().catch(() => null)]);
        if (live) setMatches(connectTopicsFor([...habits.map((h) => h.name), ...(me?.profile?.primaryGoals ?? [])], 3));
      })();
      return () => {
        live = false;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])
  );

  const match = matches.find((m) => m.topic.id === chosen) ?? matches[0];
  const [lead, ...more] = media;
  if (!match && !lead) return null;

  return (
    <View style={{ marginTop: space.section }}>
      <SectionTitle>Something to listen to</SectionTitle>
      {lead ? <SponsoredRelease media={lead} /> : null}
      {more.length ? <MoreReleases media={more} gutter={gutter} /> : null}
      {match ? (
        <View style={{ marginTop: lead ? space.xxl : 0 }}>
          {matches.length > 1 ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm, marginBottom: space.md }}>
              {matches.map((m) => (
                <Chip key={m.topic.id} label={m.topic.label} selected={m === match} onPress={() => setChosen(m.topic.id)} />
              ))}
            </View>
          ) : null}
          <Shelf topic={match.topic} gutter={gutter} />
        </View>
      ) : null}
    </View>
  );
}

// ─── The paid spot ───────────────────────────────────────────────────────────

const COVER = 128;

function SponsoredRelease({ media }: { media: SponsoredMedia }) {
  const open = () => void Linking.openURL(media.url).catch(() => undefined);
  const label = media.sponsor ? `Sponsored · ${media.sponsor}` : "Featured";
  return (
    <Pressable
      onPress={open}
      accessibilityRole="link"
      accessibilityLabel={`${label}. ${SPONSORED_KIND_LABEL[media.kind]}: ${media.title} by ${media.by}. Opens to listen.`}
      style={({ pressed }) => [{ borderRadius: radius.xl, overflow: "hidden", backgroundColor: color.surface }, pressed && { opacity: 0.85, transform: [{ scale: 0.99 }] }]}
    >
      {/* The cover itself, blurred, is the card's backdrop. */}
      {media.coverUrl ? (
        <Image source={{ uri: media.coverUrl }} blurRadius={60} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, opacity: 0.55 }} />
      ) : (
        <LinearGradient colors={[tint(brand.purple, 0.45), tint(brand.purple, 0.05)]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} />
      )}
      <LinearGradient pointerEvents="none" colors={["rgba(15,14,12,0.15)", "rgba(15,14,12,0.75)"]} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} />

      <View style={{ flexDirection: "row", gap: space.lg, padding: space.lg, alignItems: "center" }}>
        {media.coverUrl ? (
          <Image source={{ uri: media.coverUrl }} accessibilityIgnoresInvertColors style={{ width: COVER, height: COVER, borderRadius: radius.md }} />
        ) : (
          <PlainCover title={media.title} by={media.by} />
        )}
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="small" c="rgba(255,255,255,0.7)">
            {label}
          </Txt>
          <Txt variant="small" c={brand.purple} style={{ marginTop: space.xs }}>
            {SPONSORED_KIND_LABEL[media.kind]}
          </Txt>
          <Txt variant="heading" c="#FFFFFF" numberOfLines={2} style={{ fontFamily: font.serif, fontSize: 22, lineHeight: 26 }}>
            {media.title}
          </Txt>
          <Txt variant="body" c="rgba(255,255,255,0.8)" numberOfLines={1}>
            {media.by}
          </Txt>
          <View style={{ flexDirection: "row", alignSelf: "flex-start", alignItems: "center", gap: 6, marginTop: space.sm, paddingVertical: 6, paddingHorizontal: space.md, borderRadius: radius.pill, backgroundColor: "#FFFFFF" }}>
            <Ionicons name="play" size={13} color="#0F0E0C" />
            <Txt variant="small" c="#0F0E0C" style={{ fontWeight: "600" }}>
              {listenOn(media.url)}
            </Txt>
          </View>
        </View>
      </View>
      {media.line ? (
        <Txt variant="small" c="rgba(255,255,255,0.75)" style={{ paddingHorizontal: space.lg, paddingBottom: space.lg, marginTop: -space.xs }}>
          {media.line}
        </Txt>
      ) : null}
    </Pressable>
  );
}

/** Where the link goes, said on the button. */
function listenOn(url: string): string {
  if (url.includes("music.apple.com")) return "Apple Music";
  if (url.includes("podcasts.apple.com")) return "Apple Podcasts";
  if (url.includes("spotify.com")) return "Spotify";
  return "Listen";
}

/** The other featured releases: covers in a row. */
function MoreReleases({ media, gutter }: { media: SponsoredMedia[]; gutter: number }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -gutter, marginTop: space.lg }} contentContainerStyle={{ paddingHorizontal: gutter, gap: space.md }}>
      {media.map((m) => (
        <Pressable
          key={m.id}
          onPress={() => void Linking.openURL(m.url).catch(() => undefined)}
          accessibilityRole="link"
          accessibilityLabel={`${m.sponsor ? "Sponsored" : "Featured"}. ${m.title} by ${m.by}. Opens in ${listenOn(m.url)}.`}
          style={({ pressed }) => [{ width: TILE }, pressed && { opacity: 0.75, transform: [{ scale: 0.98 }] }]}
        >
          {m.coverUrl ? (
            <Image source={{ uri: m.coverUrl }} accessibilityIgnoresInvertColors style={{ width: TILE, height: TILE, borderRadius: radius.md, backgroundColor: color.surface }} />
          ) : (
            <PlainCover title={m.title} by={m.by} size={TILE} />
          )}
          <Txt variant="bodyStrong" numberOfLines={1} style={{ marginTop: space.sm }}>
            {m.title}
          </Txt>
          <Txt variant="small" c={color.textMuted} numberOfLines={1}>
            {m.by}
          </Txt>
        </Pressable>
      ))}
    </ScrollView>
  );
}

/** When there's no artwork: the title, set like a record sleeve. */
function PlainCover({ title, by, size = COVER }: { title: string; by: string; size?: number }) {
  return (
    <LinearGradient colors={[brand.purple, tint(brand.purple, 0.35)]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: size, height: size, borderRadius: radius.md, padding: space.md, justifyContent: "space-between" }}>
      <Ionicons name="musical-notes" size={20} color="rgba(255,255,255,0.85)" />
      <View>
        <Txt variant="bodyStrong" c="#FFFFFF" numberOfLines={2} style={{ fontFamily: font.serif }}>
          {title}
        </Txt>
        <Txt variant="small" c="rgba(255,255,255,0.75)" numberOfLines={1}>
          {by}
        </Txt>
      </View>
    </LinearGradient>
  );
}

// ─── The free shelf ──────────────────────────────────────────────────────────

const TILE = 132;

function Tile({ icon, kind, accent, title, detail, artwork, onPress }: { icon: keyof typeof Ionicons.glyphMap; kind: string; accent: string; title: string; detail?: string; artwork?: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={[kind, title, detail].filter(Boolean).join(". ")} style={({ pressed }) => [{ width: TILE }, pressed && { opacity: 0.75, transform: [{ scale: 0.98 }] }]}>
      {artwork ? (
        <Image source={{ uri: artwork }} accessibilityIgnoresInvertColors style={{ width: TILE, height: TILE, borderRadius: radius.lg, backgroundColor: color.surface }} />
      ) : <LinearGradient colors={[tint(accent, 0.55), tint(accent, 0.12)]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: TILE, height: TILE, borderRadius: radius.lg, padding: space.md, justifyContent: "space-between" }}>
        <Ionicons name={icon} size={26} color="#FFFFFF" />
        <Txt variant="small" c="rgba(255,255,255,0.85)">
          {kind}
        </Txt>
      </LinearGradient>}
      <Txt variant="bodyStrong" numberOfLines={2} style={{ marginTop: space.sm }}>
        {title}
      </Txt>
      {detail ? (
        <Txt variant="small" c={color.textMuted} numberOfLines={3} style={{ marginTop: 2 }}>
          {detail}
        </Txt>
      ) : null}
    </Pressable>
  );
}

function Shelf({ topic, gutter }: { topic: ConnectTopic; gutter: number }) {
  const own = useOwnPlaylist(topic.id);
  const what = topic.label.toLowerCase();
  // The paste box is iOS only for now.
  const canAdd = Platform.OS === "ios";

  const add = () =>
    Alert.prompt(
      "Your playlist",
      "In your music app, share the playlist, copy the link and paste it here.",
      (text) => {
        const link = playlistLink(text ?? "");
        if (link) void own.save(link);
        else if (text?.trim()) Alert.alert("That isn't a playlist link", "It should come from Spotify, Apple Music or YouTube Music.");
      },
      "plain-text",
      "",
      "url"
    );

  const manage = () =>
    Alert.alert("Your playlist", undefined, [
      { text: "Play it", onPress: () => void Linking.openURL(own.url as string).catch(() => undefined) },
      { text: "Send it to someone", onPress: () => void Share.share({ message: `What I listen to for ${what}: ${own.url}` }).catch(() => undefined) },
      { text: "Remove", style: "destructive", onPress: () => void own.save(null) },
      { text: "Cancel", style: "cancel" },
    ]);

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -gutter }} contentContainerStyle={{ paddingHorizontal: gutter, gap: space.md }}>
      {topic.shows.map((show) => (
        <Tile key={show.appleId} icon="mic" kind="Podcast" accent={brand.teal} title={show.name} detail={show.why} artwork={show.artwork} onPress={() => void listenWith((app) => showUrl(show, app))} />
      ))}
      <Tile icon="musical-notes" kind="Playlists" accent={brand.blue} title={`${topic.label} playlists`} detail="What other people put on" onPress={() => void listenWith((app) => playlistsUrl(topic, app))} />
      {canAdd ? (
        <Tile
          icon={own.url ? "play" : "add"}
          kind="Yours"
          accent={brand.amber}
          title={own.url ? "Your playlist" : "Add your own playlist"}
          detail={own.url ? "Play it, or send it to someone" : "Paste a link from your music app"}
          onPress={own.url ? manage : add}
        />
      ) : null}
    </ScrollView>
  );
}

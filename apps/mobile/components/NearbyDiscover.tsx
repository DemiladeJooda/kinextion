/**
 * Your city on a map: run clubs, yoga, studios, courts and places to be
 * outside, with a row of cards underneath that moves with it.
 *
 * Tap a pin and its card comes into view; swipe the cards and the map follows.
 * No photos: every entry is a real place, and a stock or generated picture
 * would misrepresent it.
 */

import { useMemo, useRef, useState } from "react";
import { FlatList, Linking, Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import { useRouter } from "expo-router";
import type MapView from "react-native-maps";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";

import { usePlaces } from "../hooks/usePlaces";
import { usePlacements } from "../hooks/usePlacements";
import { PLACE_KINDS, distanceWords, nearestFirst, regionNear, type Place, type PlaceKind } from "../lib/places";
import { PlaceMap } from "./PlaceMap";
import { Chip, Txt } from "./ui";
import { color, radius, space, tint } from "../theme";

const GAP = space.md;

/** Sits inside Connect's padding and reaches out to the screen edges. */
export function NearbyDiscover({ gutter = space.xl }: { gutter?: number }) {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { places, me } = usePlaces();
  const placements = usePlacements();
  const [kind, setKind] = useState<PlaceKind | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const map = useRef<MapView>(null);
  const cards = useRef<FlatList<Place>>(null);

  const kinds = useMemo(() => (Object.keys(PLACE_KINDS) as PlaceKind[]).filter((k) => places?.some((p) => p.kind === k)), [places]);
  // Paid places go first, marked so the card can say so.
  const shown = useMemo(() => {
    const paid = new Map(placements.places.map((f) => [f.groupId, { line: f.line, sponsor: f.sponsor }]));
    const marked = (places ?? []).map((p) => (p.groupId && paid.has(p.groupId) ? { ...p, featured: paid.get(p.groupId) } : p));
    return nearestFirst(marked.filter((p) => !kind || p.kind === kind), me);
  }, [places, placements, kind, me]);

  if (!places) return <View style={{ height: 320, marginHorizontal: -gutter, backgroundColor: color.surface }} />;

  const cardWidth = Math.min(300, width * 0.74);
  const step = cardWidth + GAP;

  const goTo = (place: Place) =>
    map.current?.animateToRegion({ latitude: place.lat, longitude: place.lng, latitudeDelta: 0.045, longitudeDelta: 0.045 }, 500);

  const pick = (place: Place) => {
    void Haptics.selectionAsync();
    setSelectedId(place.id);
    goTo(place);
    const index = shown.findIndex((p) => p.id === place.id);
    if (index >= 0) cards.current?.scrollToOffset({ offset: index * step, animated: true });
  };

  const filter = (next: PlaceKind | null) => {
    setKind(next);
    setSelectedId(null);
    cards.current?.scrollToOffset({ offset: 0, animated: false });
    const region = regionNear(places.filter((p) => !next || p.kind === next), me);
    map.current?.animateToRegion(region, 600);
  };

  const open = (place: Place) => {
    if (place.groupId) router.push(`/discover/group/${place.groupId}` as never);
    else if (place.href) void Linking.openURL(place.href);
  };

  return (
    <View style={{ marginHorizontal: -gutter }}>
      <View style={{ height: 320, overflow: "hidden" }}>
        <PlaceMap ref={map} style={{ flex: 1 }} places={shown} selectedId={selectedId} onSelect={pick} region={regionNear(places, me)} movable={false} />
        {/* The map melts into the page rather than sitting in a box. */}
        <LinearGradient pointerEvents="none" colors={[color.bg, tint(color.bg, 0)]} style={{ position: "absolute", top: 0, left: 0, right: 0, height: 44 }} />
        <LinearGradient pointerEvents="none" colors={[tint(color.bg, 0), color.bg]} style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: 90 }} />
        <Pressable
          onPress={() => router.push("/discover/map" as never)}
          accessibilityRole="button"
          accessibilityLabel="Open the full map"
          hitSlop={8}
          style={({ pressed }) => [{ position: "absolute", right: gutter, top: space.lg, width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(15,14,12,0.8)", alignItems: "center", justifyContent: "center" }, pressed && { opacity: 0.6 }]}
        >
          <Ionicons name="expand-outline" size={19} color={color.text} />
        </Pressable>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: gutter, gap: space.sm }}>
        <Chip label="Everything" selected={kind === null} onPress={() => filter(null)} />
        {kinds.map((k) => (
          <Chip key={k} label={PLACE_KINDS[k].label} icon={PLACE_KINDS[k].icon} accent={PLACE_KINDS[k].accent} selected={kind === k} onPress={() => filter(k)} />
        ))}
      </ScrollView>

      <FlatList
        ref={cards}
        horizontal
        data={shown}
        keyExtractor={(p) => p.id}
        showsHorizontalScrollIndicator={false}
        snapToInterval={step}
        decelerationRate="fast"
        getItemLayout={(_d, index) => ({ length: step, offset: step * index, index })}
        contentContainerStyle={{ paddingHorizontal: gutter, gap: GAP, paddingTop: space.lg }}
        onMomentumScrollEnd={(e) => {
          const place = shown[Math.max(0, Math.min(shown.length - 1, Math.round(e.nativeEvent.contentOffset.x / step)))];
          if (!place || place.id === selectedId) return;
          setSelectedId(place.id);
          goTo(place);
        }}
        renderItem={({ item }) => <PlaceCard place={item} width={cardWidth} selected={item.id === selectedId} distance={distanceWords(me, item)} onPress={() => open(item)} />}
      />
      <Txt variant="small" c={color.textFaint} style={{ paddingHorizontal: gutter, marginTop: space.md }}>
        Independent places, checked by us. Not run by Kinextion.
      </Txt>
    </View>
  );
}

function PlaceCard({ place, width, selected, distance, onPress }: { place: Place; width: number; selected: boolean; distance: string | null; onPress: () => void }) {
  const meta = PLACE_KINDS[place.kind];
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={[place.featured ? (place.featured.sponsor ? "Sponsored" : "Featured") : null, place.name, place.featured?.line ?? place.note, place.free ? "Free" : "Paid", distance].filter(Boolean).join(". ")}
      style={({ pressed }) => [
        { width, minHeight: 132, padding: space.lg, borderRadius: radius.lg, overflow: "hidden", backgroundColor: color.surface, borderWidth: 1, borderColor: selected || place.featured ? tint(meta.accent, 0.7) : "transparent" },
        pressed && { opacity: 0.7 },
      ]}
    >
      <LinearGradient pointerEvents="none" colors={[tint(meta.accent, place.featured ? 0.42 : 0.26), tint(meta.accent, 0)]} start={{ x: 0, y: 0 }} end={{ x: 0.9, y: 1 }} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} />
      {place.featured ? (
        <View style={{ flexDirection: "row", alignSelf: "flex-start", alignItems: "center", gap: 4, marginBottom: space.sm, paddingVertical: 3, paddingHorizontal: space.sm, borderRadius: radius.pill, backgroundColor: tint(meta.accent, 0.25) }}>
          <Ionicons name="star" size={11} color={meta.accent} />
          <Txt variant="small" c={color.text}>
            {place.featured.sponsor ? "Sponsored" : "Featured"}
          </Txt>
        </View>
      ) : null}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <Ionicons name={meta.icon} size={13} color={meta.accent} />
        <Txt variant="small" c={color.textMuted} style={{ flex: 1 }}>
          {[place.free ? "Free" : "Paid", distance].filter(Boolean).join(" · ")}
        </Txt>
        {place.href ? <Ionicons name="open-outline" size={14} color={color.textFaint} /> : null}
      </View>
      <Txt variant="heading" numberOfLines={2} style={{ marginTop: space.sm }}>
        {place.name}
      </Txt>
      <Txt variant="small" c={color.textMuted} numberOfLines={2} style={{ marginTop: 4 }}>
        {place.featured?.line ?? place.note}
      </Txt>
    </Pressable>
  );
}

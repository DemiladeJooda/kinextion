/**
 * The full map. Dallas only today.
 *
 * Apple Maps on iOS needs no key. A production Android build needs a Google
 * Maps key in app.json's android.config.googleMaps.apiKey, which is a Google
 * Cloud account action.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { Linking, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack, useRouter } from "expo-router";
import type MapView from "react-native-maps";
import { Ionicons } from "@expo/vector-icons";
import Animated, { FadeInDown } from "react-native-reanimated";

import { PlaceMap } from "../../components/PlaceMap";
import { Button, Card, Chip, Txt } from "../../components/ui";
import { usePlaces } from "../../hooks/usePlaces";
import { PLACE_KINDS, distanceWords, milesBetween, regionNear, type Place, type PlaceKind } from "../../lib/places";
import { color, space } from "../../theme";

export default function DiscoverMapScreen() {
  const router = useRouter();
  const { places, me, denied } = usePlaces({ ask: true });
  const [kind, setKind] = useState<PlaceKind | null>(null);
  const [selected, setSelected] = useState<Place | null>(null);
  const map = useRef<MapView>(null);

  const shown = useMemo(() => (places ?? []).filter((p) => !kind || p.kind === kind), [places, kind]);
  const kinds = (Object.keys(PLACE_KINDS) as PlaceKind[]).filter((k) => places?.some((p) => p.kind === k));

  // Centre on them only if they're near enough for any of this to be useful.
  useEffect(() => {
    if (!me || !places?.length) return;
    if (places.some((p) => milesBetween(me, { latitude: p.lat, longitude: p.lng }) < 25)) {
      map.current?.animateToRegion({ ...me, latitudeDelta: 0.12, longitudeDelta: 0.12 }, 600);
    }
  }, [me, places]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.bg }} edges={["bottom"]}>
      <Stack.Screen options={{ title: "Dallas area", headerStyle: { backgroundColor: color.bg }, headerShadowVisible: false, headerTintColor: color.text, headerBackTitle: "Connect" }} />

      {places ? <PlaceMap ref={map} style={StyleSheet.absoluteFill} places={shown} selectedId={selected?.id ?? null} onSelect={setSelected} region={regionNear(places, me)} showsUser={!denied} /> : null}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ position: "absolute", top: 0, left: 0, right: 0 }} contentContainerStyle={{ padding: space.lg, gap: space.sm }}>
        <Chip label="Everything" selected={kind === null} onPress={() => setKind(null)} />
        {kinds.map((k) => (
          <Chip
            key={k}
            label={PLACE_KINDS[k].label}
            icon={PLACE_KINDS[k].icon}
            accent={PLACE_KINDS[k].accent}
            selected={kind === k}
            onPress={() => {
              setKind(k);
              setSelected(null);
              map.current?.animateToRegion(regionNear((places ?? []).filter((p) => p.kind === k), me), 600);
            }}
          />
        ))}
      </ScrollView>

      {selected ? (
        <Animated.View key={selected.id} entering={FadeInDown.duration(220)} style={{ position: "absolute", bottom: space.xxl, left: space.xl, right: space.xl }}>
          <Card>
            <View style={{ flexDirection: "row", alignItems: "flex-start", gap: space.md }}>
              <View style={{ flex: 1 }}>
                <Txt variant="heading">{selected.name}</Txt>
                <Txt variant="small" c={color.textMuted} style={{ marginTop: 4 }}>
                  {[selected.note, selected.free ? "Free" : "Paid", distanceWords(me, selected)].filter(Boolean).join(" · ")}
                </Txt>
              </View>
              <Ionicons name="close" size={20} color={color.textFaint} accessibilityLabel="Close" onPress={() => setSelected(null)} />
            </View>
            <Button
              label={selected.groupId ? "See details" : "Open its website"}
              style={{ marginTop: space.lg }}
              onPress={() => {
                if (selected.groupId) router.push(`/discover/group/${selected.groupId}` as never);
                else if (selected.href) void Linking.openURL(selected.href);
              }}
            />
          </Card>
        </Animated.View>
      ) : null}
    </SafeAreaView>
  );
}

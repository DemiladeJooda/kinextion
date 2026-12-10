/** The dark map with glowing pins, shared by Connect and the full-screen map. */

import { forwardRef, memo } from "react";
import { Platform, View, type StyleProp, type ViewStyle } from "react-native";
import MapView, { Marker, PROVIDER_GOOGLE, type Region } from "react-native-maps";
import { Ionicons } from "@expo/vector-icons";

import { PLACE_KINDS, type Place } from "../lib/places";
import { tint } from "../theme";

/** Google Maps on Android has no dark switch, so it gets the website's night colours. */
const NIGHT = [
  { elementType: "geometry", stylers: [{ color: "#12151c" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#8b93a3" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#0b0e14" }] },
  { featureType: "poi", stylers: [{ visibility: "off" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#232936" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#0b1a24" }] },
];

export const PlaceMap = forwardRef<
  MapView,
  {
    places: readonly Place[];
    selectedId: string | null;
    onSelect: (place: Place) => void;
    region: Region;
    /** Off inside a scrolling page, so a swipe over the map still scrolls. */
    movable?: boolean;
    showsUser?: boolean;
    style?: StyleProp<ViewStyle>;
  }
>(function PlaceMap({ places, selectedId, onSelect, region, movable = true, showsUser, style }, ref) {
  return (
    <MapView
      ref={ref}
      style={style}
      provider={Platform.OS === "android" ? PROVIDER_GOOGLE : undefined}
      userInterfaceStyle="dark"
      customMapStyle={Platform.OS === "android" ? NIGHT : undefined}
      initialRegion={region}
      scrollEnabled={movable}
      zoomEnabled={movable}
      rotateEnabled={false}
      pitchEnabled={false}
      showsPointsOfInterests={false}
      showsCompass={false}
      showsUserLocation={showsUser}
    >
      {places.map((p) => (
        <Pin key={`${p.id}-${p.id === selectedId}`} place={p} selected={p.id === selectedId} onSelect={onSelect} />
      ))}
    </MapView>
  );
});

const Pin = memo(function Pin({ place, selected, onSelect }: { place: Place; selected: boolean; onSelect: (place: Place) => void }) {
  const { accent, icon } = PLACE_KINDS[place.kind];
  const core = selected ? 34 : 24;
  const halo = core + 18;
  return (
    <Marker coordinate={{ latitude: place.lat, longitude: place.lng }} anchor={{ x: 0.5, y: 0.5 }} zIndex={selected ? 10 : 1} tracksViewChanges={false} onPress={() => onSelect(place)} title={undefined} accessibilityLabel={`${place.name}, ${PLACE_KINDS[place.kind].label}`}>
      <View style={{ width: halo, height: halo, borderRadius: halo / 2, backgroundColor: tint(accent, selected ? 0.35 : 0.2), alignItems: "center", justifyContent: "center" }}>
        <View style={{ width: core, height: core, borderRadius: core / 2, backgroundColor: accent, borderWidth: selected ? 2 : 0, borderColor: "#FFFFFF", alignItems: "center", justifyContent: "center" }}>
          <Ionicons name={icon} size={selected ? 17 : 13} color="#07110E" />
        </View>
      </View>
    </Marker>
  );
});

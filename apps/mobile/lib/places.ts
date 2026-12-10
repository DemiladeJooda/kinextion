/** Every place on the Connect map, groups and public spaces alike. */

import type { Ionicons } from "@expo/vector-icons";
import { PUBLIC_PLACES } from "@kinextion/shared";

import type { RemoteNearbyGroup } from "../services";
import { brand } from "../theme";

export type PlaceKind = "run" | "yoga" | "studio" | "courts" | "outside" | "other";

export const PLACE_KINDS: Record<PlaceKind, { label: string; icon: keyof typeof Ionicons.glyphMap; accent: string }> = {
  run: { label: "Run clubs", icon: "walk", accent: brand.green },
  yoga: { label: "Yoga", icon: "leaf", accent: brand.purple },
  studio: { label: "Studios", icon: "flash", accent: brand.amber },
  courts: { label: "Courts", icon: "tennisball", accent: brand.blue },
  outside: { label: "Outside", icon: "sunny", accent: brand.teal },
  other: { label: "More", icon: "location", accent: "#A9A397" },
};

export interface Place {
  id: string;
  name: string;
  kind: PlaceKind;
  note: string;
  lat: number;
  lng: number;
  free: boolean;
  /** Our own page for a group; the place's site for public spaces. */
  groupId?: string;
  href?: string;
  /** Featured: shown first, always labelled, with a line on why. */
  featured?: { line: string; sponsor?: string };
}

const FROM_CATEGORY: Record<string, PlaceKind> = { running: "run", yoga: "yoga", hiit: "studio", strength: "studio", cycling: "studio" };

export function placesFrom(groups: readonly RemoteNearbyGroup[]): Place[] {
  return [
    ...groups.map((g) => ({
      id: g.id,
      name: g.name,
      kind: FROM_CATEGORY[g.category] ?? ("other" as const),
      note: g.schedule ?? g.description ?? g.address,
      lat: g.lat,
      lng: g.lng,
      free: g.isFree,
      groupId: g.id,
    })),
    ...PUBLIC_PLACES.map((p) => ({ id: p.id, name: p.name, kind: p.kind === "Courts" ? ("courts" as const) : ("outside" as const), note: p.note, lat: p.lat, lng: p.lng, free: true, href: p.href })),
  ];
}

export interface Coords {
  latitude: number;
  longitude: number;
}

export function milesBetween(a: Coords, b: Coords): number {
  const rad = Math.PI / 180;
  const h = Math.sin(((b.latitude - a.latitude) * rad) / 2) ** 2 + Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin(((b.longitude - a.longitude) * rad) / 2) ** 2;
  return 3959 * 2 * Math.asin(Math.sqrt(h));
}

/** Only when it's a distance you'd actually travel. */
export function distanceWords(from: Coords | null, place: Place): string | null {
  if (!from) return null;
  const miles = milesBetween(from, { latitude: place.lat, longitude: place.lng });
  if (miles > 60) return null;
  return miles < 10 ? `${miles.toFixed(1)} mi` : `${Math.round(miles)} mi`;
}

/** The region that shows all of these, with room around the edge. */
export function regionFor(places: readonly Place[]) {
  const lats = places.map((p) => p.lat);
  const lngs = places.map((p) => p.lng);
  const [south, north, west, east] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)];
  return {
    latitude: (south + north) / 2,
    longitude: (west + east) / 2,
    latitudeDelta: Math.max(0.03, (north - south) * 1.45),
    longitudeDelta: Math.max(0.03, (east - west) * 1.35),
  };
}

/** Downtown Dallas: where the map starts when we don't know where they are. */
const DOWNTOWN: Coords = { latitude: 32.7831, longitude: -96.8067 };

/** Nearest first, from them if they're in the area, else from downtown. */
export function nearestFirst(places: readonly Place[], me: Coords | null): Place[] {
  const near = me && places.some((p) => milesBetween(me, { latitude: p.lat, longitude: p.lng }) < 25);
  const from = near ? me : DOWNTOWN;
  const away = (p: Place) => milesBetween(from, { latitude: p.lat, longitude: p.lng });
  return [...places].sort((a, b) => Number(!!b.featured) - Number(!!a.featured) || away(a) - away(b));
}

/**
 * A first view that's readable: the handful nearest them, not the whole metro.
 * The places run from Oak Cliff to McKinney, and fitting all of them at once
 * turns the pins into one blob.
 */
export function regionNear(places: readonly Place[], me: Coords | null, count = 8) {
  return regionFor(nearestFirst(places, me).slice(0, Math.max(1, count)));
}

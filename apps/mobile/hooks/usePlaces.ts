import { useEffect, useState } from "react";
import * as Location from "expo-location";

import { placesFrom, type Coords, type Place } from "../lib/places";
import { useApi } from "./useApi";

/**
 * The places on the map, and where the person is if they've already said we
 * may know. Asking is left to the full map, where the reason is obvious.
 */
export function usePlaces({ ask = false }: { ask?: boolean } = {}) {
  const api = useApi();
  const [places, setPlaces] = useState<Place[] | null>(null);
  const [me, setMe] = useState<Coords | null>(null);
  const [denied, setDenied] = useState(false);

  useEffect(() => {
    let here = true;
    api
      .getNearbyGroups()
      .catch(() => [])
      .then((groups) => here && setPlaces(placesFrom(groups)));
    void (async () => {
      try {
        const { status } = ask ? await Location.requestForegroundPermissionsAsync() : await Location.getForegroundPermissionsAsync();
        if (status !== Location.PermissionStatus.GRANTED) {
          if (here) setDenied(true);
          return;
        }
        const pos = (await Location.getLastKnownPositionAsync()) ?? (ask ? await Location.getCurrentPositionAsync({}) : null);
        if (here && pos) setMe({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
      } catch {
        // Distances are a nice-to-have. The map works without them.
      }
    })();
    return () => {
      here = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { places, me, denied };
}

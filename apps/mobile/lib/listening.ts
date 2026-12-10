/**
 * Where someone listens, and their own playlists: kept on this phone.
 *
 * Nothing is read from Spotify, Apple Music or YouTube Music. The app opens
 * them and that's all, so there's no account to connect and nothing to leak.
 */

import { useCallback, useEffect, useState } from "react";
import { ActionSheetIOS, Alert, Linking, Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import { LISTENING_APPS, spotifyAppLink, type ListeningApp } from "@kinextion/shared";

const APP_KEY = "kx_listening_app";
const playlistKey = (topicId: string) => `kx_playlist_${topicId}`;

let cached: ListeningApp | null | undefined;
const watchers = new Set<(app: ListeningApp | null) => void>();

export async function listeningApp(): Promise<ListeningApp | null> {
  if (cached !== undefined) return cached;
  const saved = await SecureStore.getItemAsync(APP_KEY).catch(() => null);
  cached = LISTENING_APPS.find((a) => a.id === saved)?.id ?? null;
  return cached;
}

export async function setListeningApp(app: ListeningApp) {
  cached = app;
  watchers.forEach((w) => w(app));
  await SecureStore.setItemAsync(APP_KEY, app).catch(() => undefined);
}

/** Which app they chose, kept current wherever it's shown. */
export function useListeningApp(): ListeningApp | null {
  const [app, setApp] = useState<ListeningApp | null>(cached ?? null);
  useEffect(() => {
    void listeningApp().then(setApp);
    watchers.add(setApp);
    return () => void watchers.delete(setApp);
  }, []);
  return app;
}

/** "Where do you listen?" Null if they back out. */
export function chooseListeningApp(): Promise<ListeningApp | null> {
  return new Promise((resolve) => {
    const pick = (app: ListeningApp | null) => {
      if (app) void setListeningApp(app);
      resolve(app);
    };
    const title = "Where do you listen?";
    const message = "Kinextion opens it there from now on. You can change it on your You page.";
    if (Platform.OS === "ios") {
      ActionSheetIOS.showActionSheetWithOptions(
        { title, message, options: [...LISTENING_APPS.map((a) => a.label), "Cancel"], cancelButtonIndex: LISTENING_APPS.length, userInterfaceStyle: "dark" },
        (i) => pick(LISTENING_APPS[i]?.id ?? null)
      );
    } else {
      Alert.alert(title, message, LISTENING_APPS.map((a) => ({ text: a.label, onPress: () => pick(a.id) })), { cancelable: true, onDismiss: () => pick(null) });
    }
  });
}

/** Opens a link for whichever app they use, asking the first time only. */
export async function listenWith(urlFor: (app: ListeningApp) => string) {
  const app = (await listeningApp()) ?? (await chooseListeningApp());
  if (!app) return;
  const url = urlFor(app);
  const inApp = spotifyAppLink(url);
  if (inApp) {
    // Refused when Spotify isn't installed; the website covers that.
    const opened = await Linking.openURL(inApp).then(() => true, () => false);
    if (opened) return;
  }
  await Linking.openURL(url).catch(() => Alert.alert("Couldn't open that", "Try again in a moment."));
}

/** Their own playlist for a topic, if they've added one. */
export function useOwnPlaylist(topicId: string) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    setUrl(null);
    SecureStore.getItemAsync(playlistKey(topicId))
      .then((saved) => live && setUrl(saved))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [topicId]);

  const save = useCallback(
    async (next: string | null) => {
      setUrl(next);
      if (next) await SecureStore.setItemAsync(playlistKey(topicId), next).catch(() => undefined);
      else await SecureStore.deleteItemAsync(playlistKey(topicId)).catch(() => undefined);
    },
    [topicId]
  );

  return { url, save };
}

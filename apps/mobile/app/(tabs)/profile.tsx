/**
 * You.
 *
 * Who you are here, what Kinextion can see, and the settings. Composed as
 * sections of rows on the page (docs/design-system.md): no cards, no icon
 * tiles, colour only where it means something (green: connected, red: the
 * one destructive action).
 *
 * Everything listed here is real. The old "Data sources" switches recorded a
 * preference for integrations that didn't exist and connected nothing, so
 * they're gone; Apple Health has its own honest row below.
 */

import { Alert, Image, Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useState } from "react";
import * as Haptics from "expo-haptics";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { DEMO_MODE, useAuth, useUser } from "../../lib/auth";

import { useMe } from "../../components/Presence";
import { TAB_BAR_CLEARANCE, Divider, Notice, Row, ScreenHeader, SectionTitle, TextLink, Txt } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { avatarPortrait } from "../../lib/avatar";
import { useAppState } from "../../lib/store";
import type { IntegrationProvider, IntegrationsList } from "../../services";
import { CalendarDetailSwitch } from "../../components/CalendarDetailSwitch";
import { LISTENING_APPS } from "@kinextion/shared";
import { chooseListeningApp, useListeningApp } from "../../lib/listening";
import { ConnectedMark, PhoneHealthRow } from "../../components/PhoneHealthRow";
import { color, font, space } from "../../theme";

interface ProviderMeta {
  id: IntegrationProvider;
  label: string;
  detail: string;
}

/** Listed apart from fitness because what's read, and the disclosure, differ. */
const CALENDARS: ReadonlyArray<ProviderMeta> = [
  { id: "google_calendar", label: "Google Calendar", detail: "When your day is booked, and where it isn't" },
  { id: "outlook_calendar", label: "Outlook Calendar", detail: "When your day is booked, and where it isn't" },
];

const SETTINGS: ReadonlyArray<{ key: string; icon: keyof typeof Ionicons.glyphMap; label: string; route: string }> = [
  { key: "edit", icon: "person-outline", label: "Edit profile", route: "/settings/edit" },
  { key: "about", icon: "earth-outline", label: "About you", route: "/settings/about" },
  { key: "notifications", icon: "notifications-outline", label: "Notifications", route: "/settings/notifications" },
  { key: "habits", icon: "leaf-outline", label: "Habits and streaks", route: "/settings/habits" },
  { key: "privacy", icon: "shield-checkmark-outline", label: "Privacy and data", route: "/settings/privacy" },
  { key: "help", icon: "help-circle-outline", label: "Help and support", route: "/settings/help" },
];

export default function ProfileScreen() {
  const router = useRouter();
  const api = useApi();
  const { habits } = useAppState();
  const { signOut } = useAuth();
  const { user } = useUser();
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const connections = useConnections();
  const listening = useListeningApp();

  // Best run in the loaded history, not today's, so a 40-day best doesn't
  // read as 0 the morning after one miss.
  const longestRun = habits.reduce((m, h) => Math.max(m, h.bestStreak), 0);
  const email = user?.primaryEmailAddress?.emailAddress;
  // What they asked to be called in setup, before whatever their sign-in says.
  const me = useMe();
  const displayName = me.firstName || email || "";
  const initial = displayName ? displayName[0]!.toUpperCase() : "K";

  useFocusEffect(
    useCallback(() => {
      void avatarPortrait().then(setAvatarUri);
    }, [])
  );

  const confirmSignOut = () =>
    Alert.alert("Sign out?", "Your habits and history stay safe on your account.", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign out", style: "destructive", onPress: () => void signOut() },
    ]);

  /**
   * Two-step confirmation before an irreversible delete. Both stores require
   * the option to exist; the second prompt is so it can't be hit by accident.
   */
  const confirmDeleteAccount = () => {
    Alert.alert(
      "Delete account?",
      "This permanently removes your habits, mood history, conversations, connected apps, and any therapist reports. It can't be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () =>
            Alert.alert("Are you sure?", "There is no way to recover this data.", [
              { text: "Keep my account", style: "cancel" },
              {
                text: "Delete everything",
                style: "destructive",
                onPress: async () => {
                  try {
                    await api.deleteAccount();
                    // Sign-out clears the local session; the AuthGate then
                    // routes back to sign-in on its own.
                    await signOut();
                  } catch {
                    Alert.alert("Couldn't delete your account", "Something went wrong. Your account is unchanged. Please try again.");
                  }
                },
              },
            ]),
        },
      ]
    );
  };

  const portrait = avatarUri ?? (user?.hasImage && user.imageUrl ? user.imageUrl : null);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.bg }} edges={["top"]}>
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: space.gutter, paddingTop: space.xl, paddingBottom: TAB_BAR_CLEARANCE }}
        showsVerticalScrollIndicator={false}
      >
        <ScreenHeader title="You" />

        {/* Who you are here */}
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.lg }}>
          <Pressable
            onPress={() => router.push("/avatar" as never)}
            accessibilityRole="button"
            accessibilityLabel={avatarUri ? "Your avatar" : "Create your avatar"}
            style={({ pressed }) => [
              {
                width: 64,
                height: 64,
                borderRadius: 32,
                backgroundColor: color.surface,
                borderWidth: 1,
                borderColor: color.border,
                alignItems: "center",
                justifyContent: "center",
                overflow: "hidden",
              },
              pressed && { opacity: 0.7 },
            ]}
          >
            {portrait ? (
              <Image source={{ uri: portrait }} style={{ width: "100%", height: "100%" }} />
            ) : (
              <Txt variant="title" c={color.textMuted}>
                {initial}
              </Txt>
            )}
          </Pressable>
          <View style={{ flex: 1, gap: 2 }}>
            <Txt variant="title" numberOfLines={1}>
              {me.firstName || "Welcome"}
            </Txt>
            {email ? (
              <Txt variant="small" c={color.textMuted} numberOfLines={1}>
                {email}
              </Txt>
            ) : null}
            <View style={{ marginTop: space.xs, alignSelf: "flex-start" }}>
              <TextLink label={avatarUri ? "Your avatar" : "Create your avatar"} onPress={() => router.push("/avatar" as never)} />
            </View>
          </View>
        </View>

        {/* Two honest numbers, no tiles. The weekly score lives on Today, where it has context. */}
        <View style={{ flexDirection: "row", gap: space.xxxl, marginTop: space.xxl }}>
          <Figure value={String(habits.length)} label={habits.length === 1 ? "habit" : "habits"} />
          <Figure value={String(longestRun)} label={longestRun === 1 ? "day, longest run" : "days, longest run"} />
        </View>

        {/* What Kinextion can see */}
        <View style={{ marginTop: space.section }}>
          <Txt variant="title" accessibilityRole="header">
            What your guides can see
          </Txt>
          <Txt variant="body" c={color.textMuted} style={{ marginTop: space.sm }}>
            Only what you connect here. Each one can be disconnected at any time, and what it sent goes with it.
          </Txt>
        </View>

        <SectionTitle>Health and fitness</SectionTitle>
        <Divider />
        <PhoneHealthRow />
        <Row title="Your data" detail="Every reading your connected apps have sent, charted" onPress={() => router.push("/metrics" as never)} divider={false} />
        <Footnote>Strava, Oura, Whoop, Garmin and most watches can write to Apple Health, so one connection covers them.</Footnote>

        <SectionTitle>Calendar</SectionTitle>
        <Divider />
        <Providers list={CALENDARS} connections={connections} last />
        <Footnote>
          Connecting a calendar shares only the shape of your days: when the first thing starts, how much is booked, and where the longest gap is. Titles,
          people and places are dropped before anything is saved.
        </Footnote>
        <CalendarDetailSwitch />

        <SectionTitle>Music</SectionTitle>
        <Divider />
        <Row
          title="Where you listen"
          detail={LISTENING_APPS.find((a) => a.id === listening)?.label ?? "Choose Spotify, Apple Music or YouTube Music"}
          onPress={() => void chooseListeningApp()}
          divider={false}
        />
        <Footnote>Kinextion opens your music app and reads nothing from it.</Footnote>

        {connections.error ? (
          <View style={{ marginTop: space.md }}>
            <Notice>{connections.error}</Notice>
          </View>
        ) : null}

        <SectionTitle style={{ marginTop: space.section }}>Support</SectionTitle>
        <Divider />
        <Row
          title="Therapist starter pack"
          detail="Share real context with the therapist you already see"
          onPress={() => router.push("/therapist" as never)}
          divider={false}
        />

        <SectionTitle style={{ marginTop: space.section }}>Settings</SectionTitle>
        <Divider />
        {SETTINGS.map((s, i) => (
          <Row
            key={s.key}
            title={s.label}
            leading={<Ionicons name={s.icon} size={18} color={color.textMuted} />}
            onPress={() => router.push(s.route as never)}
            divider={i < SETTINGS.length - 1}
          />
        ))}

        <View style={{ marginTop: space.section }}>
          <Divider />
          <Action label="Sign out" onPress={confirmSignOut} />
          <Divider />
          <Action label="Delete account" c={color.red} onPress={confirmDeleteAccount} />
        </View>

        <View style={{ alignItems: "center", marginTop: space.section, gap: space.xs }}>
          <Txt variant="small" c={color.textFaint} style={{ fontFamily: font.serifItalic, fontSize: 15 }}>
            Made for people who are done starting over.
          </Txt>
          <Txt variant="small" c={color.textFaint}>
            Kinextion 0.1.0
          </Txt>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Figure({ value, label }: { value: string; label: string }) {
  return (
    <View accessible accessibilityLabel={`${value} ${label}`}>
      <Txt variant="figure">{value}</Txt>
      <Txt variant="small" c={color.textMuted}>
        {label}
      </Txt>
    </View>
  );
}

function Footnote({ children }: { children: string }) {
  return (
    <Txt variant="small" c={color.textMuted} style={{ marginTop: space.sm }}>
      {children}
    </Txt>
  );
}

/** An action, not a place: no chevron. Red only for the one that destroys something. */
function Action({ label, onPress, c = color.text }: { label: string; onPress: () => void; c?: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [{ paddingVertical: space.lg, minHeight: 52 }, pressed && { opacity: 0.55 }]}>
      <Txt variant="body" c={c}>
        {label}
      </Txt>
    </Pressable>
  );
}

// ─── Connections ──────────────────────────────────────────────────────────────

/** One fetch of the integrations list for the whole screen, shared by every section. */
function useConnections() {
  const api = useApi();
  const [data, setData] = useState<IntegrationsList | null>(null);
  const [busy, setBusy] = useState<IntegrationProvider | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setData(await api.listIntegrations());
    } catch {
      // Leave the last known state on screen rather than blanking it.
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const run = async (provider: IntegrationProvider, work: () => Promise<void>, fallback: string) => {
    setError(null);
    setBusy(provider);
    try {
      await work();
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : fallback);
    } finally {
      // Whatever happened, show what the server now holds: a connection that
      // was made but couldn't sync still exists, and should say so.
      await refresh();
      setBusy(null);
    }
  };

  const connect = (provider: IntegrationProvider) =>
    run(
      provider,
      async () => {
        const { authorizeUrl } = await api.startConnect(provider);
        if (DEMO_MODE) {
          // No OAuth round trip in the demo: the connection is already made.
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          return;
        }
        const result = await WebBrowser.openAuthSessionAsync(authorizeUrl, Linking.createURL("integrations/callback"));
        if (result.type === "success") {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          // Connected either way. If the first read fails, the row says so
          // and offers another try; it isn't a failed connection.
          await api.syncIntegration(provider).catch(() => undefined);
        }
      },
      "Couldn't connect. Try again."
    );

  // The server's reason is for the logs, not the person: it can be a raw provider error.
  const sync = (provider: IntegrationProvider) =>
    run(
      provider,
      () =>
        api.syncIntegration(provider).then(
          () => {},
          () => {
            throw new Error("Couldn't read it just now. Try again in a minute.");
          }
        ),
      "Couldn't read it just now. Try again in a minute."
    );
  const disconnect = (provider: IntegrationProvider) => run(provider, () => api.disconnectIntegration(provider).then(() => {}), "Couldn't disconnect. Try again.");

  return { data, busy, error, connect, sync, disconnect };
}

type Connections = ReturnType<typeof useConnections>;

function Providers({ list: all, connections, last }: { list: ReadonlyArray<ProviderMeta>; connections: Connections; last?: boolean }) {
  const { data, busy, connect, sync, disconnect } = connections;
  // A store build doesn't show a connection the server can't make yet (App
  // Review 2.1: no placeholders). Development builds keep the row, marked
  // "Not available yet", so it's clear what's left to set up.
  const list = __DEV__ ? all : all.filter((p) => data?.available[p.id] !== false || data?.integrations.some((c) => c.provider === p.id));

  return (
    <>
      {list.map((p, i) => {
        const connection = data?.integrations.find((c) => c.provider === p.id);
        const live = connection && connection.status !== "disconnected";
        // Assume it's available until the list says otherwise, so the row doesn't flicker.
        const available = data?.available[p.id] ?? true;
        const isBusy = busy === p.id;

        const detail = isBusy
          ? live
            ? "Working on it"
            : "Connecting"
          : connection?.status === "connected"
            ? connection.lastSyncedAt
              ? `Synced ${timeAgo(connection.lastSyncedAt)}`
              : "Connected, not synced yet"
            : connection?.status === "error"
              ? "Connected, but couldn't read it. Tap to try again"
              : available
                ? p.detail
                : "Not available yet";

        // A connected row opens its choices; an unconnected one has a single "Connect".
        const manage = () =>
          Alert.alert(p.label, undefined, [
            { text: "Sync now", onPress: () => void sync(p.id) },
            { text: "Disconnect", style: "destructive", onPress: () => void disconnect(p.id) },
            { text: "Cancel", style: "cancel" },
          ]);

        return (
          <Row
            key={p.id}
            title={p.label}
            detail={detail}
            onPress={live && !isBusy ? manage : undefined}
            accessibilityLabel={live ? `${p.label}, connected. Manage` : undefined}
            trailing={
              live ? (
                connection?.status === "error" ? (
                  <Ionicons name="alert-circle-outline" size={18} color={color.amber} />
                ) : (
                  <ConnectedMark />
                )
              ) : available && !isBusy ? (
                <TextLink label="Connect" onPress={() => void connect(p.id)} />
              ) : null
            }
            divider={!(last && i === list.length - 1)}
          />
        );
      })}
    </>
  );
}

function timeAgo(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(ms / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  return `${days} ${days === 1 ? "day" : "days"} ago`;
}

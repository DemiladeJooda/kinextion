import { useEffect, useState } from "react";
import { View } from "react-native";
import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as ScreenOrientation from "expo-screen-orientation";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { ClerkProvider, ClerkLoaded } from "@clerk/clerk-expo";
import { SafeAreaView } from "react-native-safe-area-context";
import { DEMO_MODE, useAuth } from "../lib/auth";

import { AppStateProvider } from "../lib/store";
import { HabitReminderSync } from "../components/HabitReminderSync";
import { tokenCache } from "../lib/clerk-token-cache";
import { useApi } from "../hooks/useApi";
import { ApiRequestError } from "../services/client";
import Animated, { FadeIn } from "react-native-reanimated";
import { BrandMark, Button, Txt } from "../components/ui";
import { color, radius, space, tint } from "../theme";
import { WidgetSync } from "../lib/widget";
import { useUsageStats } from "../lib/usage-stats";
import "../lib/apple-health"; // Registers the Apple Health reader. Asks for nothing.
// Per-weight imports, so only the four weights in use are bundled (not all 14).
import { useFonts } from "expo-font";
import { Newsreader_300Light } from "@expo-google-fonts/newsreader/300Light";
import { Newsreader_400Regular } from "@expo-google-fonts/newsreader/400Regular";
import { Newsreader_400Regular_Italic } from "@expo-google-fonts/newsreader/400Regular_Italic";
import { Newsreader_500Medium } from "@expo-google-fonts/newsreader/500Medium";
import * as SplashScreen from "expo-splash-screen";

// Hold the native splash until the serif is in, so titles never reflow from
// the system font into Newsreader on first paint.
void SplashScreen.preventAutoHideAsync().catch(() => {});

const CLERK_PUBLISHABLE_KEY =
  process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY ?? "";

if (!CLERK_PUBLISHABLE_KEY && !DEMO_MODE) {
  console.warn(
    "EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY is not set — sign-in will fail. See apps/mobile/.env.",
  );
}

/**
 * Redirects between the (auth) group, onboarding, and the tabs based on
 * sign-in state and whether the user has a completed profile. Runs once
 * Clerk has resolved a session; blocks nothing while it does.
 */
function AuthGate({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn, getToken } = useAuth();
  // Opens, time in the app and screens, for the team's usage report. Off in Privacy.
  useUsageStats(getToken, Boolean(isSignedIn));
  const api = useApi();
  const segments = useSegments();
  const router = useRouter();
  const [onboarded, setOnboarded] = useState<boolean | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [unreachable, setUnreachable] = useState(false);

  useEffect(() => {
    if (!isSignedIn) {
      setOnboarded(null);
      return;
    }
    let cancelled = false;
    let again: ReturnType<typeof setTimeout> | null = null;
    api
      .getMyProfile()
      .then((user) => {
        if (cancelled) return;
        setUnreachable(false);
        setOnboarded(user.profile?.onboardingComplete ?? false);
      })
      .catch((err) => {
        if (cancelled) return;
        // Only the server saying "no such person" means setup. Anything else
        // is a bad connection, and sending someone who's been here for months
        // back to "Hi, we're glad you're here" could overwrite their profile.
        if (isMissing(err)) return setOnboarded(false);
        setUnreachable(true);
        again = setTimeout(() => setAttempt((n) => n + 1), RETRY_MS);
      });
    return () => {
      cancelled = true;
      if (again) clearTimeout(again);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSignedIn, attempt]);

  useEffect(() => {
    if (!isLoaded) return;
    const inAuthGroup = segments[0] === "(auth)";

    if (!isSignedIn) {
      if (!inAuthGroup) router.replace("/(auth)/sign-in" as never);
      return;
    }

    if (onboarded === null) return; // still resolving profile

    const inOnboarding = segments[0] === "onboarding";

    if (!onboarded && !inOnboarding) {
      // Onboarding may have just finished — confirm with the server before
      // bouncing the user back to it.
      let cancelled = false;
      api
        .getMyProfile()
        .then((user) => {
          if (cancelled) return;
          if (user.profile?.onboardingComplete) setOnboarded(true);
          else router.replace("/onboarding" as never);
        })
        .catch((err) => {
          if (cancelled) return;
          if (isMissing(err)) return router.replace("/onboarding" as never);
          // Ask again from the top rather than guess.
          setOnboarded(null);
          setAttempt((n) => n + 1);
        });
      return () => {
        cancelled = true;
      };
    } else if (onboarded && (inAuthGroup || inOnboarding)) {
      router.replace("/(tabs)" as never);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoaded, isSignedIn, onboarded, segments, router]);

  if (!isLoaded || (isSignedIn && onboarded === null)) {
    return <BootScreen unreachable={unreachable} onRetry={() => setAttempt((n) => n + 1)} />;
  }

  return <>{children}</>;
}

/** How long before trying the connection again by itself. */
const RETRY_MS = 5000;

const isMissing = (err: unknown) => err instanceof ApiRequestError && err.status === 404;

/** Shown while the session and profile resolve — the brand, not a black frame. */
function BootScreen({ unreachable = false, onRetry }: { unreachable?: boolean; onRetry?: () => void }) {
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: color.bg,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Animated.View
        entering={FadeIn.duration(400)}
        style={{ alignItems: "center", gap: space.lg }}
      >
        <BrandMark size={84} />
        <Txt variant="title">Kinextion</Txt>
        {unreachable ? (
          <View style={{ alignItems: "center", gap: space.lg, paddingHorizontal: space.xxl }}>
            <Txt variant="body" c={color.textMuted} style={{ textAlign: "center" }}>
              We can&apos;t reach Kinextion right now. Everything you&apos;ve saved is safe, and we&apos;ll keep trying.
            </Txt>
            <Button label="Try again" variant="secondary" onPress={() => onRetry?.()} />
          </View>
        ) : null}
      </Animated.View>
    </View>
  );
}

export default function RootLayout() {
  /**
   * The app is portrait everywhere except a community response, which locks
   * landscape while you listen and restores portrait on the way out. The
   * native config has to allow rotation for that to be possible at all, so the
   * default is pinned here rather than in app.json.
   */
  const [fontsLoaded, fontError] = useFonts({
    Newsreader_300Light,
    Newsreader_400Regular,
    Newsreader_400Regular_Italic,
    Newsreader_500Medium,
  });
  const ready = fontsLoaded || !!fontError;
  useEffect(() => {
    if (ready) void SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  useEffect(() => {
    void ScreenOrientation.lockAsync(
      ScreenOrientation.OrientationLock.PORTRAIT_UP,
    ).catch(() => {});
  }, []);

  // A font that fails to load falls back to the system face rather than
  // keeping someone on the splash screen.
  if (!ready) return null;

  return (
    <SessionProvider>
      {/* GestureHandlerRootView must wrap the whole tree for Reanimated gestures
            and the swipe-back stack transitions to work on Android. */}
      <GestureHandlerRootView style={{ flex: 1 }}>
        <AppStateProvider>
          <StatusBar style="light" />
          <AuthGate>
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: color.bg },
                animation: "slide_from_right",
                // Defaults for every screen that turns its header on.
                headerStyle: { backgroundColor: color.bg },
                headerTintColor: color.text,
                headerTitleStyle: { fontWeight: "600", fontSize: 17 },
                headerShadowVisible: false,
                headerBackTitle: "Back",
              }}
            >
              <Stack.Screen name="(auth)" options={{ animation: "fade" }} />
              <Stack.Screen name="(tabs)" />
              <Stack.Screen
                name="onboarding/index"
                options={{ animation: "fade" }}
              />
              <Stack.Screen
                name="chat/[persona]"
                options={{ headerShown: true }}
              />
              {/* Feature screens set their own header options per screen. */}
              <Stack.Screen
                name="features/referee"
                options={{ headerShown: true }}
              />
              <Stack.Screen
                name="features/form"
                options={{ headerShown: true }}
              />
              <Stack.Screen
                name="features/exercise/[id]"
                options={{ headerShown: true }}
              />
              <Stack.Screen
                name="features/plans"
                options={{ headerShown: true }}
              />
              <Stack.Screen
                name="features/plan/[id]"
                options={{ headerShown: true }}
              />
              <Stack.Screen
                name="features/environment"
                options={{ headerShown: true }}
              />
              <Stack.Screen
                name="features/pose"
                options={{ headerShown: true }}
              />
              <Stack.Screen
                name="therapist/index"
                options={{ headerShown: true }}
              />
              <Stack.Screen
                name="therapist/report/[id]"
                options={{ headerShown: true }}
              />
              <Stack.Screen
                name="discover/map"
                options={{ headerShown: true }}
              />
              <Stack.Screen
                name="discover/group/[id]"
                options={{ headerShown: true }}
              />
              <Stack.Screen
                name="discover/response/[id]"
                options={{ headerShown: false }}
              />
              <Stack.Screen
                name="discover/feed"
                options={{ headerShown: false }}
              />
              <Stack.Screen
                name="discover/conversations"
                options={{ headerShown: false }}
              />
              <Stack.Screen
                name="avatar/index"
                options={{ headerShown: true }}
              />
              <Stack.Screen
                name="avatar/create"
                options={{ headerShown: true }}
              />
              <Stack.Screen
                name="admissions/index"
                options={{ headerShown: true }}
              />
              {/* Habit builder and check-in set their own titles per screen. */}
              <Stack.Screen name="habit/new" options={{ headerShown: true }} />
              <Stack.Screen name="habit/negotiate" options={{ headerShown: true }} />
              <Stack.Screen
                name="habit/suggest"
                options={{ headerShown: true }}
              />
              <Stack.Screen
                name="habit/discover"
                options={{ headerShown: true }}
              />
              <Stack.Screen name="habit/[id]" options={{ headerShown: true }} />
              <Stack.Screen
                name="habit/starter"
                options={{ headerShown: true }}
              />
              <Stack.Screen
                name="workout/log"
                options={{ headerShown: true }}
              />
              <Stack.Screen
                name="recommendations/index"
                options={{ headerShown: true }}
              />
              <Stack.Screen
                name="metrics/index"
                options={{ headerShown: true }}
              />
              <Stack.Screen
                name="settings/edit"
                options={{ headerShown: true }}
              />
              <Stack.Screen
                name="settings/notifications"
                options={{ headerShown: true }}
              />
              <Stack.Screen
                name="settings/privacy"
                options={{ headerShown: true }}
              />
              <Stack.Screen
                name="settings/habits"
                options={{ headerShown: true }}
              />
              <Stack.Screen
                name="settings/about"
                options={{ headerShown: true }}
              />
              <Stack.Screen
                name="settings/blocked"
                options={{ headerShown: true }}
              />
              <Stack.Screen name="simulate" options={{ headerShown: true }} />
              <Stack.Screen name="away" options={{ headerShown: true }} />
              <Stack.Screen name="quick-log" options={{ animation: "none" }} />
              <Stack.Screen
                name="settings/help"
                options={{ headerShown: true }}
              />
              <Stack.Screen
                name="checkin/index"
                options={{
                  headerShown: true,
                  presentation: "modal",
                  animation: "slide_from_bottom",
                }}
              />
            </Stack>
          </AuthGate>
          <HabitReminderSync />
          <WidgetSync />
          {DEMO_MODE ? <DemoBadge /> : null}
        </AppStateProvider>
      </GestureHandlerRootView>
    </SessionProvider>
  );
}

/** Clerk in real builds; nothing in demo mode, where sessions are faked. */
function SessionProvider({ children }: { children: React.ReactNode }) {
  if (DEMO_MODE) return <>{children}</>;
  return (
    <ClerkProvider
      publishableKey={CLERK_PUBLISHABLE_KEY}
      tokenCache={tokenCache}
    >
      <ClerkLoaded>{children}</ClerkLoaded>
    </ClerkProvider>
  );
}

/** Small, always-visible marker so nobody mistakes sample data for real users. */
function DemoBadge() {
  return (
    <SafeAreaView
      pointerEvents="none"
      edges={["top"]}
      style={{ position: "absolute", top: 0, right: space.md }}
    >
      <View
        style={{
          marginTop: 2,
          paddingHorizontal: space.sm,
          paddingVertical: 2,
          borderRadius: radius.sm,
          backgroundColor: tint(color.amber, 0.16),
        }}
      >
        <Txt variant="mono" c={color.amber}>
          Demo
        </Txt>
      </View>
    </SafeAreaView>
  );
}

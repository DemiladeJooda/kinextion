import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Platform, type ColorValue } from "react-native";
import { BlurView } from "expo-blur";

import { color, space } from "../../theme";

/**
 * Tab bar.
 *
 * Translucent over the content on iOS so scrolled content shows through, the
 * way native tab bars behave. Android falls back to a solid fill, where blur
 * is expensive and inconsistent.
 *
 * One signal for "you are here": the filled icon in ivory. Colour is reserved
 * for meaning elsewhere in the app, so the active tab doesn't borrow a
 * category colour, and there's no extra dot.
 */
export default function TabLayout() {
  const useBlur = Platform.OS === "ios";

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: color.text,
        tabBarInactiveTintColor: color.textFaint,
        tabBarStyle: {
          position: useBlur ? "absolute" : "relative",
          backgroundColor: useBlur ? "transparent" : color.surface,
          borderTopColor: color.border,
          borderTopWidth: Platform.OS === "ios" ? 0.5 : 1,
          paddingTop: space.xs,
          elevation: 0,
        },
        tabBarBackground: useBlur
          ? () => (
              <BlurView intensity={50} tint="dark" style={{ flex: 1, backgroundColor: "rgba(15,14,12,0.7)" }} />
            )
          : undefined,
        tabBarLabelStyle: { fontSize: 10, fontWeight: "500" },
      }}
    >
      {/* Hidden — exists only so "/(tabs)" has a route to resolve to; it
          immediately redirects into the Today tab below. */}
      <Tabs.Screen name="index" options={{ href: null }} />
      <Tabs.Screen
        name="habits"
        options={{
          title: "Today",
          tabBarIcon: ({ color: c, focused }) => <TabIcon name={focused ? "today" : "today-outline"} c={c} />,
        }}
      />
      <Tabs.Screen
        name="chat"
        options={{
          title: "Guides",
          tabBarIcon: ({ color: c, focused }) => (
            <TabIcon name={focused ? "chatbubbles" : "chatbubbles-outline"} c={c} />
          ),
        }}
      />
      <Tabs.Screen
        name="pocket"
        options={{
          title: "Tools",
          tabBarIcon: ({ color: c, focused }) => <TabIcon name={focused ? "scan" : "scan-outline"} c={c} />,
        }}
      />
      <Tabs.Screen
        name="community"
        options={{
          title: "Community",
          tabBarIcon: ({ color: c, focused }) => <TabIcon name={focused ? "people" : "people-outline"} c={c} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "You",
          tabBarIcon: ({ color: c, focused }) => (
            <TabIcon name={focused ? "person-circle" : "person-circle-outline"} c={c} />
          ),
        }}
      />
    </Tabs>
  );
}

function TabIcon({ name, c }: { name: keyof typeof Ionicons.glyphMap; c: ColorValue }) {
  // RN 0.88's ColorValue also allows null/number, which the icon type doesn't.
  return <Ionicons name={name} size={24} color={c as string} />;
}

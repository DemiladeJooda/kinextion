/**
 * Tools — the camera features, grouped by what you'd use them for.
 *
 * These used to be five identical tinted cards, each with an icon tile in a
 * colour that meant nothing in particular. They're now rows under the three
 * questions they answer, in the same quiet type as everything else. They're
 * also where "Working it out" sends people for evidence: a guide looking into
 * a sore back may ask for a look at a squat or at a desk.
 */

import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { TAB_BAR_CLEARANCE, Badge, Label, Row, ScreenHeader, Txt } from "../../components/ui";
import { color, space } from "../../theme";

type Tool = {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  body: string;
  href: string;
  beta?: boolean;
};

const GROUPS: { label: string; tools: Tool[] }[] = [
  {
    label: "How you move",
    tools: [
      {
        icon: "body-outline",
        title: "Form check",
        body: "Each checkpoint of a lift, scored with the reason.",
        href: "/features/form",
      },
      {
        icon: "pulse-outline",
        title: "Live pose",
        body: "A skeleton over your movement as it happens.",
        href: "/features/pose-preview",
        beta: true,
      },
    ],
  },
  {
    label: "Where you live and work",
    tools: [
      {
        icon: "scan-outline",
        title: "Your space",
        body: "Reads a room or a desk and names what to change.",
        href: "/features/environment",
      },
    ],
  },
  {
    label: "Play",
    tools: [
      {
        icon: "videocam-outline",
        title: "Referee",
        body: "Calls the play, and shows you why.",
        href: "/features/referee",
      },
      {
        icon: "person-circle-outline",
        title: "Your avatar",
        body: "A likeness of you, doing the thing.",
        href: "/avatar",
      },
    ],
  },
];

export default function ToolsScreen() {
  const router = useRouter();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.bg }} edges={["top"]}>
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: space.gutter,
          paddingTop: space.xxl,
          paddingBottom: TAB_BAR_CLEARANCE,
        }}
        showsVerticalScrollIndicator={false}
      >
        <ScreenHeader title="Tools" subtitle="Point the camera. Kinextion tells you what it sees." />

        <View style={{ gap: space.section, marginTop: space.lg }}>
          {GROUPS.map((g) => (
            <View key={g.label}>
              <Label>{g.label}</Label>
              <View style={{ marginTop: space.xs }}>
                {g.tools.map((t, i) => (
                  <Row
                    key={t.title}
                    title={t.title}
                    detail={t.body}
                    divider={i < g.tools.length - 1}
                    leading={<Ionicons name={t.icon} size={22} color={color.textMuted} />}
                    trailing={
                      <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
                        {t.beta ? <Badge label="Beta" accent={color.textMuted} /> : null}
                        <Ionicons name="chevron-forward" size={16} color={color.textFaint} />
                      </View>
                    }
                    onPress={() => router.push(t.href as never)}
                  />
                ))}
              </View>
            </View>
          ))}
        </View>

        <Txt variant="small" c={color.textFaint} style={{ marginTop: space.section }}>
          What the camera sees is analysed and then discarded. Nothing is saved unless you choose to share it.
        </Txt>
      </ScrollView>
    </SafeAreaView>
  );
}

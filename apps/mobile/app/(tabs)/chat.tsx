/**
 * Guides — who to talk to, and what each is for.
 *
 * Each guide is a short editorial block rather than a card: the name in the
 * serif, one sentence on what they do, and what to bring them. The whole block
 * opens the conversation. "Working it out" is said here plainly, because it's
 * the thing a general chatbot can't do and people won't guess it exists.
 */

import { Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { GUIDES, type GuideId } from "@kinextion/ai-core";

import { TAB_BAR_CLEARANCE, Divider, Label, ScreenHeader, Txt } from "../../components/ui";
import { color, guideColor as GUIDE_COLOR, space } from "../../theme";

/** What each guide is for, in the user's language rather than the brand's. */
const GUIDE_DETAIL: Record<GuideId, { blurb: string; bring: string[] }> = {
  altheo: {
    blurb: "Plans around your actual week, and changes the plan when the week changes.",
    bring: ["A back, knee or shoulder that keeps bothering you", "Training and recovery", "A habit that keeps slipping"],
  },
  kairo: {
    blurb: "Listens first. Helps you notice what's underneath, without rushing you.",
    bring: ["Sleep that won't settle", "Stress, overwhelm, low weeks", "Why consistency keeps breaking"],
  },
};

export default function GuidesScreen() {
  const router = useRouter();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.bg }} edges={["top"]}>
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: space.gutter, paddingTop: space.xxl, paddingBottom: TAB_BAR_CLEARANCE }}
        showsVerticalScrollIndicator={false}
      >
        <ScreenHeader title="Guides" subtitle="Two voices. One memory of you." />

        <View style={{ marginTop: space.lg }}>
          {(Object.keys(GUIDE_DETAIL) as GuideId[]).map((id, i) => {
            const g = GUIDES[id];
            const d = GUIDE_DETAIL[id];
            return (
              <View key={id}>
                {i > 0 ? <Divider /> : null}
                <Pressable
                  onPress={() => router.push(`/chat/${id}` as never)}
                  accessibilityRole="button"
                  accessibilityLabel={`Talk to ${g.name}. ${g.role}.`}
                  style={({ pressed }) => [{ paddingVertical: space.xxl, gap: space.md }, pressed && { opacity: 0.6 }]}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: GUIDE_COLOR[id] }} />
                    <Txt variant="title" style={{ flex: 1 }}>
                      {g.name}
                    </Txt>
                    <Ionicons name="chevron-forward" size={18} color={color.textFaint} />
                  </View>
                  <Txt variant="small" c={color.textMuted}>
                    {g.role}
                  </Txt>
                  <Txt variant="body">{d.blurb}</Txt>
                  <View style={{ gap: space.xs, marginTop: space.xs }}>
                    <Txt variant="small" c={color.textMuted}>
                      Bring them
                    </Txt>
                    {d.bring.map((item) => (
                      <Txt key={item} variant="body" c={color.textMuted}>
                        {item}
                      </Txt>
                    ))}
                  </View>
                </Pressable>
              </View>
            );
          })}
        </View>

        <Divider />
        <View style={{ marginTop: space.xxl, gap: space.xl }}>
          <View style={{ gap: space.xs }}>
            <Label>Working it out</Label>
            <Txt variant="body" c={color.textMuted}>
              Bring either guide something that keeps happening. They&apos;ll look at what they already know about your
              days, ask a question or two, suggest one change to try for a week, and check back.
            </Txt>
          </View>
          <View style={{ gap: space.xs }}>
            <Label>Not a substitute for care</Label>
            <Txt variant="body" c={color.textMuted}>
              Neither guide is a doctor or a therapist. If something sounds serious, they&apos;ll say so and point you to
              someone who can help.
            </Txt>
          </View>
          <View style={{ gap: space.xs }}>
            <Label>What they see</Label>
            <Txt variant="body" c={color.textMuted}>
              Your habits, check-ins, connected apps and what you&apos;ve told them, as set in You. Replies are written by
              Claude, an AI model made by Anthropic, which receives the context each reply uses. Nothing you
              say here is shared with your community.
            </Txt>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

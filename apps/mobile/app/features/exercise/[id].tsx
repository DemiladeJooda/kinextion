/**
 * One exercise: see it done (by you, if you have an avatar), read how, then
 * have the camera watch.
 */

import { useEffect, useState } from "react";
import { Linking, Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import type { ExerciseForm, FoundExercise } from "@kinextion/shared";

import { Demonstration } from "../../../components/pose/Demonstration";
import { PoseCamera } from "../../../components/pose/PoseCamera";
import { Button, Label, Notice, Row, TextLink, Txt } from "../../../components/ui";
import { exerciseById, forgetExercise } from "../../../lib/forms";
import { noteActivity } from "../../../lib/activity";
import { useApi } from "../../../hooks/useApi";
import { brand, color, space } from "../../../theme";

export default function ExerciseScreen() {
  const router = useRouter();
  const api = useApi();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [entry, setEntry] = useState<{ exercise: ExerciseForm; found: FoundExercise | null } | null | undefined>(undefined);
  const [watching, setWatching] = useState(false);
  const [tip, setTip] = useState<number | null>(null);

  useEffect(() => {
    void exerciseById(id).then(setEntry);
  }, [id]);

  const header = <Stack.Screen options={{ title: "", headerStyle: { backgroundColor: color.bg }, headerShadowVisible: false, headerTintColor: color.text, headerBackTitle: "Form Control" }} />;

  if (!entry) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: color.bg, padding: space.gutter }} edges={["bottom"]}>
        {header}
        {entry === null ? <Txt variant="body">That exercise isn't on this phone any more. Search for it again.</Txt> : null}
      </SafeAreaView>
    );
  }

  const { exercise, found } = entry;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.bg }} edges={["bottom"]}>
      {header}
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.gutter, paddingBottom: space.xxxl }} showsVerticalScrollIndicator={false}>
        <Txt variant="display" accessibilityRole="header">
          {exercise.name}
        </Txt>
        <Txt variant="small" c={color.textMuted} style={{ marginTop: space.xs }}>
          {exercise.gear}. Film from the {exercise.view}.
        </Txt>

        <View style={{ marginTop: space.xl }}>
          {watching ? (
            <PoseCamera exercise={exercise} />
          ) : (
            <>
              <Demonstration exercise={exercise} found={found} active={tip} />
              <Button label="Check my form" icon="videocam-outline" style={{ marginTop: space.lg }} onPress={() => {
                  setWatching(true);
                  noteActivity(api, { tool: "form", title: `Checked their ${exercise.name.toLowerCase()} form with the camera` });
                }} />
            </>
          )}
        </View>

        {exercise.tips.length > 0 ? (
          <View style={{ marginTop: space.section }}>
            <Label>Often missed, and what helps</Label>
            {exercise.tips.map((t, i) => (
              <Pressable
                key={t.at}
                onPress={() => setTip((now) => (now === i ? null : i))}
                accessibilityRole="button"
                accessibilityLabel={`${i + 1}. Often missed: ${t.miss} Try this: ${t.trick}`}
                accessibilityHint="Points to it on the picture"
                style={{ flexDirection: "row", gap: space.lg, marginTop: space.lg }}
              >
                <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: brand.purple, alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderColor: tip === i ? "#FFFFFF" : "transparent" }}>
                  <Txt variant="bodyStrong" c="#FFFFFF" style={{ fontSize: 13, lineHeight: 16 }}>
                    {String(i + 1)}
                  </Txt>
                </View>
                <View style={{ flex: 1, gap: 3 }}>
                  <Txt variant="small" c={color.textMuted}>
                    {t.miss}
                  </Txt>
                  <Txt variant="body">{t.trick}</Txt>
                </View>
              </Pressable>
            ))}
          </View>
        ) : null}

        <View style={{ marginTop: space.section, gap: space.lg }}>
          <Label>How to do it</Label>
          {exercise.steps.map((step, i) => (
            <View key={step} style={{ flexDirection: "row", gap: space.lg }}>
              <Txt variant="title" c={color.green} style={{ width: 20 }}>
                {String(i + 1)}
              </Txt>
              <Txt variant="body" style={{ flex: 1, paddingTop: 4 }}>
                {step}
              </Txt>
            </View>
          ))}
          <Notice accent={color.amber} icon="alert-circle-outline">
            {`Common mistake: ${exercise.avoid}`}
          </Notice>
        </View>

        <View style={{ marginTop: space.section }}>
          <Label>What the camera looks for</Label>
          <View style={{ marginTop: space.sm }}>
            {exercise.checks.map((c) => (
              <Row key={c.name} title={c.name} detail={c.good.charAt(0).toUpperCase() + c.good.slice(1)} />
            ))}
          </View>
        </View>

        {found ? (
          <View style={{ marginTop: space.section }}>
            <Label>Where this came from</Label>
            <Txt variant="small" c={color.textMuted} style={{ marginTop: space.sm }}>
              Found online and written up by AI in our own words. These pages came up in the search:
            </Txt>
            {found.sources.map((s) => (
              <Row key={s.url} title={s.title} detail={new URL(s.url).host.replace(/^www\./, "")} onPress={() => void Linking.openURL(s.url)} trailing={<Ionicons name="open-outline" size={16} color={color.textFaint} />} />
            ))}
            <View style={{ marginTop: space.lg, alignSelf: "flex-start" }}>
              <TextLink muted label="Remove from this phone" onPress={() => void forgetExercise(exercise.id).then(() => router.back())} />
            </View>
          </View>
        ) : null}

        <Txt variant="small" c={color.textFaint} style={{ marginTop: space.xxl }}>
          General guidance, not medical advice. Check with a doctor before starting something new if you have a health condition or
          an injury. Stop if something hurts.
        </Txt>
      </ScrollView>
    </SafeAreaView>
  );
}

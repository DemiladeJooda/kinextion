/**
 * New habit — the chooser, and the blank form.
 *
 * Three ways in, because "type the name of a habit" only works if you already
 * know what you want. Most people don't; they know their day is a mess and
 * they'd like it to be less of one. Two of the three routes start from what
 * Kinextion already knows rather than from an empty text field.
 *
 * The form lives inline rather than on its own route so "from scratch" doesn't
 * add a second screen to back out of.
 *
 * Composition: one way in is the focal one (working it out with Althea, the
 * route most likely to end in a habit the right size); the rest are rows on
 * the page. No icon tiles, no colour per option.
 */

import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack, useRouter } from "expo-router";
import Animated, { FadeIn } from "react-native-reanimated";

import {
  HabitForm,
  emptyHabitForm,
  toCreateInput,
  type HabitFormValues,
} from "../../components/HabitForm";
import { BUILDING_SOFT_LIMIT } from "@kinextion/shared";
import { Button, Divider, Row, ScreenHeader, TextLink, Txt } from "../../components/ui";
import { useAppState } from "../../lib/store";
import { color, guideColor, space } from "../../theme";

export default function NewHabitScreen() {
  const router = useRouter();
  const { addHabit, habits } = useAppState();
  const building = habits.filter((h) => h.status === "building").length;

  const [mode, setMode] = useState<"choose" | "build">("choose");
  const [values, setValues] = useState<HabitFormValues>(emptyHabitForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSave = async () => {
    setSaving(true);
    setError(null);
    try {
      await addHabit(toCreateInput(values));
      router.back();
    } catch {
      setError("Couldn't save that habit. Try again.");
      setSaving(false);
    }
  };

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: color.bg }}
      edges={["bottom"]}
    >
      <Stack.Screen
        options={{
          title: "",
          headerStyle: { backgroundColor: color.bg },
          headerShadowVisible: false,
          headerTintColor: color.text,
          headerBackTitle: "Back",
        }}
      />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: space.gutter,
            paddingTop: space.md,
            paddingBottom: space.section,
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {mode === "choose" ? (
            <>
              <ScreenHeader
                title="Add a habit"
                subtitle={
                  habits.length === 0
                    ? "Start with one. One kept beats five abandoned."
                    : "Pick the easiest way in."
                }
              />

              {/* A nudge, never a block: three in progress is plenty to
                  build at once. Our own call, so the copy doesn't cite a study. */}
              {building >= BUILDING_SOFT_LIMIT ? (
                <View style={{ borderLeftWidth: 2, borderLeftColor: color.amber, paddingLeft: space.lg, marginBottom: space.xxxl, gap: space.xs }}>
                  <Txt variant="bodyStrong">You&apos;re building {building} already</Txt>
                  <Txt variant="small" c={color.textMuted}>
                    That&apos;s plenty to build at once. Want to make one of them smaller instead? You can still add another below.
                  </Txt>
                  <View style={{ alignSelf: "flex-start", marginTop: space.xs }}>
                    <TextLink label="Back to my habits" onPress={() => router.back()} />
                  </View>
                </View>
              ) : null}

              {/* The focal way in. */}
              <Animated.View entering={FadeIn.duration(400)}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
                  <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: guideColor.altheo }} />
                  <Txt variant="label" c={color.textMuted}>
                    Althea
                  </Txt>
                </View>
                <Txt variant="title" style={{ marginTop: space.sm }}>
                  Tell her what you want to try.
                </Txt>
                <Txt variant="body" c={color.textMuted} style={{ marginTop: space.sm }}>
                  She&apos;ll push back, shrink it or stretch it until it&apos;s the right size for you.
                </Txt>
                <Button label="Work it out with Althea" style={{ marginTop: space.xl }} onPress={() => router.push("/habit/negotiate" as never)} />
              </Animated.View>

              <Animated.View entering={FadeIn.duration(400).delay(120)} style={{ marginTop: space.section }}>
                <Txt variant="label" c={color.textMuted} style={{ marginBottom: space.sm }}>
                  Other ways in
                </Txt>
                <Divider />
                <Row
                  title="Pick from a short list"
                  detail="A few ready-made habits for your goal, each already small and attached to part of your day."
                  onPress={() => router.push("/habit/starter" as never)}
                />
                <Row
                  title="Suggest some for me"
                  detail="Reads your goals, what's working, your check-ins and anything you've connected, then proposes a few with the reason for each."
                  onPress={() => router.push("/habit/suggest" as never)}
                />
                <Row
                  title="Talk it through"
                  detail="Describe your day out loud, using the mic on your keyboard. It asks a couple of questions, then drafts habits that fit round it."
                  onPress={() => router.push("/habit/discover" as never)}
                />
                <Row title="I know what I want" detail="Straight to the builder: when it happens, the tiny version, how often." onPress={() => setMode("build")} divider={false} />
              </Animated.View>
            </>
          ) : (
            <>
              <ScreenHeader
                title="New habit"
                subtitle="Five short steps. Each one makes it more likely to hold."
              />
              <HabitForm
                isNew
                values={values}
                onChange={setValues}
                onSubmit={() => void onSave()}
                submitLabel="Create habit"
                saving={saving}
                error={error}
              />
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/**
 * How a small habit adds up to the big thing.
 *
 * People tell their guides a lot: what they want, what they're carrying, who
 * it's for. Then they agree to something small, and the two can feel
 * unrelated. This draws the line between them, from today's tiny version up
 * to the person they said they want to become, and backs it with one real
 * finding (packages/shared/src/habits/evidence.ts) so they can trust the
 * small step. Every finding is sourced and credited; nothing is generated.
 *
 * Used where a habit is promised (onboarding, negotiate) and on its page.
 */

import { Linking, Pressable, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import { HABIT_FORMATION, evidenceFor, type Evidence, type HabitText } from "@kinextion/shared";

import { Txt } from "./ui";
import { color, font, radius, space, tint } from "../theme";

export interface PathStep {
  label: string;
  text: string;
}

/**
 * The steps, smallest first. Leaves out any it has nothing honest to say for,
 * so a habit with no reason saved still shows today and the habit itself.
 */
export function pathSteps({ tiny, name, days, identity, why }: { tiny?: string | null; name: string; days?: string; identity?: string | null; why?: string | null }): PathStep[] {
  return [
    tiny ? { label: "Today", text: tiny } : null,
    { label: "This habit", text: days ? `${name}, ${days}` : name },
    identity ? { label: "Who it makes you", text: identity } : null,
    why ? { label: "What it's for", text: why } : null,
  ].filter((s): s is PathStep => s !== null);
}

export function HabitPath({ steps, accent, delay = 0 }: { steps: PathStep[]; accent: string; delay?: number }) {
  return (
    <View accessible accessibilityLabel={`How it adds up: ${steps.map((s) => `${s.label}, ${s.text}`).join(". Then ")}`}>
      {steps.map((s, i) => {
        const last = i === steps.length - 1;
        // Each step a little more present than the one before: the small thing leads to the big one.
        const weight = 0.45 + (0.55 * i) / Math.max(1, steps.length - 1);
        return (
          <Animated.View key={s.label} entering={FadeInDown.delay(delay + i * 140).duration(450)} style={{ flexDirection: "row", gap: space.lg }}>
            <View style={{ width: 14, alignItems: "center" }}>
              <View style={{ width: last ? 12 : 8, height: last ? 12 : 8, borderRadius: 6, marginTop: last ? 5 : 7, backgroundColor: tint(accent, weight) }} />
              {last ? null : <View style={{ flex: 1, width: 1, marginVertical: space.xs, backgroundColor: tint(accent, 0.35) }} />}
            </View>
            <View style={{ flex: 1, paddingBottom: last ? 0 : space.lg }}>
              <Txt variant="small" c={color.textFaint}>
                {s.label}
              </Txt>
              <Txt
                variant="body"
                c={last ? color.text : color.textMuted}
                style={last ? { fontFamily: font.serifItalic, fontSize: 19, lineHeight: 26, marginTop: 2 } : { marginTop: 2 }}
              >
                {s.text}
              </Txt>
            </View>
          </Animated.View>
        );
      })}
    </View>
  );
}

/** One finding, credited, with a way to read the paper. */
export function EvidenceNote({ evidence, accent }: { evidence: Evidence; accent: string }) {
  return (
    <View style={{ borderLeftWidth: 2, borderLeftColor: tint(accent, 0.6), paddingLeft: space.lg, paddingVertical: space.xs }}>
      <Txt variant="body" c={color.text}>
        {evidence.finding}
      </Txt>
      <Pressable
        onPress={() => void Linking.openURL(evidence.url)}
        accessibilityRole="link"
        accessibilityLabel={`Read the study: ${evidence.credit}, ${evidence.journal}`}
        hitSlop={8}
        style={({ pressed }) => [{ flexDirection: "row", alignItems: "center", gap: space.xs, marginTop: space.sm, alignSelf: "flex-start" }, pressed && { opacity: 0.5 }]}
      >
        <Txt variant="small" c={color.textMuted}>
          {evidence.credit}, {evidence.journal}
        </Txt>
        <Ionicons name="arrow-up-outline" size={12} color={color.textMuted} style={{ transform: [{ rotate: "45deg" }] }} />
      </Pressable>
    </View>
  );
}

/**
 * The whole story for one habit: the path, what the research says it can do,
 * and why small and steady is the way there.
 */
export function HabitStory({ habit, steps, accent, delay = 0 }: { habit: HabitText; steps: PathStep[]; accent: string; delay?: number }) {
  const evidence = evidenceFor(habit);
  return (
    <View style={{ gap: space.xxl }}>
      <View>
        <Txt variant="label" c={color.textMuted} style={{ marginBottom: space.md }}>
          How it adds up
        </Txt>
        <HabitPath steps={steps} accent={accent} delay={delay} />
      </View>
      <Animated.View entering={FadeInDown.delay(delay + steps.length * 140 + 120).duration(450)} style={{ gap: space.lg }}>
        <Txt variant="label" c={color.textMuted}>
          What the research says
        </Txt>
        <EvidenceNote evidence={evidence} accent={accent} />
        <View style={{ borderRadius: radius.md, backgroundColor: color.surface, padding: space.lg }}>
          <Txt variant="small" c={color.textMuted}>
            Step by step is how it works. {HABIT_FORMATION.finding}
          </Txt>
          <Pressable onPress={() => void Linking.openURL(HABIT_FORMATION.url)} accessibilityRole="link" hitSlop={8} style={({ pressed }) => [{ marginTop: space.xs, alignSelf: "flex-start" }, pressed && { opacity: 0.5 }]}>
            <Txt variant="small" c={color.textFaint}>
              {HABIT_FORMATION.credit}
            </Txt>
          </Pressable>
        </View>
      </Animated.View>
    </View>
  );
}

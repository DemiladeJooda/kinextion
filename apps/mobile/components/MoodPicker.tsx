/**
 * How are you feeling, in five taps.
 *
 * Words on a rising scale instead of emoji faces, and one neutral colour
 * instead of red-to-purple: a hard day isn't an error state, and a face
 * someone didn't choose shouldn't speak for them. The bar height carries the
 * scale, so it reads without colour at all.
 */

import { Pressable, View } from "react-native";
import * as Haptics from "expo-haptics";
import Animated, { useAnimatedStyle, withSpring } from "react-native-reanimated";

import { Txt } from "./ui";
import { color, motion, radius, space } from "../theme";

export const MOODS = [
  { label: "Rough", value: 2 },
  { label: "Low", value: 4 },
  { label: "Okay", value: 6 },
  { label: "Good", value: 8 },
  { label: "Great", value: 10 },
] as const;

/** The word for a stored 1–10 mood, lower-cased for use mid-sentence. */
export function moodWord(value: number | null | undefined): string | null {
  if (value == null) return null;
  const i = Math.min(4, Math.max(0, Math.round(value / 2) - 1));
  return MOODS[i].label.toLowerCase();
}

export function MoodPicker({
  value,
  onPick,
  disabled,
  accent = color.text,
}: {
  /** The picked 1–10 value, or null. */
  value: number | null;
  onPick: (value: number) => void;
  disabled?: boolean;
  accent?: string;
}) {
  return (
    <View style={{ flexDirection: "row", gap: space.sm }} accessibilityRole="radiogroup">
      {MOODS.map((m, i) => (
        <MoodOption
          key={m.label}
          label={m.label}
          step={i}
          selected={value === m.value}
          dimmed={value !== null && value !== m.value}
          disabled={disabled}
          accent={accent}
          onPress={() => {
            void Haptics.selectionAsync();
            onPick(m.value);
          }}
        />
      ))}
    </View>
  );
}

function MoodOption({
  label,
  step,
  selected,
  dimmed,
  disabled,
  accent,
  onPress,
}: {
  label: string;
  step: number;
  selected: boolean;
  dimmed: boolean;
  disabled?: boolean;
  accent: string;
  onPress: () => void;
}) {
  const bar = useAnimatedStyle(() => ({
    opacity: withSpring(dimmed ? 0.35 : 1, motion.spring),
  }));

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled: !!disabled }}
      style={({ pressed }) => [{ flex: 1, alignItems: "center", gap: space.sm }, pressed && { opacity: 0.6 }]}
    >
      <View style={{ height: 40, justifyContent: "flex-end", alignSelf: "stretch" }}>
        <Animated.View
          style={[
            {
              height: 12 + step * 7,
              borderRadius: radius.sm / 2,
              backgroundColor: selected ? accent : color.surfaceAlt,
            },
            bar,
          ]}
        />
      </View>
      <Txt variant="small" c={selected ? color.text : color.textMuted} style={selected ? { fontWeight: "600" } : null}>
        {label}
      </Txt>
    </Pressable>
  );
}

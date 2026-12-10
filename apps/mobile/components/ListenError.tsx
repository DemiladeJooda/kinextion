/**
 * Why a guide couldn't hear you, said plainly. When the microphone is off it
 * is also the way to turn it on: iOS only asks once, so after "Don't Allow"
 * the switch lives in the phone's Settings.
 */

import { Linking, Pressable } from "react-native";

import { Txt } from "./ui";
import { MIC_OFF } from "../lib/voice";
import { color, space } from "../theme";

export function ListenError({ error }: { error: string }) {
  const line = (
    <Txt variant="small" c={color.textMuted} style={{ textAlign: "center" }}>
      {error}
    </Txt>
  );
  if (error !== MIC_OFF) return line;
  return (
    <Pressable onPress={() => void Linking.openSettings()} accessibilityRole="link" accessibilityHint="Opens this app's settings" hitSlop={10} style={{ gap: space.xs }}>
      {line}
      <Txt variant="small" c={color.text} style={{ textAlign: "center", textDecorationLine: "underline" }}>
        Open Settings
      </Txt>
    </Pressable>
  );
}

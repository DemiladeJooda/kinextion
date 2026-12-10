/** Which of the two positions is showing. */

import { View } from "react-native";

import { Txt } from "../ui";
import { radius, space } from "../../theme";

export function PoseCaptions({ second, hold }: { second: boolean; hold: boolean }) {
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: space.md, top: space.md, flexDirection: "row", gap: space.xs }}>
      {(hold ? ["Set up", "Hold"] : ["Start", "Finish"]).map((c, i) => (
        <View key={c} style={{ paddingHorizontal: space.md, paddingVertical: 5, borderRadius: radius.sm, backgroundColor: (i === 1) === second ? "rgba(241,236,226,0.94)" : "rgba(15,14,12,0.6)" }}>
          <Txt variant="small" c={(i === 1) === second ? "#0F0E0C" : "#F1ECE2"}>
            {c}
          </Txt>
        </View>
      ))}
    </View>
  );
}

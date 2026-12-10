/**
 * Where you are, as a place on a map.
 *
 * One drag answers two questions at once: across, how pleasant it feels; up,
 * how much energy there is. That's the circumplex model of emotion (Russell,
 * 1980), the same idea behind mood meters used in schools and clinics. A
 * five-face scale can't tell "wired and anxious" from "flat and tired"; both
 * are just "low". Here they're opposite corners.
 *
 * Under the map, the feeling words nearest the dot, so naming it is a tap,
 * not a blank. No faces: a face someone didn't choose shouldn't speak for
 * them. One colour, Kairo's purple, because this is the emotional side.
 */

import { useMemo, useRef, useState } from "react";
import { Pressable, View, type LayoutChangeEvent } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import * as Haptics from "expo-haptics";
import Animated, { FadeIn, LinearTransition } from "react-native-reanimated";
import { feelingZone, feelingsNear, type Feeling } from "@kinextion/shared";

import { Txt } from "./ui";
import { color, radius, space, tint } from "../theme";

const ACCENT = color.purple;
const DOT = 28;

/** A 1–10 reading for each axis. */
export interface MoodPoint {
  pleasant: number;
  energy: number;
}

const clamp = (n: number) => Math.min(10, Math.max(1, n));

/** One line saying where the dot is, in words, for the label and for screen readers. */
export function describePoint(p: MoodPoint): string {
  const feel = p.pleasant >= 7.5 ? "Good" : p.pleasant >= 5.5 ? "Fairly good" : p.pleasant >= 3.5 ? "Not great" : "Rough";
  const energy = p.energy >= 7.5 ? "lots of energy" : p.energy >= 5.5 ? "some energy" : p.energy >= 3.5 ? "low energy" : "running on empty";
  return `${feel}, ${energy}`;
}

export function MoodMap({
  value,
  onChange,
  feelings,
  onToggleFeeling,
  onDragging,
}: {
  value: MoodPoint | null;
  onChange: (p: MoodPoint) => void;
  feelings: string[];
  onToggleFeeling: (f: Feeling) => void;
  /** True while a finger is on the map, so the page can stop scrolling under it. */
  onDragging?: (dragging: boolean) => void;
}) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const sizeRef = useRef(size);
  sizeRef.current = size;
  const zoneRef = useRef<string | null>(value ? feelingZone(value.pleasant, value.energy) : null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const onDraggingRef = useRef(onDragging);
  onDraggingRef.current = onDragging;

  const place = (x: number, y: number) => {
    const { w, h } = sizeRef.current;
    if (!w || !h) return;
    // The finger may wander off the map mid-drag; keep the dot on its edge.
    const p = {
      pleasant: clamp(1 + (Math.min(w, Math.max(0, x)) / w) * 9),
      energy: clamp(1 + (1 - Math.min(h, Math.max(0, y)) / h) * 9),
    };
    const zone = feelingZone(p.pleasant, p.energy);
    // A tick each time the dot crosses into a new feeling, so the map can be felt.
    if (zone !== zoneRef.current) {
      zoneRef.current = zone;
      void Haptics.selectionAsync();
    }
    onChangeRef.current(p);
  };

  // A native pan that starts on touch-down, so it wins over the page's scroll
  // (a JS PanResponder loses the touch as soon as the ScrollView starts moving).
  const pan = useMemo(
    () =>
      Gesture.Pan()
        .runOnJS(true)
        .minDistance(0)
        .shouldCancelWhenOutside(false)
        .onBegin((e) => {
          onDraggingRef.current?.(true);
          place(e.x, e.y);
        })
        .onUpdate((e) => place(e.x, e.y))
        .onFinalize(() => onDraggingRef.current?.(false)),
    // place reads everything through refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const onLayout = (e: LayoutChangeEvent) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });

  const words = value ? feelingsNear(value.pleasant, value.energy) : [];
  const dotX = value && size.w ? ((value.pleasant - 1) / 9) * size.w : 0;
  const dotY = value && size.h ? (1 - (value.energy - 1) / 9) * size.h : 0;
  // Further from the middle, the more there is to the feeling: the glow grows with it.
  const strength = value ? Math.min(1, Math.hypot(value.pleasant - 5.5, value.energy - 5.5) / 6.4) : 0;

  const nudge = (d: Partial<MoodPoint>) => {
    const p = value ?? { pleasant: 5.5, energy: 5.5 };
    onChange({ pleasant: clamp(p.pleasant + (d.pleasant ?? 0)), energy: clamp(p.energy + (d.energy ?? 0)) });
  };

  return (
    <View>
      <Txt variant="title" accessibilityRole="header">
        {value ? describePoint(value) : "Where are you right now?"}
      </Txt>
      <Txt variant="small" c={color.textMuted} style={{ marginTop: space.xs }}>
        {value ? "Drag the dot until it feels right." : "Touch the map. Across is how good it feels, up is how much energy you've got."}
      </Txt>

      <GestureDetector gesture={pan}>
      <View
        onLayout={onLayout}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Mood map"
        accessibilityValue={{ text: value ? describePoint(value) : "Not set" }}
        accessibilityActions={[
          { name: "increment", label: "Feel better" },
          { name: "decrement", label: "Feel worse" },
          { name: "magicTap", label: "More energy" },
        ]}
        onAccessibilityAction={(e) => {
          if (e.nativeEvent.actionName === "increment") nudge({ pleasant: 1 });
          else if (e.nativeEvent.actionName === "decrement") nudge({ pleasant: -1 });
          else nudge({ energy: 1 });
        }}
        style={{ marginTop: space.lg, height: 248, borderRadius: radius.lg, backgroundColor: color.surface, overflow: "hidden" }}
      >
        {/* The two axes, drawn as hairlines through the middle. */}
        <View pointerEvents="none" style={{ position: "absolute", left: "50%", top: 0, bottom: 0, width: 1, backgroundColor: color.border }} />
        <View pointerEvents="none" style={{ position: "absolute", top: "50%", left: 0, right: 0, height: 1, backgroundColor: color.border }} />
        <Corner text="Wired" style={{ top: space.md, left: space.md }} />
        <Corner text="Buzzing" style={{ top: space.md, right: space.md }} align="right" />
        <Corner text="Heavy" style={{ bottom: space.md, left: space.md }} />
        <Corner text="Easy" style={{ bottom: space.md, right: space.md }} align="right" />
        <Axis text="more energy" style={{ top: space.xs, alignSelf: "center" }} />
        <Axis text="feels better →" style={{ bottom: space.xs, right: "25%" }} />

        {value && size.w ? (
          <View pointerEvents="none" style={{ position: "absolute", left: dotX - DOT, top: dotY - DOT, width: DOT * 2, height: DOT * 2, alignItems: "center", justifyContent: "center" }}>
            <View style={{ position: "absolute", width: DOT * 2, height: DOT * 2, borderRadius: DOT, backgroundColor: tint(ACCENT, 0.1 + strength * 0.25) }} />
            <View style={{ width: DOT, height: DOT, borderRadius: DOT / 2, backgroundColor: ACCENT, borderWidth: 2, borderColor: color.ink }} />
          </View>
        ) : null}
      </View>
      </GestureDetector>

      {words.length ? (
        <Animated.View entering={FadeIn.duration(300)} style={{ marginTop: space.xl }}>
          <Txt variant="label" c={color.textMuted}>
            Which of these fit? Pick any.
          </Txt>
          <Animated.View layout={LinearTransition.duration(220)} style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm, marginTop: space.md }}>
            {/* Chosen words stay even when the dot moves away from them. */}
            {[...new Set([...feelings.filter((f) => !words.includes(f as Feeling)), ...words])].map((f) => {
              const on = feelings.includes(f);
              return (
                <Pressable
                  key={f}
                  onPress={() => {
                    void Haptics.selectionAsync();
                    onToggleFeeling(f as Feeling);
                  }}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={f}
                  style={({ pressed }) => [
                    {
                      minHeight: 40,
                      justifyContent: "center",
                      paddingHorizontal: space.lg,
                      borderRadius: radius.pill,
                      borderWidth: 1,
                      borderColor: on ? ACCENT : color.borderStrong,
                      backgroundColor: on ? tint(ACCENT, 0.18) : "transparent",
                    },
                    pressed && { opacity: 0.6 },
                  ]}
                >
                  <Txt variant="body" c={on ? color.text : color.textMuted}>
                    {f}
                  </Txt>
                </Pressable>
              );
            })}
          </Animated.View>
        </Animated.View>
      ) : null}
    </View>
  );
}

function Corner({ text, style, align = "left" }: { text: string; style: object; align?: "left" | "right" }) {
  return (
    <View pointerEvents="none" style={[{ position: "absolute" }, style]}>
      <Txt variant="small" c={color.textFaint} style={{ textAlign: align }}>
        {text}
      </Txt>
    </View>
  );
}

function Axis({ text, style }: { text: string; style: object }) {
  return (
    <View pointerEvents="none" style={[{ position: "absolute" }, style]}>
      <Txt variant="small" c={tint(color.textFaint, 0.7)} style={{ fontSize: 11 }}>
        {text}
      </Txt>
    </View>
  );
}

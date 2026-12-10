/**
 * One observation at a time, each with its own picture. Swipe for the next.
 *
 * A picture plays when it comes into view and rests when it leaves, so Today
 * stays quiet and nothing runs off screen. Under it: the figure, what changed
 * in words, and the guide to ask. The words always carry the whole meaning;
 * the picture is never the only way to read it.
 */

import { useEffect, useRef, useState, type ComponentRef } from "react";
import { ScrollView, View, useWindowDimensions, type LayoutChangeEvent } from "react-native";
import { GUIDES, type GuideId } from "@kinextion/ai-core";

import { TextLink, Txt } from "../ui";
import { color, guideColor, radius, space } from "../../theme";
import { Drift, Heartbeat, Hills, Moons, SCENE_HEIGHT, Stones, Tide, Vessels, type Vessel } from "./scenes";

type Week = readonly (number | null)[];

export type Picture =
  | { kind: "moons" | "hills" | "tide"; days: Week }
  | { kind: "stones"; days: readonly number[] }
  | { kind: "heart"; bpm: number }
  | { kind: "drift"; days: Week; previous: number | null }
  | { kind: "vessels"; pair: readonly [Vessel, Vessel] };

export interface Noticing {
  key: string;
  metric: string;
  accent: string;
  guide: GuideId;
  label: string;
  /** The week's figure. Left out when the picture already carries its own. */
  figure?: string;
  /** Beside the figure: "a night". */
  per?: string;
  /** What was noticed, in a sentence. */
  text: string;
  /** How to read the picture. */
  legend: string;
  picture: Picture;
}

const GAP = space.md;

export function Reel({ items, letters, focused, onAsk }: { items: Noticing[]; letters: string[]; focused: boolean; onAsk: (n: Noticing) => void }) {
  const [width, setWidth] = useState(0);
  const [page, setPage] = useState(0);
  const { height } = useWindowDimensions();
  const box = useRef<ComponentRef<typeof View>>(null);
  const [inView, setInView] = useState(false);

  // This sits well down Today. Looking twice a second is enough to start a
  // picture as it arrives and stop it once it's gone.
  useEffect(() => {
    if (!focused) {
      setInView(false);
      return;
    }
    const look = () => box.current?.measureInWindow((_x: number, y: number, _w: number, h: number) => setInView(h > 0 && y + SCENE_HEIGHT / 2 < height - 90 && y + SCENE_HEIGHT > 60));
    look();
    const id = setInterval(look, 500);
    return () => clearInterval(id);
  }, [focused, height]);

  const current = Math.min(page, items.length - 1);
  return (
    <View ref={box} collapsable={false} onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 ? (
        <ScrollView
          horizontal
          snapToInterval={width + GAP}
          decelerationRate="fast"
          disableIntervalMomentum
          showsHorizontalScrollIndicator={false}
          scrollEnabled={items.length > 1}
          scrollEventThrottle={32}
          onScroll={(e) => setPage(Math.max(0, Math.round(e.nativeEvent.contentOffset.x / (width + GAP))))}
          contentContainerStyle={{ gap: GAP }}
        >
          {items.map((n, i) => (
            <View key={n.key} style={{ width, gap: space.lg }}>
              <View accessible accessibilityRole="image" accessibilityLabel={`${n.label}. ${n.legend}`} style={{ borderRadius: radius.lg, backgroundColor: color.surface, paddingTop: space.md, paddingBottom: space.md, overflow: "hidden" }}>
                <Scene n={n} width={width} letters={letters} active={inView && i === current} />
              </View>
              <View style={{ gap: space.sm }}>
                <View style={{ flexDirection: "row", alignItems: "baseline", gap: space.sm }}>
                  {n.figure ? <Txt variant="figure">{n.figure}</Txt> : null}
                  <Txt variant="small" c={color.textMuted} style={{ flex: 1 }}>
                    {n.figure ? n.per : n.label}
                  </Txt>
                </View>
                <Txt variant="body">{n.text}</Txt>
                <Txt variant="small" c={color.textFaint}>
                  {n.legend}
                </Txt>
                <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm, marginTop: space.xs }}>
                  <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: guideColor[n.guide] }} />
                  <TextLink label={`Ask ${GUIDES[n.guide].name} what to do with this`} muted onPress={() => onAsk(n)} />
                </View>
              </View>
            </View>
          ))}
        </ScrollView>
      ) : (
        <View style={{ height: SCENE_HEIGHT }} />
      )}
      {items.length > 1 ? (
        <View style={{ flexDirection: "row", justifyContent: "center", gap: space.sm, marginTop: space.lg }} accessible accessibilityLabel={`${current + 1} of ${items.length}`}>
          {items.map((n, i) => (
            <View key={n.key} style={{ width: i === current ? 18 : 6, height: 6, borderRadius: 3, backgroundColor: i === current ? n.accent : color.borderStrong }} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

function Scene({ n, ...rest }: { n: Noticing; width: number; letters: string[]; active: boolean }) {
  const p = n.picture;
  const base = { ...rest, accent: n.accent };
  switch (p.kind) {
    case "moons":
      return <Moons {...base} days={p.days} />;
    case "hills":
      return <Hills {...base} days={p.days} />;
    case "tide":
      return <Tide {...base} days={p.days} />;
    case "stones":
      return <Stones {...base} days={p.days} />;
    case "heart":
      return <Heartbeat {...base} bpm={p.bpm} />;
    case "drift":
      return <Drift {...base} days={p.days} previous={p.previous} metric={n.metric} />;
    case "vessels":
      return <Vessels {...base} id={`vessel-${n.metric}`} pair={p.pair} />;
  }
}

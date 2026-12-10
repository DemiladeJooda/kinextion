/** Finds the joints in pictures already on the phone, out of sight. */

import { useRef, useState } from "react";
import { View } from "react-native";
import type { PoseFrame } from "@kinextion/shared";

import { PoseView } from "./PoseView";

export function PoseFinder({ images, onDone }: { images: string[]; onDone: (frames: (PoseFrame | null)[]) => void }) {
  const [at, setAt] = useState(0);
  const found = useRef<(PoseFrame | null)[]>([]);

  const next = (frame: PoseFrame | null) => {
    if (found.current.length > at) return;
    found.current.push(frame);
    if (at + 1 < images.length) setAt(at + 1);
    else onDone(found.current);
  };

  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ position: "absolute", width: 60, height: 80, opacity: 0.01 }}>
      <PoseView source={{ kind: "image", url: `data:image/jpeg;base64,${images[at]}` }} onPose={next} onError={() => next(null)} />
    </View>
  );
}

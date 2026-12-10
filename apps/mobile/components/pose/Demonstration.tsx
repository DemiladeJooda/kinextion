/**
 * The exercise, shown. Your avatar if you've made one, otherwise a figure in
 * Kinextion's colours. Either way with the joints, angles and numbered tips
 * drawn on.
 */

import { useCallback, useEffect, useState } from "react";
import { Image, View } from "react-native";
import Svg from "react-native-svg";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { FIGURES, anglesOf, ruleFor, type ExerciseForm, type FoundExercise } from "@kinextion/shared";

import { FormFigure } from "./FormFigure";
import { FormLines } from "./FormLines";
import { PoseFinder } from "./PoseFinder";
import { MotionLoop } from "../MotionLoop";
import { Shimmer, SlowWork } from "../SlowWork";
import { Button, Notice, Row, Txt } from "../ui";
import { useApi } from "../../hooks/useApi";
import { loadManifest, readImage } from "../../lib/avatar";
import { MS_PER_FRAME, frameFiles, madeFrames, makeFrames, makingNow, onMakingChange, type Making } from "../../lib/form-frames";
import { keepPoses, keptPoses, type FoundPoses } from "../../lib/forms";
import { color, radius, space } from "../../theme";

export function Demonstration({ exercise, found, active }: { exercise: ExerciseForm; found: FoundExercise | null; active: number | null }) {
  const api = useApi();
  const router = useRouter();
  const [hasAvatar, setHasAvatar] = useState<boolean | null>(null);
  /** Start and finish, or just the one picture for a hold. */
  const [frames, setFrames] = useState<string[] | null>(null);
  const [poses, setPoses] = useState<FoundPoses | null>(null);
  /** The pictures still to be searched for joints, base64. */
  const [unread, setUnread] = useState<string[] | null>(null);
  /** Being drawn right now, here or in the background queue. */
  const [making, setMaking] = useState<Making | null>(() => makingNow(exercise.id));
  const [error, setError] = useState<string | null>(null);

  const show = useCallback(
    async (uris: string[], images?: string[]) => {
      setFrames(uris);
      const kept = await keptPoses(exercise.id);
      if (kept?.length === uris.length) setPoses(kept);
      else setUnread(images ?? (await Promise.all(frameFiles(exercise).map(readImage))));
    },
    [exercise]
  );

  useFocusEffect(
    useCallback(() => {
      let here = true;
      void (async () => {
        const [manifest, uris] = await Promise.all([loadManifest(), madeFrames(exercise)]);
        if (!here) return;
        setHasAvatar(Boolean(manifest));
        if (uris) void show(uris);
      })();
      return () => {
        here = false;
      };
    }, [exercise, show])
  );

  // The background queue may be drawing this one already. Follow along, and show it when it lands.
  useEffect(
    () =>
      onMakingChange(() => {
        const now = makingNow(exercise.id);
        setMaking(now);
        if (!now)
          void madeFrames(exercise).then((uris) => {
            if (uris && !frames) void show(uris);
          });
      }),
    [exercise, frames, show]
  );

  const make = async () => {
    setError(null);
    try {
      const made = await makeFrames(api, exercise, found);
      await show(made.uris, made.images);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't make that just now.");
    }
  };

  const drawn = Boolean(FIGURES[exercise.id]);
  const rule = ruleFor(exercise);
  const lines = (i: number) => {
    const pose = poses?.[i];
    return pose ? (
      <Svg pointerEvents="none" width="100%" height="100%" viewBox="0 0 240 360" style={{ position: "absolute" }}>
        <FormLines frame={pose} width={240} height={360} angles={anglesOf(pose, rule).slice(0, 3)} parts={exercise.tips.map((t) => t.at)} skeleton active={active} />
      </Svg>
    ) : null;
  };

  return (
    <View style={{ gap: space.md }}>
      {frames ? (
        <View style={{ aspectRatio: 2 / 3, borderRadius: radius.xl, overflow: "hidden", backgroundColor: color.surface }}>
          {frames.length === 2 ? (
            <MotionLoop frames={frames as [string, string]} captions={["Start", "Finish"]} over={(second) => lines(second ? 1 : 0)} />
          ) : (
            <>
              <Image source={{ uri: frames[0] }} style={{ position: "absolute", width: "100%", height: "100%" }} resizeMode="cover" accessibilityLabel={`Your avatar holding ${exercise.name}`} />
              {lines(0)}
            </>
          )}
        </View>
      ) : making ? (
        // Where the picture will be, so the wait has a shape.
        <View style={{ aspectRatio: 2 / 3, borderRadius: radius.xl, overflow: "hidden", backgroundColor: color.surface }}>
          <Shimmer>
            {drawn ? (
              <View style={{ flex: 1, opacity: 0.35, justifyContent: "center" }}>
                <FormFigure exercise={exercise} active={null} />
              </View>
            ) : null}
          </Shimmer>
        </View>
      ) : drawn ? (
        <FormFigure exercise={exercise} active={active} />
      ) : null}

      {unread ? (
        <PoseFinder
          images={unread}
          onDone={(result) => {
            setUnread(null);
            setPoses(result);
            // Nothing found may just mean the engine didn't load, so try again next time.
            if (result.some(Boolean)) void keepPoses(exercise.id, result);
          }}
        />
      ) : null}

      {making ? (
        <SlowWork
          key={making.step}
          startedAt={making.step === "end" && making.total === 2 ? undefined : making.startedAt}
          expectedMs={MS_PER_FRAME}
          accent={color.teal}
          steps={
            making.step === "start"
              ? ["Drawing you in the starting position", "Checking your joints match good form", "Fixing anything that's off"]
              : making.total === 2
                ? ["Now the finish position", "Keeping it consistent with the first", "Nearly there"]
                : ["Drawing you holding the position", "Checking your joints match good form", "Nearly there"]
          }
          note={`${making.total === 2 ? `Picture ${making.step === "start" ? 1 : 2} of 2. ` : ""}You can leave this screen. It keeps going and will be here when you're back.`}
        />
      ) : frames ? (
        <Txt variant="small" c={color.textFaint}>
          An AI picture of your avatar. Follow the steps below if they ever disagree.
        </Txt>
      ) : hasAvatar ? (
        <>
          <Button label="Show me doing this" icon="sparkles-outline" variant="secondary" onPress={() => void make()} />
          <Txt variant="small" c={color.textFaint}>
            Takes about a minute, once. OpenAI draws it and Claude checks the pose. It's kept only on this phone.
          </Txt>
        </>
      ) : hasAvatar === false ? (
        <Row
          title="See yourself doing this"
          detail="Make an avatar once, and it'll show you every exercise here."
          leading={<Ionicons name="person-circle-outline" size={24} color={color.teal} />}
          onPress={() => router.push("/avatar/create" as never)}
        />
      ) : null}
      {error ? <Notice>{error}</Notice> : null}
    </View>
  );
}

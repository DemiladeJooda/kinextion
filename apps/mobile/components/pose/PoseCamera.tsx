/**
 * The camera that follows your movement.
 *
 * With an exercise it counts reps, times holds, and gives one correction at a
 * time; without one it shows your joints and their angles. All of that happens
 * on the phone. If the closer look is on, a single picture now and then goes to
 * Claude for what joints can't show, like the shape of your back.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { Linking, Pressable, View } from "react-native";
import { useCameraPermissions } from "expo-camera";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, { FadeIn } from "react-native-reanimated";
import { followPose, ruleFor, type CheckReading, type ExerciseForm, type LivePose, type PoseFrame } from "@kinextion/shared";

import { PoseView, type PoseSource, type PoseViewHandle } from "./PoseView";
import { Button, Divider, Label, Notice, Row, Txt } from "../ui";
import { ChatError } from "../../lib/api";
import { analyseImage, type FormCheckpoint, type FormResult } from "../../lib/vision";
import { deviceSpeechSupported, hush, sayBriefly } from "../../lib/voice";
import { color, radius, space } from "../../theme";

/** Simulators have no camera, so development can point this at a picture or video. */
const SAMPLE = __DEV__ ? process.env.EXPO_PUBLIC_POSE_SAMPLE : undefined;

/** How long between closer looks, at most. */
const LOOK_EVERY_MS = 7000;
/** The numbers on screen. The outline itself is drawn at full speed. */
const SHOW_EVERY_MS = 120;
const SPEAK_EVERY_MS = 3500;

const VERDICT = {
  good: { accent: color.green, word: "Good" },
  watch: { accent: color.amber, word: "Watch" },
  fix: { accent: color.red, word: "Fix" },
  unseen: { accent: color.textFaint, word: "Not seen yet" },
} as const;

export function PoseCamera({ exercise, height = 480 }: { exercise?: ExerciseForm; height?: number }) {
  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing] = useState<"front" | "back">("front");
  const [ready, setReady] = useState(false);
  const [running, setRunning] = useState(false);
  /** The last set, as it stood when it ended. */
  const [finished, setFinished] = useState<LivePose | null>(null);
  const [live, setLive] = useState<LivePose | null>(null);
  const [look, setLook] = useState<FormResult | null>(null);
  const [looking, setLooking] = useState(false);
  const [closer, setCloser] = useState(true);
  const [voice, setVoice] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const rule = exercise ? ruleFor(exercise) : null;
  const view = exercise?.view ?? "side";
  const camera = useRef<PoseViewHandle>(null);
  const follow = useRef(followPose(rule, view));
  const state = useRef({ running: false, shown: 0, looked: 0, spoke: 0, reps: 0, cue: null as string | null });
  const latest = useRef<LivePose | null>(null);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => () => {
    abort.current?.abort();
    hush();
  }, []);

  const lookCloser = useCallback(async () => {
    if (!exercise || abort.current) return;
    state.current.looked = Date.now();
    const controller = new AbortController();
    abort.current = controller;
    setLooking(true);
    try {
      const image = await camera.current?.grab();
      if (!image || controller.signal.aborted) return;
      const result = await analyseImage({
        image,
        mode: "form",
        signal: controller.signal,
        state: { exercise: exercise.name, reps: state.current.reps, checkpoints: exercise.checks.map((c) => c.name), standards: exercise.checks.map((c) => c.good) },
      });
      if (result.personVisible) setLook(result);
    } catch (err) {
      if (!controller.signal.aborted) setError(err instanceof ChatError ? `The closer look didn't work: ${err.message}` : "The closer look didn't work. Live tracking still does.");
    } finally {
      if (abort.current === controller) abort.current = null;
      setLooking(false);
    }
  }, [exercise]);

  const onPose = (frame: PoseFrame | null) => {
    const now = Date.now();
    const s = state.current;
    const next = follow.current(frame, now);
    latest.current = next;
    camera.current?.paint({ angles: next.angles, limbs: next.limbs });

    if (s.running) {
      if (next.reps > s.reps) void Haptics.impactAsync(next.cueOk ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Heavy);
      if (voice && next.cue && (next.cue !== s.cue || next.reps > s.reps) && now - s.spoke > SPEAK_EVERY_MS) {
        s.spoke = now;
        sayBriefly(next.cue);
      }
      // Reps are photographed at their deepest point. Anything else, now and then.
      const due = now - s.looked > LOOK_EVERY_MS && frame && !next.framing;
      if (closer && due && (rule?.drive ? next.peaked : true)) void lookCloser();
      s.reps = next.reps;
    }
    if (next.cue !== s.cue || now - s.shown > SHOW_EVERY_MS) {
      s.shown = now;
      s.cue = next.cue;
      setLive(next);
    }
  };

  const start = () => {
    follow.current = followPose(rule, view);
    // The first closer look waits until they've had time to get going.
    state.current = { running: true, shown: 0, looked: Date.now() - LOOK_EVERY_MS / 2, spoke: 0, reps: 0, cue: null };
    setLook(null);
    setError(null);
    setFinished(null);
    setRunning(true);
  };
  const stop = () => {
    state.current.running = false;
    abort.current?.abort();
    abort.current = null;
    hush();
    setRunning(false);
    setFinished(latest.current);
  };

  if (!permission?.granted && !SAMPLE) {
    const asked = permission && !permission.canAskAgain;
    return (
      <View style={{ gap: space.md }}>
        <Txt variant="body" c={color.textMuted}>
          {exercise ? `Prop your phone up so it sees your whole body from the ${exercise.view}.` : "Prop your phone up so it sees your whole body."} Your movement is tracked on this phone and never recorded.
        </Txt>
        <Button label={asked ? "Turn on camera in Settings" : "Turn on the camera"} icon="videocam-outline" onPress={() => void (asked ? Linking.openSettings() : requestPermission())} />
      </View>
    );
  }

  const source: PoseSource = SAMPLE ? { kind: /^data:video|\.(mp4|webm|mov)$/.test(SAMPLE) ? "video" : "image", url: SAMPLE } : { kind: "camera", facing };
  const tally = !rule ? null : rule.drive ? { big: String(live?.reps ?? 0), small: live?.reps === 1 ? "rep" : "reps" } : rule.ready ? { big: `${Math.floor(live?.held ?? 0)}`, small: "seconds" } : null;

  return (
    <View style={{ gap: space.lg }}>
      <View style={{ height, borderRadius: radius.xl, overflow: "hidden", backgroundColor: color.surfaceAlt }}>
        <PoseView
          ref={camera}
          source={source}
          onReady={() => setReady(true)}
          onPose={onPose}
          onError={(message) => {
            setError(message);
            if (state.current.running) stop();
          }}
        />
        <View pointerEvents="box-none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, padding: space.md, justifyContent: "space-between" }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
            <View style={{ gap: space.sm, alignItems: "flex-start", flexShrink: 1 }}>
              {error && !live ? null : <Pill>{!ready ? "Getting ready…" : (live?.framing ?? (running ? (looking ? "Taking a closer look" : "Following you") : exercise ? `Whole body, from the ${exercise.view}` : "Got you"))}</Pill>}
              {running && tally ? (
                <View accessible accessibilityLabel={`${tally.big} ${tally.small}`} style={{ flexDirection: "row", alignItems: "baseline", gap: 6, paddingHorizontal: space.lg, paddingVertical: space.sm, borderRadius: radius.lg, backgroundColor: "rgba(15,14,12,0.72)" }}>
                  <Txt variant="display">{tally.big}</Txt>
                  <Txt variant="small" c={color.textMuted}>
                    {tally.small}
                  </Txt>
                </View>
              ) : null}
            </View>
            <View style={{ gap: space.sm }}>
              <RoundButton icon="camera-reverse-outline" label="Switch camera" onPress={() => setFacing((f) => (f === "front" ? "back" : "front"))} />
              {exercise && deviceSpeechSupported ? (
                <RoundButton
                  icon={voice ? "volume-high-outline" : "volume-mute-outline"}
                  label={voice ? "Stop saying corrections aloud" : "Say corrections aloud"}
                  on={voice}
                  onPress={() => {
                    if (voice) hush();
                    setVoice(!voice);
                  }}
                />
              ) : null}
            </View>
          </View>

          {/* One thing at a time, large enough to read from across the room. */}
          {running && live?.cue && !live.framing ? (
            <Animated.View key={live.cue} entering={FadeIn.duration(140)} accessibilityLiveRegion="polite" style={{ padding: space.lg, borderRadius: radius.lg, backgroundColor: "rgba(15,14,12,0.84)" }}>
              <Txt variant="heading" c={live.cueOk ? color.green : color.amber}>
                {live.cue}
              </Txt>
            </Animated.View>
          ) : null}
        </View>
      </View>

      {error ? <Notice>{error}</Notice> : null}

      {exercise ? (
        <>
          <Button label={running ? "End set" : finished ? "Do another set" : "Start set"} icon={running ? "stop" : "play"} variant={running ? "secondary" : "primary"} disabled={!ready} onPress={running ? stop : start} />
          {running ? null : (
            <Row
              title="Closer look by Claude"
              detail={closer ? "On. A picture every few reps, for what joints can't show, like your back. Not kept." : "Off. Nothing leaves your phone."}
              onPress={() => setCloser(!closer)}
              trailing={<Ionicons name={closer ? "checkmark-circle" : "ellipse-outline"} size={22} color={closer ? color.green : color.textFaint} />}
            />
          )}
        </>
      ) : null}

      {finished && exercise ? <Summary exercise={exercise} live={finished} look={look} /> : null}
      {exercise && !rule ? (
        <Txt variant="small" c={color.textFaint}>
          {exercise.name} can't be judged from joints alone, so corrections come from Claude's closer look.
        </Txt>
      ) : null}
    </View>
  );
}

function Summary({ exercise, live, look }: { exercise: ExerciseForm; live: LivePose; look: FormResult | null }) {
  const rule = ruleFor(exercise);
  const headline = rule?.drive
    ? live.reps === 0
      ? "No full reps that time"
      : `${live.reps} ${live.reps === 1 ? "rep" : "reps"}, ${live.clean} clean`
    : rule?.ready
      ? `Held for ${Math.round(live.held)} seconds`
      : "Your set";

  return (
    <View>
      <Txt variant="heading" accessibilityRole="header">
        {headline}
      </Txt>
      {rule?.drive && live.reps > 0 ? (
        <Txt variant="small" c={color.textMuted} style={{ marginTop: 2 }}>
          A clean rep had nothing to fix.
        </Txt>
      ) : null}
      {live.readings.map((r) => (
        <Reading key={r.name} reading={r} />
      ))}
      {look ? (
        <View style={{ marginTop: space.xl }}>
          <Label>Claude's closer look</Label>
          {look.checkpoints.map((c) => (
            <Checkpoint key={c.name} checkpoint={c} />
          ))}
        </View>
      ) : null}
      <Txt variant="small" c={color.textFaint} style={{ marginTop: space.md }}>
        One camera, one angle, so it can miss things. Keep a person nearby for heavy lifts.
      </Txt>
    </View>
  );
}

function Reading({ reading }: { reading: CheckReading }) {
  const { accent, word } = VERDICT[reading.state];
  return (
    <View accessible accessibilityLabel={`${reading.name}. ${word}. ${reading.say ?? ""}`}>
      <View style={{ paddingVertical: space.md, flexDirection: "row", alignItems: "baseline", gap: space.md }}>
        <View style={{ flex: 1 }}>
          <Txt variant="bodyStrong">{reading.name}</Txt>
          {reading.say ? (
            <Txt variant="small" c={color.textMuted}>
              {reading.say}
            </Txt>
          ) : null}
        </View>
        <Txt variant="small" c={accent}>
          {word}
        </Txt>
      </View>
      <Divider />
    </View>
  );
}

/** One of Claude's checkpoints: the verdict, and what to change. */
function Checkpoint({ checkpoint }: { checkpoint: FormCheckpoint }) {
  const { accent, word } = VERDICT[checkpoint.verdict] ?? VERDICT.unseen;
  return (
    <View accessible accessibilityLabel={`${checkpoint.name}. ${word}. ${checkpoint.observed} ${checkpoint.fix ?? ""}`}>
      <View style={{ paddingVertical: space.md, gap: 2 }}>
        <View style={{ flexDirection: "row", alignItems: "baseline", gap: space.sm }}>
          <Txt variant="bodyStrong" style={{ flex: 1 }}>
            {checkpoint.name}
          </Txt>
          <Txt variant="small" c={accent}>
            {word}
          </Txt>
        </View>
        <Txt variant="small" c={color.textMuted}>
          {checkpoint.fix ?? checkpoint.observed}
        </Txt>
      </View>
      <Divider />
    </View>
  );
}

function Pill({ children }: { children: string }) {
  return (
    <View style={{ paddingHorizontal: space.md, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: "rgba(15,14,12,0.72)" }}>
      <Txt variant="small">{children}</Txt>
    </View>
  );
}

function RoundButton({ icon, label, on, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; on?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={8} accessibilityRole="button" accessibilityLabel={label} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: on ? color.ink : "rgba(15,14,12,0.72)", alignItems: "center", justifyContent: "center" }}>
      <Ionicons name={icon} size={19} color={on ? color.onInk : color.text} />
    </Pressable>
  );
}

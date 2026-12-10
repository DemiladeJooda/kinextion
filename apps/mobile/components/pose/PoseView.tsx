/**
 * The live view: camera in, body outline and joints out, all on the phone.
 *
 * It's a web view running MediaPipe Pose (lib/pose/page.ts) from a file inside
 * the app, so it works offline and no video leaves the device. `grab()` is the
 * only way a picture gets out, and only to the screen that asked.
 */

import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { View } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { Asset } from "expo-asset";
import * as FileSystem from "expo-file-system/legacy";
import type { PoseAngle, PoseFrame, PoseLimb, PosePoint, PoseState } from "@kinextion/shared";

import { posePage } from "../../lib/pose/page";

export type PoseSource = { kind: "camera"; facing: "front" | "back" } | { kind: "image" | "video"; url: string };

export interface PosePaint {
  angles?: PoseAngle[];
  limbs?: Partial<Record<PoseLimb, PoseState>>;
}

export interface PoseViewHandle {
  paint: (paint: PosePaint) => void;
  /** One JPEG, base64, or null if the camera isn't running. */
  grab: () => Promise<string | null>;
}

interface Props {
  source: PoseSource;
  onReady?: () => void;
  onPose: (frame: PoseFrame | null) => void;
  onError: (message: string) => void;
}

type Message =
  | { type: "ready" }
  | { type: "pose"; w: number; h: number; p: PosePoint[] | null }
  | { type: "frame"; jpeg: string }
  | { type: "error"; code: string; message: string };

const SAY: Record<string, string> = {
  denied: "Camera access is off for Kinextion. Turn it on in Settings.",
  "no-camera": "There's no camera here. The iPhone Simulator doesn't have one, so try this on your phone.",
  start: "The camera didn't start. Close anything else using it and try again.",
};

/** An https address, because browsers only open the camera on secure pages. Nothing is ever loaded from it. */
const HOME = "https://pose.kinextion.invalid/";

let page: Promise<string> | null = null;
function loadPage(): Promise<string> {
  page ??= (async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const asset = await Asset.fromModule(require("../../assets/pose/payload.html") as number).downloadAsync();
    return posePage(await FileSystem.readAsStringAsync(asset.localUri!));
  })();
  page.catch(() => (page = null));
  return page;
}

export const PoseView = forwardRef<PoseViewHandle, Props>(function PoseView({ source, onReady, onPose, onError }, ref) {
  const web = useRef<WebView<object>>(null);
  const [html, setHtml] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [life, setLife] = useState(0);
  const waiting = useRef<((jpeg: string | null) => void) | null>(null);
  const calls = useRef({ onReady, onPose, onError });
  calls.current = { onReady, onPose, onError };

  const run = useCallback((js: string) => web.current?.injectJavaScript(`${js};true;`), []);

  useEffect(() => {
    let here = true;
    loadPage().then(
      (h) => here && setHtml(h),
      () => here && calls.current.onError("Couldn't open body tracking. Close the app and try again.")
    );
    return () => {
      here = false;
    };
  }, []);

  const key = JSON.stringify(source);
  useEffect(() => {
    if (ready) run(`kx.start(${key})`);
  }, [ready, key, run]);

  useImperativeHandle(
    ref,
    () => ({
      paint: (paint) => run(`kx.paint(${JSON.stringify(paint)})`),
      grab: () =>
        new Promise((resolve) => {
          waiting.current?.(null);
          waiting.current = resolve;
          run("kx.grab()");
          setTimeout(() => {
            if (waiting.current !== resolve) return;
            waiting.current = null;
            resolve(null);
          }, 3000);
        }),
    }),
    [run]
  );

  const hear = (event: WebViewMessageEvent) => {
    const m = JSON.parse(event.nativeEvent.data) as Message;
    if (m.type === "pose") calls.current.onPose(m.p ? { w: m.w, h: m.h, p: m.p } : null);
    else if (m.type === "ready") {
      setReady(true);
      calls.current.onReady?.();
    } else {
      const jpeg = m.type === "frame" ? m.jpeg : null;
      waiting.current?.(jpeg);
      waiting.current = null;
      if (m.type === "error" && m.code !== "grab") {
        if (__DEV__) console.warn(`Pose ${m.code}: ${m.message}`);
        calls.current.onError(SAY[m.code] ?? "Body tracking stopped. Go back and try again.");
      }
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: "#0B0E14" }} accessible accessibilityLabel="Live camera view with your body outlined">
      {html ? (
        <WebView<object>
          ref={web}
          source={{ html, baseUrl: HOME }}
          originWhitelist={["*"]}
          // Only our own page, ever.
          onShouldStartLoadWithRequest={(r) => r.url === HOME || r.url.startsWith("about:")}
          onMessage={hear}
          key={life}
          // iOS stops a web view when memory is short. Start a fresh one.
          onContentProcessDidTerminate={() => {
            setReady(false);
            setLife((n) => n + 1);
          }}
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction={false}
          mediaCapturePermissionGrantType="grant"
          scrollEnabled={false}
          bounces={false}
          setSupportMultipleWindows={false}
          style={{ flex: 1, backgroundColor: "#0B0E14" }}
        />
      ) : null}
    </View>
  );
});

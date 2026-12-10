/**
 * Packs Google's MediaPipe Pose (Apache-2.0) into one file the app can open
 * offline: assets/pose/payload.html.
 *
 *   node scripts/build-pose-payload.mjs
 *
 * Only needed again if @mediapipe/pose changes. The page that uses it is
 * lib/pose/page.ts, which is ordinary source.
 */

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const from = dirname(createRequire(import.meta.url).resolve("@mediapipe/pose/package.json"));
const to = join(dirname(fileURLToPath(import.meta.url)), "../assets/pose");

const FILES = [
  "pose.js",
  "pose_solution_packed_assets_loader.js",
  "pose_solution_packed_assets.data",
  "pose_solution_simd_wasm_bin.js",
  "pose_solution_simd_wasm_bin.wasm",
  "pose_landmark_full.tflite",
  "pose_web.binarypb",
];

const packed = Object.fromEntries(FILES.map((f) => [f, gzipSync(readFileSync(join(from, f)), { level: 9 }).toString("base64")]));
mkdirSync(to, { recursive: true });
const html = `<!-- MediaPipe Pose, copyright Google LLC, Apache License 2.0: https://www.apache.org/licenses/LICENSE-2.0 -->\n<script>window.KX_FILES=${JSON.stringify(packed)}</script>\n`;
writeFileSync(join(to, "payload.html"), html);
console.log(`payload.html ${(html.length / 1e6).toFixed(1)} MB`);

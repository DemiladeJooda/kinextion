/**
 * The page inside the pose camera.
 *
 * Runs MediaPipe Pose on the device and draws what it sees: an outline of the
 * body, the limbs, and any angles the app asks for. Nothing leaves the phone
 * from here. The app decides what's right or wrong (packages/shared/src/forms)
 * and sends back colours; this only looks and draws.
 *
 * In:  kx.start({kind, facing|url}), kx.paint({...}), kx.grab(), kx.stop()
 * Out: ready, pose {p, w, h}, frame {jpeg}, error {code, message}
 */

const CSS = `
  html,body{margin:0;height:100%;background:#0B0E14;overflow:hidden}
  canvas{position:absolute;inset:0;width:100%;height:100%}
  video,img{position:absolute;width:2px;height:2px;opacity:0;pointer-events:none}
`;

/* Plain ES2020: this text runs in a web view, not through the app's bundler. */
const SCRIPT = String.raw`
(() => {
  const post = (m) => window.ReactNativeWebView ? window.ReactNativeWebView.postMessage(JSON.stringify(m)) : window.dispatchEvent(new CustomEvent("kx", { detail: m }));
  const fail = (code, e) => post({ type: "error", code, message: String((e && e.message) || e) });
  window.onerror = (m) => fail("crash", m);

  const canvas = document.getElementById("view");
  const ctx = canvas.getContext("2d");
  const video = document.getElementById("video");
  const still = document.getElementById("still");
  const mask = document.createElement("canvas");
  const edge = document.createElement("canvas");

  const BONES = [
    ["torso",11,12],["torso",23,24],["torso",11,23],["torso",12,24],
    ["armL",11,13],["armL",13,15],["armR",12,14],["armR",14,16],
    ["legL",23,25],["legL",25,27],["footL",27,29],["footL",29,31],["footL",27,31],
    ["legR",24,26],["legR",26,28],["footR",28,30],["footR",30,32],["footR",28,32],
  ];
  const DOTS = [11,12,13,14,15,16,23,24,25,26,27,28,29,30,31,32];
  const C = { good: "#00C47A", watch: "#F59E0B", fix: "#FF6B5E", plain: "#E9FFFB" };

  let pose = null, source = null, mirror = false, running = false, stream = null;
  let last = null, paint = {}, sentAt = 0, outline = true, slow = 0, run = 0;

  async function unpack(name, type) {
    const raw = Uint8Array.from(atob(window.KX_FILES[name]), (c) => c.charCodeAt(0));
    const out = new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream("gzip")));
    return URL.createObjectURL(new Blob([await out.arrayBuffer()], { type }));
  }

  async function load() {
    const urls = {};
    for (const name of Object.keys(window.KX_FILES)) {
      urls[name] = await unpack(name, name.endsWith(".js") ? "text/javascript" : name.endsWith(".wasm") ? "application/wasm" : "application/octet-stream");
    }
    window.KX_FILES = null;
    await new Promise((ok, no) => {
      const s = document.createElement("script");
      s.src = urls["pose.js"]; s.onload = ok; s.onerror = () => no(new Error("pose.js"));
      document.head.appendChild(s);
    });
    pose = new window.Pose({ locateFile: (f) => urls[f] || f });
    pose.setOptions({ modelComplexity: 1, smoothLandmarks: true, enableSegmentation: true, smoothSegmentation: true, minDetectionConfidence: 0.5, minTrackingConfidence: 0.5 });
    pose.onResults((r) => { last = r; });
    await pose.initialize();
    post({ type: "ready" });
  }

  const sizeOf = (el) => [el.videoWidth || el.naturalWidth || 0, el.videoHeight || el.naturalHeight || 0];

  function fit() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.round(innerWidth * dpr), H = Math.round(innerHeight * dpr);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    const [w, h] = sizeOf(source);
    const k = (source === still ? Math.min : Math.max)(W / w, H / h);
    return { W, H, w, h, k, x: (W - w * k) / 2, y: (H - h * k) / 2, dpr };
  }

  /** A glowing line around the person, cut from the body mask. */
  function drawOutline(f, seg) {
    const mw = 256, mh = Math.round((256 * f.h) / f.w), r = 3;
    for (const c of [mask, edge]) if (c.width !== mw || c.height !== mh) { c.width = mw; c.height = mh; }
    const m = mask.getContext("2d"), e = edge.getContext("2d");
    m.globalCompositeOperation = "copy"; m.drawImage(seg, 0, 0, mw, mh);
    e.globalCompositeOperation = "source-over"; e.clearRect(0, 0, mw, mh);
    for (let a = 0; a < 12; a++) e.drawImage(mask, Math.cos((a * Math.PI) / 6) * r, Math.sin((a * Math.PI) / 6) * r);
    e.globalCompositeOperation = "destination-out"; for (let i = 0; i < 3; i++) e.drawImage(mask, 0, 0);
    e.globalCompositeOperation = "source-in";
    const g = e.createLinearGradient(0, 0, mw, mh);
    g.addColorStop(0, "#00C47A"); g.addColorStop(0.5, "#0ABAB5"); g.addColorStop(1, "#A855F7");
    e.fillStyle = g; e.fillRect(0, 0, mw, mh);
    ctx.save(); ctx.globalAlpha = 0.95; ctx.drawImage(edge, f.x, f.y, f.w * f.k, f.h * f.k); ctx.restore();
  }

  function draw() {
    const f = fit();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.save();
    if (mirror) { ctx.translate(f.W, 0); ctx.scale(-1, 1); }
    ctx.drawImage(source, f.x, f.y, f.w * f.k, f.h * f.k);
    if (last && last.segmentationMask && outline) drawOutline(f, last.segmentationMask);
    ctx.restore();

    const P = last && last.poseLandmarks;
    if (!P) return;
    const at = (i) => { const x = f.x + P[i].x * f.w * f.k; return [mirror ? f.W - x : x, f.y + P[i].y * f.h * f.k]; };
    const seen = (i) => (P[i].visibility ?? 1) > 0.5;
    const u = f.dpr;
    const limbs = paint.limbs || {};

    ctx.lineCap = "round";
    for (const [limb, a, b] of BONES) {
      if (!seen(a) || !seen(b)) continue;
      const [x1, y1] = at(a), [x2, y2] = at(b);
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
      ctx.strokeStyle = "rgba(5,8,26,.55)"; ctx.lineWidth = 8 * u; ctx.stroke();
      ctx.strokeStyle = C[limbs[limb]] || C.plain; ctx.lineWidth = 4 * u; ctx.stroke();
    }
    for (const i of DOTS) {
      if (!seen(i)) continue;
      const [x, y] = at(i);
      ctx.beginPath(); ctx.arc(x, y, 5 * u, 0, 7); ctx.fillStyle = "#05081A"; ctx.fill();
      ctx.lineWidth = 2.5 * u; ctx.strokeStyle = C.plain; ctx.stroke();
    }

    for (const a of paint.angles || []) {
      if (![a.a, a.b, a.c].every(seen)) continue;
      const [ax, ay] = at(a.a), [bx, by] = at(a.b), [cx, cy] = at(a.c);
      const t1 = Math.atan2(ay - by, ax - bx), t2 = Math.atan2(cy - by, cx - bx);
      let d = t2 - t1; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
      const tone = C[a.state] || C.plain;
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.arc(bx, by, 26 * u, t1, t1 + d, d < 0); ctx.closePath();
      ctx.globalAlpha = 0.35; ctx.fillStyle = tone; ctx.fill(); ctx.globalAlpha = 1;
      ctx.font = "600 " + 15 * u + "px -apple-system,system-ui,sans-serif";
      const text = Math.round(a.deg) + "°", w = ctx.measureText(text).width + 14 * u;
      const mid = t1 + d / 2 + Math.PI, lx = Math.min(f.W - w - 6 * u, Math.max(6 * u, bx + Math.cos(mid) * 40 * u - w / 2)), ly = by + Math.sin(mid) * 34 * u;
      ctx.fillStyle = "rgba(5,8,26,.8)"; ctx.beginPath(); ctx.roundRect(lx, ly - 13 * u, w, 26 * u, 8 * u); ctx.fill();
      ctx.fillStyle = tone; ctx.textBaseline = "middle"; ctx.fillText(text, lx + 7 * u, ly + u);
    }
  }

  function report(force) {
    const now = performance.now();
    if (!force && now - sentAt < 66) return;
    sentAt = now;
    const P = last && last.poseLandmarks, [w, h] = sizeOf(source);
    post({ type: "pose", w, h, p: P ? P.map((q) => [+q.x.toFixed(4), +q.y.toFixed(4), +(q.visibility ?? 1).toFixed(2)]) : null });
  }

  async function loop(id) {
    if (!running || id !== run) return;
    if (video.readyState >= 2) {
      const t = performance.now();
      try { await pose.send({ image: video }); } catch (e) { running = false; fail("engine", e); return; }
      if (id !== run) return;
      // The outline is the costly part. A phone that can't keep up loses it first.
      if (outline && performance.now() - t > 110 && ++slow > 20) { outline = false; pose.setOptions({ enableSegmentation: false }); }
      draw(); report(false);
    }
    requestAnimationFrame(() => loop(id));
  }

  function stop() {
    running = false; run++;
    if (stream) stream.getTracks().forEach((t) => t.stop());
    stream = null; video.pause(); video.srcObject = null; video.removeAttribute("src");
  }

  async function start(o) {
    stop(); last = null; pose.reset();
    if (o.kind === "image") {
      source = still; mirror = false;
      await new Promise((ok, no) => { still.onload = ok; still.onerror = () => no(new Error("image")); still.src = o.url; });
      // Twice: the first pass finds the body, the second settles on it.
      for (let i = 0; i < 2; i++) await pose.send({ image: still });
      draw(); report(true);
      return;
    }
    source = video; mirror = o.kind === "camera" && o.facing !== "back";
    if (o.kind === "camera") {
      if (!navigator.mediaDevices) throw Object.assign(new Error("No camera here"), { name: "NotFoundError" });
      stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: o.facing === "back" ? "environment" : "user", width: { ideal: 960 }, height: { ideal: 720 }, frameRate: { ideal: 30 } } });
      video.srcObject = stream;
    } else { video.loop = true; video.src = URL.createObjectURL(await (await fetch(o.url)).blob()); }
    await video.play();
    running = true; loop(run);
  }

  window.kx = {
    start: (o) => start(o).catch((e) => fail(e.name === "NotAllowedError" ? "denied" : e.name === "NotFoundError" || e.name === "OverconstrainedError" ? "no-camera" : "start", e)),
    stop,
    paint: (p) => { paint = p; if (source === still && last) draw(); },
    grab: () => {
      try {
        const [w, h] = sizeOf(source), k = Math.min(1, 900 / Math.max(w, h));
        const c = document.createElement("canvas"); c.width = w * k; c.height = h * k;
        c.getContext("2d").drawImage(source, 0, 0, c.width, c.height);
        post({ type: "frame", jpeg: c.toDataURL("image/jpeg", 0.6).split(",")[1] });
      } catch (e) { fail("grab", e); }
    },
  };
  load().catch((e) => fail("load", e));
})();
`;

export function posePage(payload: string): string {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"><style>${CSS}</style></head><body><video id="video" playsinline muted></video><img id="still" alt=""><canvas id="view"></canvas>${payload}<script>${SCRIPT}</script></body></html>`;
}

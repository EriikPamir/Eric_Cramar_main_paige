/* One stage, one stack of paper.
   ---------------------------------------------------------------------
   A few thousand paper tiles form the shape named by whichever element
   with data-shape="..." is closest to the middle of the screen. When that
   changes, the same tiles fly off and fold into the next shape.

   Markup:
     data-shape="cup"        shape to show (see js/paper-shapes.js)
     data-side="left|right"  which half of the screen it sits in (desktop)
     data-step="3"           process staircase: highlight steps 0..3
     data-chapter="sun"      page colours (see css/home.css)

   Without WebGL the page still works: <html> gets the class "no-3d" and
   each section falls back to a flat colour.
   --------------------------------------------------------------------- */
import * as T from "./vendor/three.min.js";
import { fill, SHAPES } from "./paper-shapes.js?v=18";

const root = document.documentElement;
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const stops = [...document.querySelectorAll("[data-shape]")];
const { sin, cos, exp, min, max, PI, hypot, sqrt } = Math;
const clamp = (v, a, b) => max(a, min(b, v));

const DARK = new Set(["teal", "plum", "indigo"]);
const osDark = matchMedia("(prefers-color-scheme: dark)");
const isDark = () => (root.dataset.theme ? root.dataset.theme === "dark" : osDark.matches);

/* ---- Page colours follow the section in the middle of the screen ---- */
const chapters = [...document.querySelectorAll("[data-chapter]")];
function nearest(list) {
  const mid = innerHeight * 0.52;
  let best = null, bd = Infinity;
  for (const el of list) {
    const r = el.getBoundingClientRect();
    if (!r.height) continue;
    const d = r.top <= mid && r.bottom >= mid ? 0 : min(Math.abs(r.top - mid), Math.abs(r.bottom - mid));
    if (d < bd || (d === 0 && bd === 0)) { bd = d; best = el; }
  }
  return best;
}
function paint() {
  const el = nearest(chapters);
  if (el && root.dataset.chapter !== el.dataset.chapter) root.dataset.chapter = el.dataset.chapter;
}

let renderer;
try {
  const canvas = document.querySelector("[data-paper-canvas]");
  renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
} catch (e) {
  root.classList.add("no-3d");
}
paint();
if (renderer) start();
else addEventListener("scroll", paint, { passive: true });

function start() {
  root.classList.add("has-3d");
  const small = innerWidth < 760;
  const COUNT = small ? 1500 : 3200;
  const c = new T.Color();
  const toRGB = (css) => { c.set(css); return [c.r, c.g, c.b]; };

  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.NeutralToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  let ratio = min(devicePixelRatio || 1, small ? 1.75 : 2);

  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(32, 1, 0.1, 60);
  camera.position.set(0, 0, 11);

  scene.add(new T.HemisphereLight("#ffffff", "#b9a7c9", 1.55));
  const key = new T.DirectionalLight("#fff4e6", 2.7);
  key.position.set(-4.5, 7, 8);
  key.castShadow = true;
  key.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -7, right: 7, top: 6, bottom: -6, near: 1, far: 26 });
  key.shadow.bias = -0.0008;
  key.shadow.normalBias = 0.03;
  key.shadow.radius = 4;
  scene.add(key);
  const rim = new T.DirectionalLight("#9fd8ff", 0.7);
  rim.position.set(6, -2, 3);
  scene.add(rim);

  const wall = new T.Mesh(new T.PlaneGeometry(60, 40), new T.ShadowMaterial({ opacity: 0.2 }));
  wall.position.z = -3.4;
  wall.receiveShadow = true;
  scene.add(wall);

  const mesh = new T.InstancedMesh(
    new T.BoxGeometry(1, 1, 1),
    new T.MeshStandardMaterial({ roughness: 0.82, metalness: 0 }),
    COUNT
  );
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(COUNT * 3), 3);
  mesh.instanceColor.setUsage(T.DynamicDrawUsage);
  const holder = new T.Group();
  holder.add(mesh);
  scene.add(holder);

  /* ---- Tile state ---- */
  const cache = {};
  const get = (name) => cache[name] || (cache[name] = fill(name, COUNT, toRGB));
  const fPos = new Float32Array(COUNT * 3), fU = new Float32Array(COUNT * 3), fV = new Float32Array(COUNT * 3);
  const cPos = new Float32Array(COUNT * 3), cU = new Float32Array(COUNT * 3), cV = new Float32Array(COUNT * 3);
  const axis = new Float32Array(COUNT * 3), wind = new Float32Array(COUNT * 3), wait = new Float32Array(COUNT);
  const flash = [CSS_("#17a598"), CSS_("#f2685d"), CSS_("#ffbe3d"), CSS_("#ffffff")];
  function CSS_(v) { return toRGB(v); }
  const lit = toRGB("#f2685d"), litTop = toRGB("#ff9186");

  for (let i = 0; i < COUNT; i++) {
    let x = Math.random() - 0.5, y = Math.random() - 0.5, z = Math.random() - 0.5; const l = hypot(x, y, z) || 1;
    axis.set([x / l, y / l, z / l], i * 3);
    wind.set([(Math.random() - 0.5) * 2.6, (Math.random() - 0.3) * 1.8, Math.random() * 2.4], i * 3);
    wait[i] = (i / COUNT) * 0.5 + Math.random() * 0.18;
    /* First entrance: sheets fall in from above */
    const a = Math.random() * PI * 2, s = 0.09;
    cPos.set([(Math.random() - 0.5) * 11, 4.5 + Math.random() * 5, (Math.random() - 0.5) * 5], i * 3);
    cU.set([s * cos(a), s * sin(a), 0], i * 3);
    cV.set([-s * sin(a), s * cos(a), 0], i * 3);
    mesh.instanceColor.array.set([1, 1, 1], i * 3);
  }

  let shape = null, stop = null, step = -1, t0 = 0, time = 0, span = 1.5;
  function go(name) {
    if (shape && shape.name === name) return;
    fPos.set(cPos); fU.set(cU); fV.set(cV);
    span = shape ? 1.25 : 1.9;
    shape = get(name);
    t0 = time;
  }

  /* ---- Pointer ---- */
  const ptr = new T.Vector2(9, 9), soft = new T.Vector2(0, 0), ray = new T.Raycaster();
  const face = new T.Plane(new T.Vector3(0, 0, 1), 0), hit = new T.Vector3(99, 99, 0), hot = new T.Vector3(99, 99, 0), bang = new T.Vector3();
  let bangAt = -9, seen = false;
  addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    ptr.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
    seen = true;
  }, { passive: true });
  document.addEventListener("pointerleave", () => { seen = false; });
  addEventListener("click", (e) => {
    if (calm.matches || e.target.closest("a, button, input, .plan, .accordion-item, .gallery-modal")) return;
    ray.setFromCamera(new T.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), camera);
    if (ray.ray.intersectPlane(face, bang)) { holder.updateMatrixWorld(); holder.worldToLocal(bang); bangAt = time; }
  });

  /* ---- Layout ---- */
  const place = { x: 0, y: 0, s: 1 };
  let W = 1, H = 1;
  function resize() {
    const cv = renderer.domElement;
    const w = cv.clientWidth, h = cv.clientHeight;
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    H = 2 * 11 * Math.tan((16 * PI) / 180); W = H * camera.aspect;
  }
  addEventListener("resize", resize);
  resize();

  function target() {
    const full = shape.def.full, tall = innerWidth <= 900;
    if (full) return { x: 0, y: 0, s: tall ? 0.8 : max(1, W / 11.5) };
    const z = shape.def.size || 1, dy = shape.def.y || 0;
    if (tall) return { x: 0, y: H * 0.235 + dy * 0.5, s: (min(W * 0.86, H * 0.43) / 5) * z };
    const side = stop.dataset.side === "left" ? -1 : stop.dataset.side === "center" ? 0 : 1;
    return { x: side * W * (stop.id === "home" ? 0.275 : 0.24), y: dy - 0.12, s: (min(W * 0.45, H * 0.8) / 4.9) * z };
  }

  const m = mesh.instanceMatrix.array, col = mesh.instanceColor.array;
  const sheet = [1, 1, 1];
  let first = true;

  function tiles(dt) {
    const S = shape, P = S.pos, SU = S.U, SV = S.V, SC = S.col, G = S.g;
    const still = calm.matches, el = still ? 99 : time - t0;
    const field = S.def.full, age = time - bangAt, wave = age * 5.5, power = age < 3 ? exp(-age * 1.5) : 0;
    const kc = still ? 1 : 1 - exp(-dt * 7), R = field ? 1.1 : 0.62;
    for (let i = 0, j = 0, q = 0; i < COUNT; i++, j += 3, q += 16) {
      const p = clamp((el - wait[i] * (span / 1.5)) / span, 0, 1), e = p < 0.5 ? 4 * p * p * p : 1 - (2 - 2 * p) ** 3 / 2, fly = sin(p * PI);
      let x = P[j], y = P[j + 1], z = P[j + 2], g = G[i], turn = 0;

      /* Small life inside each shape */
      if (!still) {
        if (g === 40) { y += 0.32 * sin(x * 0.7 + time * 0.8) + 0.26 * sin(z * 0.9 - time * 0.6 + x * 0.3); turn = 0.35 * sin(x * 0.7 + time * 0.8 + 1.2); }
        else if (g === 99) { x += 0.25 * sin(time * 0.5 + i); y += 0.3 * sin(time * 0.4 + i * 1.7); turn = time * 0.6 + i; }
        else if (g >= 30) { if (g - 30 === step) y += 0.1 + 0.05 * sin(time * 3); }
        else if (g >= 20) y += 0.2 * max(0, sin(time * 3.4 - (g - 20) * 0.75));
        else if (g >= 10) { x += 0.1 * sin(time * 1.6 + y * 2.4 + g); }
        else if (g) z += 0.07 * sin(time * 1.5 + g * 1.3);
      }

      x = fPos[j] + (x - fPos[j]) * e; y = fPos[j + 1] + (y - fPos[j + 1]) * e; z = fPos[j + 2] + (z - fPos[j + 2]) * e;
      if (fly > 0.001) { x += wind[j] * fly; y += wind[j + 1] * fly; z += wind[j + 2] * fly; turn += e * PI * 2; }
      let ux = fU[j] + (SU[j] - fU[j]) * e, uy = fU[j + 1] + (SU[j + 1] - fU[j + 1]) * e, uz = fU[j + 2] + (SU[j + 2] - fU[j + 2]) * e;
      let vx = fV[j] + (SV[j] - fV[j]) * e, vy = fV[j + 1] + (SV[j + 1] - fV[j + 1]) * e, vz = fV[j + 2] + (SV[j + 2] - fV[j + 2]) * e;

      /* Resting pose without pointer effects: what the next flight starts from */
      cPos[j] = x; cPos[j + 1] = y; cPos[j + 2] = z; cU[j] = ux; cU[j + 1] = uy; cU[j + 2] = uz; cV[j] = vx; cV[j + 1] = vy; cV[j + 2] = vz;

      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, nl = sqrt(nx * nx + ny * ny + nz * nz) || 1;
      nx /= nl; ny /= nl; nz /= nl;

      if (!still) {
        /* Cursor ruffles the sheets */
        let dx = x - hot.x, dy = y - hot.y, d2 = dx * dx + dy * dy + (field ? (z - hot.z) ** 2 : 0);
        if (d2 < R * R * 6) {
          const f = exp(-d2 / (R * R)) * (z > hot.z - 1.6 ? 1 : 0.4), d = sqrt(d2) + 0.15;
          x += nx * f * 0.42 + (dx / d) * f * 0.3; y += ny * f * 0.42 + (dy / d) * f * 0.3; z += nz * f * 0.42 + f * 0.25; turn += f * 1.9;
        }
        /* Click sends a shock wave through them */
        if (power > 0.01) {
          dx = x - bang.x; dy = y - bang.y; const dz = z - bang.z, d = sqrt(dx * dx + dy * dy + dz * dz) + 0.01, f = exp(-((d - wave) ** 2) * 1.6) * power * 2.1;
          x += (dx / d) * f; y += (dy / d) * f; z += (dz / d) * f + f * 0.8; turn += f * 2.6;
        }
      }

      if (turn) {
        const ax = axis[j], ay = axis[j + 1], az = axis[j + 2], s = sin(turn), k = cos(turn), o = 1 - k;
        let d = (ax * ux + ay * uy + az * uz) * o, a = ux * k + (ay * uz - az * uy) * s + ax * d, b = uy * k + (az * ux - ax * uz) * s + ay * d, w = uz * k + (ax * uy - ay * ux) * s + az * d;
        ux = a; uy = b; uz = w;
        d = (ax * vx + ay * vy + az * vz) * o; a = vx * k + (ay * vz - az * vy) * s + ax * d; b = vy * k + (az * vx - ax * vz) * s + ay * d; w = vz * k + (ax * vy - ay * vx) * s + az * d;
        vx = a; vy = b; vz = w;
        nx = uy * vz - uz * vy; ny = uz * vx - ux * vz; nz = ux * vy - uy * vx; nl = sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= nl; ny /= nl; nz /= nl;
      }

      const h = nl > 1e-7 ? 0.022 : 0.00001;
      m[q] = ux; m[q + 1] = uy; m[q + 2] = uz; m[q + 4] = vx; m[q + 5] = vy; m[q + 6] = vz;
      m[q + 8] = nx * h; m[q + 9] = ny * h; m[q + 10] = nz * h; m[q + 12] = x; m[q + 13] = y; m[q + 14] = z; m[q + 15] = 1;

      let r = SC[j], gg = SC[j + 1], b = SC[j + 2];
      if (g >= 30 && g < 40 && g - 30 <= step) { const L = g - 30 === step ? lit : litTop; r = L[0]; gg = L[1]; b = L[2]; }
      if (g === 40) { r = sheet[0]; gg = sheet[1]; b = sheet[2]; }
      if (fly > 0.25 && i % 3) { const f = flash[i & 3]; r = f[0]; gg = f[1]; b = f[2]; }
      col[j] += (r - col[j]) * kc; col[j + 1] += (gg - col[j + 1]) * kc; col[j + 2] += (b - col[j + 2]) * kc;
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
  }

  /* The rolling sheet is always a shade of the current page colour */
  const styles = getComputedStyle(root), white = new T.Color("#ffffff");
  function tint() {
    c.set(styles.getPropertyValue("--page").trim() || "#ffffff").lerp(white, isDark() ? 0.05 : 0.3);
    sheet[0] = c.r; sheet[1] = c.g; sheet[2] = c.b;
  }

  function read() {
    paint();
    if (shape && shape.def.full) tint();
    stop = nearest(stops) || stops[0];
    step = stop.dataset.step === undefined ? -1 : +stop.dataset.step;
    go(stop.dataset.shape);
  }

  let last = performance.now(), slow = 0, frames = 0;
  function frame(now) {
    const raw = (now - last) / 1000, dt = min(raw, 0.05);
    last = now; time += dt;
    read();

    /* Slow device: drop resolution, never the content */
    if (raw < 0.5 && ++frames > 40 && ratio > 1) {
      slow = raw > 0.026 ? slow + 1 : max(0, slow - 1);
      if (slow > 45) { ratio = max(1, ratio - 0.5); slow = 0; frames = 0; resize(); }
    }

    const to = target(), k = first || calm.matches ? 1 : 1 - exp(-dt * 4.2), d = shape.def;
    place.x += (to.x - place.x) * k; place.y += (to.y - place.y) * k; place.s += (to.s - place.s) * k;
    const box = stop.getBoundingClientRect(), prog = clamp((innerHeight * 0.5 - box.top) / max(box.height, 1), 0, 1) - 0.5;
    soft.x += ((seen ? ptr.x : 0) - soft.x) * k; soft.y += ((seen ? ptr.y : 0) - soft.y) * k;
    const live = calm.matches ? 0 : 1, home = d.make.name === "logo" && stop.id === "home";
    const sway = home ? max(0, prog) * 2 * d.sway : prog * d.sway;
    const rx = d.rot[0] - soft.y * 0.16 * live, ry = d.rot[1] + (sway + soft.x * (d.full ? 0.04 : 0.3) + (d.full ? 0 : sin(time * 0.5) * 0.09)) * live;
    const rz = d.rot[2] + (shape.name === "plane" ? sin(time * 1.1) * 0.1 * live : 0);
    holder.rotation.x += (rx - holder.rotation.x) * k; holder.rotation.y += (ry - holder.rotation.y) * k; holder.rotation.z += (rz - holder.rotation.z) * k;
    holder.position.set(place.x, place.y + (d.full ? 0 : sin(time * 0.9) * 0.05 * live), 0);
    holder.scale.setScalar(place.s);
    holder.updateMatrixWorld();

    if (seen) { ray.setFromCamera(ptr, camera); if (ray.ray.intersectPlane(face, hit)) holder.worldToLocal(hit); } else hit.set(99, 99, 0);
    if (hot.x > 50 || hit.x > 50) hot.copy(hit); else hot.lerp(hit, 1 - exp(-dt * 12));

    tiles(dt);
    wall.material.opacity = DARK.has(root.dataset.chapter) || isDark() ? 0.36 : 0.2;
    renderer.render(scene, camera);
    first = false;
  }
  renderer.setAnimationLoop(frame);
  document.addEventListener("visibilitychange", () => { last = performance.now(); renderer.setAnimationLoop(document.hidden ? null : frame); });
  renderer.domElement.addEventListener("webglcontextlost", () => { root.classList.remove("has-3d"); root.classList.add("no-3d"); renderer.setAnimationLoop(null); addEventListener("scroll", paint, { passive: true }); });

  /* Cut the remaining shapes while the browser is idle */
  const rest = Object.keys(SHAPES), idle = window.requestIdleCallback || ((f) => setTimeout(f, 60));
  (function next() { const n = rest.shift(); if (n) { get(n); idle(next); } })();
}

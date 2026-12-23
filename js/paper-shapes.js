/* Paper shapes for js/paper-scene.js.
   ---------------------------------------------------------------------
   Every shape is a list of "patches": small surfaces p(u, v) -> [x, y, z]
   with u, v in 0..1. fill() cuts all patches into paper tiles so that any
   shape uses the same number of tiles, which is what lets one shape fly
   apart and land as another.

   To add a shape: write a function returning patches, add it to SHAPES,
   then use its name in data-shape="..." in index.html. Shapes marked
   param take a value after a colon: data-shape="pages:5".
   --------------------------------------------------------------------- */

const W = "#ffffff", PAPER = "#f3f0ec", GREY = "#cfcac5", INK = "#241a2b";
const TEAL = "#17a598", MINT = "#9be3d8", CORAL = "#f2685d", BLUSH = "#ffb9ae", SUN = "#ffbe3d", BLUE = "#3c55d9";

const { sin, cos, PI, hypot, abs, max, min, round } = Math;
const TAU = PI * 2;
const mix = (a, b, t) => a + (b - a) * t;
const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const dist = (a, b) => hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/* Four corners: a (0,0), b (1,0), c (1,1), d (0,1) */
function quad(a, b, c, d, color, g = 0) {
  return {
    p: (u, v) => mix3(mix3(a, b, u), mix3(d, c, u), v),
    lu: max(dist(a, b), dist(d, c)), lv: max(dist(a, d), dist(b, c)), color, g,
  };
}
/* Flat rectangle facing the viewer, x/y = its center */
function rect(x, y, w, h, z, color, g = 0) {
  return quad([x - w / 2, y - h / 2, z], [x + w / 2, y - h / 2, z], [x + w / 2, y + h / 2, z], [x - w / 2, y + h / 2, z], color, g);
}
function box(x, y, z, w, h, d, front, side, top, g = 0) {
  const X = w / 2, Y = h / 2, Z = d / 2;
  const P = (i, j, k) => [x + i * X, y + j * Y, z + k * Z];
  return [
    quad(P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1), front, g),
    quad(P(1, -1, 1), P(1, -1, -1), P(1, 1, -1), P(1, 1, 1), side, g),
    quad(P(-1, -1, -1), P(-1, -1, 1), P(-1, 1, 1), P(-1, 1, -1), side, g),
    quad(P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1), top, g),
    quad(P(1, -1, -1), P(-1, -1, -1), P(-1, 1, -1), P(1, 1, -1), side, g),
  ];
}
/* Surface of revolution between two rings */
function ring(r0, y0, r1, y1, color, g = 0, cx = 0) {
  return {
    p: (u, v) => { const r = mix(r0, r1, v), a = u * TAU; return [cx + r * sin(a), mix(y0, y1, v), r * cos(a)]; },
    lu: TAU * max(r0, r1), lv: hypot(r1 - r0, y1 - y0), color, g,
  };
}
/* Tube along a curve c(u) -> [x, y, z] lying in the x/y plane */
function tube(c, len, r, color, g = 0) {
  return {
    p: (u, v) => {
      const a = c(u), b = c(min(u + 0.01, 1)), q = u > 0.99 ? c(0.98) : a, e = u > 0.99 ? a : b;
      let tx = e[0] - q[0], ty = e[1] - q[1]; const l = hypot(tx, ty) || 1; tx /= l; ty /= l;
      const k = v * TAU;
      return [a[0] - ty * r * cos(k), a[1] + tx * r * cos(k), a[2] - r * sin(k)];
    },
    lu: len, lv: TAU * r, color, g,
  };
}
/* Rounded rectangle with clean edges: a square bent part-way to a disc */
function pillow(x, y, w, h, z, bend, color, g = 0) {
  return {
    p: (u, v) => {
      const a = u * 2 - 1, b = v * 2 - 1;
      return [x + w / 2 * mix(a, a * Math.sqrt(1 - b * b / 2), bend), y + h / 2 * mix(b, b * Math.sqrt(1 - a * a / 2), bend), z];
    }, lu: w, lv: h, color, g,
  };
}
function pillowRim(x, y, w, h, z, d, bend, color, g = 0) {
  const front = pillow(x, y, w, h, z, bend, color).p;
  return {
    p: (u, v) => {
      const k = (u * 4) % 4, s = Math.floor(k), f = k - s;
      const q = s === 0 ? front(f, 0) : s === 1 ? front(1, f) : s === 2 ? front(1 - f, 1) : front(0, 1 - f);
      return [q[0], q[1], z - v * d];
    }, lu: 2 * (w + h) * 0.92, lv: d, color, g,
  };
}
function sphere(x, y, z, r, color, g = 0) {
  return {
    p: (u, v) => { const a = u * TAU, b = mix(-PI / 2, PI / 2, v); return [x + r * cos(b) * sin(a), y + r * sin(b), z + r * cos(b) * cos(a)]; },
    lu: TAU * r * 0.8, lv: PI * r, color, g,
  };
}

/* ---------------------------------------------------------------- */

/* The studio mark, traced from images/Logo.png and given real depth */
function logo() {
  const S = 1 / 178, P = (px, py, z) => [(px - 641) * S, (603 - py) * S, z];
  const A = P(367, 402, 0), top = P(673, 206, -1.1), right = P(915, 333, 0), near = P(609, 533, 1.1), B = P(367, 692, 0);
  const back = P(596, 538, -1.1), fr = P(865, 697, 0), fl = P(679, 885, 1.1), bl = P(679, 1000, 1.1), br = P(865, 890, 0);
  const shade = (u, v) => { const k = min(1, 0.45 + v * 0.8); return [0.93 * k, 0.92 * k, 0.95 * k]; };
  return [
    quad(A, near, right, top, W),
    quad(B, near, near, A, PAPER),
    quad(B, back, fr, fl, shade),
    quad(fl, fr, br, bl, PAPER),
  ];
}

function phone() {
  const z = 0.16, out = [pillow(0, 0, 2.2, 4.3, z, 0.22, W), pillowRim(0, 0, 2.2, 4.3, z, 0.32, 0.22, INK), pillow(0, 0, 2.2, 4.3, -z, 0.22, GREY)];
  out.push(rect(0, 1.05, 1.7, 1.25, z + 0.16, CORAL), rect(-0.3, 0.12, 1.1, 0.2, z + 0.1, INK), rect(-0.1, -0.25, 1.5, 0.13, z + 0.08, GREY), rect(-0.2, -0.52, 1.3, 0.13, z + 0.08, GREY));
  out.push(rect(0, -1.2, 1.7, 0.48, z + 0.28, TEAL));
  return out;
}

function bars() {
  const hs = [0.9, 1.5, 1.2, 2.2, 2.9], cs = [MINT, TEAL, BLUSH, CORAL, SUN], out = [];
  hs.forEach((h, i) => out.push(...box(-1.9 + i * 0.95, -1.7 + h / 2, 0, 0.66, h, 0.66, cs[i], cs[i], W, i + 1)));
  out.push(quad([-2.6, -1.72, 0.9], [2.6, -1.72, 0.9], [2.6, -1.72, -0.9], [-2.6, -1.72, -0.9], W));
  return out;
}

function pencil() {
  const out = [], n = 6, r = 0.46;
  const pt = (i, y, k = 1) => [k * r * sin(i / n * TAU), y, k * r * cos(i / n * TAU)];
  for (let i = 0; i < n; i++) {
    out.push(quad(pt(i, -1), pt(i + 1, -1), pt(i + 1, 1.7), pt(i, 1.7), i % 2 ? SUN : "#ffd272"));
    out.push(quad(pt(i, -1.85, 0.35), pt(i + 1, -1.85, 0.35), pt(i + 1, -1), pt(i, -1), PAPER));
    out.push(quad(pt(i, -2.35, 0.02), pt(i + 1, -2.35, 0.02), pt(i + 1, -1.85, 0.35), pt(i, -1.85, 0.35), INK));
    out.push(quad(pt(i, 1.7), pt(i + 1, 1.7), pt(i + 1, 1.95), pt(i, 1.95), GREY));
    out.push(quad(pt(i, 1.95), pt(i + 1, 1.95), pt(i + 1, 2.4), pt(i, 2.4), CORAL));
  }
  /* The line it has just drawn */
  out.push({ p: (u, v) => [mix(0.1, 2.5, u), -2.42 + 0.22 * sin(u * 11) * (1 - u * 0.3) - v * 0.1, 0.05 - v * 0.05], lu: 3.4, lv: 0.12, color: INK });
  return out;
}

/* Colour swatches fanned out like a paint deck */
function swatches() {
  const cs = [INK, BLUE, TEAL, MINT, SUN, CORAL, BLUSH], out = [];
  cs.forEach((c, i) => {
    const a = mix(1.05, -1.05, i / 6), z = i * 0.13 - 0.4, s = sin(a), k = cos(a);
    const T = (x, y) => [x * k - y * s, x * s + y * k - 1.7, z];
    out.push(quad(T(-0.55, 0.9), T(0.55, 0.9), T(0.55, 3.7), T(-0.55, 3.7), c, i + 1), quad(T(-0.55, -0.1), T(0.55, -0.1), T(0.55, 0.9), T(-0.55, 0.9), W, i + 1));
  });
  return out;
}

/* Four-pointed spark, folded along its ridges, with two small ones */
function spark() {
  const out = [];
  const star = (x, y, R, r, h, c1, c2, g) => {
    for (let i = 0; i < 8; i++) {
      const q = (j) => { const a = j / 8 * TAU, k = j % 2 ? r : R; return [x + k * sin(a), y + k * cos(a), 0]; };
      for (const s of [1, -1]) out.push(quad(q(i), q(i + 1), [x, y, h * s], [x, y, h * s], i % 2 ? c1 : c2, g));
    }
  };
  star(-0.35, -0.2, 2.1, 0.62, 0.7, W, MINT, 1);
  star(1.65, 1.45, 0.85, 0.26, 0.32, SUN, "#ffd98a", 2);
  star(1.75, -1.55, 0.55, 0.17, 0.22, CORAL, BLUSH, 3);
  return out;
}

function parcel() {
  const T = (u) => abs(u - 0.5) < 0.09;
  const face = (c) => (u) => (T(u) ? CORAL : c);
  const out = box(0, -0.35, 0, 2.7, 2.1, 2.2, face("#e3b98a"), "#c99a68", face("#f0cda3"));
  const y = 0.7, X = 1.35, Z = 1.1; /* open flaps */
  out.push(quad([-X, y, Z], [X, y, Z], [X, y + 0.55, Z + 0.75], [-X, y + 0.55, Z + 0.75], "#f0cda3", 1));
  out.push(quad([X, y, Z], [X, y, -Z], [X + 0.75, y + 0.5, -Z], [X + 0.75, y + 0.5, Z], "#e3b98a", 1));
  out.push(quad([-X, y, -Z], [-X, y, Z], [-X - 0.75, y + 0.5, Z], [-X - 0.75, y + 0.5, -Z], "#e3b98a", 1));
  out.push(sphere(0, 1.6, 0, 0.55, (u) => (Math.floor(u * 10) % 2 ? TEAL : W), 2));
  return out;
}

function gem() {
  const out = [], n = 8, R = 2.15, r = 1.25, yT = 1.25, yG = 0.45, yB = -2.1;
  const pt = (k, i, y) => [k * sin(i / n * TAU), y, k * cos(i / n * TAU)];
  const crown = [W, "#e7d8ff", "#cbb0f5", "#f5ecff"], pav = ["#b892f0", "#8f63d6", "#d9c2ff", "#7a4cc4"];
  for (let i = 0; i < n; i++) {
    out.push(quad(pt(0.02, i, yT), pt(0.02, i + 1, yT), pt(r, i + 1, yT), pt(r, i, yT), W));
    out.push(quad(pt(R, i, yG), pt(R, i + 1, yG), pt(r, i + 1, yT), pt(r, i, yT), crown[i % 4]));
    out.push(quad(pt(0.02, i, yB), pt(0.02, i + 1, yB), pt(R, i + 1, yG), pt(R, i, yG), pav[i % 4]));
  }
  return out;
}

function browser() {
  const out = [rect(0, 0, 4.6, 3.2, 0, W), rect(0, 1.82, 4.6, 0.44, 0.02, INK)];
  [CORAL, SUN, TEAL].forEach((c, i) => out.push(rect(-2.02 + i * 0.27, 1.82, 0.17, 0.17, 0.14, c)));
  out.push(rect(0, 0, 4.6, 3.2, -0.14, GREY));
  out.push(rect(-1.05, 0.95, 2.0, 0.26, 0.12, INK), rect(-1.3, 0.55, 1.5, 0.26, 0.12, INK), rect(-1.15, 0.12, 1.8, 0.1, 0.08, GREY), rect(-1.25, -0.1, 1.6, 0.1, 0.08, GREY));
  out.push(rect(-1.5, -0.5, 1.1, 0.36, 0.34, CORAL, 1), rect(1.15, 0.45, 1.9, 1.7, 0.4, TEAL, 2));
  [-1.48, 0, 1.48].forEach((x, i) => out.push(rect(x, -1.18, 1.26, 0.6, 0.2, [MINT, SUN, BLUSH][i], 3)));
  return out;
}

function bag() {
  const out = [], b = 1.35, t = 1.55, d = 0.72, y0 = -2, y1 = 0.95;
  const P = (i, y, k) => { const m = mix(b, t, (y - y0) / (y1 - y0)); return [i * m, y, k * d]; };
  const band = (u, v) => (v > 0.36 && v < 0.6 ? TEAL : W);
  out.push(quad(P(-1, y0, 1), P(1, y0, 1), P(1, y1, 1), P(-1, y1, 1), band));
  out.push(quad(P(1, y0, -1), P(-1, y0, -1), P(-1, y1, -1), P(1, y1, -1), band));
  /* sides creased inwards */
  for (const s of [1, -1]) {
    const c0 = [s * (b - 0.15), y0, 0], c1 = [s * (t - 0.35), y1, 0];
    out.push(quad(P(s, y0, 1), c0, c1, P(s, y1, 1), GREY), quad(c0, P(s, y0, -1), P(s, y1, -1), c1, PAPER));
    const arc = (u) => [mix(-0.62, 0.62, u), y1 - 0.12 + 1.15 * sin(u * PI) ** 0.7, s * (d + 0.03)];
    out.push(tube(arc, 3, 0.07, INK));
  }
  return out;
}

function cup() {
  const out = [], prof = [[0.75, -1.35], [1.15, -1.05], [1.4, -0.4], [1.5, 0.45]];
  for (let i = 0; i < 3; i++) out.push(ring(prof[i][0], prof[i][1], prof[i + 1][0], prof[i + 1][1], i === 1 ? CORAL : W));
  out.push(ring(1.5, 0.45, 1.36, 0.45, W), ring(1.36, 0.45, 1.3, 0.1, PAPER), ring(1.32, 0.2, 0.02, 0.2, "#5b3420"));
  out.push(ring(0.6, -1.38, 2.35, -1.12, W), ring(2.35, -1.12, 2.35, -1.2, GREY), ring(2.35, -1.2, 0.7, -1.5, GREY));
  out.push(tube((u) => { const a = mix(1.35, -1.5, u); return [1.38 + 0.72 * cos(a), -0.28 + 0.62 * sin(a), 0]; }, 1.9, 0.13, W));
  [-0.5, 0.1, 0.65].forEach((x, i) => out.push({
    p: (u, v) => { const y = 0.7 + v * (1.5 + i % 2 * 0.4), k = sin(v * PI); return [x + 0.2 * sin(v * 5 + i * 2) + (u - 0.5) * 0.24 * k, y, 0.12 * cos(v * 4)]; },
    lu: 0.24, lv: 1.8, color: W, g: 10 + i,
  }));
  return out;
}

function bubble() {
  const out = [], z = 0.3;
  out.push(pillow(-0.15, 0.35, 3.9, 2.5, z, 0.42, W), pillowRim(-0.15, 0.35, 3.9, 2.5, z, 0.6, 0.42, GREY), pillow(-0.15, 0.35, 3.9, 2.5, -z, 0.42, GREY));
  out.push(quad([-1.35, -0.8, z], [-0.45, -0.85, z], [-1.6, -1.75, 0], [-1.6, -1.75, 0], W), quad([-1.35, -0.8, -z], [-0.45, -0.85, -z], [-1.6, -1.75, 0], [-1.6, -1.75, 0], GREY));
  [CORAL, SUN, TEAL].forEach((c, i) => out.push(sphere(-1.15 + i, 0.35, 0.5, 0.31, c, 20 + i)));
  out.push(pillow(1.6, -1.35, 1.9, 1.05, 0.75, 0.42, MINT, 5), pillowRim(1.6, -1.35, 1.9, 1.05, 0.75, 0.35, 0.42, TEAL, 5));
  out.push(rect(1.6, -1.22, 1.15, 0.13, 0.86, INK, 5), rect(1.42, -1.48, 0.8, 0.13, 0.86, INK, 5));
  return out;
}

function stairs() {
  const out = [], n = 7, w = 0.68, h = 0.52, d = 1.7;
  for (let i = 0; i < n; i++) {
    const x = (i - 3) * w, H = (i + 1) * h, y = -1.95;
    out.push(quad([x - w / 2, y, d / 2], [x + w / 2, y, d / 2], [x + w / 2, y + H, d / 2], [x - w / 2, y + H, d / 2], W, 30 + i));
    out.push(quad([x - w / 2, y + H, d / 2], [x + w / 2, y + H, d / 2], [x + w / 2, y + H, -d / 2], [x - w / 2, y + H, -d / 2], PAPER, 30 + i));
    out.push(quad([x - w / 2, y + H - h, -d / 2], [x - w / 2, y + H - h, d / 2], [x - w / 2, y + H, d / 2], [x - w / 2, y + H, -d / 2], GREY, 30 + i));
  }
  return out;
}

/* A long sheet that rolls like slow water, used behind text-heavy parts */
function field() {
  return [{ p: (u, v) => [mix(-8.5, 8.5, u), -2.95, mix(3.2, -7, v)], lu: 17, lv: 10.2, gap: 0.985, color: W, g: 40 }];
}

function plane() {
  const N = [0, 0, 2.5], z = -1.9;
  const L = [-2, 0.42, z], R = [2, 0.42, z], cl = [-0.24, 0.12, z], cr = [0.24, 0.12, z], K = [0, -0.85, z];
  return [
    quad(cl, L, N, N, W), quad(R, cr, N, N, W),
    quad(K, cl, N, N, GREY), quad(cr, K, N, N, BLUSH),
  ];
}

/* A letter coming out of its envelope */
function envelope() {
  const w = 2.05, b = -1.55, t = 0.75, m = -0.55, z = 0.3;
  return [
    quad([-w, b, -z], [w, b, -z], [w, t, -z], [-w, t, -z], GREY),
    quad([-w, t, -z], [w, t, -z], [0, 2.05, -0.75], [0, 2.05, -0.75], PAPER, 1),
    rect(0, 0.45, 3.5, 2.5, 0, W, 2), rect(-0.55, 1.2, 1.9, 0.2, 0.12, INK, 2), rect(0, 0.82, 3, 0.12, 0.1, GREY, 2), rect(-0.2, 0.56, 2.6, 0.12, 0.1, GREY, 2),
    rect(1.2, 1.25, 0.5, 0.42, 0.14, CORAL, 2),
    quad([-w, b, z], [0, m, z + 0.08], [-w, t, z], [-w, t, z], SUN), quad([w, b, z], [w, t, z], [0, m, z + 0.08], [0, m, z + 0.08], SUN),
    quad([-w, b, z], [w, b, z], [0, m + 0.15, z + 0.16], [0, m + 0.15, z + 0.16], "#ffd98a"),
    quad([-w, b, -z], [-w, b, z], [-w, t, z], [-w, t, -z], SUN), quad([w, b, z], [w, b, -z], [w, t, -z], [w, t, z], SUN), quad([-w, b, -z], [w, b, -z], [w, b, z], [-w, b, z], SUN),
  ];
}

function coins() {
  const out = [];
  [[-1.35, 0.3, 4, 0.75], [0.35, -0.5, 7, 0.75], [1.75, 0.55, 2, 0.75]].forEach(([x, z, n, r], k) => {
    for (let i = 0; i < n; i++) {
      const y = -1.7 + i * 0.42, jx = 0.07 * sin(i * 2.3 + k), up = (q) => ({ ...q, p: (u, v) => { const c = q.p(u, v); return [c[0], c[1], c[2] + z]; } });
      out.push(up(ring(r, y, r, y + 0.36, i % 2 ? "#e89f1c" : SUN, k + 1, x + jx)), up(ring(r, y + 0.36, 0.02, y + 0.36, "#ffd98a", k + 1, x + jx)));
    }
  });
  return out;
}

/* pages:n — a site drawn as n sheets standing one behind another */
function pages(param) {
  const n = max(1, min(12, +param || 1)), k = 1 / (1 + (n - 1) * 0.055), out = [], tops = [CORAL, TEAL, SUN, BLUE, MINT, BLUSH];
  for (let i = 0; i < n; i++) {
    const o = i - (n - 1) / 2, x = o * 0.36 * k, y = o * 0.2 * k, z = -o * 0.62 * k, S = (v) => v * k;
    const R = (cx, cy, w, h, dz, c) => out.push(rect(x + S(cx), y + S(cy), S(w), S(h), z + S(dz), c, i % 5 + 1));
    R(0, 0, 2.7, 3.5, 0, W); R(0, 1.6, 2.7, 0.3, 0.05, INK); R(0, 0.85, 2.3, 0.9, 0.14, tops[i % 6]);
    R(-0.35, 0.14, 1.6, 0.17, 0.08, INK); R(-0.1, -0.2, 2.1, 0.1, 0.06, GREY); R(-0.2, -0.42, 1.9, 0.1, 0.06, GREY);
    R(-0.62, -1.1, 1.06, 0.8, 0.12, tops[(i + 1) % 6]); R(0.62, -1.1, 1.06, 0.8, 0.12, tops[(i + 2) % 6]);
  }
  return out;
}

/* text:Anything — letters built from square sheets, with coloured edges.
   Works for any language the page font covers. */
function text(param, room, toRGB) {
  const words = param.trim().split(/\s+/), all = words.join(" ");
  let lines = [all];
  if (all.length > 9 && words.length > 1) {
    let best = 1e9;
    for (let i = 1; i < words.length; i++) {
      const a = words.slice(0, i).join(" "), b = words.slice(i).join(" "), m = max(a.length, b.length);
      if (m < best) { best = m; lines = [a, b]; }
    }
  }
  const cv = document.createElement("canvas"), g = cv.getContext("2d", { willReadFrequently: true }), F = 120, font = `850 ${F}px Geologica, sans-serif`;
  g.font = font;
  const w = Math.ceil(max(...lines.map((l) => g.measureText(l).width))) + 12, h = Math.ceil(F * 1.02 * lines.length + F * 0.28);
  cv.width = w; cv.height = h; g.font = font; g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillStyle = "#000";
  lines.forEach((l, i) => g.fillText(l, w / 2, F * 0.95 + i * F * 1.02));
  const px = g.getImageData(0, 0, w, h).data;
  const on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && px[((y | 0) * w + (x | 0)) * 4 + 3] > 120;
  const scan = (s) => {
    const nx = Math.ceil(w / s), ny = Math.ceil(h / s), hit = (i, j) => on((i + 0.5) * s, (j + 0.5) * s), front = [], edge = [];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (hit(i, j)) {
      front.push([i, j]);
      if (!hit(i - 1, j)) edge.push([i, j, -1, 0]); if (!hit(i + 1, j)) edge.push([i, j, 1, 0]);
      if (!hit(i, j - 1)) edge.push([i, j, 0, -1]); if (!hit(i, j + 1)) edge.push([i, j, 0, 1]);
    }
    return { front, edge, n: front.length + edge.length };
  };
  let lo = 2, hi = 40;
  for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2; if (scan(m).n > room) lo = m; else hi = m; }
  const s = hi, got = scan(s), K = min(6.6 / w, 3.3 / h), c = s * K, D = min(0.75, max(0.34, 34 * K)), out = [], gap = 0.96;
  const X = (i) => ((i + 0.5) * s - w / 2) * K, Y = (j) => (h / 2 - (j + 0.5) * s) * K, white = toRGB(W), side = [toRGB(TEAL), toRGB(INK)];
  for (const [i, j] of got.front) out.push({ c: [X(i), Y(j), D / 2], U: [c * gap, 0, 0], V: [0, c * gap, 0], col: white, g: 0 });
  for (const [i, j, a, b] of got.edge) out.push({ c: [X(i) + a * c / 2, Y(j) - b * c / 2, 0], U: a ? [0, 0, -a * D] : [c * gap, 0, 0], V: a ? [0, c * gap, 0] : [0, 0, b * D], col: side[a ? 0 : 1], g: 0 });
  return out;
}

/* rot: resting [x, y, z] angles; sway: how far it turns while you scroll;
   size / y: optional fine-tuning so it fits its half of the screen */
export const SHAPES = {
  logo: { make: logo, rot: [0, 0, 0], sway: 0.9 },
  phone: { make: phone, rot: [0.05, -0.45, 0.06], sway: 0.9 },
  bars: { make: bars, rot: [0.38, -0.55, 0], sway: 0.9, size: 0.88 },
  pencil: { make: pencil, rot: [0.1, 0.3, -0.42], sway: 1.2, size: 0.92, y: 0.15 },
  swatches: { make: swatches, rot: [-0.15, -0.35, 0], sway: 0.6, size: 0.8, y: -0.1 },
  spark: { make: spark, rot: [0.05, -0.35, 0], sway: 1.1 },
  parcel: { make: parcel, rot: [0.42, 0.6, 0], sway: 1.1 },
  gem: { make: gem, rot: [0.32, 0.2, 0.1], sway: 2.4 },
  browser: { make: browser, rot: [0.08, -0.5, 0.03], sway: 0.9 },
  bag: { make: bag, rot: [0.14, -0.5, 0], sway: 1.1 },
  cup: { make: cup, rot: [0.5, -0.25, 0], sway: 1 },
  bubble: { make: bubble, rot: [0.05, 0.4, 0], sway: 0.9 },
  stairs: { make: stairs, rot: [0.36, -0.5, 0], sway: 0.3, size: 0.86 },
  field: { make: field, rot: [0.17, 0, 0], sway: 0, full: true },
  envelope: { make: envelope, rot: [0.12, -0.4, 0.04], sway: 0.4 },
  coins: { make: coins, rot: [0.42, -0.3, 0], sway: 0.6 },
  pages: { make: pages, rot: [0.12, -0.62, 0], sway: 0.5, param: true },
  text: { tiles: text, rot: [0.1, -0.2, 0], sway: 0.35, param: true, wide: true },
  plane: { make: plane, rot: [0.5, -0.95, 0.22], sway: 0.5, size: 0.86, y: 0.2 },
};

function cut(patches, s) {
  let n = 0;
  for (const q of patches) n += max(1, round(q.lu / s)) * max(1, round(q.lv / s));
  return n;
}

/* Cut a shape into exactly `count` tiles. toRGB turns a CSS colour into
   linear [r, g, b]. Spare tiles become loose paper drifting around it. */
export function fill(name, count, toRGB) {
  const cutAt = name.indexOf(":"), param = cutAt < 0 ? "" : name.slice(cutAt + 1);
  const def = SHAPES[cutAt < 0 ? name : name.slice(0, cutAt)], patches = def.make ? def.make(param) : [], dust = def.full ? 0 : round(count * 0.02), room = count - dust;
  let lo = 0.01, hi = 2;
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (cut(patches, m) > room) lo = m; else hi = m; }
  const tiles = def.tiles ? def.tiles(param, room, toRGB) : [];
  for (const q of patches) {
    const nu = max(1, round(q.lu / hi)), nv = max(1, round(q.lv / hi)), gap = q.gap || 0.965;
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const u = (i + 0.5) / nu, v = (j + 0.5) / nv, a = 0.5 / nu, b = 0.5 / nv;
      const c = q.p(u, v), u0 = q.p(u - a, v), u1 = q.p(u + a, v), v0 = q.p(u, v - b), v1 = q.p(u, v + b);
      let col = typeof q.color === "function" ? q.color(u, v) : q.color;
      if (typeof col === "string") col = toRGB(col);
      tiles.push({
        c, U: [(u1[0] - u0[0]) * gap, (u1[1] - u0[1]) * gap, (u1[2] - u0[2]) * gap],
        V: [(v1[0] - v0[0]) * gap, (v1[1] - v0[1]) * gap, (v1[2] - v0[2]) * gap], col, g: q.g || 0,
      });
    }
  }
  const loose = [W, MINT, BLUSH, SUN].map(toRGB);
  const seen = tiles.length + round(count * 0.03);
  while (tiles.length < count) {
    const k = tiles.length, a = Math.random() * TAU, r = 2.3 + Math.random() * 1.0, s = 0.05 + Math.random() * 0.07, t = Math.random() * PI;
    const show = def.full || k > seen ? 0 : s;
    tiles.push({ c: [r * cos(a), r * sin(a) * 0.95, (Math.random() - 0.6) * 3], U: [show * cos(t), show * sin(t), show * 0.4], V: [-show * sin(t), show * cos(t), show * 0.6], col: loose[k % 4], g: 99 });
  }
  /* A loose top-to-bottom order makes tiles leave and land as a flowing sheet */
  tiles.forEach((t) => (t.k = t.c[1] + t.c[0] * 0.35 + Math.random() * 0.9));
  tiles.sort((a, b) => b.k - a.k);
  const out = { name, def, pos: new Float32Array(count * 3), U: new Float32Array(count * 3), V: new Float32Array(count * 3), col: new Float32Array(count * 3), g: new Uint8Array(count) };
  for (let i = 0; i < count; i++) {
    const t = tiles[i]; out.pos.set(t.c, i * 3); out.U.set(t.U, i * 3); out.V.set(t.V, i * 3); out.col.set(t.col, i * 3); out.g[i] = t.g;
  }
  return out;
}

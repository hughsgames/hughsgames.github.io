// Polis World (computer version): the pictures of every tool, food and thing you can make, and the 3D models made
// from those same pictures, so what you hold in your hand (and what the townspeople work with) matches its icon.
// Everything here is painted in code: wooden handles with grain and a bound leather grip, metal with a bright bevel
// and a sharpened edge, rivets where the head meets the haft. Pictures are 64 × 64, drawn in a 32-unit space, so every
// detail can land on a half unit; they show at 32 or 16 pixels, both exact halvings, so nothing blurs.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const SS = 2, A = 32, N = A * SS;   // art units across, pixels per art unit, pixels across
// ---------- colours ----------
const hex = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/// A light-to-dark ramp around one colour: k = 0 is in shadow, k = 1 is in full light.
const ramp = (h) => { const c = hex(h), dk = mix(c, [10, 6, 14], 0.52), lt = mix(c, [255, 252, 240], 0.45); return (k) => (k < 0.5 ? mix(dk, c, k * 2) : mix(c, lt, (k - 0.5) * 2)); };
const noise = (x, y, s = 0) => { let h = Math.imul(Math.floor(x) * 374761393 + Math.floor(y) * 668265263 + s * 1442695041, 1274126177); h ^= h >>> 13; return ((h >>> 0) % 1000) / 1000; };
const clamp = (v) => Math.max(0, Math.min(1, v));
const MAT = {
  wood: 0x9a6a3c, darkWood: 0x6f4722, stone: 0x9a9a98, bronze: 0xcf8d40, iron: 0xb5bcc4, ancient: 0x3cc4b4, gold: 0xe8c040,
  copper: 0xc8703a, tin: 0xcfd3d8, obsidian: 0x2c2638, leather: 0x6e4428, cord: 0xb9a06a, cloth: 0xe9dfc8,
  // The four gems, each with its own tool set.
  diamond: 0xa8e4f2, emerald: 0x1fae5c, amethyst: 0x9a4fd0, blackOpal: 0x2a2634, flint: 0x4a4a54,
};
const TIER = {
  wooden: 'wood', stone: 'stone', bronze: 'bronze', iron: 'iron', ancient: 'ancient',
  diamond: 'diamond', emerald: 'emerald', amethyst: 'amethyst', blackOpal: 'blackOpal',
  copper: 'copper', gold: 'gold', flint: 'flint',
};

// ---------- a tiny painter ----------
// Art coordinates run 0…32 across the picture; every primitive is drawn at pixel precision inside that.
class Pic {
  constructor() { this.c = new Float32Array(N * N * 3); this.a = new Uint8Array(N * N); this.plain = new Uint8Array(N * N); }
  /// One picture pixel (art coordinates, fractional).
  dot(ax, ay, col, plain) {
    const x = Math.floor(ax * SS), y = Math.floor(ay * SS);
    if (x < 0 || y < 0 || x >= N || y >= N) return;
    const i = y * N + x;
    this.c[i * 3] = col[0]; this.c[i * 3 + 1] = col[1]; this.c[i * 3 + 2] = col[2]; this.a[i] = 1; if (plain) this.plain[i] = 1;
  }
  /// One whole art unit (the chunky pixel the older pictures were drawn in).
  set(ax, ay, col, plain) { for (let j = 0; j < SS; j++) for (let i = 0; i < SS; i++) this.dot(ax + i / SS, ay + j / SS, col, plain); }
  getPx(x, y) { const i = y * N + x; return [this.c[i * 3], this.c[i * 3 + 1], this.c[i * 3 + 2]]; }
  /// Runs `fn(ax, ay, x, y)` over the pixels of a box in art coordinates.
  scan(x0, y0, x1, y1, fn) {
    const a = Math.max(0, Math.floor(x0 * SS)), b = Math.max(0, Math.floor(y0 * SS));
    const c = Math.min(N - 1, Math.ceil(x1 * SS)), d = Math.min(N - 1, Math.ceil(y1 * SS));
    for (let y = b; y <= d; y++) for (let x = a; x <= c; x++) fn((x + 0.5) / SS, (y + 0.5) / SS, x, y);
  }
  put(x, y, col, plain) { const i = y * N + x; this.c[i * 3] = col[0]; this.c[i * 3 + 1] = col[1]; this.c[i * 3 + 2] = col[2]; this.a[i] = 1; if (plain) this.plain[i] = 1; }
  /// A thick stroke along a path. width(t) for t from 0 to 1 along it; paint(t, s, x, y) with s from -1 on the lit
  /// (top-left) side to 1 on the shaded side.
  stroke(pts, width, paint) {
    const segs = []; let total = 0;
    for (let i = 0; i + 1 < pts.length; i++) { const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); segs.push([pts[i], pts[i + 1], total, l]); total += l; }
    const W = typeof width === 'number' ? () => width : width;
    let maxW = 0; for (let k = 0; k <= 20; k++) maxW = Math.max(maxW, W(k / 20));
    const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]), m = maxW / 2 + 1;
    this.scan(Math.min(...xs) - m, Math.min(...ys) - m, Math.max(...xs) + m, Math.max(...ys) + m, (px, py, x, y) => {
      let best = Infinity, bt = 0, bs = 0;
      for (const [a, b, t0, l] of segs) {
        const dx = b[0] - a[0], dy = b[1] - a[1], u = Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / (l * l || 1)));
        const qx = a[0] + dx * u, qy = a[1] + dy * u, d = Math.hypot(px - qx, py - qy);
        if (d < best) { best = d; bt = (t0 + u * l) / (total || 1); const nx = -dy / (l || 1), ny = dx / (l || 1); bs = ((px - qx) * nx + (py - qy) * ny); }
      }
      const w = W(bt) / 2;
      if (w > 0 && best <= w) this.put(x, y, paint(bt, Math.max(-1, Math.min(1, bs / Math.max(w, 0.35))), px, py));
    });
  }
  poly(pts, paint) {
    const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
    this.scan(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), (px, py, x, y) => {
      let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) inside = !inside; }
      if (inside) this.put(x, y, paint(px, py, x, y));
    });
  }
  /// A ball (or an ellipse) lit like a sphere from the top left.
  ball(cx, cy, rx, ry, paint) {
    this.scan(cx - rx, cy - ry, cx + rx, cy + ry, (px, py, x, y) => {
      const u = (px - cx) / rx, v = (py - cy) / ry, d = u * u + v * v;
      if (d > 1) return;
      const nz = Math.sqrt(1 - d), lit = Math.max(0, -u * 0.55 - v * 0.6 + nz * 0.58);
      this.put(x, y, paint(lit, u, v, px, py));
    });
  }
  /// The dark edge round everything (pixel art's outline), one pixel thick.
  outline(dark = 0.42) {
    const add = [];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (this.a[y * N + x]) continue;
      let n = null;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < N && yy < N && this.a[yy * N + xx] && !this.plain[yy * N + xx]) { n = this.getPx(xx, yy); break; } }
      if (n) add.push([x, y, mix(n, [14, 9, 7], 1 - dark)]);
    }
    for (const [x, y, c] of add) this.put(x, y, c);
    return this;
  }
  canvas() {
    const cv = document.createElement('canvas'); cv.width = cv.height = N;
    const g = cv.getContext('2d', { willReadFrequently: true }), img = g.createImageData(N, N);
    for (let i = 0; i < N * N; i++) { img.data[i * 4] = this.c[i * 3]; img.data[i * 4 + 1] = this.c[i * 3 + 1]; img.data[i * 4 + 2] = this.c[i * 3 + 2]; img.data[i * 4 + 3] = this.a[i] ? 255 : 0; }
    g.putImageData(img, 0, 0);
    return cv;
  }
}

// ---------- materials ----------
/// Wood: round shading across the shaft, grain running along it, and the odd darker knot.
const woodPaint = (h = MAT.wood) => {
  const r = ramp(h);
  return (t, s, x, y) => {
    let k = 0.64 - s * 0.36;
    if (Math.abs(s + 0.12) < 0.1 || Math.abs(s - 0.5) < 0.08) k -= 0.13;          // two grain lines
    if (noise(t * 26, 0, 7) < 0.1) k -= 0.1;                                       // a knot
    k += (noise(x * 2, y * 2, 3) - 0.5) * 0.07;
    return r(clamp(k));
  };
};
/// Metal: a bright bevel along the lit edge, a specular streak, a dark edge underneath. Stone is rough and speckled.
const metalPaint = (m, polish = 1) => {
  const r = ramp(MAT[m] ?? m), rough = m === 'stone' || m === 'wood';
  return (t, s, x, y) => {
    let k = 0.56 - s * 0.38;
    if (s < -0.62) k += 0.3;
    if (s > 0.72) k -= 0.14;
    if (!rough && Math.abs(s + 0.22) < 0.12) k += 0.26 * polish;
    if (rough) k += (noise(x * 2, y * 2, 11) - 0.5) * 0.36;
    return r(clamp(k));
  };
};
/// Leather binding: each wrap is a band across the grip, with a dark gap between.
const wrapPaint = (h = MAT.leather) => {
  const r = ramp(h);
  return (t, s) => { const w = (t * 7) % 1; return r(clamp(0.6 - s * 0.3 - (w < 0.18 ? 0.3 : 0) + (w > 0.4 && w < 0.7 ? 0.12 : 0))); };
};
const flat = (h, k = 0.55) => { const r = ramp(h); return () => r(k); };
const litPoly = (h, x0, y0, x1, y1, lo = 0.3, hi = 0.95) => { const r = ramp(h); return (x, y) => r(clamp(hi - ((x - x0) / (x1 - x0 || 1) * (hi - lo) * 0.5 + (y - y0) / (y1 - y0 || 1) * (hi - lo) * 0.6))); };
const ballPaint = (h, spec = true) => { const r = ramp(h); return (lit, u, v) => (spec && Math.hypot(u + 0.42, v + 0.45) < 0.22 ? mix(r(1), [255, 255, 255], 0.5) : r(clamp(0.16 + lit * 0.86))); };

// ---------- tools ----------
// Every tool is held at the bottom left and reaches to the top right, so they all sit in the hand the same way.
export const GRIP = { tool: [7.5 * SS, 25.5 * SS], food: [16 * SS, 16 * SS] };
const dir = (x0, y0, x1, y1) => { const l = Math.hypot(x1 - x0, y1 - y0) || 1; return [(x1 - x0) / l, (y1 - y0) / l]; };
/// A wooden handle, slightly thicker at the butt, with an end cap.
function haft(p, x0, y0, x1, y1, w = 2.8, h = MAT.wood, cap = true) {
  p.stroke([[x0, y0], [x1, y1]], (t) => w * (1.08 - t * 0.16), woodPaint(h));
  if (cap) { const [dx, dy] = dir(x0, y0, x1, y1); p.stroke([[x0 - dx * 0.3, y0 - dy * 0.3], [x0 + dx * 0.9, y0 + dy * 0.9]], w * 1.18, (t, s) => ramp(MAT.darkWood)(clamp(0.5 - s * 0.3))); }
}
/// The bound grip: leather wrapped round the handle where your hand goes.
function binding(p, x0, y0, x1, y1, w = 3.3, h = MAT.leather) { p.stroke([[x0, y0], [x1, y1]], w, wrapPaint(h)); }
/// A rivet: a little domed stud.
const rivet = (p, x, y, m = 'iron') => p.ball(x, y, 1.05, 1.05, ballPaint(MAT[m] ?? m));
/// The collar where a head is socketed onto the handle.
function socket(p, x, y, ang, len, w, m) {
  const dx = Math.cos(ang), dy = Math.sin(ang);
  p.stroke([[x - dx * len / 2, y - dy * len / 2], [x + dx * len / 2, y + dy * len / 2]], w, metalPaint(m, 0.7));
}

const TOOL_ART = {
  // A pick head: two tapering arms either side of the eye, curving up away from the haft, one pointed, one chisel-ended.
  pickaxe(p, m) {
    haft(p, 5, 28.6, 21.2, 12.4);
    binding(p, 7, 26.5, 12, 21.5);
    // The head is one bar: thick at the eye, tapering to a point one end and a chisel the other, bowed away from the haft.
    const mid = [[12, 7], [16.5, 9], [20.8, 11.6], [25, 15], [28.6, 19.6]], half = [0.5, 1.5, 1.9, 1.5, 0.8], nx = 0.6, ny = -0.8;
    p.poly([...mid.map(([x, y], k) => [x + nx * half[k], y + ny * half[k]]), ...mid.map(([x, y], k) => [x - nx * half[k], y - ny * half[k]]).reverse()],
      litPoly(MAT[m], 11, 6, 30, 21, 0.3, 0.95));
    if (m === 'stone') p.poly([...mid.map(([x, y], k) => [x + nx * half[k], y + ny * half[k]]), ...mid.map(([x, y], k) => [x - nx * half[k], y - ny * half[k]]).reverse()],
      (x, y) => ramp(MAT.stone)(clamp(0.62 - (y - 6) / 36 + (noise(x * 2, y * 2, 17) - 0.5) * 0.5)));
    p.stroke(mid.map(([x, y], k) => [x + nx * half[k], y + ny * half[k]]), 1.1, () => ramp(MAT[m])(0.98));
    p.stroke([[11.9, 6.9], [12.6, 7.4]], 1.3, () => ramp(MAT[m])(1));
    p.stroke([[28, 19.2], [29.1, 20.3]], 1.6, () => ramp(MAT[m])(1));
    socket(p, 20.8, 11.6, Math.PI / 4, 4.4, 3.4, m);
    rivet(p, 20.8, 11.6, m === 'wood' ? MAT.darkWood : 'bronze');
  },
  // An axe head: a socket on the haft, a flaring cheek and a curved cutting edge.
  axe(p, m) {
    haft(p, 5.5, 28.6, 20.8, 12.4);
    binding(p, 7.5, 26.5, 12, 21.5);
    const face = [[19.6, 11.4], [26.8, 4.4], [29.4, 7.8], [29.4, 11.2], [26.8, 14.8], [25.4, 15.4], [20.8, 13.4]];
    p.poly(face, litPoly(MAT[m], 19, 4, 30, 16, 0.28, 0.95));
    if (m === 'stone') p.poly(face, (x, y) => ramp(MAT.stone)(clamp(0.62 - (y - 4) / 34 + (noise(x * 2, y * 2, 17) - 0.5) * 0.5)));
    p.stroke([[27, 4.6], [29.4, 8], [29.4, 11.2], [26.8, 14.6]], 1.5, () => ramp(MAT[m])(1));   // the sharpened edge
    p.stroke([[20.2, 11.8], [26.2, 5.8]], 1, () => ramp(MAT[m])(0.95));                                 // the top edge catches the light
    socket(p, 20.2, 12.4, Math.PI / 4, 4.8, 3.4, m);
    rivet(p, 20.2, 12.4, 'bronze');
  },
  // A spade: a long blade with a rib down it and a rounded point, socketed, with a flared butt to push against.
  shovel(p, m) {
    haft(p, 6.6, 27.4, 19.8, 14.2, 2.6);
    p.stroke([[4.6, 29.4], [8.6, 25.4]], 3, (t, s) => ramp(MAT.darkWood)(clamp(0.55 - s * 0.3)));
    const c = [24.4, 9.4], a = Math.PI / 4, rot = (x, y) => [c[0] + x * Math.cos(a) - y * Math.sin(a), c[1] + x * Math.sin(a) + y * Math.cos(a)];
    p.poly([[-4.1, 6.8], [4.1, 6.8], [4.6, 0.4], [3.4, -4.4], [0, -7.6], [-3.4, -4.4], [-4.6, 0.4]].map(([x, y]) => rot(x, y)), litPoly(MAT[m], 17, 2, 31, 16, 0.3, 0.95));
    p.stroke([rot(0, 5.4), rot(0, -5.2)], 1.5, metalPaint(m, 0.9));                                   // the rib
    p.stroke([rot(-3.6, -3.8), rot(0, -7.2), rot(3.6, -3.8)], 1.3, () => ramp(MAT[m])(1));            // the sharpened lip
    p.stroke([rot(-4.1, 4.4), rot(-4.5, 0.4)], 1, () => ramp(MAT[m])(0.35));
    socket(p, 19.9, 14.1, Math.PI / 4, 3.6, 3.4, m);
    rivet(p, 19.9, 14.1, 'bronze');
  },
  // A tapering blade with a fuller down the middle, a crossguard, a wrapped grip and a pommel.
  sword(p, m) {
    const blade = metalPaint(m, 1.15);
    p.stroke([[10.4, 21.4], [26, 5.8], [29.4, 2.4]], (t) => (t > 0.8 ? 3.8 * (1 - (t - 0.8) / 0.2) + 0.4 : 3.8 - t * 0.5), (t, s, x, y) => {
      if (Math.abs(s) < 0.3 && t < 0.76) return ramp(MAT[m])(clamp(0.34 + (0.3 - Math.abs(s))));   // the fuller (the groove down the blade)
      const c = blade(t, s, x, y);
      return Math.abs(s) > 0.72 ? mix(c, [255, 255, 255], 0.3) : c;                                 // sharpened edges catch the light
    });
    p.stroke([[6.8, 18], [14.2, 25.4]], (t) => 2 + Math.sin(t * Math.PI) * 0.9, metalPaint(m === 'iron' || m === 'ancient' ? 'bronze' : m === 'wood' ? 'wood' : 'gold', 0.8));
    p.ball(10.5, 21.6, 1.9, 1.9, ballPaint(m === 'wood' ? MAT.wood : MAT.gold));
    binding(p, 4.8, 27.2, 9.4, 22.6, 3.1, m === 'wood' ? MAT.darkWood : MAT.leather);
    p.ball(3.8, 28.2, 2.2, 2.2, ballPaint(m === 'wood' ? MAT.wood : MAT.gold));
  },
  // A leaf-shaped head with a ridge down it, socketed and bound onto a long shaft.
  spear(p) {
    haft(p, 2.4, 30.2, 22.2, 10.4, 2.1);
    p.poly([[20.4, 12.8], [21.8, 8.6], [24.6, 4.2], [29.8, 0.4], [27.8, 6], [24.4, 10], [23, 12.2]], litPoly(MAT.iron, 20, 0, 30, 13, 0.3, 1));
    p.stroke([[21.8, 11.4], [29.4, 1.4]], 1.1, () => ramp(MAT.iron)(1));
    p.stroke([[22.8, 11.8], [28.4, 4.8]], 0.7, () => ramp(MAT.iron)(0.28));
    socket(p, 21, 12.4, Math.PI / 4, 4.2, 3.3, 'bronze');
    rivet(p, 20.4, 13, 'bronze');
    binding(p, 18.4, 15, 20.6, 12.8, 2.7, MAT.cord);
  },
  // An iron head with a flat striking face one side and a tapered peen the other.
  hammer(p) {
    haft(p, 5.6, 28.4, 20, 14, 2.6);
    binding(p, 7, 27, 11.5, 22.5, 3.1);
    const c = [21.4, 12.6], a = Math.PI / 4, rot = (x, y) => [c[0] + x * Math.cos(a) - y * Math.sin(a), c[1] + x * Math.sin(a) + y * Math.cos(a)];
    p.poly([[-2.6, -4.2], [2.6, -4.2], [2.4, 1.4], [1.3, 4.6], [-1.3, 4.6], [-2.4, 1.4]].map(([x, y]) => rot(x, y)), litPoly(MAT.iron, 16, 7, 27, 18, 0.3, 0.95));
    p.stroke([rot(-2.7, -4), rot(2.7, -4)], 1.4, () => ramp(MAT.iron)(0.98));       // the striking face
    p.stroke([rot(-1.3, 4.4), rot(1.3, 4.4)], 1.2, () => ramp(MAT.iron)(0.4));      // the peen
    p.stroke([rot(-2.2, 1.1), rot(2.2, 1.1)], 0.7, () => ramp(MAT.iron)(0.26));    // the eye the handle passes through
  },
  // December 21, the villagers' tools. An architect's set square, with a plumb line hanging from it.
  setSquare(p) {
    p.stroke([[6, 6], [6, 27]], 3.2, woodPaint(0xb88a50));
    p.stroke([[6, 27], [27, 27]], 3.2, woodPaint(0xb88a50));
    p.stroke([[7.5, 23], [23, 23]], 1, () => ramp(MAT.darkWood)(0.4));                   // marks along the arm
    for (const x of [11, 15, 19]) p.stroke([[x, 25.8], [x, 27.8]], 0.8, () => ramp(MAT.darkWood)(0.3));
    p.stroke([[22, 7], [22, 17]], 0.7, () => ramp(MAT.cord)(0.7));                      // the plumb line
    p.ball(22, 18.6, 2.1, 2.4, ballPaint(0x6a6a72));                                     // and its lead weight
  },
  // A baker's peel: a long handle and a broad flat blade, to slide loaves in and out of a hot oven.
  bakersPeel(p) {
    p.stroke([[4, 29], [15.5, 17.5]], 2.6, woodPaint(0x9a6a3c));
    const c = [21.5, 11.5], a = -Math.PI / 4, rot = (x, y) => [c[0] + x * Math.cos(a) - y * Math.sin(a), c[1] + x * Math.sin(a) + y * Math.cos(a)];
    p.poly([[-5, -4], [-3, -6.5], [5, -7], [8, -4.5], [8.5, 0], [8, 4.5], [5, 7], [-3, 6.5], [-5, 4]].map(([x, y]) => rot(x, y)), litPoly(0xc89a5e, 14, 4, 30, 20, 0.35, 1));
    p.stroke([rot(-3, -3), rot(5, -3)], 0.8, () => ramp(0x8a5a2a)(0.5)); p.stroke([rot(-3, 2), rot(5, 2)], 0.8, () => ramp(0x8a5a2a)(0.5));   // the grain
  },
  // A drop spindle: a stick with a clay whorl, wool wound on it and a thread spinning off.
  spindle(p) {
    p.stroke([[16, 3], [16, 29]], 1.8, woodPaint(0x9a6a3c));
    p.ball(16, 11.5, 5.5, 5, ballPaint(0xf2ece0, false));                                // the wool wound on
    p.ball(16, 22, 6.5, 2.4, ballPaint(0xb5643a));                                       // the clay whorl
    p.stroke([[18.5, 8], [24, 4], [27, 2]], 0.8, () => ramp(0xf2ece0)(0.8));             // the thread
  },
  // A gardener's trowel (December 19): a short wooden handle, a bronze ferrule, and a pointed scoop of a blade,
  // dished down the middle, for lifting a plant out of the ground with its roots.
  trowel(p) {
    p.stroke([[4.4, 29.4], [12.6, 21.2]], (t) => 3.4 - t * 0.5, woodPaint(0x8a5a32));
    p.ball(4.2, 29.6, 2.2, 2.2, ballPaint(0x6a3e22, false));
    socket(p, 13, 20.8, Math.PI / 4, 2.6, 3, 'bronze');
    const c = [21.6, 12.2], a = -Math.PI / 4, rot = (x, y) => [c[0] + x * Math.cos(a) - y * Math.sin(a), c[1] + x * Math.sin(a) + y * Math.cos(a)];
    p.poly([[-6.4, -0.2], [-5.4, -3.6], [-1, -4.6], [4, -3.4], [10.2, 0], [4, 3.4], [-1, 4.6], [-5.4, 3.6]].map(([x, y]) => rot(x, y)), litPoly(MAT.iron, 14, 4, 30, 20, 0.3, 0.95));
    p.stroke([rot(-5.6, 0), rot(9.4, 0)], 1.1, () => ramp(MAT.iron)(0.3));            // the dip down the middle
    p.stroke([rot(-1, -4.4), rot(4, -3.2), rot(9.8, 0)], 0.9, () => ramp(MAT.iron)(1));   // the edge catching the light
  },
  // A long shaft with a wide blade socketed across the end, for breaking up the soil.
  hoe(p) {
    haft(p, 3.4, 30, 23, 10.4, 2.3);
    p.poly([[21.4, 8.2], [25.6, 5.6], [30, 10.4], [27.4, 15.4], [23.4, 12.2], [20.6, 11]], litPoly(MAT.iron, 20, 5, 30, 16, 0.3, 0.95));
    p.stroke([[25.8, 5.8], [29.8, 10.6], [27.4, 15]], 1.3, () => ramp(MAT.iron)(1));
    socket(p, 21.6, 10, -Math.PI / 5, 4.2, 3.4, 'bronze');
    rivet(p, 21.6, 10, 'bronze');
  },
  // A crescent blade, wide at the base and sharp on the inside, riveted to a short handle.
  sickle(p) {
    haft(p, 4.6, 29, 11.4, 22.2, 3.3);
    socket(p, 12, 21.6, Math.PI / 4, 3, 3.6, 'bronze');
    const pts = [[12, 21.6], [15, 18.4]];
    for (let k = 0; k <= 16; k++) { const a = Math.PI * (0.86 + k / 16 * 1.12); pts.push([19 + Math.cos(a) * 8.4, 15 + Math.sin(a) * 8.4]); }
    p.stroke(pts, (t) => 4.2 - t * 3.2, (t, s, x, y) => (s > 0.4 ? mix(ramp(MAT.iron)(1), [255, 255, 255], 0.3) : metalPaint('iron')(t, s, x, y)));
    rivet(p, 12.6, 21, 'bronze');
  },
  // A short, thick chisel: an octagonal shaft, a bevelled cutting edge, and a head mushroomed from being struck.
  chisel(p) {
    p.stroke([[6.4, 28], [13, 21.4]], (t) => 4.2 - t * 0.8, woodPaint(0x7a4a2a));
    p.ball(6.2, 28.2, 2.6, 2.6, ballPaint(0x6a3e22, false));
    socket(p, 13.4, 21, Math.PI / 4, 2.4, 4, 'bronze');
    p.stroke([[13.4, 21], [24.6, 9.8]], (t) => 2.3 - t * 0.2, metalPaint('iron'));
    p.stroke([[14.2, 20.6], [23.8, 11]], 0.7, () => ramp(MAT.iron)(1));
    p.stroke([[23.8, 10.6], [25.4, 9]], 2.6, (t, s) => ramp(MAT.iron)(clamp(0.95 - s * 0.25)));   // the bevel at the cutting edge
  },
  // A reed handle, a crimped metal ferrule, and a soft wedge of bristles.
  brush(p) {
    p.stroke([[4.6, 29.4], [18.4, 15.6]], (t) => 2.5 - t * 0.5, woodPaint(0x8a5a32));
    p.stroke([[18, 16], [21, 13]], 3.2, metalPaint('bronze', 0.8));
    for (const o of [-0.9, 0.9]) p.stroke([[18.8 + o * 0.6, 15.2 + o * 0.6], [20.4 + o * 0.6, 13.6 + o * 0.6]], 0.7, () => ramp(MAT.bronze)(0.25));
    // The bristles: a wedge that narrows to a point, each strand a little darker toward the tip.
    p.stroke([[20.8, 13.2], [25.4, 8.6]], (t) => 4.4 - t * 2.2, (t, s) => ramp(0x8a6038)(clamp(0.78 - s * 0.3 - t * 0.26)));
    for (const k of [-1, 0, 1]) p.stroke([[21.4 + k * 1.1, 12.6 - k * 1.1], [24.8 + k * 0.6, 9.2 - k * 0.6]], 0.6, () => ramp(0x4a3420)(0.5));
    p.stroke([[24.6, 9.4], [25.6, 8.4]], 2.4, (t, s) => ramp(0x2a1e14)(clamp(0.5 - s * 0.2)));   // ink on the tips
  },
  // A tapering rod, whipped at the butt, with a line, a float and a hook.
  rod(p) {
    p.stroke([[3, 30], [28.6, 4.4]], (t) => 2.4 - t * 1.6, woodPaint(0x7a5232));
    binding(p, 3.4, 29.6, 7.4, 25.6, 2.8, MAT.cord);
    for (const [x, y] of [[13, 20], [19, 14]]) { p.set(x, y, ramp(MAT.iron)(0.75)); p.set(x + 0.5, y - 0.5, ramp(MAT.iron)(0.95)); }
    for (let y = 5; y <= 23; y++) p.dot(28.6, y, [238, 238, 238], true);
    p.ball(28.6, 17.4, 1.4, 1.8, ballPaint(0xd8392c));
    p.ball(28.6, 16.4, 1.2, 1.2, ballPaint(0xf2efe6));
    p.stroke([[28.4, 23], [27.2, 25.4], [28.8, 26]], 0.9, () => ramp(MAT.iron)(0.85));
    p.dot(27.6, 24.6, ramp(MAT.iron)(1));
  },
  // A long oar: a round loom with a leather sleeve, and a wide flat blade with a spine.
  oar(p) {
    p.stroke([[3, 30.4], [19.4, 14]], (t) => 2.4 - t * 0.3, woodPaint(0x9a7246));
    binding(p, 9.4, 24, 12.6, 20.8, 2.9);
    const c = [24.2, 9.2], a = Math.PI / 4, rot = (x, y) => [c[0] + x * Math.cos(a) - y * Math.sin(a), c[1] + x * Math.sin(a) + y * Math.cos(a)];
    p.poly([[-2.9, 7.4], [2.9, 7.4], [3.3, 1], [2.9, -5.6], [1.6, -7.4], [-1.6, -7.4], [-2.9, -5.6], [-3.3, 1]].map(([x, y]) => rot(x, y)), litPoly(0xb48a58, 17, 2, 31, 17, 0.35, 0.95));
    p.stroke([rot(0, 6.6), rot(0, -6.6)], 1.3, (t, s) => ramp(0x8a6238)(clamp(0.5 - s * 0.25)));
    p.stroke([rot(-3.2, 6.6), rot(-3.4, -4.6)], 1, () => ramp(0xd8ab72)(0.95));
    p.stroke([[3, 30.4], [4.6, 28.8]], 3.2, (t, s) => ramp(MAT.darkWood)(clamp(0.55 - s * 0.3)));
  },
};

// ---------- everything else ----------
const meat = (p, raw, bone) => {
  const flesh = raw ? 0xc4504c : 0x8a4a28, fat = raw ? 0xe9b0a4 : 0xc08a52;
  p.poly([[7, 12], [13, 8], [21, 8], [26, 12], [26, 20], [21, 25], [12, 25], [7, 19]], (x, y) => {
    const k = clamp(0.88 - (x - 7) / 44 - (y - 8) / 40 + (noise(x * 2, y * 2, 21) - 0.5) * 0.18);
    return noise(x, y * 2, 5) > 0.86 ? ramp(fat)(0.7) : ramp(flesh)(k);
  });
  if (!raw) for (const yy of [11, 15, 19, 23]) p.stroke([[8.5, yy], [25, yy - 3]], 1.2, () => ramp(0x4a2a16)(0.45));
  if (bone) { p.stroke([[20, 24.5], [27.5, 28.5]], 2.6, (t, s) => ramp(0xf2ead6)(clamp(0.7 - s * 0.3))); p.ball(28, 29, 2.2, 2, ballPaint(0xf6efdd)); }
};
const bowl = (p, food) => {
  p.ball(16, 17, 12, 4.6, (lit, u, v, x, y) => food(x, y, lit));
  p.poly([[4, 18], [28, 18], [25, 26], [20, 28], [12, 28], [7, 26]], litPoly(0xb06a3a, 4, 18, 28, 28, 0.35, 0.95));
  p.stroke([[5, 18.5], [27, 18.5]], 1.4, () => ramp(0xd8865a)(0.9));
};
// ---------- painters shared by Hugh's resources ----------
/// A feather: the shaft, then the vanes combed out either side of it.
const plume = (p, shaft, a, b) => {
  p.stroke([[7, 28], [24, 5]], (t) => 1.5 - t * 0.6, () => ramp(shaft)(0.75));
  for (let k = 0; k < 17; k++) {
    const t = k / 16, x = 7 + (24 - 7) * t, y = 28 + (5 - 28) * t, w = Math.sin(Math.min(1, t * 1.15) * Math.PI) * 5.2;
    p.stroke([[x, y], [x - w * 0.5, y - w * 0.72]], 1, () => ramp(a)(0.9));
    p.stroke([[x, y], [x + w * 0.62, y + w * 0.4]], 1, () => ramp(b)(0.6));
  }
  p.stroke([[6.4, 29], [9, 26.4]], 1.3, () => ramp(a)(0.95));
};
/// A cut gem. `fire` gives black opal its flecks of every colour.
const gem = (p, h, fire = null) => {
  const r = ramp(h);
  p.poly([[9, 12], [23, 12], [16, 28]], (x, y) => r(clamp(0.76 - (y - 12) / 36)));
  p.poly([[9, 12], [16, 28], [4, 15.5]], (x, y) => r(clamp(0.44 - (y - 12) / 48)));
  p.poly([[23, 12], [28, 15.5], [16, 28]], (x, y) => r(clamp(0.6 - (y - 12) / 42)));
  p.poly([[12, 7], [20, 7], [23, 12], [9, 12]], () => r(0.98));
  p.poly([[9, 12], [12, 7], [4, 15.5]], () => r(0.66));
  p.poly([[20, 7], [23, 12], [28, 15.5]], () => r(0.82));
  if (fire) for (let k = 0; k < 18; k++) {
    const x = 6 + noise(k, 1, 41) * 20, y = 12 + noise(k, 2, 42) * 14;
    if (Math.abs(x - 16) > (28 - y) * 0.6) continue;
    p.set(x, y, ramp(fire[k % fire.length])(0.78));
  }
  p.stroke([[12.6, 8.6], [18.6, 8.6]], 1.2, () => mix(r(1), [255, 255, 255], 0.6));
};
/// A squid: the mantle, two fins and a fringe of tentacles.
const squid = (p, h) => {
  const r = ramp(h);
  p.ball(16, 12.5, 6.2, 7.6, ballPaint(h));
  p.poly([[9.6, 7], [6, 4], [8.4, 11]], litPoly(h, 6, 4, 10, 11, 0.4, 0.8));
  p.poly([[22.4, 7], [26, 4], [23.6, 11]], litPoly(h, 22, 4, 26, 11, 0.4, 0.8));
  for (let k = 0; k < 7; k++) {
    const x = 11 + k * 1.7, w = (k % 2) * 2 - 1;
    p.stroke([[x, 18.5], [x + w, 24], [x + w * 2, 29.5]], 1.2, (t) => r(clamp(0.74 - t * 0.34)));
  }
  p.ball(13.2, 11.4, 1.7, 1.7, ballPaint(0xf4f0e4)); p.dot(13.2, 11.4, [22, 20, 28]);
  p.ball(18.8, 11.4, 1.7, 1.7, ballPaint(0xf4f0e4)); p.dot(18.8, 11.4, [22, 20, 28]);
};
/// A sailfish: the long body, the great dorsal sail it raises, and its spear of a bill.
const sailfish = (p, h, fin) => {
  const r = ramp(h);
  p.poly([[11, 13.5], [14, 3.5], [21, 4.5], [23.5, 13.5]], litPoly(fin, 11, 3, 24, 14, 0.32, 0.9));
  p.poly([[5, 18], [12, 13], [22, 13], [27, 17], [22, 23], [12, 23]], (x, y) => r(clamp(0.95 - (y - 13) / 24 + (noise(x, y, 33) > 0.78 ? 0.08 : 0))));
  p.poly([[5, 18], [1, 12], [1, 24]], litPoly(fin, 1, 12, 6, 24, 0.38, 0.9));
  p.poly([[14, 23], [17, 28], [20, 23]], litPoly(fin, 14, 23, 20, 28, 0.38, 0.85));
  p.stroke([[26.4, 17], [31.4, 15.4]], (t) => 1.4 - t * 0.7, () => r(0.82));
  p.ball(24.4, 16.4, 1.7, 1.7, ballPaint(0xf4f0e4)); p.dot(24.4, 16.4, [22, 20, 28]);
};
/// A pufferfish, blown up into a spiky ball.
const puffer = (p) => {
  for (let k = 0; k < 18; k++) {
    const a = k / 18 * Math.PI * 2, cx = 16 + Math.cos(a) * 8.2, cy = 18 + Math.sin(a) * 7.6;
    p.stroke([[cx, cy], [16 + Math.cos(a) * 11.6, 18 + Math.sin(a) * 10.8]], 0.9, () => ramp(0x8a7a2a)(0.5));
  }
  p.ball(16, 18, 9, 8.4, (lit, u, v, x, y) => (noise(x, y, 37) > 0.84 ? ramp(0x4a4216)(0.5) : ramp(0xd8bc46)(clamp(0.2 + lit * 0.8))));
  p.ball(11.4, 15, 2.2, 2.2, ballPaint(0xf4f0e4)); p.dot(11.2, 15, [22, 20, 28]);
  p.stroke([[12, 22.5], [19, 23]], 1.1, () => ramp(0x7a6a24)(0.4));
};

/// Clothes. Every piece is drawn from one of five shapes in its own two colours, so a tunic, a robe,
/// a breastplate, a hat, a helmet, a crown, a headcloth and a collar all come from the same few lines.
const CLOTH_ART = {
  tunic(p, main, trim) {
    p.poly([[9, 8], [23, 8], [24, 13], [21, 13], [21, 26], [11, 26], [11, 13], [8, 13]], litPoly(main, 8, 8, 24, 26, 0.42, 0.98));
    p.poly([[9, 8], [13, 8], [13, 12], [9, 11]], litPoly(trim, 8, 8, 14, 12, 0.4, 0.8));     // sleeves
    p.poly([[19, 8], [23, 8], [24, 11], [19, 12]], litPoly(trim, 18, 8, 24, 12, 0.4, 0.8));
    p.stroke([[11, 19], [21, 19]], 1.7, (t, sv) => ramp(trim)(clamp(0.7 - sv * 0.3)));       // the belt
    p.poly([[14, 8], [18, 8], [16, 11.5]], (x, y) => ramp(0x2a2018)(0.3));                   // the neck opening
  },
  robe(p, main, trim) {
    p.poly([[12, 7], [20, 7], [25, 27], [7, 27]], litPoly(main, 7, 7, 25, 27, 0.4, 0.98));
    p.stroke([[13, 9], [10, 26]], 1.6, (t, sv) => ramp(trim)(clamp(0.78 - sv * 0.3)));       // the stripe down the front
    p.stroke([[8, 26.5], [24, 26.5]], 1.4, () => ramp(trim)(0.72));                          // the hem
    p.poly([[13.6, 7], [18.4, 7], [16, 10.5]], () => ramp(0x2a2018)(0.3));
    for (let k = 0; k < 5; k++) p.stroke([[14 + k * 2, 12], [13.4 + k * 2, 25]], 0.6, () => ramp(main)(0.55));   // folds
  },
  armour(p, main, trim) {
    p.poly([[9, 8], [23, 8], [22, 24], [10, 24]], litPoly(main, 9, 8, 23, 24, 0.4, 1));
    for (const y of [12, 16, 20]) p.stroke([[10, y], [22, y]], 1.1, (t, sv) => ramp(trim)(clamp(0.6 - sv * 0.25)));
    p.poly([[13.5, 8], [18.5, 8], [16, 11]], () => ramp(0x2a2018)(0.3));
    for (const sx of [10.5, 21.5]) p.ball(sx, 10, 1.3, 1.3, ballPaint(mixHex(main, 0xffffff, 0.4)));   // shoulder studs
    p.stroke([[10, 24.5], [22, 24.5]], 1.6, () => ramp(trim)(0.7));
  },
  hat(p, main, trim) {
    p.poly([[3, 19], [29, 19], [26, 22], [6, 22]], litPoly(main, 3, 19, 29, 22, 0.45, 0.95));  // the wide brim
    p.ball(16, 15, 6.4, 5.4, ballPaint(main));
    p.stroke([[10.5, 17.5], [21.5, 17.5]], 1.6, () => ramp(trim)(0.7));                        // the band
  },
  helmet(p, main, trim) {
    p.ball(16, 16, 7.4, 8, ballPaint(main));
    p.poly([[9, 16], [23, 16], [23, 25], [19, 25], [19, 19], [13, 19], [13, 25], [9, 25]], litPoly(main, 9, 16, 23, 25, 0.35, 0.85));
    for (let k = 0; k < 9; k++) p.stroke([[12 + k * 1.1, 7.6 - Math.sin(k / 8 * Math.PI) * 2.2], [12.6 + k * 1.1, 11]], 1.5, () => ramp(trim)(0.75));
    p.stroke([[10.5, 12.5], [21.5, 12.5]], 1, () => ramp(mixHex(main, 0x000000, 0.35))(0.5));
  },
  crown(p, main, trim) {
    p.poly([[7, 16], [25, 16], [25, 24], [7, 24]], litPoly(main, 7, 16, 25, 24, 0.45, 1));
    for (let k = 0; k < 4; k++) {
      const x = 8.5 + k * 5;
      p.poly([[x, 16], [x + 2.4, 9.5], [x + 4.8, 16]], litPoly(main, x, 9, x + 5, 16, 0.5, 1));
      p.ball(x + 2.4, 9.2, 1.3, 1.3, ballPaint(trim));
    }
    p.stroke([[7.5, 20], [24.5, 20]], 1.3, () => ramp(trim)(0.72));
  },
  cloth(p, main, trim) {
    p.poly([[9, 8], [23, 8], [25, 15], [23, 26], [9, 26], [7, 15]], litPoly(main, 7, 8, 25, 26, 0.42, 0.95));
    for (let k = 0; k < 5; k++) p.stroke([[9.5 + k * 3.2, 9], [8.5 + k * 3.2, 25]], 1.1, () => ramp(trim)(clamp(0.8 - k * 0.04)));
    p.ball(16, 10, 2, 2.2, ballPaint(trim));                                                   // the cobra at the brow
  },
  beads(p, main, trim) {
    p.stroke([[7, 10], [16, 12], [25, 10]], 1.1, () => ramp(trim)(0.55));
    for (let k = 0; k < 11; k++) {
      const t = k / 10, x = 7 + t * 18, y = 12 + Math.sin(t * Math.PI) * 7.5;
      p.ball(x, y, 1.9, 1.9, ballPaint(k % 3 === 1 ? mixHex(main, 0xffffff, 0.3) : main));
    }
  },
};
const mixHex = (a, b, t) => { const c = mix(hex(a), hex(b), t); return (Math.round(c[0]) << 16) | (Math.round(c[1]) << 8) | Math.round(c[2]); };

const ART = {
  stick(p) {
    p.stroke([[7, 27], [16, 17], [25, 6]], (t) => 2.8 - t * 0.9, woodPaint(0x8a5a32));
    p.stroke([[15.6, 17.4], [12.6, 12.6], [12, 9.6]], 1.3, woodPaint(0x8a5a32));
    p.stroke([[19.6, 13.4], [23, 11.6]], 1, woodPaint(0x7a4e2a));
    for (const [x, y] of [[11, 22], [19, 13], [22.5, 9]]) p.set(x, y, ramp(0x5a3a20)(0.3));
  },
  // A digging stick: a straight branch, its end cut to a point and hardened in the fire (darker), with a footrest.
  diggingStick(p) {
    p.stroke([[6, 27], [24, 6]], (t) => 2.6 - t * 0.6, woodPaint(0x9a6a3a));
    p.stroke([[21, 9.5], [26, 3.5]], (t) => 2 - t * 1.6, woodPaint(0x4a2e18));
    p.stroke([[17.5, 13.5], [21.5, 16.5]], 1.4, woodPaint(0x7a4e2a));
  },
  apple(p) {
    p.ball(15.5, 18.5, 10.2, 9.6, (lit, u, v, x, y) => {
      if (Math.hypot(u + 0.44, v + 0.46) < 0.2) return [255, 238, 228];
      const streak = noise(Math.round((Math.atan2(v, u) + 3.2) * 9), 0, 3) > 0.55 ? 0.08 : 0;
      const c = ramp(0xc8222a)(clamp(0.12 + lit * 0.84 + streak));
      return v > 0.32 && u < -0.05 ? mix(c, [226, 156, 40], 0.2) : c;
    });
    p.stroke([[15.8, 10.4], [17.4, 5]], (t) => 1.7 - t * 0.5, woodPaint(0x5a3a20));
    p.poly([[17.6, 7.4], [20.4, 4.2], [25.4, 3.2], [27, 5], [23.2, 8.2], [19.4, 8.6]], litPoly(0x4c9a2c, 17, 3, 27, 9, 0.35, 1));
    p.stroke([[18.6, 7.6], [25.4, 4.6]], 0.8, () => ramp(0x3a7a22)(0.3));
  },
  bread(p) {
    p.ball(16, 18.5, 13, 8.4, (lit, u, v, x, y) => {
      const c = ramp(0xc9883a)(clamp(0.18 + lit * 0.82 + (noise(x * 2, y * 2, 9) - 0.5) * 0.1));
      return v < -0.4 ? mix(c, [242, 214, 156], 0.3) : c;
    });
    for (const k of [-6.5, 0, 6.5]) p.stroke([[16 + k - 2.6, 16.4], [16 + k + 1.6, 12.2]], 1.4, (t, s) => ramp(0xf0dcb0)(clamp(0.9 - s * 0.25)));
    for (let i = 0; i < 9; i++) p.dot(7 + i * 2.2, 12.4 + (i % 2) * 0.8, [246, 238, 220]);
  },
  coal(p) { for (const [x, y, r] of [[12, 18.5, 7], [20.5, 16, 6.6], [16, 22.5, 5.6]]) p.ball(x, y, r, r * 0.85, (lit, u, v, xx, yy) => (noise(xx * 2, yy * 2, 2) > 0.9 ? [214, 214, 226] : ramp(0x2e2e34)(clamp(0.08 + lit * 0.72)))); },
  charcoal(p) {
    p.stroke([[6, 25.5], [26, 9]], 6.4, (t, s, x, y) => (noise(x * 2, y * 2, 4) > 0.9 ? [176, 122, 92] : ramp(0x2a2522)(clamp(0.56 - s * 0.36))));
    for (let k = 0; k < 5; k++) p.stroke([[8.5 + k * 4.4, 21 - k * 3.6], [10.5 + k * 4.4, 23 - k * 3.6]], 0.7, () => [20, 18, 18]);
  },
  snowball(p) { p.ball(16, 17, 10.5, 10.5, (lit, u, v, x, y) => (noise(x * 2, y * 2, 13) > 0.93 ? [255, 255, 255] : ramp(0xdce8f4)(clamp(0.3 + lit * 0.74)))); },
  wheat(p) {
    p.stroke([[16.4, 30], [15.4, 16]], 1.4, () => ramp(0xb89a3a)(0.55));
    for (const [x, y, s] of [[15.4, 22, -1], [15.8, 25, 1]]) p.stroke([[x, y], [x + s * 5, y - 3.5]], 1, () => ramp(0xc9ab4a)(0.5));
    for (let k = 0; k < 6; k++) {
      const y = 15.5 - k * 2.3, w = 3.4 - k * 0.25;
      for (const s of [-1, 1]) {
        p.ball(15.6 + s * w * 0.45, y, 1.5, 1.9, ballPaint(0xe8c24a));
        p.stroke([[15.6 + s * w * 0.5, y - 1.4], [15.6 + s * w * 1.35, y - 4.6]], 0.6, () => ramp(0xd8b860)(0.75));
      }
    }
    p.ball(15.6, 2.6, 1.5, 1.9, ballPaint(0xe8c24a));
  },
  wheatSeeds(p) {
    p.poly([[7, 17], [25, 17], [23, 27], [9, 27]], litPoly(0x8a6a44, 7, 17, 25, 27, 0.35, 0.8));
    p.stroke([[7, 17.5], [25, 17.5]], 2, (t, s) => ramp(0x6a4e30)(clamp(0.6 - s * 0.3)));
    for (let k = 0; k < 14; k++) { const x = 9 + (k % 7) * 2.2, y = 9 + Math.floor(k / 7) * 3 + (k % 2) * 1.4; p.ball(x, y, 1.2, 1.7, ballPaint(0xe8c24a)); }
  },
  leather(p) {
    p.poly([[5, 9], [27, 7], [28, 22], [20, 26], [8, 25], [4, 18]], (x, y) => ramp(0x8a5a30)(clamp(0.9 - (x - 4) / 56 - (y - 7) / 46 + (noise(x * 2, y * 2, 19) - 0.5) * 0.12)));
    p.stroke([[7, 11], [25.5, 9.6]], 0.7, () => ramp(0x5a3a1c)(0.4));
    for (let k = 0; k < 9; k++) p.dot(7 + k * 2.3, 10.4 - k * 0.14, [226, 206, 170]);
    p.stroke([[6, 22.5], [21, 24]], 0.7, () => ramp(0x5a3a1c)(0.4));
  },
  wool(p) {
    for (const [x, y, r] of [[12, 18, 7], [20, 15, 6.5], [19, 22, 6], [12, 12, 5.5]]) p.ball(x, y, r, r * 0.92, (lit, u, v, xx, yy) => ramp(0xf2efe6)(clamp(0.3 + lit * 0.7 + (noise(xx, yy, 23) - 0.5) * 0.12)));
    for (let k = 0; k < 10; k++) { const a = k * 1.9, x = 16 + Math.cos(a) * 7.5, y = 18 + Math.sin(a) * 6.5; p.stroke([[x, y], [x + 1.4, y - 1.2]], 0.7, () => ramp(0xd8d2c4)(0.5)); }
  },
  feather(p) { plume(p, 0xd8cdb4, 0xf2efe6, 0xcfc8b6); },
  // ---------- Hugh's resources (October 26) ----------
  // The same feather in the colours of the birds you meet.
  yellowFeather(p) { plume(p, 0xc8a82a, 0xf2d64a, 0xd0ac2e); },
  greenFeather(p) { plume(p, 0x2a7a3a, 0x4cc45a, 0x2f8a40); },
  blueFeather(p) { plume(p, 0x24528a, 0x4a92d8, 0x2a5f9a); },
  whiteFeather(p) { plume(p, 0xdcdcdc, 0xfbfbf8, 0xcccccc); },
  redFeather(p) { plume(p, 0x9a2420, 0xd8423a, 0xa82c26); },
  // Cut gems: a flat table on top, facets falling away below, and a white glint.
  diamond(p) { gem(p, 0xa8e4f2); },
  emerald(p) { gem(p, 0x1fae5c); },
  amethyst(p) { gem(p, 0x9a4fd0); },
  blackOpal(p) { gem(p, 0x26232f, [0x2a7ab0, 0x2aa05a, 0xc03a5a, 0xd0a030, 0x7a3ac0]); },
  // Meat and fish.
  venison(p) { meat(p, true, true); }, roastVenison(p) { meat(p, false, true); },
  rawDuck(p) { meat(p, true, false); }, roastDuck(p) { meat(p, false, false); },
  rawTurtle(p) { meat(p, true, false); },
  roastTurtle(p) { bowl(p, (x, y, lit) => (noise(x * 2, y * 2, 8) > 0.84 ? [96, 140, 74] : ramp(0x6f7a3a)(clamp(0.34 + lit * 0.56)))); },
  rawSquid(p) { squid(p, 0xe8c0c8); }, cookedSquid(p) { squid(p, 0xd09a62); },
  rawSailfish(p) { sailfish(p, 0x4a6f9a, 0x2f4f8a); }, cookedSailfish(p) { sailfish(p, 0xc08a4a, 0x9a6a38); },
  rawPufferfish(p) { puffer(p); },
  // Hides: crocodile is scaled, the tiger's skin is striped.
  crocodileLeather(p) {
    p.poly([[5, 9], [27, 7], [28, 22], [20, 26], [8, 25], [4, 18]], (x, y) => ramp(0x4a6a3a)(clamp(0.9 - (x - 4) / 56 - (y - 7) / 46)));
    for (let gy = 0; gy < 6; gy++) for (let gx = 0; gx < 7; gx++) {
      const x = 7 + gx * 3 + (gy % 2) * 1.5, y = 9.5 + gy * 2.8;
      if (x > 26 || y > 24) continue;
      p.ball(x, y, 1.3, 1.1, ballPaint(0x6a8a4a, false));
    }
  },
  tigerLeather(p) {
    p.poly([[5, 9], [27, 7], [28, 22], [20, 26], [8, 25], [4, 18]], (x, y) => ramp(0xd8923a)(clamp(0.92 - (x - 4) / 56 - (y - 7) / 46)));
    for (let k = 0; k < 6; k++) p.stroke([[7.5 + k * 3.4, 8.6], [6.5 + k * 3.4, 24.4]], (t) => 1.5 - Math.abs(t - 0.5), () => ramp(0x241c16)(0.5));
  },
  // Maize: a cob of golden kernels in its husk, and a handful of seed corn.
  maize(p) {
    p.poly([[9, 6], [14, 4], [15, 26], [10, 24]], litPoly(0x5f9a35, 9, 4, 15, 26, 0.3, 0.9));
    p.ball(19, 16, 5.2, 11.4, (lit) => ramp(0xd8a832)(clamp(0.26 + lit * 0.72)));
    for (let gy = 0; gy < 10; gy++) for (let gx = 0; gx < 3; gx++) {
      const x = 16.4 + gx * 2.4 + (gy % 2) * 1.2, y = 6.5 + gy * 2.1;
      p.ball(x, y, 1.1, 1, ballPaint(0xf2d44a, false));
    }
    p.stroke([[19, 4.6], [21.5, 1.4]], 1.1, () => ramp(0xcfc08a)(0.8));
  },
  maizeSeeds(p) {
    p.poly([[7, 17], [25, 17], [23, 27], [9, 27]], litPoly(0x8a6a44, 7, 17, 25, 27, 0.35, 0.8));
    p.stroke([[7, 17.5], [25, 17.5]], 2, (t, s) => ramp(0x6a4e30)(clamp(0.6 - s * 0.3)));
    for (let k = 0; k < 12; k++) { const x = 9.5 + (k % 6) * 2.4, y = 10 + Math.floor(k / 6) * 3.2 + (k % 2) * 1.2; p.ball(x, y, 1.3, 1.5, ballPaint(0xe8c03a)); }
  },
  // Honey in a clay pot, and the silk fibre wound off a cocoon.
  honey(p) {
    p.poly([[9, 13], [23, 13], [25, 24], [20, 28], [12, 28], [7, 24]], litPoly(0xb07a44, 7, 13, 25, 28, 0.35, 0.95));
    p.ball(16, 13, 8.4, 3, (lit, u, v, x, y) => ramp(0xe8a62a)(clamp(0.4 + lit * 0.6)));
    p.stroke([[16, 12], [16.6, 5]], (t) => 1.8 - t * 0.7, () => ramp(0xf0b434)(0.92));
    p.ball(16.8, 4.2, 2.3, 2.2, ballPaint(0xf6c24a));
    p.stroke([[8, 13.4], [24, 13.4]], 1.3, () => ramp(0xd89a52)(0.95));
  },
  silkFiber(p) {
    for (let k = 0; k < 7; k++) p.stroke([[6, 11 + k * 1.6], [26, 9 + k * 1.6]], 1.5, (t, s) => ramp(0xf2eee2)(clamp(0.92 - s * 0.3 - k * 0.02)));
    p.stroke([[14, 8], [13, 26]], 2.6, (t, s) => ramp(0xe0d8c4)(clamp(0.7 - s * 0.26)));
    for (let k = 0; k < 9; k++) p.dot(7 + k * 2.2, 10.6 + Math.sin(k) * 0.8, [255, 255, 250]);
  },
  // Cocoa beans and a bunch of açaí.
  cocoaBean(p) {
    for (const [x, y, a] of [[12, 19, -0.5], [20, 15, 0.4]]) {
      p.ball(x, y, 5, 7.4, (lit, u, v) => ramp(0x7a4a22)(clamp(0.2 + lit * 0.78)));
      p.stroke([[x - 3 * Math.cos(a), y - 5 * Math.sin(a) - 4], [x + 3 * Math.cos(a), y + 5]], 0.9, () => ramp(0x4a2a12)(0.45));
    }
  },
  acaiBerry(p) {
    p.stroke([[16, 4], [16, 11]], 1.2, () => ramp(0x6a5a32)(0.6));
    for (const [x, y, r] of [[12, 15, 4], [20, 15, 4], [16, 21, 4.2], [16, 12.5, 3.4], [10, 21, 3.2], [22, 21, 3.2]]) {
      p.ball(x, y, r, r, (lit, u, v) => (Math.hypot(u + 0.4, v + 0.42) < 0.24 ? [168, 150, 200] : ramp(0x3c2b50)(clamp(0.18 + lit * 0.8))));
    }
  },
  // The three great jades of Liangzhu. Jade is not bright green here but the pale, cloudy,
  // slightly milky stone the Liangzhu carvers actually used, and every piece wears the little
  // god-and-beast face they cut into all of it.
  jadeBi(p) {
    const r = ramp(0xbcd8c0);
    p.ball(16, 16, 12.4, 12.4, (lit, u, v, x, y) => {
      const d = Math.hypot(u, v);
      if (d < 0.26) return [0, 0, 0];                       // the hole for the sky to look through
      const band = noise(Math.round(Math.atan2(v, u) * 7), 0, 51) > 0.6 ? 0.07 : 0;
      return r(clamp(0.26 + lit * 0.62 + band));
    });
    p.stroke([[9.6, 9.6], [13.4, 7.4]], 1.2, () => mix(r(1), [255, 255, 255], 0.5));
    for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283; p.dot(16 + Math.cos(a) * 9.4, 16 + Math.sin(a) * 9.4, ramp(0x8fb49a)(0.5)); }
  },
  jadeCong(p) {
    const r = ramp(0xc8dcc4);
    // Square outside for the earth, round inside for the sky, in tiers from top to bottom.
    p.poly([[7, 5], [25, 5], [25, 27], [7, 27]], (x, y) => r(clamp(0.9 - (x - 7) / 44 - (y - 5) / 50)));
    p.ball(16, 6, 6.2, 2.1, (lit) => ramp(0x9ab89c)(clamp(0.2 + lit * 0.6)));
    p.ball(16, 6, 3.4, 1.2, () => [18, 26, 20]);            // the bore down the middle
    for (const y of [11, 17, 23]) {
      p.stroke([[7, y], [25, y]], 1, () => ramp(0x8fb49a)(0.42));
      // the god-and-beast face: two eyes and a bar, cut at every corner of every tier
      for (const x of [10.5, 21.5]) { p.ball(x, y + 3, 1.5, 1.3, ballPaint(0x7a9a82, false)); p.dot(x, y + 3, [30, 42, 34]); }
      p.stroke([[11, y + 6], [21, y + 6]], 1.1, () => ramp(0x7a9a82)(0.4));
    }
    p.stroke([[8.4, 6.4], [8.4, 25]], 1, () => mix(r(1), [255, 255, 255], 0.4));
  },
  jadeAxe(p) {
    // A ceremonial axe: it was never meant to cut anything, only to be carried by a king.
    p.poly([[8, 6], [22, 8], [24, 22], [9, 25]], (x, y) => ramp(0xcadcc8)(clamp(0.92 - (x - 8) / 40 - (y - 6) / 48)));
    p.stroke([[22.4, 8.4], [24.2, 21.6]], 1.4, () => mix(ramp(0xcadcc8)(1), [255, 255, 255], 0.3));   // the cutting edge, unblunted
    p.ball(12.5, 12, 1.7, 1.6, ballPaint(0x7a9a82, false)); p.dot(12.5, 12, [30, 42, 34]);
    p.ball(17.5, 12.6, 1.7, 1.6, ballPaint(0x7a9a82, false)); p.dot(17.5, 12.6, [30, 42, 34]);
    p.stroke([[11, 16.5], [19, 17.2]], 1.2, () => ramp(0x7a9a82)(0.42));
    p.ball(10.4, 20, 1.5, 1.5, ballPaint(0x8fb49a, false));                                           // the hole for the haft
    p.dot(10.4, 20, [30, 42, 34]);
    p.stroke([[9.4, 25.4], [23.6, 22.6]], 1, () => ramp(0x8fb49a)(0.45));
  },
  // Leonardo's parachute: a pyramid of linen on a square wooden frame, with the cords gathered below.
  parachute(p) {
    const r = ramp(0xece2c8);
    p.poly([[16, 4], [28, 19], [4, 19]], (x, y) => r(clamp(0.95 - (x - 4) / 46 - (y - 4) / 60)));
    p.poly([[16, 4], [16, 19], [4, 19]], (x, y) => r(clamp(0.62 - (y - 4) / 70)));
    p.stroke([[16, 4], [4, 19]], 1.1, () => ramp(0x8a5a2e)(0.5));
    p.stroke([[16, 4], [28, 19]], 1.1, () => ramp(0x8a5a2e)(0.5));
    p.stroke([[16, 4], [16, 19]], 1, () => ramp(0x8a5a2e)(0.45));
    p.stroke([[3.5, 19.5], [28.5, 19.5]], 1.4, () => ramp(0x8a5a2e)(0.42));
    for (const x of [5, 16, 27]) p.stroke([[x, 20], [16, 27]], 0.7, () => ramp(0xb89a6a)(0.6));
    p.ball(16, 28, 1.6, 1.6, ballPaint(0x6e4a2a, false));
  },
  // The golden egg out of the griffon's nest.
  goldenEgg(p) {
    p.ball(16, 18, 8.4, 11, (lit, u, v, x, y) => {
      if (Math.hypot(u + 0.4, v + 0.5) < 0.2) return [255, 252, 220];
      const band = noise(0, Math.round(y), 23) > 0.72 ? 0.08 : 0;
      return ramp(0xe8c040)(clamp(0.16 + lit * 0.82 + band));
    });
    p.stroke([[11.6, 10.4], [14.6, 8.2]], 1.3, () => [255, 250, 214]);
  },
  raft(p) {
    // Four logs lashed side by side, with a pole to push along with.
    for (let k = 0; k < 4; k++) {
      const y = 11 + k * 3.4;
      p.stroke([[5, y], [27, y - 1.2]], 1.7, woodPaint(k % 2 ? 0x9a6a3c : 0x8a5a32));
    }
    for (const x of [10, 22]) p.stroke([[x, 9.6], [x - 1.2, 25]], 0.9, () => ramp(0x6a5434)(0.7));
    p.stroke([[6, 7], [26, 4]], 1.1, woodPaint(0x7a4e2a));
    for (const [x, y] of [[6, 10.4], [26, 9.2], [6, 23.6], [26, 22.4]]) p.set(x, y, ramp(0x5a3a20)(0.35));
  },
  sailboat(p) {
    // A little hull with a square sail, the sort that crossed the Mediterranean.
    p.poly([[5, 22], [27, 22], [24, 28], [8, 28]], (x, y) => ramp(0x8a5a32)(clamp(0.85 - (y - 22) / 14)));
    p.stroke([[5, 22], [27, 22]], 1.1, () => ramp(0x6a4228)(0.8));
    p.stroke([[16, 4], [16, 22]], 1.1, woodPaint(0x7a4e2a));
    p.stroke([[7, 7], [25, 7]], 0.9, woodPaint(0x7a4e2a));
    p.poly([[7.5, 7.5], [24.5, 7.5], [23, 19], [9, 19]], (x, y) => ramp(y < 11 || y > 15.5 ? 0xf0e7d2 : 0xb8402e)(clamp(0.95 - (x - 8) / 44)));
    p.stroke([[9, 19], [7.5, 22]], 0.8, () => ramp(0xcfc8b6)(0.7));
    p.stroke([[23, 19], [24.5, 22]], 0.8, () => ramp(0xcfc8b6)(0.7));
    p.stroke([[24, 23.6], [28, 27]], 1, woodPaint(0x6a4228));
  },
  silk(p) {
    p.poly([[4, 10], [28, 6], [28, 20], [4, 24]], (x, y) => ramp(0x3a6ab8)(clamp(0.82 - (y - 6) / 36 + ((x + y) % 5 === 0 ? 0.12 : 0))));
    for (let k = 0; k < 5; k++) p.stroke([[5 + k * 5.4, 10.6 - k * 0.8], [7.6 + k * 5.4, 22 - k * 0.8]], 1.1, () => ramp(0xe8c24a)(0.75));
    p.stroke([[4, 23], [28, 19]], 2.2, (t, s) => ramp(0x2a4a8a)(clamp(0.6 - s * 0.3)));
    p.stroke([[4, 10.6], [28, 6.6]], 1.4, () => ramp(0x6a9ad8)(0.95));
  },
  rawBeef(p) { meat(p, true, true); }, rawMutton(p) { meat(p, true, true); }, rawPork(p) { meat(p, true, false); },
  goatMeat(p) { meat(p, true, true); },
  roastBeef(p) { meat(p, false, true); }, roastMutton(p) { meat(p, false, true); }, roastPork(p) { meat(p, false, false); },
  roastGoat(p) { meat(p, false, true); },
  rawChicken(p) {
    p.poly([[9, 10], [18, 8], [24, 13], [25, 21], [18, 26], [10, 24], [7, 17]], (x, y) => ramp(0xe8c9a8)(clamp(0.9 - (x - 7) / 44 - (y - 8) / 44 + (noise(x * 2, y * 2, 21) - 0.5) * 0.14)));
    p.stroke([[20, 23], [27.5, 28]], 2.6, (t, s) => ramp(0xf2ead6)(clamp(0.72 - s * 0.3)));
    p.ball(28, 28.6, 2.2, 2, ballPaint(0xf6efdd));
    p.stroke([[11, 12], [20, 10.4]], 1, () => ramp(0xd8b48a)(0.5));
  },
  roastChicken(p) {
    p.poly([[9, 10], [18, 8], [24, 13], [25, 21], [18, 26], [10, 24], [7, 17]], (x, y) => ramp(0xb8782e)(clamp(0.92 - (x - 7) / 40 - (y - 8) / 40 + (noise(x * 2, y * 2, 21) - 0.5) * 0.16)));
    p.stroke([[20, 23], [27.5, 28]], 2.6, (t, s) => ramp(0xf2ead6)(clamp(0.72 - s * 0.3)));
    p.ball(28, 28.6, 2.2, 2, ballPaint(0xf6efdd));
    for (const yy of [13, 17, 21]) p.stroke([[9.5, yy], [23, yy - 2]], 1.1, () => ramp(0x6a3a14)(0.45));
  },
  rawFish(p) {
    p.poly([[5, 16], [11, 10], [20, 9], [26, 14], [26, 19], [20, 24], [11, 23]], (x, y) => ramp(0x7fa8c4)(clamp(0.95 - (y - 9) / 26 + (noise(x, y, 31) > 0.7 ? 0.1 : 0))));
    p.poly([[5, 16], [1.5, 10], [1.5, 22]], litPoly(0x5a84a4, 1, 10, 6, 22, 0.4, 0.9));
    p.poly([[13, 10], [19, 5], [21, 10]], litPoly(0x5a84a4, 13, 5, 21, 11, 0.4, 0.9));
    for (let k = 0; k < 18; k++) { const x = 10 + (k % 6) * 2.6, y = 12 + Math.floor(k / 6) * 3.2 + (k % 2); p.stroke([[x, y], [x + 1.4, y + 1.2]], 0.7, () => ramp(0xa8ccdc)(0.9)); }
    p.ball(23.4, 14.4, 1.7, 1.7, ballPaint(0xf2efe6)); p.dot(23.4, 14.4, [20, 20, 28]); p.dot(23, 14, [20, 20, 28]);
  },
  cookedFish(p) {
    p.poly([[5, 16], [11, 10], [20, 9], [26, 14], [26, 19], [20, 24], [11, 23]], (x, y) => ramp(0xc08a4a)(clamp(0.95 - (y - 9) / 26 + (noise(x * 2, y * 2, 31) - 0.5) * 0.18)));
    p.poly([[5, 16], [1.5, 10], [1.5, 22]], litPoly(0x9a6a34, 1, 10, 6, 22, 0.4, 0.9));
    for (const k of [0, 1, 2]) p.stroke([[9 + k * 5, 11], [11 + k * 5, 23]], 1.3, () => ramp(0x5a3010)(0.45));
    p.ball(23.4, 14.4, 1.6, 1.6, ballPaint(0xe8dcc0));
  },
  driedKelp(p) {
    p.stroke([[12, 29], [14, 20], [11, 12], [15, 4]], (t) => 5 - t * 1.6, (t, s) => ramp(0x3a5a2a)(clamp(0.6 - s * 0.35 + (t * 7 % 1 < 0.2 ? -0.15 : 0))));
    p.stroke([[21, 27], [19, 18], [23, 9]], (t) => 4 - t * 1.4, (t, s) => ramp(0x47682f)(clamp(0.58 - s * 0.32)));
  },
  door(p) {
    p.poly([[8, 3], [24, 3], [24, 30], [8, 30]], (x, y) => { const plank = Math.floor((x - 8) / 4); return ramp(0x8a5a32)(clamp(0.42 + (plank % 2) * 0.14 + ((x - 8) % 4 > 3.4 ? -0.22 : 0) + (noise(x, y * 2, 9) - 0.5) * 0.1)); });
    for (const y of [8, 22]) { p.stroke([[8.5, y], [23.5, y]], 2.2, (t, s) => ramp(0x4a4a4e)(clamp(0.55 - s * 0.35))); for (const x of [10, 14, 18, 22]) p.dot(x, y, [182, 182, 190]); }
    p.ball(20.6, 16, 1.7, 1.7, ballPaint(MAT.iron));
    p.stroke([[8, 3], [24, 3]], 1.2, () => ramp(0xa8784a)(0.95));
  },
  gate(p) {
    for (const x of [5, 26]) p.stroke([[x, 6], [x, 29]], 3.2, (t, s) => ramp(0x7a4e2a)(clamp(0.62 - s * 0.32)));
    for (const y of [11, 21]) p.stroke([[6, y], [25, y]], 2.6, (t, s) => ramp(0x9a6a3c)(clamp(0.64 - s * 0.34)));
    p.stroke([[7, 21], [24, 11]], 2.2, (t, s) => ramp(0x9a6a3c)(clamp(0.62 - s * 0.32)));
    for (const [x, y] of [[6.5, 11], [24.5, 11], [6.5, 21], [24.5, 21]]) p.dot(x, y, ramp(MAT.iron)(0.9));
  },
  poppy(p) {
    p.stroke([[16, 30], [15, 17]], 1.5, (t, s) => ramp(0x4c8a32)(clamp(0.6 - s * 0.3)));
    p.poly([[15, 24], [9.5, 20.5], [11.5, 25.5]], litPoly(0x56a03a, 9, 20, 16, 26, 0.4, 0.9));
    for (const [x, y] of [[12, 12], [20, 12], [12, 17], [20, 17]]) p.ball(x, y, 5.2, 4.8, ballPaint(0xd42a24, false));
    p.ball(16, 14.5, 2.6, 2.6, (lit) => ramp(0x241824)(clamp(0.3 + lit * 0.6)));
    for (let k = 0; k < 6; k++) { const a = k * 1.05; p.dot(16 + Math.cos(a) * 1.6, 14.5 + Math.sin(a) * 1.6, [60, 48, 60]); }
  },
  dandelion(p) {
    p.stroke([[16, 30], [16, 16]], 1.5, (t, s) => ramp(0x5a9a36)(clamp(0.6 - s * 0.3)));
    p.poly([[16, 26], [9, 22], [11, 27]], litPoly(0x5a9a36, 9, 22, 16, 27, 0.4, 0.9));
    p.poly([[16, 24], [23, 20], [21, 25]], litPoly(0x5a9a36, 16, 20, 23, 25, 0.4, 0.9));
    for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; p.stroke([[16, 11], [16 + Math.cos(a) * 6.6, 11 + Math.sin(a) * 6.6]], 1.6, () => ramp(0xf2c62a)(clamp(0.55 + Math.cos(a + 2.3) * 0.3))); }
    p.ball(16, 11, 2.6, 2.6, ballPaint(0xe0a018, false));
  },
  parchment(p) {
    p.poly([[6, 4], [26, 4], [26, 28], [6, 28]], (x, y) => ramp(0xe8d6a6)(clamp(0.64 + (noise(x * 2, y * 2, 2) - 0.5) * 0.1 - (x > 23 || y > 25 ? 0.16 : 0))));
    p.stroke([[6, 4.5], [26, 4.5]], 1.2, () => ramp(0xf4e8c0)(0.95));
    for (const y of [9, 13, 17, 21]) p.stroke([[9, y], [22 - (y % 3) * 2, y]], 1, () => ramp(0x50402a)(0.35));
    p.poly([[22, 28], [26, 24], [26, 28]], () => ramp(0xcdb888)(0.45));
  },
  paper(p) {
    p.poly([[7, 4], [25, 4], [25, 28], [7, 28]], (x, y) => ramp(0xf4f0e6)(clamp(0.66 + (noise(x * 2, y * 2, 8) - 0.5) * 0.07 - (x > 22 ? 0.12 : 0))));
    for (const x of [21, 17, 13]) p.stroke([[x, 8], [x, 22]], 1.1, () => ramp(0x2a2422)(0.4));
    for (const x of [21, 17]) p.stroke([[x - 0.6, 9], [x - 0.6, 13]], 0.7, () => ramp(0x2a2422)(0.4));
  },
  papyrus(p) {
    p.poly([[5, 9], [23, 9], [23, 25], [5, 25]], (x, y) => ramp(0xd8c88a)(clamp(0.58 + (Math.floor(x) % 3 === 0 ? 0.07 : 0) + (Math.floor(y) % 3 === 0 ? -0.07 : 0))));
    p.stroke([[24, 7], [24, 27]], 5.2, (t, s) => ramp(0xcdbb7a)(clamp(0.62 - s * 0.35)));
    p.ball(24, 7.5, 2.6, 2.2, ballPaint(0xd8c88a, false));
    for (const y of [13, 17, 21]) p.stroke([[8, y], [19, y]], 1, () => ramp(0x50422a)(0.35));
  },
  amphora(p) {
    p.poly([[13, 5], [19, 5], [19, 9], [24, 13], [25, 18], [21, 25], [17.5, 30], [14.5, 30], [11, 25], [7, 18], [8, 13], [13, 9]], litPoly(0xb5643a, 7, 5, 25, 30, 0.3, 0.95));
    p.stroke([[12.5, 8], [9, 9.4], [8.5, 13]], 1.8, (t, s) => ramp(0x9a4e2a)(clamp(0.6 - s * 0.3)));
    p.stroke([[19.5, 8], [23, 9.4], [23.5, 13]], 1.8, (t, s) => ramp(0x9a4e2a)(clamp(0.6 - s * 0.3)));
    p.stroke([[9, 17], [23, 17]], 1.3, () => [48, 32, 24]);
    p.stroke([[10, 20.5], [22, 20.5]], 0.8, () => [48, 32, 24]);
    p.stroke([[12.5, 5], [19.5, 5]], 1.5, () => ramp(0xd88a58)(0.95));
    p.stroke([[11.5, 12], [12.5, 22]], 1, () => ramp(0xe09a68)(0.95));
  },
  clayPot(p) {
    p.ball(16, 19, 11, 9.6, (lit, u, v) => { const c = ramp(0xc06a3a)(clamp(0.16 + lit * 0.82)); return Math.abs(v + 0.16) < 0.1 ? [48, 32, 24] : Math.abs(v - 0.26) < 0.07 ? mix(c, [240, 200, 150], 0.5) : c; });
    p.poly([[10, 7], [22, 7], [21, 11], [11, 11]], litPoly(0xc06a3a, 10, 7, 22, 11, 0.35, 0.95));
    p.stroke([[10.5, 7.5], [21.5, 7.5]], 1.2, () => ramp(0xe09060)(0.95));
  },
  beads(p) {
    for (let k = 0; k < 13; k++) { const a = Math.PI * (0.04 + k / 12 * 0.92); p.ball(16 + Math.cos(a) * 11.5, 8.5 + Math.sin(a) * 15.5, 2, 2, ballPaint([0xd2502a, 0xe8c040, 0x3a7ec8][k % 3])); }
    p.ball(16, 25.5, 3.4, 4.2, ballPaint(0xc8402a));
    p.stroke([[12.5, 9], [16, 7.6], [19.5, 9]], 0.6, () => [90, 70, 50]);
  },
  obsidianBlade(p) {
    p.poly([[6, 27], [12, 17], [20, 9], [27.5, 3.5], [24, 12], [16, 20]], (x, y) => (noise(x * 2, y * 2, 5) > 0.84 ? [132, 120, 164] : ramp(MAT.obsidian)(clamp(0.3 + (27 - x) / 38))));
    p.stroke([[7, 26], [25, 6]], 0.8, () => [196, 186, 226]);
    binding(p, 6.4, 27.4, 11, 22.6, 3, MAT.cord);
  },
  glassBottle(p) {
    p.poly([[14, 4], [18, 4], [18, 11], [23, 15], [23, 28], [9, 28], [9, 15], [14, 11]], (x, y) => mix(ramp(0x5ab8a8)(clamp(0.38 + (23 - x) / 34)), [255, 255, 255], x < 11.5 && y > 15 && y < 25 ? 0.5 : 0.05));
    p.stroke([[10.5, 17], [10.5, 24]], 1.1, () => [226, 250, 246]);
    p.stroke([[13.5, 4], [18.5, 4]], 1.8, (t, s) => ramp(0x8a6a48)(clamp(0.6 - s * 0.3)));
    p.poly([[9.5, 22], [22.5, 22], [22.5, 27.5], [9.5, 27.5]], (x, y) => mix(ramp(0x3a8a7a)(clamp(0.4 + (23 - x) / 40)), [255, 255, 255], x < 11.5 ? 0.35 : 0));
  },
  statuette(p) {
    const m = ramp(0xece6da);
    p.poly([[10, 27], [22, 27], [22, 30], [10, 30]], (x) => m(clamp(0.45 + (22 - x) / 36)));
    p.poly([[13, 12], [19, 12], [20.5, 27], [11.5, 27]], (x, y) => m(clamp(0.55 + (20 - x) / 22 - (y - 12) / 60)));
    p.ball(16, 8.4, 3.5, 3.7, (lit) => m(clamp(0.28 + lit * 0.72)));
    p.stroke([[19, 13], [22.5, 18]], 1.7, () => m(0.58)); p.stroke([[13, 13], [10.5, 19]], 1.7, () => m(0.85));
    for (let y = 16; y < 27; y += 2.6) p.stroke([[12.6, y], [19.4, y + 1]], 0.7, () => m(0.32));
    p.dot(14.6, 8, [90, 80, 70]); p.dot(17.4, 8, [90, 80, 70]);
  },
  cotton(p) {
    p.stroke([[16, 30], [16, 18]], 1.7, woodPaint(0x6a4a2a));
    p.stroke([[16, 22], [9, 16]], 1.3, woodPaint(0x6a4a2a)); p.stroke([[16, 21], [23, 15]], 1.3, woodPaint(0x6a4a2a));
    for (const [x, y, r] of [[16, 11.5, 5.2], [9, 13, 4.2], [23, 12, 4.2]]) {
      p.ball(x, y, r, r * 0.92, (lit, u, v, xx, yy) => ramp(0xf6f4ee)(clamp(0.28 + lit * 0.72 + (noise(xx, yy, 27) - 0.5) * 0.1)));
      for (let k = 0; k < 4; k++) { const a = k * 1.6; p.dot(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8, ramp(0xd8d2c0)(0.6)); }
    }
  },
  sealStone(p) {
    p.poly([[6, 6], [26, 6], [26, 26], [6, 26]], (x, y) => ramp(0xd2c4a0)(clamp(0.78 - (x - 6) / 50 - (y - 6) / 50 + (noise(x * 2, y * 2, 33) - 0.5) * 0.1)));
    p.stroke([[6, 6.5], [26, 6.5]], 1.2, () => ramp(0xe8dcbc)(0.95));
    p.poly([[10, 15], [13, 12], [20, 12], [22, 14], [22, 19], [10, 19]], () => ramp(0x8a7a58)(0.4));
    for (const x of [11, 20]) p.stroke([[x, 19], [x, 23]], 1.5, () => ramp(0x8a7a58)(0.4));
    p.stroke([[21, 12], [24, 9]], 1.3, () => ramp(0x8a7a58)(0.4));
    for (const x of [9, 12, 15, 18]) p.set(x, 9, [96, 76, 54]);
  },
  figs(p) { for (const [x, y] of [[11, 19], [21, 18], [16, 12]]) { p.ball(x, y, 6.2, 6.6, ballPaint(0x6a2a5a)); p.stroke([[x, y - 6], [x + 1, y - 8.4]], 1.4, () => ramp(0x4c8a32)(0.6)); p.ball(x - 2, y + 2, 1.2, 1.2, (lit) => ramp(0x8a4a7a)(clamp(0.4 + lit))); } },
  dates(p) { p.stroke([[16, 3], [16, 10]], 1.7, woodPaint(0x9a7a3a)); for (const [x, y] of [[11, 13], [16, 12], [21, 13], [9, 20], [14, 19], [19, 19], [24, 20], [12, 26], [18, 26]]) p.ball(x, y, 2.8, 3.6, ballPaint(0x8a4a22)); },
  olives(p) {
    p.stroke([[4, 26], [28, 8]], 1.5, woodPaint(0x6a5a3a));
    for (const [x, y] of [[10, 17], [19, 13], [24, 15]]) p.poly([[x, y], [x + 4, y - 4], [x + 6, y - 2], [x + 2, y + 1]], litPoly(0x6a8a4a, x, y - 4, x + 6, y + 1, 0.4, 0.9));
    for (const [x, y, c] of [[9, 24, 0x5a6a2a], [15, 20, 0x2a2232], [21, 19, 0x5a6a2a], [25, 12, 0x2a2232]]) p.ball(x, y, 2.8, 3.4, ballPaint(c));
  },
  puls(p) { bowl(p, (x, y, lit) => ramp(0xe0c890)(clamp(0.38 + lit * 0.5 + (noise(x * 2, y * 2, 1) - 0.5) * 0.16))); },
  fishStew(p) { bowl(p, (x, y, lit) => (x > 9 && x < 19 && y > 14 && y < 18 ? ramp(0xc8c8d0)(0.62) : ramp(0xc87a3a)(clamp(0.32 + lit * 0.5 + (noise(x * 2, y * 2, 4) > 0.86 ? 0.3 : 0))))); },
  riceBowl(p) { bowl(p, (x, y, lit) => (noise(x * 2, y * 2, 6) > 0.86 ? [70, 130, 60] : ramp(0xf4f2ea)(clamp(0.32 + lit * 0.62)))); },
  tortilla(p) { p.ball(16, 17, 13, 9.2, (lit, u, v, x, y) => (noise(x, y, 9) > 0.8 ? ramp(0x8a5a2a)(0.5) : ramp(0xe8c88a)(clamp(0.32 + lit * 0.62)))); },
  honeyCake(p) {
    p.poly([[5, 15], [27, 15], [27, 26], [5, 26]], litPoly(0xc8883a, 5, 15, 27, 26, 0.4, 0.92));
    p.ball(16, 15, 11, 3.8, (lit) => ramp(0xd8a03a)(clamp(0.38 + lit * 0.62)));
    for (const [x, l] of [[9, 5], [15, 3.4], [22, 6]]) p.stroke([[x, 15], [x, 15 + l]], 2.2, (t, s) => ramp(0xf0b830)(clamp(0.8 - s * 0.2)));
    for (const x of [10, 13, 19, 23]) p.ball(x, 13, 1.2, 1.1, ballPaint(0xf2e8c8, false));
  },
  salt(p) {
    p.ball(16, 22, 12, 6, (lit, u, v, x, y) => (noise(x * 2, y * 2, 3) > 0.82 ? [255, 255, 255] : ramp(0xe8e8ee)(clamp(0.28 + lit * 0.68))));
    p.ball(16, 17, 8, 6, (lit, u, v, x, y) => (noise(x * 2, y * 2, 4) > 0.82 ? [255, 255, 255] : ramp(0xeef0f6)(clamp(0.3 + lit * 0.68))));
  },
  tea(p) {
    for (const [cx, cy, a] of [[11, 18, -0.6], [20, 14, 0.5], [17, 23, 1.6]]) {
      const pts = []; for (let k = 0; k < 10; k++) { const t = k / 9; pts.push([cx + Math.cos(a) * (t - 0.5) * 16, cy + Math.sin(a) * (t - 0.5) * 16]); }
      p.stroke(pts, (t) => Math.sin(t * Math.PI) * 7 + 0.4, (t, s) => ramp(0x4a8a3a)(clamp(0.62 - s * 0.3 + (Math.abs(s) < 0.12 ? 0.22 : 0))));
    }
  },
  murex(p) {
    p.poly([[16, 3], [22, 10], [23, 18], [19, 26], [16, 30], [13, 26], [9, 18], [10, 10]], litPoly(0xd8b8a0, 9, 3, 23, 30, 0.35, 0.95));
    for (const [x, y, dx] of [[10, 12, -4], [22, 12, 4], [9, 18, -4], [23, 18, 4], [11, 24, -3], [21, 24, 3]]) p.stroke([[x, y], [x + dx, y - 1]], 1.5, (t, s) => ramp(0xc9a890)(clamp(0.6 - s * 0.3)));
    for (let y = 8; y < 26; y += 4) p.stroke([[11, y], [21, y + 1]], 0.8, () => ramp(0x9a6a5a)(0.4));
    p.ball(16, 20, 2.2, 3.2, ballPaint(0x82348c));
  },
  // The grave goods of the pharaoh, out of the Great Pyramid.
  goldenMask(p) {
    const gold = ramp(MAT.gold), blue = ramp(0x1a5a9a);
    // The nemes headdress: gold with blue stripes, falling in lappets either side of the face.
    p.poly([[7, 4], [25, 4], [27, 13], [24, 24], [8, 24], [5, 13]], (x, y) => gold(clamp(0.82 - (x - 6) / 46 - (y - 4) / 60)));
    for (let k = 0; k < 5; k++) {
      p.poly([[6 + k * 1.3, 8], [7.2 + k * 1.3, 8], [9 + k * 1.1, 23], [7.8 + k * 1.1, 23]], (x, y) => blue(clamp(0.7 - (y - 8) / 40)));
      p.poly([[25.4 - k * 1.3, 8], [26.6 - k * 1.3, 8], [24.4 - k * 1.1, 23], [23.2 - k * 1.1, 23]], (x, y) => blue(clamp(0.6 - (y - 8) / 40)));
    }
    // The face.
    p.poly([[11, 7], [21, 7], [22, 17], [16, 22], [10, 17]], (x, y) => gold(clamp(0.92 - (x - 10) / 40 - (y - 7) / 54)));
    for (const ex of [13.2, 18.8]) {
      p.ball(ex, 12, 2.1, 1.3, (x, y) => ramp(0xf2ece0)(clamp(0.9 - (y - 11) / 6)));
      p.ball(ex, 12, 1.0, 1.0, ballPaint(0x15121a, false));
      p.stroke([[ex - 2.4, 10.4], [ex + 2.4, 10.2]], 0.8, () => ramp(0x15121a)(0.45));
      p.stroke([[ex + 2.2, 12.2], [ex + 4, 12.6]], 0.7, () => ramp(0x15121a)(0.45));
    }
    p.stroke([[14.6, 18.4], [17.4, 18.4]], 1.1, () => gold(0.35));
    // The cobra and the vulture on the brow, and the plaited beard.
    p.ball(16, 5.6, 1.5, 1.4, ballPaint(0x1a7a5a));
    p.poly([[15.2, 22], [16.8, 22], [17.4, 29], [14.6, 29]], (x, y) => gold(clamp(0.8 - (y - 22) / 18)));
    for (let y = 23; y < 29; y += 1.6) p.stroke([[14.8, y], [17.2, y]], 0.6, () => blue(0.55));
  },
  canopicJar(p) {
    const stone = ramp(0xe4dcc4), gold = ramp(MAT.gold), dark = ramp(0x2a2420);
    p.poly([[10, 13], [22, 13], [23, 26], [20, 30], [12, 30], [9, 26]], (x, y) => stone(clamp(0.9 - (x - 9) / 34 - (y - 13) / 60)));
    p.stroke([[10.5, 15.5], [21.5, 15.5]], 1.4, () => gold(0.7));
    for (let y = 19; y < 27; y += 3) p.stroke([[11, y], [21, y]], 0.8, () => ramp(0x9a6a3c)(0.5));
    // The jackal's head on the lid: Duamutef, who guarded the stomach.
    p.poly([[11, 12], [21, 12], [21, 9], [11, 9]], (x, y) => dark(clamp(0.8 - (x - 11) / 30)));
    p.poly([[12, 9], [20, 9], [19, 3], [13, 3]], (x, y) => dark(clamp(0.85 - (x - 12) / 26 - (y - 3) / 30)));
    p.poly([[18.5, 5], [20.5, 5], [21, 8], [18.5, 8]], () => dark(0.5));
    p.poly([[11.5, 5], [13.5, 5], [13.5, 8], [11, 8]], () => dark(0.6));
    p.poly([[13, 3], [14.6, 3], [14.2, 0.6], [12.6, 0.8]], () => dark(0.7));
    p.poly([[17.4, 3], [19, 3], [19.4, 0.8], [17.8, 0.6]], () => dark(0.7));
    p.ball(16, 6.4, 1.1, 1.0, ballPaint(MAT.gold, false));
  },
  scarab(p) {
    const lapis = ramp(0x1f5fa8), green = ramp(0x1a8a6a), gold = ramp(MAT.gold);
    // The beetle, carved in lapis, with its wings spread in gold behind it.
    p.poly([[3, 16], [13, 11], [13, 21]], (x, y) => gold(clamp(0.85 - (x - 3) / 24)));
    p.poly([[29, 16], [19, 11], [19, 21]], (x, y) => gold(clamp(0.7 - (29 - x) / 24)));
    for (let k = 0; k < 4; k++) { p.stroke([[4 + k, 13.6 + k * 0.5], [12, 13 + k * 1.3]], 0.6, () => gold(0.4)); p.stroke([[28 - k, 13.6 + k * 0.5], [20, 13 + k * 1.3]], 0.6, () => gold(0.4)); }
    p.ball(16, 18, 5.2, 6.4, (x, y) => lapis(clamp(0.9 - (y - 12) / 18 - Math.abs(x - 16) / 24)));
    p.stroke([[16, 12], [16, 24]], 0.8, () => lapis(0.3));
    p.ball(16, 11.4, 3.4, 2.6, (x, y) => green(clamp(0.85 - (y - 9) / 10)));
    for (const s of [-1, 1]) {
      p.stroke([[16 + s * 4, 14], [16 + s * 7.6, 11]], 1.0, () => lapis(0.45));
      p.stroke([[16 + s * 4.6, 18], [16 + s * 8.2, 19]], 1.0, () => lapis(0.45));
      p.stroke([[16 + s * 4, 21.5], [16 + s * 7.2, 25]], 1.0, () => lapis(0.45));
      p.ball(16 + s * 2.2, 9.6, 0.9, 0.9, ballPaint(0xf2ece0, false));
    }
  },
  ankh(p) {
    const gold = metalPaint('gold');
    p.stroke([[16, 13], [16, 30]], 2.6, gold);
    p.stroke([[8, 13.5], [24, 13.5]], 2.6, gold);
    for (let a = 0; a <= 1; a += 1 / 28) {
      const th = Math.PI * (0.5 + a * 2);
      p.ball(16 + Math.sin(th) * 4.6, 7.8 - Math.cos(th) * 5.2, 1.5, 1.5, gold);
    }
    p.ball(16, 2.8, 1.3, 1.3, ballPaint(0x1f5fa8));
    for (let y = 17; y < 29; y += 3.6) p.stroke([[14.8, y], [17.2, y]], 0.7, () => ramp(0xb88a20)(0.45));
  },
  shabti(p) {
    const faience = ramp(0x2a9ab0), dark = ramp(0x123a4a), gold = ramp(MAT.gold);
    // A little servant figure, glazed blue-green, wrapped like a mummy with his arms crossed.
    p.poly([[11, 10], [21, 10], [22, 24], [20, 30], [12, 30], [10, 24]], (x, y) => faience(clamp(0.9 - (x - 10) / 34 - (y - 10) / 52)));
    p.poly([[12, 9], [20, 9], [21, 4], [19, 2], [13, 2], [11, 4]], (x, y) => dark(clamp(0.85 - (x - 11) / 28)));
    p.poly([[13.4, 5], [18.6, 5], [19, 9.5], [13, 9.5]], (x, y) => faience(clamp(0.95 - (y - 5) / 12)));
    for (const ex of [14.8, 17.2]) p.ball(ex, 7, 0.85, 0.7, ballPaint(0x15121a, false));
    p.stroke([[11.5, 14], [20.5, 16]], 1.5, () => dark(0.55));
    p.stroke([[11.5, 17], [20.5, 15]], 1.5, () => dark(0.5));
    p.ball(13.4, 15.4, 1.2, 1.1, ballPaint(0x2a9ab0, false));
    p.ball(18.6, 15.4, 1.2, 1.1, ballPaint(0x2a9ab0, false));
    for (let y = 20; y < 29; y += 2.6) p.stroke([[11.6, y], [20.4, y]], 0.7, () => dark(0.4));
    p.stroke([[12, 11.4], [20, 11.4]], 1.0, () => gold(0.7));
  },
  // The relics of Atlantis (a legend).
  trident(p) {
    const gold = metalPaint('gold');
    p.stroke([[5, 29], [21, 13]], (t) => 2.6 - t * 0.3, gold);
    binding(p, 6.6, 27.4, 11, 23, 3, 0xd8743a);
    p.stroke([[18.4, 10.4], [25.6, 17.6]], 2.4, gold);
    p.stroke([[21.6, 13.6], [29.4, 5.8]], (t) => 2.2 - t * 0.9, gold);
    p.stroke([[18.8, 10.8], [24.8, 4.8]], (t) => 1.9 - t * 0.8, gold);
    p.stroke([[25.2, 17.2], [31, 11.4]], (t) => 1.9 - t * 0.8, gold);
    for (const [x, y] of [[29.4, 5.8], [24.9, 4.7], [30.7, 11.7]]) p.ball(x, y, 1.6, 1.6, ballPaint(MAT.gold, false));
    p.ball(22, 14, 1.9, 1.9, ballPaint(0x36c8e8));
    p.ball(4.6, 29.4, 1.8, 1.8, ballPaint(0xf4f0e6));
  },
  lawTablet(p) {
    p.poly([[6, 5], [26, 5], [26, 29], [6, 29]], (x, y) => ramp(0xd8743a)(clamp(0.8 - (x - 6) / 42 - (y - 5) / 42)));
    p.poly([[8, 7], [24, 7], [24, 27], [8, 27]], (x) => ramp(0xd8743a)(clamp(0.6 - (x - 6) / 60)));
    p.poly([[11, 2], [21, 2], [23, 5], [9, 5]], (x) => ramp(0xd8743a)(clamp(0.74 - (x - 9) / 36)));
    for (let row = 0; row < 6; row++) { let x = 9.5; while (x < 23) { const w = 0.8 + noise(x * 3, row, 5) * 1.6; p.stroke([[x, 10 + row * 3], [x + w, 10 + row * 3]], 1, () => ramp(0x8a3a1a)(0.35)); x += w + 1.2; } }
    for (const [x, y] of [[7, 6], [25, 6], [7, 28], [25, 28]]) p.ball(x, y, 1.2, 1.2, ballPaint(0x36c8e8));
    for (const x of [14, 16, 18]) p.dot(x, 3.4, [255, 230, 140]);
  },
  seahorse(p) {
    const gold = metalPaint('gold');
    const tail = []; for (let k = 0; k <= 22; k++) { const t = k / 22, a = Math.PI * (0.5 + t * 2.2), r = 9 - t * 6; tail.push([16 + Math.cos(a) * r * 0.75, 22 + Math.sin(a) * r * 0.55 - (1 - t) * 4]); }
    p.stroke([[15, 13], [15.5, 18], ...tail], (t) => 5.6 - t * 4.4, gold);
    p.poly([[12, 4], [18, 3], [24, 7], [25, 10], [20, 10], [16, 12], [12, 14]], litPoly(MAT.gold, 12, 3, 27, 14, 0.4, 1));
    p.stroke([[11.5, 5], [10, 9], [10.5, 13], [12, 16]], 1.7, (t, s) => ramp(0x36c8e8)(clamp(0.7 - s * 0.3)));
    p.ball(18, 6, 1.4, 1.4, ballPaint(0x1e4a8a, false));
    p.stroke([[13, 15], [10, 20]], 1.9, gold); p.stroke([[17, 15], [19, 20]], 1.9, gold);
    for (const x of [9.5, 18.5]) p.stroke([[x, 21], [x + 2, 21]], 1.4, () => ramp(0x1a6a9a)(0.6));
    for (let k = 0; k < 5; k++) p.dot(14.5 + k * 0.2, 19 + k * 1.6, ramp(MAT.gold)(1));
  },
};
// ---------- December 2026: pictures for William's list, drawn from a kind and one or two colours ----------
const THING_ART = {
  nugget(p, c) { for (const [x, y, r] of [[13, 18, 5], [19.5, 15, 4.2], [17, 21.5, 3.6]]) p.ball(x, y, r, r * 0.8, ballPaint(c)); },
  lump(p, c, d = 0x6a6a6a) { p.poly([[6, 16], [11, 9], [20, 8], [27, 13], [26, 22], [18, 27], [9, 24]], (x, y) => (noise(x * 1.5, y * 1.5, 7) > 0.62 ? ramp(c)(clamp(0.9 - (y - 8) / 40)) : ramp(d)(clamp(0.7 - (y - 8) / 40 + (noise(x * 2, y * 2, 3) - 0.5) * 0.2)))); },
  ingot(p, c) { const r = ramp(c); p.poly([[5, 16], [18, 11], [28, 15], [15, 20]], (x, y) => r(clamp(0.92 - (y - 11) / 40))); p.poly([[5, 16], [15, 20], [15, 25], [5, 21]], (x, y) => r(clamp(0.56 - (y - 16) / 60))); p.poly([[15, 20], [28, 15], [28, 20], [15, 25]], (x, y) => r(clamp(0.32 - (y - 15) / 80))); p.stroke([[8.6, 15.6], [17, 12.4]], 1.2, () => mix(r(1), [255, 255, 255], 0.45)); },
  gem(p, c) { gem(p, c); },
  bone(p, c) { p.stroke([[8, 24], [24, 8]], 3.2, (t, s) => ramp(c)(clamp(0.8 - s * 0.3))); for (const [x, y] of [[6.5, 23], [9, 25.5], [23, 6.5], [25.5, 9]]) p.ball(x, y, 2.6, 2.6, ballPaint(c)); },
  shell(p, c) { p.poly([[16, 6], [27, 20], [22, 26], [10, 26], [5, 20]], (x, y) => ramp(c)(clamp(0.9 - (y - 6) / 30 - (Math.abs(Math.atan2(x - 16, y - 6) * 6) % 1 < 0.25 ? 0.2 : 0)))); p.poly([[13, 26], [19, 26], [18, 29], [14, 29]], litPoly(c, 13, 26, 19, 29)); },
  heap(p, c) { p.ball(16, 22, 11, 7, (lit, u, v, x, y) => ramp(c)(clamp(0.25 + lit * 0.8 + (noise(x * 2, y * 2, 4) - 0.5) * 0.25))); },
  comb(p, c) { p.poly([[5, 9], [27, 9], [27, 25], [5, 25]], (x, y) => { const cx = (x + (Math.floor(y / 3.5) % 2) * 2) % 4, cy = y % 3.5; return cx < 0.6 || cy < 0.6 ? ramp(0xb8862a)(0.4) : ramp(c)(clamp(0.95 - (y - 9) / 30)); }); },
  ball(p, c) { p.ball(16, 17, 10, 10, ballPaint(c)); },
  beans(p, c) { for (const [x, y] of [[11, 14], [18, 12], [22, 18], [14, 21], [9, 20], [19, 24]]) p.ball(x, y, 3.2, 2.2, ballPaint(c)); },
  berries(p, c) { p.stroke([[16, 5], [16, 11]], 1, () => ramp(0x5a4a2a)(0.6)); for (const [x, y] of [[12, 13], [17, 12], [21, 15], [14, 18], [19, 19], [10, 18], [16, 23], [22, 21], [13, 23]]) p.ball(x, y, 3, 3, ballPaint(c)); },
  fruit(p, c) { p.ball(16, 18, 9, 10, ballPaint(c)); p.stroke([[16, 9], [17, 4]], 1.4, woodPaint(0x5a3a20)); },
  banana(p, c) { const pts = []; for (let k = 0; k <= 12; k++) { const a = Math.PI * (0.15 + k / 12 * 0.7); pts.push([16 - Math.cos(a) * 12, 8 + Math.sin(a) * 14]); } p.stroke(pts, (t) => 2 + Math.sin(t * Math.PI) * 4, (t, s) => ramp(c)(clamp(0.75 - s * 0.3))); },
  mushroom(p, c) { p.poly([[13, 16], [19, 16], [20, 28], [12, 28]], litPoly(0xece6d6, 12, 16, 20, 28)); p.ball(16, 14, 11, 7, (lit, u, v, x, y) => (noise(x, y, 3) > 0.85 ? [250, 246, 236] : ramp(c)(clamp(0.2 + lit * 0.8)))); },
  seeds(p, c) { for (let k = 0; k < 14; k++) p.ball(8 + noise(k, 1, 2) * 16, 12 + noise(k, 2, 3) * 14, 1.6, 2.2, ballPaint(c)); },
  stick(p, c) { for (const o of [0, 3, 6]) p.stroke([[6 + o, 26 - o * 0.2], [24 + o * 0.3, 8 - o * 0.4]], 2.4, (t, s) => ramp(c)(clamp(0.7 - s * 0.35))); },
  star(p, c) { for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; p.ball(16 + Math.cos(a) * 7, 16 + Math.sin(a) * 7, 3, 3, ballPaint(c)); } p.ball(16, 16, 3, 3, ballPaint(c)); },
  bulb(p, c) { p.ball(16, 19, 10, 9, (lit, u, v) => ramp(c)(clamp(0.3 + lit * 0.7 - (Math.abs(u * 4) % 1 < 0.15 ? 0.15 : 0)))); p.stroke([[16, 10], [16, 4]], 2, () => ramp(0x9aa060)(0.6)); },
  pod(p, c) { for (const o of [-3, 0, 3]) p.stroke([[8 + o, 27], [24 + o, 6]], 1.8, (t, s) => ramp(c)(clamp(0.6 - s * 0.3))); },
  threads(p, c) { for (let k = 0; k < 7; k++) p.stroke([[10 + k * 2, 26], [13 + k * 1.5 + noise(k, 1, 1) * 3, 7]], 0.9, () => ramp(c)(0.6 + noise(k, 2, 2) * 0.3)); },
  wheat(p, c) { p.stroke([[16.4, 30], [15.4, 14]], 1.4, () => ramp(0xb89a3a)(0.55)); for (let k = 0; k < 6; k++) for (const sd of [-1, 1]) p.ball(15.6 + sd * 1.6, 15.5 - k * 2.3, 1.5, 1.9, ballPaint(c)); },
  cob(p, c) { p.ball(16, 16, 5.5, 11, (lit, u, v, x, y) => ramp(c)(clamp(0.2 + lit * 0.8 - ((x * 2 + y * 2) % 3 < 0.6 ? 0.15 : 0)))); p.poly([[10, 20], [16, 29], [12, 29]], litPoly(0x6a9a3a, 10, 20, 16, 29)); p.poly([[22, 20], [16, 29], [20, 29]], litPoly(0x6a9a3a, 16, 20, 22, 29)); },
  leaf(p, c) { p.poly([[6, 26], [10, 14], [18, 7], [27, 5], [24, 15], [16, 23]], litPoly(c, 6, 5, 27, 26, 0.35, 0.95)); p.stroke([[6, 26], [25, 6]], 0.8, () => ramp(c)(0.3)); },
  puff(p, c) { for (const [x, y, r] of [[12, 15, 6], [20, 14, 6], [16, 20, 7], [10, 21, 5], [22, 21, 5]]) p.ball(x, y, r, r, ballPaint(c, false)); },
  sheet(p, c) { p.poly([[7, 6], [25, 6], [25, 26], [7, 26]], (x, y) => ramp(c)(clamp(0.85 - (y - 6) / 60 + ((x | 0) % 3 === 0 ? -0.06 : 0)))); for (let y = 10; y < 24; y += 3) p.stroke([[10, y], [22, y]], 0.6, () => ramp(0x3a2a1a)(0.4)); },
  flower(p, c) { p.stroke([[16, 28], [16, 14]], 1.4, () => ramp(0x3a8a30)(0.6)); for (let k = 0; k < 5; k++) p.poly([[16, 14], [10 + k * 1.5, 4 + k], [13 + k * 1.5, 6 + k]], litPoly(c, 8, 3, 24, 14)); },
  bottle(p, c) { p.poly([[11, 13], [21, 13], [23, 27], [9, 27]], (x, y) => [...ramp(c)(clamp(0.9 - (x - 9) / 20)).map((v) => v)]); p.poly([[14, 5], [18, 5], [18, 13], [14, 13]], litPoly(c, 14, 5, 18, 13)); p.poly([[13.5, 3], [18.5, 3], [18.5, 5], [13.5, 5]], litPoly(0x8a6a42, 13, 3, 19, 5)); },
  jug(p, c) { p.ball(16, 19, 9, 9, ballPaint(0xb86a3a)); p.ball(16, 12, 5, 2, ballPaint(c, false)); p.stroke([[24, 14], [27, 18], [24, 22]], 1.6, () => ramp(0xb86a3a)(0.6)); },
  cheese(p, c) { p.poly([[5, 20], [24, 10], [28, 19], [9, 27]], (x, y) => (noise(x, y, 4) > 0.9 ? ramp(c)(0.3) : ramp(c)(clamp(0.95 - (y - 10) / 30)))); p.poly([[5, 20], [9, 27], [9, 29], [5, 23]], litPoly(c, 5, 20, 9, 29, 0.3, 0.6)); },
  meat(p, c) { p.poly([[7, 12], [13, 8], [21, 8], [26, 12], [26, 20], [21, 25], [12, 25], [7, 19]], (x, y) => (noise(x, y * 2, 5) > 0.86 ? ramp(0xe9b0a4)(0.7) : ramp(c)(clamp(0.88 - (x - 7) / 44 - (y - 8) / 40)))); },
  pelt(p, c, d = 0x1a1a1a) { p.poly([[5, 10], [11, 7], [21, 7], [27, 10], [25, 18], [28, 26], [20, 24], [12, 24], [4, 26], [7, 18]], (x, y) => ((x + y * 0.3) % 5 < 1.2 ? ramp(d)(0.5) : ramp(c)(clamp(0.9 - (y - 7) / 30)))); },
  feather(p, c) { plume(p, mixHex(c, 0x000000, 0.3), c, mixHex(c, 0x000000, 0.2)); },
  egg(p, c) { p.ball(16, 17, 8, 10.5, ballPaint(c)); },
  bolt(p, c) { p.poly([[5, 12], [22, 8], [27, 13], [10, 17]], litPoly(c, 5, 8, 27, 17, 0.5, 1)); p.poly([[5, 12], [10, 17], [10, 26], [5, 21]], litPoly(c, 5, 12, 10, 26, 0.3, 0.6)); p.poly([[10, 17], [27, 13], [27, 22], [10, 26]], litPoly(c, 10, 13, 27, 26, 0.35, 0.8)); },
  rope(p, c) { const pts = []; for (let k = 0; k <= 30; k++) { const a = k / 30 * Math.PI * 4; pts.push([16 + Math.cos(a) * (10 - k * 0.2), 16 + Math.sin(a) * (10 - k * 0.2)]); } p.stroke(pts, 2.2, (t, s) => ramp(c)(clamp(0.7 - s * 0.3 + ((t * 60) % 1 < 0.3 ? -0.15 : 0)))); },
  basket(p, c) { p.poly([[6, 14], [26, 14], [23, 27], [9, 27]], (x, y) => ramp(c)(clamp(((x | 0) + (y | 0)) % 3 === 0 ? 0.4 : 0.75 - (y - 14) / 50))); p.stroke([[6, 14], [26, 14]], 1.6, () => ramp(c)(0.85)); },
  tablet(p, c, d) { p.poly([[7, 6], [25, 6], [25, 27], [7, 27]], litPoly(d || c, 7, 6, 25, 27)); p.poly([[9, 8], [23, 8], [23, 25], [9, 25]], litPoly(c, 9, 8, 23, 25, 0.4, 0.8)); for (let y = 11; y < 23; y += 3) for (let x = 11; x < 21; x += 2.5) p.set(x, y, ramp(c)(0.25)); },
  scroll(p, c) { p.poly([[7, 9], [25, 9], [25, 23], [7, 23]], litPoly(c, 7, 9, 25, 23)); for (const x of [6, 26]) p.ball(x, 16, 2.4, 8.5, ballPaint(mixHex(c, 0x6a4a2a, 0.4))); for (let y = 12; y < 21; y += 2.5) p.stroke([[10, y], [22, y]], 0.5, () => ramp(0x3a2a1a)(0.4)); },
  slips(p, c) { for (let k = 0; k < 7; k++) p.poly([[6 + k * 3, 6], [8.4 + k * 3, 6], [8.4 + k * 3, 26], [6 + k * 3, 26]], litPoly(c, 6 + k * 3, 6, 9 + k * 3, 26)); for (const y of [10, 22]) p.stroke([[5, y], [28, y]], 0.9, () => ramp(0x8a2a2a)(0.6)); },
  book(p, c) { p.poly([[8, 6], [24, 6], [24, 27], [8, 27]], litPoly(c, 8, 6, 24, 27)); p.poly([[24, 7], [26, 8], [26, 27], [24, 27]], () => [240, 232, 210]); p.stroke([[11, 11], [21, 11]], 1, () => ramp(0xe8c040)(0.8)); },
  pen(p, c) { p.stroke([[6, 27], [26, 6]], (t) => 2 - t * 1.2, (t, s) => ramp(c)(clamp(0.75 - s * 0.3))); p.stroke([[24.5, 7.5], [26.5, 5.5]], 0.8, () => [30, 24, 20]); },
  quill(p, c) { plume(p, 0xd8d0c0, c, 0xe0d8c8); p.stroke([[5, 29], [8, 26]], 0.8, () => [30, 24, 20]); },
  map(p, c) { p.poly([[5, 7], [27, 7], [27, 25], [5, 25]], litPoly(c, 5, 7, 27, 25)); p.poly([[8, 12], [16, 10], [20, 14], [17, 20], [10, 19]], () => ramp(0x7a9a4a)(0.6)); p.stroke([[18, 9], [24, 20]], 1, () => ramp(0x3a6ab0)(0.6)); p.stroke([[11, 16], [13, 14]], 1, () => ramp(0xc8302a)(0.7)); },
  compass(p, c) { p.ball(16, 16, 11, 11, ballPaint(c)); p.ball(16, 16, 8.5, 8.5, ballPaint(0xf0ece0, false)); p.poly([[16, 8], [18, 16], [14, 16]], () => [200, 40, 30]); p.poly([[16, 24], [18, 16], [14, 16]], () => [60, 60, 70]); },
  pot(p, c) { p.ball(16, 19, 10, 8.5, ballPaint(c)); p.poly([[12, 8], [20, 8], [20, 12], [12, 12]], litPoly(c, 12, 8, 20, 12)); p.stroke([[7, 18], [25, 18]], 1, () => ramp(0x2a1a10)(0.4)); },
  amphora(p, c) { p.ball(16, 16, 7, 9, ballPaint(c)); p.poly([[14, 4], [18, 4], [18, 8], [14, 8]], litPoly(c, 14, 4, 18, 8)); p.poly([[14, 24], [18, 24], [16, 30]], litPoly(c, 14, 24, 18, 30)); for (const sd of [-1, 1]) p.stroke([[16 + sd * 2, 6], [16 + sd * 7, 7], [16 + sd * 6, 11]], 1.2, () => ramp(c)(0.5)); },
  candle(p, c) { p.poly([[13, 12], [19, 12], [19, 28], [13, 28]], litPoly(c, 13, 12, 19, 28)); p.ball(16, 8, 2, 3.4, () => [255, 190, 60]); p.ball(16, 9, 1, 1.6, () => [255, 250, 200]); },
  banner(p, c) { p.stroke([[16, 3], [16, 30]], 1.3, woodPaint()); p.stroke([[8, 5], [24, 5]], 1.3, woodPaint()); p.poly([[9, 6], [23, 6], [23, 24], [16, 20], [9, 24]], litPoly(c, 9, 6, 23, 24)); p.ball(16, 12, 2.5, 2.5, ballPaint(0xe8c040)); },
  bell(p, c) { p.poly([[11, 9], [21, 9], [24, 25], [8, 25]], litPoly(c, 8, 9, 24, 25, 0.3, 1)); p.ball(16, 8, 5, 3, ballPaint(c)); p.ball(16, 26, 2, 2, ballPaint(0x5a4a3a)); },
  mask(p, c) { p.ball(16, 16, 10, 12, ballPaint(c)); for (const x of [12, 20]) p.ball(x, 13, 2.2, 1.6, () => [20, 16, 14]); p.poly([[11, 21], [21, 21], [16, 25]], () => [20, 16, 14]); },
  bowl(p, c) { bowl(p, (x, y, lit) => (noise(x * 2, y * 2, 8) > 0.84 ? ramp(c)(0.95) : ramp(c)(clamp(0.3 + lit * 0.6)))); },
  noodles(p, c) { bowl(p, (x, y, lit) => (Math.sin(x * 2.2 + Math.sin(y)) > 0.3 ? ramp(c)(clamp(0.5 + lit * 0.5)) : ramp(0x8a4a20)(0.4))); },
  cake(p, c) { p.poly([[5, 16], [27, 16], [27, 25], [5, 25]], litPoly(c, 5, 16, 27, 25)); p.ball(16, 16, 11, 3.4, ballPaint(mixHex(c, 0xffffff, 0.3))); },
  jar(p, c) { p.poly([[9, 10], [23, 10], [24, 27], [8, 27]], litPoly(c, 8, 10, 24, 27, 0.4, 1)); p.poly([[10, 6], [22, 6], [22, 10], [10, 10]], litPoly(0xe8e0d0, 10, 6, 22, 10)); },
  cup(p, c) { p.poly([[8, 12], [24, 12], [21, 25], [11, 25]], litPoly(0xf0ece0, 8, 12, 24, 25)); p.ball(16, 12.5, 7.8, 2, ballPaint(c, false)); p.stroke([[23, 15], [27, 17], [22, 21]], 1.4, () => ramp(0xf0ece0)(0.6)); },
  sickle(p, c) { TOOL_ART.sickle(p); },
  spear(p) { TOOL_ART.spear(p); },
  pike(p) { p.stroke([[2, 30], [27, 5]], 1.6, woodPaint()); p.poly([[26, 6], [30, 1], [28.5, 7.5]], litPoly(MAT.iron, 26, 1, 30, 8)); },
  sica(p) { const pts = []; for (let k = 0; k <= 12; k++) { const t = k / 12; pts.push([12 + t * 15, 20 - t * 14 + Math.sin(t * Math.PI) * -3]); } p.stroke(pts, (t) => 3 - t * 2.2, metalPaint('iron')); haft(p, 5, 27, 12, 20, 2.6, MAT.leather); },
  bow(p, c) { const pts = []; for (let k = 0; k <= 16; k++) { const a = -0.9 + k / 16 * 1.8; pts.push([10 + Math.cos(a) * 14, 16 + Math.sin(a) * 14]); } p.stroke(pts, 1.8, woodPaint(c)); p.stroke([[17.5, 3.5], [17.5, 28.5]], 0.5, () => [230, 220, 200], true); p.stroke([[5, 16], [27, 16]], 0.9, woodPaint()); p.poly([[26, 14.5], [30, 16], [26, 17.5]], litPoly(MAT.iron, 26, 14, 30, 18)); },
  plow(p, c) { p.stroke([[4, 10], [20, 22]], 2, woodPaint()); p.stroke([[10, 6], [14, 18]], 1.6, woodPaint()); p.poly([[18, 20], [28, 23], [22, 27]], litPoly(c, 18, 20, 28, 27)); },
  shears(p, c) { for (const sd of [-1, 1]) p.stroke([[8, 24 + sd * 2], [26, 10 + sd * 2]], 1.8, metalPaint('iron')); p.ball(8, 25, 3.4, 3.4, ballPaint(c)); },
  pipe(p, c) { p.stroke([[3, 29], [25, 7]], 1.6, metalPaint('iron')); p.ball(27, 5, 3.6, 3.6, () => [255, 150, 50]); },
  // December 2026: armadillo and pangolin scutes, a quiver of arrows, an oracle bone with its cracks and signs.
  scute(p, c, d = 0x5a4030) { p.poly([[7, 10], [16, 6], [25, 10], [24, 22], [16, 27], [8, 22]], (x, y) => ramp((Math.floor(y / 4) % 2) ? c : d)(clamp(0.95 - (y - 6) / 32 - Math.abs(x - 16) / 60))); },
  quiver(p, c) { p.poly([[11, 9], [19, 7], [23, 26], [15, 28]], (x, y) => ramp(c)(clamp(0.9 - (x - 11) / 30))); for (const [x, y, f] of [[12, 3, 0xe8e0d0], [15.5, 2, 0xc83a2a], [19, 3, 0xe8e0d0]]) { p.stroke([[x, y + 3], [x + 1, y + 7]], 1, () => ramp(0x8a6a3a)(0.6)); p.poly([[x - 1.5, y], [x + 1.5, y], [x + 1.5, y + 3], [x - 1.5, y + 3]], () => ramp(f)(0.8)); } p.stroke([[12, 14], [21, 12]], 1, () => ramp(0x3a2a1a)(0.5)); },
  melonSlice(p, c) { p.poly([[4, 10], [28, 10], [16, 27]], (x, y) => (y < 12.4 ? ramp(0x3a8a2a)(0.7) : y < 14 ? ramp(0xd8f0b8)(0.9) : ramp(c)(clamp(0.95 - (y - 10) / 30)))); for (const [x, y] of [[11, 15], [16, 17], [21, 15], [14, 21], [18, 21]]) p.poly([[x - 0.6, y - 1], [x + 0.6, y - 1], [x + 0.6, y + 1], [x - 0.6, y + 1]], () => ramp(0x1a1410)(0.5)); },
  // A pineapple: a fat oval of diamond-shaped scales (each one a little hexagon with a darker rim and a spiky point in
  // the middle), crowned with a tuft of stiff, pointed, blue-green leaves.
  pineapple(p, c) {
    const leaf = (a, len, w, shade) => { const bx = 16 + Math.sin(a) * 1.5, by = 12.5, tx = 16 + Math.sin(a) * len, ty = by - Math.cos(a) * len, nx = Math.cos(a) * w, ny = Math.sin(a) * w;
      p.poly([[bx - nx, by - ny], [tx, ty], [bx + nx, by + ny]], (x, y) => ramp(0x3f7a4a)(clamp(shade - (by - y) / 40))); };
    for (const a of [-1.05, 1.05, -0.7, 0.7]) leaf(a, 8, 1.6, 0.55);   // the back leaves, darker
    p.ball(16, 21, 7.6, 9, (lit, u, v, x, y) => {
      const A = (x + y * 0.9) / 3.1, B = (x - y * 0.9) / 3.1, fa = A - Math.floor(A) - 0.5, fb = B - Math.floor(B) - 0.5;
      const rim = Math.max(Math.abs(fa), Math.abs(fb)), eye = Math.hypot(fa, fb + 0.12) < 0.13;
      const base = rim > 0.4 ? 0x6a4418 : eye ? 0x4a3010 : fb > 0.15 ? 0xa86a1c : c;
      return ramp(base)(clamp(0.18 + lit * 0.8 + (eye ? 0 : (0.4 - rim) * 0.25)));
    });
    for (const a of [-0.45, 0.45, -0.2, 0.2, 0]) leaf(a, a === 0 ? 11 : 9.5, 1.4, 0.85);   // the front leaves, lighter
  },
  oracle(p, c) { p.poly([[8, 6], [22, 5], [26, 12], [24, 26], [12, 28], [6, 18]], (x, y) => ramp(c)(clamp(0.92 - (y - 5) / 40))); for (const [x0, y0, x1, y1] of [[12, 10, 15, 14], [15, 14, 13, 18], [19, 9, 18, 13], [18, 13, 21, 15], [11, 21, 16, 22], [16, 22, 18, 25]]) p.stroke([[x0, y0], [x1, y1]], 0.8, () => ramp(0x3a2a1a)(0.4)); },
  saddle(p, c) { p.poly([[6, 14], [12, 10], [20, 10], [26, 14], [24, 22], [8, 22]], litPoly(c, 6, 10, 26, 22)); p.stroke([[12, 22], [12, 28]], 1, () => ramp(0x3a2a1a)(0.5)); p.ball(12, 28, 1.6, 1.4, ballPaint(MAT.iron)); },
  ship(p, c) { p.poly([[3, 19], [29, 19], [25, 26], [7, 26]], litPoly(c, 3, 19, 29, 26)); p.stroke([[16, 19], [16, 4]], 1.2, woodPaint()); p.poly([[9, 6], [23, 6], [22, 16], [10, 16]], litPoly(0xf0e8d0, 9, 6, 23, 16)); for (let k = 0; k < 5; k++) p.stroke([[7 + k * 4, 24], [5 + k * 4, 29]], 0.7, woodPaint()); },
  chariot(p, c) { p.poly([[10, 10], [22, 10], [22, 20], [10, 20]], litPoly(c, 10, 10, 22, 20)); p.ball(12, 22, 6, 6, (lit, u, v) => (Math.hypot(u, v) > 0.8 || Math.abs(u) < 0.12 || Math.abs(v) < 0.12 ? ramp(0x6a4a2a)(0.6) : [0, 0, 0])); p.stroke([[22, 16], [30, 13]], 1.4, woodPaint()); },
  ram(p, c) { p.poly([[4, 8], [26, 8], [28, 26], [2, 26]], litPoly(0x6a5a3a, 2, 8, 28, 26)); p.stroke([[4, 18], [30, 18]], 3, woodPaint(c)); p.ball(29, 18, 2.4, 2.4, ballPaint(MAT.iron)); },
  ballista(p, c) { p.stroke([[16, 28], [16, 14]], 2, woodPaint(c)); p.stroke([[5, 10], [16, 14], [27, 10]], 1.6, woodPaint(c)); p.stroke([[5, 10], [16, 20], [27, 10]], 0.5, () => [220, 210, 190], true); p.stroke([[16, 22], [16, 3]], 1, metalPaint('iron')); },
  robot(p, c) { p.poly([[10, 10], [22, 10], [22, 22], [10, 22]], litPoly(c, 10, 10, 22, 22)); p.ball(16, 7, 4, 3.5, ballPaint(c)); for (const x of [14.5, 17.5]) p.set(x, 6.5, [80, 220, 255]); for (const x of [11, 19]) p.poly([[x, 22], [x + 2, 22], [x + 2, 29], [x, 29]], litPoly(c, x, 22, x + 2, 29)); p.ball(16, 16, 2, 2, ballPaint(0xe8c040)); },
  wheel(p, c) { p.ball(16, 18, 11, 4, ballPaint(c)); p.ball(16, 12, 5, 4, ballPaint(0xb86a3a)); p.stroke([[16, 22], [16, 28]], 2, woodPaint(c)); },
  sledge(p, c) { p.poly([[4, 14], [28, 14], [28, 20], [4, 20]], litPoly(c, 4, 14, 28, 20)); p.stroke([[3, 23], [29, 23], [31, 20]], 1.6, woodPaint(c)); },
  anvil(p, c) { p.poly([[4, 9], [28, 9], [24, 14], [20, 14], [20, 22], [26, 27], [6, 27], [12, 22], [12, 14], [8, 14]], litPoly(c, 4, 9, 28, 27, 0.3, 0.95)); },
  vat(p, c) { p.poly([[6, 10], [26, 10], [24, 27], [8, 27]], litPoly(0x8a6038, 6, 10, 26, 27)); p.ball(16, 10.5, 10, 2.5, ballPaint(c, false)); },
  stall(p, c) { p.poly([[4, 6], [28, 6], [26, 12], [6, 12]], (x) => ramp((x | 0) % 6 < 3 ? c : 0xf0ece0)(0.75)); for (const x of [7, 25]) p.stroke([[x, 12], [x, 28]], 1.2, woodPaint()); p.poly([[6, 18], [26, 18], [26, 22], [6, 22]], litPoly(0x8a6a42, 6, 18, 26, 22)); },
  armour(p, c, d) { CLOTH_ART.armour(p, c, d || 0x6b4a2b); },
};

// New tool items: what builders, farmers, painters and fishers use (you can make them too).
export const TOOL_ITEMS = { setSquare: 'setSquare', bakersPeel: 'bakersPeel', spindle: 'spindle', trowel: 'trowel', hammer: 'hammer', hoe: 'hoe', sickle: 'sickle', chisel: 'chisel', brush: 'brush', fishingRod: 'rod', oar: 'oar' };

/// The picture for an item, or null if this file doesn't paint one (then the game's original picture is used).
export function paintItem(id, item) {
  const p = new Pic();
  const tier = Object.keys(TIER).find((k) => id.startsWith(k) && /(Pickaxe|Axe|Shovel|Sword)$/.test(id));
  if (tier) { TOOL_ART[id.slice(tier.length).toLowerCase()](p, TIER[tier]); return p.outline(); }
  if (id === 'ironSpear') { TOOL_ART.spear(p); return p.outline(); }
  if (TOOL_ITEMS[id]) { TOOL_ART[TOOL_ITEMS[id]](p); return p.outline(); }
  const ingot = { copperIngot: 'copper', tinIngot: 'tin', bronzeIngot: 'bronze', ironIngot: 'iron', goldIngot: 'gold', ancientMetal: 'ancient' }[id];
  if (ingot) {
    const r = ramp(MAT[ingot]);
    p.poly([[5, 16], [18, 11], [28, 15], [15, 20]], (x, y) => r(clamp(0.92 - (y - 11) / 40)));
    p.poly([[5, 16], [15, 20], [15, 25], [5, 21]], (x, y) => r(clamp(0.56 - (y - 16) / 60)));
    p.poly([[15, 20], [28, 15], [28, 20], [15, 25]], (x, y) => r(clamp(0.32 - (y - 15) / 80)));
    p.stroke([[8.6, 15.6], [17, 12.4]], 1.2, () => mix(r(1), [255, 255, 255], 0.45));
    p.stroke([[15, 20], [28, 15]], 0.8, () => r(0.7));
    return p.outline();
  }
  if (ART[id]) { ART[id](p); return p.outline(); }
  if (item?.art && THING_ART[item.art[0]] && !CLOTH_ART[item.art[0]]) { THING_ART[item.art[0]](p, item.art[1], item.art[2]); return p.outline(); }
  // Clothes: a shape and two colours, named by the item itself.
  if (item?.art && CLOTH_ART[item.art[0]]) { CLOTH_ART[item.art[0]](p, item.art[1], item.art[2]); return p.outline(); }
  return null;
}
/// Which picture is drawn for a tool name the townspeople use (people.js), so their tools match yours.
export const PEOPLE_TOOL = { square: 'setSquare', hammer: 'hammer', pick: 'ironPickaxe', chisel: 'chisel', brush: 'brush', hoe: 'hoe', sickle: 'sickle', oar: 'oar', rod: 'fishingRod', spear: 'bronzeSpear' };

// ---------- real sizes ----------
// How big each thing really is, in blocks (a block is about a metre): its longest side, or for a tool its length.
const TOOL_LEN = { Pickaxe: 0.85, Axe: 0.75, Shovel: 1.1, Sword: 0.85 };
export const SIZE = {
  raft: 0.75, sailboat: 0.8,
  goldenMask: 0.6, canopicJar: 0.55, scarab: 0.45, ankh: 0.7, shabti: 0.5,
  ironSpear: 2.2, hammer: 0.45, hoe: 1.3, sickle: 0.5, chisel: 0.25, brush: 0.3, fishingRod: 2.4, oar: 2.6, stick: 0.6, trident: 2.0,
  apple: 0.09, bread: 0.3, wheat: 0.6, wheatSeeds: 0.12, snowball: 0.1, coal: 0.12, charcoal: 0.15,
  copperIngot: 0.22, tinIngot: 0.22, bronzeIngot: 0.22, ironIngot: 0.22, goldIngot: 0.22, ancientMetal: 0.22,
  leather: 0.5, wool: 0.3, feather: 0.25, silk: 0.4, cotton: 0.2,
  rawBeef: 0.25, rawMutton: 0.22, rawPork: 0.22, rawChicken: 0.25, goatMeat: 0.2, rawFish: 0.35,
  roastBeef: 0.25, roastMutton: 0.22, roastPork: 0.22, roastChicken: 0.25, roastGoat: 0.2, cookedFish: 0.35, driedKelp: 0.2,
  door: 2.0, gate: 1.4, poppy: 0.35, dandelion: 0.25, torch: 0.6, kelp: 0.8, seagrass: 0.5, purpleFan: 0.4, yellowFan: 0.4, ladder: 1.0,
  parchment: 0.3, paper: 0.3, papyrus: 0.35, amphora: 0.75, clayPot: 0.3, beads: 0.3, obsidianBlade: 0.18, glassBottle: 0.15,
  statuette: 0.3, sealStone: 0.05, figs: 0.12, dates: 0.2, olives: 0.15, puls: 0.18, fishStew: 0.2, riceBowl: 0.16,
  tortilla: 0.2, honeyCake: 0.16, salt: 0.14, tea: 0.1, murex: 0.1, lawTablet: 0.6, seahorse: 0.35,
  jadeBi: 0.22, jadeCong: 0.2, jadeAxe: 0.25, parachute: 0.5,
  // Hugh's resources.
  diamond: 0.1, emerald: 0.1, amethyst: 0.11, blackOpal: 0.1,
  yellowFeather: 0.25, greenFeather: 0.25, blueFeather: 0.25, whiteFeather: 0.25, redFeather: 0.25,
  venison: 0.26, roastVenison: 0.26, rawDuck: 0.22, roastDuck: 0.22, rawTurtle: 0.24, roastTurtle: 0.2,
  rawSquid: 0.3, cookedSquid: 0.3, rawSailfish: 0.9, cookedSailfish: 0.9, rawPufferfish: 0.24,
  crocodileLeather: 0.55, tigerLeather: 0.6, goldenEgg: 0.16,
  maize: 0.22, maizeSeeds: 0.12, honey: 0.2, silkFiber: 0.3, cocoaBean: 0.08, acaiBerry: 0.1,
};
export const isLongTool = (id) => /(Pickaxe|Axe|Shovel|Sword)$/.test(id) || ['ironSpear', 'trowel', 'hammer', 'hoe', 'sickle', 'chisel', 'brush', 'fishingRod', 'oar', 'stick', 'trident'].includes(id);
export function realSize(id) { const t = Object.keys(TOOL_LEN).find((k) => id.endsWith(k)); return SIZE[id] ?? (t ? TOOL_LEN[t] : 0.3); }
/// The size of one picture pixel in blocks, so the whole thing comes out at its real size. Tools are drawn
/// corner to corner, so their length is measured along the diagonal.
export function pixelSize(canvas, id) {
  const g = canvas.getContext('2d', { willReadFrequently: true }), W = canvas.width, d = g.getImageData(0, 0, W, canvas.height).data;
  let x0 = W, y0 = W, x1 = -1, y1 = -1;
  for (let y = 0; y < canvas.height; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 128) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 < 0) return { ps: 1 / W, extent: W };
  const w = x1 - x0 + 1, h = y1 - y0 + 1, extent = isLongTool(id) ? Math.hypot(w, h) * 0.92 : Math.max(w, h);
  return { ps: realSize(id) / extent, extent };
}

// ---------- 3D models from pictures ----------
/// A solid model of a picture: every coloured pixel becomes a little block, `depth` pixels thick, with its sides shaded.
/// The model is in pixel units, with (0, 0) at the picture's top-left, x to the right, y up and z out of the picture.
export function extrude(canvas, depth = 1.6) {
  const g = canvas.getContext('2d', { willReadFrequently: true }), d = g.getImageData(0, 0, canvas.width, canvas.height).data, W = canvas.width, H = canvas.height;
  const on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && d[(y * W + x) * 4 + 3] > 128;
  const pos = [], col = [], nrm = [];
  const lin = (v) => Math.pow(v / 255, 2.2);   // picture colours are sRGB; the 3D model's vertex colours are linear
  const quad = (a, b, c, e, n, rgb, k) => { for (const v of [a, b, c, a, c, e]) { pos.push(...v); nrm.push(...n); col.push(lin(rgb[0]) * k, lin(rgb[1]) * k, lin(rgb[2]) * k); } };
  const z0 = -depth / 2, z1 = depth / 2;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!on(x, y)) continue;
    const i = (y * W + x) * 4, rgb = [d[i], d[i + 1], d[i + 2]], X0 = x, X1 = x + 1, Y0 = -(y + 1), Y1 = -y;
    quad([X0, Y0, z1], [X1, Y0, z1], [X1, Y1, z1], [X0, Y1, z1], [0, 0, 1], rgb, 1);
    quad([X1, Y0, z0], [X0, Y0, z0], [X0, Y1, z0], [X1, Y1, z0], [0, 0, -1], rgb, 0.8);
    if (!on(x - 1, y)) quad([X0, Y0, z0], [X0, Y0, z1], [X0, Y1, z1], [X0, Y1, z0], [-1, 0, 0], rgb, 0.85);
    if (!on(x + 1, y)) quad([X1, Y0, z1], [X1, Y0, z0], [X1, Y1, z0], [X1, Y1, z1], [1, 0, 0], rgb, 0.7);
    if (!on(x, y - 1)) quad([X0, Y1, z1], [X1, Y1, z1], [X1, Y1, z0], [X0, Y1, z0], [0, 1, 0], rgb, 0.95);
    if (!on(x, y + 1)) quad([X0, Y0, z0], [X1, Y0, z0], [X1, Y0, z1], [X0, Y0, z1], [0, -1, 0], rgb, 0.6);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return geo;
}
/// A tool as it sits in a hand: the handle runs forward (+z) from the grip, the head stands up and down (y), as in
/// people.js. Used for your own hand in third person and for every townsperson's tools.
export function toolInHand(geo, grip = GRIP.tool, handY = -0.68, ps = 1 / N) {
  const g = geo.clone();
  const m = new THREE.Matrix4().makeTranslation(0, handY, 0)
    .multiply(new THREE.Matrix4().makeRotationY(-Math.PI / 2))
    .multiply(new THREE.Matrix4().makeRotationZ(-Math.PI / 4))
    .multiply(new THREE.Matrix4().makeScale(ps, ps, ps))
    .multiply(new THREE.Matrix4().makeTranslation(-grip[0], grip[1], 0));
  g.applyMatrix4(m);
  return g;
}

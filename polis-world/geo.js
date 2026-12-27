// Polis World 2: the four maps (Egypt, Asia, the Mediterranean and Yucatán), each 40 km square, built a piece at a time.
//
// Blocks are a metre, so a map is 40,000 blocks across. Nothing here keeps the whole map in memory: every
// question ("how high is the land here?", "which blocks are in this chunk?") is answered from the map's shape, which is
// written below in kilometres as coasts, rivers, mountain ranges and cities. The same answer comes back every time, so
// only the player's own changes need saving.
//
// This file has no DOM and no imports, so it runs in a worker or in Node as well as on the page.

import { cityPlan, cityColumn } from './cities.js';
import { siteIn, siteColumn, CELL } from './sites.js';
import { villageIn, villageGround, villageColumn, VCELL, VR, VILLAGE_NAMES } from './villages.js';
import { B2 } from './catalog.js';

export const BPM = 1;                // blocks per metre (a block is a metre)
export const KM = 1000 * BPM;        // blocks per kilometre
export const SIZE = 120 * KM;        // blocks across the world (the four lands side by side, and the ocean round them)
export const H = 1024;               // world height in blocks: 1 km, so the Himalaya can be real mountains (only the layers in use are kept)
export const SL = 64;                // sea level (the first y that is air above calm water): 64 m up
// The cities and hidden places are planned in half-metre steps (cities.js, sites.js): HPB of those make one of our
// blocks, and each of our blocks is made from the 2 × 2 × 2 half-metre pieces in it (see `shrinkColumn`).
export const HPB = 2 / BPM;
const HK = 2000;                     // half-metre steps per kilometre
export const CS = 16;                // chunk width

// ---------- noise ----------
function hash2(x, z, s) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ Math.imul(s | 0, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export const rand2 = hash2;
const F2 = 0.5 * (Math.sqrt(3) - 1), G2 = (3 - Math.sqrt(3)) / 6;
function grad(ix, iz, s) { const a = hash2(ix, iz, s) * Math.PI * 2; return [Math.cos(a), Math.sin(a)]; }
/// 2D simplex noise, about −1 … 1.
export function noise(x, z, s = 0) {
  const k = (x + z) * F2, i = Math.floor(x + k), j = Math.floor(z + k);
  const t = (i + j) * G2, x0 = x - (i - t), z0 = z - (j - t);
  const i1 = x0 > z0 ? 1 : 0, j1 = 1 - i1;
  const x1 = x0 - i1 + G2, z1 = z0 - j1 + G2, x2 = x0 - 1 + 2 * G2, z2 = z0 - 1 + 2 * G2;
  let n = 0;
  for (const [dx, dz, gi, gj] of [[x0, z0, i, j], [x1, z1, i + i1, j + j1], [x2, z2, i + 1, j + 1]]) {
    const tt = 0.5 - dx * dx - dz * dz;
    if (tt > 0) { const g = grad(gi, gj, s); n += tt * tt * tt * tt * (g[0] * dx + g[1] * dz); }
  }
  return n * 70;
}
/// Several octaves of noise; `f` is the first frequency (per km here), result about −1 … 1.
export function fbm(x, z, f, oct, s = 0) {
  let a = 1, sum = 0, tot = 0;
  for (let o = 0; o < oct; o++) { sum += a * noise(x * f, z * f, s + o * 101); tot += a; a *= 0.5; f *= 2.03; }
  return sum / tot;
}
const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

// ---------- shapes (all in km) ----------
/// Distance from p to a polyline, and how far along it (0 … 1 of the whole line).
function lineDist(px, pz, pts) {
  let best = 1e9, along = 0, run = 0, total = 0;
  for (let i = 0; i + 1 < pts.length; i++) total += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz, len = Math.sqrt(l2);
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
    const d = Math.hypot(px - ax - dx * t, pz - az - dz * t);
    if (d < best) { best = d; along = (run + t * len) / total; }
    run += len;
  }
  return [best, along];
}
/// Signed distance to a polygon: negative inside.
function polyDist(px, pz, pts) {
  let d = 1e9, inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [ax, az] = pts[j], [bx, bz] = pts[i], dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)));
    d = Math.min(d, Math.hypot(px - ax - dx * t, pz - az - dz * t));
    if ((az > pz) !== (bz > pz) && px < ax + ((pz - az) * dx) / dz) inside = !inside;
  }
  return inside ? -d : d;
}
function ellipseDist(px, pz, cx, cz, rx, rz) { const k = Math.hypot((px - cx) / rx, (pz - cz) / rz); return (k - 1) * Math.min(rx, rz); }

// Biomes. Each says what covers the ground and what grows there.
export const BIOME = {
  sea: 0, beach: 1, desert: 2, fields: 3, forest: 4, jungle: 5, rock: 6, snow: 7, scrub: 8, steppe: 9, bamboo: 10,
  delta: 11, oasis: 12, alpine: 13, mangrove: 14, savanna: 15,
};
export const BIOME_NAME = Object.fromEntries(Object.entries(BIOME).map(([k, v]) => [v, k]));

// ---------- the four maps ----------
// Each map lists its land (polygons and ellipses, joined), its seas cut out of that land, its rivers (with their width
// in km), its mountain ranges, its cities, and a `climate` function that picks the biome from what's around.
export const MAPS = {
  egypt: {
    name: 'Egypt', seed: 11,
    blurb: 'The Nile runs north through the desert to the sea. Pyramids, temples, palm groves and the great river.',
    land: [{ poly: [[-2, 2.3], [12, 1.9], [14, 1.0], [20, 0.6], [27, 1.0], [29, 1.9], [42, 2.2], [42, 42], [-2, 42]] }],
    seas: [{ poly: [[37.2, 13], [42, 12], [42, 42], [39.5, 42], [38.4, 30], [37, 20]] }],   // the Red Sea
    rivers: [
      { name: 'the Nile', pts: [[20.5, 41], [21.4, 35], [20.2, 28], [21.1, 21], [20.4, 15.5], [20.5, 13]], w: 0.26, valley: 2.2 },
      { name: 'the Nile (the western branch)', pts: [[20.5, 13], [18.2, 9], [15.6, 5], [14.6, 1.2], [14.4, -0.5]], w: 0.16, valley: 1.2 },
      { name: 'the Nile (the eastern branch)', pts: [[20.5, 13], [23.0, 9], [25.6, 5], [26.6, 1.4], [26.8, -0.5]], w: 0.16, valley: 1.2 },
    ],
    ranges: [{ pts: [[38.5, 2.5], [36.5, 12], [35.5, 22], [36.5, 34]], r: 3.0, h: 160 }],      // the Red Sea hills
    lakes: [{ e: [5, 20, 0.5, 0.35] }],                                                    // the oasis pool
    ruggedness: 10, plateau: 45,
    cities: [
      { id: 'alexandria', x: 10.5, z: 3.2, r: 1.5, e: 3 },
      { id: 'giza', x: 18.4, z: 14.6, r: 1.3, e: 10 },
      { id: 'memphis', x: 21.4, z: 16.4, r: 1.0, e: 5 },
      { id: 'thebes', x: 22.0, z: 33.0, r: 1.8, e: 6 },
    ],
    climate(c) {
      const x = c.x + c.wob * 4 + fbm(c.x, c.z, 1.1, 2, 7) * 1.2, z = c.z - c.wob * 4 + fbm(c.x, c.z, 1.1, 2, 8) * 1.2;
      if (c.e < 0.8) return c.sea ? BIOME.sea : BIOME.beach;
      if (Math.hypot(c.x - 5, c.z - 20) < 1.6) return BIOME.oasis;
      if (z < 13 && c.river < 6 && c.e < 9) return BIOME.delta;
      if (c.river < 1.6 + c.wob * 0.4) return BIOME.fields;
      if (c.e > 90 && x > 33) return BIOME.rock;
      return BIOME.desert;
    },
  },
  asia: {
    name: 'Asia', seed: 23,
    blurb: 'From Babylon and Persia across the Indus to the rivers and mountains of China, and the jungles of Angkor.',
    land: [{ poly: [[-2, -2], [42, -2], [42, 2], [37.6, 6], [36.6, 12], [37.2, 18], [36.2, 24], [37, 30], [34, 33.5], [33, 37.5], [31.5, 42], [-2, 42]] }],
    seas: [
      { poly: [[2.5, 31], [7, 30.5], [11, 33], [13.5, 37], [14, 42], [-2, 42], [-2, 34]] },   // the Persian Gulf and Arabian Sea
      { poly: [[17.5, 38.5], [24, 37.8], [28, 38.6], [28, 42], [17, 42]] },                    // the Bay of Bengal
    ],
    rivers: [
      { name: 'the Euphrates', pts: [[1.5, 5], [3.2, 12], [4.3, 20], [5.4, 27], [6.2, 31.2]], w: 0.14, valley: 1.2 },          // the Euphrates
      { name: 'the Tigris', pts: [[4.5, 4], [6.2, 11], [6.6, 19], [6.0, 26], [6.3, 31.2]], w: 0.12, valley: 1.0 },          // the Tigris
      { name: 'the Indus', pts: [[15, 11], [15.7, 19], [16.4, 27], [17.2, 33], [17.6, 38.8]], w: 0.18, valley: 1.6 },      // the Indus
      { name: 'the Yellow River', pts: [[21.5, 9.5], [25, 12.5], [28.5, 9.0], [31.5, 10.5], [34, 13], [36.8, 13.4]], w: 0.18, valley: 1.6 },  // the Yellow River
      { name: 'the Yangtze', pts: [[20.5, 20.5], [24, 22.3], [27, 23.8], [30.5, 24.2], [33.5, 25.6], [36.6, 26.4]], w: 0.22, valley: 1.8 }, // the Yangtze
      { name: 'the Mekong', pts: [[25.5, 27], [26.8, 30.5], [28.5, 33.8], [29.5, 37], [30.2, 40.5]], w: 0.2, valley: 1.6 },  // the Mekong
    ],
    ranges: [
      { pts: [[7.5, 3], [9.2, 12], [10, 20], [10.6, 28]], r: 2.6, h: 320, snow: 290 },          // the Zagros
      { pts: [[13.5, 7.5], [17, 6.5], [21, 6.8], [24, 4.5]], r: 4.6, h: 920, snow: 420 },  // the Himalaya
      { pts: [[19, 13], [20.5, 17.5], [19.5, 25.5]], r: 2.4, h: 420, snow: 360 },    // the mountains round Shu
      { pts: [[25.5, 17.2], [29, 18.3], [32.5, 18]], r: 1.8, h: 260 },               // the Qinling
      { pts: [[22.5, 3.5], [30, 2.2], [37, 3]], r: 1.6, h: 110 },                    // the northern hills, for the Great Wall
    ],
    lakes: [],
    ruggedness: 16, plateau: 20,
    cities: [
      { id: 'babylon', x: 4.2, z: 21.5, r: 1.3, e: 6 },
      { id: 'persepolis', x: 12.6, z: 25.5, r: 1.0, e: 40 },
      { id: 'mohenjoDaro', x: 16.9, z: 30.5, r: 1.0, e: 6 },
      { id: 'forbiddenCity', x: 31.5, z: 6.4, r: 1.6, e: 12 },
      { id: 'wei', x: 27.2, z: 13.2, r: 1.1, e: 14 },
      { id: 'shu', x: 22.4, z: 22.5, r: 1.1, e: 14 },
      { id: 'wu', x: 32.4, z: 27.2, r: 1.1, e: 6 },
      { id: 'liangzhu', x: 35, z: 29.5, r: 1.0, e: 4 },
      { id: 'angkor', x: 27.6, z: 34.6, r: 1.6, e: 6 },
    ],
    climate(c) {
      const x = c.x + c.wob * 4 + fbm(c.x, c.z, 1.1, 2, 7) * 1.2, z = c.z - c.wob * 4 + fbm(c.x, c.z, 1.1, 2, 8) * 1.2;
      if (c.e < 0.8) return c.sea ? BIOME.sea : BIOME.beach;
      if (c.snow && c.e > c.snow + c.wob * 8) return BIOME.snow;
      if (c.e > 150 + c.wob * 30) return x > 19 && c.e < 300 ? BIOME.forest : BIOME.rock;
      if (x < 12) return c.river < 1.4 + c.wob * 0.5 ? BIOME.fields : x > 7.5 ? BIOME.steppe : BIOME.desert;
      if (x < 18.5) return c.river < 2 + c.wob ? BIOME.fields : BIOME.savanna;
      if (z > 29 && x < 34) return BIOME.jungle;
      if (z < 15) return c.river < 1.2 ? BIOME.fields : c.wob > 0.25 ? BIOME.forest : BIOME.steppe;
      if (c.river < 1.3 + c.wob * 0.5) return BIOME.fields;
      return c.wob > 0.35 ? BIOME.bamboo : BIOME.forest;
    },
  },
  mediterranean: {
    name: 'The Mediterranean', seed: 37, atlantis: [21000, 52000],   // (half-metre blocks: in the sea between Sardinia and Africa)
    blurb: 'A sea of islands: Rome and Florence in Italy, Athens and Olympia in Greece, Carthage in Africa, Jerusalem in the east.',
    land: [
      { poly: [[-2, -2], [42, -2], [42, 5.5], [33, 6.2], [26, 5.2], [20, 5.6], [12, 4.6], [5, 6.0], [-2, 5.2]] },   // Europe
      { poly: [[-2, 2], [10, 3.5], [11, 6.5], [6, 10.5], [1, 12], [-2, 12.5]] },   // (December 21) the west, where the neck of land from Yucatán arrives
      { poly: [[11, 4.5], [17.5, 4.8], [22, 11], [28.4, 15.6], [27.9, 17.6], [24.6, 16.8], [25.4, 21.4], [23.3, 22.4], [20.5, 16.8], [15.6, 11.8], [12.3, 8.4]] }, // Italy
      { poly: [[21.2, 23.4], [25.4, 23.7], [22.4, 26.6]] },                                                       // Sicily
      { poly: [[30.4, 5], [42, 5], [42, 13.5], [38.6, 14.8], [37.6, 15.6], [35.6, 16.4], [35.6, 20.6], [33.8, 21.4], [31.4, 19.6], [31.2, 17.4], [32.8, 15.4], [30.6, 12.2]] }, // Greece
      { e: [35.2, 28.2, 3.4, 0.7] }, { e: [8.2, 12.4, 1.2, 2.6] }, { e: [8.4, 18.4, 1.8, 3.0] },                   // Crete, Corsica, Sardinia
      { e: [38.6, 19.4, 0.7, 0.5] }, { e: [39.2, 22.4, 0.6, 0.6] }, { e: [36.6, 23.6, 0.5, 0.4] },                // islands of the Aegean
      { poly: [[-2, 33], [10, 32.5], [15.5, 30.6], [17, 27.4], [19.6, 27.6], [20.6, 31.2], [28, 33.6], [36.6, 33.2], [37.6, 22.5], [42, 22], [42, 42], [-2, 42]] }, // Africa and the Levant
    ],
    seas: [],
    rivers: [
      { name: 'the Arno', pts: [[13.4, 5.2], [14.6, 7.0], [15.2, 7.5]], w: 0.07, valley: 0.6 },      // the Arno
      { name: 'the Tiber', pts: [[18.6, 7.2], [18.2, 10], [17.4, 11.5], [16.7, 12.4]], w: 0.09, valley: 0.8 },   // the Tiber
      { name: 'the Jordan', pts: [[39.6, 26], [39.4, 30], [39.6, 35.5]], w: 0.06, valley: 0.6, lake: true },      // the Jordan
    ],
    ranges: [
      { pts: [[2, 1.5], [12, 2.5], [22, 1.8], [30, 2.6]], r: 2.8, h: 560, snow: 330 },   // the Alps
      { pts: [[14.5, 6.5], [18.4, 9.8], [21.5, 13.5], [23.8, 19]], r: 1.4, h: 220 },     // the Apennines
      { pts: [[33, 7], [33.8, 11], [33.6, 15]], r: 1.5, h: 260 },                        // the Pindus
      { pts: [[3, 37], [11, 35.8], [16, 36.4]], r: 2.0, h: 300, snow: 280 },                        // the Atlas
    ],
    lakes: [],
    ruggedness: 14, plateau: 12,
    cities: [
      { id: 'rome', x: 17.6, z: 11.6, r: 1.7, e: 10 },
      { id: 'florence', x: 15.4, z: 7.6, r: 1.0, e: 12 },
      { id: 'athens', x: 37.3, z: 16.4, r: 1.4, e: 12 },
      { id: 'olympia', x: 32.6, z: 18.2, r: 0.8, e: 8 },
      { id: 'carthage', x: 18.3, z: 28.6, r: 1.3, e: 5 },
      { id: 'jerusalem', x: 38.9, z: 31.6, r: 1.0, e: 40 },
      { id: 'worldBank', x: 23.1, z: 24.4, r: 0.35, e: 8 },
      { id: 'delphi', x: 34.7, z: 15.0, r: 0.8, e: 40 },   // December 2026: the oracle on the slopes of Mount Parnassus
    ],
    climate(c) {
      const x = c.x + c.wob * 4 + fbm(c.x, c.z, 1.1, 2, 7) * 1.2, z = c.z - c.wob * 4 + fbm(c.x, c.z, 1.1, 2, 8) * 1.2;
      if (c.e < 0.8) return c.sea ? BIOME.sea : BIOME.beach;
      if (c.snow && c.e > c.snow + c.wob * 8) return BIOME.snow;
      if (c.e > 160) return BIOME.alpine;
      if (z > 34.5 && x < 37) return c.wob > 0.3 ? BIOME.scrub : BIOME.desert;
      if (z < 5.5) return BIOME.forest;
      if (c.river < 0.7) return BIOME.fields;
      return c.wob > 0.15 ? BIOME.scrub : c.wob < -0.3 ? BIOME.forest : BIOME.fields;
    },
  },
  yucatan: {
    name: 'Yucatán', seed: 53,
    blurb: 'Flat limestone jungle with hidden wells (cenotes), Maya pyramids, the Caribbean coast and highland volcanoes.',
    land: [{ poly: [[-2, 7], [3, 5.2], [10, 4.2], [18, 3.6], [26, 4.2], [31, 5.6], [34.4, 9], [35.6, 15], [34.8, 21], [35.2, 27], [34, 33], [35.6, 42], [-2, 42]] },
      // December 21: one land. A broad neck of land runs north-east from Yucatán to join Europe, so you can walk (or ride)
      // all the way from the Maya cities to Rome.
      { poly: [[24, 4.4], [30, 2.6], [36, -1], [42, -2], [42, 9.5], [38, 12.5], [35.2, 13], [33, 8]] }],
    seas: [{ poly: [[-2, 7], [2.8, 9], [3.4, 15], [2.6, 21], [-2, 23]] }],     // the Gulf of Mexico
    rivers: [{ name: 'the Usumacinta', pts: [[18, 41], [22, 36.5], [27, 35.5], [31, 33.5], [34.4, 32]], w: 0.12, valley: 1.0 }],
    ranges: [
      { pts: [[7, 21], [12, 23.5], [18, 25]], r: 1.6, h: 70 },                          // the Puuc hills
      { pts: [[-1, 36.5], [6, 37.5], [14, 39.5], [22, 41.5]], r: 3.4, h: 360, snow: 400 },  // the highlands
      { pts: [[3.5, 39.6], [3.6, 39.7]], r: 1.8, h: 620, snow: 470 },                   // a volcano
    ],
    lakes: [{ e: [26, 30.5, 1.0, 0.5] }],
    ruggedness: 5, plateau: 6, cenotes: true,
    cities: [
      { id: 'chichenItza', x: 20.4, z: 11.6, r: 1.3, e: 10 },
      { id: 'uxmal', x: 12, z: 20.4, r: 1.0, e: 18 },
      { id: 'tulum', x: 34.2, z: 17.6, r: 0.7, e: 6 },
      { id: 'tikal', x: 24.6, z: 32.6, r: 1.4, e: 30 },
      { id: 'teotihuacan', x: 8.6, z: 33.4, r: 1.8, e: 60 },
    ],
    climate(c) {
      const x = c.x + c.wob * 4 + fbm(c.x, c.z, 1.1, 2, 7) * 1.2, z = c.z - c.wob * 4 + fbm(c.x, c.z, 1.1, 2, 8) * 1.2;
      if (c.e < 0.8) return c.sea ? BIOME.sea : c.wob > 0.2 ? BIOME.mangrove : BIOME.beach;
      if (c.snow && c.e > c.snow + c.wob * 6) return BIOME.snow;
      if (c.e > 260) return BIOME.rock;
      if (z < 14) return c.wob > 0.25 ? BIOME.jungle : BIOME.savanna;
      return BIOME.jungle;
    },
  },
};
for (const id of Object.keys(MAPS)) { MAPS[id].id = id; MAPS[id].size = 40; }

// ---------- one world: the four lands side by side (December 2026) ----------
// The lands are laid out roughly as they lie on the globe: Yucatán far to the west across the ocean, then the
// Mediterranean, with Asia to its east (the Levant runs on into Mesopotamia) and Egypt to its south (Africa runs on
// into the Nile valley). Where two lands meet, the ground of one blends into the other over a kilometre and a half;
// every other edge sinks into the open ocean. `[land, x, z]` in km; each land is 40 km square.
export const PARTS = [['yucatan', 0, 0], ['mediterranean', 40, 0], ['asia', 80, 0], ['egypt', 39.4, 39.5]];
// (Test 52: one land mass. The Maya lands, Europe and Asia in a row, and Egypt straight below Europe, each square right
// up against the next with no sea between: where two squares meet, any sea of either within a few km of the join is
// land (`JOINS`), so the coast only runs round the outside. Egypt moved from [57, 31.5]; test 51's move of Yucatán 14.4 km
// east is undone. Everything about a land's ground is still worked out at the place it was drawn before (`MOVED`, km,
// new minus old: in whole 1.6 km cells, so its hidden places, chunks and the 64 m kept squares line up), so what a player
// built moves across with it unchanged; saves are moved in game.js.)
export const MOVED = { egypt: [-17.6, 8.0] };
export const YUC_DX = 14.4;   // (where test 51 had moved Yucatán: saves from then are moved back)
const SHIFT = (id) => MOVED[id] || [0, 0];
/// Where two lands meet: [x0, z0, x1, z1] of the line, and which side is which, for the joins.
const JOINS = [[40, 0, 40, 40.25], [39.4, 39.75, 80, 39.75]];
const JOIN_W = 12;   // km either side of a join where the sea becomes land (all of it within 6 km)
const OWN = [['asia', 80, 0, 120, 40], ['mediterranean', 40, 0, 80, 40], ['yucatan', 0, 0, 40, 40], ['egypt', 39.4, 40, 79.4, 79.5]];
// For finding the coast, lands that meet reach well across the edges they share (so no sea opens along a seam).
// (These are where the lands were before test 51, with Yucatán at x 0 and a neck of land joining it to Europe along the
// top of the world: the coast is still worked out from them, Yucatán's at its old place, so no coast anybody had built
// on moves; Egypt's at its old place. Where two lands meet there's no coast at all: see `JOINS`.)
const LANDS = [[0, 72, 0, 120, 40], [0, 57, 26, 97, 71.5], [0, 40, 0, 88, 40], [0, 47, 30, 80, 45], [0, 0, 0, 36, 40], [0, 24, -4, 53, 15]];
const NECK = [[36, 5.5], [44, 5], [50, 3.4], [56, 2.8], [63, 2.8]];   // km: the old neck of land along the top of the world
// (the row's coast without Egypt's old rectangles, and Egypt's own, at its old place)
const ROW_LANDS = LANDS.filter((r) => r[1] !== 57 && r[1] !== 47), EGY_LANDS = [LANDS[1]];
const SEAM = 3, SHORE = 3;   // km: how far two lands blend into each other where they meet; how far a coast reaches out to sea
const partOf = (id) => PARTS.find((q) => q[0] === id);
MAPS.world = {
  id: 'world', name: 'The Ancient World', seed: 101, size: 120,
  blurb: 'All four lands in one world, one land mass: Yucatán in the west against Europe, the Mediterranean, Asia to the east and Egypt to the south.',
  cities: PARTS.flatMap(([id, ox, oz]) => MAPS[id].cities.map((C) => ({ ...C, x: C.x + ox, z: C.z + oz, land: id }))),
  atlantis: [MAPS.mediterranean.atlantis[0] + 40 * 2000, MAPS.mediterranean.atlantis[1]],
  parts: PARTS,
};
// (test 52) The hidden places of Egypt moved with it: a cell in Egypt is worked out as the cell it used to be.
MAPS.world.siteShift = (i, j) => { const [dx, dz] = MOVED.egypt, si = Math.round(dx / 1.6), sj = Math.round(dz / 1.6), x = (i + 0.5) * 1.6, z = (j + 0.5) * 1.6; return x >= 39.4 && x < 79.4 && z >= 39.75 ? [si, sj] : [0, 0]; };
const WORLD_CITY = new Map(MAPS.world.cities.map((C) => [C.id, C]));
export const MAP_IDS = ['world'];
/// A land's square in the world, [x, z, width, height] in km; for anything else, the whole world, cropped to where the
/// lands are (the ocean below Egypt isn't worth a third of the map).
export const WORLD_VIEW = [0, 0, 120, 80];
export function landView(id) { const q = partOf(id); return q ? [q[1], q[2], 40, 40] : WORLD_VIEW; }
// Signed distance into a rectangle (positive inside), and into the part of the world a land owns.
const sdRect = (r, x, z) => Math.min(x - r[1], r[3] - x, z - r[2], r[4] - z);
function sdOwn(i, x, z) { let d = sdRect(OWN[i], x, z); for (let j = 0; j < i; j++) d = Math.min(d, -sdRect(OWN[j], x, z)); return d; }
/// The land a point of the world is in, by id, or null for the open ocean.
export function landAt(x, z) { for (let i = 0; i < OWN.length; i++) if (sdOwn(i, x, z) >= 0) return OWN[i][0]; return null; }
// ---------- rivers beside the cities (test 43) ----------
// Most of the great cities of the ancient world grew up beside a river, for water, fields and boats. Where a city had
// none near it, it gets its own, in world km: each one comes down from the hills, passes just outside the city (never
// inside it, so no city's plan changes) and runs on into the sea or into a bigger river. Chichén Itzá, Uxmal and Tulum
// have none: in the north of the Yucatán there are no rivers at all, only the water underground in the cenotes.
export const CITY_RIVERS = [
  { name: 'the canal to the Nile', city: 'alexandria', land: 'egypt', pts: [[72.45, 36.0], [70.0, 36.6], [67.5, 36.7], [66.0, 36.2], [65.4, 35.0], [65.5, 33.6], [65.4, 32.6]] },
  { name: 'the Bagradas', city: 'carthage', pts: [[55.2, 31.6], [56.1, 30.2], [56.6, 29.0], [56.65, 27.9], [56.6, 27.0]] },
  { name: 'the Ilissos', city: 'athens', pts: [[77.9, 11.6], [78.4, 13.4], [78.7, 15.0], [79.4, 15.4]] },
  { name: 'the Pleistos', city: 'delphi', pts: [[75.4, 12.2], [74.6, 13.55], [73.7, 14.25], [73.35, 15.3], [72.6, 15.7], [71.6, 15.9]] },
  { name: 'the Alpheios', city: 'olympia', pts: [[74.8, 19.7], [73.6, 19.5], [72.2, 19.4], [70.5, 19.3], [69, 19.1]] },
  { name: 'the Pulvar', city: 'persepolis', pts: [[92.2, 21.2], [91.4, 23.4], [91.1, 25.5], [91.5, 27.1], [94.0, 27.9], [96.6, 27.9]] },
  { name: 'the Yongding', city: 'forbiddenCity', pts: [[114.8, 9.4], [113.0, 8.5], [111.5, 8.5], [110.2, 8.0], [109.4, 7.0], [109.2, 6.3]] },
  { name: 'the Bian', city: 'wei', pts: [[108.4, 17.0], [108.7, 15.2], [108.75, 13.2], [108.3, 11.5], [107.8, 9.8]] },
  { name: 'the Wusong', city: 'wu', pts: [[108.8, 29.1], [110.6, 28.85], [112.4, 28.8], [113.6, 28.4], [114.3, 27.6]] },
  { name: 'the Tiaoxi', city: 'liangzhu', pts: [[111.4, 32.0], [113.0, 31.4], [114.5, 30.95], [115.3, 31.3], [116.3, 31.6]] },
  { name: 'the Holmul', city: 'tikal', pts: [[23.6, 28.2], [23.0, 30.4], [22.85, 32.6], [22.7, 34.6], [22.4, 36.4]] },
  { name: 'the San Juan', city: 'teotihuacan', pts: [[7.0, 29.0], [10.2, 30.4], [10.85, 33.4], [10.95, 35.6], [11.2, 37.9]] },
].map((R) => { const [sx, sz] = SHIFT(R.land); return { ...R, sx, sz, pts: R.pts.map(([x, z]) => [x + sx, z + sz]) }; }).map((R) => ({ w: 0.07, valley: 0.18, ...R, box: [Math.min(...R.pts.map((p) => p[0])) - 0.4, Math.min(...R.pts.map((p) => p[1])) - 0.4, Math.max(...R.pts.map((p) => p[0])) + 0.4, Math.max(...R.pts.map((p) => p[1])) + 0.4] }));
/// How far (km) the nearest of these rivers is, with the bank's wobble, and which; 99 if none is near (or a player
/// had built there before it came).
function cityRiver(x, z) {
  let best = 99, at = null;
  for (const R of CITY_RIVERS) {
    const b = R.box;
    if (x < b[0] || x > b[2] || z < b[1] || z > b[3]) continue;
    const dd = lineDist(x, z, R.pts)[0] + fbm(x - R.sx, z - R.sz, 2, 2, 307) * R.w * 0.6;
    if (dd < best) { best = dd; at = R; }
  }
  if (!at) return [99, null, 0];
  const k3 = KEEP3.at(x * KM, z * KM);
  return k3 > 0.999 ? [99, null, 0] : [best, at, k3];
}
/// How much a point is part of a join between two lands (0 … 1): fully within 6 km of the line, fading out by 12 km,
/// and fading at the line's ends so the coast round the outside meets it cleanly.
function joinAt(x, z) {
  let f = 0;
  for (const [x0, z0, x1, z1] of JOINS) {
    const along = x0 === x1 ? [z, z0, z1] : [x, x0, x1], across = x0 === x1 ? Math.abs(x - x0) : Math.abs(z - z0);
    if (across > JOIN_W) continue;
    f = Math.max(f, smooth(JOIN_W, 6, across) * smooth(along[1] + 0.5, along[1] + 3.5, along[0]) * smooth(along[2] - 0.5, along[2] - 3.5, along[0]));
  }
  return f;
}
/// The coast as it was before test 51 at (x, z) km in the old layout: [how much land (0 sea … 1 land), how far inland].
function oldCoast(x, z, rects = LANDS, neck = true) {
  let inside = -1e9; for (const r of rects) inside = Math.max(inside, sdRect(r, x, z));
  // (big bays and headlands as well as small ones, so no land looks like the square it was drawn in)
  const wander = Math.max(0, fbm(x, z, 0.05, 3, 229)) * 5 + (fbm(x, z, 0.12, 3, 223) * 0.5 + 0.5) * 3.2 + (fbm(x, z, 0.7, 2, 227) * 0.5 + 0.5) * 0.8;
  let coast = smooth(0.3, SHORE, inside - wander);
  // (December 21) Along the neck of land from Yucatán into Europe the coast kept back, so the land joined up.
  if (neck) { const [bd] = lineDist(x, z, NECK); if (bd < 2.6) coast = Math.max(coast, smooth(2.6, 1.4, bd)); }
  return [coast, inside - wander];
}
function sampleWorld(x, z) {
  // How far inside the land the point is (any land), with a wandering edge, decides where the coast is.
  // (test 52) The row of lands has the coast it always had; Egypt has the coast it had at its old place. Where two lands
  // meet, there is no coast at all (`join`).
  const [ex, ez] = MOVED.egypt, inE = x > 36.4 && x < 82.4 && z > 36.5, inN = z < 43;
  const cN = inN ? oldCoast(x, z, ROW_LANDS) : null, cE = inE ? oldCoast(x - ex, z - ez, EGY_LANDS, false) : null;
  const join = joinAt(x, z);
  let coast = Math.max(cN ? cN[0] : 0, cE ? cE[0] : 0, join);
  const inlandN = Math.max(cN ? cN[1] : -99, join * 4), inlandE = Math.max(cE ? cE[1] : -99, join * 4), inland = Math.max(inlandN, inlandE);
  // (December 19: out in the open ocean the floor falls away to deep water, nearly down to the bedrock: up to 58 m)
  if (coast <= 0) return { x, z, e: -35 - 23 * smooth(0.5, 6, -inland), sea: true, wob: 0, river: 99, snow: 0, land: -10, cenote: false, city: null, biome: BIOME.sea };
  // Each land near here, weighted by how far inside its own part of the world the point is (they blend at seams).
  const jig = fbm(x, z, 0.25, 3, 211) * 1.2;   // (so a seam never runs straight)
  const got = [];
  let W = 0;
  for (let i = 0; i < OWN.length; i++) {
    const w = smooth(-SEAM, SEAM, sdOwn(i, x, z) + jig);
    if (w < 0.002) continue;
    const [id] = OWN[i], q = partOf(id);
    got.push({ w, id, c: sample(MAPS[id], x - q[1], z - q[2]) }); W += w;
  }
  // (test 52) Near where two lands meet, any sea of either one's own map rises to be land, so they join along the whole edge.
  if (join > 0) for (const g of got) if (g.c.e < 0.8) { const f = join; g.c = { ...g.c, e: lerp(g.c.e, 3, f), sea: false, land: Math.max(g.c.land, f * 2), lifted: f }; }
  if (!got.length) return { x, z, e: -35, sea: true, wob: 0, river: 99, snow: 0, land: -10, cenote: false, city: null, biome: BIOME.sea };
  got.sort((a, b) => (b.c.e >= 0.8) - (a.c.e >= 0.8) || b.w - a.w);
  const top = got[0].c, c = { ...top };
  c.e = got.reduce((s, g) => s + g.c.e * g.w, 0) / W;
  c.river = Math.min(...got.filter((g) => g.w / W > 0.3).map((g) => g.c.river));
  c.wob = got.reduce((s, g) => s + g.c.wob * g.w, 0) / W;
  const [rd, rv, k3] = cityRiver(x, z), rdk = rd + k3 * 99;   // (a river beside a city: as far as the drama knows, it's only there where nobody had built)
  // December 21: more dramatic ground (see `drama`), blended across the seams like everything else.
  if (!c.sea && c.e > 0.5) { let dd = 0; for (const g of got) dd += drama(x, z, g.id, rdk < g.c.river ? { ...g.c, river: rdk } : g.c, g.id === 'egypt' ? inlandE : inlandN, SHIFT(g.id)) * g.w; c.e += dd / W; }
  // (test 44) And no flat plains any more.
  if (!c.sea && c.e > 0.5) { const rv2 = Math.min(c.river, rdk); let rr = 0; for (const g of got) rr += rolling(x, z, c, g.id === 'egypt' ? inlandE : inlandN, rv2, SHIFT(g.id)) * (ROLL[g.id] ?? 1) * g.w; c.e += rr / W; }
  // A city keeps its own ground, whichever land it stands nearest the edge of.
  const city = got.find((g) => g.c.city);
  if (city) { c.city = city.c.city; c.e = city.c.e; }
  // (test 43) The river beside the city cuts its bed and valley like any other river (never inside the city itself).
  if (rv && !c.city && rd < rv.w + rv.valley) {
    const was = c.e, bed = rd < rv.w ? -2.5 - (1 - rd / rv.w) * 2 : 1.5;
    let e = lerp(Math.min(was, bed), was, smooth(rv.w * 0.6, rv.w + rv.valley, rd) * (rd < rv.w ? 0 : 1));
    if (rd >= rv.w && was > 1.2) e = Math.max(e, 1.2);
    c.e = lerp(e, was, k3);
  }
  if (rv && k3 < 0.5 && rd < c.river) {
    c.river = rd;
    // Farmland along its banks, where the land was dry.
    if (rd < 0.45 + c.wob * 0.15 && (c.biome === BIOME.desert || c.biome === BIOME.scrub || c.biome === BIOME.steppe || c.biome === BIOME.savanna)) c.biome = BIOME.fields;
  }
  c.e = lerp(-30, c.e, coast);
  if (c.lifted && c.e > 0.8 && c.biome === BIOME.sea) { const id = got[0].id, q = partOf(id); c.biome = MAPS[id].climate({ ...c, x: x - q[1], z: z - q[2], sea: false }); }
  if (c.e >= 0 && c.e < 0.8 && coast < 1) c.biome = BIOME.beach;
  c.sea = c.e < 0;
  if (c.sea) { c.biome = BIOME.sea; c.city = null; }
  c.x = x; c.z = z;
  if (c.city) c.city = WORLD_CITY.get(c.city.id);
  return c;
}

// ---------- dramatic ground (December 21) ----------
// On top of each land's plains, hills and mountain ranges: big rolling hills, knife-edge ridges, mountains half as high
// again, and in some lands mesas cut into steps (the deserts of Egypt and western Asia) or steep towers of limestone
// (southern China, like Guilin, and the hills of the Maya lowlands). None of it reaches the cities, the rivers, the
// lakes, the cenotes or the coast; and nowhere near where a player had built before it came (`setKeep`).
const DRAMA = {
  mediterranean: { hills: 55, ridge: 40, crag: 14, mtn: 0.5 },
  asia: { hills: 62, ridge: 50, crag: 16, mtn: 0.45, terrace: (x, z) => smooth(12.5, 9.5, x) * smooth(28, 24, z), karst: (x, z) => smooth(19, 22, x) * smooth(23, 27, z) * smooth(36, 33, x), karstH: 115 },
  egypt: { hills: 10, ridge: 12, crag: 4, mtn: 0.5, terrace: (x, z, c) => smooth(1.2, 3.5, c.river) * smooth(1, 3, z), mesa: 40 },
  yucatan: { hills: 22, ridge: 14, crag: 6, mtn: 0.5, karst: (x, z) => smooth(16, 20, z) * smooth(30, 26, z) * (0.15 + 0.85 * smooth(-0.05, 0.12, fbm(x, z, 0.12, 2, 77))), karstH: 42 },
};
/// Steep-sided limestone towers, scattered on a jittered grid (Guilin's karst hills): their height here.
function karst(x, z, s) {
  const C = 0.33, i0 = Math.floor(x / C), j0 = Math.floor(z / C);
  let h = 0;
  for (let j = j0 - 1; j <= j0 + 1; j++) for (let i = i0 - 1; i <= i0 + 1; i++) {
    if (hash2(i, j, s + 121) > 0.5) continue;
    const cx = (i + 0.2 + 0.6 * hash2(i, j, s + 122)) * C, cz = (j + 0.2 + 0.6 * hash2(i, j, s + 123)) * C;
    const r = 0.04 + 0.06 * hash2(i, j, s + 124), d = Math.hypot(x - cx, z - cz) + fbm(x, z, 9, 2, s + 125) * 0.012;
    if (d < r) h = Math.max(h, (0.5 + 0.5 * hash2(i, j, s + 126)) * (1 - Math.pow(smooth(r * 0.55, r, d), 1.5)));
  }
  return h;
}
/// How much higher the ground is at (x, z) km in the world, for land `id` whose own sample there is `c`.
function drama(x, z, id, c, inland, sh = [0, 0]) {
  const D = DRAMA[id];
  if (!D || c.cenote || c.city) return 0;
  let fade = smooth(0.3, 2.2, inland) * smooth(0.2, 1.4, c.land) * smooth(0.3, 1.3, c.river);
  for (const C of MAPS.world.cities) { const d = Math.hypot(x - C.x, z - C.z); if (d < C.r + 2.2) fade *= smooth(C.r + 0.6, C.r + 2, d); }
  if (fade < 0.001) return 0;
  const keep = keepAt(x * KM, z * KM);
  if (keep > 0.999) return 0;
  const q = partOf(id), lx = x - q[1], lz = z - q[2], s = MAPS[id].seed, nx = x - sh[0], nz = z - sh[1];   // (noise where the land was drawn)
  let d = Math.pow(fbm(nx, nz, 0.16, 4, s + 101) * 0.5 + 0.5, 1.7) * D.hills;                                  // big rolling hills
  d += Math.pow(1 - Math.abs(noise(nx * 0.42, nz * 0.42, s + 103)), 5) * (fbm(nx, nz, 0.09, 2, s + 105) * 0.5 + 0.5) * D.ridge;   // ridges
  d += Math.abs(fbm(nx, nz, 0.9, 3, s + 109)) * (D.crag || 0);                                                 // crags and gullies
  d += (c.mtn || 0) * D.mtn;                                                                                  // taller mountains
  const tw = D.terrace ? D.terrace(lx, lz, c) : 0;
  if (tw > 0.001) {
    d += smooth(0.04, 0.16, fbm(nx, nz, 0.32, 3, s + 107)) * (D.mesa || 30) * tw;                              // flat-topped mesas
    const e1 = c.e + d, st = 9, t = e1 / st, f = t - Math.floor(t);
    d += ((Math.floor(t) + smooth(0.7, 1, f)) * st - e1) * tw;                                               // cut into steps
  }
  const kw = D.karst ? D.karst(lx, lz) : 0;
  if (kw > 0.001) d += karst(nx, nz, s) * kw * D.karstH;
  let e = c.e + d * fade * (1 - keep);
  if (e > 760) e = 760 + 220 * (1 - Math.exp(-(e - 760) / 220));   // (the very highest peaks squeezed in under the sky)
  return e - c.e;
}
// The ground players had already built on when the ground changed keeps its old shape: the game hands over the 64 m
// squares with anything built in them (saved with the world), and the new ground blends in over the next 200 m or so.
// (Test 43) A second list for the rivers that came beside the cities: the squares built on before they came. The two
// lists are kept apart, because ground built on after test 36 already has its dramatic shape.
const KC = 64;
function keeper() {
  let G = null, list = [], near = null;
  const memo = new Map();
  const corner = (ci, cj) => {
    const k = ci * 1e6 + cj;
    let w = memo.get(k);
    if (w !== undefined) return w;
    let best = 1e9;
    for (let dj = -5; dj < 5; dj++) for (let di = -5; di < 5; di++) if (G.has((ci + di) * 1e6 + cj + dj)) best = Math.min(best, Math.hypot((di + 0.5) * KC, (dj + 0.5) * KC));
    w = 1 - smooth(100, 300, best);
    memo.set(k, w);
    return w;
  };
  return {
    set(cells) {
      list = Array.isArray(cells) ? cells : [];
      G = list.length ? new Set(list.map(([i, j]) => i * 1e6 + j)) : null;
      near = G ? new Set() : null;
      if (G) for (const [i, j] of list) for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) near.add((Math.floor(i / 8) + di) * 1e6 + Math.floor(j / 8) + dj);
      memo.clear();
    },
    cells: () => list,
    at(bx, bz) {
      if (!G) return 0;
      const fx = bx / KC, fz = bz / KC, i = Math.floor(fx), j = Math.floor(fz);
      if (!near.has(Math.floor(i / 8) * 1e6 + Math.floor(j / 8))) return 0;
      const tx = fx - i, tz = fz - j;
      return (corner(i, j) * (1 - tx) + corner(i + 1, j) * tx) * (1 - tz) + (corner(i, j + 1) * (1 - tx) + corner(i + 1, j + 1) * tx) * tz;
    },
  };
}
const KEEP2 = keeper(), KEEP3 = keeper(), KEEP4 = keeper(), KEEP5 = keeper();   // (KEEP4: the rolling ground of test 44; KEEP5: no village where anybody had built before test 51)
export function setKeep(cells, cells3, cells4, cells5) { KEEP2.set(cells); KEEP3.set(cells3); KEEP4.set(cells4); KEEP5.set(cells5 || []); VILLAGES.clear(); ALL_V = null; }
export const keepCells = () => KEEP2.cells();
export const keepCells3 = () => KEEP3.cells();
export const keepCells4 = () => KEEP4.cells();
export const keepCells5 = () => KEEP5.cells();
// ---------- rolling ground (test 44) ----------
// The plains between the hills were still flat as a table, and so was the land for a kilometre or two round every city,
// river and coast. Now everywhere rolls: long low swells, smaller humps and dips, and here and there a steeper knoll,
// coming right up to the rivers' banks, the shores and a few hundred metres from the city walls. Never inside a city,
// never in a river, lake or cenote, and not where anybody had built before it came (`KEEP4`, and `KEEP2`).
const ROLL = { mediterranean: 1, asia: 1, egypt: 0.55, yucatan: 0.8 };
function rolling(x, z, c, inland, river, sh = [0, 0]) {
  if (c.cenote || c.city) return 0;
  let fade = smooth(0.12, 0.9, inland) * smooth(0.1, 0.6, c.land) * smooth(0.32, 0.8, river);
  for (const C of MAPS.world.cities) { const d = Math.hypot(x - C.x, z - C.z); if (d < C.r + 1.4) fade *= smooth(C.r + 0.3, C.r + 1.3, d); }
  if (fade < 0.001) return 0;
  const k2 = KEEP2.at(x * KM, z * KM), k4 = KEEP4.at(x * KM, z * KM);
  if (k2 > 0.999 || k4 > 0.999) return 0;
  const nx = x - sh[0], nz = z - sh[1];   // (the noise as it was where the land was drawn: its hills moved with it)
  const swell = (fbm(nx, nz, 0.55, 4, 401) * 0.5 + 0.5) * 14;                 // long low swells
  const hump = fbm(nx, nz, 2.4, 3, 403) * 5 + fbm(nx, nz, 6.5, 2, 407) * 2.2;   // humps and dips, big and small
  const knoll = Math.pow(smooth(0.25, 0.75, fbm(nx, nz, 0.9, 3, 405) * 0.5 + 0.5), 2) * 16;   // the odd steeper knoll
  return (swell + hump + knoll) * fade * (1 - k2) * (1 - k4);
}
const keepAt = (bx, bz) => KEEP2.at(bx, bz);

// ---------- the land at one spot ----------
/// Everything about the land at (x, z) km: e (metres above the sea), whether it's sea, the biome, and the nearest
/// river and city. Pure and repeatable.
export function sample(map, x, z) {
  if (map.parts) return sampleWorld(x, z);
  const s = map.seed;
  const wob = fbm(x, z, 0.35, 3, s + 5);                           // a slow wobble that breaks up edges
  // How far inland (km): positive on land.
  const wx = x + fbm(x, z, 0.5, 3, s + 1) * 0.6, wz = z + fbm(x, z, 0.5, 3, s + 2) * 0.6;
  let land = -1e9;
  for (const L of map.land) land = Math.max(land, -(L.poly ? polyDist(wx, wz, L.poly) : ellipseDist(wx, wz, ...L.e)));
  for (const S of map.seas) land = Math.min(land, S.poly ? polyDist(wx, wz, S.poly) : ellipseDist(wx, wz, ...S.e));
  for (const L of map.lakes) land = Math.min(land, ellipseDist(wx, wz, ...L.e));
  // The land itself: a shore, then plains rising to the map's plateau, with hills.
  let e;
  if (land < 0) e = Math.max(-40, land * 25 - 1.5);
  else {
    const inland = smooth(0, 3, land);
    e = 1 + land * 4 * (1 - inland) + inland * (4 + map.plateau * smooth(0.5, 1, fbm(x, z, 0.08, 2, s + 3) * 0.5 + 0.5));
    e += map.ruggedness * inland * (fbm(x, z, 0.45, 5, s + 4) * 0.5 + 0.5);
  }
  // Mountains.
  let snow = 0, mtn = 0;
  for (const R of map.ranges) {
    const [d] = lineDist(x, z, R.pts);
    if (d < R.r) {
      // Sharp ridges and separate peaks (a ridged noise, squared), rising out of rounded foothills.
      const k = Math.pow(1 - d / R.r, 1.1);
      let ridge = 0, amp = 1, f = 0.7, tot = 0;
      for (let o = 0; o < 5; o++) { const r = 1 - Math.abs(noise(x * f, z * f, s + 9 + o * 13)); ridge += r * r * amp; tot += amp; amp *= 0.5; f *= 2.1; }
      ridge /= tot;
      const peaks = Math.pow(ridge, 2.2);
      const add = R.h * k * (0.18 + 0.82 * peaks * (0.55 + 0.45 * k)) * (land > 0 ? smooth(0, 1.5, land) : 0);
      if (add > 0 && R.snow) snow = R.snow;
      e += add; mtn += add;
    }
  }
  // Rivers cut down to the sea, with a valley either side.
  let river = 99;
  for (const R of map.rivers) {
    const [d] = lineDist(x, z, R.pts);
    const dd = d + fbm(x, z, 2, 2, s + 7) * R.w * 0.6;
    river = Math.min(river, dd);
    if (land > -0.5 && dd < R.w + R.valley) {
      const bed = dd < R.w ? -2.5 - (1 - dd / R.w) * 2 : 1.5;
      e = lerp(Math.min(e, bed), e, smooth(R.w * 0.6, R.w + R.valley, dd) * (dd < R.w ? 0 : 1));
      if (dd >= R.w) e = Math.max(e, 1.2);
    }
  }
  // Cenotes: round wells in the limestone, open to water.
  let cenote = false;
  if (map.cenotes && land > 2) {
    const cx = Math.floor(x / 1.7), cz = Math.floor(z / 1.7);
    if (hash2(cx, cz, s + 31) < 0.55) {
      const px = (cx + 0.2 + 0.6 * hash2(cx, cz, s + 32)) * 1.7, pz = (cz + 0.2 + 0.6 * hash2(cx, cz, s + 33)) * 1.7;
      const r = 0.018 + 0.02 * hash2(cx, cz, s + 34), d = Math.hypot(x - px, z - pz);
      if (d < r) { e = -6; cenote = true; }
    }
  }
  // Cities sit on level ground.
  let city = null;
  for (const C of map.cities) {
    const d = Math.hypot(x - C.x, z - C.z);
    if (d < C.r + 0.5) {
      const k = smooth(C.r + 0.5, C.r, d);
      if (river > 0.25 || C.id === 'thebes' || C.id === 'rome') e = lerp(e, Math.max(C.e, river < 0.3 ? e : C.e), k);
      if (d < C.r) city = C;
    }
  }
  const sea = e < 0;
  const c = { x, z, e, sea, wob, river, snow, land, cenote, city, mtn };
  c.biome = cenote ? BIOME.jungle : map.climate(c);
  // Great forests: patches of open country grown over with woods (not in Egypt, where nothing grows past the river).
  if (map.id !== 'egypt' && !city && river > 0.6 && (c.biome === BIOME.fields || c.biome === BIOME.scrub || c.biome === BIOME.steppe || c.biome === BIOME.savanna)) {
    const f = fbm(x, z, 0.28, 3, s + 60);
    if (f > 0.2) c.biome = map.id === 'yucatan' || (map.id === 'asia' && z > 27) ? BIOME.jungle : (map.id === 'asia' && x > 18 && f > 0.35) ? BIOME.bamboo : BIOME.forest;
  }
  return c;
}

// ---------- what the ground is made of ----------
// For each biome: the top block, the few blocks under it, and the rock below.
const T = { grass: 1, dirt: 2, stone: 3, sand: 4, gravel: 5, snow: 6, clay: 14, sandstone: 21, limestone: 52, mountainSoil: 122, snowyGrass: 26, granite: 61, farmland: 51, rammedEarth: 104 };
const GROUND = {
  [BIOME.sea]: [T.sand, T.sand, T.stone], [BIOME.beach]: [T.sand, T.sand, T.sandstone], [BIOME.desert]: [T.sand, T.sand, T.sandstone],
  [BIOME.fields]: [T.grass, T.dirt, T.stone], [BIOME.forest]: [T.grass, T.dirt, T.stone], [BIOME.jungle]: [T.grass, T.dirt, T.limestone],
  [BIOME.rock]: [T.stone, T.stone, T.stone], [BIOME.snow]: [T.snow, T.stone, T.granite], [BIOME.scrub]: [T.grass, T.dirt, T.limestone],
  [BIOME.steppe]: [T.grass, T.dirt, T.stone], [BIOME.bamboo]: [T.grass, T.dirt, T.stone], [BIOME.delta]: [T.grass, T.clay, T.stone],
  [BIOME.oasis]: [T.grass, T.sand, T.sandstone], [BIOME.alpine]: [T.mountainSoil, T.stone, T.granite], [BIOME.mangrove]: [T.dirt, T.clay, T.limestone],
  [BIOME.savanna]: [T.grass, T.dirt, T.stone],
};
// What grows: [chance per column, kinds…]. A kind is a tree (log, leaves, shape) or a small plant id.
const P = { tallGrass: 30, poppy: 31, dandelion: 32, deadBush: 33, cactus: 13, papyrus: 138, bamboo: 137, ...B2 };
export const TREE = {
  oak: [7, 8, 'round'], birch: [9, 10, 'round'], spruce: [11, 12, 'cone'], palm: [24, 25, 'palm'], jungle: [124, 125, 'tall'],
  cherry: [126, 127, 'round'], ginkgo: [128, 129, 'round'], acacia: [130, 131, 'flat'], fig: [132, 133, 'round'], olive: [132, 133, 'low'],
  mangrove: [B2.mangroveLog, B2.mangroveLeaves, 'round'],   // (no ironwood trees any more: December 13)
};
const G = P.tallGrass, S = P.shortGrass;
const GROWS = {
  [BIOME.fields]: { trees: 0.0012, kinds: ['oak'], plants: 0.16, small: [G, G, G, S, S, S, G, P.poppy, P.dandelion, P.goldenrod, P.rose, P.bush] },
  [BIOME.forest]: { trees: 0.012, kinds: ['oak', 'oak', 'birch', 'spruce'], plants: 0.14, small: [G, G, S, S, P.poppy, P.bush, P.blueberryBush, P.mushroomPlant, P.mushroomPlant] },
  // (Orchids and bromeliads don't grow on the ground: they perch on the trees' branches, in growTree.)
  [BIOME.jungle]: { trees: 0.02, kinds: ['jungle', 'jungle', 'fig', 'palm'], plants: 0.32, small: [G, G, P.bush, P.heliconia, P.bananaPlant, P.bananaPlant, P.pineapplePlant, P.bamboo, P.mushroomPlant] },
  // (December 19: flat stones, slabs half a block high, lie about in rocky and dry country)
  [BIOME.scrub]: { trees: 0.003, kinds: ['olive', 'olive', 'fig', 'spruce'], plants: 0.14, small: [G, S, P.deadBush, P.poppy, P.rose, P.thornBush, P.saffronCrocus, P.grapeVine, P.spicePlant, B2.stoneSlab, B2.cobbleSlab] },
  [BIOME.steppe]: { trees: 0.0004, kinds: ['acacia'], plants: 0.22, small: [G, G, S, S, P.deadBush, P.thornBush, P.goldenrod, B2.stoneSlab] },
  [BIOME.savanna]: { trees: 0.0015, kinds: ['acacia', 'acacia', 'fig'], plants: 0.2, small: [G, S, P.thornBush, P.bush] },
  [BIOME.bamboo]: { trees: 0.004, kinds: ['cherry', 'ginkgo'], plants: 0.14, small: [P.bamboo, P.bamboo, P.bamboo, G, P.bananaPlant, P.pineapplePlant, P.teaBush, P.indigoBush, P.spicePlant] },
  [BIOME.delta]: { trees: 0.002, kinds: ['palm'], plants: 0.26, small: [G, P.papyrus, P.papyrus, P.whiteLotus, P.blueLotus, P.pinkLotus] },
  [BIOME.oasis]: { trees: 0.02, kinds: ['palm'], plants: 0.1, small: [G, P.bush] },
  [BIOME.desert]: { trees: 0, kinds: [], plants: 0.003, small: [P.deadBush, P.cactus, P.thornBush, B2.sandstoneSlab] },
  [BIOME.alpine]: { trees: 0.006, kinds: ['spruce'], plants: 0.08, small: [S, S, P.blueberryBush, B2.stoneSlab, B2.graniteSlab] },
  [BIOME.mangrove]: { trees: 0.012, kinds: ['mangrove', 'mangrove', 'jungle'], plants: 0.05, small: [G, P.bush] },
  [BIOME.beach]: { trees: 0.0008, kinds: ['palm'], plants: 0, small: [] },
};

/// Height of the ground (the first air above it) and the column's biome, in blocks, at block (bx, bz).
export function column(map, bx, bz) {
  const c = sample(map, bx / KM, bz / KM);
  const y = SL + Math.round(c.e * BPM);
  return { y: Math.max(4, Math.min(H - 8, y)), c };
}

// ---------- the villages (test 51) ----------
// Little farming villages between the cities (villages.js): one at most in each 6 km square of the world, on fairly
// level dry ground, well away from the cities, from the hidden places and from anywhere a player had built before
// they came (`KEEP5`, and the older lists).
const VILLAGES = new Map();
let ALL_V = null;
const vLook = (x, z) => { const c = sample(MAPS.world, x / KM, z / KM); return { ...c, land: landAt(x / KM, z / KM), biomeName: BIOME_NAME[c.biome] }; };
const sLook = (hx, hz) => { const c = sample(MAPS.world, hx / HK, hz / HK); return { ...c, gy: SL * HPB + Math.round(c.e * 2), biomeName: BIOME_NAME[c.biome], nearCity: MAPS.world.cities.some((C) => Math.hypot(C.x - c.x, C.z - c.z) < C.r + 0.5) }; };
function villageOK(x, z) {
  for (const C of MAPS.world.cities) if (Math.hypot(C.x * KM - x, C.z * KM - z) < (C.r + 2.5) * KM) return false;
  for (const [dx, dz] of [[0, 0], [60, 0], [-60, 0], [0, 60], [0, -60]]) for (const K of [KEEP2, KEEP3, KEEP4, KEEP5]) if (K.at(x + dx, z + dz) > 0) return false;
  // (no hidden place within 150 m: the hidden places are worked out in half-metre blocks)
  const hx = x * HPB, hz = z * HPB;
  for (let j = Math.floor((hz - 600) / CELL); j <= Math.floor((hz + 600) / CELL); j++) for (let i = Math.floor((hx - 600) / CELL); i <= Math.floor((hx + 600) / CELL); i++) {
    const st = siteIn(MAPS.world, i, j, sLook);
    if (st && Math.hypot(st.x - hx, st.z - hz) < 300 + st.r) return false;
  }
  return true;
}
/// The village in world cell (i, j), if any (with `gy`, the first air above its ground, in blocks).
export function villageAt(i, j) {
  const k = i * 1000 + j;
  if (VILLAGES.has(k)) return VILLAGES.get(k);
  const V = villageIn(i, j, vLook, villageOK);
  if (V) V.gy = SL + Math.round(V.e * BPM);
  VILLAGES.set(k, V);
  return V;
}
/// Every village in the world, each with its name (worked out once; the same on every computer).
export function allVillages() {
  if (ALL_V) return ALL_V;
  const out = [], n = MAPS.world.size * KM;
  for (let j = 0; j * VCELL < n; j++) for (let i = 0; i * VCELL < n; i++) { const V = villageAt(i, j); if (V) out.push(V); }
  const used = {};
  for (const V of out) {
    const L = VILLAGE_NAMES[V.land] || VILLAGE_NAMES.mediterranean, k = (used[V.land] = (used[V.land] || 0) + 1) - 1;
    // (the names in an order of their own, so neighbours don't run alphabetically)
    const order = L.map((nm, q) => [nm, Math.sin(q * 12.9898 + 4.1) * 43758.5453 % 1]).sort((a, b) => a[1] - b[1]).map((q) => q[0]);
    V.name = order[k % order.length] + (k >= order.length ? ' ' + ['II', 'III', 'IV'][Math.floor(k / order.length) - 1] : '');
  }
  ALL_V = out;
  return out;
}
/// The villages reaching into the box [x0, z0]–[x1, z1] (blocks).
function villagesNear(x0, z0, x1, z1) {
  const out = [], m = VR + 12;
  for (let j = Math.floor((z0 - m) / VCELL); j <= Math.floor((z1 + m) / VCELL); j++) for (let i = Math.floor((x0 - m) / VCELL); i <= Math.floor((x1 + m) / VCELL); i++) {
    const V = villageAt(i, j);
    if (V && V.x + m >= x0 && V.x - m <= x1 && V.z + m >= z0 && V.z - m <= z1) out.push(V);
  }
  return out;
}

// ---------- building a chunk ----------
/// The blocks of one chunk, as a Uint16Array of CS × CS × H laid out (y * CS + z) * CS + x, plus its columns' heights
/// and biomes. Trees near the edge are drawn from both sides, so they cross chunk borders cleanly.
export function genChunk(map, cx, cz) {
  const x0 = cx * CS, z0 = cz * CS, s = map.seed;
  // (test 52) Egypt's columns are worked out with the numbers of the place it was drawn, so its trees, plants, ores
  // and bumps are where they were before it moved (and anything built among them still fits).
  const [EX, EZ] = MOVED.egypt.map((v) => Math.round(v * KM)), inEg = (bx, bz) => map.parts && bz >= 39750 && bx >= 39400 && bx < 79400;
  const ux = (bx, bz) => (inEg(bx, bz) ? bx - EX : bx), uz = (bx, bz) => (inEg(bx, bz) ? bz - EZ : bz);
  const cxh = inEg(x0, z0) ? cx - EX / CS : cx, czh = inEg(x0, z0) ? cz - EZ / CS : cz;
  // (the blocks are made once the heights are known: only as tall as this chunk needs)
  let cells = null, HC = 0;
  const tops = new Int16Array(CS * CS), bio = new Uint8Array(CS * CS);
  const put = (x, y, z, b) => { if (x >= 0 && z >= 0 && x < CS && z < CS && y >= 0 && y < HC) cells[(y * CS + z) * CS + x] = b; };
  const putSoft = (x, y, z, b) => { if (x >= 0 && z >= 0 && x < CS && z < CS && y > 0 && y < HC && cells[(y * CS + z) * CS + x] === 0) cells[(y * CS + z) * CS + x] = b; };
  // Columns, a little wider than the chunk so trees reaching in from outside know where they stand.
  const PADW = 12, W = CS + PADW * 2, colY = new Int16Array(W * W), colB = new Uint8Array(W * W), colWet = new Uint8Array(W * W), colRiv = new Float32Array(W * W);
  // The land is sampled every 2 m and smoothed between, which is plenty for ground and much faster.
  const STEP = Math.max(2, 2 * BPM), gx0 = Math.floor((x0 - PADW) / STEP) * STEP, gz0 = Math.floor((z0 - PADW) / STEP) * STEP;
  const GW = Math.ceil((x0 + CS + PADW - gx0) / STEP) + 1, grid = [];
  for (let j = 0; j < GW; j++) for (let i = 0; i < GW; i++) grid.push(sample(map, (gx0 + i * STEP) / KM, (gz0 + j * STEP) / KM));
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    const bx = x0 - PADW + i, bz = z0 - PADW + j, fx = (bx - gx0) / STEP, fz = (bz - gz0) / STEP;
    const ix = Math.floor(fx), iz = Math.floor(fz), tx = fx - ix, tz = fz - iz;
    const a = grid[iz * GW + ix], b = grid[iz * GW + ix + 1], c = grid[(iz + 1) * GW + ix], d = grid[(iz + 1) * GW + ix + 1];
    const e = (a.e * (1 - tx) + b.e * tx) * (1 - tz) + (c.e * (1 - tx) + d.e * tx) * tz;
    const near = tx < 0.5 ? (tz < 0.5 ? a : c) : (tz < 0.5 ? b : d);
    // Small bumps a block or two high so the ground isn't too smooth up close.
    const bump = (noise(ux(bx, bz) / (11 * BPM), uz(bx, bz) / (11 * BPM), s + 78) * 0.45 + noise(ux(bx, bz) / (30 * BPM), uz(bx, bz) / (30 * BPM), s + 79) * 0.6) * BPM;
    colY[j * W + i] = Math.max(5 * BPM, Math.min(H - 40, SL + Math.round(e * BPM + (e > 1 ? bump : 0))));
    colB[j * W + i] = near.biome;
    colWet[j * W + i] = near.cenote ? 1 : 0;
    colRiv[j * W + i] = near.river ?? 99;   // (how far to the nearest river, in km: for silt)
  }
  let maxCol = 0;
  for (let i = 0; i < W * W; i++) maxCol = Math.max(maxCol, colY[i]);
  HC = Math.min(H, maxCol + 50 * BPM);
  for (const C of map.cities) { const P = planQ(C); if (Math.hypot(x0 - P.cxq, z0 - P.czq) < P.Rq + 64) HC = Math.min(H, Math.max(HC, Math.ceil(P.gy / HPB) + 325 * BPM)); }
  // The hidden places near this chunk (ruins, caves, waterfalls, wrecks, Atlantis…): they may build up high too.
  const sites = [];
  const look = (hx, hz) => { const c = sample(map, hx / HK, hz / HK); return { ...c, gy: SL * HPB + Math.round(c.e * 2), biomeName: BIOME_NAME[c.biome], nearCity: map.cities.some((C) => Math.hypot(C.x - c.x, C.z - c.z) < C.r + 0.5) }; };
  { const h0 = Math.floor(x0 * HPB), h1 = Math.floor((x0 + CS) * HPB), k0 = Math.floor(z0 * HPB), k1 = Math.floor((z0 + CS) * HPB);
    for (let j = Math.floor((k0 - 430) / CELL); j <= Math.floor((k1 + 430) / CELL); j++) for (let i = Math.floor((h0 - 430) / CELL); i <= Math.floor((h1 + 430) / CELL); i++) {
      const st = siteIn(map, i, j, look);
      if (st && h1 >= st.x - st.r - 1 && h0 <= st.x + st.r + 1 && k1 >= st.z - st.r - 1 && k0 <= st.z + st.r + 1) sites.push(st);
    } }
  if (sites.length) HC = Math.min(H, HC + 55 * BPM);
  HC = Math.ceil(HC / 16) * 16;
  cells = new Uint16Array(CS * CS * HC);
  const oreLayer = []; for (let sy = 0; sy < H / 16; sy++) oreLayer.push(hash2(cxh * 31 + sy, czh * 17 - sy, s + 91) < 0.22);
  for (let z = 0; z < CS; z++) for (let x = 0; x < CS; x++) {
    const k = (z + PADW) * W + x + PADW, top = colY[k], biome = colB[k];
    // Steep ground is bare rock (cliffs and mountainsides), and snow only lies where it can.
    const slope = Math.max(Math.abs(colY[k + 2] - colY[k - 2]), Math.abs(colY[k + 2 * W] - colY[k - 2 * W]));
    const g = top > SL + 2 && slope > 7 ? (biome === BIOME.snow && slope < 12 ? [T.snow, T.stone, T.granite] : [T.stone, T.stone, biome === BIOME.snow || biome === BIOME.rock ? T.granite : T.stone]) : GROUND[biome] || GROUND[BIOME.fields];
    tops[z * CS + x] = top; bio[z * CS + x] = biome;
    const bx = x0 + x, bz = z0 + z;
    for (let y = 0; y < 4 * BPM; y++) put(x, y, z, 20);   // (the bottom 4 m are bedrock)
    for (let y = 4 * BPM; y < top; y++) {
      const depth = top - y;
      let b = depth === 1 ? g[0] : depth <= 2 * BPM ? g[1] : g[2];
      if (depth === 1 && top <= SL && g[0] === T.grass) b = biome === BIOME.delta ? T.clay : T.dirt;   // under water
      // Silt (December 19): the fine yellow mud rivers carry, laid down on the beds of deltas and rivers.
      if (depth <= 2 && top < SL && top > SL - 10 && (biome === BIOME.delta || colRiv[k] < 0.25) && (b === T.clay || b === T.dirt || b === T.sand || b === T.gravel) && hash2(ux(bx, bz), uz(bx, bz), s + 77) < 0.55) b = B2.silt;
      if (b === T.grass && top > SL && top <= SL + BPM && biome !== BIOME.delta) b = T.sand;            // a strip of beach
      // Ores, deeper is richer: in seams (only some 16-block layers of rock have any, so the rest stays plain).
      if (depth > 3 * BPM && oreLayer[y >> 4]) {
        const r = hash2(ux(bx, bz) * 7 + y, uz(bx, bz) * 13 - y, s + 90);
        if (r < 0.012) b = 15; else if (r < 0.018) b = 17; else if (r < 0.022 && y < SL - 5 * BPM) b = 18; else if (r < 0.023 && y < SL - 20 * BPM) b = 19;
        else if (r < 0.0245 && y < SL - 10 * BPM) b = 16; else if (r < 0.0248 && y < 15 * BPM) b = 151;
        else if (r < 0.0255 && y < SL - 8 * BPM) b = B2.silverOre; else if (r < 0.0262) b = B2.malachiteOre; else if (r < 0.0266 && y < SL - 15 * BPM) b = B2.lapisOre;
      }
      put(x, y, z, b);
    }
    if (top <= SL) {
      for (let y = top; y < SL; y++) put(x, y, z, 40);
      if (biome === BIOME.sea && top < SL - 3 * BPM && hash2(ux(bx, bz), uz(bx, bz), s + 61) < 0.06) {
        const r2 = hash2(ux(bx, bz), uz(bx, bz), s + 62);
        if (r2 < 0.4) put(x, top, z, 66);                                   // sea grass
        else if (r2 < 0.75) { const kh = 2 + Math.floor(hash2(ux(bx, bz), uz(bx, bz), s + 63) * Math.min(8, SL - top - 2)); for (let y = top; y < top + kh; y++) put(x, y, z, 65); }   // kelp, swaying up
        else if (top > SL - 14 * BPM) put(x, top, z, [67, 68, 69, 70, 71, B2.tubeCoralFan][Math.floor(hash2(ux(bx, bz), uz(bx, bz), s + 64) * 6)]);   // coral and sea fans in the shallows
      }
    }
    // Algae only ever grow under water (December 19): green algae in the shallows (the sea's edges, rivers and lakes),
    // red algae only on the floor of the deep ocean, more than 50 m down (red light is the last to reach that deep, so
    // the real red algae are the deepest-living seaweeds).
    if (top < SL - 1 && top > SL - 6 * BPM && hash2(ux(bx, bz), uz(bx, bz), s + 71) < (biome === BIOME.sea ? 0.025 : 0.05)) put(x, top, z, B2.greenAlgae);
    else if (top < SL - 50 && hash2(ux(bx, bz), uz(bx, bz), s + 71) < 0.06) put(x, top, z, B2.redAlgae);
    // Pools of natural tar (bitumen) that seep up in the deserts and dry steppes, the way they did in Mesopotamia.
    if (top > SL + 1 && (biome === BIOME.desert || biome === BIOME.steppe || biome === BIOME.scrub)) {
      const ci = ux(bx, bz) >> 5, cj = uz(bx, bz) >> 5;
      if (hash2(ci, cj, s + 73) < 0.05) {
        const px = (ci << 5) + 8 + Math.floor(hash2(ci, cj, s + 74) * 16), pz = (cj << 5) + 8 + Math.floor(hash2(ci, cj, s + 75) * 16);
        const d = Math.hypot(ux(bx, bz) - px, uz(bx, bz) - pz);
        if (d < 2.2 + hash2(ci, cj, s + 76) * 1.5) { put(x, top - 1, z, B2.naturalTar); if (d < 1.5) put(x, top - 2, z, B2.naturalTar); }
      }
    }
    // The snow line.
    if (biome === BIOME.snow && top > SL && slope <= 7) put(x, top - 1, z, T.snow);
  }
  // Which cities reach this chunk (with the padding, so no tree from outside grows into a street).
  const near = [];
  for (const C of map.cities) {
    const P = planQ(C), dx = Math.max(0, Math.abs(x0 + CS / 2 - P.cxq) - CS / 2 - PADW), dz = Math.max(0, Math.abs(z0 + CS / 2 - P.czq) - CS / 2 - PADW);
    if (Math.hypot(dx, dz) <= P.Rq + 16) near.push(P);
  }
  const inCity = (bx, bz) => near.some((P) => Math.hypot(bx - P.cxq, bz - P.czq) <= P.Rq + 16);
  const vill = map.parts ? villagesNear(x0 - PADW, z0 - PADW, x0 + CS + PADW, z0 + CS + PADW) : [];
  const inVillage = (bx, bz) => vill.some((V) => Math.hypot(bx - V.x, bz - V.z) <= VR + 5);
  // Plants and trees: anchored by hash at each column, including the padding, so neighbours agree.
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    const top = colY[j * W + i], biome = colB[j * W + i];
    if (top <= SL + 1) continue;
    if (near.length && inCity(x0 - PADW + i, z0 - PADW + j)) continue;
    if (vill.length && inVillage(x0 - PADW + i, z0 - PADW + j)) continue;
    const gr = GROWS[biome];
    if (!gr) continue;
    const bx = x0 - PADW + i, bz = z0 - PADW + j, lx = bx - x0, lz = bz - z0;
    const r = hash2(ux(bx, bz), uz(bx, bz), s + 40);
    if (r < gr.trees && i > 1 && j > 1 && i < W - 2 && j < W - 2) {
      const kind = TREE[gr.kinds[Math.floor(hash2(ux(bx, bz), uz(bx, bz), s + 41) * gr.kinds.length)]];
      growTree(put, putSoft, lx, top, lz, kind, hash2(ux(bx, bz), uz(bx, bz), s + 42));
    } else if (lx >= 0 && lz >= 0 && lx < CS && lz < CS && r > 0.5 && r < 0.5 + gr.plants * 0.5) {
      const p = gr.small[Math.floor(hash2(ux(bx, bz), uz(bx, bz), s + 43) * gr.small.length)];
      if (p === P.cactus || p === P.bamboo || p === P.papyrus) {
        const hgt = p === P.bamboo ? 5 + Math.floor(hash2(ux(bx, bz), uz(bx, bz), s + 44) * 6) : 1 + Math.floor(hash2(ux(bx, bz), uz(bx, bz), s + 44) * 2);
        for (let y = 0; y < hgt; y++) putSoft(lx, top + y, lz, p);
        if (p === P.bamboo) putSoft(lx, top + hgt, lz, B2.bambooSprig);   // a single cane, with its leafy tip (December 13)
      } else if (p === P.bananaPlant) {
        // A banana plant grows like bamboo: a trunk of three to five stems, its crown of leaves and fruit on top.
        const hgt = 3 + Math.floor(hash2(ux(bx, bz), uz(bx, bz), s + 44) * 3);
        for (let y = 0; y < hgt; y++) putSoft(lx, top + y, lz, B2.bananaStem);
        putSoft(lx, top + hgt, lz, p);
      } else putSoft(lx, top, lz, p);
    }
  }
  // The cities: each column inside one is cleared and built afresh (rivers running through are left alone).
  if (near.length) for (let z = 0; z < CS; z++) for (let x = 0; x < CS; x++) {
    const bx = x0 + x, bz = z0 + z;
    for (const P of near) {
      if (Math.hypot(bx - P.cxq, bz - P.czq) > P.Rq + 12) continue;
      if (tops[z * CS + x] <= SL && Math.hypot(bx - P.cxq, bz - P.czq) < P.Rq) break;   // the river
      const gyq = P.gy / HPB;
      for (let y = gyq - 3 * BPM; y < HC; y++) cells[(y * CS + z) * CS + x] = 0;
      for (let y = Math.max(1, tops[z * CS + x] - BPM); y < gyq - 2 * BPM; y++) cells[(y * CS + z) * CS + x] = 3;
      // (the city is planned in half-metre pieces: each of our blocks is made from the 2 × 2 × 2 in it)
      const g = shrinkColumn(cells, HC, x, z, (hx, hz, put) => cityColumn(P.draw.plan, hx - P.draw.sx, hz - P.draw.sz, put), bx, bz);
      if (g == null) { for (let y = gyq - 3 * BPM; y < gyq; y++) cells[(y * CS + z) * CS + x] = y === gyq - 1 ? 1 : 2; tops[z * CS + x] = gyq; }
      else tops[z * CS + x] = Math.ceil(g / HPB);
      bio[z * CS + x] = BIOME.fields;
      break;
    }
  }
  // The villages: the ground levelled round the well (blending into the land at the edge), then the village built on it.
  for (const V of vill) for (let z = 0; z < CS; z++) for (let x = 0; x < CS; x++) {
    const bx = x0 + x, bz = z0 + z, dx = bx - V.x, dz = bz - V.z, ti = z * CS + x, top = tops[ti];
    const g = villageGround(V, dx, dz, top);
    if (g == null) continue;
    const sandy = bio[ti] === BIOME.desert || bio[ti] === BIOME.beach;
    for (let y = Math.min(top, g) - 1; y < g - 1; y++) put(x, y, z, y < g - 4 ? T.stone : T.dirt);
    for (let y = g; y < Math.max(top, g) + (Math.hypot(dx, dz) < VR ? 30 : 0); y++) if (y < HC) cells[(y * CS + z) * CS + x] = 0;
    put(x, g - 1, z, sandy ? T.sand : T.grass);
    tops[ti] = g;
    villageColumn(V, dx, dz, g, (y, b) => put(x, y, z, b));
  }
  // The hidden places, built over the land (in half-metre pieces; under the sea, "air" is water).
  for (const st of sites) for (let z = 0; z < CS; z++) for (let x = 0; x < CS; x++) {
    const ti = z * CS + x, gh = tops[ti] * HPB;
    const g = shrinkColumn(cells, HC, x, z, (hx, hz, put) => siteColumn(st, hx, hz, gh, (y, b) => put(y, b === 0 && y < SL * HPB ? 40 : b)), x0 + x, z0 + z);
    if (g != null && g !== false) bio[ti] = bio[ti] || BIOME.fields;
  }
  return { cx, cz, cells, tops, bio };
}

// Small things that must not vanish when half-metre pieces are made into whole blocks: if one is in a block, the
// block is that (a ladder in a wall corner, a lamp on its post, a treasure chest).
const KEEP = new Uint8Array(1024);
for (const b of [30, 31, 32, 33, 34, 35, 46, 50, 56, 73, 162, 163, 45]) KEEP[b] = 1;
const hb = [], ht = [];
/// Builds one of our columns from the half-metre plan: `fill(hx, hz, put)` is called for each of the HPB × HPB
/// half-metre columns in it and puts pieces with put(hy, b). Each of our blocks becomes what most of its 8 pieces are
/// (any piece left alone counts as what was there before); a block with four or more pieces filled is solid. Returns
/// what `fill` returned for the first column (the ground height in half-metre steps, or null where nothing is built).
function shrinkColumn(cells, HC, x, z, fill, bx, bz) {
  const HH = HC * HPB, n = HPB * HPB;
  let lo = 1e9, hi = -1, ret;
  for (let q = 0; q < n; q++) {
    if (!hb[q] || hb[q].length < HH) { hb[q] = new Uint16Array(HH + 64); ht[q] = new Uint8Array(HH + 64); }
    const B = hb[q], T = ht[q];
    const r = fill(bx * HPB + (q % HPB), bz * HPB + Math.floor(q / HPB), (y, b) => { if (y > 0 && y < HH) { B[y] = b; T[y] = 1; if (y < lo) lo = y; if (y > hi) hi = y; } });
    if (q === 0) ret = r;
  }
  if (hi < 0) return ret;
  const cnt = new Uint16Array(1024);
  for (let Y = Math.floor(lo / HPB); Y <= Math.floor(hi / HPB); Y++) {
    const ci = (Y * CS + z) * CS + x, before = cells[ci];
    let any = false, keep = 0, solid = 0, best = 0, bestN = 0;
    for (let q = 0; q < n; q++) for (let d = 0; d < HPB; d++) {
      const y = Y * HPB + d;
      let b = before;
      if (ht[q][y]) { any = true; b = hb[q][y]; }
      if (KEEP[b]) keep = b;
      else if (b) { solid++; const c = ++cnt[b]; if (c > bestN) { bestN = c; best = b; } }
    }
    for (let q = 0; q < n; q++) for (let d = 0; d < HPB; d++) { const y = Y * HPB + d; cnt[ht[q][y] ? hb[q][y] : before] = 0; }
    if (any) cells[ci] = keep || (solid * 2 >= n * HPB ? best : 0);
  }
  for (let q = 0; q < n; q++) { hb[q].fill(0, lo, hi + 1); ht[q].fill(0, lo, hi + 1); }
  return ret;
}

/// A city's plan in half-metre blocks (as cities.js draws it), with its centre and reach in our blocks too.
const plansQ = new Map();
export function planQ(C) {
  let P = plansQ.get(C.id);
  if (!P) {
    P = cityPlan(C, HK, SL * HPB);
    P.gy -= P.gy % HPB;   // (the ground lies on a whole block)
    P.cxq = P.cx / HPB; P.czq = P.cz / HPB; P.Rq = P.R / HPB; plansQ.set(C.id, P);
    // (test 51, 52) A city of a land that moved is drawn with the numbers of its old place, so its gardens and fields
    // grow where they did.
    const [mx, mz] = SHIFT(C.land), sx = Math.round(mx * KM) * HPB, sz = Math.round(mz * KM) * HPB;
    P.draw = sx || sz ? { plan: { ...P, cx: P.cx - sx, cz: P.cz - sz }, sx, sz } : { plan: P, sx: 0, sz: 0 };
  }
  return P;
}

/// Packs a chunk into sections 16 blocks high: a section that is all one block is kept as that number, the rest as
/// 4096 bytes. Returns the chunk with `secs` (and the list of buffers, for sending it from a worker).
export function sectionize(c) {
  const secs = [], buffers = [], cells = c.cells, N = CS * CS * 16;
  let last = 0;
  for (let sy = 0; sy * N < cells.length; sy++) {
    const a = cells.subarray(sy * N, (sy + 1) * N), v = a[0];
    let same = true;
    for (let i = 1; i < N; i++) if (a[i] !== v) { same = false; break; }
    if (same) secs.push(v);
    else { const s = a.slice(); secs.push(s); buffers.push(s.buffer); }
    if (!same || v) last = sy + 1;
  }
  secs.length = last;
  return { cx: c.cx, cz: c.cz, secs, tops: c.tops, bio: c.bio, buffers };
}

/// A tree at life size: trunks 8–30 blocks (4–15 m) high, crowns to match.
// Trees (December 13): no taller than real trees of their kind grow (a forest giant tops out at 24 blocks), and the
// broad ones spread branches: a limb of wood angled up and out from the trunk, with its own clump of leaves at the end.
// In the jungle, orchids and bromeliads perch on the branches (they're epiphytes: they grow on trees, not in soil).
const TREE_MAX = { palm: 12, cone: 18, flat: 10, tall: 24, low: 7, round: 12 };
export function growTree(put, putSoft, x, y, z, [log, leaf, shape], r) {
  const disc = (cy, rad, b, ox = x, oz = z) => {
    for (let dz = -rad; dz <= rad; dz++) for (let dx = -rad; dx <= rad; dx++) {
      const d = dx * dx + dz * dz;
      if (d <= rad * rad + rad * 0.6 && !(d > (rad - 0.5) * (rad - 0.5) && hash2(ox + dx, oz + dz, cy) < 0.35)) putSoft(ox + dx, cy, oz + dz, b);
    }
  };
  const blob = (cx, cy, cz, rad) => { for (let dy = -1; dy <= 1; dy++) disc(cy + dy, Math.max(1, rad - Math.abs(dy)), leaf, cx, cz); };
  const jungly = leaf === 125 || leaf === 133;   // (jungle and fig trees carry orchids and bromeliads)
  // A branch: from the trunk at height `at`, `len` blocks out in direction `a`, rising as it goes.
  const branch = (at, a, len, rise = 0.6) => {
    let bx = x, bz = z, by = y + at;
    const dx = Math.cos(a), dz = Math.sin(a);
    for (let k = 1; k <= len; k++) { bx = x + Math.round(dx * k); bz = z + Math.round(dz * k); by = y + at + Math.round(k * rise); put(bx, by, bz, log); }
    // (the perching plant goes on before the leaves, so they don't fill its spot)
    const m = Math.max(1, Math.floor(len / 2));
    if (jungly && hash2(bx, bz, 611) < 0.75) putSoft(x + Math.round(dx * m), y + at + Math.round(m * rise) + 1, z + Math.round(dz * m), hash2(bx, bz, 612) < 0.5 ? B2.orchid : B2.bromeliad);
    blob(bx, by + 1, bz, 2);
  };
  const branches = (h, n, len) => {
    for (let k = 0; k < n; k++) {
      const a = (hash2(x, z, 600 + k) + k / n) * Math.PI * 2, at = Math.floor(h * (0.45 + 0.35 * hash2(x + k, z, 620)));
      branch(at, a, len - (hash2(x, z + k, 630) < 0.5 ? 1 : 0));
    }
  };
  if (shape === 'palm') {
    const h = Math.min(TREE_MAX.palm, 7 + Math.floor(r * 6));
    for (let i = 0; i < h; i++) put(x + (i > h * 0.6 ? 1 : 0), y + i, z, log);
    // (December 19: a crown of real fronds, long feathery leaves arching out and drooping, instead of leaf blocks)
    put(x + 1, y + h, z, B2.palmCrown);
    return;
  }
  if (shape === 'cone') {
    const h = Math.min(TREE_MAX.cone, 10 + Math.floor(r * 9));
    for (let i = 0; i < h; i++) put(x, y + i, z, log);
    for (let i = 3; i <= h + 1; i++) { const rad = Math.max(0, Math.round((h + 1 - i) * 0.3)); if (i % 2 === 0 || rad < 2) disc(y + i, rad, leaf); }
    putSoft(x, y + h + 1, z, leaf);
    return;
  }
  if (shape === 'flat') {   // acacia: a bare trunk forking into two or three limbs, each holding a flat crown
    const h = Math.min(TREE_MAX.flat, 6 + Math.floor(r * 4));
    for (let i = 0; i < h - 2; i++) put(x, y + i, z, log);
    const n = 2 + (r > 0.5 ? 1 : 0);
    for (let k = 0; k < n; k++) {
      const a = (hash2(x, z, 640) + k / n) * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a);
      let bx = x, bz = z, by = y + h - 3;
      for (let s2 = 1; s2 <= 3; s2++) { bx = x + Math.round(dx * s2); bz = z + Math.round(dz * s2); by = y + h - 3 + s2; put(bx, by, bz, log); }
      disc(by + 1, 3, leaf, bx, bz); disc(by + 2, 2, leaf, bx, bz);
    }
    return;
  }
  const tall = shape === 'tall', low = shape === 'low';
  const h = Math.min(tall ? TREE_MAX.tall : low ? TREE_MAX.low : TREE_MAX.round, tall ? 16 + Math.floor(r * 8) : low ? 4 + Math.floor(r * 3) : 7 + Math.floor(r * 5));
  const rad = tall ? 4 : low ? 3 : 3;
  for (let i = 0; i < h; i++) { put(x, y + i, z, log); if (tall && i < 3) { put(x + 1, y + i, z, log); put(x, y + i, z + 1, log); put(x + 1, y + i, z + 1, log); } }
  for (let dy = -rad; dy <= rad - 1; dy++) {
    const rr = Math.round(Math.sqrt(Math.max(0, rad * rad - dy * dy * 1.3)));
    if (rr > 0) disc(y + h + dy, rr, leaf);
  }
  // Branches: an olive's few short ones low down, an oak's three or four, a jungle giant's long limbs.
  if (low) branches(h, 2, 2); else if (tall) branches(h, 4, 5); else branches(h, 2 + (r > 0.6 ? 1 : 0), 3);
  // Jungle trees trail vines from the edge of their crowns, and have orchids and bromeliads up the trunk too.
  if (tall && leaf === 125) {
    for (let k = 0; k < 8; k++) {
      const a = hash2(x + k, z - k, 501) * Math.PI * 2, d = rad + 0.5, vx = x + Math.round(Math.cos(a) * d), vz = z + Math.round(Math.sin(a) * d);
      const len = 2 + Math.floor(hash2(vx, vz, 502) * 6), v = hash2(vx, vz, 503) < 0.7 ? B2.hangingVine : B2.kudzu;
      for (let i = 0; i < len; i++) putSoft(vx, y + h - 2 - i, vz, v);
    }
  }
}

// ---------- pictures of the maps ----------
const MAP_COL = {
  [BIOME.sea]: [44, 92, 158], [BIOME.beach]: [228, 212, 160], [BIOME.desert]: [222, 196, 128], [BIOME.fields]: [126, 172, 74],
  [BIOME.forest]: [58, 112, 52], [BIOME.jungle]: [36, 118, 46], [BIOME.rock]: [136, 130, 124], [BIOME.snow]: [244, 246, 250],
  [BIOME.scrub]: [150, 152, 84], [BIOME.steppe]: [172, 170, 104], [BIOME.bamboo]: [96, 152, 72], [BIOME.delta]: [104, 162, 84],
  [BIOME.oasis]: [64, 150, 92], [BIOME.alpine]: [112, 122, 92], [BIOME.mangrove]: [72, 112, 72], [BIOME.savanna]: [180, 170, 92],
};
/// The whole map as an RGBA picture, `n` pixels across (north up), with rivers and shading.
export function mapPixels(map, n, view = null) {
  const [vx, vz, vw, vh0] = view || [0, 0, map.size];   // the part of the map to draw, in km (n pixels across)
  const vh = vh0 || vw, nh = Math.round(n * vh / vw);
  const px = new Uint8ClampedArray(n * nh * 4);
  for (let j = 0; j < nh; j++) for (let i = 0; i < n; i++) {
    const c = sample(map, vx + ((i + 0.5) / n) * vw, vz + ((j + 0.5) / nh) * vh);
    let col = MAP_COL[c.biome] || [200, 0, 200];
    let sh = c.sea ? Math.max(0.55, 1 + c.e / 70) : Math.min(1.3, 0.85 + c.e / 200);
    if (!c.sea && c.river < Math.max(0.09, vw / n * 0.4)) { col = [58, 104, 186]; sh = 1; }
    if (c.cenote) { col = [40, 120, 170]; sh = 1; }
    const k = (j * n + i) * 4;
    px[k] = col[0] * sh; px[k + 1] = col[1] * sh; px[k + 2] = col[2] * sh; px[k + 3] = 255;
  }
  return px;
}

/// Heights and colours for the far-off land: a grid of (n + 1) × (n + 1) points `step` blocks apart, starting at block
/// (x0, z0). Heights are in blocks (never below the sea); colours are RGB bytes.
// The colour of a block seen from far away (for the far land over the cities).
const FAR_RGB = { 1: [110, 150, 70], 2: [120, 90, 60], 3: [128, 128, 128], 4: [220, 200, 150], 5: [140, 130, 120], 21: [214, 190, 130], 22: [120, 120, 120], 23: [170, 130, 80],
  25: [60, 130, 50], 34: [150, 110, 70], 40: [50, 90, 160], 41: [170, 80, 60], 42: [236, 236, 230], 43: [40, 80, 190], 45: [240, 200, 40], 50: [210, 180, 90], 51: [110, 80, 50],
  52: [225, 215, 180], 53: [170, 130, 90], 54: [200, 180, 140], 55: [140, 140, 140], 61: [150, 120, 110], 73: [150, 110, 70], 90: [240, 200, 50], 92: [180, 40, 30], 93: [200, 230, 240],
  94: [190, 100, 64], 96: [232, 226, 212], 97: [180, 120, 60], 100: [228, 212, 176], 103: [88, 92, 98], 104: [170, 140, 100], 8: [50, 110, 40], 7: [100, 70, 40], 24: [130, 100, 60] };
export function farGrid(map, x0, z0, step, n) {
  const h = new Float32Array((n + 1) * (n + 1)), col = new Uint8Array((n + 1) * (n + 1) * 3);
  const plans = map.cities.map(planQ);
  let top = 0, tb = 0;
  const put = (y, b) => { if (b && y >= top) { top = y; tb = b; } else if (!b && y === top) { top = y - 1; } };
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const bx = x0 + i * step, bz = z0 + j * step, k = j * (n + 1) + i;
    // In a city, what the city has built there (the pyramids and towers stand up out of the far land).
    const P = plans.find((q) => Math.abs(bx - q.cxq) < q.Rq + 12 && Math.abs(bz - q.czq) < q.Rq + 12 && Math.hypot(bx - q.cxq, bz - q.czq) <= q.Rq + 12);
    if (P) {
      // (cities are planned in half-metre blocks: hx, hz and heights are in those, doubled at the end)
      const hx = bx * HPB, hz = bz * HPB, hs = step * HPB, u = hx - P.cx, v = hz - P.cz, d = Math.hypot(u, v);
      // A monument big enough to show at this distance: what's really there, at its full height.
      const m = P.monuments.find((q) => u >= q.x0 && u <= q.x1 && v >= q.z0 && v <= q.z1 && Math.min(q.x1 - q.x0, q.z1 - q.z0) > hs * 3);
      if (m) {
        let peak = P.gy - 1, rgb = [200, 190, 160];
        const o = Math.max(1, hs / 3);
        for (const [ox, oz] of hs < 32 ? [[0, 0]] : [[0, 0], [-o, -o], [o, -o], [-o, o], [o, o]]) {
          top = P.gy - 1; tb = 0;
          if (cityColumn(P, Math.round(hx + ox), Math.round(hz + oz), put) == null) continue;
          if (top > peak) { peak = top; rgb = FAR_RGB[tb] || rgb; }
        }
        h[k] = peak / HPB + 1; col[k * 3] = rgb[0] * 0.85; col[k * 3 + 1] = rgb[1] * 0.85; col[k * 3 + 2] = rgb[2] * 0.85;
        continue;
      }
      // Otherwise the town seen from afar: a sea of rooftops in the middle, fields towards the walls.
      if (d <= P.R && P.houseZone && !P.houseZone(u, v)) { h[k] = P.gy / HPB + 0.5; col[k * 3] = 190; col[k * 3 + 1] = 170; col[k * 3 + 2] = 128; continue; }
      if (d <= P.R) {
        const outer = Math.max(0, Math.min(1, (d / P.R - 0.5) / 0.38)), roof = P.style.roof === 'flat' ? FAR_RGB[P.style.house[0]] || [200, 180, 150] : P.style.roof === 'grey' ? [88, 92, 98] : P.style.roof === 'thatch' ? [120, 110, 60] : [176, 108, 80];
        const field = [120, 150, 70], t = outer * outer;
        // Not one flat sheet of roof colour: streets, walls and roofs in a patchwork, at different heights.
        const cell = hash2(bx >> 3, bz >> 3, P.cxq & 1023), wall = FAR_RGB[P.style.house[0]] || [200, 190, 160];
        const here = cell < 0.25 ? [150, 140, 122] : cell < 0.5 ? wall : roof, lift = cell < 0.25 ? 6 : 9;
        h[k] = (P.gy + lift * (1 - t)) / HPB + 1;
        const sh = 0.8 + hash2(bx >> 2, bz >> 2, 9) * 0.12;
        for (let c = 0; c < 3; c++) col[k * 3 + c] = (here[c] * (1 - t) + field[c] * t) * sh;
        continue;
      }
    }
    if (bx < -KM || bz < -KM || bx > SIZE + KM || bz > SIZE + KM) { h[k] = SL - 0.3; col[k * 3] = 44; col[k * 3 + 1] = 92; col[k * 3 + 2] = 158; continue; }
    const c = sample(map, bx / KM, bz / KM), y = SL + c.e * BPM;
    let rgb = MAP_COL[c.biome] || [120, 160, 80];
    const wet = c.sea || (c.river < 0.12 && c.e < 1) || c.cenote;
    if (wet) rgb = c.sea ? [40, 86, 150] : [58, 104, 186];
    h[k] = wet ? SL - 0.3 : Math.max(SL - 0.3, y - 0.5);
    // Darker and a little mottled, like the textured ground and the treetops seen from far off.
    const woods = c.biome === BIOME.forest || c.biome === BIOME.jungle || c.biome === BIOME.bamboo || c.biome === BIOME.mangrove;
    const mottle = 1 + (hash2(bx >> 2, bz >> 2, 5) - 0.5) * 0.16 - (woods ? 0.18 * (0.5 + 0.5 * noise(bx / 20, bz / 20, 6)) : 0);
    const sh = wet ? 0.9 : Math.min(1.1, 0.72 + c.e / 260) * mottle;
    col[k * 3] = Math.min(255, rgb[0] * sh); col[k * 3 + 1] = Math.min(255, rgb[1] * sh); col[k * 3 + 2] = Math.min(255, rgb[2] * sh);
  }
  return { h, col };
}

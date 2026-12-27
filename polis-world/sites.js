// Polis World 2: places that aren't on the map. Ruins, caves, waterfalls, shipwrecks, hermits' huts, stone circles,
// giant trees, oases, nomads' camps, watchtowers, mines, hot springs, and Atlantis under the sea. Most hide a treasure
// chest. You only find them by exploring.
//
// Like the cities, each is worked out a column at a time from its own little plan, in half-metre blocks (geo.js
// doubles them), so any chunk of it can be built on its own and always comes out the same.

const B = {
  air: 0, grass: 1, dirt: 2, stone: 3, sand: 4, gravel: 5, snow: 6, oakLog: 7, oakLeaf: 8, sandstone: 21, cobble: 22, planks: 23,
  palmLog: 24, palmLeaf: 25, tallGrass: 30, fence: 34, water: 40, brick: 41, marble: 42, blueTile: 43, column: 44, gold: 45, lamp: 46,
  limestone: 52, mudBrick: 53, carved: 54, stoneBrick: 55, torch: 56, granite: 61, ladder: 73, iron: 15, coal: 17, goldOre: 18,
  redWood: 92, terracotta: 94, plaster: 96, bronze: 97, redCloth: 98, blueCloth: 99, purpleCloth: 105, jungleLog: 124, jungleLeaf: 125,
  brainCoral: 70, seagrass: 66, kelp: 65, falling: 88, chest: 162,
};

function hash(x, z, s) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ Math.imul(s | 0, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// What can turn up on what ground (biome names from geo.js).
const KINDS = {
  ruin: ['fields', 'scrub', 'steppe', 'savanna', 'desert', 'forest', 'jungle', 'delta'],
  hut: ['forest', 'fields', 'bamboo', 'alpine', 'jungle', 'scrub'],
  circle: ['fields', 'steppe', 'scrub', 'forest', 'savanna'],
  bigTree: ['forest', 'jungle', 'bamboo', 'fields'],
  oasis: ['desert'],
  camp: ['steppe', 'desert', 'savanna'],
  tower: ['rock', 'scrub', 'fields', 'alpine', 'steppe'],
  cave: ['rock', 'alpine', 'scrub', 'forest', 'steppe', 'desert', 'jungle'],
  waterfall: ['forest', 'jungle', 'fields', 'scrub', 'alpine', 'bamboo', 'savanna'],
  mine: ['rock', 'alpine', 'desert', 'steppe'],
  spring: ['snow', 'alpine', 'rock'],
  wreck: ['sea'],
};
export const SITE_NAMES = {
  ruin: 'old ruins', hut: "a hermit's hut", circle: 'a ring of standing stones', bigTree: 'a giant tree', oasis: 'a hidden oasis',
  camp: "a nomads' camp", tower: 'an old watchtower', cave: 'a cave', waterfall: 'a waterfall', mine: 'an old mine', spring: 'a hot spring',
  wreck: 'a shipwreck', atlantis: 'Atlantis',
};
// How far each reaches from its middle, in half-metre blocks.
const REACH = { ruin: 26, hut: 12, circle: 18, bigTree: 26, oasis: 24, camp: 22, tower: 8, cave: 70, waterfall: 46, mine: 24, spring: 12, wreck: 22, atlantis: 420 };
// Which wall stone each land's ruins are built of.
const STONE = { egypt: B.sandstone, asia: B.stoneBrick, mediterranean: B.marble, yucatan: B.limestone };

export const CELL = 3200;   // half-metre blocks: one possible place every 1.6 km square

/// The place in grid cell (i, j) of a map, if there is one: { kind, x, z (half-metre blocks), r, gy, … }.
/// `look(hx, hz)` gives the land there (from geo.js's sample) so each kind is put only where it belongs.
export function siteIn(map, i, j, look) {
  if (map._sites?.has(i + ',' + j)) return map._sites.get(i + ',' + j);
  (map._sites ??= new Map());
  let site = null;
  const s = map.seed * 97;
  // Atlantis: one only, sunk in the sea between Sardinia and Africa.
  if (map.atlantis && i === Math.floor(map.atlantis[0] / CELL) && j === Math.floor(map.atlantis[1] / CELL)) {
    const [x, z] = map.atlantis, c = look(x, z);
    site = { kind: 'atlantis', x, z, r: REACH.atlantis, gy: c.gy, map: map.id, seed: 7 };
  } else for (let tries = 0, [si, sj] = map.siteShift ? map.siteShift(i, j) : [0, 0], ii = i - si, jj = j - sj; tries < 3 && !site; tries++) {
    // (test 51: a land that moved keeps its places: they're worked out from the cell they were in, then moved with it)
    if (hash(ii, jj, s + tries * 11) > 0.72) continue;
    const x = Math.round((ii + 0.15 + 0.7 * hash(ii, jj, s + 1 + tries)) * CELL) + si * CELL, z = Math.round((jj + 0.15 + 0.7 * hash(ii, jj, s + 2 + tries)) * CELL) + sj * CELL;
    const c = look(x, z);
    if (c.city || c.nearCity) continue;
    const fits = Object.keys(KINDS).filter((k) => KINDS[k].includes(c.biomeName) && (k !== 'wreck' || (c.e < -4 && c.e > -35)) && (k !== 'waterfall' || c.e > 4) && (c.e > 1.5 || k === 'wreck'));
    if (!fits.length) continue;
    const kind = fits[Math.floor(hash(ii, jj, s + 3 + tries) * fits.length)];
    if (kind !== 'wreck' && c.river < 0.15) continue;
    site = { kind, x, z, r: REACH[kind], gy: c.gy, map: map.id, seed: (ii * 73856093) ^ (jj * 19349663), dir: Math.floor(hash(ii, jj, s + 5) * 4) };
  }
  map._sites.set(i + ',' + j, site);
  return site;
}

/// Builds a place at half-metre column (hx, hz). `ground` is the land's height there (half-metre blocks, the first
/// air); `put(y, b)` sets a block. Returns true if anything of the place is here.
export function siteColumn(site, hx, hz, ground, put) {
  const du = hx - site.x, dv = hz - site.z;
  if (Math.abs(du) > site.r || Math.abs(dv) > site.r) return false;
  // Turn the plan to face one of four ways.
  const [u, v] = site.dir === 1 ? [dv, -du] : site.dir === 2 ? [-du, -dv] : site.dir === 3 ? [-dv, du] : [du, dv];
  return SITE[site.kind](site, u, v, ground, put, site.gy) !== false;
}

const SITE = {
  ruin(S, u, v, g, put, gy) {
    const a = Math.abs(u), b = Math.abs(v);
    if (a > 22 || b > 16) return false;
    const stone = STONE[S.map] || B.stoneBrick, r = hash(u, v, S.seed);
    const y0 = Math.min(g, gy);
    for (let y = y0; y < gy; y++) put(y, B.stone);
    for (let y = gy; y < g + 2; y++) put(y, 0);
    put(gy - 1, r < 0.3 ? B.grass : r < 0.4 ? B.gravel : B.cobble);
    // Broken walls round the edge, a doorway, a row of columns (two fallen), and the chest under the altar.
    const wall = (a === 22 || b === 16) && !(b < 3 && u < 0);
    if (wall) { const h = Math.floor(2 + 8 * hash(Math.floor(u / 3), Math.floor(v / 3), S.seed + 1)); for (let y = gy; y < gy + h; y++) put(y, hash(u, y, v) < 0.15 ? B.cobble : stone); }
    if (b === 8 && a < 19 && a % 6 === 1) { const k = Math.floor(a / 6), fallen = k === 2; const h = fallen ? 0 : 12 + (k % 2) * 4; for (let y = gy; y < gy + h; y++) put(y, B.column); if (fallen) put(gy, B.column); }
    if (v === 8 && u > 11 && u < 19) put(gy, B.column);   // a fallen column lying on the ground
    if (a <= 2 && b <= 1) { put(gy, stone); put(gy + 1, a === 0 && b === 0 ? B.lamp : 0); }
    if (a === 0 && b === 0) put(gy - 1, B.chest);
    if (!wall && r > 0.93) put(gy, B.tallGrass);
    return true;
  },
  hut(S, u, v, g, put, gy) {
    const a = Math.abs(u), b = Math.abs(v);
    if (a > 9 || b > 7) return false;
    for (let y = Math.min(g, gy) - 1; y < gy; y++) put(y, B.dirt);
    for (let y = gy; y < Math.max(g, gy) + 2; y++) put(y, 0);
    put(gy - 1, B.planks);
    if (a > 6 || b > 5) { put(gy - 1, B.grass); if ((a === 9 || b === 7) && !(b < 2 && u > 0)) put(gy, B.fence); return true; }
    const edge = a === 6 || b === 5, corner = a === 6 && b === 5;
    for (let y = gy; y < gy + 6; y++) {
      let blk = corner ? B.oakLog : edge ? B.planks : 0;
      if (edge && !corner && u === 6 && b < 2 && y < gy + 4) blk = 0;          // the door
      if (edge && !corner && v !== 0 && a === 2 && y >= gy + 2 && y <= gy + 3) blk = 0;   // windows
      put(y, blk);
    }
    // A pitched roof of logs and leaves, a chest in the corner, a lamp.
    const h = 6 + (5 - b);
    for (let y = gy + 6; y <= gy + h; y++) put(y, y === gy + h ? B.oakLeaf : (a === 6 ? B.planks : 0));
    put(gy + h + 1, b === 0 ? B.oakLog : 0);
    if (u === -5 && v === -4) put(gy, B.chest);
    if (u === -5 && v === 4) put(gy, B.lamp);
    return true;
  },
  circle(S, u, v, g, put, gy) {
    const d = Math.hypot(u, v);
    if (d > 17) return false;
    put(gy - 1, d < 14 ? B.grass : B.gravel);
    for (let y = gy; y < g + 2; y++) put(y, 0);
    for (let y = Math.min(g, gy); y < gy; y++) put(y, B.dirt);
    const ang = Math.atan2(v, u), k = Math.round((ang / (2 * Math.PI)) * 12);
    const sx = Math.cos((k * 2 * Math.PI) / 12) * 13, sz = Math.sin((k * 2 * Math.PI) / 12) * 13;
    if (Math.abs(u - sx) < 1.6 && Math.abs(v - sz) < 1.6) {
      const h = 10 + Math.floor(hash(k, 0, S.seed) * 6);
      for (let y = gy; y < gy + h; y++) put(y, B.granite);
      if (k % 2 === 0) put(gy + h, B.granite);
    }
    if (d < 2.5) { put(gy, B.granite); put(gy + 1, B.granite); }
    if (u === 0 && v === 0) put(gy - 1, B.chest);
    return true;
  },
  bigTree(S, u, v, g, put, gy) {
    // An enormous old tree, 40 m tall, with a hollow at its foot.
    const d = Math.hypot(u, v);
    if (d > 26) return false;
    const trunkR = 4 - Math.min(1.5, d < 6 ? 0 : 0), H = 80;
    if (d <= trunkR + 1.5) {
      for (let y = g - 2; y < g + H; y++) {
        const r = trunkR + (y < g + 4 ? (g + 4 - y) * 0.5 : 0);
        if (d <= r) put(y, d < 2 && y < g + 4 && u > -1 ? 0 : B.jungleLog);
      }
      if (u === 1 && v === 0) put(g - 1, B.chest);
    }
    // Great branches and a wide crown in three layers.
    for (const [cy, cr] of [[H - 22, 22], [H - 12, 18], [H - 4, 11]]) {
      if (d > cr) continue;
      const th = Math.round(4 * (1 - d / cr)) + 2;
      for (let y = g + cy; y < g + cy + th; y++) if (hash(u, v, y) < 0.86) put(y, B.jungleLeaf);
    }
    return true;
  },
  oasis(S, u, v, g, put, gy) {
    const d = Math.hypot(u, v);
    if (d > 24) return false;
    for (let y = gy; y < g + 2; y++) put(y, 0);
    for (let y = Math.min(g, gy) - 1; y < gy; y++) put(y, B.sand);
    if (d < 9) { for (let y = gy - 3; y < gy; y++) put(y, B.water); put(gy - 4, B.sand); return true; }   // the pool, sunk into the sand
    put(gy - 1, d < 13 ? B.grass : B.sand);
    // Date palms round the water.
    for (let k = 0; k < 7; k++) {
      const px = Math.cos(k * 0.9) * (11 + (k % 3) * 2), pz = Math.sin(k * 0.9) * (11 + (k % 3) * 2);
      if (Math.abs(u - px) < 0.6 && Math.abs(v - pz) < 0.6) { const h = 12 + (k % 3) * 2; for (let y = gy; y < gy + h; y++) put(y, B.palmLog); }
      const dd = Math.hypot(u - px, v - pz);
      if (dd < 5 && dd > 0.6) put(gy + 12 + (k % 3) * 2 - Math.round(dd * 0.5), B.palmLeaf);
    }
    // A tent with a chest.
    if (u >= 15 && u <= 21 && Math.abs(v) <= 4) { const h = 5 - Math.abs(v); for (let y = gy; y < gy + h; y++) put(y, (Math.abs(v) === 4 - (y - gy) || y === gy + h - 1) && !(u === 15 && y < gy + 2) ? B.redCloth : 0); }
    if (u === 19 && v === 0) put(gy, B.chest);
    return true;
  },
  camp(S, u, v, g, put, gy) {
    const d = Math.hypot(u, v);
    if (d > 20) return false;
    for (let y = gy; y < g + 2; y++) put(y, 0);
    for (let y = Math.min(g, gy) - 1; y < gy; y++) put(y, B.dirt);
    put(gy - 1, d < 4 ? B.gravel : hash(u, v, 1) < 0.5 ? B.grass : B.dirt);
    if (d < 1) { put(gy, B.torch); }
    // Three round felt tents (yurts) round the fire.
    for (let k = 0; k < 3; k++) {
      const cx = Math.cos(k * 2.1) * 12, cz = Math.sin(k * 2.1) * 12, r = Math.hypot(u - cx, v - cz);
      if (r > 6) continue;
      const cloth = [B.redCloth, B.blueCloth, B.purpleCloth][k];
      const wallH = 5, roof = Math.round((6 - r) * 0.8);
      if (r > 5) { for (let y = gy; y < gy + wallH; y++) put(y, Math.abs(Math.atan2(v - cz, u - cx) - (k * 2.1 + Math.PI)) < 0.25 && y < gy + 4 ? 0 : cloth); }
      put(gy + wallH + roof, cloth);
      if (k === 1 && Math.round(u - cx) === 0 && Math.round(v - cz) === 0) put(gy, B.chest);
    }
    return true;
  },
  tower(S, u, v, g, put, gy) {
    const a = Math.max(Math.abs(u), Math.abs(v));
    if (a > 6) return false;
    for (let y = Math.min(g, gy) - 1; y < gy; y++) put(y, B.stone);
    const top = gy + 44 - Math.floor(hash(u, v, S.seed) * 6) * (a === 5 ? 1 : 0);
    if (a === 6) return true;
    for (let y = gy; y < top; y++) {
      const wall = a === 5;
      let blk = wall ? B.stoneBrick : 0;
      if (wall && u === 5 && Math.abs(v) < 1 && y < gy + 4) blk = 0;
      if (wall && (y - gy) % 10 === 5 && (Math.abs(u) < 1 || Math.abs(v) < 1)) blk = 0;   // arrow slits
      if (!wall && (y - gy) % 12 === 11) blk = B.planks;
      if (u === -4 && v === 0 && !wall) blk = B.ladder;
      put(y, blk);
    }
    if (a === 5 && (u + v) % 2 === 0) put(top, B.stoneBrick);
    if (u === 2 && v === 2) put(gy + 36, B.chest);
    return true;
  },
  cave(S, u, v, g, put, gy) {
    // A tunnel sloping down 30 m into the ground, twisting a little, to a cavern with a chest.
    if (u < -4 || u > 64 || Math.abs(v) > 18) return false;
    const bend = Math.round(Math.sin(u * 0.08) * 6);
    const w = u > 52 ? 9 : 2.5, dv = v - (u > 52 ? 0 : bend);
    if (Math.abs(dv) > w) return true;
    const floor = gy - 2 - Math.max(0, Math.round(u * 0.55));
    const h = u > 52 ? 9 - Math.round(Math.abs(dv) * 0.4) : 5;
    for (let y = floor; y < floor + h; y++) if (y < g + 3) put(y, 0);
    put(floor - 1, B.gravel);
    // Ores in the walls and a torch now and then.
    const r = hash(u, v, S.seed);
    if (Math.abs(dv) > w - 1 && r < 0.12) put(floor + 2, r < 0.04 ? B.iron : r < 0.08 ? B.coal : B.goldOre);
    if (u % 14 === 7 && Math.round(dv) === 0) put(floor, B.torch);
    if (u === 60 && v === 0) put(floor, B.chest);
    return true;
  },
  waterfall(S, u, v, g, put, gy) {
    // A rock hill with a pool on top. The water runs to the edge of the cliff and falls 20 m into a pool below.
    const d = Math.hypot(u * 0.8, v);
    if (d > 44) return false;
    const top = gy + 40, cliff = u > 10;
    let h = 0;
    if (!cliff) h = Math.round(40 * Math.min(1, (44 - d) / 16));
    else if (Math.abs(v) < 26 && u <= 13) h = 40;
    else if (u > 13 && d < 44) h = 0;
    // (the rock is streaked with darker stone and hung with moss and ferns)
    for (let y = Math.min(g, gy) - 1; y < gy + h; y++) {
      const r = hash(u + y, v - y, S.seed);
      put(y, y >= gy + h - 1 ? B.grass : r < 0.25 ? B.granite : r < 0.33 ? B.cobble : r < 0.36 ? B.oakLeaf : B.stone);
    }
    if (h === 0) put(gy - 1, B.grass);
    for (let y = Math.max(gy + h, gy); y < g + 2; y++) put(y, 0);
    // The pool on top (sunk into the hill), the channel to the edge, the fall, and the pool at the bottom.
    const pool = Math.hypot(u + 6, v) < 9, channel = u >= -6 && u <= 13 && Math.abs(v) <= 2;
    if (h === 40 && (pool || channel)) { for (let y = top - 3; y < top; y++) put(y, B.water); put(top - 4, B.stone); if (Math.abs(v) === 2 && channel && !pool) put(top - 1, B.stone); }
    if (u === 14 && Math.abs(v) <= 1) for (let y = gy; y < top - 1; y++) put(y, B.falling);
    if (u >= 15 && u < 30 && Math.hypot(u - 22, v) < 8) { for (let y = gy - 4; y < gy; y++) put(y, B.water); put(gy - 5, B.gravel); }
    // Behind the falling water, a hollow in the cliff with a chest.
    if (u >= 9 && u <= 13 && Math.abs(v) <= 3 && h === 40) { for (let y = gy; y < gy + 6; y++) put(y, 0); if (u === 10 && v === 0) put(gy, B.chest); }
    return true;
  },
  mine(S, u, v, g, put, gy) {
    if (u < -3 || u > 22 || Math.abs(v) > 3) return false;
    const deep = gy - 70;
    // The headframe, a shaft with a ladder, and a gallery at the bottom running out to a seam of ore.
    if (u <= 2) {
      for (let y = deep; y < g + 1; y++) put(y, Math.abs(u) === 2 || Math.abs(v) === 2 ? (y >= gy - 1 ? B.oakLog : B.planks) : (u === -1 && v === 0 ? B.ladder : 0));
      if (Math.abs(u) <= 2 && Math.abs(v) <= 2) for (let y = gy + 5; y < gy + 7; y++) put(y, y === gy + 6 ? B.planks : (Math.abs(u) === 2 && Math.abs(v) === 2 ? B.oakLog : 0));
      return true;
    }
    if (Math.abs(v) <= 2) {
      for (let y = deep; y < deep + 6; y++) put(y, 0);
      put(deep - 1, B.gravel);
      if (Math.abs(v) === 2 && u % 5 === 0) for (let y = deep; y < deep + 6; y++) put(y, B.oakLog);
      if (u % 5 === 0) put(deep + 5, B.planks);
      const r = hash(u, v, S.seed);
      if (Math.abs(v) === 2 && r < 0.3) put(deep + 2, r < 0.1 ? B.goldOre : r < 0.2 ? B.iron : B.coal);
      if (u === 20 && v === 0) put(deep, B.chest);
      if (u % 8 === 4 && v === 0) put(deep, B.torch);
    }
    return true;
  },
  spring(S, u, v, g, put, gy) {
    const d = Math.hypot(u, v);
    if (d > 11) return false;
    for (let y = gy; y < g + 2; y++) put(y, 0);
    for (let y = Math.min(g, gy) - 1; y < gy; y++) put(y, B.stone);
    if (d < 6) { for (let y = gy - 3; y < gy; y++) put(y, B.water); put(gy - 4, B.stone); }
    else put(gy - 1, d < 8 ? B.gravel : B.snow);
    if (d >= 6 && d < 7) put(gy, B.stone);
    return true;
  },
  wreck(S, u, v, g, put, gy) {
    // A merchant ship on the sea bed, broken-backed, her mast down and her cargo spilled.
    const a = Math.abs(u), b = Math.abs(v);
    if (a > 20 || b > 7) return false;
    const hullW = 6 * Math.sqrt(Math.max(0, 1 - (u / 20) ** 2));
    if (b > hullW + 0.5) { if (hash(u, v, S.seed) < 0.05) put(g, B.seagrass); return true; }
    const keel = g, side = b > hullW - 1.2;
    const broken = u > 4 && u < 8;
    for (let y = keel; y < keel + (side ? 7 : 1); y++) if (!(broken && y > keel + 1)) put(y, side ? B.planks : B.planks);
    if (b < 1 && u > -14 && u < -2) put(keel + 1, B.oakLog);   // the fallen mast
    if (u === -8 && v === 2) put(keel + 1, B.chest);
    if (u === 12 && v === -1) put(keel + 1, B.chest);
    return true;
  },
  atlantis(S, u, v, g, put, gy) {
    // Plato's Atlantis: rings of land and water round an island with the temple of Poseidon, all sunk under the sea.
    const d = Math.hypot(u, v);
    if (d > 410) return false;
    const floor = g;   // the sea bed
    const W = (y, b) => put(y, b);
    // Ring walls of white, black and red stone, broken here and there, with bridges where the canals cross.
    for (const [R, mat] of [[90, B.marble], [180, B.granite], [270, B.terracotta], [380, B.marble]]) {
      if (Math.abs(d - R) < 3 && hash(Math.floor(Math.atan2(v, u) * 40), R, 5) > 0.15) {
        const h = 10 + Math.floor(hash(Math.floor(Math.atan2(v, u) * 30), R, 6) * 8);
        for (let y = floor; y < floor + h; y++) W(y, y === floor + h - 1 ? B.bronze : mat);
      }
    }
    // The canal running straight in from the sea, and the streets between the rings: houses without roofs.
    if (d > 95 && d < 375 && Math.abs(v) > 6) {
      const cu = ((Math.round(u) % 24) + 24) % 24, cv = ((Math.round(v) % 24) + 24) % 24;
      if (cu > 4 && cv > 4 && cu < 20 && cv < 20 && hash(Math.floor(u / 24), Math.floor(v / 24), 9) < 0.55) {
        const edge = cu === 5 || cu === 19 || cv === 5 || cv === 19;
        const h = Math.floor(2 + 6 * hash(Math.floor(u / 24), Math.floor(v / 24), 10));
        if (edge) for (let y = floor; y < floor + h; y++) W(y, hash(u, y, v) < 0.2 ? B.blueTile : B.marble);
        else if (hash(u, v, 11) < 0.04) W(floor, B.seagrass);
        if (cu === 12 && cv === 12 && hash(Math.floor(u / 24), Math.floor(v / 24), 12) < 0.25) W(floor, B.chest);
      } else if (hash(u, v, 13) < 0.03) W(floor, hash(u, v, 14) < 0.5 ? B.brainCoral : B.kelp);
    }
    // The central island: a raised platform, the temple with gold on its columns and roof, lamps that still glow.
    if (d < 70) {
      for (let y = floor; y < floor + 6; y++) W(y, B.marble);
      const a = Math.abs(u), b = Math.abs(v);
      if (a < 24 && b < 40) {
        const e = Math.min(24 - a, 40 - b);
        const col = e < 4 && (Math.round(u + v) % 6 === 0);
        for (let y = floor + 6; y < floor + 34; y++) W(y, col ? (y > floor + 31 ? B.gold : B.marble) : (e >= 6 && e < 7 && !(v < 0 && a < 4 && y < floor + 20)) ? B.marble : 0);
        const roof = Math.round(e * 0.4);
        for (let y = floor + 34; y < floor + 35 + roof; y++) W(y, y === floor + 34 + roof ? B.gold : B.marble);
        // Poseidon's statue and the treasure round it.
        if (a < 3 && Math.abs(v - 10) < 3) for (let y = floor + 6; y < floor + 26; y++) W(y, y > floor + 22 ? B.gold : B.bronze);
        if ((a === 6 && (v === 4 || v === 16)) || (u === 0 && v === -10)) W(floor + 6, B.chest);
        if (a === 20 && Math.abs(v) % 12 === 0) W(floor + 6, B.lamp);
      } else if (hash(u, v, 15) < 0.06) W(floor + 6, B.lamp);
    }
    return true;
  },
};

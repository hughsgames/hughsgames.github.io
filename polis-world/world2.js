// Polis World 2: the world in memory, a chunk at a time.
//
// The old World held every block of an 800 × 800 map. This one holds only the chunks near the player (and anyone
// else who needs them), makes the rest on demand from the map's shape (geo.js), and drops them again when nobody is
// near. The player's changes live in `edits` (block index → block) and are put back whenever a chunk is made again.
//
// It answers the same questions as the old World (get, set, groundY, solid, top, lights…), so the rest of the game
// doesn't need to know the difference.

import { BLOCKS, IS_SOLID, BLOCKS_SKY, GLOW, IS_WATER, IS_CROSS } from './engine.js';
import { SIZE, H, SL, CS, BPM, KM, MAPS, BIOME_NAME, genChunk, column, sectionize, landAt as geoLandAt, landView, keepCells, keepCells3, keepCells4, keepCells5 } from './geo.js';

export { SIZE, H, SL, CS };
/// One block of a chunk (lx, lz 0 … 15).
export function cget(c, lx, y, lz) {
  if (y < 0) return 20;
  const sec = c.secs[y >> 4];
  return typeof sec === 'number' ? sec : sec === undefined ? 0 : sec[(((y & 15) * CS) + lz) * CS + lx];
}
export function cset(c, lx, y, lz, b) {
  const sy = y >> 4;
  if (sy >= H >> 4) return;
  let sec = c.secs[sy];
  if (typeof sec === 'number' || sec === undefined) {
    const v = sec || 0;
    if (v === b) return;
    sec = new Uint16Array(4096);
    if (v) sec.fill(v);
    while (c.secs.length < sy) c.secs.push(0);
    c.secs[sy] = sec;
  }
  sec[(((y & 15) * CS) + lz) * CS + lx] = b;
}
export const SKY_FALLOFF = [1, 0.84, 0.68, 0.53, 0.40, 0.29, 0.16];

export class ChunkWorld {
  /// `map` is a key of MAPS; `edits` a Map of block index → block (the save).
  constructor(mapId, edits = new Map()) {
    this.mapId = mapId; this.map = MAPS[mapId];
    this.n = SIZE; this.H = H; this.SL = SL; this.lightScale = BPM;   // (torchlight reaches as far in metres as before)
    this.chunks = new Map();          // "cx,cz" → { cells, tops, bio, used }
    this.edits = new Map();           // "cx,cz" → Map(index → block)
    this.lights = new Map();          // "cx,cz" → Set of glowing block indexes
    this.protected = new Map();
    this.pending = new Map();         // chunks asked of the workers: "cx,cz" → true
    this.onChunk = null;              // called with (cx, cz) when a chunk arrives from a worker
    this.workers = [];
    this.clock = 0;
    this._last = null; this._lastK = -1;
    for (const [i, b] of edits) this.remember(i, b);
  }
  bio = { get: () => 0 };
  /// The kind of ground here, as the animals know it (animals.js GROUND: 0 ocean … 10 mountain).
  biomeAt(x, z) {
    const c = this.chunk(Math.floor(x / CS), Math.floor(z / CS)), b = c.bio[(z & 15) * CS + (x & 15)], top = c.tops[(z & 15) * CS + (x & 15)];
    const hill = top > SL + 120;   // (30 m up)
    switch (BIOME_NAME[b]) {
      case 'sea': return 1; case 'beach': case 'mangrove': return 4; case 'oasis': return 5; case 'desert': return hill ? 9 : 6;
      case 'rock': case 'snow': case 'alpine': return 10; case 'forest': case 'jungle': case 'bamboo': return 8;
      case 'scrub': return 9; default: return hill ? 9 : 7;
    }
  }
  /// Which part of the ancient world this is, as the animals know it (animals.js LAND).
  landAt(x, z) {
    let kx = x / KM, kz = z / KM, id = this.mapId;
    if (this.map.parts) { id = geoLandAt(kx, kz) || 'mediterranean'; const v = landView(id); kx -= v[0]; kz -= v[1]; }
    switch (id) {
      case 'egypt': return 'egypt';
      case 'yucatan': return 'america';
      case 'mediterranean': return kz > 27 && kx < 37 ? 'africa' : kx > 37 && kz > 21 ? 'levant' : 'medit';
      default: return kx < 8 ? 'mesopotamia' : kx < 12.5 ? 'persia' : kx < 18.5 ? 'india' : kz > 28 ? 'seasia' : kz < 10 ? 'steppe' : 'china';
    }
  }
  idx(x, y, z) { return (y * this.n + z) * this.n + x; }
  unidx(i) { const n = this.n; return [i % n, Math.floor(i / (n * n)), Math.floor(i / n) % n]; }
  inb(x, z) { return x >= 0 && z >= 0 && x < this.n && z < this.n; }
  key(cx, cz) { return cx + ',' + cz; }
  chunkKey(x, z) { return Math.floor(x / CS) + ',' + Math.floor(z / CS); }
  remember(i, b) {
    const [x, , z] = this.unidx(i), k = this.chunkKey(x, z);
    let m = this.edits.get(k);
    if (!m) { m = new Map(); this.edits.set(k, m); }
    m.set(i, b);
  }
  /// Every change, for saving.
  allEdits() { const out = new Map(); for (const m of this.edits.values()) for (const [i, b] of m) out.set(i, b); return out; }

  // ---- chunks ----
  // A chunk keeps its blocks in sections 16 blocks high. A section that is all one block (all air, all stone, all
  // water: most of them) is kept as just that number; the rest as 16 × 16 × 16 numbers (16-bit: there are up to 1024 kinds of block).
  /// The chunk at (cx, cz), made now if need be.
  chunk(cx, cz) {
    const ck = cx * 100003 + cz;
    if (ck === this._lastK) return this._last;
    const k = this.key(cx, cz);
    let c = this.chunks.get(k);
    if (!c) c = this.accept(sectionize(genChunk(this.map, cx, cz)));
    c.used = this.clock;
    this._last = c; this._lastK = ck;
    return c;
  }
  has(cx, cz) { return this.chunks.has(this.key(cx, cz)); }
  /// Takes a freshly made chunk (from here or a worker): puts back the player's changes and finds its lights.
  accept(c) {
    const k = this.key(c.cx, c.cz);
    const old = this.chunks.get(k);
    if (old) return old;
    c.used = this.clock;
    this.chunks.set(k, c);
    this.pending.delete(k);
    const x0 = c.cx * CS, z0 = c.cz * CS, n = this.n;
    const ed = this.edits.get(k);
    if (ed) for (const [i, b] of ed) { const [x, y, z] = this.unidx(i); cset(c, x - x0, y, z - z0, b); }
    // Lights, the highest block, and the lowest place anyone has changed (for meshing only what can be seen).
    let lights = null, maxY = 0;
    for (let sy = 0; sy < c.secs.length; sy++) {
      const sec = c.secs[sy];
      if (sec === 0 || sec === undefined) continue;
      maxY = sy * 16 + 15;
      if (typeof sec === 'number') continue;
      let top = -1;
      for (let i = 0; i < 4096; i++) {
        const b = sec[i];
        if (!b) continue;
        top = i >> 8;
        if (GLOW[b] > 0) (lights ??= new Set()).add(((sy * 16 + (i >> 8)) * n + z0 + ((i >> 4) & 15)) * n + x0 + (i & 15));
      }
      maxY = sy * 16 + top;
    }
    if (lights) this.lights.set(k, lights);
    c.maxY = maxY;
    c.lowEdit = H;
    if (ed) for (const i of ed.keys()) c.lowEdit = Math.min(c.lowEdit, this.unidx(i)[1]);
    for (let lz = 0; lz < CS; lz++) for (let lx = 0; lx < CS; lx++) c.tops[lz * CS + lx] = this.scanTopIn(c, lx, lz);
    return c;
  }
  scanTopIn(c, lx, lz) {
    for (let sy = c.secs.length - 1; sy >= 0; sy--) {
      const sec = c.secs[sy];
      if (sec === 0 || sec === undefined) continue;
      if (typeof sec === 'number') { if (BLOCKS_SKY[sec]) return sy * 16 + 16; continue; }
      for (let y = 15; y >= 0; y--) if (BLOCKS_SKY[sec[(y * CS + lz) * CS + lx]]) return sy * 16 + y + 1;
    }
    return 0;
  }
  /// Ask the workers for the chunks around (x, z) that aren't made yet, nearest first.
  request(list) {
    if (!this.workers.length) return false;
    let w = 0;
    for (const [cx, cz] of list) {
      const k = this.key(cx, cz);
      if (this.chunks.has(k) || this.pending.has(k)) continue;
      if (this.pending.size > 64) break;
      this.pending.set(k, true);
      this.workers[w++ % this.workers.length].postMessage({ map: this.mapId, cx, cz });
    }
    return true;
  }
  startWorkers(n = 2) {
    for (let i = 0; i < n; i++) {
      const wk = new Worker(new URL('./chunkworker.js', import.meta.url), { type: 'module' });
      wk.postMessage({ kind: 'keep', cells: keepCells(), cells3: keepCells3(), cells4: keepCells4(), cells5: keepCells5() });   // (the old ground kept where a player had built: geo.js)
      wk.onmessage = (e) => {
        const c = e.data;
        if (c.map !== this.mapId) return;
        const k = this.key(c.cx, c.cz);
        if (this.chunks.has(k)) { this.pending.delete(k); return; }
        this.accept(c);
        this.onChunk?.(c.cx, c.cz);
      };
      this.workers.push(wk);
    }
  }
  stopWorkers() { for (const w of this.workers) w.terminate(); this.workers = []; this.pending.clear(); }
  /// Forget chunks nobody has needed for a while (keeping their edits, which come back with them).
  forget(keep) {
    if (this.chunks.size < keep) return;
    const list = [...this.chunks.entries()].sort((a, b) => a[1].used - b[1].used);
    for (let i = 0; i < list.length - keep; i++) {
      const [k] = list[i];
      if (list[i][1].used >= this.clock - 2) break;
      this.chunks.delete(k); this.lights.delete(k);
    }
    this._lastK = -1;
  }

  // ---- blocks ----
  get(x, y, z) {
    if (y < 0) return 20;
    if (y >= H || x < 0 || z < 0 || x >= this.n || z >= this.n) return 0;
    const c = this.chunk(Math.floor(x / CS), Math.floor(z / CS)), sec = c.secs[y >> 4];
    return typeof sec === 'number' ? sec : sec === undefined ? 0 : sec[(((y & 15) * CS) + (z & 15)) * CS + (x & 15)];
  }
  /// Like get, but never makes a chunk: unknown places read as `fallback`.
  peek(x, y, z, fallback = 0) {
    if (y < 0) return 20;
    if (y >= H || x < 0 || z < 0 || x >= this.n || z >= this.n) return 0;
    const c = this.chunks.get(this.key(Math.floor(x / CS), Math.floor(z / CS)));
    return c ? cget(c, x & 15, y, z & 15) : fallback;
  }
  solid(x, y, z) { return IS_SOLID[this.get(x, y, z)] === 1; }
  set(x, y, z, b) {
    if (!this.inb(x, z) || y < 0 || y >= H) return;
    const cx = Math.floor(x / CS), cz = Math.floor(z / CS), c = this.chunk(cx, cz), lx = x & 15, lz = z & 15;
    const old = cget(c, lx, y, lz);
    if (old === b) return;
    const i = this.idx(x, y, z), k = this.key(cx, cz);
    if (GLOW[old] > 0) this.lights.get(k)?.delete(i);
    cset(c, lx, y, lz, b);
    if (GLOW[b] > 0) { if (!this.lights.has(k)) this.lights.set(k, new Set()); this.lights.get(k).add(i); }
    const ti = lz * CS + lx;
    if (BLOCKS_SKY[b] && y + 1 > c.tops[ti]) c.tops[ti] = y + 1;
    else if (BLOCKS_SKY[old] && y + 1 === c.tops[ti]) c.tops[ti] = this.scanTopIn(c, lx, lz);
    this.remember(i, b);
    if (b && y > c.maxY) c.maxY = y;
    if (y < c.lowEdit) c.lowEdit = y;
  }
  /// Puts a box of the world back as the land first made it, forgetting any changes there (a cut tree grows back
  /// exactly as it was, a harvested field ripens again), so regrowing things never fill up the save.
  /// Calls `each(index)` for every block whose change was forgotten.
  revertBox(x0, y0, z0, x1, y1, z1, each) {
    for (let cz = Math.floor(z0 / CS); cz <= Math.floor(z1 / CS); cz++) for (let cx = Math.floor(x0 / CS); cx <= Math.floor(x1 / CS); cx++) {
      if (!this.has(cx, cz)) continue;
      const k = this.key(cx, cz), c = this.chunk(cx, cz), ed = this.edits.get(k);
      if (!ed) continue;
      let fresh = null;
      for (const i of [...ed.keys()]) {
        const [x, y, z] = this.unidx(i);
        if (x < x0 || x > x1 || y < y0 || y > y1 || z < z0 || z > z1) continue;
        fresh ??= sectionize(genChunk(this.map, cx, cz));
        const lx = x - cx * CS, lz = z - cz * CS, b = cget(fresh, lx, y, lz), old = cget(c, lx, y, lz);
        ed.delete(i);
        if (GLOW[old] > 0) this.lights.get(k)?.delete(i);
        cset(c, lx, y, lz, b);
        if (GLOW[b] > 0) { if (!this.lights.has(k)) this.lights.set(k, new Set()); this.lights.get(k).add(i); }
        if (b && y > c.maxY) c.maxY = y;
        c.tops[lz * CS + lx] = this.scanTopIn(c, lx, lz);
        each?.(i);
      }
    }
  }
  /// The heights worth meshing in a chunk: from just below the lowest ground (or dug hole) round it to its top.
  meshRange(cx, cz) {
    let lo = H, hi = 0;
    for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const c = this.chunk(cx + dx, cz + dz);
      if (dx === 0 && dz === 0) hi = c.maxY;
      lo = Math.min(lo, c.lowEdit - 1);
      for (let i = 0; i < CS * CS; i++) {
        // (the ground under the top: water tops sit on the bed, so this reaches the sea floor too)
        let y = c.tops[i] - 1;
        const lx = i & 15, lz = i >> 4;
        for (let b = cget(c, lx, y, lz); y > 0 && b && !IS_SOLID[b]; b = cget(c, lx, --y, lz)) { /* down through water and plants */ }
        if (y - 1 < lo) lo = y - 1;
      }
    }
    return [Math.max(0, lo), Math.min(H - 1, hi + 1)];
  }
  topAt(x, z) { const c = this.chunk(Math.floor(x / CS), Math.floor(z / CS)); return c.tops[(z & 15) * CS + (x & 15)]; }
  get top() { const w = this; return { get length() { return w.n * w.n; } }; }
  scanTop(x, z) { return this.topAt(x, z); }
  groundY(x, z, below = H - 1) {
    if (!this.inb(x, z)) return 0;
    const c = this.chunk(Math.floor(x / CS), Math.floor(z / CS)), lx = x & 15, lz = z & 15;
    for (let y = Math.min(below, H - 1, c.maxY + 1); y >= 0; y--) {
      const b = cget(c, lx, y, lz);
      if (IS_SOLID[b]) return y + (BLOCKS[b].topY ?? 1);
    }
    return 0;
  }
  /// The ground height without making the chunk: from the map's shape (ignores the player's changes and trees).
  roughGround(x, z) { return this.has(Math.floor(x / CS), Math.floor(z / CS)) ? this.groundY(x, z) : column(this.map, x, z).y; }
  hasWater(x, z) { return IS_WATER[this.get(x, SL - 1, z)] === 1; }
  skyOpen(x, y, z) { return !this.inb(x, z) || y >= this.topAt(x, z); }
  skyLight(x, y, z) {
    if (this.skyOpen(x, y, z)) return 1;
    for (let r = 1; r <= 5; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      if (Math.abs(dx) !== r && Math.abs(dz) !== r) continue;
      if (this.skyOpen(x + dx, y, z + dz)) return SKY_FALLOFF[r];
    }
    return SKY_FALLOFF[6];
  }
  nearestLand(x0, z0) {
    for (let r = 0; r < 120; r++) for (let dz = -r; dz <= r; dz += r ? 1 : 1) for (let dx = -r; dx <= r; dx++) {
      if (Math.abs(dx) !== r && Math.abs(dz) !== r) continue;
      const x = x0 + dx, z = z0 + dz;
      if (x < 2 || z < 2 || x >= this.n - 2 || z >= this.n - 2) continue;
      const g = Math.floor(this.groundY(x, z)), at = this.get(x, g, z);
      if (g > SL && !this.hasWater(x, z) && (at === 0 || IS_CROSS[at]) && !this.solid(x, g + 1, z) && !this.solid(x, g + 2, z) && !this.solid(x, g + 3, z)) return [x, z];
    }
    return [x0, z0];
  }
}

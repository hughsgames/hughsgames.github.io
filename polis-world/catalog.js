// Polis World 2 (December 2026): William's list of materials, tools, food and clothes.
//
// Everything new lives here as plain data, so the blocks (engine.js), the items and recipes (items.js) and the pictures
// all read from one place. This file imports nothing, so the chunk workers can use it too.
//
// New pictures get numbers from 144 up and new blocks from 165 up, in the order they are listed. A saved world stores
// block numbers, so only ever ADD to the end of these lists: never reorder or remove anything.

// ---------- the pictures ----------
// Each is a 10 × 10 pixel picture (the game softens the pixels when it draws them). `each(t, fn)` paints one: fn(x, y, r)
// returns [rgb, alpha] for each pixel, r a steady random number for that pixel.
export const NEW_TILES = [];
const P = {};          // key → painter(t, kit)
function tile(key, painter) { NEW_TILES.push(key); P[key] = painter; }

const WOODS = {
  // planks colour, bark colour, leaf colour, name
  birch: [0xd8c89a, 0xe8e4da, 0x6f9a45, 'Birch'],
  spruce: [0x7a5432, 0x4a3420, 0x2f5a3a, 'Spruce'],
  jungle: [0xa8744a, 0x5b6b38, 0x2c6b28, 'Jungle'],
  acacia: [0xc06a38, 0x8a6a3c, 0x7d9a4c, 'Acacia'],
  cherry: [0xe2a8a0, 0x6e3b46, 0xf2a9c4, 'Cherry'],
  ginkgo: [0xd8c070, 0x8d8169, 0xd8c445, 'Ginkgo'],
  bamboo: [0xd8c860, 0x9ec748, 0x7ab040, 'Bamboo'],
  mangrove: [0x8a3a30, 0x5a4434, 0x3f6a2a, 'Mangrove'],
  palm: [0xc8a46a, 0xa08050, 0x5a9a3a, 'Palm'],
};
export const WOOD_KEYS = Object.keys(WOODS);
const OAK = [0xa8783e, 0x6b4a2b, 0x3f7a2f, 'Oak'];

// --- small painting helpers (kit: { each, hex, shade, rnd, clear }) ---
const speck = (base, v = 0.14, dots = null) => (t, k) => k.each(t, (x, y, r) => {
  if (dots && k.rnd(t, x, y, 9) < dots[1]) return [k.shade(k.hex(dots[0]), 0.9 + r * 0.2)];
  return [k.shade(k.hex(base), 1 - v / 2 + r * v)];
});
const planks = (base) => (t, k) => k.each(t, (x, y, r) => {
  const row = Math.floor(y / 3.4), seam = y === 3 || y === 6 || y === 9, joint = x === ((row * 4 + 2) % 10);
  return [k.shade(k.hex(base), (seam || joint ? 0.72 : 1) * (0.93 + r * 0.12) * (y % 3 === 0 ? 1.06 : 1))];
});
const bark = (base) => (t, k) => k.each(t, (x, y, r) => [k.shade(k.hex(base), (x % 4 === 0 ? 0.76 : x % 4 === 2 ? 1.1 : 1) * (0.92 + r * 0.14))]);
const birchBark = () => (t, k) => k.each(t, (x, y, r) => [k.rnd(t, x >> 1, y, 2) < 0.18 ? k.hex(0x2a2622) : k.shade(k.hex(0xe8e4da), 0.92 + r * 0.1)]);
const leaves = (base, spot = null) => (t, k) => k.each(t, (x, y, r) => {
  if (r < 0.08) return k.clear;
  if (spot && k.rnd(t, x >> 1, y >> 1, 3) < 0.15) return [k.hex(spot)];
  return [k.shade(k.hex(base), 0.8 + r * 0.38)];
});
const bricks = (base, mortar, rows = 4) => (t, k) => k.each(t, (x, y, r) => {
  const h = 10 / rows, row = Math.floor(y / h), mor = Math.floor((y + 1) % h) === 0 || (x + (row % 2) * 2) % 5 === 4;
  return mor ? [k.shade(k.hex(mortar), 0.95 + r * 0.1)] : [k.shade(k.hex(base), (y % h === 0 ? 1.08 : 1) * (0.92 + r * 0.14))];
});
const ore = (stone, fleck, n = 0.2) => (t, k) => k.each(t, (x, y, r) => {
  const blob = k.rnd(t, x >> 1, y >> 1, 4) < n && k.rnd(t, x, y, 5) < 0.75;
  return blob ? [k.shade(k.hex(fleck), 0.85 + r * 0.35)] : [k.shade(k.hex(stone), 0.9 + r * 0.16)];
});
const metal = (base) => (t, k) => k.each(t, (x, y, r) => {
  const edge = x === 0 || y === 0 ? 1.28 : x === 9 || y === 9 ? 0.7 : 1, sheen = Math.abs(x - y) <= 1 ? 1.12 : 1;
  return [k.shade(k.hex(base), edge * sheen * (0.96 + r * 0.06))];
});
const gem = (base) => (t, k) => k.each(t, (x, y, r) => {
  const f = ((x + y) % 4 < 2 ? 1.18 : 0.86) * ((x - y + 20) % 5 === 0 ? 1.2 : 1), edge = x === 0 || y === 0 || x === 9 || y === 9;
  return [k.shade(k.hex(base), (edge ? 0.7 : f) * (0.95 + r * 0.08))];
});
const cloth = (base) => (t, k) => k.each(t, (x, y, r) => [k.shade(k.hex(base), ((x + y) % 2 ? 0.9 : 1.05) * (0.96 + r * 0.06))]);
const silk = (base) => (t, k) => k.each(t, (x, y, r) => [k.shade(k.hex(base), (1 + 0.22 * Math.sin((x + y) * 0.8)) * (x % 2 ? 0.96 : 1.02) * (0.97 + r * 0.05))]);
const wool = (base) => (t, k) => k.each(t, (x, y, r) => [k.shade(k.hex(base), (k.rnd(t, x >> 1, y >> 1, 1) < 0.5 ? 0.92 : 1.04) * (0.94 + r * 0.1))]);
const marble = (base, vein) => (t, k) => k.each(t, (x, y, r) => {
  const v = Math.abs(Math.sin((x * 0.7 + y * 0.45) + Math.sin(y * 0.9) * 1.6)) < 0.16;
  return [v ? k.shade(k.hex(vein), 0.95 + r * 0.1) : k.shade(k.hex(base), 0.95 + r * 0.08)];
});
const doorLow = (base) => (t, k) => k.each(t, (x, y, r) => {
  if (x === 0 || x === 9 || y === 9) return [k.shade(k.hex(base), 0.55)];
  if (x === 7 && (y === 1 || y === 2)) return [k.hex(0x8a8f96)];
  return [k.shade(k.hex(base), (x % 3 === 0 ? 0.8 : 1) * (0.95 + r * 0.08))];
});
const doorUp = (base) => (t, k) => k.each(t, (x, y, r) => {
  if (x === 0 || x === 9 || y === 0) return [k.shade(k.hex(base), 0.55)];
  if (y >= 2 && y <= 5 && x >= 2 && x <= 7) return y === 2 || x === 2 || x === 7 ? [k.shade(k.hex(base), 0.55)] : [k.hex(0xb8d8ec), 150];
  return [k.shade(k.hex(base), (x % 3 === 0 ? 0.8 : 1) * (0.95 + r * 0.08))];
});
const ladderT = (base) => (t, k) => k.each(t, (x, y, r) => (x === 1 || x === 8 || y % 3 === 1 ? [k.shade(k.hex(base), (x === 1 || x === 8 ? 0.85 : 1.05) * (0.93 + r * 0.12))] : k.clear));
const sapling = (leaf, trunk = 0x6a4a2a) => (t, k) => k.each(t, (x, y, r) => {
  if (x >= 4 && x <= 5 && y >= 5) return [k.shade(k.hex(trunk), 0.9 + r * 0.2)];
  const d = Math.hypot(x - 4.5, y - 3.2);
  return d < 3.3 && r > 0.15 ? [k.shade(k.hex(leaf), 0.8 + r * 0.4)] : k.clear;
});
// A plant drawn as a cross: green stems, and flowers or berries on top.
const flower = (petal, centre = null, stem = 0x4c8a32, tall = 4) => (t, k) => k.each(t, (x, y, r) => {
  const head = y >= 1 && y <= tall && Math.hypot(x - 4.5, y - (tall + 1) / 2) < 2.3;
  if (head) return centre && Math.hypot(x - 4.5, y - (tall + 1) / 2) < 0.9 ? [k.hex(centre)] : [k.shade(k.hex(petal), 0.85 + r * 0.3)];
  if ((x === 4 || x === 5) && y > tall) return [k.shade(k.hex(stem), 0.9 + r * 0.2)];
  if (y > 6 && ((x === 2 && y === 7) || (x === 7 && y === 8) || (x === 3 && y === 8) || (x === 6 && y === 7))) return [k.hex(stem)];
  return k.clear;
});
const bushT = (leaf, berry = null) => (t, k) => k.each(t, (x, y, r) => {
  const d = Math.hypot(x - 4.5, (y - 5) * 1.2);
  if (d > 4.6 || r < 0.08) return k.clear;
  if (berry && k.rnd(t, x, y, 6) < 0.14) return [k.hex(berry)];
  return [k.shade(k.hex(leaf), 0.78 + r * 0.42)];
});
const grassT = (base, h = 5) => (t, k) => k.each(t, (x, y, r) => {
  const blade = (x % 2 === 0 || x === 5) && y >= 10 - h - (k.rnd(t, x, 0, 4) * 3 | 0);
  return blade ? [k.shade(k.hex(base), 0.8 + r * 0.4)] : k.clear;
});
const cropT = (stem, head, headRows = 3) => (t, k) => k.each(t, (x, y, r) => {
  const st = x % 3 === 1;
  if (!st) return k.clear;
  if (y < headRows) return [k.shade(k.hex(head), 0.85 + r * 0.3)];
  return [k.shade(k.hex(stem), 0.85 + r * 0.25)];
});
const vineT = (base, thick = false) => (t, k) => k.each(t, (x, y, r) => {
  const strand = thick ? (x === 3 + (y % 3 === 0 ? 1 : 0) || x === 6 - (y % 4 === 0 ? 1 : 0)) : (x === 1 || x === 4 || x === 7) && k.rnd(t, x, y >> 2, 8) < 0.85;
  if (!strand && !(r < 0.06)) return k.clear;
  return [k.shade(k.hex(base), 0.8 + r * 0.4)];
});
const shelf = (books, wood) => (t, k) => k.each(t, (x, y, r) => {
  if (x === 0 || x === 9 || y === 0 || y === 4 || y === 5 || y === 9) return [k.shade(k.hex(wood), 0.9 + r * 0.1)];
  const b = books[Math.floor(k.rnd(t, x, y < 5 ? 0 : 1, 3) * books.length)];
  return [k.shade(k.hex(b), (y === 1 || y === 6 ? 1.15 : 1) * (0.9 + r * 0.12))];
});
const fluted = (base) => (t, k) => k.each(t, (x, y, r) => [k.shade(k.hex(base), (x % 3 === 0 ? 0.78 : x % 3 === 1 ? 1.08 : 1) * (0.96 + r * 0.06))]);
const capital = (base, kind) => (t, k) => k.each(t, (x, y, r) => {
  let f = 1;
  if (kind === 'doric') f = y < 3 ? 1.1 : y === 3 ? 0.7 : x % 3 === 0 ? 0.8 : 1;
  if (kind === 'tuscan') f = y < 2 ? 1.08 : y === 2 ? 0.75 : 1;
  if (kind === 'ionic') f = y < 4 && (Math.hypot(x - 1.5, y - 2) < 1.6 || Math.hypot(x - 7.5, y - 2) < 1.6) ? ((x + y) % 2 ? 0.7 : 1.1) : x % 3 === 0 ? 0.8 : 1;
  if (kind === 'corinthian') { if (y < 6 && k.rnd(t, x, y, 2) < 0.5) return [k.shade(k.hex(0xd8d0b0), 0.85 + r * 0.3)]; f = x % 3 === 0 ? 0.8 : 1; }
  if (kind === 'composite') { if (y < 3 && (Math.hypot(x - 1.5, y - 1.5) < 1.5 || Math.hypot(x - 7.5, y - 1.5) < 1.5)) return [k.shade(k.hex(base), (x + y) % 2 ? 0.7 : 1.1)]; if (y >= 3 && y < 6 && k.rnd(t, x, y, 2) < 0.45) return [k.shade(k.hex(0xd8d0b0), 0.85 + r * 0.3)]; f = x % 3 === 0 ? 0.8 : 1; }
  return [k.shade(k.hex(base), f * (0.96 + r * 0.06))];
});
const chestFront = (wood) => (t, k) => k.each(t, (x, y, r) => {
  if (x === 0 || x === 9 || y === 0 || y === 9 || y === 3) return [k.hex(0x3a3a40)];
  if ((x === 4 || x === 5) && y >= 3 && y <= 5) return [k.hex(0xd8b040)];
  return [k.shade(k.hex(wood), (y % 3 === 0 ? 0.85 : 1) * (0.92 + r * 0.14))];
});
const chestTop = (wood) => (t, k) => k.each(t, (x, y, r) => (x === 0 || x === 9 || y === 0 || y === 9 ? [k.hex(0x3a3a40)] : [k.shade(k.hex(wood), (x % 3 === 0 ? 0.85 : 1) * (0.92 + r * 0.14))]));

// ----- the list of new pictures -----
for (const [w, [pl, bk, lf]] of Object.entries(WOODS)) {
  tile(w + 'Planks', w === 'bamboo' ? (t, k) => k.each(t, (x, y, r) => [k.shade(k.hex(pl), (x % 3 === 0 ? 0.74 : x % 3 === 1 ? 1.1 : 1) * (y === 4 ? 0.82 : 1) * (0.94 + r * 0.1))]) : planks(pl));
  tile(w + 'DoorLow', doorLow(pl)); tile(w + 'DoorUp', doorUp(pl)); tile(w + 'Ladder', ladderT(pl));
}
tile('mangroveSide', bark(0x5a4434)); tile('mangroveLeaves', leaves(0x3f6a2a)); tile('birchBark', birchBark());
tile('messyCobble', (t, k) => k.each(t, (x, y, r) => { const s = k.rnd(t, x >> 1, (y + (x >> 2)) >> 1, 7); return [k.shade(k.hex(s < 0.3 ? 0x6e6e6c : s < 0.6 ? 0x8a8a86 : 0x9e9c96), (k.rnd(t, x, y, 2) < 0.15 ? 0.6 : 1) * (0.9 + r * 0.16))]; }));
tile('andesite', speck(0x8a8c8a, 0.16, [0x6a6c6a, 0.2])); tile('diorite', speck(0xd8d6d0, 0.1, [0x5a5a58, 0.16]));
tile('mud', speck(0x4a3a2c, 0.14, [0x3a2c20, 0.2])); tile('coarseDirt', speck(0x7a5a3a, 0.2, [0x8a8a86, 0.18]));
tile('pathTop', speck(0x9a7a4a, 0.12, [0x7a6040, 0.15]));
tile('pathSide', (t, k) => k.each(t, (x, y, r) => [k.shade(k.hex(y < 2 ? 0x9a7a4a : 0x7a5434), 0.9 + r * 0.16)]));
tile('orchid', flower(0xd070d8, 0xf0e070)); tile('goldenrod', flower(0xe8c030, null, 0x5a8a30, 5)); tile('rose', flower(0xc8202a, 0x801018));
tile('thornBush', bushT(0x5a6a30, 0x2a2010)); tile('bush', bushT(0x3f7a2f)); tile('blueberryBush', bushT(0x3a6a3a, 0x3a48a8));
tile('shortGrass', grassT(0x6aa040, 3)); tile('heliconia', flower(0xe83a20, 0xf0d020, 0x3a8a30, 6)); tile('bananaPlant', (t, k) => k.each(t, (x, y, r) => {
  if ((x === 4 || x === 5) && y >= 4) return [k.shade(k.hex(0x7a9a40), 0.9 + r * 0.2)];
  if (y < 5 && Math.abs(x - 4.5) > y * 0.6 - 0.5 && r > 0.1) return [k.shade(k.hex(0x4aa03a), 0.8 + r * 0.4)];
  if (y >= 3 && y <= 5 && x >= 5 && x <= 7) return [k.hex(0xe8d040)];
  return k.clear;
}));
tile('whiteLotus', flower(0xf4f0ea, 0xe8c030, 0x3a7a3a, 3)); tile('pinkLotus', flower(0xf0a0c0, 0xe8c030, 0x3a7a3a, 3)); tile('blueLotus', flower(0x6a90e0, 0xe8c030, 0x3a7a3a, 3));
tile('lilyPad', (t, k) => k.each(t, (x, y, r) => { const d = Math.hypot(x - 4.5, y - 4.5); if (d > 4.6 || (Math.abs(Math.atan2(y - 4.5, x - 4.5) - 0.6) < 0.35 && d > 0.5)) return k.clear; return [k.shade(k.hex(0x3f8a3a), 0.85 + r * 0.3)]; }));
tile('saffron', flower(0x9a60d0, 0xd82a10, 0x4c8a32, 3)); tile('spicePlant', bushT(0x5a8a3a, 0xa83a20));
tile('rice', cropT(0x7aa040, 0xd8d090)); tile('barley', cropT(0x9a9a40, 0xd8c070, 4)); tile('cotton', bushT(0x4a7a3a, 0xf8f8f0));
tile('grapeVine', (t, k) => k.each(t, (x, y, r) => { if (x === 4 || (y === 2 && x > 1 && x < 8)) return [k.shade(k.hex(0x6a4a2a), 0.9 + r * 0.2)]; if (y > 3 && y < 8 && Math.abs(x - 6.5) < 1.6 && r > 0.2) return [k.shade(k.hex(0x5a2a6a), 0.8 + r * 0.4)]; if (y < 5 && r < 0.4) return [k.shade(k.hex(0x4c8a32), 0.85 + r * 0.3)]; return k.clear; }));
tile('mushroom', (t, k) => k.each(t, (x, y, r) => { if (y >= 2 && y <= 4 && Math.abs(x - 4.5) < 3.6 - (y === 2 ? 1 : 0)) return [k.rnd(t, x, y, 1) < 0.2 ? k.hex(0xf0ece0) : k.shade(k.hex(0xb83a2a), 0.9 + r * 0.2)]; if ((x === 4 || x === 5) && y > 4 && y < 9) return [k.hex(0xece6d6)]; return k.clear; }));
tile('hangingVine', vineT(0x4a9a3a)); tile('kudzu', vineT(0x5aa84a)); tile('deadVine', vineT(0x8a6a40));
for (const [w, c] of [['oak', OAK[2]], ['birch', WOODS.birch[2]], ['spruce', WOODS.spruce[2]], ['jungle', WOODS.jungle[2]], ['acacia', WOODS.acacia[2]], ['cherry', 0xf2a9c4], ['ginkgo', 0xd8c445], ['mangrove', WOODS.mangrove[2]]]) tile(w + 'Sapling', sapling(c));
tile('silverBlock', metal(0xc8ccd4)); tile('emeraldBlock', gem(0x1fae5c)); tile('diamondBlock', gem(0xa8e4f2)); tile('ironBlock', metal(0xb5bcc4));
tile('lapisBlock', gem(0x2a4ab0)); tile('orichalcumBlock', metal(0xd89a50)); tile('copperBlock', metal(0xc8703a));
tile('silverOre', ore(0x8a8a88, 0xe8ecf0)); tile('malachiteOre', ore(0x8a8a88, 0x1f9a6a)); tile('lapisOre', ore(0x8a8a88, 0x2a4ab0));
tile('bookShelf', shelf([0x8a2a2a, 0x2a4a8a, 0x3a6a3a, 0xa88a3a, 0x5a3a6a], 0x8a6a42)); tile('bambooShelf', shelf([0xece2c4, 0xd8c890, 0xc8b880], 0x9ec748));
tile('cyclopean', (t, k) => k.each(t, (x, y, r) => { const cells = [[2, 2], [7, 1], [1, 7], [6, 6], [9, 8], [4, 9]]; let d1 = 99, d2 = 99; for (const [cx, cy] of cells) { const d = Math.hypot(x - cx, y - cy); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; } return d2 - d1 < 0.8 ? [k.hex(0x4a4640)] : [k.shade(k.hex(0x9a948a), 0.88 + r * 0.18)]; }));
tile('greenGlazed', bricks(0x3f9a5a, 0xd8d0b0)); tile('yellowGlazed', bricks(0xe2b23a, 0xd8d0b0));
tile('cherryChestFront', chestFront(WOODS.cherry[0])); tile('cherryChestTop', chestTop(WOODS.cherry[0]));
tile('jungleChestFront', chestFront(WOODS.jungle[0])); tile('jungleChestTop', chestTop(WOODS.jungle[0]));
tile('blastFront', (t, k) => k.each(t, (x, y, r) => { if (y >= 5 && y <= 8 && x >= 2 && x <= 7) return [y === 5 ? k.hex(0x2a2a2a) : k.shade(k.hex(0x1a1a1e), 0.9 + r * 0.3)]; return [k.shade(k.hex(y < 2 ? 0x5a5a60 : 0x7a7a80), (x % 5 === 0 || y % 3 === 0 ? 0.8 : 1) * (0.9 + r * 0.14))]; }));
tile('blastTop', metal(0x6a6a70));
tile('loomSide', (t, k) => k.each(t, (x, y, r) => { if (x === 0 || x === 9 || y === 0 || y === 9) return [k.shade(k.hex(0x8a6a42), 0.9 + r * 0.14)]; return [k.shade(k.hex((x + y) % 2 ? 0xc84a3a : 0xe8dcc0), 0.92 + r * 0.1)]; }));
tile('loomTop', planks(0x8a6a42));
tile('hayTop', (t, k) => k.each(t, (x, y, r) => [k.shade(k.hex(0xd8b850), (Math.hypot(x - 4.5, y - 4.5) % 2 < 1 ? 0.88 : 1.06) * (0.92 + r * 0.14))]));
tile('haySide', (t, k) => k.each(t, (x, y, r) => [k.shade(k.hex(y === 2 || y === 7 ? 0x8a3a2a : 0xd8b850), (x % 2 ? 0.9 : 1.05) * (0.92 + r * 0.14))]));
tile('barrelTop', (t, k) => k.each(t, (x, y, r) => [k.shade(k.hex(Math.hypot(x - 4.5, y - 4.5) > 4 ? 0x4a4a50 : 0x8a6038), (x % 3 === 0 ? 0.85 : 1) * (0.92 + r * 0.12))]));
tile('barrelSide', (t, k) => k.each(t, (x, y, r) => [k.shade(k.hex(y === 1 || y === 8 ? 0x4a4a50 : 0x8a6038), (x % 3 === 0 ? 0.8 : 1) * (0.92 + r * 0.12))]));
tile('ovenFront', (t, k) => k.each(t, (x, y, r) => { const d = Math.hypot(x - 4.5, (y - 7) * 1.1); if (d < 2.6 && y >= 5) return [k.shade(k.hex(0xe86a20), 0.8 + r * 0.5)]; return [k.shade(k.hex(0xa86a4a), ((x + (y >> 1) * 2) % 4 === 0 ? 0.82 : 1) * (0.9 + r * 0.16))]; }));
tile('moss', speck(0x4a7a2a, 0.24, [0x6a9a3a, 0.2]));
tile('whiteWool', wool(0xf2efe6)); tile('silkCarpet', (t, k) => k.each(t, (x, y, r) => { const b = x === 0 || y === 0 || x === 9 || y === 9, m = Math.abs(x - 4.5) + Math.abs(y - 4.5) < 3; return [k.shade(k.hex(b ? 0xd8b040 : m ? 0x2a4a9a : 0xa82a2a), 0.94 + r * 0.08)]; }));
tile('tradersCarpet', (t, k) => k.each(t, (x, y, r) => { const s = (x + y) % 4 < 2, b = x === 0 || y === 0 || x === 9 || y === 9; return [k.shade(k.hex(b ? 0x2a2a3a : s ? 0xc8702a : 0x6a2a2a), 0.92 + r * 0.1)]; }));
tile('candle', (t, k) => k.each(t, (x, y, r) => { if (y < 3 && x >= 4 && x <= 5) return [k.hex(y === 0 ? 0xfff0a0 : 0xff9a2a)]; if (y >= 3 && x >= 3 && x <= 6) return [k.shade(k.hex(0xf0e8c8), x === 3 ? 1.1 : 0.95)]; return k.clear; }));
for (const o of ['doric', 'ionic', 'corinthian', 'composite', 'tuscan']) tile(o + 'Top', capital(0xece6dc, o));
tile('flutedSide', fluted(0xece6dc)); tile('plainColumn', (t, k) => k.each(t, (x, y, r) => [k.shade(k.hex(0xe2d8c4), (x === 0 ? 0.8 : x === 9 ? 0.85 : 1) * (0.95 + r * 0.08))]));
tile('yellowMarble', marble(0xe8d48a, 0xb89a4a)); tile('whiteMarble2', marble(0xf2f0ea, 0xa8a8a8));
tile('romanConcrete', speck(0xb8b0a0, 0.18, [0x8a7a6a, 0.22]));
tile('blueJade', gem(0x4a8ab0)); tile('orangeJade', gem(0xd8843a));
for (const [k2, c] of [['red', 0xc02a2a], ['blue', 0x2a5ab0], ['green', 0x2a8a4a], ['orange', 0xe0802a], ['tyrian', 0x6a1a5a]]) tile(k2 + 'Silk', silk(c));
tile('woodBeam', (t, k) => k.each(t, (x, y, r) => [k.shade(k.hex(0x7a5232), (y === 0 || y === 9 ? 0.7 : y % 3 === 0 ? 0.88 : 1) * (0.92 + r * 0.12))]));
tile('thatch', (t, k) => k.each(t, (x, y, r) => [k.shade(k.hex(0xc8a85a), (y % 3 === 2 ? 0.72 : 1) * ((x + (y >> 1)) % 2 ? 0.92 : 1.06) * (0.9 + r * 0.16))]));
tile('clayTiles', (t, k) => k.each(t, (x, y, r) => { const row = y % 3, rib = (x + (y / 3 | 0)) % 3 === 0; return [k.shade(k.hex(0xb85a32), (row === 0 ? 1.15 : row === 2 ? 0.72 : 1) * (rib ? 0.82 : 1) * (0.94 + r * 0.1))]; }));
tile('frieze', (t, k) => k.each(t, (x, y, r) => { if (y < 2 || y > 7) return [k.shade(k.hex(0xece6dc), (y === 1 || y === 8 ? 0.8 : 1) * (0.96 + r * 0.06))]; const fig = Math.abs(x - 2) < 1 && y > 2 || Math.abs(x - 7) < 1 && y > 3 || (y === 3 && x > 1 && x < 4); return [k.shade(k.hex(fig ? 0xf8f4ee : 0x8a9ab0), 0.95 + r * 0.08)]; }));
tile('millSide', (t, k) => k.each(t, (x, y, r) => { const d = Math.hypot(x - 4.5, y - 4.5); if (d < 4.3 && d > 3.3) return [k.hex(0x5a5a5a)]; if (d < 1.2) return [k.hex(0x3a3a3a)]; if (d < 3.3) return [k.shade(k.hex(0xa8a49a), ((Math.atan2(y - 4.5, x - 4.5) * 4 / Math.PI + 8) | 0) % 2 ? 0.88 : 1.04)]; return [k.shade(k.hex(0x8a6a42), 0.92 + r * 0.12)]; }));
tile('dyedRed', cloth(0xa82030)); tile('saffronCloth', cloth(0xe8a020)); tile('indigoCloth', cloth(0x2a2a7a)); tile('malachiteCloth', cloth(0x1f8a5a)); tile('tyrianCloth', cloth(0x5a1a4a)); tile('linenCloth', cloth(0xe8e0c8));
tile('packedEarth', (t, k) => k.each(t, (x, y, r) => [k.shade(k.hex(0x9a7a52), (y % 2 === 1 ? 0.88 : 1) * (0.92 + r * 0.12))]));
tile('bell', metal(0xb07a3a)); tile('potClay', (t, k) => k.each(t, (x, y, r) => [k.shade(k.hex(0xb86a3a), (y === 2 ? 0.7 : y === 5 ? 1.15 : 1) * (0.92 + r * 0.12))]));
tile('glassPane', (t, k) => k.each(t, (x, y) => (x === 0 || y === 0 || x === 9 || y === 9 ? [k.hex(0xd8e8f0)] : x === y || x === y + 1 ? [k.hex(0xf4fbff), 190] : [k.hex(0xb8d8ec), 60])));
tile('bannerRed', (t, k) => k.each(t, (x, y, r) => { if (y >= 4 && y <= 6 && Math.abs(x - 4.5) < 2) return [k.hex(0xe8c040)]; return [k.shade(k.hex(0xa82a2a), (x % 2 ? 0.94 : 1.03) * (0.95 + r * 0.08))]; }));
tile('signBoard', planks(0xb88a52));
tile('hiveBox', (t, k) => k.each(t, (x, y, r) => [k.shade(k.hex(y % 3 === 0 ? 0x8a6a3a : 0xd8b860), (x === 0 || x === 9 ? 0.8 : 1) * (0.92 + r * 0.12))]));
tile('tubeCoral2', (t, k) => k.each(t, (x, y, r) => (x % 3 !== 2 && y > (x * 7 % 4) ? [k.shade(k.hex(0x3a5ad8), 0.85 + r * 0.3)] : k.clear)));
tile('automatonSide', metal(0xa8743a));
tile('teaBush', bushT(0x2f6a2a, 0x8ab04a)); tile('indigoBush', bushT(0x2a5a3a, 0x3a3a8a));
tile('palmFrondLeaves', leaves(0x5a9a3a)); tile('oakSign', planks(0xa8783e));
// December 2026: bamboo mosaic, natural tar, and red and green algae.
tile('bambooMosaic', (t, k) => k.each(t, (x, y, r) => { const q = ((x >> 2) + (y >> 2)) % 2, edge = q ? x % 5 === 4 : y % 5 === 4; return [k.shade(k.hex(q ? 0xd8c860 : 0xc8b450), (edge ? 0.7 : (q ? (x % 2 ? 0.94 : 1.06) : (y % 2 ? 0.94 : 1.06))) * (0.94 + r * 0.1))]; }));
tile('naturalTar', (t, k) => k.each(t, (x, y, r) => { const s = Math.sin(x * 0.9 + Math.sin(y * 0.7) * 2) + Math.cos(y * 0.8 + x * 0.3); return [k.shade(k.hex(0x1a1612), (s > 1.2 ? 2.4 : s > 0.6 ? 1.4 : 1) * (0.9 + r * 0.2))]; }));
// December 13: bromeliads (they grow on tree branches), pineapple plants, and melons (and the cactus fruit you eat).
tile('bromeliad', (t, k) => k.each(t, (x, y, r) => { const u = x - 4.5, v = 9 - y; if (Math.abs(u) < 0.9 && v > 3 && v < 8) return [k.shade(k.hex(0xd8282a), 0.85 + r * 0.3)]; const ang = Math.atan2(Math.abs(u), v); return v > 0 && v < 6 - ang * 2 && (Math.round(ang * 6) % 2 === 0 || v < 2) ? [k.shade(k.hex(0x4a8a3a), 0.8 + r * 0.35)] : k.clear; }));
tile('pineapplePlant', (t, k) => k.each(t, (x, y, r) => { const fx = (x - 4.5) / 1.8, fy = (y - 4) / 2.2; if (fx * fx + fy * fy < 1) return [k.shade(k.hex((x + y) % 2 ? 0xc89a30 : 0xa87a28), 0.9 + r * 0.2)]; if (y < 2 && Math.abs(x - 4.5) < 1.5) return [k.hex(0x4a7a3a)]; const u = x - 4.5, v = 9 - y; return v >= 0 && v < 4 && Math.abs(u) > v * 0.5 && Math.abs(u) < v * 1.6 + 0.5 ? [k.shade(k.hex(0x6a8a5a), 0.85 + r * 0.3)] : k.clear; }));
tile('melonSide', (t, k) => k.each(t, (x, y, r) => [k.shade(k.hex(x % 3 === 0 ? 0x3a7a2a : 0x6aa83a), 0.88 + r * 0.24)]));
tile('melonTop', (t, k) => k.each(t, (x, y, r) => { const d = Math.hypot(x - 4.5, y - 4.5); return [k.shade(k.hex(d < 1 ? 0x8a6a3a : Math.floor(d * 1.4) % 2 ? 0x3a7a2a : 0x6aa83a), 0.88 + r * 0.24)]; }));
// December 13 (2): the burnt village: charred boards, a burnt beam, and ash.
tile('charredPlanks', (t, k) => k.each(t, (x, y, r) => { const seam = y % 3 === 2, ember = r > 0.985 && !seam; return [ember ? k.shade(k.hex(0x9a3a1a), 0.9 + r * 0.2) : k.shade(k.hex(0x2a221c), (seam ? 0.55 : (x + (y >> 2) * 3) % 5 === 0 ? 0.75 : 1) * (0.8 + r * 0.45))]; }));
tile('charredLog', (t, k) => k.each(t, (x, y, r) => { const crack = (x * 3 + y * 5) % 17 === 0 && r > 0.4; return [crack ? k.shade(k.hex(0x8a3418), 0.8 + r * 0.3) : k.shade(k.hex(0x221c18), (x % 3 === 0 ? 0.72 : 1.05) * (y % 4 === 0 ? 0.85 : 1) * (0.85 + r * 0.3))]; }));
tile('ashes', speck(0x8a8682, 0.16, [0x5a5652, 0.25]));
// December 13 (3): bamboo as a single solid stalk (its side, its cut end, and the leafy tip of each cane), and the
// banana plant's trunk (really a stem of rolled-up leaf stalks).
tile('bambooStalk', (t, k) => k.each(t, (x, y, r) => { const node = y === 0 || y === 5, ring = y === 1 || y === 6; return [k.shade(k.hex(node ? 0x8a9a40 : 0x7ab040), (node ? 0.8 : ring ? 1.15 : x % 3 === 1 ? 1.06 : 0.96) * (0.94 + r * 0.1))]; }));
tile('bambooTop', (t, k) => k.each(t, (x, y, r) => { const d = Math.hypot(x - 4.5, y - 4.5); return [k.shade(k.hex(d > 3.6 ? 0x6aa03a : d > 2.6 ? 0x9ec748 : 0xe8e0b0), 0.9 + r * 0.15)]; }));
tile('bambooSprig', (t, k) => k.each(t, (x, y, r) => { if ((x === 4 || x === 5) && y >= 3) return [k.shade(k.hex(0x7ab040), 0.9 + r * 0.2)]; const l1 = Math.abs(y - (6 - x * 0.7)) < 0.8 && x < 4, l2 = Math.abs(y - (x * 0.7 - 1.5)) < 0.8 && x > 5, l3 = Math.abs(y - (8 - (9 - x) * 0.6)) < 0.7 && x > 5; return l1 || l2 || l3 ? [k.shade(k.hex(0x5aa03a), 0.85 + r * 0.3)] : k.clear; }));
tile('bananaStem', (t, k) => k.each(t, (x, y, r) => { const sheath = (x + Math.floor(y / 4) * 3) % 5; return [k.shade(k.hex(sheath === 0 ? 0x5a6a2a : (y + x) % 7 === 0 ? 0x7a5a3a : 0x7a9a48), (sheath === 1 ? 1.1 : 0.95) * (0.9 + r * 0.18))]; }));
tile('bananaStemTop', (t, k) => k.each(t, (x, y, r) => { const d = Math.hypot(x - 4.5, y - 4.5); return [k.shade(k.hex(Math.floor(d) % 2 ? 0x8ab050 : 0x6a9040), 0.9 + r * 0.15)]; }));
// December 19: silt; the pineapple as a block (its scaly skin, its top, its crown); long leaves for banana plants, palm
// fronds and bamboo.
// A shelf of clay tablets (December 19): pale baked-clay tablets lying in the cubbies, with little wedge marks.
tile('tabletShelf', (t, k) => k.each(t, (x, y, r) => {
  if (x === 0 || x === 9 || y === 0 || y === 4 || y === 5 || y === 9) return [k.shade(k.hex(0x7a5a3a), 0.9 + r * 0.1)];
  const row = y < 5 ? y - 1 : y - 6, gap = (x === 4 || x === 5) && row === 0;
  if (gap) return [k.shade(k.hex(0x3a2a1a), 0.9)];
  const mark = (x + y * 3) % 4 === 0 && row > 0;
  return [k.shade(k.hex(mark ? 0x8a6038 : 0xc89a62), (row === 0 ? 1.12 : 1) * (0.92 + r * 0.1))];
}));
tile('silt', (t, k) => k.each(t, (x, y, r) => [k.shade(k.hex(r > 0.82 ? 0xd8b868 : r < 0.15 ? 0x9a7a3a : 0xc0a050), 0.92 + r * 0.12)]));
tile('pineappleSkin', (t, k) => k.each(t, (x, y, r) => { const A = (x + y) % 4, B = (x - y + 40) % 4; const rim = A === 0 || B === 0, eye = A === 2 && B === 2;
  return [k.shade(k.hex(rim ? 0x6a4418 : eye ? 0x4a3010 : B === 1 ? 0xa86a1c : 0xd8a830), 0.9 + r * 0.15)]; }));
tile('pineappleTop', (t, k) => k.each(t, (x, y, r) => { const d = Math.hypot(x - 4.5, y - 4.5); return [k.shade(k.hex(d < 2 ? 0x4a7a3a : (x + y) % 3 === 0 ? 0x6a4418 : 0xc09028), 0.9 + r * 0.15)]; }));
tile('pineappleCrown', (t, k) => k.each(t, (x, y, r) => { for (let i = 0; i < 5; i++) { const a = -0.9 + i * 0.45, ux = Math.sin(a), uy = -Math.cos(a), px = x + 0.5 - 5, py = y + 0.5 - 10, along = px * ux + py * uy, off = Math.abs(px * uy - py * ux); if (along > 0 && along < 9.5 - Math.abs(a) * 2 && off < 1.1 - along / 12) return [k.shade(k.hex(0x4f8a50), 0.85 + r * 0.3)]; } return k.clear; }));
tile('bananaLeaf', (t, k) => k.each(t, (x, y, r) => { const w = 4.2 * Math.sin(Math.PI * Math.min(1, (y + 1) / 10)) + 0.6, d = Math.abs(x - 4.5); if (d > w || (d > w - 1.2 && (y * 7 + x) % 5 === 0)) return k.clear; return [k.shade(k.hex(d < 0.7 ? 0x9ac060 : 0x4f9a3a), (d < 0.7 ? 1 : x % 2 ? 0.92 : 1.04) * (0.9 + r * 0.15))]; }));
tile('palmFrond', (t, k) => k.each(t, (x, y, r) => { const d = Math.abs(x - 4.5); if (d < 0.7) return [k.shade(k.hex(0x8a9a40), 0.9 + r * 0.2)]; const w = 4.3 * (1 - y / 11); return d < w && (Math.floor(d) + y) % 2 === 0 ? [k.shade(k.hex(0x4a8a34), 0.85 + r * 0.25)] : k.clear; }));
tile('bananaBunch', (t, k) => k.each(t, (x, y, r) => { if (x >= 4 && x <= 5 && y < 2) return [k.hex(0x6a8a38)]; if (y >= 8 && Math.abs(x - 4.5) < 1.5) return [k.shade(k.hex(0x7a2a5a), 0.9 + r * 0.2)]; const row = y >= 2 && y < 8 && Math.abs(x - 4.5) < 3.6 - (y - 2) * 0.35; return row ? [k.shade(k.hex(y % 2 ? 0xe8d040 : 0xb8b030), 0.88 + r * 0.2)] : k.clear; }));
tile('bambooLeaf', (t, k) => k.each(t, (x, y, r) => { const w = 1.6 * Math.sin(Math.PI * (y + 0.5) / 10) + 0.3; return Math.abs(x - 4.5) < w ? [k.shade(k.hex(0x5aa03a), 0.85 + r * 0.3)] : k.clear; }));
tile('redAlgae', (t, k) => k.each(t, (x, y, r) => { const stalk = Math.abs(x - 2 - Math.sin(y * 0.9)) < 0.8 || Math.abs(x - 7 + Math.sin(y * 0.8)) < 0.8 || (y > 3 && Math.abs(x - 4.5 - Math.sin(y)) < 0.7); return stalk ? [k.shade(k.hex(0xb8283a), 0.8 + r * 0.4)] : k.clear; }));
// December 19 (4): the crafting table (its top marked out for work, tools hung on its side) and the book lying open on it.
tile('craftTop', (t, k) => k.each(t, (x, y, r) => {
  if (x === 0 || x === 9 || y === 0 || y === 9) return [k.shade(k.hex(0x6b4a2b), 0.9 + r * 0.1)];
  if ((x === 3 || x === 6) && y > 0 && y < 9 || (y === 3 || y === 6) && x > 0 && x < 9) return [k.shade(k.hex(0x7a5530), 0.95 + r * 0.08)];
  return [k.shade(k.hex(0xb88a50), (y % 3 === 1 ? 1.05 : 0.97) * (0.93 + r * 0.1))];
}));
tile('craftSide', (t, k) => k.each(t, (x, y, r) => {
  if (y === 0 || y === 9) return [k.shade(k.hex(0x6b4a2b), 0.9 + r * 0.1)];
  if (y >= 2 && y <= 4 && x >= 1 && x <= 4 && !(y === 2 && x === 4)) return [k.shade(k.hex(x === 1 ? 0x5a3a20 : 0xb0b4b8), 0.9 + r * 0.15)];   // a saw
  if (x === 7 && y >= 2 && y <= 7) return [k.shade(k.hex(0x5a3a20), 0.95)];                                                                    // a hammer's handle
  if (y === 2 && x >= 6 && x <= 8) return [k.shade(k.hex(0x8a9098), 0.95 + r * 0.1)];                                                          // and its head
  return [k.shade(k.hex(0xa8783e), (y % 3 === 0 ? 0.85 : 1) * (0.92 + r * 0.12))];
}));
tile('bookPages', (t, k) => k.each(t, (x, y, r) => {
  if (y === 0 || y === 9 || x === 0 || x === 9) return [k.shade(k.hex(0x7a2a1a), 0.9 + r * 0.1)];   // the leather cover
  if (x === 4 || x === 5) return [k.shade(k.hex(x === 4 ? 0xcfc0a0 : 0xbcae90), 1)];                 // the fold
  if (y % 2 === 0 && y > 1 && y < 8 && (x === 1 || x === 8 || r > 0.25)) return [k.shade(k.hex(0x4a3a2a), 0.9 + r * 0.2)];   // the writing
  return [k.shade(k.hex(0xefe4c8), 0.96 + r * 0.06)];
}));
tile('bookEdge', (t, k) => k.each(t, (x, y, r) => (y < 3 || y > 7 ? [k.shade(k.hex(0x7a2a1a), 0.9 + r * 0.1)] : [k.shade(k.hex(y % 2 ? 0xefe4c8 : 0xd8ccb0), 1)])));
tile('greenAlgae', (t, k) => k.each(t, (x, y, r) => { const stalk = Math.abs(x - 3 - Math.sin(y * 0.8) * 1.2) < 0.9 || Math.abs(x - 6.5 + Math.sin(y * 0.7)) < 0.9; return stalk && y > 1 ? [k.shade(k.hex(0x3a9a3a), 0.8 + r * 0.4)] : k.clear; }));

/// Paints every new picture into the sheet (engine.js paintTiles calls this with its own helpers).
export function paintNewTiles(T, kit) { for (const k of NEW_TILES) P[k](T[k], kit); }

// ---------- the blocks ----------
// def(id, name, top, side, bottom, hard, tool, tier, drop, shape, cut) as in engine.js. Every block made here also gets
// `key` (its name in code), and the shaped ones `boxes`: the boxes it's made of, each [x0, y0, z0, x1, y1, z1] in
// sixteenths of a block, which are also what you bump into.
export const B2 = {};          // key → block number
const B2NAME = {};             // key → its name
// Items that are placed as a block with a different name in code (the item is what you carry, the block what stands).
const PLACED_AS = { clayPot: 'clayPotBlock', amphora: 'amphoraBlock', candle: 'candleBlock', banner: 'bannerBlock' };
const SKIP_ITEM = new Set([...Object.values(PLACED_AS), 'rotatingBeamZ', 'rotatingBeamOpenX', 'rotatingBeamOpenZ']);
export const SHAPED = {};      // block number → { boxes, solid, topY, rotate, connect }
const slab = [[0, 0, 0, 16, 8, 16]];
const stairBoxes = (d) => {   // the high side away from you: 0 → +z, 1 → −x, 2 → −z, 3 → +x
  const back = [[0, 8, 8, 16, 16, 16], [0, 8, 0, 8, 16, 16], [0, 8, 0, 16, 16, 8], [8, 8, 0, 16, 16, 16]][d];
  return [[0, 0, 0, 16, 8, 16], back];
};
export function addBlocks(def, T, BLOCKS) {
  let id = 165;
  const add = (key, name, tiles, hard, tool, tier, drop, shape = 'cube', cut = false, extra = {}) => {
    const [top, side, bottom] = typeof tiles === 'number' ? [tiles, tiles, tiles] : tiles;
    def(id, name, top, side, bottom, hard, tool, tier, drop === undefined ? key : drop, shape, cut);
    Object.assign(BLOCKS[id], { key }, extra);
    B2[key] = id; B2NAME[key] = name;
    return id++;
  };
  const shaped = (key, name, tiles, hard, tool, tier, drop, boxes, opt = {}) => {
    const b = add(key, name, tiles, hard, tool, tier, drop, 'boxes', opt.cut ?? false, opt.extra || {});
    SHAPED[b] = { boxes, solid: opt.solid ?? true, topY: opt.topY ?? Math.max(...boxes.map((q) => q[4])) / 16, connect: opt.connect || null, hit: opt.hit || null };
    return b;
  };
  // Ores and rock.
  add('silverOre', 'Silver Ore', T.silverOre, 5.5, 'pickaxe', 3, 'rawSilver');
  add('malachiteOre', 'Malachite Ore', T.malachiteOre, 4.5, 'pickaxe', 2, 'malachite');
  add('lapisOre', 'Lapis Lazuli Ore', T.lapisOre, 5, 'pickaxe', 2, 'lapis');
  add('andesite', 'Andesite', T.andesite, 4, 'pickaxe', 1);
  add('diorite', 'Diorite', T.diorite, 4, 'pickaxe', 1);
  add('messyCobble', 'Messy Cobblestone', T.messyCobble, 4, 'pickaxe', 1);
  add('mud', 'Mud', T.mud, 0.5, 'shovel', 0);
  add('coarseDirt', 'Coarse Dirt', T.coarseDirt, 0.6, 'shovel', 0);
  add('dirtPath', 'Dirt Path', [T.pathTop, T.pathSide, T.dirt], 0.6, 'shovel', 0, 'dirt');
  add('moss', 'Moss', T.moss, 0.4, 'shovel', 0);
  add('packedEarth', 'Packed Earth', T.packedEarth, 1.5, 'shovel', 0);
  add('romanConcrete', 'Roman Concrete', T.romanConcrete, 6, 'pickaxe', 1);
  add('cyclopean', 'Cyclopean Wall', T.cyclopean, 7, 'pickaxe', 2);
  add('yellowMarble', 'Yellow Marble', T.yellowMarble, 3.6, 'pickaxe', 1);
  add('blueJade', 'Blue Jade', T.blueJade, 4, 'pickaxe', 1);
  add('orangeJade', 'Orange Jade', T.orangeJade, 4, 'pickaxe', 1);
  add('greenGlazed', 'Green Glazed Bricks', T.greenGlazed, 3, 'pickaxe', 1);
  add('yellowGlazed', 'Yellow Glazed Bricks', T.yellowGlazed, 3, 'pickaxe', 1);
  add('frieze', 'Frieze', [T.flutedSide, T.frieze, T.flutedSide], 4, 'pickaxe', 1);
  // Metal and gem blocks.
  add('silverBlock', 'Silver Block', T.silverBlock, 5, 'pickaxe', 2);
  add('ironBlock', 'Iron Block', T.ironBlock, 5, 'pickaxe', 2);
  add('copperBlock', 'Copper Block', T.copperBlock, 4.5, 'pickaxe', 1);
  add('emeraldBlock', 'Emerald Block', T.emeraldBlock, 5, 'pickaxe', 3);
  add('diamondBlock', 'Diamond Block', T.diamondBlock, 6, 'pickaxe', 3);
  add('lapisBlock', 'Lapis Lazuli Block', T.lapisBlock, 4, 'pickaxe', 2);
  add('orichalcumBlock', 'Orichalcum Block', T.orichalcumBlock, 8, 'pickaxe', 3);
  // Wood.
  add('mangroveLog', 'Mangrove Log', [T.logTop, T.mangroveSide, T.logTop], 2.5, 'axe', 0);
  add('mangroveLeaves', 'Mangrove Leaves', T.mangroveLeaves, 0.3, '', 0, null, 'cube', true);
  add('woodBeam', 'Wood Beam', [T.logTop, T.woodBeam, T.logTop], 2.5, 'axe', 0);
  for (const w of WOOD_KEYS) add(w + 'Planks', WOODS[w][3] + ' Planks', T[w + 'Planks'], 2, 'axe', 0);
  // Cloth, wool, straw.
  add('whiteWool', 'Wool Block', T.whiteWool, 0.8, '', 0);
  for (const [k2, n] of [['red', 'Red'], ['blue', 'Blue'], ['green', 'Green'], ['orange', 'Orange'], ['tyrian', 'Tyrian']]) add(k2 + 'Silk', n + ' Silk', T[k2 + 'Silk'], 0.8, '', 0);
  for (const [k2, n] of [['saffronCloth', 'Saffron Cloth'], ['indigoCloth', 'Indigo Cloth'], ['malachiteCloth', 'Malachite Cloth'], ['tyrianCloth', 'Tyrian Cloth'], ['linenCloth', 'Linen Cloth']]) add(k2 + 'Block', n + ' Block', T[k2], 0.8, '', 0);
  add('thatch', 'Thatched Roofing', T.thatch, 0.6, '', 0);
  add('clayTiles', 'Clay Roof Tiles', T.clayTiles, 2.5, 'pickaxe', 0);
  add('hayBale', 'Hay Bale', [T.hayTop, T.haySide, T.hayTop], 0.6, '', 0);
  // Workshops and furniture.
  add('blastFurnace', 'Blast Furnace', [T.blastTop, T.blastFront, T.blastTop], 4, 'pickaxe', 1);
  add('loom', 'Loom', [T.loomTop, T.loomSide, T.loomTop], 2, 'axe', 0);
  add('oven', 'Oven', [T.terracotta, T.ovenFront, T.terracotta], 3, 'pickaxe', 0);
  add('barrel', 'Barrel', [T.barrelTop, T.barrelSide, T.barrelTop], 2, 'axe', 0);
  add('mill', 'Mill', [T.stone, T.millSide, T.stone], 3, 'pickaxe', 0);
  add('bookShelf', 'Book Shelf', [T.planks, T.bookShelf, T.planks], 1.5, 'axe', 0);
  add('bambooShelf', 'Bamboo Book Shelf', [T.bambooPlanks, T.bambooShelf, T.bambooPlanks], 1.5, 'axe', 0);
  add('beehiveBox', 'Beehive', [T.hiveBox, T.hiveBox, T.hiveBox], 0.8, 'axe', 0, 'honeycomb');
  add('automaton', 'Automaton', [T.automatonSide, T.automatonSide, T.automatonSide], 4, 'pickaxe', 1);
  // Plants (crossed pictures).
  const plant = (key, name, t, drop = key, hard = 0.05) => add(key, name, T[t], hard, '', 0, drop, 'cross', true);
  plant('orchid', 'Orchid', 'orchid'); plant('goldenrod', 'Goldenrod', 'goldenrod'); plant('rose', 'Rose', 'rose');
  plant('thornBush', 'Thorn Bush', 'thornBush', 'stick'); plant('bush', 'Bush', 'bush', 'stick'); plant('blueberryBush', 'Blueberry Bush', 'blueberryBush', 'blueberries');
  plant('shortGrass', 'Short Grass', 'shortGrass', 'tallGrass'); plant('heliconia', 'Heliconia', 'heliconia', 'heliconiaFlower'); plant('bananaPlant', 'Banana Plant', 'bananaPlant', 'banana');
  plant('whiteLotus', 'White Lotus', 'whiteLotus'); plant('pinkLotus', 'Pink Lotus', 'pinkLotus'); plant('blueLotus', 'Blue Lotus', 'blueLotus');
  plant('saffronCrocus', 'Saffron Crocus', 'saffron', 'saffron'); plant('spicePlant', 'Spice Plant', 'spicePlant', 'spices');
  plant('riceCrop', 'Rice', 'rice', 'rice'); plant('barleyCrop', 'Barley', 'barley', 'barley'); plant('cottonPlant', 'Cotton Plant', 'cotton', 'rawCotton');
  plant('grapeVine', 'Grape Vine', 'grapeVine', 'grapes'); plant('mushroomPlant', 'Mushroom', 'mushroom', 'mushroom');
  plant('hangingVine', 'Hanging Vine', 'hangingVine'); plant('kudzu', 'Kudzu Vine', 'kudzu'); plant('deadVine', 'Dead Vine', 'deadVine', 'stick');
  plant('teaBush', 'Tea Bush', 'teaBush', 'teaLeaves'); plant('indigoBush', 'Indigo Bush', 'indigoBush', 'indigoLeaves');
  for (const w of ['oak', 'birch', 'spruce', 'jungle', 'acacia', 'cherry', 'ginkgo', 'mangrove']) plant(w + 'Sapling', w[0].toUpperCase() + w.slice(1) + ' Sapling', w + 'Sapling', w + 'Sapling');
  BLOCKS[B2.hangingVine].climb = BLOCKS[B2.kudzu].climb = true;
  // Shaped blocks: slabs and stairs.
  const stairs = (key, name, tiles, hard, tool, tier) => {
    const ids = [];
    for (let d = 0; d < 4; d++) ids.push(shaped(key + 'Stairs' + (d ? d : ''), name + ' Stairs', tiles, hard, tool, tier, key + 'Stairs', stairBoxes(d)));
    for (const b of ids) SHAPED[b].rotate = ids;
    shaped(key + 'Slab', name + ' Slab', tiles, hard, tool, tier, key + 'Slab', slab);
  };
  const stoneish = [['stone', 'Stone', T.stone], ['cobble', 'Cobblestone', T.cobble], ['granite', 'Granite', T.granite], ['sandstone', 'Sandstone', [T.sandstoneTop, T.sandstone, T.sandstoneTop]],
    ['stoneBrick', 'Stone Brick', T.stoneBricks], ['brick', 'Brick', T.brick], ['marble', 'Marble', T.marble], ['limestone', 'Limestone', T.limestone],
    ['andesite', 'Andesite', T.andesite], ['diorite', 'Diorite', T.diorite], ['mudBrick', 'Mud Brick', T.mudBrick], ['blackMarble', 'Black Marble', T.blackMarble]];
  for (const [k2, n, t] of stoneish) stairs(k2, n, t, 3.5, 'pickaxe', 1);
  stairs('oak', 'Oak', T.planks, 2, 'axe', 0);
  for (const w of WOOD_KEYS) stairs(w, WOODS[w][3], T[w + 'Planks'], 2, 'axe', 0);
  stairs('thatch', 'Thatch', T.thatch, 0.6, '', 0); stairs('clayTile', 'Clay Tile', T.clayTiles, 2.5, 'pickaxe', 0);
  // Poles, fences, gates, doors, ladders and tables for every wood.
  const pole = [[6, 0, 6, 10, 16, 10]], thin = [[7, 0, 7, 9, 16, 9]];
  shaped('oakPole', 'Oak Pole', [T.logTop, T.oakSide, T.logTop], 2, 'axe', 0, undefined, pole);
  const sideOf = { birch: T.birchSide, spruce: T.spruceSide, jungle: T.jungleSide, acacia: T.acaciaSide, cherry: T.cherrySide, ginkgo: T.ginkgoSide, bamboo: T.bamboo, mangrove: T.mangroveSide, palm: T.palmSide };
  for (const w of WOOD_KEYS) shaped(w + 'Pole', WOODS[w][3] + (w === 'bamboo' ? ' Rod' : ' Pole'), [T.logTop, sideOf[w], T.logTop], 2, 'axe', 0, undefined, w === 'bamboo' ? thin : pole);
  for (const w of WOOD_KEYS) add(w + 'Fence', WOODS[w][3] + ' Fence', T[w + 'Planks'], 2, 'axe', 0, w + 'Fence', 'fence');
  for (const w of WOOD_KEYS) {
    const base = id;
    for (const [axis, open] of [['x', 0], ['z', 0], ['x', 1], ['z', 1]]) add(w + 'Gate' + axis + open, WOODS[w][3] + ' Fence Gate', T[w + 'Planks'], 2, 'axe', 0, w + 'Gate', 'gate', false, { axis, open, gate: true, base, item: w + 'Gate' });
    B2[w + 'Gate'] = base;
  }
  for (const w of WOOD_KEYS) {
    const base = id;
    for (const [axis, open, top] of [['x', 0, 0], ['x', 0, 1], ['z', 0, 0], ['z', 0, 1], ['x', 1, 0], ['x', 1, 1], ['z', 1, 0], ['z', 1, 1]])
      add(w + 'Door' + axis + open + top, WOODS[w][3] + ' Door', top ? T[w + 'DoorUp'] : T[w + 'DoorLow'], top ? T[w + 'DoorUp'] : T[w + 'DoorLow'], 2, 'axe', 0, top ? null : w + 'Door', 'door', false, { axis, open, top, door: true, base, item: w + 'Door' });
    B2[w + 'Door'] = base;
  }
  for (const w of WOOD_KEYS) add(w + 'Ladder', WOODS[w][3] + ' Ladder', T[w + 'Ladder'], 0.4, 'axe', 0, w + 'Ladder', 'ladder', true, { climb: true });
  const tableBoxes = [[0, 13, 0, 16, 16, 16], [1, 0, 1, 3, 13, 3], [13, 0, 1, 15, 13, 3], [1, 0, 13, 3, 13, 15], [13, 0, 13, 15, 13, 15]];
  shaped('table', 'Table', T.planks, 2, 'axe', 0, 'table', tableBoxes);
  for (const w of WOOD_KEYS) shaped(w + 'Table', WOODS[w][3] + ' Table', T[w + 'Planks'], 2, 'axe', 0, w + 'Table', tableBoxes);
  // Columns in the five orders (each a round shaft with its own capital on top).
  for (const [o, n] of [['doric', 'Doric'], ['ionic', 'Ionic'], ['corinthian', 'Corinthian'], ['composite', 'Composite'], ['tuscan', 'Tuscan']])
    add(o + 'Column', n + ' Column', [T[o + 'Top'], o === 'tuscan' ? T.plainColumn : T.flutedSide, T[o + 'Top']], 3.5, 'pickaxe', 1, o + 'Column', 'column');
  // Smaller things.
  shaped('glassPane', 'Glass Pane', T.glassPane, 0.3, '', 0, 'glassPane', [[7, 0, 7, 9, 16, 9]], { cut: true, connect: 'pane' });
  shaped('clayPotBlock', 'Clay Pot', [T.potClay, T.potClay, T.potClay], 0.5, '', 0, 'clayPot', [[4, 0, 4, 12, 9, 12], [5, 9, 5, 11, 11, 11]]);
  shaped('amphoraBlock', 'Amphora', [T.potClay, T.potClay, T.potClay], 0.5, '', 0, 'amphora', [[5, 0, 5, 11, 2, 11], [4, 2, 4, 12, 11, 12], [6, 11, 6, 10, 15, 10]]);
  shaped('bronzeBell', 'Bronze Bell', T.bell, 3, 'pickaxe', 0, 'bronzeBell', [[7, 14, 7, 9, 16, 9], [5, 9, 5, 11, 14, 11], [4, 4, 4, 12, 9, 12], [3, 3, 3, 13, 4, 13]], { solid: false });
  shaped('candleBlock', 'Candle', [T.candle, T.candle, T.candle], 0.1, '', 0, 'candle', [[6, 0, 6, 10, 7, 10]], { solid: false, extra: { glowBlock: 5 } });
  shaped('silkCarpet', 'Silk Carpet', T.silkCarpet, 0.3, '', 0, 'silkCarpet', [[0, 0, 0, 16, 1, 16]]);
  shaped('tradersCarpet', "Trader's Carpet", T.tradersCarpet, 0.3, '', 0, 'tradersCarpet', [[0, 0, 0, 16, 1, 16]]);
  shaped('bannerBlock', 'Banner', [T.signBoard, T.bannerRed, T.signBoard], 0.5, '', 0, 'banner', [[1, 15, 7, 15, 16, 9], [2, 2, 7.5, 14, 15, 8.5]], { solid: false });
  shaped('smallSign', 'Small Sign', T.signBoard, 0.5, 'axe', 0, 'smallSign', [[7, 0, 7, 9, 8, 9], [2, 8, 7, 14, 14, 9]], { solid: false });
  shaped('largeSign', 'Large Sign', T.signBoard, 0.5, 'axe', 0, 'largeSign', [[7, 0, 7, 9, 6, 9], [0, 6, 7, 16, 16, 9]], { solid: false });
  shaped('hangingSign', 'Hanging Sign', T.signBoard, 0.5, 'axe', 0, 'hangingSign', [[3, 14, 7.5, 4, 16, 8.5], [12, 14, 7.5, 13, 16, 8.5], [2, 5, 7, 14, 14, 9]], { solid: false });
  shaped('bambooGutter', 'Bamboo Gutter', T.bamboo, 0.4, 'axe', 0, 'bambooGutter', [[0, 0, 3, 16, 2, 13], [0, 2, 3, 16, 6, 5], [0, 2, 11, 16, 6, 13]]);
  shaped('lilyPad', 'Lily Pad', T.lilyPad, 0.05, '', 0, 'lilyPad', [[0, 0, 0, 16, 0.5, 16]], { solid: false, cut: true });
  for (const [w, front, top] of [['oak', T.chestFront, T.chestTop], ['cherry', T.cherryChestFront, T.cherryChestTop], ['jungle', T.jungleChestFront, T.jungleChestTop]])
    shaped(w + 'Chest', (w === 'oak' ? 'Oak' : WOODS[w][3]) + ' Chest', [top, front, top], 2.5, 'axe', 0, w + 'Chest', [[1, 0, 1, 15, 14, 15]], { extra: { storage: true } });
  shaped('hayStack', 'Hay Slab', [T.hayTop, T.haySide, T.hayTop], 0.5, '', 0, 'hayBale', slab);
  shaped('woolCarpet', 'Wool Carpet', T.whiteWool, 0.3, '', 0, 'woolCarpet', [[0, 0, 0, 16, 1, 16]]);
  // Sea life.
  plant('tubeCoralFan', 'Tube Coral', 'tubeCoral2', 'tubeCoral');
  // December 2026: bamboo mosaic (with its stairs and slab), natural tar that sticks to your feet, and algae.
  add('bambooMosaic', 'Bamboo Mosaic', T.bambooMosaic, 2, 'axe', 0);
  stairs('bambooMosaic', 'Bamboo Mosaic', T.bambooMosaic, 2, 'axe', 0);
  add('naturalTar', 'Natural Tar', T.naturalTar, 1, 'shovel', 0, 'naturalTar', 'cube', false, { sticky: true });
  plant('redAlgae', 'Red Algae', 'redAlgae'); plant('greenAlgae', 'Green Algae', 'greenAlgae');
  BLOCKS[B2.redAlgae].water = BLOCKS[B2.greenAlgae].water = true;
  // December 13: bromeliads (they grow on branches), pineapple plants and melons.
  plant('bromeliad', 'Bromeliad', 'bromeliad'); plant('pineapplePlant', 'Pineapple Plant', 'pineapplePlant', 'pineapple');
  add('melon', 'Melon', [T.melonTop, T.melonSide, T.melonTop], 1, 'axe', 0, 'melonSlice');
  // December 13 (2): what is left of your village after the soldiers came.
  add('charredPlanks', 'Charred Planks', T.charredPlanks, 1.2, 'axe', 0, 'charcoal');
  add('charredLog', 'Burnt Beam', T.charredLog, 1.6, 'axe', 0, 'charcoal');
  add('ashes', 'Ashes', T.ashes, 0.3, 'shovel', 0, null);
  // December 19: silt (the yellow river mud: it makes saplings grow twice as fast and crops give more), and a palm
  // tree's crown of fronds.
  add('silt', 'Silt', T.silt, 0.4, 'shovel', 0, 'silt');
  add('palmCrown', 'Palm Crown', T.palmFrond, 0.3, 'axe', 0, 'palmFronds', 'fronds', true);
  add('tabletShelf', 'Clay Tablet Shelf', [T.planks, T.tabletShelf, T.planks], 1.5, 'axe', 0);
  // December 13 (3): bamboo is a single solid cane now, a pole you bump into and can climb beside, with a leafy tip;
  // and the banana plant (Musa) grows the same way: a trunk of stacked stems, with its crown of leaves and fruit on top.
  // Break the bottom of either and everything above comes down with it (game.js, COLUMN).
  if (BLOCKS[137]) Object.assign(BLOCKS[137], { top: T.bambooTop, side: T.bambooStalk, bottom: T.bambooTop, shape: 'boxes', cut: false, hard: 0.6 });
  SHAPED[137] = { boxes: [[6, 0, 6, 10, 16, 10]], solid: true, topY: 1, connect: null, hit: null };
  plant('bambooSprig', 'Bamboo Tip', 'bambooSprig', 'bambooRods');
  shaped('bananaStem', 'Banana Trunk', [T.bananaStemTop, T.bananaStem, T.bananaStemTop], 0.8, 'axe', 0, undefined, [[5, 0, 5, 11, 16, 11]]);
  // December 19: not every block is a cubic metre. Plants come in their own sizes ([width, height, lift, how much each
  // one varies]): little dandelions and crocuses, knee-high poppies, heliconias taller than you, a banana plant's crown
  // of leaves two and a half metres across, bamboo tips that sway well above their cane. Glass is a pane that joins up
  // with the walls and the glass beside it, and a cactus is a little narrower than its block.
  const SIZE = {
    30: [1, 1, 0, 0.25], 31: [0.75, 0.7, 0, 0.18], 32: [0.6, 0.5, 0, 0.18], 33: [0.9, 0.8, 0, 0.2], 164: [0.8, 0.8, 0, 0.15],
    66: [1, 0.85, 0, 0.2], 47: [1, 0.45], 48: [1, 0.7], 49: [1, 0.9], 138: [1.1, 1.25, 0, 0.1],
    orchid: [0.8, 0.75, 0, 0.12], goldenrod: [1, 1.3, 0, 0.15], rose: [0.8, 0.85, 0, 0.12], heliconia: [1.3, 1.75, 0, 0.12],
    whiteLotus: [1.25, 0.6, 0, 0.12], pinkLotus: [1.25, 0.6, 0, 0.12], blueLotus: [1.25, 0.6, 0, 0.12], saffronCrocus: [0.6, 0.45, 0, 0.15],
    bromeliad: [0.95, 0.75, 0, 0.1], pineapplePlant: [0.95, 0.85, 0, 0.1], bananaPlant: [2.6, 2.4, -0.25, 0.1], bambooSprig: [1.5, 1.8, 0, 0.12],
    mushroomPlant: [0.6, 0.55, 0, 0.2], blueberryBush: [1, 0.85, 0, 0.12], bush: [1.1, 1, 0, 0.15], thornBush: [1, 0.9, 0, 0.15],
    shortGrass: [1, 0.6, 0, 0.25], teaBush: [1.1, 1, 0, 0.1], indigoBush: [1, 0.95, 0, 0.1], spicePlant: [0.9, 0.85, 0, 0.12],
  };
  for (const w of ['oak', 'birch', 'spruce', 'jungle', 'acacia', 'cherry', 'ginkgo', 'mangrove']) SIZE[w + 'Sapling'] = [0.8, 0.85, 0, 0.12];
  for (const [k, v] of Object.entries(SIZE)) { const id = /^\d+$/.test(k) ? +k : B2[k]; if (id !== undefined && BLOCKS[id]) BLOCKS[id].size = v; }
  if (BLOCKS[93]) Object.assign(BLOCKS[93], { shape: 'boxes' });
  SHAPED[93] = { boxes: [[7, 0, 7, 9, 16, 9]], solid: true, topY: 1, connect: 'pane', hit: null };
  if (BLOCKS[13]) Object.assign(BLOCKS[13], { shape: 'boxes', cut: false });
  SHAPED[13] = { boxes: [[1, 0, 1, 15, 16, 15]], solid: true, topY: 1, connect: null, hit: null };
  // December 19. A pineapple is a scaly fruit a whole block big, crowned with stiff leaves half a block high.
  if (BLOCKS[B2.pineapplePlant]) Object.assign(BLOCKS[B2.pineapplePlant], { top: T.pineappleTop, side: T.pineappleSkin, bottom: T.pineappleTop, shape: 'boxes', cut: false, hard: 0.8 });
  SHAPED[B2.pineapplePlant] = { boxes: [[1, 0, 1, 15, 16, 15]], solid: true, topY: 1, connect: null, hit: null, crown: { tile: T.pineappleCrown, size: [0.75, 0.5, 0, 0.1] } };
  // Leaves of their own: a banana plant's crown is a fan of great paddle leaves round a hanging bunch, a palm's crown
  // is long feathery fronds arching out and down, and bamboo canes put out little sprays of narrow leaves at their joints.
  // (`fronds`: how many, how long, how wide, how far the tips droop, how far up they start, the leaf picture.)
  if (BLOCKS[B2.bananaPlant]) Object.assign(BLOCKS[B2.bananaPlant], { shape: 'fronds', size: null, fronds: { n: 6, len: 2.4, w: 0.8, droop: 0.9, lift: 0.4, tile: T.bananaLeaf, hang: T.bananaBunch } });
  if (BLOCKS[B2.palmCrown]) BLOCKS[B2.palmCrown].fronds = { n: 9, len: 3.8, w: 1.0, droop: 1.8, lift: 0.5, tile: T.palmFrond };
  if (SHAPED[137]) SHAPED[137].sprigs = { tile: T.bambooLeaf, len: 0.75, w: 0.28, chance: 0.6 };
  // December 19 (4): the crafting table, with a book lying open on it that tells you how to use it; and rotating beams,
  // which bar a gateway and swing open (game.js, "rotating beams"): closed across the way (along x or z), or open, swung
  // round to lie along the other way. All four kinds are the same thing to pick up.
  shaped('craftingTable', 'Crafting Table', [T.craftTop, T.craftSide, T.planks], 2.5, 'axe', 0, 'craftingTable',
    [[0, 0, 0, 16, 14, 16], [3, 14, 5, 13, 15.5, 11, T.bookPages, T.bookEdge]], { topY: 14 / 16 });
  const beamT = [T.sprucePlanks ?? T.planks, T.sprucePlanks ?? T.planks, T.sprucePlanks ?? T.planks];
  const beam = (key, axis, open) => {
    const along = axis === 'x', b = shaped(key, 'Rotating Beam', beamT, 2, 'axe', 0, 'rotatingBeam',
      [along ? [0, 5, 5, 16, 11, 11] : [5, 5, 0, 11, 11, 16]], { extra: { beam: axis, open } });
    // (closed, it bars the way from the ground up, so nobody slips under it or hops over)
    SHAPED[b].wall = open ? null : [along ? [0, 0, 5, 16, 16, 11] : [5, 0, 0, 11, 16, 16]];
    return b;
  };
  beam('rotatingBeam', 'x', false); beam('rotatingBeamZ', 'z', false); beam('rotatingBeamOpenX', 'x', true); beam('rotatingBeamOpenZ', 'z', true);
  return id;
}

// The numbers are known as soon as this file loads (the chunk workers need them, and they never load engine.js):
// the blocks are laid out once with stand-in pictures, and engine.js lays them out again for real, the same way.
{ const stub = []; addBlocks((id) => { stub[id] = {}; }, new Proxy({}, { get: () => 0 }), stub); }

// ---------- items, food, tools, clothes, and how to make them ----------
// `art` says how its picture is drawn (icons.js THING_ART): [kind, main colour, second colour].
export function addItems(it, r, ITEM) {
  const thing = (id, name, art, opts = {}) => { if (!ITEM[id]) it(id, name, { art, ...opts }); else Object.assign(ITEM[id], { art: ITEM[id].art || art }, opts); };
  // Blocks you can hold and place (picture: the block itself).
  for (const [key, b] of Object.entries(B2)) {
    if (SKIP_ITEM.has(key)) continue;
    const id = key.replace(/(Stairs|Gate|Door)[0-9xz]*$/, (m, w) => w);
    if (ITEM[id]) { if (!ITEM[id].block) ITEM[id].block = b; continue; }
    if (/Stairs[123]$|Gate[xz][01]$|Door[xz][01][01]$/.test(key)) continue;
    it(id, nameOf(key), { block: b });
  }
  // Names for the items made from blocks above.
  for (const w of [...WOOD_KEYS, 'oak']) {
    const n = w === 'oak' ? 'Oak' : WOODS[w][3];
    if (ITEM[w + 'Gate']) ITEM[w + 'Gate'].name = n + ' Fence Gate';
    if (ITEM[w + 'Door']) ITEM[w + 'Door'].name = n + ' Door';
  }
  // Raw metals, gems and the stuff you dig up.
  thing('goldNugget', 'Gold Nugget', ['nugget', 0xe8c040]);
  thing('rawCopper', 'Raw Copper', ['lump', 0xc8703a, 0x3a8a6a]); thing('rawGold', 'Raw Gold', ['lump', 0xe8c040, 0x8a7a4a]);
  thing('rawTin', 'Raw Tin', ['lump', 0xcfd3d8, 0x6a6a6a]); thing('rawSilver', 'Raw Silver', ['lump', 0xe8ecf0, 0x6a6a72]);
  thing('rawIron', 'Raw Iron', ['lump', 0xc89a7a, 0x6a5a52]);
  thing('silverIngot', 'Silver Ingot', ['ingot', 0xd8dce4]); thing('orichalcum', 'Orichalcum', ['ingot', 0xd89a50]);
  thing('malachite', 'Malachite', ['gem', 0x1f9a6a]); thing('lapis', 'Lapis Lazuli', ['gem', 0x2a4ab0]);
  thing('flint', 'Flint', ['gem', 0x3a3a42]); thing('bone', 'Bone', ['bone', 0xece6d6]); thing('shell', 'Sea Shell', ['shell', 0xf0d8c8]);
  thing('murex', 'Murex Shell', ['shell', 0xb88a6a]); thing('salt', 'Salt', ['heap', 0xf4f4f0]);
  thing('honeycomb', 'Honeycomb', ['comb', 0xe2b64e]); thing('rubber', 'Rubber', ['lump', 0x3a2a22, 0x5a4a3a]);
  thing('rubberBall', 'Rubber Ball', ['ball', 0x3a2a22]);
  // Plants, fruit, spices and crops.
  thing('cocoaBeans', 'Cocoa Beans', ['beans', 0x6a3a1a]); thing('acaiBerries', 'Açaí Berries', ['berries', 0x3c2b50], { food: 2 });
  thing('cherry', 'Cherries', ['berries', 0xb81a2a], { food: 2 }); thing('figs', 'Figs', ['fruit', 0x6a3a6e], { food: 3 });
  thing('dates', 'Dates', ['beans', 0x8a4a1a], { food: 3 }); thing('olives', 'Olives', ['berries', 0x4a5a2a], { food: 2 });
  thing('grapes', 'Grapes', ['berries', 0x5a2a6a], { food: 3 }); thing('blueberries', 'Blueberries', ['berries', 0x3a48a8], { food: 2 });
  thing('banana', 'Banana', ['banana', 0xe8d040], { food: 3 }); thing('mushroom', 'Mushroom', ['mushroom', 0xb83a2a], { food: 2 });
  thing('cumin', 'Cumin', ['seeds', 0x8a6a3a]); thing('cinnamon', 'Cinnamon', ['stick', 0x9a5a2a]); thing('starAnise', 'Star Anise', ['star', 0x6a3a1a]);
  thing('szechuan', 'Szechuan Pepper', ['berries', 0xa83a20]); thing('garlic', 'Garlic', ['bulb', 0xf0ece0]); thing('rice', 'Rice', ['seeds', 0xf4f0e6]);
  thing('vanilla', 'Vanilla Beans', ['pod', 0x3a2a1a]); thing('saffron', 'Saffron', ['threads', 0xd82a10]); thing('spices', 'Spices', ['heap', 0xb8602a]);
  thing('barley', 'Barley', ['wheat', 0xd8c070]); thing('maize', 'Maize', ['cob', 0xe8c030], { food: 3 });
  thing('teaLeaves', 'Tea Leaves', ['leaf', 0x6a9a3a]); thing('indigoLeaves', 'Indigo Leaves', ['leaf', 0x2a5a3a]);
  thing('kermesBug', 'Kermes Bugs', ['beans', 0xa81a2a]); thing('rawCotton', 'Cotton', ['puff', 0xf8f8f0]);
  thing('papyrusPaper', 'Papyrus Paper', ['sheet', 0xe8d8a8]); thing('palmFronds', 'Palm Fronds', ['leaf', 0x5a9a3a], { block: 25 });
  thing('heliconiaFlower', 'Heliconia Flower', ['flower', 0xe83a20]); thing('oliveOil', 'Olive Oil', ['bottle', 0xb8a83a]);
  // Animal things.
  thing('milk', 'Milk', ['jug', 0xf4f4f0], { food: 2 }); thing('cheese', 'Cheese', ['cheese', 0xf0d070], { food: 4 });
  thing('beef', 'Beef', ['meat', 0xb83a3a], { food: 3, cooked: 'roastBeef' }); thing('chicken', 'Chicken', ['meat', 0xe8b8a0], { food: 2, cooked: 'roastChicken' });
  thing('pork', 'Pork', ['meat', 0xe89a8a], { food: 3, cooked: 'roastPork' }); thing('turtleMeat', 'Turtle Meat', ['meat', 0x8a9a6a], { food: 3, cooked: 'roastTurtle' });
  thing('tigerPelt', 'Tiger Pelt', ['pelt', 0xe0802a, 0x1a1a1a]); thing('pandaPelt', 'Panda Pelt', ['pelt', 0xf4f4f0, 0x1a1a1a]);
  thing('crocodileLeather', 'Crocodile Leather', ['pelt', 0x5a6a3a, 0x3a4a2a]);
  for (const [k2, c] of [['white', 0xf4f4f0], ['red', 0xc8302a], ['blue', 0x2a6ad8], ['green', 0x2aa84a], ['yellow', 0xf0c830], ['quetzal', 0x1aa87a], ['peacock', 0x2a8ac8]])
    thing(k2 + 'Feather', k2 === 'quetzal' ? 'Quetzal Feather' : k2 === 'peacock' ? 'Peacock Feather' : k2[0].toUpperCase() + k2.slice(1) + ' Feather', ['feather', c]);
  thing('goldenEgg', 'Golden Egg', ['egg', 0xe8c040], { relic: true, worth: 8 });
  thing('fowlEgg', 'Red Jungle Fowl Egg', ['egg', 0xe8d8b8], { food: 2 }); thing('parrotEgg', 'Parrot Egg', ['egg', 0xd8e8f0]);
  // Cloth and dye.
  thing('woolCloth', 'Wool Cloth', ['bolt', 0xece6d6]); thing('dyedCloth', 'Dyed Cloth', ['bolt', 0x3a6ab0]);
  thing('tyrianCloth', 'Tyrian Cloth', ['bolt', 0x5a1a4a]); thing('kermesCloth', 'Kermes Cloth', ['bolt', 0xa82030]);
  thing('saffronCloth', 'Saffron Cloth', ['bolt', 0xe8a020]); thing('indigoCloth', 'Indigo Cloth', ['bolt', 0x2a2a7a]);
  thing('malachiteCloth', 'Malachite Cloth', ['bolt', 0x1f8a5a]); thing('linenCloth', 'Linen', ['bolt', 0xe8e0c8]);
  thing('rope', 'Rope', ['rope', 0xb9a06a]); thing('basket', 'Basket', ['basket', 0xc8a060]);
  // Writing.
  thing('clayTablet', 'Clay Tablet', ['tablet', 0xb88a5a]); thing('waxTablet', 'Wax Tablet', ['tablet', 0xd8b040, 0x6a4a2a]);
  thing('papyrusScroll', 'Papyrus Scroll', ['scroll', 0xe8d8a8]); thing('parchmentScroll', 'Parchment Scroll', ['scroll', 0xf0e4c8]);
  thing('bambooBook', 'Bamboo Book', ['slips', 0xd8c860]); thing('paperBook', 'Paper Book', ['book', 0x8a2a2a]);
  thing('reedPen', 'Reed Pen', ['pen', 0xb8a050]); thing('quillPen', 'Quill Pen', ['quill', 0xf4f4f0]); thing('stylus', 'Stylus', ['pen', 0xb5bcc4]);
  thing('map', 'Map', ['map', 0xe8d8a8], { map: true }); thing('compass', 'Compass', ['compass', 0xb07a3a], { compass: true });
  // Pots and bottles.
  thing('clayPot', 'Clay Pot', ['pot', 0xb86a3a]); thing('amphora', 'Amphora', ['amphora', 0xb86a3a]); thing('glassBottle', 'Glass Bottle', ['bottle', 0xb8d8ec]);
  thing('candle', 'Candle', ['candle', 0xf0e8c8]); thing('banner', 'Banner', ['banner', 0xa82a2a]); thing('bronzeBell', 'Bronze Bell', ['bell', 0xb07a3a]);
  thing('greekMask', 'Greek Mask', ['mask', 0xf0ece0]);
  for (const [item, key] of Object.entries(PLACED_AS)) if (ITEM[item]) ITEM[item].block = B2[key];
  thing('stone', 'Stone', null, { block: 3 });
  // Food you cook.
  thing('acaiBowl', 'Açaí Bowl', ['bowl', 0x5a2a6a], { food: 6 }); thing('porridge', 'Porridge', ['bowl', 0xe8d8a8], { food: 5 });
  thing('seasonedBeef', 'Seasoned Beef', ['meat', 0x8a3a1a], { food: 9 }); thing('lambStew', 'Lamb Stew', ['bowl', 0x8a5a2a], { food: 8 });
  thing('vegetableStew', 'Vegetable Stew', ['bowl', 0x6a8a3a], { food: 7 }); thing('chineseNoodles', 'Chinese Noodles', ['noodles', 0xf0d890], { food: 7 });
  thing('garum', 'Garum', ['amphora', 0x8a6a3a], { food: 2 }); thing('datePastry', 'Date Pastries', ['cake', 0xc8883a], { food: 6 });
  thing('florentineSteak', 'Florentine Steak', ['meat', 0x6a2a1a], { food: 10 }); thing('flour', 'Flour', ['heap', 0xf4f0e6]);
  thing('honey', 'Honey', ['jar', 0xe8a020], { food: 3 }); thing('tea', 'Tea', ['cup', 0x8a6a3a], { food: 1 });
  // Tools in new metals, and weapons.
  for (const [k2, n, tier] of [['copper', 'Copper', 2], ['gold', 'Gold', 2], ['flint', 'Flint', 1]]) {
    if (k2 !== 'flint') { it(k2 + 'Pickaxe', n + ' Pickaxe', { tool: 'pickaxe', tier }); it(k2 + 'Shovel', n + ' Shovel', { tool: 'shovel', tier }); it(k2 + 'Sword', n + ' Sword', { tool: 'sword', tier }); }
    it(k2 + 'Axe', n + ' Axe', { tool: 'axe', tier });
  }
  it('bronzeSickle', 'Bronze Sickle', { tool: 'craft', tier: 2, art: ['sickle', 0xcf8d40] }); it('ironSickle', 'Iron Sickle', { tool: 'craft', tier: 3, art: ['sickle', 0xb5bcc4] });
  it('bronzeSpear', 'Bronze Spear', { tool: 'spear', tier: 3, art: ['spear', 0xcf8d40] }); it('macedonianPike', 'Macedonian Pike', { tool: 'spear', tier: 4, art: ['pike', 0xb5bcc4] });
  it('sica', 'Sica Sword', { tool: 'sword', tier: 4, art: ['sica', 0xb5bcc4] }); it('bow', 'Bow and Arrows', { tool: 'bow', tier: 3, art: ['bow', 0x8a5a2a] });
  it('javelin', 'Javelin', { tool: 'javelin', tier: 3, art: ['spear', 0x9a7a4a] });   // (December 21: thrown, then picked up again)
  it('bronzePlow', 'Bronze Plow', { tool: 'hoe', tier: 3, art: ['plow', 0xcf8d40] }); it('ironPlow', 'Iron Plow', { tool: 'hoe', tier: 4, art: ['plow', 0xb5bcc4] });
  it('shears', 'Shears', { tool: 'shears', tier: 3, art: ['shears', 0xb5bcc4] }); it('blowpipe', "Glassblower's Pipe", { tool: 'craft', tier: 1, art: ['pipe', 0x8a8f96] });
  // Armour and clothes (worn: body, head or legs).
  const wear = (id, name, slot, look, art) => it(id, name, { wear: look, slot, art });
  wear('cuirass', 'Cuirass', 'body', { shirt: 0xcf8d40, sleeves: 0xeae3d2, pants: 0x8a3a32, belt: 0x6b4a2b }, ['armour', 0xcf8d40, 0x8a3a32]);
  wear('chainmail', 'Chainmail', 'body', { shirt: 0x8a9098, sleeves: 0x8a9098, pants: 0x4a4a52, belt: 0x3a2a1a }, ['armour', 0x8a9098, 0x4a4a52]);
  wear('loricaSegmentata', 'Lorica Segmentata', 'body', { shirt: 0xb5bcc4, sleeves: 0xa82a2a, pants: 0xa82a2a, belt: 0x6b4a2b }, ['armour', 0xb5bcc4, 0xa82a2a]);
  wear('chineseLeather', 'Chinese Leather Armour', 'body', { shirt: 0x5a3a22, sleeves: 0x8a2a2a, pants: 0x3a2a1a, belt: 0x8a2a2a }, ['armour', 0x5a3a22, 0x8a2a2a]);
  wear('chineseIronBamboo', 'Chinese Iron and Bamboo Armour', 'body', { shirt: 0x8a9098, sleeves: 0x9ec748, pants: 0x3a3a3a, belt: 0x8a2a2a }, ['armour', 0x8a9098, 0x9ec748]);
  wear('specialArmour', 'Specialised Armour', 'body', { shirt: 0x3cc4b4, sleeves: 0x2a8a8a, pants: 0x2a3a4a, belt: 0xe8c040 }, ['armour', 0x3cc4b4, 0xe8c040]);
  wear('greaves', 'Greaves', 'body', { pants: 0xcf8d40 }, ['armour', 0xcf8d40, 0x6b4a2b]);
  wear('tunic', 'Tunic', 'body', { shirt: 0xd8c8a8, sleeves: 0xd8c8a8, pants: 0x8a7a5a, belt: 0x6b4a2b }, ['tunic', 0xd8c8a8, 0x6b4a2b]);
  wear('tyrianToga', 'Tyrian Toga', 'body', { robe: true, shirt: 0x6a1a5a, sleeves: 0x6a1a5a, pants: 0x6a1a5a, belt: 0xe8c040 }, ['robe', 0x6a1a5a, 0xe8c040]);
  wear('whiteToga', 'White Toga', 'body', { robe: true, shirt: 0xf4f2ea, sleeves: 0xf4f2ea, pants: 0xf4f2ea, belt: 0xd8d0c0 }, ['robe', 0xf4f2ea, 0xd8d0c0]);
  for (const [k2, n, c] of [['red', 'Red', 0xc02a2a], ['green', 'Green', 0x2a8a4a], ['orange', 'Orange', 0xe0802a], ['tyrian', 'Tyrian', 0x6a1a5a], ['gold', 'Golden', 0xe0b840]])
    wear(k2 + 'SilkRobe', n + ' Silk Robe', 'body', { robe: true, shirt: c, sleeves: c, pants: c, belt: 0xe0b84a }, ['robe', c, 0xe0b84a]);
  wear('linenShenti', 'Linen Shenti', 'body', { shirt: 0xdcae86, sleeves: 0xdcae86, pants: 0xf0ead8, belt: 0xe0b84a }, ['tunic', 0xf0ead8, 0xe0b84a]);
  wear('woolChiton', 'Wool Chiton', 'body', { robe: true, shirt: 0xeae3d2, sleeves: 0xeae3d2, pants: 0xeae3d2, belt: 0x8a6a42 }, ['robe', 0xeae3d2, 0x8a6a42]);
  wear('woolHimation', 'Wool Himation', 'body', { robe: true, shirt: 0x8a6a4a, sleeves: 0x8a6a4a, pants: 0xeae3d2, belt: 0x6b4a2b }, ['robe', 0x8a6a4a, 0x6b4a2b]);
  wear('silkHimation', 'Silk Himation', 'body', { robe: true, shirt: 0x2a5ab0, sleeves: 0x2a5ab0, pants: 0xeae3d2, belt: 0xe0b84a }, ['robe', 0x2a5ab0, 0xe0b84a]);
  wear('wideHat', 'Wide-Brimmed Hat', 'head', { hat: [['hat1', [0.8, 0.05, 0.8], [0, 0.5, 0], 0x8a6a42], ['hat2', [0.4, 0.16, 0.4], [0, 0.57, 0], 0x7a5a32]] }, ['hat', 0x8a6a42, 0x7a5a32]);
  // Riding gear and things to ride or sail.
  thing('horseArmour', 'Horse Armour', ['armour', 0xb5bcc4, 0xa82a2a]);
  thing('leatherSaddle', 'Leather Saddle', ['saddle', 0x7a4a2a]); thing('silkSaddle', 'Silk Rug Saddle', ['saddle', 0xa82a2a]); thing('clothSaddle', 'White Cloth Saddle', ['saddle', 0xf0ece0]);
  thing('barge', 'Barge', ['ship', 0x8a6a42], { boat: 'raft' }); thing('trireme', 'Trireme', ['ship', 0x6a4a2a], { boat: 'sailboat' });
  thing('bireme', 'Bireme', ['ship', 0x7a5a32], { boat: 'sailboat' }); thing('quinquereme', 'Quinquereme', ['ship', 0x5a3a22], { boat: 'sailboat' });
  thing('merchantShip', 'Merchant Ship', ['ship', 0xa8783e], { boat: 'sailboat' });
  thing('chariot', 'Chariot', ['chariot', 0xcf8d40]); thing('batteringRam', 'Battering Ram', ['ram', 0x6a4a2a]); thing('ballista', 'Ballista', ['ballista', 0x8a6a42]);
  thing('automatonKit', 'Automaton', ['robot', 0xa8743a], { block: B2.automaton });
  // Things for the townspeople's workplaces (so everything they use can be made by you too).
  thing('pottersWheel', "Potter's Wheel", ['wheel', 0x8a6a42]); thing('sledge', 'Sledge', ['sledge', 0x8a6a42]);
  thing('anvil', 'Anvil', ['anvil', 0x5a5a62]); thing('dyeVat', 'Dye Vat', ['vat', 0x6a2a6a]); thing('marketStall', 'Market Stall', ['stall', 0xc8302a]);
  thing('easel', 'Painted Board', ['sheet', 0xd8c090]);
  // December 2026.
  thing('saddle', 'Saddle', ['saddle', 0x8a4a22]); thing('quiver', 'Quiver of Arrows', ['quiver', 0x8a5a2a]);
  thing('armadilloScute', 'Armadillo Scute', ['scute', 0xc89a8a, 0x9a6a5a]); thing('pangolinScute', 'Pangolin Scute', ['scute', 0xa88050, 0x6a4e2e]);
  thing('oracleBone', 'Oracle Bone', ['oracle', 0xe8dcc0], { oracle: true });
  thing('melonSlice', 'Melon Slice', ['melonSlice', 0xe0403a], { food: 2 }); thing('melonSeeds', 'Melon Seeds', ['seeds', 0x2a2420]);
  thing('pineapple', 'Pineapple', ['pineapple', 0xd8a830], { food: 4 });
  it('diggingStick', 'Digging Stick', { tool: 'hoe', tier: 1, art: ['hoe', 0x8a5a2a] });   // the first farmers' hoe: X on grass or earth to till it
  thing('royalPardon', "Ruler's Pardon", ['scroll', 0xf0e4c8]);   // the story: shown to the captain, it frees your people
  if (ITEM.greenAlgae) Object.assign(ITEM.greenAlgae, { food: 1 });
  wear('scuteArmour', 'Armadillo Scute Armour', 'body', { shirt: 0xb88a7a, sleeves: 0x8a6a5a, pants: 0x5a4a3e, belt: 0x6b4a2b }, ['armour', 0xb88a7a, 0x8a6a5a]);
  wear('pangolinArmour', 'Pangolin Scale Armour', 'body', { shirt: 0x9a7448, sleeves: 0x7a5a34, pants: 0x4a3a2a, belt: 0xe0b84a }, ['armour', 0x9a7448, 0xe0b84a]);
  thing('porcupineQuill', 'Porcupine Quill', ['quill', 0x2a2420]);   // (test 41: from the crested porcupine)
  if (!ITEM.bed) it('bed', 'Bed', { block: 38 });   // (test 43: put one down and press X on it: it's your spawn point)
  // ----- recipes -----
  const LOGS = ['oakLog', 'birchLog', 'spruceLog', 'palmLog', 'jungleLog', 'cherryLog', 'ginkgoLog', 'acaciaLog', 'figLog', 'mangroveLog'];
  const STONE = ['cobblestone', 'sandstone', 'limestone', 'granite', 'andesite', 'diorite', 'messyCobble'], FUEL = ['coal', 'charcoal'];
  const logOf = { birch: 'birchLog', spruce: 'spruceLog', jungle: 'jungleLog', acacia: 'acaciaLog', cherry: 'cherryLog', ginkgo: 'ginkgoLog', bamboo: 'bambooRods', mangrove: 'mangroveLog', palm: 'palmLog' };
  for (const w of WOOD_KEYS) {
    const pl = w + 'Planks';
    r(pl, 4, 'Basics', [[logOf[w], w === 'bamboo' ? 4 : 1]]);
    r(w + 'Pole', 2, 'Building', [[logOf[w], 1]]);
    r(w + 'Fence', 3, 'Building', [[pl, 4], ['stick', 2]]);
    r(w + 'Gate', 1, 'Building', [[pl, 2], ['stick', 4]]);
    r(w + 'Door', 1, 'Building', [[pl, 6]]);
    r(w + 'Ladder', 3, 'Building', [[pl, 2], ['stick', 5]]);
    r(w + 'Stairs', 4, 'Building', [[pl, 6]]);
    r(w + 'Slab', 6, 'Building', [[pl, 3]]);
    r(w + 'Table', 1, 'Decor', [[pl, 4], ['stick', 4]]);
  }
  r('oakPole', 2, 'Building', [['oakLog', 1]]); r('oakStairs', 4, 'Building', [['planks', 6]]); r('oakSlab', 6, 'Building', [['planks', 3]]);
  r('table', 1, 'Decor', [['planks', 4], ['stick', 4]], 'A Roman table often had three legs, and stood by a couch where people lay to eat.');
  r('woodBeam', 2, 'Building', [[LOGS, 2]], 'Great timber beams held up the roofs of temples and halls.');
  for (const [k2, src] of [['stone', 'stone'], ['cobble', 'cobblestone'], ['granite', 'granite'], ['sandstone', 'sandstone'], ['stoneBrick', 'stoneBricks'], ['brick', 'brick'], ['marble', 'marble'], ['limestone', 'limestone'], ['andesite', 'andesite'], ['diorite', 'diorite'], ['mudBrick', 'mudBrick'], ['blackMarble', 'blackMarble']]) {
    r(k2 + 'Stairs', 4, 'Building', [[src, 6]]); r(k2 + 'Slab', 6, 'Building', [[src, 3]]);
  }
  r('thatch', 4, 'Building', [['wheat', 6]], 'Bundles of straw or reeds, tied in layers, kept the rain off most houses in the ancient world.');
  r('thatchStairs', 4, 'Building', [['thatch', 6]]); r('thatchSlab', 6, 'Building', [['thatch', 3]]);
  r('clayTiles', 4, 'Building', [['clay', 4], [FUEL, 1]], 'Romans roofed their houses with flat tegulae and curved imbrices, baked from clay.', true);
  r('clayTileStairs', 4, 'Building', [['clayTiles', 6]]); r('clayTileSlab', 6, 'Building', [['clayTiles', 3]]);
  r('stone', 1, 'Smelting', [['cobblestone', 1], [FUEL, 1]], null, true);
  r('messyCobble', 4, 'Building', [['cobblestone', 3], ['gravel', 1]]);
  r('dirtPath', 4, 'Building', [['dirt', 4], ['gravel', 1]]); r('coarseDirt', 4, 'Building', [['dirt', 2], ['gravel', 2]]);
  r('mud', 4, 'Building', [['dirt', 4]], 'Pour water on dirt and you get mud: the start of every mud brick.');
  r('packedEarth', 4, 'Building', [['dirt', 4], ['gravel', 1]]);
  r('romanConcrete', 4, 'Building', [['limestone', 2], ['blackSand', 1], ['gravel', 1]], 'Roman concrete was made with volcanic ash. Their harbour walls have stood in the sea for 2,000 years.');
  r('cyclopean', 2, 'Building', [['granite', 4]], 'The walls of Mycenae are built of stones so big the Greeks said only the giant Cyclopes could have lifted them.');
  r('frieze', 2, 'Decor', [['marble', 2], ['carvedStone', 1]], 'The Parthenon\'s frieze shows a procession 160 metres long, carved in marble.');
  r('greenGlazed', 4, 'Decor', [['brick', 4], ['malachite', 1], [FUEL, 1]], null, true);
  r('yellowGlazed', 4, 'Decor', [['brick', 4], ['sand', 1], [FUEL, 1]], null, true);
  r('yellowMarble', 1, 'Decor', [['marble', 1], ['saffron', 1]]);
  r('blueJade', 2, 'Decor', [['jade', 2], ['lapis', 1]]); r('orangeJade', 2, 'Decor', [['jade', 2], ['copperIngot', 1]]);
  for (const [o, n] of [['doric', 'The plainest Greek column: no base, and a simple cushion on top.'], ['ionic', 'An Ionic column has two scrolls on top, like a ram\'s horns.'], ['corinthian', 'Corinthian columns are crowned with carved acanthus leaves.'], ['composite', 'The Romans put Ionic scrolls and Corinthian leaves together: the Composite order.'], ['tuscan', 'The Tuscan column is plain and smooth, from the Etruscans of Italy.']])
    r(o + 'Column', 1, 'Decor', [['marble', 3]], n);
  // Metal blocks and refining.
  r('silverIngot', 1, 'Smelting', [['rawSilver', 1], [FUEL, 1]], 'Athens paid for its fleet with silver from the mines at Laurion.', true);
  r('copperIngot', 1, 'Smelting', [['rawCopper', 1], [FUEL, 1]], null, true); r('tinIngot', 1, 'Smelting', [['rawTin', 1], [FUEL, 1]], null, true);
  r('ironIngot', 1, 'Smelting', [['rawIron', 1], [FUEL, 2]], null, true); r('goldIngot', 1, 'Smelting', [['rawGold', 1], [FUEL, 1]], null, true);
  r('goldIngot', 1, 'Smelting', [['goldNugget', 4]]);
  r('orichalcum', 2, 'Smelting', [['copperIngot', 1], ['goldIngot', 1], [FUEL, 2]], 'Plato said the walls of Atlantis shone with orichalcum, a red-gold metal.', true);
  for (const [b, m] of [['silverBlock', 'silverIngot'], ['ironBlock', 'ironIngot'], ['copperBlock', 'copperIngot'], ['emeraldBlock', 'emerald'], ['diamondBlock', 'diamond'], ['lapisBlock', 'lapis'], ['orichalcumBlock', 'orichalcum']]) r(b, 1, 'Building', [[m, 4]]);
  // Workshops and furniture.
  r('blastFurnace', 1, 'Smelting', [['furnace', 1], ['ironIngot', 5], ['stoneBricks', 3]], 'A tall furnace with bellows blowing in: China made cast iron this way 2,500 years ago.');
  r('loom', 1, 'Decor', [['planks', 4], ['rope', 2]], 'Greek women wove cloth on tall upright looms, weighted with clay at the bottom.');
  r('oven', 1, 'Decor', [['brick', 6], ['clay', 2]], 'At Pompeii, bakers\' ovens still stand with the loaves they were baking.');
  r('barrel', 1, 'Decor', [['planks', 6], ['ironIngot', 1]], 'The Gauls invented the wooden barrel, and the Romans soon used it for wine instead of amphoras.');
  r('mill', 1, 'Decor', [['stone', 4], ['planks', 2]], 'A Roman mill: two millstones, one turning on the other, ground grain into flour.');
  r('bookShelf', 1, 'Decor', [['planks', 6], ['paperBook', 3]]);
  r('tabletShelf', 1, 'Decor', [['planks', 6], ['clayTablet', 3]], 'Babylonian libraries kept clay tablets on shelves and in baskets. King Ashurbanipal of Assyria collected tens of thousands.');
  r('bambooShelf', 1, 'Decor', [['bambooPlanks', 6], ['bambooBook', 3]]);
  r('beehiveBox', 1, 'Decor', [['planks', 4], ['honeycomb', 1]], 'Egyptians kept bees in clay pipes stacked like logs, and carried them up the Nile on boats.');
  r('hayBale', 1, 'Basics', [['wheat', 9]]); r('wheat', 9, 'Basics', [['hayBale', 1]]);
  r('whiteWool', 1, 'Decor', [['wool', 4]]); r('woolCarpet', 3, 'Decor', [['whiteWool', 2]]);
  r('silkCarpet', 2, 'Decor', [['silk', 2], ['kermesCloth', 1]], 'Persian carpets were woven knot by knot. The oldest one known is 2,400 years old.');
  r('tradersCarpet', 2, 'Decor', [['woolCloth', 2], ['saffronCloth', 1]]);
  for (const k2 of ['red', 'blue', 'green', 'orange', 'tyrian']) r(k2 + 'Silk', 1, 'Decor', [['silk', 2], [k2 === 'red' ? 'kermesCloth' : k2 === 'blue' ? 'indigoCloth' : k2 === 'green' ? 'malachiteCloth' : k2 === 'orange' ? 'saffronCloth' : 'tyrianCloth', 1]]);
  for (const k2 of ['saffronCloth', 'indigoCloth', 'malachiteCloth', 'tyrianCloth', 'linenCloth']) r(k2 + 'Block', 1, 'Decor', [[k2, 4]]);
  r('glassPane', 8, 'Decor', [['glass', 3]], 'Romans made the first window glass, cast in flat sheets. It was thick and greenish, but it let the light in.');
  r('candle', 3, 'Decor', [['honeycomb', 1], ['rope', 1]], 'Beeswax candles burned bright and sweet; tallow candles, made from fat, were cheaper and smoky.');
  r('bronzeBell', 1, 'Decor', [['bronzeIngot', 5]], 'China cast great bronze bells 3,000 years ago, and tuned sets of them to play music.');
  r('banner', 1, 'Decor', [['kermesCloth', 3], ['stick', 1]]);
  r('smallSign', 3, 'Decor', [['planks', 3], ['stick', 1]]); r('largeSign', 1, 'Decor', [['planks', 6], ['stick', 1]]); r('hangingSign', 3, 'Decor', [['planks', 3], ['rope', 1]]);
  r('bambooGutter', 4, 'Building', [['bambooRods', 3]], 'Split bamboo makes a gutter: it carried water to rice fields and houses all over China.');
  r('oakChest', 1, 'Decor', [['planks', 8]]); r('cherryChest', 1, 'Decor', [['cherryPlanks', 8]]); r('jungleChest', 1, 'Decor', [['junglePlanks', 8]]);
  r('automatonKit', 1, 'Tools', [['bronzeIngot', 6], ['copperIngot', 4], ['woodBeam', 2]], 'Hero of Alexandria built automatons worked by falling weights and strings: a theatre that played a whole play on its own. Place it, then click it to give it orders made of blocks.');
  r('clayPot', 2, 'Decor', [['clay', 3], [FUEL, 1]], null, true); r('amphora', 1, 'Decor', [['clay', 4], [FUEL, 1]], 'Amphoras carried wine, oil and fish sauce across the Mediterranean. Their pointed bottoms stood in sand or racks.', true);
  r('glassBottle', 2, 'Decor', [['glass', 1]]);
  // Writing.
  r('clayTablet', 2, 'Writing', [['clay', 1]], 'Sumerian scribes pressed wedge-shaped marks into wet clay: cuneiform, the first writing.');
  r('waxTablet', 1, 'Writing', [['planks', 1], ['honeycomb', 1]], 'Roman children wrote on wooden tablets filled with wax, and smoothed it over to use again.');
  r('papyrusPaper', 3, 'Writing', [['papyrusRods', 3]]); r('papyrusScroll', 1, 'Writing', [['papyrusPaper', 3], ['stick', 1]]);
  r('parchmentScroll', 1, 'Writing', [['parchment', 3], ['stick', 1]]);
  r('bambooBook', 1, 'Writing', [['bambooRods', 4], ['rope', 1]], 'Before paper, Chinese books were strips of bamboo tied together with string.');
  r('paperBook', 1, 'Writing', [['paper', 3], ['leather', 1]]);
  r('reedPen', 2, 'Writing', [['papyrusRods', 1]]); r('quillPen', 1, 'Writing', [['whiteFeather', 1]]); r('stylus', 2, 'Writing', [['ironIngot', 1]]);
  r('map', 1, 'Writing', [['papyrusPaper', 4], ['compass', 1]], 'Hold a map to see where you are and what is round you.');
  r('compass', 1, 'Tools', [['ironIngot', 2], ['copperIngot', 1]], 'The Chinese found that a spoon of lodestone always turns to point south. Hold a compass to see which way home is.');
  // Cloth and dye.
  r('woolCloth', 1, 'Decor', [['wool', 3]]); r('linenCloth', 2, 'Decor', [['rawCotton', 3]]); r('cotton', 2, 'Decor', [['rawCotton', 2]]);
  r('kermesCloth', 1, 'Decor', [['woolCloth', 1], ['kermesBug', 2]], 'Kermes red came from tiny insects on oak trees. It was so prized that "crimson" is named after it.');
  r('saffronCloth', 1, 'Decor', [['woolCloth', 1], ['saffron', 1]]); r('indigoCloth', 1, 'Decor', [['woolCloth', 1], ['indigoLeaves', 2]]);
  r('malachiteCloth', 1, 'Decor', [['woolCloth', 1], ['malachite', 1]]); r('tyrianCloth', 1, 'Decor', [['woolCloth', 1], ['murex', 3]]);
  r('dyedCloth', 1, 'Decor', [['woolCloth', 1], ['blueberries', 2]]);
  r('setSquare', 1, 'Tools', [['stick', 2], ['rope', 1], ['copperIngot', 1]], 'An architect checks corners with a set square and walls with a plumb line: a weight on a string always hangs straight down. Roman builders called them the norma and the perpendiculum.');
  r('setSquare', 1, 'Tools', [['stick', 2], ['rope', 1], ['ironIngot', 1]]);
  r('bakersPeel', 1, 'Tools', [['planks', 2], ['stick', 1]], 'Bakers in Rome and Egypt used a wooden peel to push loaves into the hot oven and pull them out again without burning their hands.');
  r('spindle', 1, 'Tools', [['stick', 1], ['clay', 1]], 'For thousands of years, all thread was spun on a drop spindle: a stick with a weight called a whorl, twirled to twist wool or flax into thread.');
  r('spindle', 1, 'Tools', [['stick', 1], ['cobblestone', 1]]);
  r('bed', 1, 'Decor', [['planks', 3], ['wool', 3]], 'Romans slept on wooden beds with a mattress stuffed with wool, or feathers if they were rich. Poor people slept on straw on the floor. Put your bed down and press X on it: wherever your bed is, that is where you wake up after you faint.');
  r('craftingTable', 1, 'Basics', [['planks', 4]], 'Carpenters in ancient Egypt and Rome worked at wooden benches like this, with saws, chisels, mallets and bow drills. Tools, furniture and boats are made at a crafting table.');
  r('rotatingBeam', 2, 'Building', [['planks', 3], ['ironIngot', 1]], 'Put them across a gateway in your walls, one above the other, and press X to swing them open or shut. City gates were barred with great beams of wood.');
  r('rotatingBeam', 2, 'Building', [['planks', 3], ['bronzeIngot', 1]]); r('rotatingBeam', 1, 'Building', [['planks', 3], ['rope', 1]]);
  r('rope', 2, 'Basics', [['greenVine', 3]], 'In the rainforests of the Maya, people twisted the long stems of vines (lianas) into rope and tied houses together with them.');
  r('rope', 2, 'Basics', [['hangingVine', 3]]); r('rope', 2, 'Basics', [['kudzu', 3]]); r('rope', 2, 'Basics', [['stranglerVine', 3]]); r('rope', 1, 'Basics', [['deadVine', 3]]);
  r('trowel', 1, 'Tools', [['flint', 1], ['stick', 1]], 'Dig a plant up with a trowel and you keep the whole plant, roots and all, to plant again. Roman builders used iron trowels to spread mortar, much like ours.');
  r('trowel', 1, 'Tools', [['bronzeIngot', 1], ['stick', 1]]); r('trowel', 1, 'Tools', [['ironIngot', 1], ['stick', 1]]);
  r('rope', 2, 'Basics', [['rawCotton', 2]]); r('rope', 2, 'Basics', [['palmFronds', 3]]); r('basket', 1, 'Basics', [['papyrusRods', 3]]);
  // Food.
  r('flour', 2, 'Food', [['wheat', 2]], 'Grind grain in a mill and you get flour.'); r('flour', 2, 'Food', [['barley', 2]]);
  r('bread', 2, 'Food', [['flour', 2]], 'Roman bakers sold round loaves marked into eight pieces, so they were easy to share.');
  r('porridge', 2, 'Food', [['barley', 2], ['milk', 1]]);
  r('acaiBowl', 1, 'Food', [['acaiBerries', 3], ['banana', 1]], 'People in the Amazon have eaten açaí for thousands of years.');
  r('seasonedBeef', 1, 'Food', [['roastBeef', 1], ['spices', 1]]);
  r('lambStew', 1, 'Food', [['roastMutton', 1], ['garlic', 1], ['cumin', 1]]);
  r('vegetableStew', 1, 'Food', [['mushroom', 2], ['garlic', 1], ['barley', 1]]);
  r('chineseNoodles', 2, 'Food', [['flour', 2], ['szechuan', 1], ['starAnise', 1]], 'The oldest noodles ever found, 4,000 years old, were in a bowl in China.');
  r('garum', 2, 'Food', [['rawFish', 2], ['salt', 1]], 'Romans loved garum, a fish sauce, and put it on nearly everything.');
  r('datePastry', 2, 'Food', [['flour', 1], ['dates', 2], ['honey', 1]]);
  r('honeyCake', 2, 'Food', [['flour', 2], ['honey', 1]]);
  r('florentineSteak', 1, 'Food', [['roastBeef', 2], ['oliveOil', 1], ['salt', 1]]);
  r('cheese', 1, 'Food', [['milk', 3], ['salt', 1]]); r('oliveOil', 1, 'Food', [['olives', 4], ['glassBottle', 1]]);
  r('tea', 2, 'Food', [['teaLeaves', 2]]); r('honey', 2, 'Food', [['honeycomb', 1]]);
  // Tools and weapons.
  for (const [mat, k2] of [['copperIngot', 'copper'], ['goldIngot', 'gold']]) {
    r(k2 + 'Pickaxe', 1, 'Tools', [[mat, 3], ['stick', 2]]); r(k2 + 'Axe', 1, 'Tools', [[mat, 3], ['stick', 2]]);
    r(k2 + 'Shovel', 1, 'Tools', [[mat, 1], ['stick', 2]]); r(k2 + 'Sword', 1, 'Tools', [[mat, 2], ['stick', 1]]);
  }
  r('flintAxe', 1, 'Tools', [['flint', 2], ['stick', 1], ['rope', 1]], 'The first axes were flint, chipped to an edge and lashed to a handle.');
  r('bronzeSickle', 1, 'Tools', [['bronzeIngot', 2], ['stick', 1]]); r('ironSickle', 1, 'Tools', [['ironIngot', 2], ['stick', 1]]);
  r('bronzeSpear', 1, 'Tools', [['bronzeIngot', 1], ['stick', 3]]); r('macedonianPike', 1, 'Tools', [['ironIngot', 1], ['woodBeam', 1]], 'The sarissa was 6 metres long. A Macedonian phalanx bristled with them like a hedgehog.');
  r('sica', 1, 'Tools', [['ironIngot', 2], ['leather', 1]], 'The curved sica came from Thrace; Roman gladiators called Thraeces fought with it.');
  r('javelin', 3, 'Tools', [['stick', 3], ['flint', 1]], 'A javelin is a light spear for throwing. Greek and Roman soldiers carried two or three; Roman legionaries threw their pila just before the charge.');
  r('javelin', 4, 'Tools', [['stick', 4], ['bronzeIngot', 1]]); r('javelin', 4, 'Tools', [['stick', 4], ['ironIngot', 1]]);
  r('bow', 1, 'Tools', [['stick', 3], ['rope', 1], ['feather', 2]], 'Scythian archers shot from horseback with short, curved bows of wood, horn and sinew.');
  r('bronzePlow', 1, 'Tools', [['bronzeIngot', 3], ['woodBeam', 1]]); r('ironPlow', 1, 'Tools', [['ironIngot', 3], ['woodBeam', 1]], 'An iron-tipped plough, pulled by oxen, turned the soil so much faster that farms grew bigger.');
  r('shears', 1, 'Tools', [['ironIngot', 2]], 'Iron shears for wool came in about 1000 BCE. Before that, sheep were plucked by hand!');
  r('blowpipe', 1, 'Tools', [['ironIngot', 2]], 'Glassblowing was invented in Syria about 50 BCE: a long iron pipe, and a breath into a blob of molten glass.');
  r('obsidianBlade', 1, 'Tools', [['obsidian', 2], ['stick', 1]]);
  // Armour and clothes.
  r('cuirass', 1, 'Clothing', [['bronzeIngot', 5]], 'A muscled bronze cuirass was shaped like the chest of a strong man.');
  r('chainmail', 1, 'Clothing', [['ironIngot', 6]], 'The Celts invented chainmail: thousands of little iron rings, each linked through four others.');
  r('loricaSegmentata', 1, 'Clothing', [['ironIngot', 5], ['leather', 3]]);
  r('chineseLeather', 1, 'Clothing', [['leather', 5], ['kermesCloth', 1]]);
  r('chineseIronBamboo', 1, 'Clothing', [['ironIngot', 3], ['bambooRods', 4], ['rope', 1]]);
  r('specialArmour', 1, 'Clothing', [['ancientMetal', 4], ['orichalcum', 2]]);
  r('greaves', 1, 'Clothing', [['bronzeIngot', 2]], 'Greek hoplites wore bronze greaves to guard their shins below the shield.');
  r('tunic', 1, 'Clothing', [['linenCloth', 3]]); r('tyrianToga', 1, 'Clothing', [['tyrianCloth', 4]]); r('whiteToga', 1, 'Clothing', [['woolCloth', 4]]);
  for (const k2 of ['red', 'green', 'orange', 'tyrian', 'gold']) r(k2 + 'SilkRobe', 1, 'Clothing', [['silk', 3], [k2 === 'gold' ? 'saffronCloth' : k2 === 'red' ? 'kermesCloth' : k2 === 'green' ? 'malachiteCloth' : k2 === 'orange' ? 'saffronCloth' : 'tyrianCloth', 1]]);
  r('linenShenti', 1, 'Clothing', [['linenCloth', 2]], 'An Egyptian shenti was a simple linen kilt, wrapped round and tied.');
  r('woolChiton', 1, 'Clothing', [['woolCloth', 3]]); r('woolHimation', 1, 'Clothing', [['woolCloth', 4]]); r('silkHimation', 1, 'Clothing', [['silk', 3], ['indigoCloth', 1]]);
  r('wideHat', 1, 'Clothing', [['leather', 2], ['wheat', 2]], 'Greek travellers wore a petasos: a wide hat to keep off sun and rain.');
  r('greekMask', 1, 'Decor', [['linenCloth', 2], ['clay', 1]], 'Greek actors wore masks, so one actor could play many people, and the people at the back could see who was who.');
  r('horseArmour', 1, 'Clothing', [['ironIngot', 6], ['leather', 2]]);
  r('leatherSaddle', 1, 'Tools', [['leather', 4]]); r('silkSaddle', 1, 'Tools', [['leather', 2], ['silkCarpet', 1]]); r('clothSaddle', 1, 'Tools', [['leather', 2], ['woolCloth', 2]]);
  // Ships, chariots and siege engines.
  r('barge', 1, 'Travel', [['planks', 16], ['rope', 2]], 'Flat barges carried the stones for the pyramids down the Nile.');
  r('bireme', 1, 'Travel', [['planks', 24], ['woolCloth', 3], ['oar', 6]], 'A bireme had two rows of oars, one above the other. The Phoenicians built them first.');
  r('trireme', 1, 'Travel', [['planks', 32], ['woolCloth', 4], ['oar', 9], ['bronzeIngot', 2]], 'A trireme had 170 rowers in three rows, and a bronze ram on its nose to sink enemy ships.');
  r('quinquereme', 1, 'Travel', [['planks', 40], ['woolCloth', 5], ['oar', 12], ['bronzeIngot', 4]], 'The Romans copied a Carthaginian quinquereme that ran aground, and built a hundred in sixty days.');
  r('merchantShip', 1, 'Travel', [['planks', 28], ['woolCloth', 4], ['rope', 3]], 'Round-bellied merchant ships carried thousands of amphoras of wine and oil.');
  r('chariot', 1, 'Travel', [['planks', 6], ['bronzeIngot', 3], ['leather', 2]], 'Egyptian and Hittite chariots fought the biggest chariot battle ever, at Kadesh, with about 5,000 of them.');
  r('batteringRam', 1, 'Tools', [['woodBeam', 4], ['ironIngot', 2], ['rope', 2]]); r('ballista', 1, 'Tools', [['woodBeam', 2], ['rope', 3], ['ironIngot', 2]], 'A giant crossbow that shot bolts or stones. Romans carried them on carts.');
  // The townspeople's workplaces.
  r('pottersWheel', 1, 'Decor', [['planks', 3], ['stone', 1]]); r('sledge', 1, 'Tools', [['woodBeam', 2], ['rope', 1]], 'The Egyptians dragged huge stones on wooden sledges, pouring water on the sand in front to make it slide.');
  r('anvil', 1, 'Tools', [['ironBlock', 1], ['ironIngot', 3]]); r('dyeVat', 1, 'Decor', [['barrel', 1], ['murex', 2]]);
  r('marketStall', 1, 'Decor', [['planks', 4], ['woolCloth', 2], ['stick', 4]]); r('easel', 1, 'Decor', [['planks', 2], ['stick', 2]]);
  // December 2026.
  r('bambooMosaic', 1, 'Building', [['bambooMosaicSlab', 2]]); r('bambooMosaic', 4, 'Building', [['bambooPlanks', 4]], 'Woven and inlaid bamboo floors were laid in Chinese palaces.');
  r('saddle', 1, 'Tools', [['leather', 3], ['ironIngot', 1]], 'The first saddles were pads of cloth; the Scythians added a wooden frame. Carry a saddle and every animal you ride goes faster.');
  r('quiver', 1, 'Tools', [['leather', 2], ['stick', 6], ['feather', 3]], 'Carry a quiver and your bow shoots further, and never runs short of arrows.');
  r('torch', 6, 'Basics', [['naturalTar', 1], ['stick', 3]], 'Tar soaked into a torch burns long and bright.');
  r('merchantShip', 1, 'Travel', [['planks', 24], ['woolCloth', 4], ['rope', 2], ['naturalTar', 2]], 'Ships\' hulls were sealed with tar so they would not leak. In Mesopotamia, bitumen seeped right out of the ground.');
  r('kermesCloth', 1, 'Decor', [['woolCloth', 1], ['redAlgae', 3]]);
  r('dyedCloth', 1, 'Decor', [['woolCloth', 1], ['greenAlgae', 3]]);
  r('melonSeeds', 3, 'Food', [['melonSlice', 1]], 'Plant melon seeds in tilled earth (farmland) and they grow into a whole melon.');
  r('melon', 1, 'Food', [['melonSlice', 9]]);
  r('diggingStick', 1, 'Tools', [['stick', 2]], 'The very first farmers broke the ground with a sharpened stick. Hold it and press X on grass or earth to make farmland.');
  r('scuteArmour', 1, 'Clothing', [['armadilloScute', 6]], 'An armadillo drops a scute from its shell now and then. Six make a suit of armour.');
  r('pangolinArmour', 1, 'Clothing', [['pangolinScute', 6], ['leather', 1]], 'People in India made coats out of pangolin scales. One was given to King George III of Britain in 1820.');
  r('oracleBone', 1, 'Writing', [['bone', 1], ['torch', 1]], 'In Shang China, 3,200 years ago, priests heated an ox bone or turtle shell until it cracked, and read the answer to the king\'s question in the cracks. Their questions, carved beside the cracks, are the oldest Chinese writing.');
}
function nameOf(key) {
  return B2NAME[key] || key.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase()).replace(/\s+/g, ' ').trim();
}

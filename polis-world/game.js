import './fonts.js';
import { SHELVES } from './library.js';
import { huntingTarget, clearHuntPath , setScale as setEcologyScale } from './ecology.js';
// Polis World (computer version): the game itself.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { B2, MAXB, SHAPED, H, WL, CS, T, BLOCKS, IS_CUBE, IS_SOLID, IS_CROSS, IS_CUT, GLOW, WATER, FALLING, IS_WATER, IS_WATERY, WATER_AMT, World, buildAtlas, paintAtlas, atlasTextures, tileUV, tileSheet, shared, blockMaterial, setBlockQuality, waterMaterial, meshChunk, makeSky, setSkyQuality, waterHeight, surfaceTable, normalAtlas } from './engine.js';
import { createGraphics, QUALITY, installRoundBoxes, boxUvs , setWorldUnit } from './graphics.js';
import { createFarLand } from './farland.js';
import { ITEM, SPEED, toolDamage, LOGS, RECIPES, Inventory } from './items.js';
import { createDesigner, scrollPanel } from './designer.js';
import { TALK, ORDERS } from './talk.js';
import { ROLES, REFUGEE_NAMES, WHY, LOOKS as REFUGEE_LOOKS } from './village.js';
import { createScenery } from './scenery.js';
import { createShips, SHIP_TYPES } from './ships.js';
import { WILD, buildWild, GROUP, LAND, wildHere, HABIT, HOME, REAL } from './animals.js';
import { FISH } from './fish.js';
import { buildMC, VARIANTS, pickVariant, sexOf, SEXED } from './mcmobs.js';
import { createEvents, ARMIES, FLEETS_OF } from './events.js';
import { PARTS as BODY, JOINTS, isUpper, dress, JOBS, pose, boxModel, toolGeometry, useToolModels, LOADS, PROPS, PROP_DIST } from './people.js';
import { paintItem, extrude, toolInHand, PEOPLE_TOOL, TOOL_ITEMS, GRIP as ICON_GRIP, pixelSize, isLongTool } from './icons.js';
import { buildRelic, TOMB_TEXT, JADE_TEXT } from './relics.js';
import { Sound, CITY_LAND } from './audio.js';
import { createMachines, MACHINES } from './machines.js';
import { createMegajungle, JUNGLE } from './megajungle.js';
import { createNet, readCode, cleanName, MAX_GUESTS } from './net.js';
import { ChunkWorld } from './world2.js';
import { pickHome, citiesOf, mapPicture, CITY_NAME, declutter, fitMap } from './v2.js';
import { MAPS, KM, SIZE as MAP_SIZE, planQ, HPB, PARTS, landAt, landView, sample, TREE as TREE_KINDS, growTree, CITY_RIVERS, setKeep, YUC_DX, MOVED, allVillages } from './geo.js';
import { VR as VILLAGE_R, VILLAGE_FOLK, VILLAGE_TALK } from './villages.js';
import { EMPIRES, VILLAGE_NAMES, NEIGHBOURS, STEPS, goalText, REBUILD_BLOCKS, REBUILD_PEOPLE, CHAPTERS, CITY_JOBS, CITY_PEOPLE, RANSOM, WANDERER_KINDS, WANDERER_NAMES, BARBARIANS, RUMOURS, HUNTER_TRADES, HUNTER_TIPS, FAMOUS } from './story.js';
import { createFarLand2 } from './farland2.js';
import { createCommerce, MONEY, CHANGERS, BANK_ID, coinImg, fmt as fmtMoney, isFree } from './commerce.js';

// Shown on the launch page. If this doesn't match what you expect, your browser is using an old copy:
// reload the page while holding Shift (or Cmd+Shift+R on a Mac).
const BUILD = '29 Dec 2026 · Polis World 2 (test 55)';

// ---------- every block drops itself (December 19) ----------
// Break a block and you get that block back to place again: stone gives stone, grass gives grass, leaves give leaves,
// an ore gives the ore (break it down at the crafting table for coal, a gem, salt…). Plants still give their fruit
// too. A block with no thing of its own gets one here, named by its number so it never changes ('block129').
// Not water, bedrock, doors, beds, gates, the relic pedestal, treasure chests, the griffon's nest or growing crops.
const NO_SELF = (b, info) => !info?.name || b === 0 || b === 20 || IS_WATERY[b] || info.door || info.shape === 'door' || info.shape === 'gate' ||
  /^(Bed|Relic Pedestal|Flash-Flood Hole|Treasure Chest|Empty Chest|Griffon's Nest|Burning Furnace|Air)$/.test(info.name) || /Sprouts$|^Young |^Growing |^Ripe /.test(info.name);
const SELF = new Map();   // block → the thing that is that block
for (const [id, it] of Object.entries(ITEM)) if (it.block !== undefined && !SELF.has(it.block)) SELF.set(it.block, id);
for (let b = 1; b < BLOCKS.length; b++) {
  const info = BLOCKS[b];
  if (SELF.has(b) || NO_SELF(b, info)) continue;
  // The same block under another number (stairs turned another way) shares its thing.
  const d = info.drop, fam = d && ITEM[d]?.block !== undefined && BLOCKS[ITEM[d].block]?.name === info.name;
  if (fam) { SELF.set(b, d); continue; }
  const id = 'block' + b;
  ITEM[id] = { id, name: info.name, block: b };
  SELF.set(b, id);
}
// …and each block whose own drop used to be something else can be broken down into it at the crafting table.
for (let b = 1; b < BLOCKS.length; b++) {
  const info = BLOCKS[b], self = SELF.get(b), d = info?.drop;
  if (!self || !d || d === self || !ITEM[d] || NO_SELF(b, info) || IS_CROSS[b] || info.cut || info.shape !== 'cube') continue;
  if (ITEM[d].block !== undefined && BLOCKS[ITEM[d].block]?.name === info.name) continue;
  if (RECIPES.some((r) => r.out === d && r.inputs.length === 1 && r.inputs[0][0].includes(self))) continue;
  const back = RECIPES.find((r) => r.out === self && r.inputs.length === 1 && r.inputs[0][0].includes(d));   // (nine melon slices make a melon: a melon breaks into nine)
  RECIPES.push({ id: d + RECIPES.length, out: d, n: back ? Math.max(1, Math.floor(back.inputs[0][1] / back.n)) : 1, cat: 'Basics', inputs: [[[self], 1]], note: `Break ${info.name.toLowerCase()} down into ${ITEM[d].name.toLowerCase()}.`, furnace: false });
}

/// What a palm's bunches hold: açaí berries on a jungle palm, dates on any other (December 19).
const palmFruit = (x, z) => { const bi = world.biomeAt ? world.biomeAt(Math.floor(x), Math.floor(z)) : -1; return bi === 5 || bi === 14 ? 'acaiBerry' : 'dates'; };

// Every sound in the game is made here in the browser; there are no sound files to download.
const sound = new Sound();

const $ = (id) => document.getElementById(id);
const SAVE_KEY = 'polis-world-3';            // Polis World 2, with metre blocks again (December 2026)
const V2Q_SAVE_KEY = 'polis-world-2';        // the quarter-metre test worlds: their things and stars come across, not their buildings
// A world from the quarter-metre tests: copied across once (the old one is left as it was). Homes are moved to the same
// places on the map; what was built can't come (the blocks are a different size), so the game treats it like a world
// that changed size: things, stars, discoveries, villagers and animals come along to your home.
try {
  if (!localStorage.getItem(SAVE_KEY) && localStorage.getItem(V2Q_SAVE_KEY)) {
    const q = JSON.parse(localStorage.getItem(V2Q_SAVE_KEY));
    if (q && q.v === 1 && q.home) {
      const sc = (h) => h && [Math.round(h[0] / 4), Math.round(h[1] / 4)];
      q.home = sc(q.home); q.edits = []; q.p = null; q.grow = []; q.built = 0; q.metres = true;
      if (q.aim) { q.aim.x = Math.round(q.aim.x / 4); q.aim.z = Math.round(q.aim.z / 4); }
      for (const l of Object.values(q.lands || {})) { l.home = sc(l.home); l.edits = []; }
      localStorage.setItem(SAVE_KEY, JSON.stringify(q));
    }
  }
} catch (_) { /* no storage, or no room: start afresh */ }
// December 2026: the four lands became one world (Yucatán, the Mediterranean and Asia side by side, Egypt below the
// Mediterranean). A world saved in one land moves to the same place in the big world, and everything built in every land
// comes along: each land's blocks are shifted by where that land now sits. A copy of the old save is kept first.
try {
  const raw = localStorage.getItem(SAVE_KEY), s = raw && JSON.parse(raw);
  if (s && s.v === 1 && s.map && s.map !== 'world') {
    try { localStorage.setItem(SAVE_KEY + '-before-one-world', raw); } catch (_) { /* no room for the spare copy */ }
    const N0 = s.n || 40000, N1 = MAP_SIZE, at = (id) => { const q = PARTS.find((p) => p[0] === id); return q ? [q[1] * KM, q[2] * KM] : [0, 0]; };
    const lands = { ...(s.lands || {}), [s.map]: { edits: s.edits, home: s.home } }, edits = [], homes = {};
    for (const [id, l] of Object.entries(lands)) {
      const [ox, oz] = at(id), E = l.edits || [];
      for (let i = 0; i + 1 < E.length; i += 2) {
        const k = E[i], x = k % N0, z = Math.floor(k / N0) % N0, y = Math.floor(k / (N0 * N0));
        edits.push((y * N1 + z + oz) * N1 + x + ox, E[i + 1]);
      }
      if (l.home && id !== s.map) homes[id] = [l.home[0] + ox, l.home[1] + oz];
    }
    const [ox, oz] = at(s.map), mv = (h) => h && [h[0] + ox, h[1] + oz];
    s.home = mv(s.home); if (s.p) { s.p[0] += ox; s.p[2] += oz; }
    if (s.aim) { s.aim.x += ox; s.aim.z += oz; }
    for (const v of s.villagers || []) { v.home = mv(v.home); if (v.spot) { v.spot[0] += ox; v.spot[1] += oz; } }
    for (const a of s.animals || []) { a.x += ox; a.z += oz; a.home = mv(a.home); }
    for (const g of s.grow || []) { g[0] += ox; g[2] += oz; }
    Object.assign(s, { map: 'world', n: N1, edits, lands: {}, otherHomes: homes, oneWorld: true, layout: 4 });   // (PARTS already has every land where it is now)
    localStorage.setItem(SAVE_KEY, JSON.stringify(s));
  }
} catch (_) { /* no storage, or no room: the old save stays as it was */ }
// Test 15: Egypt moved up and across, so its coast is the Mediterranean's south coast (it used to sit square under it,
// with desert between the delta and the sea). Anything saved in Egypt's old square moves with it.
try {
  const raw = localStorage.getItem(SAVE_KEY), s = raw && JSON.parse(raw);
  if (s && s.v === 1 && s.map === 'world' && (s.layout || 1) < 2) {
    try { localStorage.setItem(SAVE_KEY + '-before-egypt-moved', raw); } catch (_) { /* no room for the spare copy */ }
    const N = s.n || MAP_SIZE, DX = 17 * KM, DZ = -8.5 * KM;
    const inOld = (x, z) => x >= 40 * KM && x < 80 * KM && z >= 40 * KM && z < 80 * KM;
    const mv = (h) => (h && inOld(h[0], h[1]) ? [h[0] + DX, h[1] + DZ] : h);
    const E = s.edits || [];
    for (let i = 0; i + 1 < E.length; i += 2) {
      const k = E[i], x = k % N, z = Math.floor(k / N) % N, y = Math.floor(k / (N * N));
      if (inOld(x, z)) E[i] = (y * N + z + DZ) * N + x + DX;
    }
    s.home = mv(s.home);
    if (s.p && inOld(s.p[0], s.p[2])) { s.p[0] += DX; s.p[2] += DZ; }
    if (s.aim && inOld(s.aim.x, s.aim.z)) { s.aim.x += DX; s.aim.z += DZ; }
    for (const v of s.villagers || []) { const was = v.home && inOld(v.home[0], v.home[1]); v.home = mv(v.home); if (was && v.spot) { v.spot[0] += DX; v.spot[1] += DZ; } }
    for (const a of s.animals || []) { if (inOld(a.x, a.z)) { a.x += DX; a.z += DZ; } a.home = mv(a.home); }
    for (const g of s.grow || []) if (inOld(g[0], g[2])) { g[0] += DX; g[2] += DZ; }
    for (const k of Object.keys(s.otherHomes || {})) s.otherHomes[k] = mv(s.otherHomes[k]);
    s.layout = 2;
    localStorage.setItem(SAVE_KEY, JSON.stringify(s));
  }
} catch (_) { /* no storage, or no room: the old save stays as it was */ }
// Test 52: the lands were repositioned into one land mass: the Maya lands, Europe and Asia in a row, Egypt straight below
// Europe. Egypt moved from [57, 31.5] km to [39.4, 39.5]; Yucatán, which test 51 had moved 14.4 km east, is back where it
// was. Everything saved in a land that moved moves with it (by where that land was then): blocks, chests, books, fert,
// paths, the kept-ground lists, things on the ground, and a walk over homes, villagers and what they were building,
// animals, the story, farms, buildings, the spawn point… A copy of the old save is kept first.
try {
  const raw = localStorage.getItem(SAVE_KEY), s = raw && JSON.parse(raw);
  if (s && s.v === 1 && s.map === 'world' && (s.layout || 1) < 4) {
    try { localStorage.setItem(SAVE_KEY + '-before-lands-moved', raw); } catch (_) { /* no room for the spare copy */ }
    const km = KM, [ex, ez] = MOVED.egypt.map((v) => Math.round(v * km));
    if (s.layout === 3) moveRegion(s, (x, z) => x >= YUC_DX * km && x < (40 + YUC_DX / 2) * km && z < 40 * km, -Math.round(YUC_DX * km), 0);   // (test 51's Yucatán, back)
    moveRegion(s, (x, z) => x >= 57 * km && x < 97 * km && z >= 33.5 * km && z < 71.5 * km && !(x >= 80 * km && z < 40 * km), ex, ez);   // Egypt
    s.layout = 4;
    localStorage.setItem(SAVE_KEY, JSON.stringify(s));
  }
} catch (_) { /* no storage, or no room: the old save stays as it was */ }
/// Moves everything of a save that lay in a region (blocks: inR(x, z)) by (DX, DZ) blocks, in place.
function moveRegion(s, inR, DX, DZ) {
  const N = s.n || MAP_SIZE;
  const key = (k) => { const x = k % N, z = Math.floor(k / N) % N, y = Math.floor(k / (N * N)); return inR(x, z) ? (y * N + z + DZ) * N + x + DX : k; };
  const E = s.edits || [];
  for (let i = 0; i + 1 < E.length; i += 2) E[i] = key(E[i]);
  for (const f of ['chests', 'books']) if (s[f]) s[f] = Object.fromEntries(Object.entries(s[f]).map(([k, v]) => [String(key(+k)), v]));
  if (Array.isArray(s.fert)) s.fert = s.fert.map(key);
  if (Array.isArray(s.paths)) s.paths = s.paths.map((p) => { const [x, z] = String(p).split(',').map(Number); return inR(x, z) ? `${x + DX},${z + DZ}` : p; });
  for (const f of ['keep', 'keep3', 'keep4', 'keep5']) if (Array.isArray(s[f])) for (const c of s[f]) if (Array.isArray(c) && inR(c[0] * 64, c[1] * 64)) { c[0] += DX / 64; c[1] += DZ / 64; }
  if (Array.isArray(s.ground)) for (const g of s.ground) if (inR(g[2], g[4])) { g[2] += DX; g[4] += DZ; }
  // Everything else that says where something is: [x, z, …], [x, y, z, …] (a y is under 1200, a z isn't, in any land
  // that moved) and { x, z } (tx/tz, cx/cz…).
  const walk = (o, depth) => {
    if (!o || typeof o !== 'object' || depth > 9) return;
    if (Array.isArray(o)) {
      if (o.length >= 2 && typeof o[0] === 'number' && typeof o[1] === 'number') {
        const zi = o.length >= 3 && typeof o[2] === 'number' && o[1] < 1200 && o[2] >= 1200 ? 2 : 1;
        if (o[0] >= 600 && inR(o[0], o[zi])) { o[0] += DX; o[zi] += DZ; }
        return;
      }
      for (const v of o) walk(v, depth + 1);
      return;
    }
    for (const k of Object.keys(o)) {
      const v = o[k], kz = k.slice(0, -1) + 'z';
      if (typeof v === 'number' && k.endsWith('x') && typeof o[kz] === 'number') { if (inR(v, o[kz])) { o[k] = v + DX; o[kz] += DZ; } }
      else if (v && typeof v === 'object') walk(v, depth + 1);
    }
  };
  for (const f of ['home', 'otherHomes', 'p', 'grow', 'story', 'fire', 'farms', 'buildings', 'capital', 'builtSites', 'cleared', 'villagers', 'animals', 'aim', 'spawn', 'machines']) walk(s[f], 0);
}
const OLD_SAVE_KEY = 'polis-world-web-1';    // the first world: never touched, and can be downloaded from the launch page
// Polis World 2: a block is a metre again (it was a quarter of a metre for a while). Everything about how people move is
// measured in metres times U, blocks to the metre, so the size of a block can change in one place.
const U = 1;
const DEBUG_PAGE = new URLSearchParams(location.search).has('debug');
setWorldUnit(1 / U);
setEcologyScale(U);
// Bumped when the world itself changes (2: whole cities). Old saves keep everything, except changes inside the new cities.
const WORLD_VERSION = 15;   // 15: the World Bank, in the middle of the map south of Babylon · 14: Hugh's megajungle on the north-east plateau (nothing rebuilt: what you built there stays) · 13: Florence rebuilt bigger, with Leonardo's working machines · 12: Florence, Leonardo's city, north of Rome · 11: the ruins of Liangzhu, the jade city, added south of the Yangtze   // 5: Olympia · 6: the Great Wall reaches round China · 7: Rome rebuilt around a full-size Colosseum · 8: Giza rebuilt at full size, with the tomb inside the Great Pyramid · 9: the tomb's passages made walkable and moved inside the stone · 10: a stair you can climb to the pyramid's door, and the Sphinx moved east with a chamber under it
const LOG_LEAVES = { 7: 8, 9: 10, 11: 12, 24: 25, 124: 125, 126: 127, 128: 129, 130: 131, 132: 133, 157: 158, [B2.mangroveLog]: B2.mangroveLeaves };   // every kind of trunk, and its own leaves
/// Anything leafy that a tree carries. Trees don't always wear their own leaves: an olive is oak wood under silvery
/// spruce-like leaves, and an apple tree mixes apple boughs with plain oak leaves. Any of these counts.
const LEAFY = new Uint8Array(1024); for (const b of [8, 10, 12, 25, 125, 127, 129, 131, 133, 134, 158, B2.mangroveLeaves, B2.palmCrown]) LEAFY[b] = 1;   // (a palm's crown of fronds counts as its leaves)
/// Things that grow on a tree and come down with it: cocoa pods, açaí, hives, cocoons, vines, and the waterblock
/// moss round an ironwood's rain pool.
const ON_TREE = new Uint8Array(1024); for (const b of [135, 136, 139, 140, 141, 142, 159, 160]) ON_TREE[b] = 1;

// ---------- input mode: computer (keyboard and mouse) or touch screen ----------
const input = { mode: matchMedia('(hover: none) and (pointer: coarse)').matches ? 'touch' : 'desk', keys: new Set(), joy: { x: 0, y: 0 }, mining: false, buildMode: false, freeLook: false };
function setMode(m) {
  if (input.mode === m) return;
  input.mode = m;
  document.body.dataset.mode = m;
  if (m === 'touch' && document.pointerLockElement) document.exitPointerLock();
  updateHelp();
}
document.body.dataset.mode = input.mode;

// ---------- renderer, scene, lights ----------
const canvas = $('view');
// No hardware smoothing on the screen itself: on Balanced and Amazing the world is drawn into a picture of its own
// first (smoothed there), and on Fast every pixel counts.
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(68, 1, 0.1, 30000);   // far enough to see the far mountains, 20 km off
scene.fog = new THREE.Fog(0x9cc4ee, 60, 150);
const hemi = new THREE.HemisphereLight(0xbfd8ff, 0x6b5a45, 1.2);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff2dd, 2.6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -48 * U, right: 48 * U, top: 48 * U, bottom: -48 * U, near: 1, far: 2400 * U });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.05;
scene.add(sun, sun.target);
// The lights shine in every drawing pass (the world, then the water and see-through things).
hemi.layers.enableAll(); sun.layers.enableAll();
installRoundBoxes();
const gfx = createGraphics(renderer, { shared, sun });
const sky = makeSky(gfx.settings);
scene.add(sky);
gfx.onChange((q) => setSkyQuality(sky, q));

function resize() {
  const w = innerWidth, h = innerHeight;
  gfx.resize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

// ---------- game state ----------
let far2 = null, world = null, mats = null, atlasTex = null, scenery = null, ships = null, events = null, machines = null, jungle = null, farland = null;
const look = { day: 1, warm: 0, under: false, horizon: new THREE.Color(), rain: 0, light: new THREE.Color(1, 1, 1), px: 500 };   // the light right now, for the sky and its life
// The weather. It clouds over, rains for a while, then clears, and does it again later in the day.
// `now` is how hard it is raining this instant; `until` is the clock reading when this spell ends.
const W = { now: 0, want: 0, next: -1 };
const G = {
  clock: 7 * 60, stars: 0, found: new Set(), talked: new Set(), relics: new Set(), hunger: 10, health: 10, placed: {}, cities: {}, camp: null, villagers: [], giftDay: 0,
  edits: new Map(), firstPerson: true, camDist: 5.5, started: false, paused: true,
  worn: { body: null, head: null, neck: null },   // what you have on
};
const inv = new Inventory();
let selected = 0;
// Money: every city's own, a purse to keep it in, markets, the rulers' work and the World Bank (commerce.js).
const money = createCommerce({
  inv, talked: { has: (k) => G.talked.has(k), add: (k) => G.talked.add(k) },
  clock: () => G.clock, icon: (id, size) => iconImg(id, size), cityName: (id) => ({ giza: 'Giza', forbiddenCity: 'Beijing' }[id] ?? SITE_TEXT[id]?.name ?? id),
  receive: (id, n) => { const left = inv.add(id, n); if (left) dropItem(id, left, P.x, P.y + 1, P.z); toast(`+${n} ${ITEM[id]?.name ?? id}`, id); refreshHotbar(); },
  stars: (n, why) => addStars(n, why), save: () => scheduleSave(), hud: () => refreshMoney(true), hotbar: () => refreshHotbar(),
  toast: (t, id) => toast(t, id), card: (t, sub, body) => showCard(t, sub, body), sound: (k) => sound.play(k),
  dialogue: (name, title, text, choices) => showDialogue(name, title, text, choices), closeDialogue: (who) => closeDialogue(who),
  open: () => { if (openPanel !== 'shop') { closePanels(true); openPanel = 'shop'; if (document.pointerLockElement) document.exitPointerLock(); } renderPanel(); },
  refresh: () => { if (openPanel === 'shop') renderPanel(); }, close: () => closePanels(),
  here: () => moneyHere, lastCity: () => moneyLast, cityPos: (id) => G.cities?.[id]?.center || null, stallChanged: (city) => { if (G.started || world) showStall(city); },
});
const P = { x: 0, y: 0, z: 0, vx: 0, vz: 0, vy: 0, yaw: 0, pitch: -0.25, ground: false, water: false, step: 0, walk: 0, swing: 0 };

// ---------- chunks ----------
const chunks = new Map();          // "cx,cz" → THREE.Group
const dirty = new Set();
let viewChunks = 10;   // (10 chunks is 160 m; the far land does the rest)
function chunkKey(cx, cz) { return cx + ',' + cz; }
function buildChunk(cx, cz) {
  const k = chunkKey(cx, cz);
  const g = meshChunk(world, cx, cz);
  let group = chunks.get(k);
  if (group) { for (const m of group.children) m.geometry.dispose(); group.clear(); }
  else { group = new THREE.Group(); chunks.set(k, group); scene.add(group); }
  if (farland) farland.setLoaded(cx, cz, true);
  for (const [geo, mat, shadow] of [[g.solid, mats.solid, true], [g.cut, mats.cut, true], [g.water, mats.water, false]]) {
    if (!geo) continue;
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = shadow; m.receiveShadow = true;
    if (mat === mats.water) { m.renderOrder = 5; m.userData.water = true; }
    group.add(m);
  }
}
function markDirty(x, z, reach = 5) {
  for (let cz = Math.floor((z - reach) / CS); cz <= Math.floor((z + reach) / CS); cz++)
    for (let cx = Math.floor((x - reach) / CS); cx <= Math.floor((x + reach) / CS); cx++)
      if (chunks.has(chunkKey(cx, cz))) dirty.add(chunkKey(cx, cz));
}
function streamChunks(budgetMs) {
  const t0 = performance.now();
  world.clock++;
  // Changed chunks first (nearest first), then new ones around you.
  if (dirty.size) {
    const list = [...dirty].map((k) => k.split(',').map(Number)).sort((a, b) => dist2(a) - dist2(b));
    for (const [cx, cz] of list) { dirty.delete(chunkKey(cx, cz)); buildChunk(cx, cz); if (performance.now() - t0 > budgetMs) return; }
  }
  // Polis World 2: the land is made in the background. A chunk is drawn once it and the four round it have arrived.
  const pcx = Math.floor(P.x / CS), pcz = Math.floor(P.z / CS), n = Math.ceil(world.n / CS);
  const want = [], ask = [];
  for (let cz = pcz - viewChunks - 1; cz <= pcz + viewChunks + 1; cz++) for (let cx = pcx - viewChunks - 1; cx <= pcx + viewChunks + 1; cx++) {
    if (cx < 0 || cz < 0 || cx >= n || cz >= n) continue;
    const d = Math.hypot(cx - pcx, cz - pcz);
    if (d > viewChunks + 1.5) continue;
    if (!world.has(cx, cz)) ask.push([cx, cz, d]);
    if (d <= viewChunks && !chunks.has(chunkKey(cx, cz))) want.push([cx, cz, d]);
  }
  ask.sort((a, b) => a[2] - b[2]);
  world.request(ask);
  want.sort((a, b) => a[2] - b[2]);
  // The far land fills in everything past the nearest chunk not drawn yet (so the sky never shows through a gap).
  // (a chunk's nearest corner is 0.71 of a chunk nearer than its middle; past viewChunks nothing is drawn)
  if (far2) far2.setHole(Math.max(CS, (Math.min(want.length ? want[0][2] : 1e9, viewChunks + 0.03) - 0.72) * CS));
  for (const [cx, cz] of want) {
    if (!(world.has(cx, cz) && world.has(cx + 1, cz) && world.has(cx - 1, cz) && world.has(cx, cz + 1) && world.has(cx, cz - 1))) continue;
    buildChunk(cx, cz);
    if (performance.now() - t0 > budgetMs) break;
  }
  for (const [k, group] of chunks) {
    const [cx, cz] = k.split(',').map(Number);
    if (Math.hypot(cx - pcx, cz - pcz) > viewChunks + 2) { for (const m of group.children) m.geometry.dispose(); scene.remove(group); chunks.delete(k); if (farland) farland.setLoaded(cx, cz, false); }
  }
  // Keep the land near you (and a ring round it) in memory; the rest is made again if you come back.
  if (world.clock % 60 === 0) world.forget(Math.pow(2 * viewChunks + 8, 2));
}
const dist2 = ([cx, cz]) => (cx * CS + 8 - P.x) ** 2 + (cz * CS + 8 - P.z) ** 2;

// ---------- changing blocks ----------
function setBlock(x, y, z, b) {
  const old = world.get(x, y, z);
  if (old === b) return;
  world.set(x, y, z, b);
  G.edits.set(world.idx(x, y, z), b);
  if (net.role && !netApplying) netEdits.push(world.idx(x, y, z), b);   // playing together: everyone else gets it too
  const wet = (IS_WATER[old] || old === 0) && (IS_WATER[b] || b === 0);
  markDirty(x, z, GLOW[b] > 0 || GLOW[old] > 0 ? 9 : wet ? 1 : 5);
  wakeWater(x, y, z);
}

// ---------- water that flows ----------
// Still water (a source) stays put. Next to an opening it spreads out in thinner and thinner sheets (7 steps), pours
// straight down over edges, and two still waters side by side over solid ground fill the gap between them.
const flowQ = [], flowSet = new Set();
let flowT = 0;
function wakeWater(x, y, z) {
  for (const [dx, dy, dz] of [[0, 0, 0], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
    const qx = x + dx, qy = y + dy, qz = z + dz;
    if (!world.inb(qx, qz) || qy < 1 || qy >= H - 1) continue;
    const i = world.idx(qx, qy, qz);
    if (!flowSet.has(i)) { flowSet.add(i); flowQ.push(i); }
  }
}
const canFill = (b) => b === 0 || (IS_CROSS[b] && !IS_WATERY[b] && b !== 58);
const isStill = (b) => b === WATER || (IS_WATERY[b] && !IS_WATER[b]);
function spreadFrom(x, y, z) {
  const b = world.get(x, y, z);
  if (!IS_WATER[b]) return 0;
  if (b === FALLING) { const below = world.get(x, y - 1, z); return IS_SOLID[below] ? 8 : 0; }
  return WATER_AMT[b];
}
function washAway(x, y, z) {
  const b = world.get(x, y, z);
  if (IS_CROSS[b] && !IS_WATERY[b]) { const d = b === 56 ? 'torch' : BLOCKS[b].drop; if (d) dropItem(d, 1, x + 0.5, y + 0.5, z + 0.5, 0.5); }
}
function updateWater(i) {
  const n = world.n, x = i % n, z = Math.floor(i / n) % n, y = Math.floor(i / (n * n));
  const b = world.get(x, y, z);
  if (!(IS_WATER[b] || canFill(b)) || siteOf(x, y, z) !== null) return;
  if (b !== WATER) {
    let want;
    if (IS_WATERY[world.get(x, y + 1, z)]) want = FALLING;
    else {
      let best = 0, still = 0;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nb = world.get(x + dx, y, z + dz); if (isStill(nb)) still++; best = Math.max(best, spreadFrom(x + dx, y, z + dz)); }
      const below = world.get(x, y - 1, z);
      if (still >= 2 && (IS_SOLID[below] || below === WATER)) want = WATER;
      else want = best >= 2 ? 80 + best - 1 : 0;
    }
    if (want === 0 && !IS_WATER[b]) return;
    if (want !== b) { if (!IS_WATER[b]) washAway(x, y, z); setBlock(x, y, z, want); }
    if (want === 0) return;
  }
  const cur = world.get(x, y, z), a = cur === FALLING ? 8 : WATER_AMT[cur];
  const below = world.get(x, y - 1, z);
  if (y > 1 && (canFill(below) || (IS_WATER[below] && below !== WATER && below !== FALLING))) { washAway(x, y - 1, z); setBlock(x, y - 1, z, FALLING); return; }
  // Water only spreads sideways when it can't fall any further: over solid ground or on top of still water.
  if (IS_WATER[below] && below !== WATER) return;
  if (cur === FALLING && IS_WATERY[below]) return;
  if (a <= 1) return;
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nb = world.get(x + dx, y, z + dz);
    if (siteOf(x + dx, y, z + dz) !== null) continue;
    if (canFill(nb)) { washAway(x + dx, y, z + dz); setBlock(x + dx, y, z + dz, 80 + a - 1); }
    else if (IS_WATER[nb] && nb !== WATER && nb !== FALLING && WATER_AMT[nb] < a - 1) setBlock(x + dx, y, z + dz, 80 + a - 1);
  }
}
function updateFlow(dt) {
  // In a friend's world the host's computer works out where the water runs, and sends the result.
  if (net.role === 'guest' || guestWorld) { if (flowQ.length) { flowQ.length = 0; flowSet.clear(); } return; }
  flowT -= dt;
  if (flowT > 0 || !flowQ.length) return;
  flowT = 0.25;
  const batch = flowQ.splice(0, Math.min(flowQ.length, 400));
  for (const i of batch) flowSet.delete(i);
  for (const i of batch) updateWater(i);
}
/// Which way the water is pushing at a spot (it runs from deeper to shallower, and falls).
function currentAt(x, y, z) {
  const b = world.get(x, y, z);
  if (!IS_WATER[b] || b === WATER) return [0, 0, 0];
  if (b === FALLING) return [0, -1, 0];
  let fx = 0, fz = 0;
  const a = WATER_AMT[b];
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nb = world.get(x + dx, y, z + dz);
    if (IS_WATER[nb]) { const d = a - (nb === FALLING ? 0 : WATER_AMT[nb]); fx += dx * d; fz += dz * d; }
    else if (canFill(nb) || IS_WATER[world.get(x + dx, y - 1, z + dz)]) { fx += dx * a; fz += dz * a; }
  }
  const l = Math.hypot(fx, fz);
  return l > 0 ? [fx / l, 0, fz / l] : [0, 0, 0];
}

// ---------- the player's body ----------
function boxMesh(w, h, d, color, x, y, z) {
  const m = new THREE.Mesh(boxUvs(new THREE.BoxGeometry(w, h, d)), new THREE.MeshLambertMaterial({ color }));
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
}
// Every person shares one material; their colours are painted on the boxes themselves.
const PERSON_MAT = new THREE.MeshLambertMaterial({ vertexColors: true });
function person(look) {
  // Built from the same body parts as the townspeople: a face, hands, sandals, a belt, hair (and maybe a beard or hat).
  // The boxes that move together (the head, each arm, each leg, the body) are joined into one mesh: the same person,
  // drawn in a handful of pieces instead of two dozen, which matters a great deal in a busy city.
  const g = new THREE.Group(), joints = {};
  const colors = { eye: 0x1e2a44, white: 0xf2efe8, nose: new THREE.Color(look.skin).offsetHSL(0, 0, -0.06).getHex(), mouth: 0x8a3a32, shoes: 0x5a3a22, belt: 0x6b4a2b, gold: 0xe0b84a, sleeves: look.shirt, ...look };
  for (const [j, at] of Object.entries(JOINTS)) { const q = new THREE.Group(); q.position.set(...at); g.add(q); joints[j] = q; }
  const pupils = [], perJoint = {};
  for (const [name, joint, ctr, size, key] of BODY) {
    let cc = ctr, sz = size, col = colors[key];
    if (name.startsWith('hat')) { const piece = look.hat?.find((q) => q[0] === name); if (!piece) continue; sz = piece[1]; cc = piece[2]; col = piece[3]; }
    if ((name === 'robe' && !look.robe) || (name === 'beard' && !look.beard) || (name === 'hairBack' && !look.longHair) || (name === 'neck' && !look.necklace)) continue;
    // The pupils stay separate, so the eyes can follow something instead of staring straight ahead.
    if (name === 'pupilL' || name === 'pupilR') {
      const mesh = boxMesh(sz[0], sz[1], sz[2], col, cc[0], cc[1], cc[2]);
      mesh.castShadow = false; mesh.userData.x = cc[0]; mesh.userData.y = cc[1]; pupils.push(mesh); joints[joint].add(mesh);
      continue;
    }
    (perJoint[joint] ??= []).push([cc[0] - sz[0] / 2, cc[1] - sz[1] / 2, cc[2] - sz[2] / 2, cc[0] + sz[0] / 2, cc[1] + sz[1] / 2, cc[2] + sz[2] / 2, col ?? 0xffffff]);
  }
  for (const [j, boxes] of Object.entries(perJoint)) {
    const mesh = new THREE.Mesh(boxModel(boxes), PERSON_MAT);
    mesh.castShadow = mesh.receiveShadow = true;
    joints[j].add(mesh);
  }
  g.scale.setScalar(U);   // (drawn at life size)
  return { g, legs: [joints.legL, joints.legR], arms: [joints.armL, joints.armR], head: joints.head, pupils };
}
// How you look with nothing on but your own clothes. Anything you wear is laid over the top of this.
const BASE_LOOK = { skin: 0xdcae86, shirt: 0xa83226, sleeves: 0xa83226, pants: 0x5a4632, hair: 0x3a2716, belt: 0x3a2a1a };
/// Your base look with whatever you're wearing layered on: body first, then the collar, then the hat.
function outfitLook(worn = G.worn) {
  let look = { ...BASE_LOOK };
  for (const slot of ['body', 'neck', 'head']) {
    const id = worn && worn[slot];
    if (id && ITEM[id] && ITEM[id].wear) look = { ...look, ...ITEM[id].wear };
  }
  return look;
}
let playerBody = person(outfitLook());
scene.add(playerBody.g);
/// Build your body again in what you're wearing now, keeping where you were standing and what you held.
function redressPlayer() {
  const old = playerBody;
  const pos = old.g.position.clone(), rotY = old.g.rotation.y, vis = old.g.visible;
  scene.remove(old.g);
  heldMesh = null;
  playerBody = person(outfitLook());
  playerBody.g.position.copy(pos); playerBody.g.rotation.y = rotY; playerBody.g.visible = vis;
  scene.add(playerBody.g);
  refreshHotbar();
  dressPreview.rebuild();
}
let heldMesh = null;
// In first person you see your own right arm and whatever is in your hand, at the bottom right of the screen.
scene.add(camera);
const fpHand = new THREE.Group();
const fpArm = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.075, 0.45), [0, 0, 0, 0, 0, 0].map((_, i) => new THREE.MeshLambertMaterial({ color: i === 4 ? 0xdcae86 : 0xa83226 })));
fpArm.position.set(0, 0, 0.12);
fpHand.add(fpArm);
// Drawn on top of everything, so your hand never disappears into a wall you're standing against.
// (Counted as see-through, so it is drawn after the water and everything else, in every graphics setting.)
const onTop = (m) => { m.renderOrder = 999; for (const mat of [].concat(m.material)) { mat.depthTest = false; mat.depthWrite = false; mat.transparent = true; } };
onTop(fpArm);
fpHand.position.set(0.3, -0.3, -0.9);
fpHand.rotation.set(0.25, -0.18, 0);
camera.add(fpHand);
let fpHeld = null;

// ---------- input ----------
const KEYMAP = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r' };
addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement) return;
  if (openPanel === 'designer') return;
  // With a window open (inventory and crafting, designs, controls, the map…), the arrow keys and Page Up/Down scroll it.
  if (openPanel && ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown'].includes(e.code)) {
    e.preventDefault();
    const root = document.getElementById(openPanel === 'name' ? 'nameBox' : openPanel);
    scrollPanel(root, e.code === 'ArrowUp' || e.code === 'PageUp' ? -1 : 1, e.code.startsWith('Page'));
    return;
  }
  setMode('desk');
  if (KEYMAP[e.code] || e.code === 'Space') e.preventDefault();
  if (!G.started) return;
  input.keys.add(e.code);
  if (e.repeat) return;
  if (e.code.startsWith('Digit') && e.code !== 'Digit0') selectSlot(Number(e.code.slice(5)) - 1);
  if (e.code === 'KeyE' || e.code === 'KeyI') togglePanel('inventory');
  if (e.code === 'KeyM') togglePanel('map');
  if (e.code === 'KeyV') { G.firstPerson = !G.firstPerson; toast(G.firstPerson ? 'First-person view' : 'Third-person view'); }
  if (e.code === 'KeyF') eat();
  if (e.code === 'KeyH') togglePanel('help');
  if (e.code === 'KeyP') togglePanel('friends');
  if (e.code === 'KeyG') { if (openPanel === 'shop') closePanels(); else money.open('purse'); }
  if (e.code === 'KeyJ' && !openPanel && !dialogueOpen) showStory();
  if (e.code === 'KeyN') togglePanel('guide');
  if (e.code === 'KeyY') togglePanel('village');
  if (e.code === 'KeyB') { if (D.mode) endDesign(); togglePanel('designs'); }
  if (e.code === 'KeyR' && D.mode === 'place') { D.rot = (D.rot + 1) % 4; buildGhost(); }
  // T makes a twin of the animal you're looking at, if it's one of yours.
  if (e.code === 'KeyT' && !openPanel && !dialogueOpen && !D.mode) {
    const a = aimFrom();
    // Pick the one you mean: the animal with twins left in it today comes first, then any of yours,
    // then anything at all (so a wild one can still tell you why it won't). Otherwise the twin you
    // just made stands closest and answers for its parent.
    const score = (m) => (canTwin(m) ? 0 : m.tame ? 1 : 2);
    const list = mobs.filter((m) => !m.dead && Math.hypot(m.x - P.x, m.z - P.z) < 4.5);
    if (a.who && !list.includes(a.who)) list.push(a.who);
    const near = list.sort((p, q) => score(p) - score(q) || Math.hypot(p.x - P.x, p.z - P.z) - Math.hypot(q.x - P.x, q.z - P.z))[0];
    if (near) cloneAnimal(near);
    else message('Stand close to one of your own tamed animals and press T to make a twin of it.');
  }
  if (e.code === 'KeyZ') G.camDist = Math.max(2.5, G.camDist - 1);
  if (e.code === 'KeyC') G.camDist = Math.min(14, G.camDist + 1);
  // X builds, the same as right-click: places the block in your hand (or builds the design you're placing).
  // (Enter mustn't also press whichever button last had the focus, like one on the launch page.)
  if ((e.code === 'Enter' || e.code === 'NumpadEnter') && !openPanel && !dialogueOpen) { e.preventDefault(); if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); }
  if ((e.code === 'Enter' || e.code === 'NumpadEnter') && !openPanel && !dialogueOpen && !D.mode) { const B = buildingHere(); if (B) { showBuildingStats(B); return; } }   // (at one of the village's buildings: its records)
  if ((e.code === 'KeyX' || e.code === 'Enter' || e.code === 'NumpadEnter') && !openPanel && !dialogueOpen) { if (D.mode) designAction(); else useOrPlace(); }   // (Enter as well, December 19)
  // Q drops what's in your hand: one at a time, or the whole stack with Shift or Ctrl.
  if (e.code === 'KeyQ' && !openPanel && !dialogueOpen && !D.mode) throwHeld(e.shiftKey || e.ctrlKey || e.metaKey);
  // Escape always gives you the mouse back (December 13): it shuts any window without taking the mouse again, and
  // pauses the drag-free looking too, until you click the game.
  if (e.code === 'Escape') { if (D.mode) endDesign(); letGoOfMouse(); }
});
addEventListener('keyup', (e) => input.keys.delete(e.code));
addEventListener('blur', () => { input.keys.clear(); input.mining = false; });
// (test 53) Looking round without the mouse lock, the pointer used to slip off the edge of the window and the game let go
// of it. Now, if it leaves by an edge, the view keeps turning that way until the pointer comes back (or you switch to
// another app), the same as resting it on the edge.
document.addEventListener('mouseleave', (e) => {
  if (!input.freeLook || input.letGo || !G.started) { edgeAt = null; return; }
  edgeAt = [Math.min(1, Math.max(0, e.clientX / innerWidth)), Math.min(1, Math.max(0, e.clientY / innerHeight))];
  if (edgeAt[0] > 0.02 && edgeAt[0] < 0.98 && edgeAt[1] > 0.02 && edgeAt[1] < 0.98) edgeAt = null;
});
addEventListener('blur', () => { edgeAt = null; });

canvas.addEventListener('mousedown', (e) => {
  setMode('desk');
  if (!G.started) return;
  if (!document.pointerLockElement && (!input.freeLook || input.letGo)) { requestLock(); return; }
  if (input.freeLook) { drag = { x: e.clientX, y: e.clientY, moved: false }; try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (_) { /* still refused */ } goFullScreen(); }
  if (D.mode) { if (e.button === 2 && D.mode === 'place') { D.rot = (D.rot + 1) % 4; buildGhost(); } else if (e.button === 0) designAction(); return; }
  if (e.button === 0 && machines && machines.riding) { machineClick = true; return; }   // in a machine, a click fires its guns or its bow
  if (e.button === 0 && weaponHeld()) { weaponDown(); return; }   // (a weapon never digs: a click uses it)
  if (e.button === 0) { const a = aimFrom(); if (a.who) { if (!hitPerson(a.who)) interact(a.who); } else input.mining = true; }
  if (e.button === 2) useOrPlace();
});
addEventListener('mouseup', (e) => { if (e.button === 0) { input.mining = false; if (weaponHeld()) weaponUp(); } drag = null; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
let drag = null, edgeAt = null;
/// Keep turning while the pointer rests near the edge of the window (looking round without the mouse lock).
function edgeTurn(dt) {
  if (!input.freeLook || nativeLook || input.letGo || !edgeAt || !G.started || openPanel || dialogueOpen || document.pointerLockElement) return;
  const [ex, ey] = edgeAt, k = (v) => (v < 0.08 ? -(0.08 - v) / 0.08 : v > 0.92 ? (v - 0.92) / 0.08 : 0);
  P.yaw -= k(ex) * dt * 2.2;
  P.pitch = Math.max(-1.45, Math.min(1.45, P.pitch - k(ey) * dt * 1.4));
}
const turnBy = (mx, my) => { P.yaw -= mx * 0.0024; P.pitch = Math.max(-1.45, Math.min(1.45, P.pitch - my * 0.0024)); };
// (test 54) In the app (iPad with a mouse or trackpad, or the iPad app on a Mac) the web view can't hold the mouse, so the
// app reads the mouse itself (GCMouse) and hands its movement to the game here: it keeps turning you however far the
// mouse goes, even with the pointer at the edge of the screen. The app hides the pointer while you play (updateCursor).
let nativeLook = false;
window.polisNative = {
  look(dx, dy) {
    nativeLook = true;
    if (!G.started || input.mode !== 'desk' || input.letGo || openPanel || dialogueOpen || document.pointerLockElement === canvas) return;
    turnBy(dx * 1.4, -dy * 1.4);
  },
};
addEventListener('mousemove', (e) => {
  if (document.pointerLockElement === canvas) { turnBy(e.movementX, e.movementY); return; }
  // Without the mouse lock (Safari, the Claude app's browser, anything that refuses it) you look round just by moving
  // the mouse, no button needed; and with the pointer near the edge of the window you keep turning that way.
  edgeAt = nativeLook ? null : [e.clientX / innerWidth, e.clientY / innerHeight];
  if (input.freeLook && nativeLook) return;   // (in the app the mouse's own movement turns you: polisNative.look)
  if (input.freeLook && !input.letGo && G.started && !openPanel && !dialogueOpen) {
    if (drag && !drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 3) { drag.moved = true; input.mining = false; }
    turnBy((e.movementX || 0) * 1.6, (e.movementY || 0) * 1.6);
    return;
  }
  if (!drag) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (!drag.moved && Math.hypot(dx, dy) > 3) { drag.moved = true; input.mining = false; }
  if (drag.moved) turnBy(dx * 1.6, dy * 1.6);
  drag.x = e.clientX; drag.y = e.clientY;
});
addEventListener('wheel', (e) => {
  if (!G.started || openPanel) return;
  if (e.ctrlKey) { G.camDist = Math.max(2.5, Math.min(14, G.camDist + Math.sign(e.deltaY))); e.preventDefault(); return; }
  selectSlot((selected + (e.deltaY > 0 ? 1 : 8)) % 9);
}, { passive: false });
/// Let go of the mouse: shut any window, release the lock, stop looking round with the mouse, and show the "Click to
/// play" veil, so the pointer is yours to use (until you click the game again).
function letGoOfMouse() {
  closePanels(true);
  input.letGo = true; input.mining = false; edgeAt = null;
  if (document.pointerLockElement) document.exitPointerLock();
  refreshPaused();
}
function requestLock() {
  if (input.mode !== 'desk') return;
  input.letGo = false;
  if (input.freeLook) { refreshPaused(); return; }
  let asked = false;
  try { const p = canvas.requestPointerLock(); asked = true; if (p && p.catch) p.catch(lockRefused); } catch (_) { lockRefused(); }
  // Some browsers refuse to hold the mouse and never say so. If it has never once caught, play without it.
  // (Only ever: the game lets go of the mouse itself whenever a window opens, and that mustn't count as a refusal.)
  if (asked) setTimeout(() => { if (!lockEverHeld && document.pointerLockElement !== canvas) dragLookInstead(); }, 2500);
}
/// The browser said no this time. If it has held the mouse before, that's only Chrome's pause after Escape: try again
/// in a moment (and the "Click to play" veil stays up meanwhile), rather than letting the pointer roam.
function lockRefused() {
  if (!lockEverHeld) { dragLookInstead(); return; }
  refreshPaused();
  setTimeout(() => { if (document.pointerLockElement !== canvas && !input.letGo && !openPanel && !dialogueOpen && G.started && input.mode === 'desk') { try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => refreshPaused()); } catch (_) { /* the veil asks for a click */ } } }, 1300);
}
/// (test 53) Where the browser won't hold the mouse, fill the screen instead (once a session, on a click: browsers only
/// allow it then), so the pointer can't wander off the game; and ask for the mouse again once it's filled, since some
/// browsers (Safari) are happier to hold it then.
let triedFull = false;
function goFullScreen() {
  if (triedFull || input.mode !== 'desk' || document.fullscreenElement || document.webkitFullscreenElement) return;
  triedFull = true;
  const el = document.documentElement, go = el.requestFullscreen || el.webkitRequestFullscreen;
  try { const p = go && go.call(el); if (p && p.catch) p.catch(() => {}); } catch (_) { /* not allowed here */ }
}
for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(ev, () => {
  if ((document.fullscreenElement || document.webkitFullscreenElement) && G.started && !openPanel && !dialogueOpen && document.pointerLockElement !== canvas) { try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (_) { /* still refused */ } }
});
/// This browser won't let the game hold the mouse, so the player looks around by dragging instead.
function dragLookInstead() {
  if (input.freeLook) return;
  input.freeLook = true;
  updateHelp();
  refreshPaused();
  toast('Move the mouse to look around', 'freelook');
}
let lockEverHeld = false;
// The browser said no to holding the mouse: don't leave the player staring at the veil, switch to dragging.
document.addEventListener('pointerlockerror', () => { if (!lockEverHeld) { console.warn('Polis World: this browser refused the mouse lock, switching to drag-to-look'); dragLookInstead(); } });
document.addEventListener('pointerlockchange', () => {
  const locked = document.pointerLockElement === canvas;
  if (locked) { lockEverHeld = true; if (input.freeLook) { input.freeLook = false; updateHelp(); } }
  // A late lock while a window is open (designer, inventory…) would swallow its clicks: let go again.
  if (locked && (openPanel || dialogueOpen)) { document.exitPointerLock(); return; }
  refreshPaused();
  if (!locked) input.mining = false;
});

// Touch: joystick on the left, drag anywhere else to look, tap to dig or build.
const joy = $('joystick'), knob = $('knob');
let joyId = null, lookId = null, lookLast = null, tapStart = null;
joy.addEventListener('touchstart', (e) => { setMode('touch'); const t = e.changedTouches[0]; joyId = t.identifier; moveJoy(t); e.preventDefault(); }, { passive: false });
function moveJoy(t) {
  const r = joy.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  let dx = (t.clientX - cx) / (r.width / 2), dy = (t.clientY - cy) / (r.height / 2);
  const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
  input.joy = { x: dx, y: -dy };
  knob.style.transform = `translate(${dx * 38}px, ${dy * 38}px)`;
}
canvas.addEventListener('touchstart', (e) => {
  setMode('touch');
  for (const t of e.changedTouches) if (lookId === null) { lookId = t.identifier; lookLast = [t.clientX, t.clientY]; tapStart = [t.clientX, t.clientY, performance.now()]; }
  e.preventDefault();
}, { passive: false });
addEventListener('touchmove', (e) => {
  for (const t of e.changedTouches) {
    if (t.identifier === joyId) moveJoy(t);
    if (t.identifier === lookId) {
      P.yaw -= (t.clientX - lookLast[0]) * 0.006;
      P.pitch = Math.max(-1.45, Math.min(1.45, P.pitch - (t.clientY - lookLast[1]) * 0.005));
      lookLast = [t.clientX, t.clientY];
      if (tapStart && Math.hypot(t.clientX - tapStart[0], t.clientY - tapStart[1]) > 12) tapStart = null;
    }
  }
}, { passive: false });
addEventListener('touchend', (e) => {
  for (const t of e.changedTouches) {
    if (t.identifier === joyId) { joyId = null; input.joy = { x: 0, y: 0 }; knob.style.transform = ''; }
    if (t.identifier === lookId) {
      lookId = null;
      if (tapStart && performance.now() - tapStart[2] < 400 && G.started) tapAt(t.clientX, t.clientY);
      tapStart = null; input.mining = false;
    }
  }
});
$('btnJump').addEventListener('touchstart', (e) => { input.keys.add('Space'); e.preventDefault(); }, { passive: false });
$('btnJump').addEventListener('touchend', () => input.keys.delete('Space'));
$('btnMode').addEventListener('click', () => { input.buildMode = !input.buildMode; $('btnMode').textContent = input.buildMode ? 'Building' : 'Digging'; $('btnMode').classList.toggle('on', input.buildMode); });
$('btnInv').addEventListener('click', () => togglePanel('inventory'));
$('btnMap').addEventListener('click', () => togglePanel('map'));
$('btnMoney').addEventListener('click', () => { if (openPanel === 'shop') closePanels(); else money.open('purse'); });
$('moneyPill').addEventListener('click', () => { if (G.started) money.open('purse'); });
$('goalPill').addEventListener('click', () => { if (G.started) showStory(); });
$('btnDesign').addEventListener('click', () => { if (D.mode) endDesign(); togglePanel('designs'); });
$('btnView').addEventListener('click', () => { G.firstPerson = !G.firstPerson; });
$('btnEat').addEventListener('click', () => eat());
$('paused').addEventListener('click', () => { if (G.started) requestLock(); });

// ---------- aiming: which block or creature is in front of you ----------
const ray = new THREE.Raycaster();
ray.layers.enableAll();   // creatures drawn in the see-through pass (a fading jellyfish, say) can still be clicked
function aimFrom(sx, sy) {
  if (sx === undefined) ray.setFromCamera(new THREE.Vector2(0, 0), camera);
  else ray.setFromCamera(new THREE.Vector2((sx / innerWidth) * 2 - 1, -(sy / innerHeight) * 2 + 1), camera);
  const o = ray.ray.origin, d = ray.ray.direction;
  const eye = new THREE.Vector3(P.x, P.y + 1.6 * U, P.z);
  const reach = 5.6 * U;   // (as far as before in metres)
  // Step through the grid (a voxel ray march).
  let x = Math.floor(o.x), y = Math.floor(o.y), z = Math.floor(o.z);
  const sx2 = Math.sign(d.x), sy2 = Math.sign(d.y), sz2 = Math.sign(d.z);
  const tdx = Math.abs(1 / d.x), tdy = Math.abs(1 / d.y), tdz = Math.abs(1 / d.z);
  let tx = (sx2 > 0 ? x + 1 - o.x : o.x - x) * tdx, ty = (sy2 > 0 ? y + 1 - o.y : o.y - y) * tdy, tz = (sz2 > 0 ? z + 1 - o.z : o.z - z) * tdz;
  let face = [0, 0, 0], t = 0, block = null;
  const maxT = o.distanceTo(eye) + reach + 1;
  while (t < maxT) {
    const b = world.get(x, y, z);
    if (b && !IS_WATER[b] && BLOCKS[b].shape !== 'none') {
      const hit = o.clone().addScaledVector(d, t);
      if (hit.distanceTo(eye) <= reach + 0.9) block = { x, y, z, b, face, t };
      break;
    }
    if (tx < ty && tx < tz) { x += sx2; t = tx; tx += tdx; face = [-sx2, 0, 0]; }
    else if (ty < tz) { y += sy2; t = ty; ty += tdy; face = [0, -sy2, 0]; }
    else { z += sz2; t = tz; tz += tdz; face = [0, 0, -sz2]; }
  }
  // Creatures and people.
  let who = null;
  const near = entityGroup.children.filter((g) => g.visible && Math.abs(g.position.x - P.x) < 9 * U && Math.abs(g.position.z - P.z) < 9 * U);
  const hits = near.length ? ray.intersectObjects(near, true) : [];
  for (const h of hits) {
    if (block && h.distance > block.t) break;
    if (h.point.distanceTo(eye) > reach + 1) break;
    let o2 = h.object; while (o2 && !o2.userData.entity) o2 = o2.parent;
    if (o2) { who = o2.userData.entity; break; }
  }
  if (!who) {
    const c = aimCrowd(ray.ray, block ? block.t : maxT);
    if (c && c.who && new THREE.Vector3(c.who.x, c.who.y + 1, c.who.z).distanceTo(eye) <= reach + 1) who = c.who;
  }
  return { block: who ? null : block, who };
}

// ---------- breaking and building ----------
// Cracks (December 19): ten pictures, 16 × 16 pixels each, of a crack spreading from the middle of the block as you dig.
const CRACKS = (() => {
  const c = document.createElement('canvas'); c.width = 16; c.height = 160;
  const g = c.getContext('2d');
  let h = 1234567; const rnd = () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) + 0x6d2b79f5 | 0) >>> 0) / 4294967296;
  // The crack's path, worked out once: a few branches wandering out from the middle, pixel by pixel.
  const px = [];
  for (let b = 0; b < 7; b++) {
    let x = 7.5 + (rnd() - 0.5) * 3, y = 7.5 + (rnd() - 0.5) * 3, a = rnd() * Math.PI * 2;
    for (let k = 0; k < 9; k++) { px.push([Math.floor(x), Math.floor(y), b * 2 + k * 0.9 + rnd()]); a += (rnd() - 0.5) * 1.2; x += Math.cos(a); y += Math.sin(a); if (x < 0 || y < 0 || x > 15 || y > 15) break; }
  }
  const end = Math.max(...px.map((p) => p[2]));
  for (let s = 0; s < 10; s++) for (const [x, y, t] of px) {
    if (t > end * (s + 1) / 10) continue;
    g.fillStyle = t < end * s / 10 ? 'rgb(14, 10, 8)' : 'rgb(40, 32, 26)'; g.fillRect(x, s * 16 + y, 1, 1);
  }
  const tex = new THREE.CanvasTexture(c); tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.colorSpace = THREE.SRGBColorSpace;
  tex.repeat.set(1, 0.1);
  return tex;
})();
// (Made the first time you dig rather than here: a mesh made this early in the game never showed, for reasons not found.)
let crack = { visible: false, userData: {}, position: new THREE.Vector3(), scale: new THREE.Vector3() };
function crackMesh() {
  if (!crack.isMesh) { crack = new THREE.Mesh(new THREE.BoxGeometry(1.004, 1.004, 1.004), new THREE.MeshBasicMaterial({ map: CRACKS, alphaTest: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })); crack.layers.enableAll(); scene.add(crack); }
  return crack;
}
const outline = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.006, 1.006, 1.006)), new THREE.LineBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.55 }));
scene.add(outline);
let breaking = null;
const heldItem = () => inv.slots[selected];
/// Plants that only drop themselves when dug up with a trowel: flowers, grasses, bushes, saplings, crops, the pineapple.
const CUT_STEMS = new Set([135, 136, 138, 160, B2.hangingVine, B2.kudzu, B2.deadVine].filter((b) => b != null));
const NEEDS_TROWEL = (b) => (IS_CROSS[b] && !IS_WATERY[b] && b !== 56 && b !== 58 && b !== 142 && !CUT_STEMS.has(b)) || b === B2.pineapplePlant;
const heldTool = () => { const s = heldItem(); return s ? ITEM[s.id].tool ? ITEM[s.id] : null : null; };

// ---------- weapons (December 21) ----------
// A weapon never digs: a click uses it. A sword slashes everything in front of you (click), or stabs one further away
// (hold, then let go); a spear thrusts at the one you're aiming at, further than a sword can reach; a javelin is thrown
// (and lies where it lands, to pick up again); a bow shoots an arrow.
const WEAPON_KINDS = new Set(['sword', 'spear', 'javelin', 'bow']);
if (ITEM.javelin) ITEM.javelin.max = 8;   // (javelins come in bundles)
const weaponHeld = () => { const t = heldTool(); return t && WEAPON_KINDS.has(t.tool) ? t : null; };
let weaponReady = 0, weaponHold = null;   // (performance.now() when the next blow can come)
const REACH = { sword: 3.2, spear: 4.6, javelin: 3, bow: 3 };
function weaponDown(sx, sy) {
  const w = weaponHeld();
  if (!w || performance.now() < weaponReady) return;
  if (w.tool === 'sword') { weaponHold = performance.now(); return; }   // (slash or stab: decided when you let go)
  if (w.tool === 'spear') { blow(w, 'thrust', sx, sy); return; }
  if (w.tool === 'javelin') { throwJavelin(w); return; }
  if (w.tool === 'bow') { shootArrow(); weaponReady = performance.now() + 700; P.attack = { kind: 'draw', t: 0.35, dur: 0.35 }; }
}
function weaponUp(sx, sy) {
  const w = weaponHeld();
  if (!w || w.tool !== 'sword' || weaponHold === null) { weaponHold = null; return; }
  const held = (performance.now() - weaponHold) / 1000; weaponHold = null;
  blow(w, held > 0.35 ? 'stab' : 'slash', sx, sy);
}
/// One blow: who it reaches, and how hard.
function blow(w, kind, sx, sy) {
  const base = toolDamage(w), pike = /pike/i.test(w.name) ? 1 : 0;
  const reach = (REACH[w.tool] + (kind === 'stab' ? 0.9 : 0) + pike) * U;
  weaponReady = performance.now() + (kind === 'slash' ? 450 : kind === 'stab' ? 600 : 750);
  P.attack = { kind, t: kind === 'slash' ? 0.3 : 0.28, dur: kind === 'slash' ? 0.3 : 0.28 };
  sound.play('swoosh');
  const targets = [];
  const a = aimFrom(sx, sy);
  if (a.who && Math.hypot(a.who.x - P.x, a.who.z - P.z) <= reach + 0.6) targets.push(a.who);
  if (kind === 'slash') {
    // Everything in an arc in front of you (but not your own villagers or tame animals, unless you aim at them).
    const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), dir = new THREE.Vector3(); camera.getWorldDirection(dir);
    const hx = dir.x / (Math.hypot(dir.x, dir.z) || 1), hz = dir.z / (Math.hypot(dir.x, dir.z) || 1);
    const inArc = (x, z) => { const dx = x - P.x, dz = z - P.z, d = Math.hypot(dx, dz); return d <= reach && d > 0.1 && (dx * hx + dz * hz) / d > 0.55; };
    for (const m of mobs) if (!m.dead && !m.tame && !targets.includes(m) && inArc(m.x, m.z)) targets.push(m);
    for (const n of npcs) if (n.kind !== 'villager' && n.kind !== 'refugee' && !(n.down > 0) && !targets.includes(n) && inArc(n.x, n.z) && isPerson(n)) targets.push(n);
    void fx; void fz;
  }
  const dmg = Math.max(1, Math.round(base * (kind === 'stab' ? 1.5 : kind === 'slash' ? 0.8 : 1)));
  for (const t of targets.slice(0, kind === 'slash' ? 3 : 1)) hitWith(t, dmg);
  P.swing = 0.25;
}
/// A blow (or an arrow, or a javelin) landing on someone: an animal or a person.
function hitWith(t, dmg) {
  if (SPECIES[t.kind]) { hitMob(t, dmg); return; }
  if (isPerson(t)) { hitPerson(t, dmg, 99); return; }
  if (t.kind === 'jungle' && jungle) jungle.hit(t.c, dmg, P);
}
const javelins = [];
function throwJavelin(w) {
  const s = heldItem();
  if (!s) return;
  inv.remove(s.id, 1); refreshHotbar();
  const dir = new THREE.Vector3(); camera.getWorldDirection(dir);
  const m = new THREE.Mesh(JAVELIN_GEO, JAVELIN_MAT);
  m.position.copy(camera.position).addScaledVector(dir, 0.7 * U);
  scene.add(m);
  javelins.push({ m, v: dir.multiplyScalar(24 * U).add(new THREE.Vector3(0, 2.5 * U, 0)), t: 0, id: s.id, dmg: toolDamage(w) });
  weaponReady = performance.now() + 900; P.attack = { kind: 'throw', t: 0.35, dur: 0.35 };
  sound.play('swoosh'); scheduleSave();
  if (!G.talked.has('_javelin')) { G.talked.add('_javelin'); message('Thrown! Walk over your javelin where it lands to pick it up again.'); }
}
const JAVELIN_GEO = new THREE.BoxGeometry(0.06, 0.06, 1.6).translate(0, 0, -0.2), JAVELIN_MAT = new THREE.MeshLambertMaterial({ color: 0x8a6a42 });
function updateWeapons(dt) {
  if (P.attack && (P.attack.t -= dt) <= 0) P.attack = null;
  for (let i = javelins.length - 1; i >= 0; i--) {
    const j = javelins[i]; j.t += dt; j.v.y -= 9.8 * U * dt;
    const p = j.m.position; p.addScaledVector(j.v, dt);
    j.m.lookAt(p.clone().add(j.v)); j.m.rotateY(Math.PI);
    const victim = mobs.find((m) => !m.dead && Math.abs(m.x - p.x) < 0.8 * U && Math.abs(m.z - p.z) < 0.8 * U && p.y > m.y && p.y < m.y + 1.8 * U)
      || npcs.find((n) => isPerson(n) && n.kind !== 'villager' && !(n.down > 0) && Math.abs(n.x - p.x) < 0.6 * U && Math.abs(n.z - p.z) < 0.6 * U && p.y > n.y && p.y < n.y + 1.9 * U);
    const ground = world.solid(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z));
    if (victim || ground || j.t > 5) {
      if (victim) hitWith(victim, j.dmg);
      scene.remove(j.m); javelins.splice(i, 1);
      placeThrown(j.id, 1, p.x, ground ? Math.floor(p.y) + 1.1 : p.y, p.z);   // (it lies where it fell)
    }
  }
}

/// How much longer than its hardness some blocks take (December 13): ores sit in tough rock, the volcanic and
/// metamorphic stones are dense, and clay, gravel and snow are quick.
const MINE_SLOW = new Float32Array(MAXB);
for (const b of BLOCKS) if (b) {
  const n = b.name;
  MINE_SLOW[b.id] = /Obsidian/.test(n) ? 2.5 : /Black Marble|Ancient Metal/.test(n) ? 1.8 : / Ore$/.test(n) ? 1.4
    : /^(Granite|Basalt|Diorite|Andesite|Gneiss|Slate|Jade)/.test(n) ? 1.4 : /Marble/.test(n) ? 1.2
    : /^(Gravel|Clay|Snow|Mud)/.test(n) ? 0.7 : /Leaves|Blossom/.test(n) ? 0.6 : 1;
}
function startBreak(t) {
  if (!t) return;
  const info = BLOCKS[t.b];
  if (siteOf(t.x, t.y, t.z) !== null) { message("That's part of a historic site. They're protected — build your own nearby!"); return; }
  if (info.hard < 0) { message(`${info.name} can't be broken`); return; }
  if (breaking && breaking.x === t.x && breaking.y === t.y && breaking.z === t.z) return;
  const tool = heldTool();
  let time = info.hard * (MINE_SLOW[t.b] || 1);
  // The wrong tool (or bare hands) is slow: rock three times slower without a pickaxe, wood half as slow again
  // without an axe, earth a little slower without a shovel.
  if (!tool || tool.tool !== info.tool) time *= info.tool === 'pickaxe' ? 3 : info.tool === 'axe' ? 1.6 : info.tool === 'shovel' ? 1.3 : 1;
  if (time > 12 && !G.talked.has('_hardBlock')) { G.talked.add('_hardBlock'); message(`${info.name} is hard going. A better ${info.tool || 'tool'} would be much quicker.`); }
  // A gem tool is quicker still at the job its gem suits: diamond on stone, emerald on wood,
  // amethyst on soil and sand, black opal as a blade.
  if (tool && tool.tool === info.tool) time /= SPEED[tool.tier] * (tool.best ? 1.6 : 1);
  const gets = info.tier === 0 || (tool && tool.tool === 'pickaxe' && tool.tier >= info.tier);
  if (!gets) message(`You need ${['', 'a pickaxe', 'a stone pickaxe', 'a bronze pickaxe', 'an iron pickaxe'][Math.min(info.tier, 4)]} to collect ${info.name}`);
  breaking = { x: t.x, y: t.y, z: t.z, b: t.b, total: Math.max(time, 0.05), t: 0, gets };
}
function updateBreaking(dt) {
  if (!breaking) { crack.visible = false; return; }
  if (world.get(breaking.x, breaking.y, breaking.z) !== breaking.b) { breaking = null; return; }
  breaking.t += dt;
  P.swing = 0.25;
  const p = Math.min(breaking.t / breaking.total, 1);
  crackMesh().visible = !IS_CROSS[breaking.b];
  // The crack fits the block (a slab's half, a stair's steps…), and spreads as the digging goes on.
  if (crack.userData.b !== breaking.b) {
    crack.userData.b = breaking.b;
    const bx = outlineBoxes(breaking.b), lo = [1, 1, 1], hi = [0, 0, 0];
    for (const q of bx) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], q[k]); hi[k] = Math.max(hi[k], q[k + 3]); }
    crack.userData.box = [lo, hi];
  }
  const [lo, hi] = crack.userData.box;
  crack.scale.set(Math.max(0.05, hi[0] - lo[0]), Math.max(0.05, Math.min(1, hi[1]) - lo[1]), Math.max(0.05, hi[2] - lo[2]));
  crack.position.set(breaking.x + (lo[0] + hi[0]) / 2, breaking.y + (lo[1] + Math.min(1, hi[1])) / 2, breaking.z + (lo[2] + hi[2]) / 2);
  CRACKS.offset.set(0, 0.9 - Math.min(9, Math.floor(p * 10)) * 0.1);
  // A chip of sound each time the pick lands, in the voice of whatever you're digging.
  breaking.sfx = (breaking.sfx || 0) + dt;
  if (breaking.sfx > 0.26) { breaking.sfx = 0; sound.play('dig', soundMat(breaking.b)); }
  if (p >= 1) { const b = breaking; breaking = null; crack.visible = false; finishBreak(b); }
}
function finishBreak(j) {
  const info = BLOCKS[j.b];
  sound.play(LOG_LEAVES[j.b] ? 'chop' : 'break');
  setBlock(j.x, j.y, j.z, IS_WATERY[j.b] ? WATER : 0);
  if (IS_WATERY[j.b]) for (let y = j.y + 1; world.get(j.x, y, j.z) === 65; y++) { setBlock(j.x, y, j.z, WATER); dropItem('kelp', 1, j.x + 0.5, y + 0.5, j.z + 0.5, 0.5); }
  if (BLOCKS[j.b].storage) spillChest(j.x, j.y, j.z);
  // A bed is two blocks, a head and a foot: break either and the whole bed comes up (and your spawn point with it).
  if (j.b === 37 || j.b === 38) {
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (world.get(j.x + dx, j.y, j.z + dz) === (j.b === 37 ? 38 : 37)) { setBlock(j.x + dx, j.y, j.z + dz, 0); break; }
    if (j.gets !== false) dropItem('bed', 1, j.x + 0.5, j.y + 0.5, j.z + 0.5, 0.5);
    j.gets = false;
  }
  // Bamboo, banana plants, cacti and papyrus: cut one low down and everything above it comes down too.
  if (COLUMN.has(j.b)) for (let y = j.y + 1; COLUMN.has(world.get(j.x, y, j.z)); y++) {
    const b2 = world.get(j.x, y, j.z), d2 = b2 === 13 ? 'melonSlice' : BLOCKS[b2].drop;
    setBlock(j.x, y, j.z, 0);
    if (d2 && ITEM[d2] && j.gets !== false) dropItem(d2, 1, j.x + 0.5, y + 0.5, j.z + 0.5, 0.5);
  }
  const above = world.get(j.x, j.y + 1, j.z);
  if (IS_CROSS[above] && !IS_WATERY[above]) { if (above === 56) dropItem('torch', 1, j.x + 0.5, j.y + 1.5, j.z + 0.5); if (above === 58) dropItem('campfire', 1, j.x + 0.5, j.y + 1.5, j.z + 0.5); setBlock(j.x, j.y + 1, j.z, 0); }
  if (LOG_LEAVES[j.b]) { fellTree(j.x, j.y, j.z, j.b); decayLeavesNear(j.x, j.y, j.z, 6); }   // (and leaves left with no wood near them fall)
  settle(j.x, j.y + 1, j.z);
  burst(j.x + 0.5, j.y + 0.5, j.z + 0.5, info.side);
  const drops = [];
  // A cactus gives itself and a melon slice (it's mostly water); a melon gives itself (break it into nine slices to eat).
  const farmed = harvestDrops(j, drops);   // (a crop from your own field)
  if (farmed) { /* drops chosen */ }
  else if (j.b === 13) { drops.push(['cactus', 1], ['melonSlice', 1]); }
  else if (j.gets) {
    // The block itself, and a plant's fruit, seeds or leaves as well.
    // A plant only comes up whole, to plant again, if you dig it up with a trowel (December 19); otherwise you just get
    // its fruit, seeds or leaves, if it has any. (Vines and papyrus are cut for their stems, so they still give those.)
    const trowel = heldItem()?.id === 'trowel';
    let self = SELF.get(j.b);
    if (self && !trowel && NEEDS_TROWEL(j.b)) {
      self = null;
      if (!G.talked.has('_trowel')) { G.talked.add('_trowel'); message('To keep a whole plant (to plant it again somewhere else), dig it up with a trowel: a stick and a flint make one.'); }
    }
    if (self) drops.push([self, 1]);
    if (info.drop && info.drop !== SELF.get(j.b) && (!self || ((IS_CROSS[j.b] || info.cut || info.shape === 'fronds') && info.drop !== self && ITEM[info.drop] && ITEM[info.drop].block === undefined))) drops.push([info.drop, 1]);
    if (j.b === 129 && ITEM.teaLeaves) drops.push(['teaLeaves', 1]);   // ginkgo leaves make a tea (December 19)
    if (j.b === 25 || j.b === B2.palmCrown) drops.push([palmFruit(j.x, j.z), 1 + (Math.random() < 0.5 ? 1 : 0)]);
  }
  // A door comes away whole, whichever half you break.
  if (info.door) { const oy = info.top ? j.y - 1 : j.y + 1; if (BLOCKS[world.get(j.x, oy, j.z)].door) setBlock(j.x, oy, j.z, 0); if (info.top && j.gets) drops.push([info.item || 'door', 1]); }
  if (j.b === 50 && !farmed) drops.push(['wheatSeeds', 1 + (Math.random() < 0.5 ? 1 : 0)]);
  if (j.b === 30 && Math.random() < 0.3) drops.push(['wheatSeeds', 1]);
  if (j.b >= 67 && j.b <= 69 && Math.random() < 0.4) drops.push(['murex', 1]);   // sea snails live on the reef
  // Digging the earth of China now and then turns up an oracle bone, as farmers at Anyang did in 1899.
  if (j.gets && /^(Dirt|Grass|Coarse Dirt|Packed Earth|Clay)$/.test(info.name) && world.landAt?.(j.x, j.z) === 'china' && Math.random() < 0.04) {
    drops.push(['oracleBone', 1]);
    if (!G.talked.has('_oracle')) { G.talked.add('_oracle'); message('You dug up an oracle bone! Hold it and press X to read it, like a Shang priest.'); }
  }
  if (j.b === 8) { if (Math.random() < 0.1) drops.push(['apple', 1]); if (Math.random() < 0.12) drops.push(['stick', 1]); }
  else if (info.cut && info.shape === 'cube' && Math.random() < 0.12) drops.push(['stick', 1]);
  for (const [id, n] of drops) dropItem(id, n, j.x + 0.5, j.y + 0.5, j.z + 0.5);
  if (j.b === 59 || j.b === 60) furnaceRemoved(j.x, j.y, j.z);
  scheduleSave();
}
function canPlaceAt(x, y, z) {
  const cur = world.get(x, y, z);
  if (!(cur === 0 || (IS_CROSS[cur] && !IS_WATERY[cur]) || IS_WATER[cur]) || y < 1 || y >= H - 1 || !world.inb(x, z)) return false;
  if (x + 1 > P.x - 0.3 && x < P.x + 0.3 && z + 1 > P.z - 0.3 && z < P.z + 0.3 && y + 1 > P.y && y < P.y + 1.8) return false;
  return !mobs.some((m) => Math.floor(m.x) === x && Math.floor(m.z) === z && y < m.y + 1.2 && y + 1 > m.y);
}
function placeBlock(t) {
  const s = heldItem();
  if (!s || !ITEM[s.id].block) return false;
  sound.play('place');
  let x = t.x, y = t.y, z = t.z;
  if (!IS_CROSS[t.b]) { x += t.face[0]; y += t.face[1]; z += t.face[2]; }
  if (!canPlaceAt(x, y, z)) { message("Something's in the way"); return true; }
  let b = ITEM[s.id].block;
  // A rotating beam goes across the way you're looking, to bar the gateway in front of you.
  if (BLOCKS[b].beam) {
    const alongZ = Math.abs(Math.cos(P.yaw)) > Math.abs(Math.sin(P.yaw));
    setBlock(x, y, z, alongZ ? B2.rotatingBeam : B2.rotatingBeamZ);
    inv.remove(s.id, 1); P.swing = 0.25; refreshHotbar(); scheduleSave();
    if (!G.talked.has('_beam')) { G.talked.add('_beam'); message('Put beams side by side across a gateway, and more on top. Press X on one to swing them all open, and again to shut them.'); }
    return true;
  }
  // A bed: its foot where you put it, its head one block further on the way you're looking.
  if (b === 37 || b === 38) {
    const sx = Math.sin(P.yaw), sz = Math.cos(P.yaw), [dx, dz] = Math.abs(sz) >= Math.abs(sx) ? [0, sz > 0 ? 1 : -1] : [sx > 0 ? 1 : -1, 0];
    if (!canPlaceAt(x + dx, y, z + dz)) { message('A bed needs two blocks of room.'); return true; }
    setBlock(x, y, z, 38); setBlock(x + dx, y, z + dz, 37);
    inv.remove(s.id, 1); P.swing = 0.25; refreshHotbar(); scheduleSave();
    if (!G.talked.has('_bed')) { G.talked.add('_bed'); message('Press X on your bed to make it your spawn point: after you faint, you can wake up in it. At night, X sleeps until morning.'); }
    return true;
  }
  // Doors and gates go across the way you're facing (a door also needs room for its top half).
  if (BLOCKS[b].door || BLOCKS[b].gate) {
    const alongZ = Math.abs(Math.cos(P.yaw)) > Math.abs(Math.sin(P.yaw));   // looking along z: the doorway's wall runs along x
    const base = BLOCKS[b].base ?? (BLOCKS[b].door ? 110 : 118);
    if (BLOCKS[b].door) {
      if (!canPlaceAt(x, y + 1, z)) { message('A door needs two blocks of room.'); return true; }
      setBlock(x, y, z, base + (alongZ ? 0 : 2)); setBlock(x, y + 1, z, base + (alongZ ? 1 : 3));
    } else setBlock(x, y, z, base + (alongZ ? 0 : 1));
    inv.remove(s.id, 1); P.swing = 0.25; refreshHotbar(); scheduleSave();
    return true;
  }
  // Stairs face away from you: you walk up them the way you're looking.
  if (SHAPED[b]?.rotate) {
    const sx = Math.sin(P.yaw), sz = Math.cos(P.yaw);
    b = SHAPED[b].rotate[Math.abs(sz) >= Math.abs(sx) ? (sz > 0 ? 0 : 2) : (sx > 0 ? 3 : 1)];
  }
  if (ITEM[s.id].water && !IS_WATER[world.get(x, y, z)]) { message(`${ITEM[s.id].name} only grows under water.`); return true; }
  if (BLOCKS[b].shape === 'ladder' && !nextToWall(x, y, z)) { message('A ladder needs a wall to lean on.'); return true; }
  setBlock(x, y, z, b);
  if (s.id === 'craftingTable') G.tried?.add('placedTable');
  inv.remove(s.id, 1);
  P.swing = 0.25;
  settle(x, y, z);
  if (SAPLING_KIND[b]) plantSapling(x, y, z, b);
  // A bamboo cane or a banana trunk set in the earth takes root and grows, a block at a time.
  if ((b === 137 || b === B2.bananaStem) && [1, 2, 26, 51, 4, B2.mud, B2.coarseDirt].includes(world.get(x, y - 1, z))) {
    GROW.push([x, y, z, 'cane', G.clock + 40 + Math.random() * 30, b === 137 ? 'bamboo' : 'banana']);
    if (!G.talked.has('_cane')) { G.talked.add('_cane'); message(b === 137 ? 'You planted bamboo! It grows a block at a time, up to eight metres tall. (Real bamboo can grow almost a metre in a day!)' : 'You planted a banana plant! It grows a trunk, then a crown of leaves with bananas.'); }
  }
  // The story: every block you build near your camp (or the old village) helps rebuild it.
  const sty = G.story;
  if (sty && STEPS[sty.step] === 'rebuild' && (Math.hypot(x - G.camp.spawn[0], z - G.camp.spawn[1]) < 70 || Math.hypot(x - sty.at[0], z - sty.at[1]) < 50)) { sty.built = (sty.built || 0) + 1; refreshGoal(); }
  if (b === 72) soakUp(x, y, z);
  if (b === 59) message('Furnace built! Click it to smelt ore into metal. It burns coal or charcoal.');
  refreshHotbar();
  scheduleSave();
  return true;
}
/// Open or shut a door (both halves) or a gate. Each kind of door is 8 blocks in a row (shut along x, bottom and top;
/// shut along z; then the same open), each kind of gate 4 (shut x, shut z, open x, open z).
const DOOR_SWAP = { 110: 114, 111: 115, 112: 116, 113: 117, 114: 110, 115: 111, 116: 112, 117: 113, 118: 120, 119: 121, 120: 118, 121: 119 };
for (const b of BLOCKS) if (b.base !== undefined) DOOR_SWAP[b.id] = b.door ? b.id + (b.open ? -4 : 4) : b.id + (b.open ? -2 : 2);
function toggleDoor(x, y, z) {
  sound.play('door');
  const info = BLOCKS[world.get(x, y, z)];
  const y0 = info.top ? y - 1 : y, cells = info.door ? [y0, y0 + 1] : [y0];
  // Don't shut a door on yourself.
  if (info.open && x + 1 > P.x - 0.3 && x < P.x + 0.3 && z + 1 > P.z - 0.3 && z < P.z + 0.3 && y0 + cells.length > P.y && y0 < P.y + 1.8) { message('Step out of the doorway first.'); return; }
  for (const yy of cells) { const b = world.get(x, yy, z); if (DOOR_SWAP[b] !== undefined) setBlock(x, yy, z, DOOR_SWAP[b]); }
  scheduleSave();
}
const isDoorish = (b) => !!(BLOCKS[b].door || BLOCKS[b].gate);

// ---------- rotating beams (December 19) ----------
// A gateway is barred with beams laid across it, side by side and one above another. Press X on one and every beam
// of the gate swings round on its end, the one by the wall (or post), to lie along the way through, away from you;
// press X again and they swing back across. Each row turns about its own end, so a gate can be any width or height.
const BEAM_OF = () => ({ x: [B2.rotatingBeam, B2.rotatingBeamOpenX], z: [B2.rotatingBeamZ, B2.rotatingBeamOpenZ] });   // axis → [closed, open]
const beamAnims = [];
const isBeam = (b) => !!BLOCKS[b]?.beam;
/// The row of beams (all the same kind, lying end to end) that the beam at (x, y, z) is part of.
function beamRow(x, y, z) {
  const b = world.get(x, y, z), ax = BLOCKS[b].beam, [dx, dz] = ax === 'x' ? [1, 0] : [0, 1], row = [[x, z]];
  for (let k = 1; k < 24 && world.get(x + dx * k, y, z + dz * k) === b; k++) row.push([x + dx * k, z + dz * k]);
  for (let k = 1; k < 24 && world.get(x - dx * k, y, z - dz * k) === b; k++) row.unshift([x - dx * k, z - dz * k]);
  return { b, ax, dx, dz, row };
}
const freeFor = (x, y, z) => { const c = world.get(x, y, z); return c === 0 || (IS_CROSS[c] && !IS_WATERY[c] && c !== 56 && c !== 58) || IS_WATER[c]; };
const youAt = (x, y, z) => x + 1 > P.x - 0.3 && x < P.x + 0.3 && z + 1 > P.z - 0.3 && z < P.z + 0.3 && y + 1 > P.y && y < P.y + 1.8;
/// Where a row would go when it turns: its pivot end, and the cells it would lie in. Null if there's no room.
function beamSwing(R0, y) {
  const { b, ax, dx, dz, row } = R0, n = row.length, open = BLOCKS[b].open, nax = ax === 'x' ? 'z' : 'x', [ndx, ndz] = nax === 'x' ? [1, 0] : [0, 1];
  const ends = [[row[0], -1], [row[n - 1], 1]];
  const wallAt = (wx, wz) => { const nb = world.get(wx, y, wz); return IS_SOLID[nb] && !isBeam(nb); };
  // Opening, it turns about the end against something solid (the wall, a post), and swings away from you. Shutting, it
  // turns back about the end that has the wall beside it, into the gap between the walls.
  const away = ax === 'x' ? Math.sign(row[0][1] + 0.5 - P.z) || 1 : Math.sign(row[0][0] + 0.5 - P.x) || 1;
  let best = null, bestScore = -1;
  for (const [[px, pz], s] of ends) for (const side of [1, -1]) {
    const cells = [];
    for (let k = 0; k < n; k++) cells.push([px + ndx * side * k, pz + ndz * side * k]);
    if (!cells.slice(1).every(([cx, cz]) => freeFor(cx, y, cz) && !youAt(cx, y, cz))) continue;
    const score = open
      ? (wallAt(px - ndx * side, pz - ndz * side) ? 4 : 0) + (wallAt(px + ndx * side * n, pz + ndz * side * n) ? 2 : 0) + (s === -1 ? 1 : 0)
      : (wallAt(px + dx * s, pz + dz * s) ? 4 : 0) + (side === away ? 2 : 0) + (s === -1 ? 1 : 0);
    if (score > bestScore) { bestScore = score; best = { pivot: [px, pz], cells, nax, side, open, n }; }
  }
  return best;
}
function toggleBeams(x, y, z) {
  const b0 = world.get(x, y, z), kinds = BEAM_OF();
  // Every row of the gate: this one, and the ones of the same kind straight above and below it.
  const ys = [y];
  for (let k = 1; k < 12 && world.get(x, y + k, z) === b0; k++) ys.push(y + k);
  for (let k = 1; k < 12 && world.get(x, y - k, z) === b0; k++) ys.unshift(y - k);
  const plans = [];
  for (const yy of ys) {
    const R0 = beamRow(x, yy, z), sw = beamSwing(R0, yy);
    if (!sw) { message(BLOCKS[b0].open ? 'There is no room for the beams to swing shut.' : 'There is no room for the beams to swing open: they need clear ground to swing round into.'); return; }
    plans.push({ y: yy, R0, sw });
  }
  sound.play('door');
  for (const { y: yy, R0, sw } of plans) {
    for (const [cx, cz] of R0.row) setBlock(cx, yy, cz, 0);
    const nb = kinds[sw.nax][sw.open ? 0 : 1];
    // A beam swinging round on its pivot (drawn for half a second), then laid down where it ends up.
    const g = new THREE.Group(), [px, pz] = sw.pivot;
    g.position.set(px + 0.5, yy + 0.5, pz + 0.5);
    const len = R0.row.length, fromDir = R0.row[0][0] === px && R0.row[0][1] === pz ? 1 : -1;
    const mesh = boxMesh(R0.ax === 'x' ? len : 0.375, 0.375, R0.ax === 'z' ? len : 0.375, 0x7a5432, 0, 0, 0);
    if (R0.ax === 'x') mesh.position.x = fromDir * (len - 1) / 2; else mesh.position.z = fromDir * (len - 1) / 2;
    g.add(mesh); scene.add(g);
    // The turn that takes the beam from where it lay to where it goes (a quarter turn one way or the other).
    const a0 = Math.atan2(R0.ax === 'x' ? 0 : fromDir, R0.ax === 'x' ? fromDir : 0), a1 = Math.atan2(sw.nax === 'z' ? sw.side : 0, sw.nax === 'x' ? sw.side : 0);
    let turn = a1 - a0; while (turn > Math.PI) turn -= Math.PI * 2; while (turn < -Math.PI) turn += Math.PI * 2;
    beamAnims.push({ g, t: 0, turn, done: () => { for (const [cx, cz] of sw.cells) setBlock(cx, yy, cz, nb); } });
  }
  scheduleSave();
}
function updateBeams(dt) {
  for (let i = beamAnims.length - 1; i >= 0; i--) {
    const a = beamAnims[i];
    a.t = Math.min(1, a.t + dt / 0.5);
    const e = a.t * a.t * (3 - 2 * a.t);
    a.g.rotation.y = -a.turn * e;   // (three.js turns y the other way round from atan2 in x and z)
    if (a.t >= 1) { scene.remove(a.g); a.g.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); }); beamAnims.splice(i, 1); a.done(); scheduleSave(); }
  }
}
function nextToWall(x, y, z) { return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => { const b = world.get(x + dx, y, z + dz); return IS_CUBE[b] && !IS_CUT[b]; }); }
/// A sponge soaks up the water around it.
function soakUp(x, y, z) {
  let n = 0;
  for (let r = 1; r <= 3; r++) for (let dy = -r; dy <= r; dy++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz)) !== r || n >= 80) continue;
    if (IS_WATER[world.get(x + dx, y + dy, z + dz)] && siteOf(x + dx, y + dy, z + dz) === null) { world.set(x + dx, y + dy, z + dz, 0); G.edits.set(world.idx(x + dx, y + dy, z + dz), 0); if (net.role) netQuiet.push(world.idx(x + dx, y + dy, z + dz), 0); markDirty(x + dx, z + dz, 1); n++; }
  }
  if (n) message(`The sponge soaked up ${n} blocks of water!`);
}
function useOrHit(sx, sy) {
  const a = aimFrom(sx, sy);
  if (a.who) { interact(a.who); input.mining = false; return; }
  if (a.block) startBreak(a.block);
}
// ---------- treasure chests (Polis World 2) ----------
// Hidden in ruins, caves, wrecks, towers, mines and Atlantis. What's inside is decided by where the chest is, so it
// never changes; once opened it stays empty.
const LOOT = {
  common: [['bread', 1, 3], ['apple', 2, 5], ['torch', 3, 8], ['copperIngot', 1, 4], ['ironIngot', 1, 3], ['feather', 1, 4], ['salt', 1, 3], ['honey', 1, 2], ['honeyCake', 1, 2], ['tinIngot', 1, 3]],
  rare: [['goldIngot', 1, 3], ['diamond', 1, 2], ['emerald', 1, 2], ['amethyst', 1, 3], ['jade', 1, 2], ['silk', 1, 3], ['goldNecklace', 1, 1], ['bronzeSword', 1, 1], ['ironSword', 1, 1], ['bronzeHelmet', 1, 1]],
  legendary: [['goldCrown', 1, 1], ['goldenMask', 1, 1], ['blackOpal', 1, 2], ['diamondSword', 1, 1], ['goldBlock', 1, 2], ['silkRobe', 1, 1]],
};
function openChest(x, y, z) {
  const rnd = seeded(`chest${world.mapId}${x},${y},${z}`);
  const at = MAPS[world.mapId].atlantis, sunk = !!at && Math.hypot(x * HPB - at[0], z * HPB - at[1]) < 1800;   // (Atlantis)
  const got = [];
  const take = (list) => { const [id, a, b] = list[Math.floor(rnd() * list.length)]; const n = a + Math.floor(rnd() * (b - a + 1)); give(id, n); got.push(`${n} ${ITEM[id].name}`); };
  for (let k = 0, n = 2 + Math.floor(rnd() * 2); k < n; k++) take(LOOT.common);
  if (sunk || rnd() < 0.6) take(LOOT.rare);
  if (sunk || rnd() < 0.08) take(LOOT.legendary);
  setBlock(x, y, z, 163);
  sound.play?.('pickup');
  addStars(sunk ? 3 : 1, sunk ? 'Treasure from Atlantis!' : 'You found a treasure chest!');
  message(`Inside: ${got.join(', ')}.`);
  scheduleSave();
}
function useOrPlace(sx, sy) {
  // Standing by a ship's steering oars: take them, or let them go again.
  if (ships && (ships.helm || ships.helmHere(P.x, P.z, P.y))) {
    const took = ships.takeHelm(P.x, P.z, P.y);
    message(took ? 'You have the steering oars. W rows · S backs water · A and D turn.' : 'You let go of the steering oars.');
    return;
  }
  if (machines && machines.riding) { machines.leave(P); return; }
  if (P.ride) { dismount(); return; }
  // Setting a boat you built on the water.
  const inHand = heldItem();
  if (inHand && ITEM[inHand.id].boat && ships) {
    const dx = Math.sin(P.yaw), dz = Math.cos(P.yaw);
    for (const d of [2.5, 3.5, 4.5, 1.5, 5.5]) {
      const bx = P.x + dx * d, bz = P.z + dz * d;
      if (!world.hasWater(Math.floor(bx), Math.floor(bz))) continue;
      const boat = ships.place(ITEM[inHand.id].boat, bx, bz, P.yaw);
      if (!boat) continue;
      inv.remove(inHand.id, 1); refreshHotbar(); scheduleSave();
      message(`You set the ${boat.t.name} afloat. Climb aboard and press X at the back to steer.`);
      if (!G.talked.has('_boat')) { G.talked.add('_boat'); addStars(1, 'Your first boat!'); }
      return;
    }
    message('You need open water in front of you to set it afloat.');
    return;
  }
  const a = aimFrom(sx, sy);
  // A sea turtle swimming out in the sea: hold out seagrass or kelp, and it comes to you like a turtle from the beach.
  if (a.who && FISH[a.who.kind] && swimmers.includes(a.who)) {
    if (a.who.kind !== 'turtle') { interact(a.who); return; }
    if (Math.hypot(a.who.x - P.x, a.who.z - P.z) >= 6.5) { message('Swim right up to the sea turtle first, then press X.'); return; }
    const s = heldItem();
    if (!s || !TREATS.includes(s.id)) { message("The sea turtle won't let you near. Hold out some seagrass or kelp and try again."); return; }
    mount(turtleFromSwimmer(a.who));
    return;
  }
  // Make friends with an animal that can't be ridden but can be a pet (a wolf, a parrot, a wild sheep…): hold out
  // something it likes to eat. (Only the rideable ones could be tamed before, which was a mistake.)
  if (a.who && SPECIES[a.who.kind] && mobs.includes(a.who) && !a.who.dead && !a.who.tame && PET[a.who.kind] && !RIDE[a.who.kind]) {
    if (Math.hypot(a.who.x - P.x, a.who.z - P.z) >= 6.5) { message(`Walk right up to the ${mobName(a.who)} first, then press X.`); return; }
    const food = heldItem();
    if (a.who.angry > 0 || (a.who.flee > 0 && !(food && treatFor(a.who.kind, food.id)))) { message(`The ${mobName(a.who)} shies away. Come back when it has calmed down.`); return; }
    offerTreat(a.who); return;
  }
  // Swing up onto a horse or a camel you're looking at — or one you're standing right beside.
  if (a.who && (RIDE[a.who.kind] || NO_RIDE[a.who.kind]) && !a.who.dead && !a.who.mount && mobs.includes(a.who)) {
    const far = Math.hypot(a.who.x - P.x, a.who.z - P.z);
    if (far < 6.5) { mount(a.who); return; }
    message(`Walk right up to the ${mobName(a.who)} first, then press X.`);
    return;
  }
  // Shears: clip a sheep (or a llama) for its wool, once a day each.
  if (heldItem()?.id === 'shears') {
    const sh = mobs.find((m) => ['sheep', 'llama', 'mouflon', 'guanaco'].includes(m.kind) && !m.dead && Math.hypot(m.x - P.x, m.z - P.z) < 3 * U);
    if (sh) {
      if (sh.shorn === today()) message(`This ${mobName(sh)} was sheared today. Its wool grows back by tomorrow.`);
      else { sh.shorn = today(); give('wool', 2 + Math.floor(Math.random() * 2)); sound.play('craft'); message(`Snip snip! You sheared the ${mobName(sh)}.`); }
      return;
    }
  }
  const beside = mobs.find((m) => RIDE[m.kind] && !m.dead && !m.mount && Math.hypot(m.x - P.x, m.z - P.z) < 3.4 && (Math.sin(P.yaw) * (m.x - P.x) + Math.cos(P.yaw) * (m.z - P.z)) > 0);
  if (beside) { mount(beside); return; }
  if (a.who) { interact(a.who); return; }
  const t = a.block;
  if (t && isDoorish(t.b)) { toggleDoor(t.x, t.y, t.z); return; }
  if (t && isBeam(t.b)) { toggleBeams(t.x, t.y, t.z); return; }
  if (t && t.b === 162) { openChest(t.x, t.y, t.z); return; }
  if (t && (t.b === 59 || t.b === 60 || t.b === B2.blastFurnace)) { openFurnace(); return; }
  if (t && STATION_OF_BLOCK[t.b]) { openStation(STATION_OF_BLOCK[t.b]); return; }
  if (t && t.b === B2.automaton) { openAutomaton(t.x, t.y, t.z); return; }
  if (heldItem()?.id === 'bow') { shootArrow(); return; }
  if (heldItem() && ITEM[heldItem().id].oracle) { readOracleBone(); return; }
  if (t && (t.b === 37 || t.b === 38)) { useBed(t); return; }
  if (t && t.b === 58) { const s = heldItem(); if (s && ITEM[s.id].cooked) { cook(s.id); return; } }
  if (t && SHELF_OF[t.b]) { openLibrary(t); return; }
  if (t && BLOCKS[t.b].storage) { openStorage(t); return; }
  if (t && farmAction(t)) return;
  const s = heldItem();
  if (s && ITEM[s.id].food && !ITEM[s.id].block) { eat(); return; }
  if (t && placeBlock(t)) return;
  const nearRide = mobs.filter((m) => RIDE[m.kind] && !m.dead && !m.mount && Math.hypot(m.x - P.x, m.z - P.z) < 14)
    .sort((m, n) => Math.hypot(m.x - P.x, m.z - P.z) - Math.hypot(n.x - P.x, n.z - P.z))[0];
  if (nearRide) {
    const name = mobName(nearRide);
    message(nearRide.tame
      ? `Walk right up to the ${name} and press X to climb on.`
      : `Walk right up to the ${name}, hold an apple, some wheat or a loaf of bread, and press X to make friends with it.`);
  }
}
function tapAt(sx, sy) {
  if (D.mode) return;
  if (weaponHeld() && !input.buildMode) { weaponDown(sx, sy); weaponUp(sx, sy); return; }
  const a = aimFrom(sx, sy);
  if (a.who) { interact(a.who); return; }
  const t = a.block;
  if (!t) return;
  if (isDoorish(t.b) && input.buildMode) { toggleDoor(t.x, t.y, t.z); return; }
  if (isBeam(t.b) && input.buildMode) { toggleBeams(t.x, t.y, t.z); return; }
  if (t.b === 59 || t.b === 60 || t.b === B2.blastFurnace) { openFurnace(); return; }
  if (STATION_OF_BLOCK[t.b]) { openStation(STATION_OF_BLOCK[t.b]); return; }
  if (t.b === B2.automaton) { openAutomaton(t.x, t.y, t.z); return; }
  if (t.b === 37 || t.b === 38) { useBed(t); return; }
  if (t.b === 58) { const s = heldItem(); if (s && ITEM[s.id].cooked) { cook(s.id); return; } }
  if (input.buildMode && placeBlock(t)) return;
  startBreak(t);
}

// ---------- falling trees, sand and things on the ground ----------
const fx = [];       // falling trees and blocks
const drops = [];
let fellWhy = '';
function fellTree(x, y, z, log) {
  // 1. The trunk and branches above the cut: the same wood, joined up. Big trees (a jungle giant, an ironwood two or
  //    three blocks thick with long branches) have far more wood than a little oak, so the limits are generous.
  const logs = [], seen = new Set(), q = [[x, y + 1, z]];
  for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) if (dx || dz) q.push([x + dx, y + 1, z + dz]);   // the rest of a thick trunk
  const REACH = 11;
  while (q.length) {
    const [cx, cy, cz] = q.pop(), k = world.idx(cx, cy, cz);
    if (seen.has(k) || cy <= y || cy >= H || !world.inb(cx, cz)) continue;
    seen.add(k);
    if (world.get(cx, cy, cz) !== log || Math.abs(cx - x) > REACH || Math.abs(cz - z) > REACH) continue;
    if (siteOf(cx, cy, cz) !== null) { fellWhy = 'site'; return; }
    logs.push([cx, cy, cz]);
    if (logs.length > 600) { fellWhy = 'too many logs'; return; }
    for (let dy = 0; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (dx || dy || dz) q.push([cx + dx, cy + dy, cz + dz]);
  }
  if (!logs.length) { fellWhy = 'no logs above'; return; }
  // Roots: low wood standing on the ground round the foot of the trunk (an ironwood's buttress roots, a palm on a
  // bump) stays behind as a stump instead of stopping the tree from falling.
  logs.sort((a, b) => a[1] - b[1]);
  const rooted = new Set();
  for (const [cx, cy, cz] of logs) {
    if (cy > y + 3 || (cx === x && cz === z)) continue;
    const below = world.get(cx, cy - 1, cz), bk = world.idx(cx, cy - 1, cz);
    if (rooted.has(bk) || (below !== log && IS_SOLID[below] && !LEAFY[below] && !ON_TREE[below])) rooted.add(world.idx(cx, cy, cz));
  }
  if (rooted.size) logs.splice(0, logs.length, ...logs.filter(([cx, cy, cz]) => !rooted.has(world.idx(cx, cy, cz))));
  if (!logs.length) { fellWhy = 'only roots'; return; }
  // Higher up, anything else solid holding the wood up (a wall, a roof you built) means it isn't a free-standing tree.
  for (const [cx, cy, cz] of logs) {
    const below = world.get(cx, cy - 1, cz);
    if (below === log || below === 0 || LEAFY[below] || ON_TREE[below] || !IS_SOLID[below] || (cx === x && cz === z && cy === y + 1)) continue;
    fellWhy = `held up by ${below} under ${cx},${cy},${cz}`; return;
  }
  // Which columns are this tree's wood, so leaves that belong to the tree next door stay on it.
  const mine = new Set(logs.map(([cx, , cz]) => cx + ',' + cz)); mine.add(x + ',' + z);
  const ours = (lx, ly, lz) => {
    let dOur = 99;
    for (const c of mine) { const [cx, cz] = c.split(',').map(Number); dOur = Math.min(dOur, Math.max(Math.abs(cx - lx), Math.abs(cz - lz))); if (dOur === 0) return true; }
    const R = Math.min(5, dOur - 1);
    for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
      const fx = lx + dx, fz = lz + dz;
      if (mine.has(fx + ',' + fz)) continue;
      for (let fy = ly; fy >= ly - 8 && fy > 0; fy--) if (LOG_LEAVES[world.get(fx, fy, fz)]) return false;   // another trunk is nearer
    }
    return true;
  };
  // 2. Its leaves (and fruit, vines and moss), spreading out from the wood. A big crown reaches further.
  const big = logs.length > 40, maxD = big ? 10 : 4, maxLeaves = big ? 2500 : 220;
  const leaves = [], extras = [], pools = [], lseen = new Set(), lq = [];
  for (const [cx, cy, cz] of logs) for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) lq.push([cx + dx, cy + dy, cz + dz, 1]);
  while (lq.length) {
    const [cx, cy, cz, d] = lq.shift(), k = world.idx(cx, cy, cz);
    if (lseen.has(k) || cy <= y || !world.inb(cx, cz)) continue;
    lseen.add(k);
    const b = world.get(cx, cy, cz);
    if (IS_WATER[b] && big) { pools.push([cx, cy, cz]); continue; }   // the rain pool in an ironwood's crown spills out
    if (!LEAFY[b] && !ON_TREE[b]) continue;
    if (siteOf(cx, cy, cz) !== null) continue;
    if (LEAFY[b] && !ours(cx, cy, cz)) continue;
    (LEAFY[b] ? leaves : extras).push([cx, cy, cz, b]);
    if (d < maxD && leaves.length + extras.length < maxLeaves) for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) lq.push([cx + dx, cy + dy, cz + dz, d + 1]);
  }
  // A few logs with no leaves at all are something you built, not a tree: those stay put.
  if (leaves.length < (log === 24 ? 1 : 3)) { fellWhy = `only ${leaves.length} leaves`; return; }
  // 3. A little world with just the tree in it, drawn with the same blocks, to topple over.
  let ext = 2;
  for (const c of [...logs, ...leaves, ...extras]) ext = Math.max(ext, Math.abs(c[0] - x), Math.abs(c[2] - z));
  const MH = 200;   // (a tree is never this tall: the little world only needs to hold it)
  const half = Math.min(ext + 1, 64), span = half * 2 + 1, cells = new Uint16Array(span * span * MH);
  const mini = { n: span, meshRange: () => [0, MH - 1], get(a, b, c) { return a < 0 || c < 0 || a >= span || c >= span || b < 0 || b >= MH ? 0 : cells[(b * span + c) * span + a]; } };
  const putMini = (cx, cy, cz, b) => { const lx = cx - x + half, lz = cz - z + half, ly = cy - y; if (lx >= 0 && lz >= 0 && lx < span && lz < span && ly >= 0 && ly < MH) cells[(ly * span + lz) * span + lx] = b; };
  for (const [cx, cy, cz] of logs) putMini(cx, cy, cz, log);
  for (const [cx, cy, cz, b] of [...leaves, ...extras]) putMini(cx, cy, cz, b);
  const pivot = new THREE.Group(), inner = new THREE.Group();
  // The mesher works sixteen blocks square at a time, so a big crown is drawn in several pieces.
  for (let cj = 0; cj * CS < span; cj++) for (let ci = 0; ci * CS < span; ci++) {
    const g = meshChunk(mini, ci, cj, mini);
    for (const [geo, mat] of [[g.solid, mats.solid], [g.cut, mats.cut]]) if (geo) { const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; inner.add(m); }
  }
  inner.position.set(-half - 0.5, -1, -half - 0.5);
  pivot.add(inner);
  pivot.position.set(x + 0.5, y + 1, z + 0.5);
  scene.add(pivot);
  for (const [cx, cy, cz] of [...leaves, ...extras, ...logs]) setBlock(cx, cy, cz, 0);
  for (const [cx, cy, cz] of pools) setBlock(cx, cy, cz, 0);
  if (pools.length) for (let k = 0; k < 3; k++) burst(x + 0.5 + (Math.random() - 0.5) * 3, y + 6, z + 0.5 + (Math.random() - 0.5) * 3, T.water);
  let away = new THREE.Vector2(x + 0.5 - P.x, z + 0.5 - P.z);
  if (away.length() < 0.1) away.set(Math.sin(P.yaw + Math.PI), Math.cos(P.yaw + Math.PI));
  away.normalize();
  const axis = new THREE.Vector3(away.y, 0, -away.x);
  // What comes down with it: fruit from fig and apple boughs, and whatever was growing on the trunk.
  const bonus = [];
  for (const [, , , b] of leaves) if ((b === 133 || b === 134) && Math.random() < 0.12) bonus.push(BLOCKS[b].drop); else if (b === 129 && ITEM.teaLeaves && Math.random() < 0.15) bonus.push('teaLeaves');
  if (log === 24) for (let k = 2 + Math.floor(Math.random() * 3); k > 0; k--) bonus.push(palmFruit(x, z));   // a palm's bunch of fruit
  for (const [, , , b] of extras) if (BLOCKS[b].drop && Math.random() < (b === 159 || b === 135 || b === 136 || b === 160 ? 0.15 : 1)) bonus.push(BLOCKS[b].drop);
  fx.push({ kind: 'tree', pivot, axis, t: 0, logs: logs.length, logItem: BLOCKS[log].drop, leaves: leaves.length, oak: log === 7, bonus, leafTile: BLOCKS[leaves[0][3]].side, base: [x + 0.5, y + 1, z + 0.5], dir: away });
  message(G.found.has('_tree') ? 'Timber!' : 'Timber! Cut a trunk and the whole tree comes down.');
  G.found.add('_tree');
  decayLeavesNear(x, y, z, ext + 2);
}
// ---------- leaves with no tree (December 21) ----------
// A tree's crown can reach further than the felling finds (a long branch, a gap in the leaves), and those leaves were
// left hanging in the air. Now, once a tree is down, any leaves round where it stood that are more than six steps (through
// other leaves) from any wood wither and fall over the next few seconds, like real leaves on a broken branch.
const leafDecay = [];
function decayLeavesNear(x, y, z, r = 8) {
  r = Math.min(r, 14);
  const R2 = r + 7, Y0 = y - 2, Y1 = y + 40, W2 = R2 * 2 + 1, HH = Y1 - Y0 + 1;
  const dist = new Int8Array(W2 * W2 * HH).fill(-1), q = [];
  const at = (dx, cy, dz) => ((cy - Y0) * W2 + dz + R2) * W2 + dx + R2;
  const leafAt = [];
  for (let cy = Y0; cy <= Y1; cy++) for (let dz = -R2; dz <= R2; dz++) for (let dx = -R2; dx <= R2; dx++) {
    const b = world.get(x + dx, cy, z + dz);
    if (TREE_LOGS.has(b) || COLUMN.has(b)) { dist[at(dx, cy, dz)] = 0; q.push([dx, cy, dz]); }
    else if (LEAFY[b] && Math.abs(dx) <= r && Math.abs(dz) <= r) leafAt.push([dx, cy, dz]);
  }
  // Steps out from the wood through leaves (diagonals too), up to six.
  for (let i = 0; i < q.length; i++) {
    const [dx, cy, dz] = q[i], d = dist[at(dx, cy, dz)];
    if (d >= 6) continue;
    for (let ey = -1; ey <= 1; ey++) for (let ez = -1; ez <= 1; ez++) for (let ex = -1; ex <= 1; ex++) {
      const nx = dx + ex, ny = cy + ey, nz = dz + ez;
      if (Math.abs(nx) > R2 || Math.abs(nz) > R2 || ny < Y0 || ny > Y1) continue;
      const k = at(nx, ny, nz);
      if (dist[k] !== -1 || !LEAFY[world.get(x + nx, ny, z + nz)]) continue;
      dist[k] = d + 1; q.push([nx, ny, nz]);
    }
  }
  for (const [dx, cy, dz] of leafAt) if (dist[at(dx, cy, dz)] === -1) leafDecay.push([x + dx, cy, z + dz, 0.4 + Math.random() * 4]);
}
function updateLeafDecay(dt) {
  for (let i = leafDecay.length - 1; i >= 0; i--) {
    const q = leafDecay[i];
    if ((q[3] -= dt) > 0) continue;
    leafDecay.splice(i, 1);
    const [lx, ly, lz] = q, b = world.get(lx, ly, lz);
    if (!LEAFY[b]) continue;
    setBlock(lx, ly, lz, 0);
    if (Math.random() < 0.3 && Math.hypot(lx - P.x, lz - P.z) < 40) burst(lx + 0.5, ly + 0.5, lz + 0.5, BLOCKS[b].side);
  }
}
function settle(x, y, z) {
  while (y < H - 1) {
    const b = world.get(x, y, z);
    if (b !== 4 && b !== 5) return;
    const below = world.get(x, y - 1, z);
    if (!(below === 0 || IS_CROSS[below] || IS_WATER[below])) return;
    if (siteOf(x, y, z) !== null) return;
    let land = y - 1;
    while (land > 0 && !IS_SOLID[world.get(x, land - 1, z)]) land--;
    const m = cubeMesh(b, 1);
    m.position.set(x + 0.5, y + 0.5, z + 0.5);
    scene.add(m);
    setBlock(x, y, z, 0);
    fx.push({ kind: 'sand', mesh: m, x, z, b, y, to: land, vy: 0 });
    y++;
  }
}
function updateFx(dt) {
  for (let i = fx.length - 1; i >= 0; i--) {
    const f = fx[i];
    if (f.kind === 'tree') {
      f.t += dt;
      const fall = 2.3;
      if (f.t < fall) { const k = f.t / fall; f.pivot.quaternion.setFromAxisAngle(f.axis, (Math.PI / 2 - 0.08) * k * k); }
      else if (!f.landed) {
        f.landed = true;
        f.pivot.quaternion.setFromAxisAngle(f.axis, Math.PI / 2 - 0.08);
        shake = 0.35;
        const along = [f.dir.x, f.dir.y];
        const piles = Math.min(f.logs, 12), each = Math.floor(f.logs / piles), extra = f.logs - each * piles;
        for (let k = 0; k < piles; k++) dropItem(f.logItem, each + (k < extra ? 1 : 0), f.base[0] + along[0] * (k * f.logs / piles + 0.6), f.base[1] + 0.7, f.base[2] + along[1] * (k * f.logs / piles + 0.6), 1.5);
        let sticks = 0, apples = 0;
        for (let k = 0; k < f.leaves; k++) { if (Math.random() < 0.06) sticks++; if (f.oak && Math.random() < 0.025) apples++; }
        const cx = f.base[0] + along[0] * (f.logs + 1), cz = f.base[2] + along[1] * (f.logs + 1);
        if (sticks) dropItem('stick', sticks, cx, f.base[1] + 1, cz, 2.5);
        for (let k = 0; k < apples; k++) dropItem('apple', 1, cx, f.base[1] + 1, cz, 3);
        const counts = {}; for (const id of f.bonus || []) counts[id] = (counts[id] || 0) + 1;
        for (const [id, n] of Object.entries(counts)) if (ITEM[id]) dropItem(id, n, cx, f.base[1] + 1, cz, 3);
        for (let k = 0; k < 3; k++) burst(cx + (Math.random() - 0.5) * 3, f.base[1] + 0.8, cz + (Math.random() - 0.5) * 3, f.leafTile ?? (f.oak ? T.oakLeaves : T.birchLeaves));
      } else if (f.t > fall + 1.1) {
        f.pivot.traverse((o) => { if (o.material && !o.userData.fade) { o.material = o.material.clone(); o.material.transparent = true; o.userData.fade = true; } });
        const a = 1 - (f.t - fall - 1.1) / 0.6;
        f.pivot.traverse((o) => { if (o.material) o.material.opacity = Math.max(a, 0); });
        if (a <= 0) { scene.remove(f.pivot); f.pivot.traverse((o) => o.geometry?.dispose()); fx.splice(i, 1); }
      }
    } else {
      f.vy -= 24 * dt; f.y += f.vy * dt;
      if (f.y <= f.to) {
        scene.remove(f.mesh);
        const cur = world.get(f.x, f.to, f.z);
        if (cur === 0 || IS_CROSS[cur] || IS_WATER[cur]) setBlock(f.x, f.to, f.z, f.b); else dropItem(f.b === 4 ? 'sand' : 'gravel', 1, f.x + 0.5, f.to + 0.6, f.z + 0.5, 1);
        burst(f.x + 0.5, f.to + 0.2, f.z + 0.5, BLOCKS[f.b].side);
        fx.splice(i, 1);
      } else f.mesh.position.y = f.y + 0.5;
    }
  }
}

// A cube with a block's pictures (for things on the ground and falling sand).
const cubeCache = new Map();
function cubeMesh(b, size) {
  const key = b + ':' + size;
  let geo = cubeCache.get(key);
  if (!geo) {
    geo = new THREE.BoxGeometry(size, size, size);
    const info = BLOCKS[b], uv = geo.attributes.uv;
    // BoxGeometry faces: +x, -x, +y, -y, +z, -z (4 vertices each).
    [info.side, info.side, info.top, info.bottom, info.side, info.side].forEach((tile, f) => {
      for (let v = 0; v < 4; v++) { const u0 = uv.getX(f * 4 + v), v0 = uv.getY(f * 4 + v); const [a, c] = tileUV(tile, u0, 1 - v0); uv.setXY(f * 4 + v, a, c); }
    });
    cubeCache.set(key, geo);
  }
  const m = new THREE.Mesh(geo, cubeMat);
  m.castShadow = true;
  return m;
}
let cubeMat = null;
const iconTex = new Map();
// 3D models made from the detailed item pictures: 'hand' is how a tool sits in a hand (yours in third person, and every
// townsperson's), 'flat' is the picture standing up, for first person and for things lying on the ground.
// Every model is made at the thing's real size (icons.js SIZE): an apple fits in your palm, a spear is taller than you.
const ICON_CANVAS = new Map(), itemGeo = new Map(), itemPx = new Map();
const isHandTool = (id) => !!(ITEM[id]?.tool || TOOL_ITEMS[id] || id === 'stick' || isLongTool(id));
const itemScale = (id) => { if (!itemPx.has(id)) itemPx.set(id, pixelSize(ICON_CANVAS.get(id), id)); return itemPx.get(id); };
function itemModel(id, how) {
  const key = id + how;
  if (!itemGeo.has(key)) {
    const cv = ICON_CANVAS.get(id), W = cv.width, base = extrude(cv, W / 20);   // the same real thickness whatever the picture's size
    const tool = isHandTool(id) && W >= 32;   // the painted tools are held by the handle; anything else in the palm
    if (how === 'hand') itemGeo.set(key, toolInHand(base, tool ? ICON_GRIP.tool : [W / 2, W / 2], tool ? -0.68 : -0.66, itemScale(id).ps));
    else { const g = base.clone(); g.translate(-W / 2, how === 'ground' ? W : W / 2, 0); itemGeo.set(key, g); }
  }
  return itemGeo.get(key);
}
function iconSprite(id) {
  let tex = iconTex.get(id);
  if (!tex) { tex = new THREE.TextureLoader().load(ICONS[id]); tex.magFilter = THREE.NearestFilter; tex.colorSpace = THREE.SRGBColorSpace; iconTex.set(id, tex); }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, alphaTest: 0.4 }));
  s.scale.set(0.45, 0.45, 0.45);
  return s;
}
function dropItem(id, n, x, y, z, spread = 1.4) {
  if (!id || n <= 0) return;
  if (drops.length > 90) { give(id, n); return; }
  const it = ITEM[id];
  const mesh = it && it.block && !IS_CROSS[it.block] ? cubeMesh(it.block, 0.3) : ICON_CANVAS.has(id) ? new THREE.Mesh(itemModel(id, 'ground'), MODEL_MAT) : iconSprite(id);
  if (mesh.isMesh && ICON_CANVAS.has(id)) { const { ps, extent } = itemScale(id); mesh.scale.setScalar(Math.min(2.2, Math.max(0.2, extent * ps)) / extent); mesh.castShadow = true; }   // real size (tiny things a little bigger, so you can spot them)
  mesh.position.set(x, y, z);
  scene.add(mesh);
  const a = Math.random() * Math.PI * 2;
  drops.push({ id, n, mesh, x, y, z, vx: Math.cos(a) * (0.3 + Math.random() * 0.7) * spread, vy: 3 + Math.random() * 2, vz: Math.sin(a) * (0.3 + Math.random() * 0.7) * spread, age: 0, spin: (Math.random() - 0.5) * 8 });
}
/// Drop (throw a little way in front of you) what you're holding. It lies there until you walk over it again.
function throwHeld(all) {
  const s = heldItem();
  if (!s) { message('Your hand is empty. Pick something on the hotbar (1–9) to drop it with Q.'); return; }
  const id = s.id, n = all ? s.n : 1;
  inv.remove(id, n); refreshHotbar(); if (openPanel === 'inventory') renderPanel();
  if (drops.length > 90) { const old = drops.findIndex((d) => !d.thrown); if (old >= 0) { const d = drops[old]; scene.remove(d.mesh); drops.splice(old, 1); give(d.id, d.n); } }
  const dir = camera.getWorldDirection(new THREE.Vector3()), h = Math.hypot(dir.x, dir.z) || 1, fx = dir.x / h, fz = dir.z / h;
  placeThrown(id, n, P.x + fx * 0.6, P.y + 1.4, P.z + fz * 0.6, fx * 4.5, 2.6 + dir.y * 3, fz * 4.5);
  sound.play('place'); P.swing = 0.25;
  scheduleSave();
}
function placeThrown(id, n, x, y, z, vx = 0, vy = 0, vz = 0) {
  const before = drops.length;
  dropItem(id, n, x, y, z, 0);
  if (drops.length === before) return;
  Object.assign(drops[drops.length - 1], { vx, vy, vz, thrown: true });
}
const droppedNear = (x, z, id, r) => drops.filter((d) => d.id === id && Math.abs(d.x - x) < r && Math.abs(d.z - z) < r).length;
let groundLater = [];   // things you dropped, from the save: put back once the world is there
function updateDrops(dt) {
  if (groundLater.length) { const g = groundLater; groundLater = []; for (const [id, n, x, y, z] of g) if (ITEM[id] && n > 0) placeThrown(id, n, x, y + 0.3, z); }
  const cx = P.x, cy = P.y + 0.9, cz = P.z;
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i];
    d.age += dt;
    const dx = cx - d.x, dy = cy - d.y, dz = cz - d.z, dist = Math.hypot(dx, dy, dz);
    if (d.thrown ? d.age > 1.5 && dist < 1.6 : (d.age > 1.2 && dist < 2.4) || d.age > 25) {
      const sp = Math.max(9, dist * 4) * dt / Math.max(dist, 0.001);
      d.x += dx * sp; d.y += dy * sp; d.z += dz * sp;
      if (dist < 0.7 || (d.age > 27 && !d.thrown)) { scene.remove(d.mesh); drops.splice(i, 1); give(d.id, d.n); continue; }
    } else {
      const inW = IS_WATERY[world.get(Math.floor(d.x), Math.floor(d.y), Math.floor(d.z))];
      if (inW) {
        // Things float up in water and drift with the current.
        const c = currentAt(Math.floor(d.x), Math.floor(d.y), Math.floor(d.z));
        d.vy += (1.2 - d.vy) * Math.min(dt * 2, 1) - (c[1] ? 3 * dt : 0);
        d.vx += (c[0] * 1.5 - d.vx) * Math.min(dt * 2, 1); d.vz += (c[2] * 1.5 - d.vz) * Math.min(dt * 2, 1);
        if (!IS_WATERY[world.get(Math.floor(d.x), Math.floor(d.y + 0.3), Math.floor(d.z))]) d.vy = Math.min(d.vy, 0.2);
      } else d.vy -= 22 * dt;
      let nx = d.x + d.vx * dt, ny = d.y + d.vy * dt, nz = d.z + d.vz * dt;
      const fy = Math.floor(ny);
      if (world.solid(Math.floor(nx), fy, Math.floor(d.z))) { d.vx *= -0.35; nx = d.x; }
      if (world.solid(Math.floor(nx), fy, Math.floor(nz))) { d.vz *= -0.35; nz = d.z; }
      const ground = world.groundY(Math.floor(nx), Math.floor(nz), Math.floor(d.y + 0.4)) + 0.16;
      if (ny < ground) {
        ny = ground;
        if (d.vy < -1.2) { d.vy = -d.vy * 0.38; d.vx *= 0.65; d.vz *= 0.65; d.spin *= 0.6; }
        else { d.vy = 0; d.vx *= Math.max(0, 1 - dt * 5); d.vz *= Math.max(0, 1 - dt * 5); d.spin *= Math.max(0, 1 - dt * 4); }
      }
      d.x = nx; d.y = ny; d.z = nz;
    }
    d.mesh.position.set(d.x, d.y + (d.vy === 0 ? Math.sin(d.age * 3) * 0.04 : 0), d.z);
    if (!d.mesh.isSprite) d.mesh.rotation.y += (d.spin + 0.6) * dt;
  }
}
const particles = [];
function burst(x, y, z, tile) {
  const c = tileColor(tile);
  for (let k = 0; k < 8; k++) {
    const m = new THREE.Mesh(particleGeo, new THREE.MeshLambertMaterial({ color: c, transparent: true }));
    m.position.set(x + (Math.random() - 0.5) * 0.6, y + (Math.random() - 0.5) * 0.6, z + (Math.random() - 0.5) * 0.6);
    scene.add(m);
    particles.push({ m, vx: (Math.random() - 0.5) * 2.4, vy: 1.5 + Math.random() * 2, vz: (Math.random() - 0.5) * 2.4, t: 0 });
  }
}
const particleGeo = new THREE.BoxGeometry(0.13, 0.13, 0.13);
// Spray and mist where the waterfall crashes into its pool.
let sprayT = 0;
const sprayMat = new THREE.SpriteMaterial({ color: 0xeaf4ff, transparent: true, opacity: 0.5, depthWrite: false });
function updateSpray(dt) {
  const f = G.canyon && G.canyon.falls;
  if (!f || Math.hypot(P.x - f[0], P.z - f[2]) > 48) return;
  sprayT -= dt;
  if (sprayT > 0) return;
  sprayT = 0.06;
  for (let k = 0; k < 2; k++) {
    const m = new THREE.Sprite(sprayMat.clone());
    const sz = 0.5 + Math.random() * 0.9;
    m.scale.set(sz, sz, sz);
    m.position.set(f[0] - 0.6 - Math.random() * 1.6, (G.canyon.fallsBase ?? WL + 3) + 0.2, f[2] - 2 + Math.random() * 4);
    scene.add(m);
    particles.push({ m, vx: -0.6 - Math.random() * 1.4, vy: 1.2 + Math.random() * 1.6, vz: (Math.random() - 0.5) * 1.6, t: -0.6, mist: true });
  }
}
function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.t += dt; p.vy -= (p.mist ? 2.5 : 14) * dt;
    if (p.mist) p.m.scale.multiplyScalar(1 + dt * 0.9);
    p.m.position.x += p.vx * dt; p.m.position.y += p.vy * dt; p.m.position.z += p.vz * dt;
    p.m.material.opacity = Math.max(0, (p.mist ? 0.45 : 1) * (1 - Math.max(p.t, 0) / 0.7));
    if (p.t > 0.7) { scene.remove(p.m); p.m.material.dispose(); particles.splice(i, 1); }
  }
}
let tileColors = null;
function tileColor(t) {
  if (!tileColors) {
    tileColors = [];
    const c = tileSheet(atlasImg, extraImg);
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    for (let k = 0; k < (c.height / 10) * 8; k++) {
      let r = 0, gg = 0, b = 0, n = 0;
      for (let y = 0; y < 10; y++) for (let x = 0; x < 10; x++) { const i = ((Math.floor(k / 8) * 10 + y) * 80 + (k % 8) * 10 + x) * 4; if (d[i + 3] > 100) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; n++; } }
      tileColors[k] = new THREE.Color(`rgb(${Math.round(r / Math.max(n, 1))},${Math.round(gg / Math.max(n, 1))},${Math.round(b / Math.max(n, 1))})`);
    }
  }
  return tileColors[t] ?? new THREE.Color(0.5, 0.5, 0.5);
}

// ---------- furnaces, cooking, eating, sleeping ----------
const furnaceJobs = [];
function nearFurnace() {
  const px = Math.floor(P.x), py = Math.floor(P.y), pz = Math.floor(P.z);
  let best = null, bd = 1e9;
  for (let dy = -2; dy <= 3; dy++) for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) {
    const b = world.get(px + dx, py + dy, pz + dz);
    if (b === 59 || b === 60 || b === B2.blastFurnace) { const d = dx * dx + dy * dy + dz * dz; if (d < bd) { bd = d; best = [px + dx, py + dy, pz + dz]; } }
  }
  return best;
}
function smelt(rc) {
  const f = nearFurnace();
  if (!f) { message('Stand next to a furnace to smelt. Make one from 8 stones (Smelting), place it, then click it.'); return; }
  for (const [ids, c] of rc.inputs) inv.removeAny(ids, c);
  furnaceJobs.push({ f, out: rc.out, n: rc.n, t: rc.out === 'ironIngot' ? 4 : 3 });
  sound.play('smelt');
  if (world.get(...f) === 59) setBlock(...f, 60);   // (a blast furnace stays as it is while it works)
  toast(`Smelting ${ITEM[rc.out].name}…`, rc.out);
  refreshHotbar(); renderPanel();
}
function updateFurnaces(dt) {
  const busy = new Set();
  for (let i = 0; i < furnaceJobs.length; i++) {
    const j = furnaceJobs[i], k = j.f.join(',');
    if (busy.has(k)) continue;
    busy.add(k);
    j.t -= dt;
    if (j.t <= 0) {
      furnaceJobs.splice(i, 1); i--;
      give(j.out, j.n);
      if (!furnaceJobs.some((o) => o.f.join(',') === k) && world.get(...j.f) === 60) setBlock(...j.f, 59);
    }
  }
  smokeT -= dt;
  if (smokeT <= 0 && furnaceJobs.length) { smokeT = 0.35; for (const k of busy) { const [x, y, z] = k.split(',').map(Number); smoke(x + 0.5, y + 1.1, z + 0.5); } }
}
let smokeT = 0;
function smoke(x, y, z) {
  const m = new THREE.Mesh(particleGeo, new THREE.MeshLambertMaterial({ color: 0x8c8c8c, transparent: true, opacity: 0.7 }));
  m.position.set(x, y, z); m.scale.setScalar(2);
  scene.add(m);
  particles.push({ m, vx: (Math.random() - 0.5) * 0.3, vy: 1.1, vz: (Math.random() - 0.5) * 0.3, t: -1.4 });
}
function furnaceRemoved(x, y, z) {
  for (let i = furnaceJobs.length - 1; i >= 0; i--) if (furnaceJobs[i].f.join(',') === [x, y, z].join(',')) { give(furnaceJobs[i].out, furnaceJobs[i].n); furnaceJobs.splice(i, 1); }
}
function cook(id) {
  inv.remove(id, 1);
  give(ITEM[id].cooked, 1);
  P.swing = 0.25;
  refreshHotbar();
}
function eat() {
  const s = heldItem();
  if (!s || !ITEM[s.id].food) { message('Hold some food to eat it (apples, bread, cooked meat…)'); return; }
  if (G.hunger >= 9.99) { message("You're full!"); return; }
  G.tried?.add('eat');
  inv.remove(s.id, 1);
  G.hunger = Math.min(10, G.hunger + ITEM[s.id].food);
  sound.play('eat');
  toast(`Ate ${ITEM[s.id].name}`, s.id);
  refreshHotbar();
}
/// (test 43) Your spawn point: where you wake up after you faint. Using a bed makes it your spawn point (and at night
/// you sleep in it); the map window's "Make this my spawn point" sets it wherever you are standing. Saved as `spawn`.
function useBed(t) {
  const fresh = !G.spawn || !G.spawn.bed || G.spawn.bed.join() !== [t.x, t.y, t.z].join();
  if (!guestWorld) G.spawn = { at: [t.x + 0.5, t.y + 0.6, t.z + 0.5], bed: [t.x, t.y, t.z] };
  const h = (G.clock % 1440) / 60, night = h >= 19 || h < 6;
  if (fresh && !guestWorld) message(night ? 'This bed is your spawn point now. Sweet dreams!' : 'This bed is your spawn point now: if you faint, you can wake up here. Come back at night to sleep.');
  if (night || !fresh) sleep();
}
function setSpawnHere() {
  if (guestWorld) { message(`It's ${netHostName || 'your friend'}'s world, so your spawn point stays at home.`); return; }
  if (!canStand(P.x, P.y, P.z) || P.water) { message('Stand on solid ground to make it your spawn point.'); return; }
  G.spawn = { at: [P.x, P.y, P.z] };
  message('This is your spawn point now: if you faint, you can wake up here.');
  if (!$('map').hidden) drawMap();
}
/// Your spawn point, if it's still there (a spawn bed that's been broken is forgotten).
function spawnPoint() {
  const sp = G.spawn;
  if (!sp || !Array.isArray(sp.at)) return null;
  if (sp.bed) { const b = world.get(sp.bed[0], sp.bed[1], sp.bed[2]); if (b !== 37 && b !== 38) { G.spawn = null; message('Your bed is gone, so you have no spawn point any more.'); return null; } }
  return sp;
}
function sleep() {
  const h = (G.clock % 1440) / 60;
  if (h >= 6 && h < 19) { message('You can only sleep at night.'); return; }
  if (guestWorld) { message(`It's ${netHostName || 'your friend'}'s world, so only ${netHostName || 'they'} can sleep the night away.`); return; }
  $('fade').classList.add('on');
  setTimeout(() => { G.clock = Math.floor(G.clock / 1440 + (h >= 19 ? 1 : 0)) * 1440 + 6 * 60; $('fade').classList.remove('on'); message('Good morning!'); netSky(); }, 900);
}

// ---------- animals ----------
const entityGroup = new THREE.Group();
scene.add(entityGroup);
const mobs = [];
const SPECIES = {
  sheep: { body: 0xece8e0, head: 0xd7cdbd, legs: 0x5a4f45, size: [0.7, 0.7, 1.1], hp: 8, speed: 1.4, drops: [['rawMutton', 1, 2], ['wool', 1, 3]], name: 'sheep' },
  cow: { body: 0x5c3c26, head: 0xe9e2d5, legs: 0x3a2618, size: [0.85, 0.85, 1.4], hp: 10, speed: 1.3, drops: [['rawBeef', 1, 3], ['leather', 0, 2]], name: 'cow' },
  pig: { body: 0xe7a6a0, head: 0xeab1aa, legs: 0xd38f88, size: [0.65, 0.6, 1.0], hp: 8, speed: 1.4, drops: [['rawPork', 1, 3]], name: 'pig' },
  chicken: { body: 0xf2f0ea, head: 0xffffff, legs: 0xe5a83a, size: [0.35, 0.4, 0.45], hp: 4, speed: 1.7, drops: [['rawChicken', 1, 1], ['whiteFeather', 1, 2], ['yellowFeather', 0, 1]], name: 'chicken' },
  // Ducks were kept for their eggs, their meat and their down all round the ancient world.
  duck: { body: 0x8a7a52, head: 0x2f6b3a, legs: 0xe5a83a, size: [0.38, 0.4, 0.55], hp: 4, speed: 1.6, drops: [['rawDuck', 1, 1], ['greenFeather', 1, 2], ['whiteFeather', 0, 1]], name: 'mallard' },
  goat: { body: 0xb8ab95, head: 0xc9bea9, legs: 0x5c5040, size: [0.55, 0.6, 0.9], hp: 8, speed: 1.6, drops: [['goatMeat', 1, 2], ['leather', 0, 1]], name: 'goat' },
  camel: { body: 0xc8a36a, head: 0xc8a36a, legs: 0xa9864f, size: [0.8, 1.1, 1.6], hp: 14, speed: 1.3, drops: [['leather', 1, 3]], name: 'camel' },
};
Object.assign(SPECIES, WILD);   // tigers, elephants, parrots, turtles… (animals.js)
// December 2026: there are no farm animals out in the world any more, only the wild animals they were tamed from. Tame
// one and keep it by your camp, and it gives you what its farm cousins would (wool, milk, eggs, mushrooms).
const ANCESTOR = { sheep: 'mouflon', cow: 'aurochs', pig: 'boar', chicken: 'junglefowl', goat: 'bezoar', camel: 'wildCamel', llama: 'guanaco' };
const TAMED_FIRST = {
  mouflon: 'Wild sheep like this mouflon were tamed about 11,000 years ago in the hills of the Middle East. Their woolly coats came later: wild sheep are hairy!',
  aurochs: 'People tamed aurochs about 10,500 years ago, and their calves became the first cattle. It took great courage: an aurochs bull stood as tall as a man.',
  boar: 'Wild boar were tamed about 9,000 years ago, in Anatolia and in China, separately! Their piglets became the first farm pigs.',
  junglefowl: 'You have tamed a red junglefowl — the wild bird that every chicken in the world comes from.',
  bezoar: 'Wild goats were among the very first animals people tamed, about 10,000 years ago in the Zagros mountains.',
  wildCamel: 'Camels were tamed about 4,500 years ago. Without them, nobody could have crossed the great deserts.',
  guanaco: 'The people of the Andes tamed guanacos about 6,000 years ago, and bred them into llamas and alpacas.',
};
// Every animal, wild or kept, is built the same way now: out of boxes in animals.js, with its own
// horns, ears, fleece or feathers. (Sheep, cows, pigs, chickens, goats and camels used to be plain
// blocks with two dots for eyes.)
// December 2026: animals are built the Minecraft way (mcmobs.js): plain boxes wearing pixel pictures. The old
// vertex-coloured models in animals.js are kept for anything without one.
function makeAnimal(kind, vr) { const a = buildMC(kind, vr) || buildWild(kind); a.sz = lifeSize(kind, a); a.g.scale.setScalar(U * a.sz); return a; }
// (test 41) Life size. The pixel models were all made about the same size, so a fox stood as tall as a wolf, an
// armadillo came up to your knee and a junglefowl to your waist. Each kind is now drawn so that its back is as high
// off the ground as the real animal's (metres). Animals you ride keep their size (the seats are fitted to them).
// (test 45: REAL, each kind's height, is in animals.js)
const lifeSizes = new Map();
function lifeSize(kind, a) {
  if (!REAL[kind] || RIDE[kind] || !a.mc) return 1;
  if (!lifeSizes.has(kind)) {
    const ref = kind === a.kind0 ? a : buildMC(kind) || a;   // (measured on the kind's own model, so a lioness stays smaller than a lion)
    const geo = ref.body.geometry; if (!geo.boundingBox) geo.computeBoundingBox();
    lifeSizes.set(kind, Math.max(0.3, Math.min(1.6, REAL[kind] / Math.max(0.05, geo.boundingBox.max.y))));
  }
  return lifeSizes.get(kind);
}
/// An animal's name, with its sort if it has one: "scarlet macaw", "black jaguar", "fennec fox".
const mobName = (m) => VARIANTS[m.kind]?.[m.vr]?.name || SPECIES[m.kind]?.name || m.kind;
function addMob(kind, x, z, young = false, vr) {
  if (vr === undefined) vr = pickVariant(kind, world.landAt?.(Math.floor(x), Math.floor(z)));
  if (vr && !VARIANTS[kind]?.[vr]) vr = null;
  const { g, legs, wings, head, body, tail, autoHead, legH, sz = 1 } = makeAnimal(kind, vr);
  // (December 21) On the real ground, under the trees: the plain ground height counts a tree's crown as ground, and
  // animals were set down in the treetops, where they were stuck.
  if (!ARBOREAL.has(kind)) { const sp = groundSpot(x, z, 6); if (sp) { x = sp[0]; z = sp[1]; } }
  const y = ARBOREAL.has(kind) ? world.groundY(Math.floor(x), Math.floor(z)) : soilY(Math.floor(x), Math.floor(z)) || world.groundY(Math.floor(x), Math.floor(z));
  const hd = Math.random() * Math.PI * 2;
  const m = { kind, vr, x, z, y, home: [x, z], tx: x, tz: z, wait: Math.random() * 3, hp: SPECIES[kind].hp, g, legs, wings, head, body, tail, autoHead, legH: (legH || 0.4) * sz, sz, hd, v: 0, spd: 0, phase: Math.random() * 6, flee: 0, dead: false, young, age: 0, bred: -999, seed: Math.random() * 100 };
  g.rotation.y = hd;
  if (young) g.scale.setScalar(0.55 * U * sz);
  g.userData.entity = m;
  g.position.set(x, y, z);
  // (test 45) Life-size small animals are hard to click: they get an unseen box round them at least 0.6 m across.
  const S0 = SPECIES[kind].size || [0.5, 0.5, 0.5], k = U * sz * (young ? 0.55 : 1);
  if (Math.max(S0[0], S0[1]) < 0.6 || sz < 0.6) {
    const w = Math.max(0.6, S0[0]) / k, h = Math.max(0.55, S0[1]) / k, d = Math.max(0.7, S0[2]) / k;
    const box = new THREE.Mesh(HIT_GEO, HIT_MAT); box.scale.set(w, h, d); box.position.y = h / 2; box.userData.hitBox = true; g.add(box);
  }
  entityGroup.add(g);
  mobs.push(m);
  return m;
}
const HIT_GEO = new THREE.BoxGeometry(1, 1, 1), HIT_MAT = new THREE.MeshBasicMaterial({ visible: false });
/// Animals that live in trees (monkeys, gibbons, birds) may be up there; anyone else standing on leaves or a branch
/// climbs down to the ground below, or the nearest clear ground.
const ARBOREAL = new Set(['monkey', 'gibbon', 'parrot', 'toucan', 'macaw', 'sloth']);
function unstickFromTree(m) {
  if (m.dead || m.fly || m.ridden || m.guard || ARBOREAL.has(m.kind) || m.inSea) return;
  const fx = Math.floor(m.x), fz = Math.floor(m.z), under = world.get(fx, Math.floor(m.y - 0.5), fz);
  if (!isTree(under)) return;
  const sp = groundSpot(m.x, m.z, 6);
  if (sp) { m.x = sp[0]; m.z = sp[1]; m.y = sp[2]; m.tx = m.x; m.tz = m.z; m.v = 0; if (!m.tame) m.home = [m.x, m.z]; m.g.position.set(m.x, m.y, m.z); }
}
/// Is there room for a body this wide and this tall to stand at (x, z) with its feet at y?
/// Animals and people used to be tested at a single point — their middle — so a cow could stand with
/// half of itself inside a wall. This checks the corners of its footprint as well.
function roomFor(x, z, y, r, h) {
  const fy = Math.floor(y + 0.2);
  for (const [ox, oz] of [[0, 0], [r, r], [-r, r], [r, -r], [-r, -r]]) {
    const fx = Math.floor(x + ox), fz = Math.floor(z + oz);
    for (let k = 0; k < h; k++) if (world.solid(fx, fy + k, fz)) return false;
  }
  return true;
}
/// The highest ground under any part of an animal's feet (no higher than `cap`). Only the middle used to count, so an
/// animal walking up to a step had its front corners inside the step before its middle reached it, and stopped there.
function footGround(x, z, r, cap, kind, floor = false) {
  let g = -Infinity; const k = r;   // (the same corners roomFor checks)
  const climber = kind && ARBOREAL.has(kind);
  for (const [ox, oz] of [[0, 0], [k, k], [-k, k], [k, -k], [-k, -k]]) {
    const fx = Math.floor(x + ox), fz = Math.floor(z + oz);
    let y = world.groundY(fx, fz, cap);
    // (test 45) Leaves, trunks, bamboo and cacti are not something to step up onto: an animal walked into a tree's low
    // leaves, stood on them, was put back on the ground, and did it again. They're a wall to it instead.
    if (!climber && y > g && notGround(world.get(fx, Math.floor(y - 0.5), fz))) {
      if (!floor) return Infinity;
      // (test 55) But as the floor it stands on, a wall is no floor at all: "Infinity" here lifted a rhino with a foot
      // under a low branch straight up into the sky, until it reached the leaves and was set down, and then again. As
      // a floor, a tree counts as the real ground beneath it.
      y = floorUnder(fx, fz, Math.floor(y - 0.5));
    }
    g = Math.max(g, y);
  }
  return g;
}
/// The top of the first solid block that isn't part of a tree (or a cane or a cactus) at or below y.
function floorUnder(x, z, y) {
  for (; y > 1; y--) { const b = world.get(x, y, z); if (IS_SOLID[b] && !notGround(b)) return y + 1; }
  return 0;
}
/// How wide an animal is, as a radius, and how many blocks tall.
// (Polis World 2: sizes in metres, times U blocks to the metre)
const mobR = (sp) => Math.max(0.28, Math.min(0.9, Math.max(sp.size ? sp.size[0] : 0.6, sp.size ? sp.size[2] : 0.6) * 0.42)) * U;
const mobH = (sp) => Math.max(1, Math.min(3 * U, Math.ceil((sp.size ? sp.size[1] : 1) * 0.9 * U)));

let herdT = 0;
function updateHerds(dt) {
  herdT -= dt;
  if (herdT > 0) return;
  herdT = 1.5;   // (December 2026: twice as often, and up to 36 wild animals round you instead of 22)
  for (let i = mobs.length - 1; i >= 0; i--) { const m = mobs[i]; if (!isKept(m) && !m.tame && !m.guard && Math.hypot(m.x - P.x, m.z - P.z) > 90 * U) { entityGroup.remove(m.g); mobs.splice(i, 1); } }
  breed();
  if (mobs.filter((m) => !isKept(m) && !m.tame).length >= 36) return;
  const a = Math.random() * Math.PI * 2, d = (28 + Math.random() * 30) * U;
  const [x, z] = world.nearestLand(Math.floor(P.x + Math.cos(a) * d), Math.floor(P.z + Math.sin(a) * d));
  if (Math.hypot(x - P.x, z - P.z) < 20 * U) return;
  if (jungle && jungle.inside(x, z)) return;   // the megajungle has creatures of its own
  const bi = world.biomeAt ? world.biomeAt(x, z) : world.bio[z * world.n + x];
  const kinds = bi === 6 ? ['goat', 'camel'] : bi === 9 || bi === 10 ? ['goat', 'sheep'] : bi === 8 ? ['pig', 'cow', 'chicken'] : ['sheep', 'cow', 'chicken', 'pig'];
  let kind = kinds[Math.floor(Math.random() * kinds.length)];
  kind = ANCESTOR[kind] || kind;   // (their wild ancestors, not farm animals)
  if (world.landAt?.(x, z) === 'america') { const am = ['deer', 'guanaco', 'coati', 'armadillo', 'peccary', 'agouti', 'turkey', 'opossum']; kind = am[Math.floor(Math.random() * am.length)]; }   // no Old World animals in the Americas
  // Wild animals of this part of the world, on ground that suits them: lions and gazelles in the desert, pandas in
  // the bamboo hills of Shu, hippos in the Nile, ibex up the mountains, turtles on the beaches.
  let near = null, nd = 260;
  for (const [id, c] of Object.entries(G.cities)) { const dd = c ? Math.hypot(c.center[0] - x, c.center[1] - z) : Infinity; if (dd < nd) { nd = dd; near = id; } }
  const wetBy = [[3, 0], [-3, 0], [0, 3], [0, -3], [5, 5], [-5, -5]].map(([ox, oz]) => [ox * U, oz * U]).some(([ox, oz]) => world.hasWater(x + ox, z + oz));
  const wild = wildHere(world.landAt ? world.landAt(x, z) : near ? LAND[near] : null, bi, wetBy);
  if (bi === 4 && Math.random() < 0.5) kind = 'turtle';
  else if (wetBy && bi !== 4 && Math.random() < 0.3) kind = 'duck';   // ducks on every river bank and lake shore
  else if (wild.length && Math.random() < 0.7) kind = wild[Math.floor(Math.random() * wild.length)];
  if (G.camp && Math.hypot(x - G.camp.spawn[0], z - G.camp.spawn[1]) < 45 && WILD[kind]?.temper === 'fight') kind = 'deer';   // nothing fierce right by your camp
  const count = GROUP[kind] ?? 3;
  // (a herd or flock is mostly one sort: a pack of grey wolves, a pair of scarlet macaws, now and then one of another sort)
  const vr0 = pickVariant(kind, world.landAt?.(x, z));
  // (test 41) Where males and females look different, a herd has a male or two and the rest females; one alone may be either.
  const sexVr = (k) => count === 1 ? (Math.random() < 0.5 ? 'male' : 'female') : k === 0 || Math.random() < 0.2 ? 'male' : 'female';
  for (let k = 0; k < count; k++) { const [mx, mz] = world.nearestLand(x + (k * 2 - 2) * U, z + (k % 2) * 2 * U); addMob(kind, mx + 0.5, mz + 0.5, false, SEXED(kind) ? sexVr(k) : k && Math.random() < 0.25 ? undefined : vr0); }
}
// ---------- riding ----------
// The same riding as the iPhone game. Each animal has its own pace, the ground it is fastest on, how high you
// sit, and how big a ledge it can step up. This is how the world really worked: a camel crossed sand that would
// kill a horse, a yak climbed where nothing else would go, and an elephant stepped over walls.
const GRASS = [1], SAND = [4, 21], SNOW = [6], ROCK = [3, 5];
const RIDE = {
  horse: { speed: 8.4, fast: 9.5, fastOn: GRASS, seat: 1.22, step: 1.05, back: 1.35, blanket: [0.62, 0.7],
    fact: 'Horses changed history. People on the grassy steppes north of the Black Sea tamed them more than 4,000 years ago, and a rider could suddenly go farther in a day than anyone had ever gone on foot. Feel how fast it is on grass!' },
  camel: { speed: 6.0, fast: 9.0, fastOn: SAND, seat: 1.42, step: 1.05, back: 1.40, blanket: [0.72, 0.66],
    fact: 'Camels can go for days without drinking, and their wide feet do not sink into sand. Caravans of camels carried silk, spices and salt across deserts that would have killed a horse. Feel how fast it is on sand!' },
  wildCamel: { speed: 6.0, fast: 9.0, fastOn: SAND, seat: 1.5, step: 1.05, back: 1.46, blanket: [0.72, 0.5],
    fact: 'A camel can go for days without drinking, and its wide feet do not sink into sand. Tamed camels carried silk, spices and salt across deserts that would have killed a horse. Feel how fast it is on sand!' },
  elephant: { speed: 5.0, fast: 5.6, fastOn: GRASS, seat: 2.35, step: 2.05, back: 2.12, blanket: [1.34, 1.7],
    fact: 'Asian elephants have carried people and heavy logs in India and Southeast Asia for thousands of years. Hannibal of Carthage even took elephants over the Alps. An elephant can step straight up a two-block ledge!' },
  yak: { speed: 5.5, fast: 7.0, fastOn: SNOW.concat(ROCK), seat: 1.32, step: 1.05, back: 1.42, blanket: [0.88, 0.9],
    fact: 'In the high mountains of Tibet, people ride yaks and live on their milk, wool and strength. The air up there is too thin for a horse. A yak is happiest on cold stone and snow.' },
  // The fastest thing on two legs. An ostrich can keep up 70 km an hour, which no horse can do for long.
  ostrich: { speed: 9.0, fast: 11.0, fastOn: SAND.concat(GRASS), seat: 1.18, step: 1.05, back: 1.08, blanket: [0.5, 0.56],
    fact: 'An ostrich is the fastest runner on two legs anywhere — about 70 kilometres an hour, faster than a racehorse, and it can keep going for half an hour. It cannot fly at all. Hold on tight: this is the quickest way to cross the sand!' },
  // Slow and heavy on land, but in the sea a turtle is suddenly the fastest thing you can ride.
  turtle: { speed: 1.8, fast: 8.6, fastOn: [], water: true, seat: 0.78, step: 1.05, back: 0.82, blanket: null,
    fact: 'On land a sea turtle can barely drag itself along — but in the water it flies. Green turtles swim thousands of miles across open ocean and find the very beach they were born on. Take it into the sea and see how it goes!' },
};
// Animals people never rode, and why. (The iPhone game says the same.)
const NO_RIDE = {
  llama: 'Llamas carried packs for traders high in the Andes, but they are too small for a person to ride. Try a horse, a camel, an elephant or a yak!',
  cow: 'Cattle pulled ploughs and carts, but nobody rode them. Try a horse, a camel, an elephant or a yak!',
  aurochs: 'An aurochs is a wild ox as tall as a grown-up, and far too fierce to ride. Tamed aurochs became cattle — but nobody rode those either.',
  guanaco: 'Guanacos, and the llamas tamed from them, are too small for a person to ride. Try a horse, a camel, an elephant or a yak!',
  bezoar: 'A wild goat is far too small to ride.',
  deer: 'Deer are far too light and far too shy to carry a person.',
  ibex: 'An ibex lives on cliffs no rider could follow. It would never carry you.',
};
// No animal lets a stranger climb on its back. Offer it something to eat first, the way people have always
// made friends with animals: an apple, a handful of wheat, bread, figs or dates.
// Sea turtles want seagrass or kelp; an ostrich will take seed corn or a handful of grass.
const TREATS = ['apple', 'wheat', 'bread', 'figs', 'dates', 'olives', 'honeyCake', 'puls',
  'kelp', 'seagrass', 'maize', 'maizeSeeds', 'wheatSeeds', 'tallGrass', 'acaiBerry'];
// Hunters (wolves, cats) want meat; everything else wants something green or sweet.
const MEATS = ['rawBeef', 'rawMutton', 'rawPork', 'rawChicken', 'rawFish', 'venison', 'goatMeat', 'rawDuck', 'roastBeef', 'roastMutton', 'roastPork', 'roastChicken', 'beef', 'pork', 'chicken'];
const eatsMeat = (kind) => PET[kind] === 'guard' || PET[kind] === 'hunt';
const treatFor = (kind, id) => (eatsMeat(kind) ? MEATS.includes(id) : TREATS.includes(id));
function offerTreat(m) {
  const s = heldItem();
  if (!s || !treatFor(m.kind, s.id)) {
    message(`The ${mobName(m)} won't let you near. Hold out ${eatsMeat(m.kind) ? 'some meat' : m.kind === 'turtle' ? 'some seagrass or kelp' : m.kind === 'ostrich' ? 'some seed corn or a handful of grass' : 'an apple or some wheat'} and try again.`);
    return;
  }
  inv.remove(s.id, 1); refreshHotbar(); scheduleSave();
  m.tame = true; m.flee = 0; m.angry = 0; m.wait = 1; m.hunting = false; m.prey = null; m.sated = 999;
  sound.play('tame');
  message(`The ${mobName(m)} eats the ${ITEM[s.id].name.toLowerCase()} and lets you stroke it. ${PET[m.kind] ? PET_SAY[PET[m.kind]] : 'Press X again to ride.'}`);
  if (!G.talked.has('_tame')) { G.talked.add('_tame'); addStars(1, 'You tamed an animal!'); }
  if (TAMED_FIRST[m.kind] && !G.talked.has('tamed:' + m.kind)) { G.talked.add('tamed:' + m.kind); setTimeout(() => showCard(`You tamed ${/^[aeiou]/.test(mobName(m)) ? 'an' : 'a'} ${mobName(m)}!`, 'How farm animals began', TAMED_FIRST[m.kind]), 1200); }
}
const seatY = (m) => (RIDE[m.kind]?.seat ?? 1.22) * (m.young ? 0.6 : 1);
/// A saddle blanket, so you can see at a glance which animal is yours to ride.
function saddle(m, on) {
  if (!on) { if (m.rug) { m.g.remove(m.rug); m.rug = null; } return; }
  if (m.rug) return;
  const r = RIDE[m.kind]; if (!r || !r.blanket) return;   // a turtle is ridden bare-shelled
  const g = new THREE.Group(), y = (r.back ?? 1.3) + 0.04, [bw, bl] = r.blanket;
  g.add(boxMesh(bw, 0.08, bl, 0xa83a2e, 0, y, -0.05));
  // A gold band along each edge, the way a saddle cloth was woven.
  g.add(boxMesh(bw + 0.03, 0.06, bl * 0.16, 0xe8c44a, 0, y, -0.05 - bl * 0.42));
  g.add(boxMesh(bw + 0.03, 0.06, bl * 0.16, 0xe8c44a, 0, y, -0.05 + bl * 0.42));
  m.g.add(g); m.rug = g;
}
/// A sea turtle swimming out in the sea is one of the sea's creatures, drawn and moved with the fish (it has flippers,
/// not legs to ride on). To ride one, it becomes an ordinary turtle right where it is, swimming, and is coaxed and
/// ridden just like one from the beach.
function turtleFromSwimmer(f) {
  entityGroup.remove(f.g);
  const i = swimmers.indexOf(f); if (i >= 0) swimmers.splice(i, 1);
  const m = addMob('turtle', f.x, f.z);
  m.y = Math.min(f.y, WL - 0.62); m.inSea = true; m.home = [f.x, f.z]; m.tx = f.x; m.tz = f.z;
  m.g.position.set(m.x, m.y, m.z); m.g.rotation.y = f.g.rotation.y;
  return m;
}
function mount(m) {
  if (!mobs.includes(m) || !m.legs) return;   // (only the animals that walk the world can be ridden)
  if (NO_RIDE[m.kind]) { message(NO_RIDE[m.kind]); return; }
  // A frightened animal won't be caught — unless you're holding out something it wants to eat.
  const food = heldItem();
  const coaxing = !!(food && TREATS.includes(food.id));
  if (m.angry > 0 || (m.flee > 0 && !coaxing)) { message(`The ${mobName(m)} shies away. Come back when it has calmed down.`); return; }
  if (!m.tame) { offerTreat(m); return; }
  // Hitching a chariot to a tame horse (or camel, or elephant): ride faster from then on.
  if (heldItem()?.id === 'chariot' && ['horse', 'camel', 'wildCamel', 'elephant'].includes(m.kind) && !m.chariot) {
    inv.remove('chariot', 1); refreshHotbar(); m.chariot = true;
    const g = new THREE.Group(), wood = 0xcf8d40;
    g.add(boxMesh(1.0, 0.5, 0.7, wood, 0, 0.75, -1.5)); g.add(boxMesh(1.0, 0.08, 0.7, 0x8a5a2a, 0, 0.5, -1.5));
    for (const sx of [-0.56, 0.56]) g.add(boxMesh(0.08, 0.9, 0.9, 0x6a4a2a, sx, 0.45, -1.5));
    g.add(boxMesh(0.08, 0.08, 1.2, 0x6a4a2a, 0, 0.8, -0.75));
    m.g.add(g); m.cart = g;
    message(`You hitched the chariot to your ${mobName(m)}! Press X to climb in. It's much faster on open ground.`);
    scheduleSave();
    return;
  }
  P.ride = m; m.ridden = true; m.wait = 0; m.toSea = null;
  saddle(m, true);
  message(`You climbed onto the ${mobName(m)}! W A S D to ride, Shift to go faster, X to get down.`);
  if (!G.talked.has('_ride')) { G.talked.add('_ride'); addStars(1, 'Your first ride!'); }
  // The first time you ride each kind, it has something to tell you.
  const key = 'ride:' + m.kind;
  if (!G.talked.has(key)) { G.talked.add(key); showCard(`Riding ${mobName(m) === 'elephant' ? 'an' : 'a'} ${mobName(m)}`, 'Riding animals', RIDE[m.kind].fact); }
}
function dismount() {
  const m = P.ride;
  P.ride = null;
  if (!m) return;
  m.ridden = false; m.tx = m.x; m.tz = m.z; m.wait = 2; m.home = [m.x, m.z];
  saddle(m, false);
  // Step down beside it, onto whatever ground is there.
  for (const [ox, oz] of [[1.3, 0], [-1.3, 0], [0, 1.3], [0, -1.3], [1.2, 1.2], [-1.2, -1.2], [0, 0]]) {
    const x = m.x + ox, z = m.z + oz, g = world.groundY(Math.floor(x), Math.floor(z), Math.floor(m.y + 1.2));
    if (g <= m.y + 1.2 && g > m.y - 4 && !world.solid(Math.floor(x), Math.floor(g), Math.floor(z)) && !world.solid(Math.floor(x), Math.floor(g) + 1, Math.floor(z))) { P.x = x; P.z = z; P.y = g; break; }
  }
  P.vy = 0; P.ground = true;
  message(`You got down off the ${mobName(m)}.`);
}
/// You steer with the same keys as walking; the animal turns and runs where you point it.
function updateRide(dt, fwd, side) {
  const m = P.ride;
  if (m.dead) { P.ride = null; return; }
  const amt = Math.min(Math.hypot(fwd, side), 1);
  let moved = false;
  if (amt > 0.08) {
    const sy = Math.sin(P.yaw), cy = Math.cos(P.yaw);
    let vx = sy * fwd - cy * side, vz = cy * fwd + sy * side;
    const l = Math.hypot(vx, vz) || 1; vx /= l; vz /= l;
    const sprint = input.keys.has('ShiftLeft') || input.keys.has('ShiftRight');
    // Faster on the ground it was made for: a horse on grass, a camel on sand, a yak on snow and stone.
    const r = RIDE[m.kind] ?? { speed: 6, fast: 6, fastOn: [], step: 1.05 };
    const under = world.get(Math.floor(m.x), Math.floor(m.y) - 1, Math.floor(m.z));
    // A turtle is quick once it's in the sea; the land animals are quick on the ground they suit.
    const afloat = r.water && world.hasWater(Math.floor(m.x), Math.floor(m.z));
    const pace = afloat || r.fastOn.includes(under) ? r.fast : r.speed;
    const saddled = SADDLES.some((id) => inv.count(id));   // carrying a saddle: every ride is quicker
    const step = pace * (sprint ? 1.25 : 1) * (m.chariot ? 1.4 : 1) * (saddled ? 1.25 : 1) * amt * dt;   // (a chariot: faster on the flat)
    const nx = m.x + vx * step, nz = m.z + vz * step;
    const g = world.groundY(Math.floor(nx), Math.floor(nz), Math.floor(m.y + r.step));
    const wet = world.hasWater(Math.floor(nx), Math.floor(nz)) && g < WL - 0.5;
    if (r.water && wet) {
      // Swimming: glide over the surface, so long as nothing solid stands in the way.
      if (!world.solid(Math.floor(nx), Math.floor(WL - 0.5), Math.floor(nz))) { m.x = nx; m.z = nz; moved = true; }
    } else if (!wet && g <= m.y + r.step && g > m.y - 3.5 && !world.solid(Math.floor(nx), Math.floor(g), Math.floor(nz)) && !world.solid(Math.floor(nx), Math.floor(g) + 1, Math.floor(nz))) {
      m.x = nx; m.z = nz; moved = true;
    }
    m.g.rotation.y = angleLerp(m.g.rotation.y, Math.atan2(vx, vz), Math.min(dt * 7, 1));
  }
  const ride = RIDE[m.kind] ?? { step: 1.05 };
  const g = world.groundY(Math.floor(m.x), Math.floor(m.z), Math.floor(m.y + (ride.step ?? 1.05)));
  // A swimming mount rides at the surface rather than walking the sea bed.
  const swimming = ride.water && world.hasWater(Math.floor(m.x), Math.floor(m.z)) && g < WL - 0.5;
  if (swimming) { const top = WL - 0.62; m.y = m.y < top ? Math.min(top, m.y + dt * 7) : Math.max(top, m.y - dt * 7); }
  else m.y = m.y < g ? Math.min(g, m.y + dt * 9) : Math.max(g, m.y - dt * 16);
  m.phase = moved ? m.phase + dt * (swimming ? 7 : 14) : 0;
  // Flippers sweep in slow strokes; legs trot.
  const sw = moved ? Math.sin(m.phase) * (swimming ? 0.55 : 0.75) : 0;
  (m.legs || []).forEach((l, i) => { l.rotation.x = sw * (i === 0 || i === 3 ? 1 : -1); });
  m.g.position.set(m.x, m.y, m.z);
  // You sit astride, legs forward, reins in both hands, rising a little to the trot.
  P.x = m.x; P.z = m.z; P.y = m.y + seatY(m) + (moved ? Math.abs(Math.sin(m.phase)) * 0.06 : 0);
  P.vx = P.vz = 0; P.vy = 0; P.ground = true; P.water = false; P.walk = 0; P.heading = m.g.rotation.y;
  const b = playerBody;
  b.g.position.set(P.x, P.y, P.z);
  b.g.rotation.y = G.firstPerson ? P.yaw : angleLerp(b.g.rotation.y, m.g.rotation.y, Math.min(dt * 10, 1));
  b.legs[0].rotation.x = -1.35; b.legs[1].rotation.x = -1.35;
  b.arms[0].rotation.x = -0.75; b.arms[1].rotation.x = -0.75;
}

/// The first time you get close to a new sort of an animal (a hyacinth macaw, a white wolf…), you learn about it. Every
/// five new sorts is a star.
function spottedSort(m) {
  const key = 'sort:' + m.kind + '.' + m.vr, v = VARIANTS[m.kind]?.[m.vr];
  if (!v || v.sex === 'm' || G.talked.has(key)) return;   // (a male is just the animal itself: "a lion")
  G.talked.add(key);
  const n = [...G.talked].filter((k) => k.startsWith('sort:')).length;
  message(`${/^[aeiou]/i.test(v.name) ? 'An' : 'A'} ${v.name}! ${v.fact || ''}`);
  if (n % 5 === 0) addStars(1, `You've seen ${n} different sorts of animals!`);
}
// ---------- Hugh's megajungle ----------
// The creatures and traps are in megajungle.js. Here: finding it, and a star for each new creature you spot.
function jungleSpotted(kind, info) {
  const key = 'jungle:' + kind;
  if (G.talked.has(key)) return;
  G.talked.add(key);
  message(info.fact);
  addStars(1, `You spotted ${/s$/.test(info.name) ? '' : /^[aeiou]/.test(info.name) ? 'an ' : 'a '}${info.name}!`);
  const all = Object.keys(JUNGLE).every((k) => G.talked.has('jungle:' + k));
  if (all && !G.talked.has('_allJungle')) { G.talked.add('_allJungle'); addStars(3, 'You found every creature in the megajungle!'); }
}
function jungleVisit() {
  if (!jungle.state.inside || G.found.has('megajungle')) return;
  G.found.add('megajungle');
  addStars(2, 'You found the megajungle!');
  showCard('The Megajungle', "Hugh's own invention · high in the mountains",
    "A jungle on top of a plateau, where it never stops raining. Ironwood trees, as hard as stone, hold pools of rain up in their crowns behind walls of waterblock moss — and the pools are full of fish.\n\nBe careful: almost everything here is a trap. Drainer vines drain your health while you climb them. Flash-flood holes near the cliff edge can sweep you right over. Sponge leeches slow you down. Vampire kites follow your warmth. And if you disturb the invisible fauna, it glows purple — and the harpy wyverns come hunting.\n\nEvery new creature you spot is worth a star.");
}
/// Is there a fire near you (a campfire, a torch on the ground, a burning furnace)?
function nearFire() {
  const x0 = Math.floor(P.x), y0 = Math.floor(P.y), z0 = Math.floor(P.z);
  for (let y = y0 - 1; y <= y0 + 2; y++) for (let z = z0 - 3; z <= z0 + 3; z++) for (let x = x0 - 3; x <= x0 + 3; x++) { const b = world.get(x, y, z); if (b === 58 || b === 56 || b === 60) return true; }
  return false;
}

// ---------- Leonardo's machines ----------
// The machines themselves (models, flying, driving, shooting) are in machines.js. Here: climbing in, the keys,
// how you sit in each one, and the stars for trying them.
let machineClick = false, machineSpace = false;
function useMachine(m) {
  if (P.ride) { message('Get down off your animal first (press X).'); return; }
  if (Math.hypot(m.x - P.x, m.z - P.z) > (m.t.reach || 3) + 2.5 || Math.abs(m.y - P.y) > 4) { message(`Walk right up to ${m.t.name.replace(/^The /, 'the ')}, then press X.`); return; }
  machines.board(m);
}
function machineFirst(m) {
  const key = 'machine:' + m.id;
  if (G.talked.has(key)) return;
  G.talked.add(key);
  showCard(m.t.name, "Leonardo da Vinci's inventions", m.t.fact + (m.t.help ? `\n\n${m.t.help}` : ''));
  addStars(1, `You tried ${m.t.name.replace(/^The /, 'the ')}!`);
  const all = Object.keys(MACHINES).every((id) => G.talked.has('machine:' + id));
  if (all && !G.talked.has('_allMachines')) { G.talked.add('_allMachines'); addStars(2, "You've tried every one of Leonardo's machines!"); }
}
function onBullseye() {
  message('Bullseye! Right in the target!');
  if (!G.talked.has('_bullseye')) { G.talked.add('_bullseye'); addStars(1, 'Bullseye with the great crossbow!'); }
}
function driveMachine(dt, fwd, side) {
  const m = machines.riding, k = input.keys;
  const busy = !!(openPanel || dialogueOpen);
  const space = !busy && k.has('Space');
  const upEdge = space && !machineSpace; machineSpace = space;
  const down = !busy && (k.has('ShiftLeft') || k.has('ShiftRight'));
  const fire = !busy && (machineClick || (upEdge && (m.t.kind === 'aim' || !!m.t.guns)));
  machineClick = false;
  machines.drive(dt, { fwd, side, up: space, upEdge, down, fire, yaw: P.yaw, pitch: P.pitch }, P);
  P.heading = m.yaw;
  // How you sit (or stand, or hang) in it.
  const b = playerBody;
  b.g.position.set(P.x, P.y, P.z);
  b.g.rotation.y = G.firstPerson ? P.yaw : angleLerp(b.g.rotation.y, m.yaw + (m.t.kind === 'aim' ? 0 : 0), Math.min(dt * 10, 1));
  const pose = m.t.pose, t = performance.now() / 1000;
  if (pose === 'sit') { b.legs[0].rotation.x = b.legs[1].rotation.x = -1.35; b.arms[0].rotation.x = b.arms[1].rotation.x = -0.9; }
  else if (pose === 'hang') { const sw = Math.sin(t * 2) * 0.12; b.legs[0].rotation.x = 0.1 + sw; b.legs[1].rotation.x = 0.1 - sw; b.arms[0].rotation.x = b.arms[1].rotation.x = -1.1; }
  else { b.legs[0].rotation.x = b.legs[1].rotation.x = 0; b.arms[0].rotation.x = b.arms[1].rotation.x = -1.2; }
}
// The parachute: a tent of linen over your head while you hold it and fall.
const canopy = (() => {
  const g = new THREE.Group();
  const tent = new THREE.Mesh(new THREE.ConeGeometry(1.9, 1.5, 4, 1, true), new THREE.MeshLambertMaterial({ color: 0xeee3c8, side: THREE.DoubleSide }));
  tent.rotation.y = Math.PI / 4; tent.position.y = 3.3; g.add(tent);
  const cordMat = new THREE.MeshLambertMaterial({ color: 0xc9a86a }), poleMat = new THREE.MeshLambertMaterial({ color: 0x8a5a2e });
  const stick = (a, b, w, m) => { const s = new THREE.Mesh(new THREE.BoxGeometry(w, w, a.distanceTo(b)), m); s.position.copy(a).add(b).multiplyScalar(0.5); s.lookAt(b); g.add(s); };
  const top = new THREE.Vector3(0, 4.05, 0), hands = new THREE.Vector3(0, 1.55, 0);
  for (const [x, z] of [[1.34, 1.34], [-1.34, 1.34], [1.34, -1.34], [-1.34, -1.34]]) {
    const corner = new THREE.Vector3(x, 2.55, z);
    stick(top, corner, 0.06, poleMat);          // the frame along each edge of the tent
    stick(corner, hands, 0.025, cordMat);       // and a cord from each corner down to you
  }
  g.visible = false; scene.add(g);
  return g;
})();

/// Keeps animals from standing inside each other. Done a few at a time so it costs nothing.
let nudgeAt = 0;
function spreadOut(dt) {
  if (mobs.length < 2) return;
  for (let k = 0; k < 6; k++) {
    const m = mobs[nudgeAt % mobs.length];
    nudgeAt++;
    if (!m || m.dead || m.ridden) continue;
    const rm = mobR(SPECIES[m.kind]);
    for (const o of mobs) {
      if (o === m || o.dead || o.ridden) continue;
      const dx = m.x - o.x, dz = m.z - o.z, d = Math.hypot(dx, dz);
      const want = rm + mobR(SPECIES[o.kind]);
      if (d > want || d < 0.0001) continue;
      const push = (want - d) * Math.min(dt * 4, 0.5) / d;
      const nx = m.x + dx * push, nz = m.z + dz * push;
      const g = world.groundY(Math.floor(nx), Math.floor(nz), Math.floor(m.y + 1.05));
      if (Math.abs(g - m.y) < 1.2 && roomFor(nx, nz, g, rm, mobH(SPECIES[m.kind]))) { m.x = nx; m.z = nz; }
    }
  }
}
let huntScanTime = 0, playerByFire = false;
function updateMobs(dt) {
  spreadOut(dt);
  huntScanTime -= dt;
  const scanHunts = huntScanTime <= 0;
  if (scanHunts) {
    huntScanTime = 0.25;
    playerByFire = heldItem()?.id === 'torch' || nearFire();
    for (const m of mobs) { m.protected = isKept(m) || !!m.follow; unstickFromTree(m); }
  }
  // Hold out something an animal likes and it won't bolt. It's the only way to get near a shy one —
  // a sea turtle makes for the water as soon as you come within five blocks, and a parrot takes off.
  const held = heldItem();
  if (G.stink > 0) { G.stink -= dt; if (P.water) { G.stink = 0; message('You washed off the skunk smell. Phew!'); } }
  const coaxing = !!(held && TREATS.includes(held.id));
  for (const m of mobs) {
    if (m.dead || m.ridden) { m.hdSync = true; continue; }   // the one you're riding is moved by updateRide
    if (m.guard) { guardFly(m, dt); continue; }   // Atlantis's griffons fly their own rounds
    if (m.hdSync || m.fly) { m.hd = m.g.rotation.y; m.hdSync = false; }
    const sp0 = SPECIES[m.kind], dP = Math.hypot(m.x - P.x, m.z - P.z);
    if (m.vr && dP < 9 * U && scanHunts) spottedSort(m);
    // Decide four times a second; movement and obstacle checks still run every frame.
    m.sated = Math.max(0, (m.sated || 0) - dt);
    m.huntCooldown = Math.max(0, (m.huntCooldown || 0) - dt);
    if (scanHunts) m.prey = !m.sated && !m.angry
      ? huntingTarget(m, mobs, playerByFire ? null : P, (x,y,z) => world.solid(x,y,z)) : null;
    const prey = m.prey;
    m.hunting = !!(prey && !prey.dead && !prey.tame && !prey.ridden && !prey.protected && !m.tame && !m.sated && !m.angry
      && !(prey === P && playerByFire) && Math.hypot(prey.x-m.x, prey.z-m.z) < 22 * U);
    if (m.hunting) {
      m.tx = prey.x; m.tz = prey.z; m.wait = 0;
      // (December 21) A hunter creeps up on an animal, low and slow, and only charges from close by; it gives up a chase
      // that goes on too long. The prey runs once the charge begins.
      const pd = Math.hypot(prey.x - m.x, prey.z - m.z);
      m.creep = prey !== P && pd > 8 * U && !(m.chaseT > 0);
      if (!m.creep) m.chaseT = (m.chaseT || 0) + dt;
      if (m.chaseT > 14) { m.hunting = false; m.prey = null; m.sated = 25; m.chaseT = 0; m.creep = false; if (dP < 30 * U) message(`The ${sp0.name.toLowerCase()} gave up the chase, out of breath.`); }
      else if (prey !== P && !m.creep) { prey.escapeFrom = m; prey.escapeTime = 2; }
      if (Math.hypot(prey.x-m.x, prey.z-m.z) < 1.5 * U && Math.abs(prey.y-m.y) < 1.8 * U
          && m.huntCooldown === 0 && clearHuntPath(m, prey, (x,y,z) => world.solid(x,y,z))) {
        m.huntCooldown = 1.8;
        if (prey === P) { hurt(sp0.bite || 1, m); m.sated = 12; }
        else {
          prey.hp -= sp0.bite || 2;
          if (prey.hp <= 0) {
            prey.dead = true;
            entityGroup.remove(prey.g);
            m.sated = 80; m.hunting = false; m.prey = null;
            if (dP < 30 * U) message(`A ${sp0.name} caught a ${mobName(prey)}.`);
          }
        }
      }
    }
    m.escapeTime = Math.max(0, (m.escapeTime || 0) - dt);
    if (!m.escapeTime || m.escapeFrom?.dead || m.escapeFrom?.sated) m.escapeFrom = null;
    if (m.escapeFrom) {
      const dx = m.x-m.escapeFrom.x, dz = m.z-m.escapeFrom.z, length = Math.hypot(dx,dz);
      m.tx = m.x + (length > 0.01 ? dx/length : 1)*8;
      m.tz = m.z + (length > 0.01 ? dz/length : 0)*8;
      m.wait = 0;
    }
    // The first time you come near something you could ride, say so — otherwise you'd never know.
    if (RIDE[m.kind] && !m.tame && !P.ride && dP < 7 * U && !G.talked.has('_ridehint')) {
      G.talked.add('_ridehint');
      message(`You could ride that ${mobName(m)}! Hold an apple, some wheat or a loaf of bread and press X to make friends with it.`);
    }
    // How each animal reacts to you. A frightened turtle heads for the sea, and a parrot takes off if you come close.
    if (sp0.temper === 'sea' && !m.inSea && !m.toSea && dP < 5 * U && !m.tame && !coaxing) goToSea(m);
    if (sp0.temper === 'fly' && !m.fly && dP < 3.5 * U && !P.water && !m.tame && !coaxing) takeOff(m);
    if (m.fly) { flyMob(m, dt); continue; }
    if (m.angry > 0) {
      // Fighting back: it chases you and bites (twice at most), then gives up and slinks off.
      m.angry -= dt; m.biteT = Math.max(0, (m.biteT || 0) - dt);
      m.tx = P.x; m.tz = P.z; m.wait = 0;
      const reach = (sp0.size[2] * 0.5 + 0.7) * U;
      if (dP < reach && m.biteT <= 0 && !ABILITY[m.kind]?.butts && Math.abs(P.y - m.y) < 1.8 * U && clearHuntPath(m, P, (x,y,z) => world.solid(x,y,z))) { m.biteT = 1.4; m.bites = (m.bites || 0) + 1; hurt(sp0.bite || 1, m); }
      if (dP > 26 * U || m.bites >= 2 || G.health <= 0) { m.angry = 0; m.flee = 4; }
    } else if (m.flee > 0 && !m.escapeFrom) { m.flee -= dt; const ax = m.x - P.x, az = m.z - P.z, l = Math.hypot(ax, az) || 1; m.tx = m.x + ax / l * 4 * U; m.tz = m.z + az / l * 4 * U; m.wait = 0; }
    // Shy animals notice you: a deer, a gazelle or an ibex bolts when you come close (unless you hold out something it
    // likes), and the rest of its herd goes with it. A horse or a llama just walks off a little way.
    if (sp0.temper === 'flee' && !m.tame && !coaxing && !(m.flee > 0) && !m.escapeFrom) {
      const jumpy = SHY[m.kind] || 4.5, rushing = Math.hypot(P.vx || 0, P.vz || 0) > 4.5;
      if (dP < jumpy * (rushing ? 1.6 : 1)) { m.flee = SHY[m.kind] ? 2.5 + Math.random() * 1.5 : 1.2; m.calmRun = !SHY[m.kind]; }
    }
    if (m.flee > 0 && !m.alarmed && !m.tame) {
      m.alarmed = true;
      for (const o of mobs) if (o !== m && o.kind === m.kind && !o.tame && !o.dead && !(o.flee > 0) && !o.angry && Math.hypot(o.x - m.x, o.z - m.z) < 14 * U) { o.flee = m.flee * (0.7 + Math.random() * 0.3); o.alarmed = true; o.calmRun = m.calmRun; }
    }
    if (!(m.flee > 0)) { m.alarmed = false; m.calmRun = false; }
    let moving = false;
    const dx = m.tx - m.x, dz = m.tz - m.z, dist = Math.hypot(dx, dz);
    if (m.rush > 0) m.rush -= dt;
    if (!m.hunting) { m.creep = false; m.chaseT = Math.max(0, (m.chaseT || 0) - dt * 2); m.sprintT = 0; }
    const fast = !m.calmRun && !m.creep && (m.angry > 0 || m.flee > 0 || m.toSea || m.hunting || m.escapeFrom || m.rush > 0);
    if (m.wait > 0) { m.wait -= dt; m.v = Math.max(0, m.v - dt * 6 * U); }
    else if (dist < 0.25) {
      m.v = Math.max(0, m.v - dt * 6 * U);
      if (m.toSea && m.toSea.n > 0) { m.toSea.n--; m.tx = m.x + m.toSea.dx * 3 * U; m.tz = m.z + m.toSea.dz * 3 * U; }   // keep swimming out a little
      else {
        if (m.toSea) { m.toSea = null; m.home = [m.x, m.z]; }
        const habit = HABIT[m.kind], grazer = habit === 'graze' || habit === 'peck' || habit === 'root';
        m.wait = grazer ? 0.5 + Math.random() * 2.5 : 1 + Math.random() * 4;
        // Herds keep together: a grazer wanders towards the middle of its herd as often as not, a few steps at a time.
        let hx = m.home[0], hz = m.home[1];
        if (!isKept(m) && !m.tame) {
          let n = 0, sx = 0, sz = 0;
          for (const o of mobs) if (o !== m && o.kind === m.kind && !o.dead && Math.abs(o.x - m.x) < 18 * U && Math.abs(o.z - m.z) < 18 * U) { sx += o.x; sz += o.z; n++; }
          if (n) { hx = hx * 0.4 + (sx / n) * 0.6; hz = hz * 0.4 + (sz / n) * 0.6; m.home = [m.home[0] * 0.9 + hx * 0.1, m.home[1] * 0.9 + hz * 0.1]; }
        }
        // Mostly short steps onward the way it was facing, sometimes a longer wander.
        const far = Math.random() < (grazer ? 0.25 : 0.5);
        for (let k = 0; k < 6; k++) {
          const a = far ? Math.random() * Math.PI * 2 : m.hd + (Math.random() - 0.5) * 2.2, r = (far ? 2 + Math.random() * 6 : 1 + Math.random() * 2.2) * U;
          const ox = far ? hx : m.x, oz = far ? hz : m.z, tx = ox + Math.sin(a) * r, tz = oz + Math.cos(a) * r;
          // A turtle in the sea stays in the sea; everyone else stays on land.
          if (m.inSea ? world.hasWater(Math.floor(tx), Math.floor(tz)) : true) { m.tx = tx; m.tz = tz; break; }
        }
      }
    } else {
      // Speed up and slow down gently, and turn in a curve rather than spinning on the spot.
      const top = (fast ? (sp0.fast ?? sp0.speed * 1.9) * 1.15 : m.creep ? sp0.speed * 0.7 : sp0.speed * (m.calmRun ? 1.9 : 1.25)) * U;
      if (m.kind === 'cheetah' && m.hunting && !m.creep) { m.sprintT = (m.sprintT || 0) + dt; }   // (a cheetah's sprint: blinding, but only for a few seconds)
      const topX = m.kind === 'cheetah' && m.hunting && !m.creep && m.sprintT < 6 ? top * 1.7 : top;
      const want = Math.min(topX, dist * (fast ? 3 : 1.6) + 0.35 * U);
      m.v += Math.max(-dt * 7 * U, Math.min(dt * (fast ? 9 : 2.6) * U, want - m.v));
      const goal = Math.atan2(dx, dz), diff = Math.atan2(Math.sin(goal - m.hd), Math.cos(goal - m.hd)), rate = (fast ? 6 : 2.6) * dt;
      m.hd += Math.max(-rate, Math.min(rate, diff));
      const step = m.v * dt * Math.max(0.12, Math.cos(Math.min(Math.abs(diff), 1.5)));
      const nx = m.x + Math.sin(m.hd) * Math.min(step, dist), nz = m.z + Math.cos(m.hd) * Math.min(step, dist);
      // (December 22) Animals hop up a step a block high, as the player does; climbers (goats, ibex, snow leopards…) and
      // a fleeing deer or gazelle can manage two. Before, anything higher than half a block stopped them dead.
      const up = climbOf(m, sp0);
      const g = footGround(nx, nz, mobR(sp0), Math.floor(m.y + up + 0.05), m.kind);
      const wet = world.hasWater(Math.floor(nx), Math.floor(nz)) && g < WL;
      if (g > m.y + 0.55 * U && g <= m.y + up + 0.05 && !wet) m.hop = { t: 0, dur: 0.28 + (g - m.y) * 0.08 };
      if ((sp0.swims || !wet) && g <= m.y + up + 0.05 && (g > m.y - 3.5 * U || wet)
          && roomFor(nx, nz, Math.max(g, wet ? WL - 1 : g), mobR(sp0), mobH(sp0))) {
        m.x = nx; m.z = nz; moving = step > 1e-4;
        m.spd = step / Math.max(dt, 1e-3);
      } else {
        // Blocked: stop, and pick somewhere else (fleeing animals swerve).
        m.v = 0; m.spd = 0;
        if (m.flee > 0 || m.escapeFrom) { const a = m.hd + (Math.random() < 0.5 ? 1.6 : -1.6); m.tx = m.x + Math.sin(a) * 5 * U; m.tz = m.z + Math.cos(a) * 5 * U; }
        else { m.tx = m.x; m.tz = m.z; }
        if (m.angry > 0) m.angry = Math.min(m.angry, 0.5);
      }
      m.g.rotation.y = m.hd;
    }
    if (!moving) m.spd = Math.max(0, m.spd - dt * 8);
    const g = footGround(m.x, m.z, mobR(sp0), Math.floor(m.y + climbOf(m, sp0) + 0.05), m.kind, true);
    m.inSea = sp0.swims && world.hasWater(Math.floor(m.x), Math.floor(m.z)) && g < WL;
    const floor = m.inSea ? WL - 0.62 * U + Math.sin(performance.now() / 700 + m.x) * 0.04 * U : g;   // swimmers float with their backs out of the water
    m.y = m.y < floor ? Math.min(floor, m.y + dt * (m.hop ? 9 : 6) * U) : Math.max(floor, m.y - dt * 10 * U);
    const lie = habits(m, sp0, dt, moving);
    animateBody(m, sp0, dt, lie, dP);
    lifeTouches(m, sp0, dt);
    doTrick(m, sp0, dt, dP, lie);
    abilityTick(m, sp0, dt, dP);
    if (m.young) { m.age += dt; const k = Math.min(m.age / 300, 1); m.g.scale.setScalar((0.55 + 0.45 * k) * U * (m.sz || 1)); if (k >= 1) m.young = false; }
  }
  for (let i = mobs.length-1; i >= 0; i--) if (mobs[i].dead && !mobs[i].g.parent) mobs.splice(i,1);
}
// How close you can come before a shy animal bolts (metres). Anything else that runs from danger just walks away.
const SHY = { deer: 9, gazelle: 10, ibex: 8, mouflon: 8, bezoar: 8, junglefowl: 5, guanaco: 9, wildCamel: 6, ostrich: 9, cheetah: 8, fox: 7, jackal: 7, peacock: 5, coati: 5, monkey: 6, gibbon: 6, iguana: 4, tapir: 5, redPanda: 5 };
// The order an animal's feet come down in, as a fraction of a stride, for legs in the order animals.js builds them
// (left hind, right hind, left fore, right fore): a four-beat walk, a trot in diagonal pairs, and a gallop.
const GAIT = { walk: [0, 0.5, 0.25, 0.75], trot: [0, 0.5, 0.5, 0], gallop: [0.55, 0.68, 0, 0.12] };
/// Legs, body, head and tail: everything an animal does with itself as it moves (or stands about).
function animateBody(m, sp0, dt, lie, dP) {
  const t = performance.now() / 1000, legs = m.legs, two = legs.length === 2;
  const size = sp0.size ? sp0.size[1] : 0.7, stride = Math.max(0.35, (m.legH || 0.4) * 2.2) * U;
  const pace = m.spd / U, run = pace > (sp0.speed || 1.2) * 1.7, trot = !run && pace > (sp0.speed || 1.2) * 1.15;
  m.phase += (pace * dt / stride) * Math.PI * 2 * (two ? 1.4 : 1);
  const gait = two ? [0, 0.5] : run ? GAIT.gallop : trot ? GAIT.trot : GAIT.walk;
  const amp = pace < 0.05 ? 0 : two ? Math.min(0.9, 0.3 + pace * 0.15) : run ? 0.95 : trot ? 0.65 : Math.min(0.5, 0.2 + pace * 0.25);
  const k = Math.min(dt * 12, 1);
  if (lie) legs.forEach((l, i) => { l.rotation.x += ((i < 2 ? 1.25 : -1.35) * lie - l.rotation.x) * Math.min(dt * 4, 1); });
  else legs.forEach((l, i) => {
    const off = gait[i % gait.length] * Math.PI * 2, want = Math.sin(m.phase + off) * amp;
    l.rotation.x += (want - l.rotation.x) * k;
  });
  // The body rises and falls with each stride, rocks fore and aft at the gallop, and breathes when standing.
  const bob = pace < 0.05 ? 0 : run ? Math.abs(Math.sin(m.phase)) * 0.07 * size : Math.abs(Math.sin(m.phase * 2)) * 0.018 * size;
  const rock = run ? Math.sin(m.phase + 0.6) * 0.07 : 0;
  m.rock = (m.rock || 0) + (rock - (m.rock || 0)) * k;
  if (m.body && m.head) m.body.rotation.x = m.rock;   // (habits tilts a headless body down to eat instead)
  if (m.body) m.body.scale.y = 1 + (pace < 0.05 ? Math.sin(t * (lie ? 1.4 : 2.2) + m.seed) * 0.012 : 0);
  if (m.wings && !m.fly) m.wings.forEach((w, i) => { w.rotation.z = (i ? -1 : 1) * (Math.sin(t / 0.9 + m.seed) > 0.97 ? 0.6 : run ? 0.35 : 0.05); });
  // The head: looks about, keeps an eye on you when you're near, nods as a bird walks.
  if (m.head) {
    const calm = !(m.flee > 0 || m.angry > 0 || m.hunting || m.escapeFrom);
    m.lookT = (m.lookT ?? 0) - dt;
    if (m.lookT <= 0) { m.lookT = 1.5 + Math.random() * 4; m.look = Math.random() < 0.4 ? 0 : (Math.random() - 0.5) * 1.4; }
    let yaw = m.eating ? 0 : m.look || 0;
    if (calm && dP < 12 * U && !m.eating) { const a = Math.atan2(P.x - m.x, P.z - m.z) - m.hd; yaw = Math.max(-1, Math.min(1, Math.atan2(Math.sin(a), Math.cos(a)))); }
    if (!calm || pace > 0.5) yaw *= 0.2;
    m.head.rotation.y += (yaw - m.head.rotation.y) * Math.min(dt * 3, 1);
    if (two && pace > 0.05 && !m.eating) m.head.position.z += ((m.headZ ??= m.head.position.z) + Math.sin(m.phase * 2) * 0.03 - m.head.position.z) * k;
    if (run && !m.eating) m.head.rotation.x += (Math.sin(m.phase + 1) * 0.12 - m.head.rotation.x) * k;   // the neck reaches with each stride
  }
  // The tail: streams out behind at a run, swishes at the flies, flicks now and then.
  if (m.tail) {
    m.flickT = (m.flickT ?? Math.random() * 6) - dt;
    if (m.flickT <= 0) m.flickT = 2 + Math.random() * 7;
    const flick = m.flickT < 0.5 ? Math.sin(m.flickT * 25) * 0.6 : 0;
    const wantY = run ? Math.sin(m.phase * 0.5) * 0.08 : Math.sin(t * 1.3 + m.seed) * 0.25 + flick;
    const wantX = run ? -0.55 : m.angry > 0 || m.hunting ? -0.3 : lie ? 0.25 : 0.1 + Math.sin(t * 0.7 + m.seed) * 0.05;
    m.tail.rotation.y += (wantY - m.tail.rotation.y) * Math.min(dt * 8, 1);
    m.tail.rotation.x += (wantX - m.tail.rotation.x) * Math.min(dt * 5, 1);
  }
  m.g.position.set(m.x, m.y + bob * U - (m.lieK || 0) * size * 0.42 * U, m.z);
}
// ---------- each animal's own trick (December 2026) ----------
// Every kind of animal has one thing it does that no other does: a horse rears, a wolf howls at night, a peacock fans
// its tail when you come near, an armadillo rolls into a ball and sheds a scute, a monkey snatches your food. Each
// trick has a pose (how its body moves while it lasts), what starts it, and what happens (a call, a drop, a message).
// The first time you see one, a line tells you about it.
const night = () => { const h = (G.clock % 1440) / 60; return h < 5 || h > 20; };
const morning = () => { const h = (G.clock % 1440) / 60; return h > 5 && h < 9; };
const sizeOf = (sp0) => (sp0.size ? sp0.size[1] : 0.7) * U;
/// Tip an animal back onto its hind feet (they stay where they are on the ground).
function onHindLegs(m, a) {
  const L = (SPECIES[m.kind].size?.[2] || 1) * U * 0.42, dz = -L * Math.cos(a) + L, dy = -L * Math.sin(a);
  m.g.rotation.x = a;
  m.g.position.x -= Math.sin(m.hd) * dz; m.g.position.z -= Math.cos(m.hd) * dz; m.g.position.y += dy;
}
const POSE = {
  rear: (m, k, t) => { onHindLegs(m, -0.6 * k); m.legs.slice(2).forEach((l) => { l.rotation.x = -1.1 * k + Math.sin(t * 14) * 0.35 * k; }); },
  stand: (m, k) => { onHindLegs(m, -1.15 * k); m.legs.slice(2).forEach((l) => { l.rotation.x = -0.6 * k; }); },
  hop: (m, k, t) => { m.g.position.y += Math.abs(Math.sin(t * Math.PI * 2.2)) * sizeOf(SPECIES[m.kind]) * 0.9 * k; m.legs.forEach((l) => { l.rotation.x *= 1 - k; }); },
  ball: (m, k) => { if (m.body) m.body.scale.set(1, 1 - 0.25 * k, 1 - 0.45 * k); for (const p of [m.head, m.tail, ...m.legs]) if (p) p.scale.setScalar(Math.max(0.01, 1 - k)); m.g.position.y -= k * 0.06 * U; },
  headUp: (m, k) => { if (m.head) m.head.rotation.x = -0.95 * k; },
  headDown: (m, k) => { if (m.head) m.head.rotation.x = 1.0 * k; },
  peck: (m, k, t) => { if (m.head) m.head.rotation.x = (0.6 + Math.sin(t * 16) * 0.5) * k; },
  bob: (m, k, t) => { if (m.head) m.head.rotation.x = Math.sin(t * 12) * 0.5 * k; m.g.position.y += Math.abs(Math.sin(t * 6)) * 0.05 * U * k; },
  tailUp: (m, k) => { if (m.tail) m.tail.rotation.x = -1.35 * k; },
  fan: (m, k) => { if (m.tail) { m.tail.rotation.x = -1.45 * k; m.tail.scale.set(1 + 2.4 * k, 1 + 1.5 * k, 1); } },
  oneLeg: (m, k) => { if (m.legs[1]) m.legs[1].rotation.x = 1.7 * k; },
  hood: (m, k) => { if (m.head) { m.head.scale.x = 1 + 0.9 * k; m.head.rotation.x = -0.3 * k; } m.g.position.y += 0.1 * U * k; },
  shake: (m, k, t) => { m.g.rotation.z = Math.sin(t * 38) * 0.16 * k; },
  roll: (m, k) => { m.g.rotation.z = 1.5 * k; },
  spin: (m, k, t) => { m.g.rotation.y = m.hd + t * 5 * k; m.g.position.y += Math.abs(Math.sin(t * 5)) * 0.25 * U * k; m.wings.forEach((w, i) => { w.rotation.z = (i ? -1 : 1) * (0.9 + Math.sin(t * 9) * 0.3) * k; }); },
  wingsOut: (m, k, t) => { m.wings.forEach((w, i) => { w.rotation.z = (i ? -1 : 1) * (1.0 + Math.sin(t * 8) * 0.25) * k; }); if (m.head) m.head.rotation.x = -0.5 * k; },
  crouch: (m, k) => { m.g.position.y -= sizeOf(SPECIES[m.kind]) * 0.18 * k; if (m.head) m.head.rotation.x = 0.25 * k; if (m.tail) m.tail.rotation.y = Math.sin(performance.now() / 120) * 0.3 * k; },
  yawn: (m, k) => { if (m.head) m.head.rotation.x = -0.75 * k; },
  kneel: (m, k) => { m.g.position.y -= sizeOf(SPECIES[m.kind]) * 0.42 * k; m.legs.forEach((l, i) => { l.rotation.x = (i < 2 ? 1.4 : -1.4) * k; }); },
  upend: (m, k) => { m.g.rotation.x = 1.3 * k; if (m.tail) m.tail.rotation.x = -0.6 * k; },
  pounce: (m, k, t, tr) => { const p = Math.min(1, t / tr.dur); m.g.position.y += Math.sin(Math.PI * p) * sizeOf(SPECIES[m.kind]) * 1.6; m.g.rotation.x = (p - 0.5) * 1.4; },
  stamp: (m, k, t) => { if (m.legs[2]) m.legs[2].rotation.x = -Math.abs(Math.sin(t * 7)) * 0.9 * k; if (m.tail) m.tail.rotation.x = -1.3 * k; },
  paw: (m, k, t) => { if (m.legs[3]) m.legs[3].rotation.x = Math.sin(t * 9) * 0.8 * k; if (m.head) m.head.rotation.x = 0.4 * k; },
  tailWrap: (m, k) => { if (m.tail) m.tail.rotation.y = 1.5 * k; },
  sneeze: (m, k, t, tr) => { const p = t / tr.dur; if (m.head) m.head.rotation.x = p < 0.7 ? -0.5 * (p / 0.7) : 0.6; m.g.position.y += p > 0.7 && p < 0.85 ? 0.15 * U : 0; },
  toss: (m, k, t) => { if (m.head) m.head.rotation.x = -Math.abs(Math.sin(t * 6)) * 0.9 * k; },
  strike: (m, k, t) => { if (m.tail) m.tail.rotation.x = -0.6 * k - Math.max(0, Math.sin(t * 5)) * 0.6 * k; if (m.head) m.head.rotation.x = -0.2 * k; },
};
// [pose, seconds it lasts, how often (seconds, roughly), when (optional), what happens, the first-time line, call]
// call: [start pitch, end pitch, seconds, waveform]
const TRICKS = {
  horse: { pose: 'rear', dur: 1.6, every: 40, near: 16, call: [520, 300, 0.7, 'sawtooth'], line: 'The horse rears up on its back legs and neighs! Horses rear when they are excited or startled.' },
  llama: { pose: 'headUp', dur: 1, every: 18, when: (m, dP) => dP < 5, act: (m) => { spit(m); }, line: 'Ptoo! The llama spat at you! Llamas spit when they are annoyed — usually at other llamas.' },
  camel: { pose: 'kneel', dur: 9, every: 70, call: [140, 90, 0.8, 'sawtooth'], line: 'The camel folds its legs and kneels down to rest. Camels kneel so people can climb on and load them.' },
  cow: { pose: 'headUp', dur: 1.4, every: 35, call: [180, 140, 1.3, 'sawtooth'], line: 'Moooo! Cows call to each other, and every cow has its own voice.' },
  sheep: { pose: 'hop', dur: 1.2, every: 30, when: (m) => m.young, call: [520, 480, 0.4, 'square'], line: 'The lamb skips and bounces! Young lambs leap about when they are happy.' },
  pig: { pose: 'headDown', dur: 3, every: 45, act: (m) => { dirt(m); if (Math.random() < 0.35) dropItem('mushroom', 1, m.x, m.y + 0.3, m.z, 0.5); }, call: [240, 200, 0.3, 'square'], line: 'The pig snuffles in the earth with its snout — and sometimes digs up a mushroom!' },
  chicken: { pose: 'peck', dur: 1.5, every: 90, act: (m) => layEgg(m, 0.5), call: [700, 900, 0.25, 'square'], line: 'Bok bok bok! The chicken laid an egg.' },
  duck: { pose: 'upend', dur: 2.5, every: 30, call: [420, 380, 0.25, 'sawtooth'], line: 'The duck tips up, tail in the air, to reach plants under the water. That is called dabbling.' },
  junglefowl: { pose: 'headUp', dur: 1.6, every: 60, when: () => morning(), act: (m) => layEgg(m, 0.4), call: [500, 900, 0.9, 'sawtooth'], line: 'Cock-a-doodle-doo! The junglefowl crows at dawn — the first people to tame it used it as an alarm clock.' },
  bezoar: { pose: 'pounce', dur: 0.9, every: 25, call: [600, 520, 0.5, 'sawtooth'], line: 'The wild goat leaps up the rocks. Wild goats can climb almost straight up a cliff.' },
  wildCamel: { pose: 'kneel', dur: 9, every: 70, call: [140, 90, 0.8, 'sawtooth'], line: 'The wild camel folds its legs and kneels down to rest, its humps full of fat for the hard times.' },
  guanaco: { pose: 'headUp', dur: 1, every: 18, when: (m, dP) => dP < 5, act: (m) => { spit(m); }, line: 'Ptoo! The guanaco spat at you — just like the llamas that were tamed from it.' },
  goat: { pose: 'pounce', dur: 0.9, every: 25, call: [600, 520, 0.5, 'sawtooth'], line: 'The goat leaps high into the air! Goats can jump on to rocks taller than themselves.' },
  deer: { pose: 'stamp', dur: 1.5, every: 30, when: (m, dP) => dP < 18, line: 'The deer stamps its foot and lifts its white tail: a warning to the rest of the herd that danger is near.' },
  gazelle: { pose: 'hop', dur: 1.6, every: 28, line: 'The gazelle bounces straight up on stiff legs! It is called stotting: it shows a lion it is far too quick to be worth chasing.' },
  ibex: { pose: 'pounce', dur: 1, every: 30, line: 'The ibex springs up the rocks. Ibex can climb cliffs so steep that almost nothing can follow them.' },
  mouflon: { pose: 'rear', dur: 1.2, every: 40, act: (m) => setTimeout(() => sound.play('hit'), 900), line: 'Crack! Mouflon rams rear up and crash their curled horns together to decide who is strongest.' },
  aurochs: { pose: 'paw', dur: 2, every: 35, when: (m, dP) => dP < 14, act: (m) => dirt(m), call: [110, 80, 0.8, 'sawtooth'], line: 'The aurochs paws the ground and snorts. That means: keep away!' },
  yak: { pose: 'shake', dur: 1.2, every: 40, act: (m) => dirt(m), line: 'The yak shakes its long shaggy coat. Its hair is so thick that snow sits on its back without melting.' },
  waterBuffalo: { pose: 'kneel', dur: 8, every: 60, act: (m) => dirt(m), line: 'The water buffalo lies down to wallow. Mud keeps it cool and keeps the flies off.' },
  rhino: { pose: 'paw', dur: 0.8, every: 45, when: (m, dP) => dP < 12, act: (m) => { const a = Math.atan2(P.x - m.x, P.z - m.z); m.tx = P.x - Math.sin(a) * 4; m.tz = P.z - Math.cos(a) * 4; m.wait = 0; m.rush = 1.6; }, call: [120, 90, 0.5, 'sawtooth'], line: 'The rhino charges — and stops short! Rhinos make mock charges to scare you off. Better step back.' },
  elephant: { pose: 'headUp', dur: 2, every: 40, act: (m) => spray(m), call: [300, 620, 1.1, 'sawtooth'], line: 'The elephant lifts its trunk and trumpets, and sprays water over its back to keep cool.' },
  hippo: { pose: 'yawn', dur: 2.5, every: 40, line: 'The hippo opens its huge mouth wide. It is not tired: a hippo "yawns" to show off its tusks.' },
  tapir: { pose: 'headUp', dur: 1.2, every: 40, call: [1400, 1800, 0.4, 'sine'], line: 'Wheeee! Tapirs whistle to talk to each other through the thick jungle.' },
  boar: { pose: 'roll', dur: 2.5, every: 60, act: (m) => dirt(m), line: 'The boar rolls in the mud. A coat of mud keeps it cool and keeps off insects.' },
  crocodile: { pose: 'yawn', dur: 8, every: 50, line: 'The crocodile lies with its mouth wide open. Crocodiles do this to cool down, because they cannot sweat.' },
  lion: { pose: 'headUp', dur: 2, every: 45, act: (m) => { m.g.rotation.z = 0; }, call: [160, 70, 1.6, 'sawtooth'], line: 'ROAR! A lion\'s roar can be heard 8 kilometres away. It tells other lions: this land is mine.' },
  tiger: { pose: 'crouch', dur: 6, every: 30, when: (m, dP) => dP > 7 && dP < 18, line: 'The tiger crouches low, creeping forward with its tail twitching. Tigers stalk their prey before they pounce.' },
  jaguar: { pose: 'crouch', dur: 3, every: 40, act: (m) => toWater(m), line: 'Jaguars love water! They swim well, and catch fish, turtles and even caimans in the rivers.' },
  leopard: { pose: 'pounce', dur: 1.1, every: 35, line: 'The leopard springs! Leopards are strong enough to carry their food up into the trees.' },
  snowLeopard: { pose: 'tailWrap', dur: 8, every: 40, line: 'The snow leopard wraps its long furry tail round itself like a scarf to keep warm.' },
  cheetah: { pose: 'crouch', dur: 0.6, every: 35, act: (m) => { m.tx = m.x + Math.sin(m.hd) * 40; m.tz = m.z + Math.cos(m.hd) * 40; m.wait = 0; m.rush = 2.5; }, line: 'Whoosh! The cheetah sprints. It is the fastest animal on land — but it can only keep it up for a few seconds.' },
  lynx: { pose: 'pounce', dur: 0.9, every: 30, line: 'The lynx pounces on something in the grass. Its big furry paws work like snowshoes.' },
  wolf: { pose: 'headUp', dur: 3, every: 30, when: () => night(), act: (m) => { for (const o of mobs) if (o !== m && o.kind === 'wolf' && !o.dead && Math.hypot(o.x - m.x, o.z - m.z) < 30) startTrick(o, true); }, call: [380, 620, 2.2, 'sine'], line: 'Awoooo! Wolves howl at night to call their pack together — and the whole pack joins in.' },
  hyena: { pose: 'bob', dur: 1.5, every: 30, when: () => night(), call: [900, 500, 0.6, 'square'], line: 'Hee-hee-hee! The hyena\'s "laugh" is how it tells the others it is excited, or nervous.' },
  jackal: { pose: 'headUp', dur: 1.5, every: 40, when: () => night() || morning(), call: [700, 1100, 0.8, 'sine'], line: 'Yip yip yip! Jackals call out at dusk and dawn. Egyptians linked them with Anubis, god of the tombs.' },
  fox: { pose: 'pounce', dur: 1, every: 25, line: 'The fox leaps up high and dives nose-first! Foxes pounce like this to catch mice hiding under the grass or snow.' },
  bear: { pose: 'stand', dur: 2.2, every: 40, when: (m, dP) => dP < 16, call: [130, 90, 1, 'sawtooth'], line: 'The bear stands up on its back legs to get a better look (and smell) of you.' },
  panda: { pose: 'sneeze', dur: 1.4, every: 50, act: (m) => setTimeout(() => sound.play('call', [900, 300, 0.25, 'square']), 900), line: 'Achoo! The panda sneezed.' },
  redPanda: { pose: 'stand', dur: 2, every: 25, when: (m, dP) => dP < 9, line: 'The red panda stands up on its back legs with its paws out, to look bigger and scarier. (It isn\'t very scary.)' },
  coati: { pose: 'tailUp', dur: 6, every: 15, line: 'Coatis walk with their striped tails straight up in the air, so the group can see each other in the tall grass.' },
  armadillo: { pose: 'ball', dur: 5, every: 8, when: (m, dP) => dP < 4.5, act: (m) => { if (Math.random() < 0.25) dropItem('armadilloScute', 1, m.x, m.y + 0.2, m.z, 0.4); }, line: 'The armadillo rolls up into a ball of armour! Sometimes it sheds a scute — pick it up: six make a suit of armour.' },
  pangolin: { pose: 'ball', dur: 5, every: 8, when: (m, dP) => dP < 4.5, act: (m) => { if (Math.random() < 0.25) dropItem('pangolinScute', 1, m.x, m.y + 0.2, m.z, 0.4); }, line: 'The pangolin curls into a tight ball of scales that not even a lion can open. It dropped a scale!' },
  monkey: { pose: 'bob', dur: 1, every: 12, when: (m, dP) => dP < 3 && heldItem() && ITEM[heldItem().id].food, act: (m) => steal(m), call: [900, 1200, 0.3, 'square'], line: 'Hey! The macaque snatched your food and ran off! Temple monkeys are famous thieves.' },
  gibbon: { pose: 'hop', dur: 3, every: 40, when: () => morning(), call: [600, 1300, 1.2, 'sine'], line: 'Whoop whoop! Gibbon families sing together every morning, so loudly you can hear them a kilometre away.' },
  iguana: { pose: 'bob', dur: 2, every: 20, line: 'The iguana bobs its head up and down. That is how iguanas say "this is my spot".' },
  cobra: { pose: 'hood', dur: 4, every: 10, when: (m, dP) => dP < 6, call: [3000, 2000, 0.6, 'noise'], line: 'Hssss! The cobra rears up and spreads its hood. Back away slowly!' },
  scorpion: { pose: 'strike', dur: 2.5, every: 12, when: (m, dP) => dP < 5, line: 'The scorpion raises its stinging tail over its back. A warning!' },
  turtle: { pose: 'headDown', dur: 4, every: 120, when: (m) => !m.inSea, act: (m) => dirt(m, 4), line: 'The sea turtle digs a hole in the sand with its flippers to lay its eggs. The babies hatch in about two months and run for the sea.' },
  parrot: { pose: 'bob', dur: 1.6, every: 20, when: (m, dP) => dP < 10, act: (m) => mimic(m), line: null },
  toucan: { pose: 'toss', dur: 1.5, every: 30, line: 'The toucan tosses a berry up with its huge beak and catches it in its throat.' },
  peacock: { pose: 'fan', dur: 6, every: 25, when: (m, dP) => dP < 12, call: [800, 1200, 0.6, 'sawtooth'], line: 'The peacock spreads its tail into a great fan of eyes and shakes it, to show off!' },
  ostrich: { pose: 'headDown', dur: 3, every: 40, line: 'People say ostriches bury their heads in the sand, but they don\'t: they are turning their eggs in a nest dug in the ground.' },
  flamingo: { pose: 'oneLeg', dur: 12, every: 20, line: 'The flamingo stands on one leg. That keeps the other leg warm, tucked up under its feathers.' },
  ibis: { pose: 'peck', dur: 3, every: 20, line: 'The ibis probes the mud with its long curved beak, feeling for worms and snails.' },
  crane: { pose: 'spin', dur: 3, every: 35, act: (m) => { for (const o of mobs) if (o !== m && o.kind === 'crane' && !o.dead && Math.hypot(o.x - m.x, o.z - m.z) < 16) startTrick(o, true); }, call: [500, 700, 0.6, 'sawtooth'], line: 'The cranes are dancing! They bow, leap and spread their wings to each other.' },
  pelican: { pose: 'headDown', dur: 1.5, every: 30, line: 'The pelican scoops with its stretchy pouch. It can hold three times as much as its stomach!' },
  griffon: { pose: 'wingsOut', dur: 2, every: 30, call: [1200, 600, 0.9, 'sawtooth'], line: 'The griffon spreads its great eagle wings and screeches.' },
};
// ---------- every animal's special ability (December 22) ----------
// Tricks (above) are things to watch. These change what happens: armour that turns a blow, a sting or a spit back at
// you, a charge that knocks you flying, a pack that sticks together, a roar that clears the plain, a pounce, a nose for
// anything dropped, a panda's appetite for bamboo… Each is explained the first time you see it.
const abilityOnce = (m, line) => { if (line && Math.hypot(m.x - P.x, m.z - P.z) < 20 && !G.talked.has('ab:' + m.kind)) { G.talked.add('ab:' + m.kind); message(line); } };
const awayFrom = (m, d = 6) => { const a = Math.atan2(m.x - P.x, m.z - P.z); m.tx = m.x + Math.sin(a) * d * U; m.tz = m.z + Math.cos(a) * d * U; m.wait = 0; };
function knock(m, power, dmg, why) {
  const a = Math.atan2(P.x - m.x, P.z - m.z);
  if (dmg) hurt(dmg, m, why);
  P.vx = Math.sin(a) * power; P.vz = Math.cos(a) * power; P.vy = Math.max(P.vy || 0, power * 0.45); P.ground = false;
}
/// A splash over your eyes: ink, venom, spit or water, fading.
function splat(color, secs) {
  let el = $('splat');
  if (!el) { el = document.createElement('div'); el.id = 'splat'; el.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:40;opacity:0;transition:opacity 0.25s'; document.body.appendChild(el); }
  el.style.background = `radial-gradient(ellipse at 50% 55%, ${color}00 10%, ${color}cc 55%, ${color}f2 100%)`;
  el.style.opacity = '1'; clearTimeout(el._t); el._t = setTimeout(() => { el.style.transition = `opacity ${secs}s`; el.style.opacity = '0'; setTimeout(() => (el.style.transition = 'opacity 0.25s'), secs * 1000); }, 300);
}
/// A cloud: ink in the sea, dust, a spray of water. Soft balls that swell and fade.
const puffs = [];
function puff(x, y, z, color, n = 8, size = 0.5, life = 2.5) {
  for (let k = 0; k < n; k++) {
    const mesh = new THREE.Mesh(PUFF_GEO, new THREE.MeshLambertMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false }));
    mesh.position.set(x + (Math.random() - 0.5) * size, y + (Math.random() - 0.5) * size, z + (Math.random() - 0.5) * size);
    mesh.scale.setScalar(size * (0.5 + Math.random() * 0.5));
    scene.add(mesh); puffs.push({ mesh, t: 0, life: life * (0.7 + Math.random() * 0.6), grow: size * 1.6, v: [(Math.random() - 0.5) * 0.6, (Math.random() - 0.3) * 0.3, (Math.random() - 0.5) * 0.6] });
  }
}
const PUFF_GEO = new THREE.SphereGeometry(0.5, 8, 6);
function updatePuffs(dt) {
  for (let i = puffs.length - 1; i >= 0; i--) {
    const p = puffs[i]; p.t += dt;
    const k = p.t / p.life;
    p.mesh.scale.setScalar(p.mesh.scale.x + p.grow * dt / p.life);
    p.mesh.position.x += p.v[0] * dt; p.mesh.position.y += p.v[1] * dt; p.mesh.position.z += p.v[2] * dt;
    p.mesh.material.opacity = 0.85 * (1 - k);
    if (k >= 1) { scene.remove(p.mesh); p.mesh.material.dispose(); puffs.splice(i, 1); }
  }
}
/// Everything else that runs from danger runs from this one too.
function scareAll(m, r) { for (const o of mobs) if (o !== m && !o.dead && !o.tame && !WILD[o.kind]?.temper?.includes?.('fight') && Math.hypot(o.x - m.x, o.z - m.z) < r * U) { o.escapeFrom = m; o.escapeTime = 4; } }
const SCAVENGE_MEAT = /^raw(Beef|Pork|Mutton|Chicken|Meat|Fish|Venison)|^cooked/;
const FRUITS = /apple|berr|banana|mango|fig|date|grape|melon|pineapple|acai|cacao|orange|lemon|peach|plum|cherry/i;
/// Smelling out something dropped on the ground: a scavenger trots over and eats it.
function scavenge(m, test, line) {
  const d = drops.find((q) => test(q.id) && Math.hypot(q.x - m.x, q.z - m.z) < 14 * U);
  if (!d) return;
  if (Math.hypot(d.x - m.x, d.z - m.z) > 1.2 * U) { m.tx = d.x; m.tz = d.z; m.wait = 0; return; }
  scene.remove(d.mesh); drops.splice(drops.indexOf(d), 1); sound.play('eat'); abilityOnce(m, line);
}
/// A charge or a kick that lands: you're knocked back and lose hearts. (Only when it's angry with you.)
const butt = (power, dmg, line) => ({ butts: true, near: 1.7, every: 1.5, when: (m) => m.angry > 0, do: (m) => { knock(m, power, dmg, `the ${mobName(m)}`); m.bites = (m.bites || 0) + 1; abilityOnce(m, line); },
  struck: (m) => { if (!(m.angry > 0)) { m.angry = 6; m.biteT = 0.8; } } });   // (horns, hooves and claws: these turn on you when you hit them)
const pounce = (line) => ({ near: 7, every: 6, when: (m) => m.hunting && m.prey === P || m.angry > 0, do: (m) => { const a = Math.atan2(P.x - m.x, P.z - m.z); m.leap = { t: 0, dur: 0.55, fx: m.x, fz: m.z, tx: P.x - Math.sin(a) * 1.2 * U, tz: P.z - Math.cos(a) * 1.2 * U }; abilityOnce(m, line); } });
const CLIMB2 = new Set(['goat', 'bezoar', 'ibex', 'mouflon', 'snowLeopard', 'redPanda', 'leopard', 'lynx', 'yak']);
function climbOf(m, sp0) {
  if (m.ridden) return 1.05 * U;
  if (isKept(m) || m.tame) return 1.05 * U;   // (kept animals stay inside their fences)
  if (CLIMB2.has(m.kind) || ((m.kind === 'deer' || m.kind === 'gazelle' || m.kind === 'horse') && (m.flee > 0 || m.escapeFrom))) return 2.05 * U;
  return 1.05 * U;
}
const ABILITY = {
  // armour that turns a blow
  turtle: { hit: (m) => { abilityOnce(m, 'Clonk! The sea turtle pulled itself into its shell, and your blow bounced off.'); return true; } },
  armadillo: { hit: (m) => { if (!m.trick) startTrick(m, true); abilityOnce(m, 'The armadillo rolled into a ball of armour, and your blow just bounced off!'); return true; } },
  pangolin: { hit: (m) => { if (!m.trick) startTrick(m, true); abilityOnce(m, 'The pangolin curled up tight. Its scales are so hard that a blow bounces right off them.'); return true; } },
  iguana: { hit: (m) => { if (m.tailGone) return false; m.tailGone = true; if (m.tail) m.tail.visible = false; m.flee = 6; awayFrom(m, 10); abilityOnce(m, 'The iguana let go of its tail and escaped! Its tail will grow back. Many lizards can do this.'); return true; } },
  // stings and spits
  scorpion: { struck: (m) => { hurt(1, m, 'a scorpion sting'); splat('#3a7a20', 2.5); abilityOnce(m, 'Ouch! The scorpion stung you back. Its sting is in the tip of its tail.'); } },
  cobra: { near: 3.6, every: 8, do: (m) => { splat('#b8c050', 3); hurt(1, m, "a cobra's venom"); abilityOnce(m, 'The cobra spat venom at your eyes! Spitting cobras can hit a face two metres away. Keep your distance from a snake with its hood spread.'); } },
  llama: { near: 4.5, every: 14, when: (m) => m.angry > 0 || m.annoyed > 0, do: (m) => { spit(m); splat('#c8d0a0', 2); abilityOnce(m, 'Splat! The llama spat right in your face.'); } },
  guanaco: { near: 4.5, every: 14, when: (m) => m.angry > 0 || m.annoyed > 0, do: (m) => { spit(m); splat('#c8d0a0', 2); abilityOnce(m, 'Splat! The guanaco spat right in your face.'); } },
  camel: { noThirst: true, near: 4, every: 16, when: (m) => m.angry > 0, do: (m) => { spit(m); splat('#c8d0a0', 2); } },
  wildCamel: { noThirst: true },
  elephant: { near: 7, every: 30, when: (m) => !m.tame, do: (m) => { spray(m); setTimeout(() => { if (Math.hypot(m.x - P.x, m.z - P.z) < 7) { splat('#6aa0e0', 1.5); abilityOnce(m, 'Splash! The elephant sucked up water in its trunk and sprayed you with it.'); } }, 700); } },
  // charges, kicks and swipes (once it's angry with you)
  aurochs: butt(11, 2, 'The aurochs charged and tossed you with its horns! Aurochs were huge wild cattle, as tall as a man at the shoulder.'),
  rhino: butt(13, 3, 'The rhino charged and sent you flying! A rhino can run as fast as a horse.'),
  waterBuffalo: butt(10, 2, 'The water buffalo charged you with its great curved horns.'),
  yak: butt(9, 1, 'The yak butted you with its horns.'),
  mouflon: butt(8, 1, 'Bonk! The mouflon rammed you with its curled horns.'),
  bezoar: butt(8, 1, 'Bonk! The wild goat butted you.'),
  goat: butt(8, 1, 'Bonk! The goat butted you.'),
  ibex: butt(8, 1, 'Bonk! The ibex butted you with its long horns.'),
  boar: { ...butt(9, 2, 'The boar charged and slashed with its tusks!'), idle: { every: 50, do: (m) => { dirt(m); if (Math.random() < 0.3) dropItem('mushroom', 1, m.x, m.y + 0.3, m.z, 0.5); } } },
  ostrich: butt(12, 2, 'The ostrich kicked you! An ostrich kick is strong enough to hurt a lion.'),
  horse: butt(10, 1, 'The horse kicked out with its back legs!'),
  bear: { ...butt(8, 3, 'The bear swiped at you with its great clawed paw!'), idle: { every: 40, when: (m) => !!findDrink(m), do: (m) => { if (Math.random() < 0.4) { dropItem('rawFish', 1, m.x, m.y + 0.4, m.z, 0.5); abilityOnce(m, 'The bear scooped a fish out of the water with its paw!'); } } } },
  hippo: { ...butt(12, 3, 'The hippo charged out of the water at you! Hippos guard their part of the river fiercely.'), idle: { every: 2, when: (m) => P.water && Math.hypot(m.x - P.x, m.z - P.z) < 9 * U, do: (m) => { m.angry = 6; abilityOnce(m, 'Hippos are very protective of their water: get out, quick!'); } } },
  crocodile: { near: 3.4, every: 9, when: (m) => !m.tame, do: (m) => { const a = Math.atan2(P.x - m.x, P.z - m.z); m.leap = { t: 0, dur: 0.35, fx: m.x, fz: m.z, tx: P.x - Math.sin(a) * 0.9 * U, tz: P.z - Math.cos(a) * 0.9 * U }; setTimeout(() => { if (Math.hypot(m.x - P.x, m.z - P.z) < 2.2) hurt(2, m, 'a crocodile'); }, 350); abilityOnce(m, 'SNAP! The crocodile lunged out of nowhere. Crocodiles lie perfectly still, then strike faster than you can blink.'); } },
  // the hunters
  lion: { struck: (m) => scareAll(m, 25), idle: { every: 60, do: (m) => { sound.play('call', [160, 70, 1.6, 'sawtooth']); scareAll(m, 30); abilityOnce(m, 'ROAR! Every animal nearby ran for its life when the lion roared.'); } } },
  tiger: pounce('The tiger pounced! Tigers leap up to ten metres onto their prey.'),
  leopard: pounce('The leopard sprang at you from close by!'),
  snowLeopard: pounce('The snow leopard leapt! It can jump fifteen metres along a mountainside.'),
  jaguar: pounce('The jaguar pounced! Its bite is stronger than any other cat\'s for its size.'),
  lynx: pounce('The lynx pounced!'),
  wolf: { struck: (m) => { for (const o of mobs) if (o !== m && o.kind === 'wolf' && !o.dead && !o.tame && Math.hypot(o.x - m.x, o.z - m.z) < 30) o.angry = 8; abilityOnce(m, 'The whole wolf pack came for you! Wolves defend each other.'); } },
  hyena: { struck: (m) => { for (const o of mobs) if (o !== m && o.kind === 'hyena' && !o.dead && Math.hypot(o.x - m.x, o.z - m.z) < 30) o.angry = 8; }, idle: { every: 4, do: (m) => scavenge(m, (id) => (MEATS.includes(id) || SCAVENGE_MEAT.test(id)), 'The hyena sniffed out the meat you dropped and gobbled it up! Hyenas eat almost anything, even bones.') } },
  jackal: { idle: { every: 4, do: (m) => scavenge(m, (id) => (MEATS.includes(id) || SCAVENGE_MEAT.test(id)), 'A jackal ran off with the meat you dropped!') } },
  fox: { idle: { every: 5, do: (m) => scavenge(m, (id) => (MEATS.includes(id) || SCAVENGE_MEAT.test(id)) || /egg/i.test(id), 'The fox snatched what you dropped and ran!') } },
  coati: { idle: { every: 5, do: (m) => scavenge(m, (id) => FRUITS.test(id), 'The coati found the fruit you dropped and ate it. Coatis have a wonderful sense of smell.') } },
  toucan: { idle: { every: 5, do: (m) => scavenge(m, (id) => FRUITS.test(id), 'The toucan swooped down and swallowed your fruit whole!') } },
  // plant eaters
  panda: { idle: { every: 20, do: (m) => { for (let r = 1; r <= 3; r++) for (const [dx, dz] of [[r, 0], [-r, 0], [0, r], [0, -r]]) { const x = Math.floor(m.x) + dx, z = Math.floor(m.z) + dz; for (let y = Math.floor(m.y) + 6; y >= Math.floor(m.y); y--) { const b = world.get(x, y, z); if ((b === 137 || b === B2.bambooSprig) && !G.edits.has(world.idx(x, y, z))) { setBlock(x, y, z, 0); m.hd = Math.atan2(x + 0.5 - m.x, z + 0.5 - m.z); sound.play('eat'); abilityOnce(m, 'Crunch! The panda ate a bamboo cane. A panda eats bamboo for about twelve hours every day.'); return; } } } } } },
  tapir: { struck: (m) => { if (toWater(m)) abilityOnce(m, 'The tapir ran into the water to hide. Tapirs swim well, and use their snouts like snorkels.'); } },
  duck: { struck: (m) => { m.flee = 4; abilityOnce(m, 'The duck flapped off, quacking!'); } },
  peacock: { idle: { every: 3, when: (m) => mobs.some((o) => o.hunting && Math.hypot(o.x - m.x, o.z - m.z) < 25), do: (m) => { sound.play('call', [800, 1200, 0.6, 'sawtooth']); scareAll(m, 25); abilityOnce(m, 'The peacock screamed a warning: a hunter is near! Other animals listen for the peacock\'s alarm.'); m.idleNext = 25; } } },
  pelican: { idle: { every: 45, when: (m) => !!findDrink(m), do: (m) => { if (Math.random() < 0.3) { dropItem('rawFish', 1, m.x, m.y + 0.5, m.z, 0.5); abilityOnce(m, 'The pelican scooped up a fish in its pouch, and dropped one!'); } } } },
  monkey: { struck: (m) => { for (const o of mobs) if (o.kind === 'monkey' && !o.dead && Math.hypot(o.x - m.x, o.z - m.z) < 20) { o.flee = 5; } sound.play('call', [1400, 900, 0.3, 'square']); abilityOnce(m, 'The macaques shrieked a warning and the whole troop fled!'); } },
  deer: { struck: (m) => scareAll(m, 20) },
  // (and the rest: every animal has something of its own)
  gazelle: { idle: { every: 0.7, when: (m) => m.flee > 0, do: (m) => { const a = m.hd + (Math.random() < 0.5 ? 0.9 : -0.9); m.tx = m.x + Math.sin(a) * 8 * U; m.tz = m.z + Math.cos(a) * 8 * U; } },   // (zigzagging as it flees)
    struck: (m) => { scareAll(m, 20); abilityOnce(m, 'The gazelle zigzagged away! A chasing cheetah can\'t turn as sharply as a gazelle.'); } },
  junglefowl: { struck: (m) => { m.y += 1.4 * U; m.flee = 4; awayFrom(m, 8); abilityOnce(m, 'The junglefowl burst up in a flurry of wings and landed out of reach.'); } },
  cheetah: { idle: { every: 1, when: (m) => m.hunting && m.sprintT > 0.6 && m.sprintT < 1.8, do: (m) => abilityOnce(m, 'Look at the cheetah go! It runs faster than a car on a town street, but only for a few seconds before it must rest.') } },
  gibbon: { struck: (m) => { const a = Math.atan2(m.x - P.x, m.z - P.z), tx = m.x + Math.sin(a) * 7 * U, tz = m.z + Math.cos(a) * 7 * U, g = world.groundY(Math.floor(tx), Math.floor(tz));
    if (Math.abs(g - m.y) < 4 && roomFor(tx, tz, g, 0.3, 2)) { m.leap = { t: 0, dur: 0.8, fx: m.x, fz: m.z, tx, tz }; abilityOnce(m, 'The gibbon swung away in one huge leap! Gibbons fly from branch to branch with their long arms.'); } m.flee = 5; } },
  redPanda: { struck: (m) => { if (!m.trick) startTrick(m, true); m.flee = 4; abilityOnce(m, 'The red panda reared up and hissed, then scampered off. It leaves a smell behind to say "keep out".'); } },
  griffon: { struck: (m) => { knock(m, 12, 1, 'a griffon\'s wings'); abilityOnce(m, 'The griffon beat its huge wings and blew you right off your feet!'); } },
  parrot: { struck: (m) => flockUp(m) },
  flamingo: { struck: (m) => flockUp(m, 'The whole flock of flamingos took off together, in a cloud of pink!') },
  ibis: { struck: (m) => flockUp(m) },
  crane: { struck: (m) => flockUp(m, 'The cranes all took off together, trumpeting.') },
};
// The farm animals (still in old saves, and kept tame) do what their wild ancestors do.
ABILITY.sheep = butt(6, 1, 'Bonk! The ram butted you.'); ABILITY.cow = butt(8, 1, 'The cow kicked out at you!');
ABILITY.pig = ABILITY.boar; ABILITY.chicken = ABILITY.junglefowl;
/// A bird that's struck takes the whole flock up with it.
function flockUp(m, line) { for (const o of mobs) if (o.kind === m.kind && !o.dead && !o.tame && !o.fly && Math.hypot(o.x - m.x, o.z - m.z) < 20 * U) takeOff(o); abilityOnce(m, line); }
// ---------- the fifty newcomers' tricks and abilities (test 41) ----------
const dusk = () => { const h = (G.clock % 1440) / 60; return h > 17.5 && h < 20.5; };
/// Everyone of this kind near `m` turns on you at once (a troop of baboons, a herd of peccaries).
const packAnger = (m, r = 25, t = 8) => { for (const o of mobs) if (o !== m && o.kind === m.kind && !o.dead && !o.tame && Math.hypot(o.x - m.x, o.z - m.z) < r * U) { o.angry = t; o.flee = 0; } };
/// One great leap away from you, if there's somewhere to land.
function leapAway(m, d = 7, dur = 0.8) {
  const a = Math.atan2(m.x - P.x, m.z - P.z) + (Math.random() - 0.5) * 0.8, tx = m.x + Math.sin(a) * d * U, tz = m.z + Math.cos(a) * d * U, g = world.groundY(Math.floor(tx), Math.floor(tz));
  if (Math.abs(g - m.y) < 4 && roomFor(tx, tz, g, 0.3, 2)) { m.leap = { t: 0, dur, fx: m.x, fz: m.z, tx, tz, safe: true }; return true; }
  return false;
}
const nearKind = (m, kinds, r) => mobs.find((o) => o !== m && !o.dead && kinds.includes(o.kind) && Math.hypot(o.x - m.x, o.z - m.z) < r * U);
const hunterNear = (m, r) => mobs.some((o) => !o.dead && !o.tame && (o.hunting || WILD[o.kind]?.temper === 'fight') && o.kind !== m.kind && Math.hypot(o.x - m.x, o.z - m.z) < r * U);
/// A chameleon takes on the colour of what it stands on.
const CAMO = [[/grass|leaves|leaf|moss|fern|vine|bamboo|frond|crown/i, 0x7ad860], [/sand|desert/i, 0xf0d890], [/stone|rock|cobble|granite|gravel|marble|limestone|andesite/i, 0xc0c0b8], [/dirt|earth|mud|path|clay|farm/i, 0xc09868], [/log|wood|plank|bark|branch/i, 0xa87848]];
function camouflage(m) {
  const b = world.get(Math.floor(m.x), Math.floor(m.y - 0.4), Math.floor(m.z)), name = BLOCKS[b]?.name || '';
  const hit = CAMO.find(([re]) => re.test(name)), want = new THREE.Color(hit ? hit[1] : 0x7ad860);
  const mat = m.body?.material; if (mat?.color) mat.color.lerp(want, 0.08);
}
Object.assign(ABILITY, {
  // --- the Maya lands ---
  howlerMonkey: { struck: (m) => { for (const o of mobs) if (o.kind === m.kind && !o.dead && Math.hypot(o.x - m.x, o.z - m.z) < 20 * U) o.flee = 5;
    if (Math.hypot(m.x - P.x, m.z - P.z) < 9 * U) splat('#6a5030', 1.5); dropItem('stick', 1, P.x, P.y + 2, P.z, 0.8); abilityOnce(m, 'The howler monkeys roared and pelted you with sticks from the trees!'); } },
  spiderMonkey: { struck: (m) => { leapAway(m); m.flee = 5; abilityOnce(m, 'The spider monkey swung away, holding on with its tail!'); },
    idle: { every: 45, when: (m) => Math.hypot(m.x - P.x, m.z - P.z) < 14 * U, do: (m) => { dropItem('acaiBerries', 1, m.x, m.y + 2, m.z, 0.6); abilityOnce(m, 'The spider monkey shook the branches and fruit came tumbling down. Spider monkeys spread the seeds of the forest\'s trees.'); } } },
  ocelot: pounce('The ocelot sprang out of the shadows!'),
  puma: { ...pounce('The puma leapt at you! A puma can jump five metres in one bound.'), idle: { every: 70, when: () => night(), do: (m) => { sound.play('call', [900, 380, 1.2, 'sawtooth']); abilityOnce(m, 'A puma screamed in the dark. Pumas cannot roar, so they scream instead.'); } } },
  peccary: { ...butt(6, 1, 'The peccary charged with its sharp tusks, and the whole herd came with it!'), struck: (m) => { if (!(m.angry > 0)) { m.angry = 6; m.biteT = 0.8; } packAnger(m, 20, 6); sound.play('call', [3000, 2200, 0.3, 'noise']); },
    idle: { every: 30, when: (m) => Math.hypot(m.x - P.x, m.z - P.z) < 10 * U, do: (m) => abilityOnce(m, 'Phew! What a smell. Peccaries rub their musky scent on each other so the herd smells the same and keeps together.') } },
  tamandua: { struck: (m) => { if (!m.trick) startTrick(m, true); if (Math.hypot(m.x - P.x, m.z - P.z) < 2.5 * U) hurt(1, m, "a tamandua's claws"); abilityOnce(m, 'The tamandua stood up and slashed with its long claws! Anteaters use them to rip open termite nests.'); },
    idle: { every: 30, do: (m) => { dirt(m); abilityOnce(m, 'The tamandua ripped open an ants\' nest and licked them up with its long, sticky tongue.'); } } },
  opossum: { hit: (m) => { if (m.playDead > 0) return true; if (m.possumDone) return false; m.possumDone = true; m.playDead = 9; abilityOnce(m, 'The opossum fell over and lay still with its tongue out... It is only pretending! This is called "playing possum": most hunters leave dead animals alone.'); return true; },
    tick: (m, dt) => { if (!(m.playDead > 0)) return; m.playDead -= dt; m.tx = m.x; m.tz = m.z; m.v = 0; m.wait = 1; m.flee = 0; m.g.rotation.z = 1.5; if (m.playDead <= 0) { m.g.rotation.z = 0; m.flee = 5; awayFrom(m, 10); } } },
  skunk: { struck: (m) => skunkSpray(m), near: 3.5, every: 12, when: (m) => m.annoyed > 0, do: (m) => skunkSpray(m) },
  agouti: { struck: (m) => { m.flee = 5; awayFrom(m, 12); },
    idle: { every: 40, do: (m) => { dirt(m, 3); abilityOnce(m, 'The agouti buried a seed to eat later. It will forget some of them, and they will grow into trees!'); } } },
  boa: { near: 1.8, every: 4, when: (m) => m.angry > 0, do: (m) => { P.heldUntil = performance.now() + 2200; hurt(1, m, 'a boa constrictor'); abilityOnce(m, 'The boa wrapped itself round you and squeezed! You can hardly move. Hit it to get free!'); } },
  rattlesnake: { near: 6, every: 3, when: (m) => !m.tame, do: (m) => { sound.play('call', [5000, 4000, 0.7, 'noise']); if (m.tail) m.tail.rotation.x = -0.8; abilityOnce(m, 'Tsk-tsk-tsk-tsk! The rattlesnake is rattling its tail. It is telling you to stay back.'); } },
  quetzal: { struck: (m) => { if (Math.random() < 0.4) dropItem('quetzalFeather', 1, m.x, m.y + 0.5, m.z, 0.5); flockUp(m, 'The quetzal flew off, and a long green feather drifted down. Maya bird-catchers took a few feathers and let the birds go.'); } },
  harpyEagle: { struck: (m) => { knock(m, 8, 2, "a harpy eagle's talons"); abilityOnce(m, 'The harpy eagle struck you with its huge talons!'); },
    idle: { every: 25, when: (m) => !!nearKind(m, ['howlerMonkey', 'spiderMonkey', 'monkey', 'tamandua'], 30), do: (m) => { const o = nearKind(m, ['howlerMonkey', 'spiderMonkey', 'monkey', 'tamandua'], 30); o.flee = 6; o.escapeFrom = m; o.escapeTime = 4; takeOff(m); abilityOnce(m, 'The harpy eagle swooped at a monkey, and the whole troop scattered screaming! Monkeys are its favourite food.'); } } },
  turkey: { struck: (m) => { m.y += 1.2 * U; m.flee = 4; awayFrom(m, 10); abilityOnce(m, 'The turkey ran off gobbling. Wild turkeys can run at 40 km an hour, and fly short bursts too.'); } },
  kingVulture: { idle: { every: 4, do: (m) => scavenge(m, (id) => MEATS.includes(id) || SCAVENGE_MEAT.test(id), 'The king vulture swooped down and ate the meat you dropped. Vultures keep the forest clean.') } },
  // --- Africa, Egypt and the Mediterranean ---
  giraffe: { ...butt(12, 3, 'The giraffe kicked you! A giraffe\'s kick is strong enough to stop a lion.'),
    idle: { every: 35, do: (m) => { if (!m.trick) startTrick(m, true); abilityOnce(m, 'The giraffe is eating leaves from the very top of a tree, where nothing else can reach. Its tongue is half a metre long, and dark so it does not get sunburnt.'); } } },
  zebra: { ...butt(9, 1, 'The zebra kicked out with its back legs!'), idle: { every: 1, when: (m) => m.flee > 0 && Math.hypot(m.x - P.x, m.z - P.z) < 20 * U, do: (m) => abilityOnce(m, 'When a herd of zebras runs, all the stripes blur together. It is very hard to keep your eye on just one of them!') } },
  baboon: { struck: (m) => packAnger(m, 25, 8), idle: { every: 10, when: (m) => Math.hypot(m.x - P.x, m.z - P.z) < 3 * U && heldItem() && ITEM[heldItem().id]?.food, do: (m) => { steal(m); abilityOnce(m, 'The baboon grabbed your food! Baboons are clever and bold, and steal from farms and camps.'); } } },
  porcupine: { struck: (m) => { if (Math.hypot(m.x - P.x, m.z - P.z) < 2.5 * U) hurt(1, m, "a porcupine's quills"); dropItem('porcupineQuill', 1, m.x, m.y + 0.3, m.z, 0.5); if (!m.trick) startTrick(m, true); abilityOnce(m, 'Ouch! Quills stuck in your hand. A porcupine cannot shoot its quills, but they come out easily into anything that touches them.'); } },
  honeyBadger: { hit: (m) => { m.hp = Math.min(SPECIES[m.kind].hp, m.hp + 1); abilityOnce(m, 'The honey badger hardly felt that! Its skin is thick and loose, so it can twist round inside it and bite back.'); return false; },
    struck: (m) => { m.angry = 12; }, idle: { every: 60, do: (m) => { dirt(m, 3); if (Math.random() < 0.3) dropItem('honeycomb', 1, m.x, m.y + 0.3, m.z, 0.5); } } },
  onager: butt(9, 1, 'The onager kicked out! Wild asses fight fiercely: nobody ever managed to tame one.'),
  oryx: { ...butt(10, 2, 'The oryx lowered its long horns and charged! Oryx can fight off a lion.'), noThirst: true },
  caracal: { ...pounce('The caracal sprang at you!'), idle: { every: 15, when: (m) => mobs.some((o) => o !== m && !o.dead && !o.fly && WILD[o.kind]?.temper === 'fly' && Math.hypot(o.x - m.x, o.z - m.z) < 10 * U),
    do: (m) => { const b = mobs.find((o) => o !== m && !o.dead && !o.fly && WILD[o.kind]?.temper === 'fly' && Math.hypot(o.x - m.x, o.z - m.z) < 10 * U); m.leap = { t: 0, dur: 0.6, fx: m.x, fz: m.z, tx: b.x, tz: b.z, safe: true }; takeOff(b); abilityOnce(m, 'The caracal leapt three metres into the air after a bird!'); } } },
  hedgehog: { hit: (m) => { if (!m.trick) startTrick(m, true); if (Math.hypot(m.x - P.x, m.z - P.z) < 2.5 * U) hurt(1, m, "a hedgehog's spines"); abilityOnce(m, 'The hedgehog rolled into a ball of spines. Prickly!'); return true; } },
  hare: { idle: ABILITY.gazelle.idle, struck: (m) => { m.flee = 5; awayFrom(m, 14); abilityOnce(m, 'The hare zigzagged away at 70 km an hour! A fox has to turn every time it does.'); } },
  beaver: { near: 8, every: 20, when: (m) => !m.tame, do: (m) => { sound.play('splash'); for (const o of mobs) if (o.kind === 'beaver' && !o.dead && Math.hypot(o.x - m.x, o.z - m.z) < 30 * U) toWater(o); abilityOnce(m, 'SLAP! The beaver slapped its flat tail on the water as a warning, and all the beavers dived.'); },
    idle: { every: 50, do: (m) => { if (Math.random() < 0.5) dropItem('stick', 2, m.x, m.y + 0.3, m.z, 0.5); abilityOnce(m, 'The beaver gnawed through a branch with its orange teeth. Beavers\' teeth never stop growing.'); } } },
  bison: { ...butt(13, 3, 'The wisent charged and tossed you! A bull can weigh as much as a small car.'), idle: { every: 60, do: (m) => { if (!m.trick) startTrick(m, true); } } },
  vulture: { idle: { every: 4, do: (m) => scavenge(m, (id) => MEATS.includes(id) || SCAVENGE_MEAT.test(id) || /egg/i.test(id), 'The Egyptian vulture took what you dropped. It even cracks eggs open by throwing stones at them!') } },
  eagle: { struck: (m) => { knock(m, 9, 2, "an eagle's talons"); abilityOnce(m, 'The eagle dived at you, talons first!'); },
    idle: { every: 30, when: (m) => !!nearKind(m, ['hare', 'marmot', 'fox', 'tortoise'], 30), do: (m) => { const o = nearKind(m, ['hare', 'marmot', 'fox', 'tortoise'], 30); o.flee = 6; o.escapeFrom = m; o.escapeTime = 4; if (o.kind === 'marmot') o.hidden = 10; takeOff(m);
      abilityOnce(m, o.kind === 'tortoise' ? 'The eagle grabbed a tortoise to drop it on a rock and crack it open! The Greeks said a falling tortoise killed the playwright Aeschylus.' : `The eagle swooped on a ${mobName(o)}, which only just got away.`); } } },
  owl: { idle: { every: 4, when: (m) => night() && hunterNear(m, 25), do: (m) => { sound.play('call', [600, 450, 0.5, 'sine']); scareAll(m, 20); abilityOnce(m, 'Hoo-hoo! The owl saw a hunter coming in the dark. Owls see a hundred times better than you at night.'); } } },
  stork: { struck: (m) => { sound.play('call', [2500, 2500, 0.6, 'noise']); flockUp(m, 'Clack-clack-clack! The storks clattered their beaks and took off together. Storks have no voice.'); } },
  tortoise: { hit: (m) => { if (!m.trick) startTrick(m, true); abilityOnce(m, 'The tortoise pulled itself into its shell. A tortoise\'s shell is part of its skeleton, and grows with it.'); return true; },
    idle: { every: 20, when: (m) => !!nearKind(m, ['hare'], 12), do: (m) => abilityOnce(m, 'A tortoise and a hare! In Aesop\'s fable, the slow tortoise won the race because the hare stopped for a nap.') } },
  monitor: { struck: (m) => { if (Math.hypot(m.x - P.x, m.z - P.z) < 3 * U) knock(m, 6, 1, "a monitor's tail"); toWater(m); abilityOnce(m, 'The monitor lizard lashed you with its tail like a whip, and ran for the water!'); },
    idle: { every: 6, do: (m) => scavenge(m, (id) => /egg/i.test(id) || MEATS.includes(id), 'The monitor lizard gulped down what you dropped. Monitors steal crocodiles\' eggs!') } },
  chameleon: { tick: (m, dt) => { if ((m.camoT = (m.camoT || 0) - dt) <= 0) { m.camoT = 0.3; camouflage(m); } },
    idle: { every: 25, when: (m) => Math.hypot(m.x - P.x, m.z - P.z) < 8 * U, do: (m) => abilityOnce(m, 'The chameleon has turned the colour of the ground it is on. Look closely: can you still see it?') } },
  monkSeal: { struck: (m) => { toWater(m); abilityOnce(m, 'The monk seal flopped down the beach into the sea. On land seals are clumsy, but in the water they are fast and graceful.'); } },
  // --- Asia ---
  orangutan: { struck: (m) => { sound.play('call', [1800, 600, 0.4, 'square']); dropItem('stick', 1, P.x, P.y + 2, P.z, 0.8); m.flee = 5; abilityOnce(m, 'The orangutan made a loud kiss-squeak and threw a branch at you! That means: go away.'); },
    tick: (m) => umbrella(m) },
  slothBear: { ...butt(8, 2, 'The sloth bear reared up and slashed with its long claws!'), idle: { every: 40, do: (m) => { dirt(m, 4); sound.play('call', [180, 120, 0.8, 'noise']); abilityOnce(m, 'Shloooorp! The sloth bear blew the dust off a termite nest and sucked the termites up like a vacuum cleaner.'); } } },
  mongoose: { idle: { every: 3, when: (m) => !!nearKind(m, ['cobra', 'rattlesnake', 'boa', 'scorpion'], 12), do: (m) => { const s = nearKind(m, ['cobra', 'rattlesnake', 'boa', 'scorpion'], 12);
      m.tx = s.x; m.tz = s.z; m.wait = 0; if (Math.hypot(s.x - m.x, s.z - m.z) < 1.5 * U) { s.hp -= 2; s.flee = 5; s.escapeFrom = m; s.escapeTime = 5; sound.play('hit'); if (s.hp <= 0) { s.dead = true; entityGroup.remove(s.g); } abilityOnce(m, `The mongoose attacked the ${mobName(s)}! It dodges faster than a snake can strike, and snake venom hardly hurts it.`); } } }, },
  blackbuck: { idle: ABILITY.gazelle.idle, struck: (m) => { scareAll(m, 20); leapAway(m, 6, 0.6); abilityOnce(m, 'The blackbuck leapt two metres into the air as it ran! It can run at 80 km an hour.'); } },
  takin: { ...butt(10, 2, 'The takin charged! A takin looks gentle, but it is as strong as an ox.'), idle: { every: 50, do: (m) => { if (!m.trick) startTrick(m, true); } } },
  saiga: { idle: ABILITY.gazelle.idle, struck: (m) => { scareAll(m, 25); abilityOnce(m, 'The saiga herd galloped off together across the steppe.'); } },
  marmot: { hit: (m) => m.hidden > 0, struck: (m) => { m.hidden = 10; },
    idle: { every: 1, when: (m) => !(m.hidden > 0) && (Math.hypot(m.x - P.x, m.z - P.z) < 10 * U || hunterNear(m, 18)), do: (m) => { sound.play('call', [2600, 2300, 0.35, 'sine']);
      for (const o of mobs) if (o.kind === 'marmot' && !o.dead && Math.hypot(o.x - m.x, o.z - m.z) < 30 * U) o.hidden = 8 + Math.random() * 6; abilityOnce(m, 'Wheeeet! A marmot whistled a warning, and every marmot dived into its burrow.'); } },
    tick: (m, dt) => { if (m.hidden > 0) { m.hidden -= dt; m.tx = m.x; m.tz = m.z; m.v = 0; m.wait = 1; m.g.visible = m.hidden <= 0; if (m.hidden <= 0) m.g.visible = true; } } },
  slowLoris: { struck: (m) => { if (Math.hypot(m.x - P.x, m.z - P.z) < 2.5 * U) { hurt(1, m, "a slow loris's venom"); splat('#a07a40', 1.2); } if (!m.trick) startTrick(m, true); abilityOnce(m, 'The slow loris bit you! It is the only primate with a venomous bite: it licks the venom from its elbows.'); } },
  komodo: { near: 2.4, every: 10, when: (m) => m.angry > 0, do: (m) => { setTimeout(() => { if (G.health > 0) { hurt(1, null, "a Komodo dragon's venom"); message('The Komodo dragon\'s venom is working. Get away from it and eat something!'); } }, 3000); },
    idle: { every: 4, do: (m) => scavenge(m, (id) => MEATS.includes(id) || SCAVENGE_MEAT.test(id), 'The Komodo dragon smelt the meat from far away and gobbled it up. It smells with its forked tongue.') } },
  muntjac: { idle: { every: 2, when: (m) => (m.flee > 0 || hunterNear(m, 15)) && !(m.barked > performance.now()), do: (m) => { m.barked = performance.now() + 8000; sound.play('call', [900, 650, 0.18, 'square']); setTimeout(() => sound.play('call', [900, 650, 0.18, 'square']), 700); scareAll(m, 18); abilityOnce(m, 'Bark! Bark! The muntjac barks like a dog to warn the whole forest.'); } } },
  fruitBat: { idle: { every: 40, when: () => night(), do: (m) => { dropItem('figs', 1, m.x, m.y + 1, m.z, 0.8); abilityOnce(m, 'A fruit bat dropped a half-eaten fig. The seeds it drops grow into new trees.'); } } },
  cloudedLeopard: pounce('The clouded leopard dropped on you from above!'),
});
function skunkSpray(m) {
  const d = Math.hypot(m.x - P.x, m.z - P.z);
  if (!m.trick) startTrick(m, true);
  puff(m.x, m.y + 0.3, m.z, 0xc8d040, 10, 0.6, 3);
  if (d < 4 * U) { splat('#c8d040', 3); G.stink = 60; }
  scareAll(m, 15);
  abilityOnce(m, 'PSSSHT! The skunk did a handstand and sprayed you. You stink! Every animal will run from you until you wash in water.');
}
/// When it rains, an orangutan holds a big leaf over its head.
function umbrella(m) {
  const want = W.now > 0.35 && !m.dead;
  if (want && !m.leaf && m.head) { m.leaf = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.04, 0.7), new THREE.MeshLambertMaterial({ color: 0x4a9a3a })); m.leaf.position.set(0.25, 0.75, 0); m.head.add(m.leaf); abilityOnce(m, 'The orangutan picked a huge leaf and is holding it over its head as an umbrella!'); }
  if (m.leaf) m.leaf.visible = want;
}
Object.assign(TRICKS, {
  howlerMonkey: { pose: 'headUp', dur: 3, every: 45, when: () => morning() || dusk(), act: (m) => { for (const o of mobs) if (o !== m && o.kind === m.kind && !o.dead && Math.hypot(o.x - m.x, o.z - m.z) < 40) startTrick(o, true); }, call: [90, 170, 2.2, 'sawtooth'], line: 'ROOOAAARRR! The howler monkeys are calling. A troop roars at dawn and dusk to tell other troops: this part of the forest is ours.' },
  spiderMonkey: { pose: 'tailUp', dur: 4, every: 25, line: 'The spider monkey curls its tail round a branch. Its tail is like a fifth hand, strong enough to hold its whole body.' },
  ocelot: { pose: 'crouch', dur: 4, every: 35, when: () => night(), line: 'The ocelot creeps through the dark. It hunts at night, by sight and hearing.' },
  puma: { pose: 'crouch', dur: 4, every: 40, when: (m, dP) => dP > 6 && dP < 20, line: 'The puma is stalking, low to the ground. It ambushes deer from behind rocks and bushes.' },
  peccary: { pose: 'paw', dur: 1.5, every: 30, when: (m, dP) => dP < 12, call: [3500, 2500, 0.3, 'noise'], line: 'Clack-clack! The peccary clacks its tusks together as a warning.' },
  tamandua: { pose: 'stand', dur: 3, every: 30, when: (m, dP) => dP < 5, line: 'The tamandua stands up on its back legs with its arms out, ready to slash with its claws. Keep back!' },
  opossum: { pose: 'tailWrap', dur: 3, every: 40, line: 'The opossum\'s bare tail can grip branches. A mother carries her babies clinging to her back.' },
  skunk: { pose: 'handstand', dur: 2.5, every: 14, when: (m, dP) => dP < 6, call: [400, 300, 0.4, 'square'], line: 'The spotted skunk is doing a handstand! That is a warning: one more step and it sprays.' },
  agouti: { pose: 'stand', dur: 2, every: 30, line: 'The agouti sits up and nibbles a nut held in its front paws, like a squirrel.' },
  boa: { pose: 'hood', dur: 3, every: 40, when: (m, dP) => dP < 6, call: [2500, 2000, 1.2, 'noise'], line: 'HSSSSS! The boa gives a long, loud hiss.' },
  rattlesnake: { pose: 'strike', dur: 3, every: 10, when: (m, dP) => dP < 7, call: [5000, 4000, 1.0, 'noise'], line: 'The rattlesnake coils and raises its rattle.' },
  quetzal: { pose: 'bob', dur: 2, every: 30, call: [1100, 900, 0.5, 'sine'], line: 'The quetzal\'s tail feathers ripple as it bobs on its branch. They are longer than its whole body.' },
  harpyEagle: { pose: 'wingsOut', dur: 2, every: 40, act: (m) => { if (m.head) m.head.rotation.x = -0.3; }, call: [1500, 1100, 0.6, 'sawtooth'], line: 'The harpy eagle raises the crest on its head like a crown.' },
  turkey: { pose: 'fan', dur: 5, every: 30, call: [500, 300, 0.6, 'square'], line: 'Gobble-obble! The ocellated turkey fans its tail with copper and blue eye-spots.' },
  kingVulture: { pose: 'wingsOut', dur: 6, every: 40, line: 'The king vulture spreads its wings to warm them in the sun.' },
  giraffe: { pose: 'headUp', dur: 3, every: 30, line: 'The giraffe stretches up to nibble the highest leaves.' },
  zebra: { pose: 'rear', dur: 1.4, every: 45, call: [700, 400, 0.7, 'sawtooth'], line: 'Kwa-ha! A zebra\'s call sounds more like a bark than a horse\'s neigh.' },
  baboon: { pose: 'yawn', dur: 2, every: 30, when: (m, dP) => dP < 15 || morning(), call: [500, 300, 0.25, 'square'], line: 'The baboon "yawns" to show its long fangs. That is a threat, not tiredness. The Egyptians saw baboons bark at the sunrise and called them the sun\'s greeters.' },
  porcupine: { pose: 'shake', dur: 2, every: 15, when: (m, dP) => dP < 5, call: [4000, 3500, 0.5, 'noise'], line: 'The porcupine raises its quills and rattles them: stay away!' },
  honeyBadger: { pose: 'paw', dur: 3, every: 35, act: (m) => dirt(m, 3), line: 'The honey badger digs furiously with its long claws. It can dig a burrow faster than you can dig a hole with a spade.' },
  onager: { pose: 'rear', dur: 1.4, every: 50, call: [900, 300, 1.0, 'sawtooth'], line: 'Hee-haw! The onager brays. It is the wild cousin of the donkey.' },
  oryx: { pose: 'toss', dur: 1.5, every: 40, line: 'From the side, the oryx\'s two horns line up and look like one. A unicorn!' },
  caracal: { pose: 'pounce', dur: 1, every: 35, line: 'The caracal springs straight up into the air! It can catch birds as they take off.' },
  hedgehog: { pose: 'ball', dur: 5, every: 10, when: (m, dP) => dP < 4, line: 'The hedgehog rolls up into a prickly ball.' },
  hare: { pose: 'stand', dur: 2, every: 30, act: (m) => { const o = nearKind(m, ['hare'], 6); if (o && !o.trick) startTrick(o, true); }, line: 'The hares are boxing! They stand up on their back legs and punch each other with their front paws.' },
  beaver: { pose: 'stand', dur: 2.5, every: 40, line: 'The beaver sits up on its flat tail. Its tail is a rudder in the water and a stool on land.' },
  bison: { pose: 'roll', dur: 3, every: 60, act: (m) => dirt(m, 4), line: 'The wisent rolls in the dust to get rid of flies.' },
  vulture: { pose: 'wingsOut', dur: 4, every: 40, line: 'The Egyptian vulture spreads its white and black wings.' },
  eagle: { pose: 'wingsOut', dur: 2.5, every: 40, call: [1800, 1400, 0.5, 'sine'], line: 'The golden eagle spreads its great wings, over two metres from tip to tip.' },
  owl: { pose: 'headTurn', dur: 3, every: 20, line: 'The owl turned its head almost all the way round to look at you! Its eyes cannot move, so it turns its whole head.' },
  stork: { pose: 'headUp', dur: 2, every: 30, call: [2600, 2600, 0.8, 'noise'], line: 'The stork throws its head back and clatters its beak: clack-clack-clack!' },
  tortoise: { pose: 'headDown', dur: 4, every: 30, line: 'The tortoise munches on flowers and leaves. Tortoises have no teeth, only a sharp beak.' },
  monitor: { pose: 'hood', dur: 2, every: 30, when: (m, dP) => dP < 6, call: [2000, 1500, 0.6, 'noise'], line: 'The monitor lizard puffs up its throat and hisses.' },
  chameleon: { pose: 'peck', dur: 1, every: 15, line: 'Zap! The chameleon\'s tongue shot out and caught a fly, faster than you can blink.' },
  monkSeal: { pose: 'roll', dur: 5, every: 40, when: (m) => !m.inSea, call: [300, 200, 0.4, 'sawtooth'], line: 'The monk seal rolls over to bask in the sun on the beach.' },
  orangutan: { pose: 'stand', dur: 3, every: 40, when: () => dusk(), line: 'The orangutan is bending branches into a nest for the night. It makes a fresh one every evening.' },
  slothBear: { pose: 'stand', dur: 2, every: 40, when: (m, dP) => dP < 14, call: [200, 120, 0.8, 'sawtooth'], line: 'The sloth bear stands up to sniff the air. It has poor eyesight, but a wonderful nose.' },
  mongoose: { pose: 'stand', dur: 2, every: 25, line: 'The mongoose stands up tall on its back legs to look out for danger.' },
  blackbuck: { pose: 'hop', dur: 1.6, every: 30, line: 'The blackbuck leaps high into the air, again and again, as it runs.' },
  takin: { pose: 'stand', dur: 2.5, every: 40, line: 'The takin stands up on its back legs to reach leaves high in the trees.' },
  saiga: { pose: 'sneeze', dur: 1.4, every: 40, line: 'The saiga sneezes the dust out of its big nose.' },
  marmot: { pose: 'stand', dur: 4, every: 20, line: 'The marmot stands up on its back legs by its burrow, on the lookout.' },
  slowLoris: { pose: 'stand', dur: 4, every: 20, when: (m, dP) => dP < 5, line: 'The slow loris raises its arms over its head. It may be pretending to be a cobra!' },
  komodo: { pose: 'hood', dur: 2.5, every: 30, act: (m) => { if (m.head) m.head.rotation.x = -0.2; }, line: 'The Komodo dragon flicks its yellow forked tongue, tasting the air for food.' },
  muntjac: { pose: 'headUp', dur: 2, every: 40, call: [900, 650, 0.18, 'square'], line: 'The muntjac lifts its head and barks.' },
  fruitBat: { pose: 'wingsOut', dur: 2, every: 30, when: () => night(), call: [3000, 2400, 0.2, 'square'], line: 'The fruit bats chatter and squabble over the ripe fruit.' },
  cloudedLeopard: { pose: 'yawn', dur: 2, every: 40, line: 'The clouded leopard yawns and shows its fangs: the longest of any cat\'s for its size, like a little sabre-toothed tiger.' },
});
Object.assign(POSE, {
  handstand: (m, k, t) => { m.g.rotation.x = 1.25 * k; m.g.position.y += 0.18 * U * k; if (m.tail) m.tail.rotation.x = -1.4 * k; m.legs.slice(0, 2).forEach((l) => { l.rotation.x = -1.2 * k; }); },
  headTurn: (m, k, t, tr) => { if (m.head) m.head.rotation.y = Math.sin(Math.min(1, t / tr.dur) * Math.PI) * 2.4 * k; },
});
Object.assign(SHY, { hare: 10, blackbuck: 10, saiga: 9, onager: 9, zebra: 8, oryx: 7, muntjac: 8, agouti: 6, turkey: 6, giraffe: 9, opossum: 4, spiderMonkey: 6, howlerMonkey: 6, orangutan: 6, takin: 5 });
for (const k of ['puma', 'caracal', 'takin', 'cloudedLeopard', 'baboon', 'spiderMonkey', 'howlerMonkey', 'orangutan']) CLIMB2.add(k);
for (const k of ['howlerMonkey', 'spiderMonkey', 'orangutan', 'slowLoris', 'quetzal', 'harpyEagle', 'kingVulture', 'vulture', 'eagle', 'owl', 'fruitBat']) ARBOREAL.add(k);
Object.assign(NO_RIDE, {
  giraffe: 'A giraffe\'s back slopes steeply and its legs kick hard. Nobody has ever ridden one.',
  zebra: 'People have tried to ride zebras, but they bite, kick and never calm down. Horses are much easier.',
  onager: 'The Sumerians tried for centuries, but onagers could never be tamed. They crossed them with donkeys instead.',
  bison: 'A wisent is far too wild and strong to ride.', takin: 'A takin is far too wild to ride.',
});
/// Abilities that come on by themselves: when you're near, or now and then.
function abilityTick(m, sp0, dt, dP) {
  const A = ABILITY[m.kind];
  if (m.leap) {   // (a pounce or a lunge, flying through the air)
    const L = m.leap; L.t += dt; const k = Math.min(1, L.t / L.dur);
    m.x = L.fx + (L.tx - L.fx) * k; m.z = L.fz + (L.tz - L.fz) * k; m.g.position.set(m.x, m.y + Math.sin(k * Math.PI) * 1.4 * sizeOf(sp0), m.z);
    if (k >= 1) { m.leap = null; if (!L.safe && Math.hypot(m.x - P.x, m.z - P.z) < 1.8 * U && m.kind !== 'crocodile') hurt(2, m, `the ${mobName(m)}`); }
  }
  // (test 41) After a skunk's spray, every animal that can smell you keeps away until you wash in water.
  if (G.stink > 0 && dP < 10 * U && !m.tame && WILD[m.kind]?.temper !== 'fight' && !m.dead) { m.flee = Math.max(m.flee || 0, 1.2); }
  if (dP < 14 * U && !m.dead && !(m.hidden > 0) && !G.seen.has(m.kind)) sawKind(m.kind);
  if (!A || m.dead || m.ridden) return;
  A.tick?.(m, dt, dP);
  if (A.noThirst) m.thirst = 0;
  if (m.annoyed > 0) m.annoyed -= dt;
  if (A.near && dP < A.near * U && (!A.when || A.when(m, dP))) {
    if ((m.abilityT = (m.abilityT ?? 0) - dt) <= 0) { m.abilityT = A.every; A.do(m); }
  } else if (m.abilityT > 0) m.abilityT -= dt;
  if (A.idle && dP < 60 * U && !m.tame) {
    m.idleNext = (m.idleNext ?? A.idle.every * Math.random()) - dt;
    if (m.idleNext <= 0) { m.idleNext = A.idle.every * (0.7 + Math.random() * 0.6); if (!A.idle.when || A.idle.when(m)) A.idle.do(m); }
  }
}
/// A hen lays at most one egg a day, and only a tame one where you'll find it (wild birds hide their nests): before
/// December 19 every wild junglefowl dropped eggs every morning, and they piled up without end.
function layEgg(m, chance) {
  const day = Math.floor(G.clock / 1440);
  if (!m.tame || m.young || m.laid === day || Math.random() > chance) return;
  m.laid = day;
  if (droppedNear(m.x, m.z, 'fowlEgg', 6) >= 3) return;   // (enough eggs lying about here already)
  dropItem('fowlEgg', 1, m.x, m.y + 0.2, m.z, 0.3);
}
function startTrick(m, quick) {
  const tr = TRICKS[m.kind];
  m.trick = { t: 0, dur: tr.dur };
  m.trickNext = tr.every * (0.6 + Math.random() * 0.8);
  if (!quick) m.trickNext += 0;
  const dP = Math.hypot(m.x - P.x, m.z - P.z);
  if (dP < 28 && tr.call) sound.play('call', tr.call);
  tr.act?.(m);
  if (tr.line && dP < 14 && !G.talked.has('trick:' + m.kind)) { G.talked.add('trick:' + m.kind); message(tr.line); }
}
function doTrick(m, sp0, dt, dP, lie) {
  const tr = TRICKS[m.kind];
  if (!tr || m.tame && m.follow || m.guard) return;
  m.trickNext ??= Math.random() * tr.every;
  if (m.trick) {
    m.trick.t += dt;
    const t = m.trick.t, k = Math.min(1, t / 0.25, (m.trick.dur - t) / 0.25);
    if (t >= m.trick.dur) { m.trick = null; m.g.rotation.x = 0; m.g.rotation.z = 0; if (m.tail) m.tail.scale.set(1, 1, 1); if (m.head) m.head.scale.set(1, 1, 1); if (m.body) m.body.scale.set(1, 1, 1); for (const p of m.legs) p.scale.set(1, 1, 1); return; }
    if (tr.pose === 'kneel' || tr.pose === 'ball' || tr.pose === 'yawn' || tr.pose === 'oneLeg' || tr.pose === 'tailWrap' || tr.pose === 'roll' || tr.pose === 'upend' || tr.pose === 'stand' || tr.pose === 'hood') { m.wait = Math.max(m.wait, 0.3); }
    POSE[tr.pose](m, Math.max(0, k), t, m.trick);
    return;
  }
  if (lie || m.flee > 0 || m.angry > 0 || m.hunting || m.fly) return;
  m.trickNext -= dt;
  if (m.trickNext > 0) return;
  if (tr.near && dP > tr.near) { m.trickNext = 3; return; }
  if (tr.when && !tr.when(m, dP)) { m.trickNext = 2 + Math.random() * 3; return; }
  startTrick(m);
}
// The things tricks do.
function dirt(m, n = 2) { for (let i = 0; i < n; i++) burst(m.x + Math.sin(m.hd) * 0.5 * U, m.y + 0.1 * U, m.z + Math.cos(m.hd) * 0.5 * U, BLOCKS[2].side); }
function spray(m) { for (let i = 0; i < 3; i++) setTimeout(() => burst(m.x, m.y + sizeOf(SPECIES[m.kind]) * 1.6, m.z, BLOCKS[40].side), 300 + i * 250); }
function spit(m) { const n = 5; for (let i = 0; i < n; i++) setTimeout(() => burst(m.x + (P.x - m.x) * i / n, m.y + 1.6 * U, m.z + (P.z - m.z) * i / n, BLOCKS[40].side), i * 60); sound.play('splash'); }
function toWater(m) {
  for (let r = 2; r < 14; r += 2) for (let a = 0; a < 6.28; a += 0.8) {
    const x = Math.floor(m.x + Math.sin(a) * r), z = Math.floor(m.z + Math.cos(a) * r);
    if (world.hasWater(x, z)) { m.tx = x + 0.5; m.tz = z + 0.5; m.wait = 0; return true; }
  }
  return false;
}
function steal(m) {
  const s = heldItem(); if (!s) return;
  const id = s.id; inv.remove(id, 1); refreshHotbar(); scheduleSave();
  m.flee = 5; m.alarmed = true;
  setTimeout(() => { if (!m.dead) { dropItem(id, 1, m.x, m.y + 0.4, m.z, 0.5); if (Math.hypot(m.x - P.x, m.z - P.z) < 20) message(`The macaque dropped your ${ITEM[id].name.toLowerCase()}. Go and get it back!`); } }, 6000);
}
function mimic(m) {
  const name = (localStorage.getItem(NAME_KEY) || '').trim();
  const words = ['Hello!', 'Pretty bird!', 'Who\'s there?', 'Squawk! Polis!', 'Want a cracker?', ...(name ? [`Hello ${name}!`, `${name}! ${name}!`] : [])];
  if (Math.hypot(m.x - P.x, m.z - P.z) < 12) message(`The parrot says: "${words[Math.floor(Math.random() * words.length)]}" ${G.talked.has('trick:parrot') ? '' : '(Parrots copy sounds they hear — Roman parrots were taught to say "Hail, Caesar!")'}`);
  G.talked.add('trick:parrot'); sound.play('call', [1100, 1500, 0.3, 'square']);
}
/// What an animal does with its time when nothing is bothering it (animals.js HABIT): grazing animals put their heads
/// down to eat, birds peck, pigs root about, parrots take off and fly a loop now and then, turtles head for the water
/// and swim, and the big hunters lie down through the hot middle of the day. Returns how far it's lying down (0 … 1).
function habits(m, sp0, dt, moving) {
  const habit = HABIT[m.kind], calm = !(m.angry > 0 || m.flee > 0 || m.hunting || m.toSea || m.escapeFrom || m.ridden || P.ride === m);
  // Eating: a few seconds with the head down, a look round, then a few more (or a few steps to fresh grass).
  if ((habit === 'graze' || habit === 'peck' || habit === 'root' || habit === 'wade') && calm && !moving) {
    m.habT = (m.habT ?? Math.random() * 4) - dt;
    if (m.habT <= 0) { m.eating = !m.eating; m.habT = m.eating ? 3 + Math.random() * 7 : 1.5 + Math.random() * 3; }
    if (m.eating) m.wait = Math.max(m.wait, 0.5);
  } else if (!calm || moving) m.eating = false;
  const t = performance.now() / 1000;
  const want = !m.eating ? 0 : habit === 'peck' ? 0.75 + Math.max(0, Math.sin(t * 11 + m.x)) * 0.55 : habit === 'root' ? 0.6 + Math.sin(t * 6) * 0.15 : 1.15 + Math.sin(t * 1.3 + m.z) * 0.08;
  if (m.head) m.head.rotation.x += ((m.autoHead ? want * 0.45 : want) - m.head.rotation.x) * Math.min(dt * 5, 1);
  else if (m.body) m.body.rotation.x += ((m.eating ? (habit === 'graze' ? 0.1 : 0.16) : 0) - m.body.rotation.x) * Math.min(dt * 4, 1);
  // Parrots, toucans and pelicans take off now and then on their own, fly a loop and land somewhere else.
  if (habit === 'fly' && calm && !m.fly && !m.tame) { m.flyT = (m.flyT ?? 12 + Math.random() * 30) - dt; if (m.flyT <= 0) { m.flyT = 18 + Math.random() * 40; takeOff(m); m.fly.a = Math.random() * Math.PI * 2; } }
  // Turtles, crocodiles and hippos keep to the water: on land for long, and they head back in.
  if (habit === 'swim' && calm && !m.inSea && !m.toSea && !m.tame) { m.swimT = (m.swimT ?? 8 + Math.random() * 20) - dt; if (m.swimT <= 0) { m.swimT = 20 + Math.random() * 40; goToSea(m); } }
  // The big hunters doze through the heat of the day (from late morning to late afternoon), if they've nothing to chase.
  const h = (G.clock % 1440) / 60;
  const life = animalLife(m, sp0, dt, moving, calm, h, habit);
  if (m.drinking > 0 || m.alert > 0) { const wantH = m.drinking > 0 ? 1.2 : -0.3; if (m.head) m.head.rotation.x += ((m.autoHead ? wantH * 0.45 : wantH) - m.head.rotation.x) * Math.min(dt * 5, 1); else if (m.body) m.body.rotation.x += ((m.drinking > 0 ? 0.16 : -0.05) - m.body.rotation.x) * Math.min(dt * 4, 1); }
  const doze = (habit === 'rest' && calm && !moving && h > 11 && h < 16 && !m.tame) || life;
  if (doze) m.wait = Math.max(m.wait, 2);
  m.lieK = (m.lieK || 0) + ((doze ? 1 : 0) - (m.lieK || 0)) * Math.min(dt * 2, 1);
  return m.lieK > 0.02 ? m.lieK : 0;
}
// ---------- the lives of the animals (December 21) ----------
// Every animal keeps its own day. Grazers and birds sleep at night, lying down together (one of a herd often stays
// awake, keeping watch); the hunters sleep by day and wander further at night. Every so often an animal is thirsty and
// walks to the nearest water to drink. Shy animals see you coming before they run: they stop eating, lift their heads,
// turn to watch you, and one calls a warning. The young keep near their mothers, and now and then dash about playing.
// In the rain, animals shake the water off. A gazelle running for its life springs high in the air ("stotting"), and a
// hunting cat or wolf creeps up low before it charges (in updateMobs).
const NOCTURNAL = new Set(['wolf', 'fox', 'jackal', 'hyena', 'jaguar', 'leopard', 'lion', 'tiger', 'lynx', 'snowLeopard', 'armadillo', 'pangolin', 'tapir', 'hippo', 'crocodile']);
const NO_SLEEP_DOWN = new Set(['parrot', 'toucan', 'pelican', 'flamingo', 'ibis', 'crane', 'turtle', 'crocodile', 'monkey', 'gibbon']);
const STOT = new Set(['gazelle', 'ibex', 'bezoar', 'blackbuck', 'saiga']);
for (const k of ['ocelot', 'puma', 'opossum', 'skunk', 'porcupine', 'hedgehog', 'caracal', 'owl', 'fruitBat', 'slowLoris', 'cloudedLeopard', 'slothBear']) NOCTURNAL.add(k);
const ALARM = { deer: [700, 420, 0.25, 'sawtooth'], gazelle: [1300, 900, 0.12, 'square'], ibex: [1500, 1000, 0.15, 'square'], mouflon: [600, 500, 0.3, 'sawtooth'], guanaco: [1200, 800, 0.3, 'triangle'], junglefowl: [1600, 1100, 0.15, 'square'], monkey: [1400, 900, 0.2, 'square'], horse: [500, 900, 0.5, 'sawtooth'],
  muntjac: [900, 650, 0.18, 'square'], marmot: [2600, 2300, 0.35, 'sine'], zebra: [700, 400, 0.4, 'sawtooth'], blackbuck: [1200, 900, 0.15, 'square'], saiga: [800, 600, 0.3, 'sawtooth'],
  agouti: [1800, 1400, 0.12, 'square'], baboon: [500, 300, 0.25, 'square'], turkey: [600, 400, 0.3, 'square'], oryx: [500, 400, 0.3, 'sawtooth'], onager: [900, 300, 0.6, 'sawtooth'], hare: [2200, 1800, 0.1, 'square'] };
/// Sleep, thirst, watchfulness, the young: returns true while the animal is lying down.
function animalLife(m, sp0, dt, moving, calm, h, habit) {
  if (m.tame || m.ridden || m.fly || m.inSea || m.guard) { m.sleeping = false; m.drinking = 0; m.alert = 0; return false; }
  const dP = Math.hypot(m.x - P.x, m.z - P.z);
  // Sleep: by night for most, by day (late morning to late afternoon) for the night hunters.
  const nightNow = h < 4.5 || h > 21.5, sleepTime = NOCTURNAL.has(m.kind) ? h > 9 && h < 17 : nightNow;
  if (m.watch === undefined) m.watch = Math.random() < 0.2;   // (this one keeps watch while the herd sleeps)
  if (m.sleeping && (!sleepTime || !calm || dP < 4 * U)) { m.sleeping = false; m.stretchT = 1.2; }   // waking: a stretch
  if (!m.sleeping && sleepTime && calm && !moving && !m.water && !m.watch && dP > 8 * U && Math.random() < dt * 0.2) m.sleeping = true;
  if (m.sleeping) { m.wait = Math.max(m.wait, 1); m.eating = false; return !NO_SLEEP_DOWN.has(m.kind); }
  // Thirst: every few minutes, to the nearest water for a drink.
  m.thirst = (m.thirst ?? Math.random() * 200) + dt;
  if (calm && !m.water && m.thirst > 220 + (m.seed || 0) % 1 * 120 && dP > 6 * U) { m.water = findDrink(m) || false; if (!m.water) m.thirst = 100; }
  if (m.water && calm) {
    const [wx, wz] = m.water, d = Math.hypot(wx - m.x, wz - m.z);
    if (m.drinking > 0) {
      m.drinking -= dt; m.wait = Math.max(m.wait, 0.3); m.eating = false;
      if (m.drinking <= 0) { m.water = null; m.thirst = 0; m.drinking = 0; }
    } else if (d < 1.1 * U) { m.drinking = 4 + Math.random() * 3; m.v = 0; m.hd = Math.atan2(m.water[2] - m.x, m.water[3] - m.z); m.g.rotation.y = m.hd; }
    else { m.tx = wx; m.tz = wz; if (m.wait > 0.2) m.wait = 0.2; m.eating = false; if (d > 40 * U) m.water = null; }
  } else if (!calm) { m.drinking = 0; }
  // Keeping an eye on you: a shy animal that sees you coming stops eating, lifts its head and turns to watch.
  const shy = SHY[m.kind] || (habit === 'graze' ? 5 : 0);
  if (shy && calm && !m.drinking && dP < shy * 1.9 * U && dP > shy * 0.9 * U) {
    if (!(m.alert > 0)) { m.alert = 3 + Math.random() * 2; if (ALARM[m.kind] && !m.called && dP < 30) { m.called = true; sound.play('call', ALARM[m.kind]); } }
  } else if (dP > shy * 2.4 * U) m.called = false;
  if (m.alert > 0) {
    m.alert -= dt; m.eating = false; m.wait = Math.max(m.wait, 0.4);
    const goal = Math.atan2(P.x - m.x, P.z - m.z), diff = Math.atan2(Math.sin(goal - m.hd), Math.cos(goal - m.hd));
    m.hd += Math.max(-dt * 2, Math.min(dt * 2, diff)); m.g.rotation.y = m.hd;
  }
  // The young: never far from their mother, and sometimes a mad dash about, playing.
  if (m.young) {
    if (!m.mom || m.mom.dead || m.mom.young) m.mom = mobs.find((o) => o !== m && o.kind === m.kind && !o.young && !o.dead && Math.hypot(o.x - m.x, o.z - m.z) < 25 * U) || null;
    const mo = m.mom;
    if (mo && calm) {
      const d = Math.hypot(mo.x - m.x, mo.z - m.z);
      if (mo.sleeping) { if (d > 1.6 * U) { m.tx = mo.x + 0.8 * U; m.tz = mo.z; } else { m.sleeping = true; } }
      else if (d > 4 * U) { m.tx = mo.x + (Math.random() - 0.5) * 2 * U; m.tz = mo.z + (Math.random() - 0.5) * 2 * U; m.wait = 0; }
      else if ((m.playT = (m.playT ?? 5 + Math.random() * 10) - dt) <= 0) { m.playT = 8 + Math.random() * 14; const a = Math.random() * Math.PI * 2; m.tx = mo.x + Math.sin(a) * 3.5 * U; m.tz = mo.z + Math.cos(a) * 3.5 * U; m.rush = 1.2; m.wait = 0; }
    }
  }
  // Rain: a good shake now and then.
  if (calm && !moving && W.now > 0.5 && !NO_SLEEP_DOWN.has(m.kind) && Math.random() < dt / 25) m.shakeT = 0.7;
  return false;
}
/// Is there water at the top of this column, near height y0 (a river, a pond, the sea)?
function wetAt(x, z, y0) {
  for (let y = y0 + 3; y >= y0 - 8; y--) { const b = world.get(x, y, z); if (IS_WATER[b]) return true; if (b && !IS_CROSS[b]) return false; }
  return false;
}
/// The nearest bank to drink from: [standX, standZ, waterX, waterZ], or null if there's no water near.
function findDrink(m) {
  const x0 = Math.floor(m.x), z0 = Math.floor(m.z), y0 = Math.floor(m.y);
  for (let r = 2; r <= 28; r += 2) for (let k = 0; k < r * 4; k++) {
    const a = k / (r * 4) * Math.PI * 2, x = Math.floor(x0 + Math.cos(a) * r), z = Math.floor(z0 + Math.sin(a) * r);
    if (!wetAt(x, z, y0)) continue;
    // A dry square beside it, not far below or above the animal, to stand on.
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const sx = x + dx, sz = z + dz;
      if (wetAt(sx, sz, y0)) continue;
      const g = world.groundY(sx, sz, y0 + 4);
      if (Math.abs(g - y0) <= 4) return [sx + 0.5, sz + 0.5, x + 0.5, z + 0.5];
    }
  }
  return null;
}
/// Little things on top of the walk: a stretch on waking, a shake in the rain, a gazelle's springing leaps, a hunter low
/// to the ground.
function lifeTouches(m, sp0, dt) {
  const size = sizeOf(sp0), t = performance.now() / 1000;
  if (m.stretchT > 0) { m.stretchT -= dt; const k = Math.sin((1 - m.stretchT / 1.2) * Math.PI); m.g.rotation.x = -0.18 * k; m.g.position.y -= 0.06 * size * k; }
  else if (m.shakeT > 0) { m.shakeT -= dt; m.g.rotation.z = Math.sin(t * 45) * 0.14 * (m.shakeT / 0.7); }
  else if (m.g.rotation.z) m.g.rotation.z = 0;
  if (STOT.has(m.kind) && (m.flee > 0 || m.escapeFrom) && m.spd > 1) m.g.position.y += Math.abs(Math.sin(t * 7 + m.seed)) * 0.55 * size;
  if (m.creep) m.g.position.y -= 0.14 * size;
  if (m.hop) { m.hop.t += dt; const k = m.hop.t / m.hop.dur; if (k >= 1) m.hop = null; else { m.g.position.y += Math.sin(k * Math.PI) * 0.35 * size; m.g.rotation.x = -Math.sin(k * Math.PI) * 0.25; } }
}
/// A frightened sea turtle walks to the nearest water and swims out.
function goToSea(m) {
  const x0 = Math.floor(m.x), z0 = Math.floor(m.z);
  for (let r = 1; r <= 30; r++) for (let k = 0; k < r * 8; k++) {
    const a = k / (r * 8) * Math.PI * 2, x = Math.floor(x0 + Math.cos(a) * r), z = Math.floor(z0 + Math.sin(a) * r);
    if (!world.hasWater(x, z) || world.groundY(x, z) >= WL) continue;
    const l = Math.hypot(x - m.x, z - m.z) || 1;
    m.toSea = { n: 3, dx: (x - m.x) / l, dz: (z - m.z) / l }; m.tx = x + 0.5; m.tz = z + 0.5; m.wait = 0; m.flee = 0;
    return;
  }
  m.flee = 3;
}
/// A parrot takes off away from you, flies a long loop and lands somewhere else.
function takeOff(m) {
  const a = Math.atan2(m.x - P.x, m.z - P.z) + (Math.random() - 0.5);
  m.fly = { t: 0, a, base: m.y, turn: (Math.random() < 0.5 ? -1 : 1) * 0.25 };
}
function flyMob(m, dt) {
  const f = m.fly, sp = SPECIES[m.kind].fast;
  f.t += dt; f.a += f.turn * dt;
  m.x += Math.sin(f.a) * sp * dt; m.z += Math.cos(f.a) * sp * dt;
  m.x = Math.max(3, Math.min(world.n - 3, m.x)); m.z = Math.max(3, Math.min(world.n - 3, m.z));
  const g = world.groundY(Math.floor(m.x), Math.floor(m.z));
  // (test 45) A bird that doesn't live in trees doesn't come down on top of one: it flies on until there's open ground
  // below (it had landed on the canopy, been set down on the soil, taken fright and flown up into the trees again).
  if (f.t > 6.8 && !ARBOREAL.has(m.kind) && (f.over = (f.over || 0) + dt) < 40) {
    const top = world.get(Math.floor(m.x), Math.floor(g - 0.5), Math.floor(m.z));
    if (notGround(top)) f.t = 6.8;
  }
  const up = f.t < 7 ? Math.min(8, f.t * 3) : Math.max(0, 8 - (f.t - 7) * 2.5);
  m.y = Math.max(g, Math.max(g, f.base) + up);
  m.g.rotation.y = f.a;
  // Birds bank into their turns, glide between bursts of flapping, and flare their wings to land.
  f.turn += (Math.random() - 0.5) * dt * 0.6; f.turn = Math.max(-0.6, Math.min(0.6, f.turn));
  m.g.rotation.z = -f.turn * 0.9;
  const landing = f.t > 7 && m.y < g + 2.5, gliding = !landing && f.t > 2 && Math.sin(f.t * 0.9 + m.seed) > 0.3;
  const flap = gliding ? 0.25 : Math.sin(f.t * (landing ? 30 : 22)) * (landing ? 1.1 : 0.9);
  m.wings.forEach((w, i) => { w.rotation.z = i ? -flap : flap; });
  m.g.position.set(m.x, m.y, m.z);
  if (f.t > 7 && m.y <= g + 0.01) { m.fly = null; m.home = [m.x, m.z]; m.tx = m.x; m.tz = m.z; m.wait = 2; m.hd = f.a; m.v = 0; m.g.rotation.z = 0; m.wings.forEach((w) => { w.rotation.z = 0; }); }
}
// ---------- animals have young ----------
// Two or more grown animals of the same kind close together now and then have a baby (a lamb, a calf, a piglet…),
// as long as there's room: at most ten of a kind in one place. Animals kept near your camp stay when you travel, and are saved.
const YOUNG = { sheep: 'lamb', cow: 'calf', pig: 'piglet', chicken: 'chick', goat: 'kid', camel: 'camel calf', mouflon: 'lamb', aurochs: 'calf', boar: 'piglet', junglefowl: 'chick', bezoar: 'kid', wildCamel: 'camel calf', guanaco: 'chulengo' };
const isKept = (m) => G.camp && (Math.hypot(m.home[0] - G.camp.spawn[0], m.home[1] - G.camp.spawn[1]) < 30 || G.villagers.some((v) => v.work?.type === 'pen' && Math.abs(m.home[0] - v.work.site[0] - 4.5) < 4 && Math.abs(m.home[1] - v.work.site[1] - 3.5) < 3));
let breedT = 30;
function breed() {
  breedT -= 3;
  if (breedT > 0) return;
  breedT = 20;
  if (mobs.length >= 64) return;
  const now = G.clock;
  for (const m of mobs) {
    if (m.dead || m.young || (m.tame && !isKept(m)) || (WILD[m.kind]?.temper === 'fight' && !m.tame) || now - m.bred < 180 || Math.random() > 0.3) continue;
    const mate = mobs.find((o) => o !== m && o.kind === m.kind && !o.dead && !o.young && now - o.bred >= 180 && Math.hypot(o.x - m.x, o.z - m.z) < 5
      && (!SEXED(m.kind) || !sexOf(m.kind, m.vr) || !sexOf(o.kind, o.vr) || sexOf(m.kind, m.vr) !== sexOf(o.kind, o.vr)));   // (a male and a female)
    if (!mate) continue;
    if (mobs.filter((o) => o.kind === m.kind && Math.hypot(o.x - m.x, o.z - m.z) < 12).length >= 10) continue;
    m.bred = mate.bred = now;
    const baby = addMob(m.kind, (m.x + mate.x) / 2, (m.z + mate.z) / 2, true, SEXED(m.kind) ? (Math.random() < 0.5 ? 'male' : 'female') : Math.random() < 0.5 ? m.vr : mate.vr);
    baby.home = [...m.home]; if (m.tame && mate.tame) baby.tame = true;   // born to your tame animals: tame from the start
    if (Math.hypot(m.x - P.x, m.z - P.z) < 30) toast(`A baby ${YOUNG[m.kind] || m.kind} was born!`);
    if (isKept(baby)) scheduleSave();
    return;   // one at a time
  }
}
// ---------- making a twin of an animal that is yours ----------
// Only an animal you have tamed, never a wild one, and only three twins from the same animal in one day.
// The twin arrives full-grown, already tame, and keeps its own count, so a herd grows quickly but not endlessly.
const CLONES_A_DAY = 3;
const today = () => Math.floor(G.clock / 1440);
/// Has this animal got a twin left in it today?
const canTwin = (m) => !!m.tame && !m.dead && !m.young && (m.cloneDay !== today() || (m.clones || 0) < CLONES_A_DAY);
function cloneAnimal(m) {
  const name = mobName(m);
  if (!m.tame) { message(`The ${name} is wild. Only animals you have tamed will stand still for this — hold out some food and press X first.`); return; }
  if (m.dead || m.young) { message(`Wait until the ${name} has grown up.`); return; }
  if (m.cloneDay !== today()) { m.cloneDay = today(); m.clones = 0; }
  if (m.clones >= CLONES_A_DAY) { message(`That ${name} has had its ${CLONES_A_DAY} twins for today. It can make more tomorrow morning.`); return; }
  // A kindness to the frame rate, not a rule: don't pile forty of one animal into one field.
  if (mobs.length >= 48 || mobs.filter((o) => !o.dead && o.kind === m.kind && Math.hypot(o.x - m.x, o.z - m.z) < 14).length >= 12) {
    message(`There are too many ${name}s here already. Take one somewhere else first.`);
    return;
  }
  // Stand the twin beside its parent, on the first clear spot going round it.
  const sp = SPECIES[m.kind], r = mobR(sp), h = mobH(sp);
  let spot = null;
  for (let k = 0; k < 12 && !spot; k++) {
    const a = (k / 12) * Math.PI * 2, nx = m.x + Math.cos(a) * 1.6, nz = m.z + Math.sin(a) * 1.6;
    const gy = world.groundY(Math.floor(nx), Math.floor(nz));
    if (Math.abs(gy - m.y) <= 1.2 && roomFor(nx, nz, gy, r, h)) spot = [nx, nz];
  }
  if (!spot) { message(`There is no room beside the ${name} for another one.`); return; }
  m.clones++;
  const twin = addMob(m.kind, spot[0], spot[1], false, m.vr);
  twin.tame = true; twin.home = [...m.home]; twin.flee = 0; twin.angry = 0;
  // A twin has used up its own day the moment it arrives, so pressing T over and over doesn't
  // turn one horse into a field of them in twenty seconds. Tomorrow it can make three of its own.
  twin.cloneDay = today(); twin.clones = CLONES_A_DAY;
  saddle(twin, false);
  sound.play('tame');
  hearts(m);
  const left = CLONES_A_DAY - m.clones;
  message(`A twin ${name}! ${left ? `This one can make ${left} more today.` : 'That is its three for today.'}`);
  if (!G.talked.has('_clone')) { G.talked.add('_clone'); addStars(1, 'You made a twin!'); }
  scheduleSave();
}
/// A little puff of hearts over an animal, so you can see something happened.
function hearts(m) {
  const g = new THREE.Group();
  for (let k = 0; k < 5; k++) {
    const s = boxMesh(0.12, 0.12, 0.02, 0xe8427a, (Math.random() - 0.5) * 0.7, Math.random() * 0.3, (Math.random() - 0.5) * 0.7);
    g.add(s);
  }
  g.position.set(m.x, m.y + (SPECIES[m.kind].size ? SPECIES[m.kind].size[1] : 1) + 0.5, m.z);
  entityGroup.add(g);
  const t0 = performance.now();
  const rise = () => {
    const k = (performance.now() - t0) / 900;
    if (k >= 1) { entityGroup.remove(g); return; }
    g.position.y += 0.009;
    g.children.forEach((c, i) => { c.material.opacity = 1 - k; c.material.transparent = true; c.rotation.z = Math.sin(k * 6 + i) * 0.4; });
    requestAnimationFrame(rise);
  };
  rise();
}
function hitMob(m, dmgIn) {
  m.annoyed = 20;
  if (ABILITY[m.kind]?.hit?.(m)) return;   // (armour, a dropped tail…: the blow does nothing)
  ABILITY[m.kind]?.struck?.(m);            // (a sting back, the whole pack…)
  sound.play('hit');
  const dmg = dmgIn ?? toolDamage(heldTool());
  m.hp -= dmg; P.swing = 0.25;
  // Each animal answers in its own way: some fight back, some run, a parrot flies off, a turtle heads for the sea.
  const temper = SPECIES[m.kind].temper || 'flee';
  if (temper === 'fight' && m.hp > 0) { if (!(m.angry > 0)) { m.angry = 12; m.bites = 0; m.biteT = 0.6; if (!G.talked.has('wild:' + m.kind)) { G.talked.add('wild:' + m.kind); showCard(`The ${mobName(m)} is fighting back!`, 'Wild animals', SPECIES[m.kind].fact + '\n\nRun, or keep hitting it with a sword or spear. It bites twice at most, then gives up.'); } else message(`The ${mobName(m)} is fighting back! Run, or fight it with a sword.`); } }
  else if (temper === 'fly') takeOff(m);
  else if (temper === 'sea') goToSea(m);
  else if (!(m.angry > 0)) m.flee = 2.5;
  m.g.traverse((o) => { if (o.material) { o.material.emissive?.setRGB(0.8, 0.1, 0.1); setTimeout(() => o.material.emissive?.setRGB(0, 0, 0), 160); } });
  if (m.hp <= 0) mobDies(m);
}
function mobDies(m) {
  if (m.dead) return;
  m.dead = true;
  griffonFell(m);
  const g = m.g, t0 = performance.now();
  const fall = () => { const k = Math.min((performance.now() - t0) / 350, 1); g.rotation.z = k * Math.PI / 2; if (k < 1) requestAnimationFrame(fall); else setTimeout(() => entityGroup.remove(g), 700); };
  fall();
  for (const [id, a, b] of SPECIES[m.kind].drops) { const n = a + Math.floor(Math.random() * (b - a + 1)); if (n) dropItem(id, n, m.x, m.y + 0.6, m.z, 1.6); }
  const i = mobs.indexOf(m); if (i >= 0) mobs.splice(i, 1);
}


// ---------- sea creatures: fish in schools, sea turtles and jellyfish ----------
const swimmers = [];
// (test 45: the table of sea creatures and fish is in fish.js)
const fishMat = new Map();
function fmat(color, opts = {}) { const k = color + JSON.stringify(opts); let m = fishMat.get(k); if (!m) { m = new THREE.MeshLambertMaterial({ color, ...opts }); fishMat.set(k, m); } return m; }
function fbox(w, h, d, color, x, y, z, opts) { const m = new THREE.Mesh(boxUvs(new THREE.BoxGeometry(w, h, d)), fmat(color, opts)); m.position.set(x, y, z); return m; }
function makeSwimmer(kind) {
  const f = FISH[kind], g = new THREE.Group(), L = f.len;
  let tail = null, fins = [];
  if (kind === 'turtle') {
    g.add(fbox(0.75, 0.22, 0.95, f.shell, 0, 0, 0));
    g.add(fbox(0.6, 0.12, 0.8, 0x8a6a3a, 0, 0.14, 0));
    g.add(fbox(0.26, 0.2, 0.3, f.body, 0, 0.02, 0.6));
    g.add(fbox(0.05, 0.05, 0.02, 0x111111, -0.09, 0.07, 0.75)); g.add(fbox(0.05, 0.05, 0.02, 0x111111, 0.09, 0.07, 0.75));
    for (const [x, z, l] of [[-0.5, 0.25, 0.5], [0.5, 0.25, 0.5], [-0.42, -0.35, 0.3], [0.42, -0.35, 0.3]]) { const p = new THREE.Group(); p.position.set(x, 0, z); p.add(fbox(l, 0.05, 0.2, f.body, Math.sign(x) * l / 2, 0, 0)); g.add(p); fins.push(p); }
  } else if (kind === 'dolphin' || kind === 'shark') {
    // A dolphin: a grey back, a pale belly, a beak and a curved fin; its tail beats up and down. A shark: a tall fin,
    // a pointed snout, gills, and a tail with a long upper lobe that beats from side to side.
    const sh = kind === 'shark', dark = sh ? 0x46546a : 0x55636f;
    g.add(fbox(L * 0.22, L * 0.24, L * 0.66, f.body, 0, 0, 0));
    g.add(fbox(L * 0.18, L * 0.07, L * 0.58, f.stripe, 0, -L * 0.1, 0.02));
    g.add(fbox(L * 0.17, L * 0.17, L * 0.16, f.body, 0, sh ? -0.02 : 0.03, L * 0.38));
    g.add(fbox(L * 0.07, L * 0.07, L * 0.14, sh ? f.body : f.stripe, 0, -L * 0.05, L * 0.5));
    g.add(fbox(L * 0.03, L * (sh ? 0.22 : 0.13), L * 0.13, dark, 0, L * (sh ? 0.21 : 0.17), -L * 0.04));
    for (const s2 of [-1, 1]) g.add(fbox(0.05, 0.05, 0.03, 0x111111, s2 * L * 0.085, L * 0.02, L * 0.44));
    if (sh) for (let k = 0; k < 3; k++) for (const s2 of [-1, 1]) g.add(fbox(0.01, L * 0.08, 0.02, 0x2a3440, s2 * L * 0.11, 0, L * (0.26 - k * 0.035)));
    for (const s2 of [-1, 1]) { const p = new THREE.Group(); p.position.set(s2 * L * 0.1, -L * 0.08, L * 0.18); p.add(fbox(L * 0.2, L * 0.025, L * 0.1, dark, s2 * L * 0.09, 0, 0)); g.add(p); fins.push(p); }
    tail = new THREE.Group(); tail.position.z = -L * 0.34;
    tail.add(fbox(L * 0.12, L * 0.12, L * 0.16, f.body, 0, 0, -L * 0.06));
    if (sh) { tail.add(fbox(L * 0.03, L * 0.3, L * 0.12, dark, 0, L * 0.12, -L * 0.16)); tail.add(fbox(L * 0.03, L * 0.14, L * 0.08, dark, 0, -L * 0.07, -L * 0.15)); }
    else tail.add(fbox(L * 0.34, L * 0.03, L * 0.1, dark, 0, 0, -L * 0.16));
    g.add(tail);
  } else if (kind === 'octopus') {
    // An octopus: a soft round body, two big eyes, and eight arms. Its own skin colour, so it can change it.
    const skin = new THREE.MeshLambertMaterial({ color: f.body });
    const box = (w, h, d, x, y, z) => { const m = new THREE.Mesh(boxUvs(new THREE.BoxGeometry(w, h, d)), skin); m.position.set(x, y, z); return m; };
    g.add(box(L * 0.5, L * 0.55, L * 0.6, 0, L * 0.18, -L * 0.1));
    for (const s2 of [-1, 1]) g.add(fbox(0.06, 0.06, 0.04, 0x111111, s2 * L * 0.22, L * 0.05, L * 0.18));
    tail = new THREE.Group(); tail.position.set(0, -L * 0.1, L * 0.05);
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2, arm = new THREE.Group(); arm.rotation.y = a; arm.add(box(L * 0.08, L * 0.06, L * 0.7, 0, -L * 0.05, L * 0.35)); tail.add(arm); }
    g.add(tail);
    g.userData.skin = skin;
  } else if (kind === 'jellyfish') {
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), fmat(f.body, { transparent: true, opacity: 0.6, emissive: 0x552244 }));
    g.add(bell); tail = bell;
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; g.add(fbox(0.025, 0.5, 0.025, 0xf7c6e6, Math.cos(a) * 0.14, -0.25, Math.sin(a) * 0.14, { transparent: true, opacity: 0.5 })); }
  } else if (kind === 'squid') {
    // A squid: a pointed mantle, two side fins and a crown of tentacles trailing behind.
    g.add(fbox(L * 0.42, L * 0.42, L * 0.9, f.body, 0, 0, -L * 0.1));
    g.add(fbox(L * 0.26, L * 0.26, L * 0.3, f.body, 0, 0, -L * 0.68));
    for (const s of [-1, 1]) g.add(fbox(L * 0.3, L * 0.06, L * 0.34, f.stripe, s * L * 0.3, 0, -L * 0.5));
    for (const s of [-1, 1]) g.add(fbox(0.045, 0.05, 0.03, 0x111111, s * L * 0.19, L * 0.1, L * 0.3));
    tail = new THREE.Group(); tail.position.z = L * 0.34;
    for (let k = 0; k < 8; k++) {
      const a = k / 8 * Math.PI * 2;
      tail.add(fbox(L * 0.05, L * 0.05, L * 0.55, f.stripe, Math.cos(a) * L * 0.12, Math.sin(a) * L * 0.12, L * 0.26));
    }
    g.add(tail);
  } else if (kind === 'pufferfish') {
    // Blown up into a prickly ball.
    g.add(fbox(L * 0.9, L * 0.85, L * 0.95, f.body, 0, 0, 0));
    for (const [sx, sy, sz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, -1], [0.7, 0.7, 0], [-0.7, 0.7, 0], [0.7, -0.7, 0], [-0.7, -0.7, 0]])
      g.add(fbox(L * 0.1, L * 0.1, L * 0.1, f.stripe, sx * L * 0.5, sy * L * 0.48, sz * L * 0.52));
    for (const s of [-1, 1]) g.add(fbox(0.05, 0.055, 0.03, 0x111111, s * L * 0.26, L * 0.14, L * 0.46));
    tail = new THREE.Group(); tail.position.z = -L * 0.48;
    tail.add(fbox(L * 0.06, L * 0.34, L * 0.26, f.stripe, 0, 0, -L * 0.12));
    g.add(tail);
  } else if (kind === 'sailfish') {
    // The fastest fish in the sea, with a great sail along its back and a bill like a spear.
    g.add(fbox(L * 0.2, L * 0.3, L * 0.78, f.body, 0, 0, 0));
    g.add(fbox(L * 0.1, L * 0.16, L * 0.26, f.body, 0, 0, L * 0.46));
    g.add(fbox(L * 0.04, L * 0.04, L * 0.36, f.stripe, 0, 0, L * 0.72));
    g.add(fbox(L * 0.03, L * 0.34, L * 0.58, f.stripe, 0, L * 0.3, -L * 0.02));
    for (const s of [-1, 1]) { const p = new THREE.Group(); p.position.set(s * L * 0.1, -L * 0.08, L * 0.1); p.add(fbox(L * 0.22, L * 0.03, L * 0.14, f.stripe, s * L * 0.11, 0, 0)); g.add(p); fins.push(p); }
    for (const s of [-1, 1]) g.add(fbox(0.05, 0.05, 0.03, 0x111111, s * L * 0.1, L * 0.06, L * 0.55));
    tail = new THREE.Group(); tail.position.z = -L * 0.4;
    tail.add(fbox(L * 0.04, L * 0.42, L * 0.24, f.stripe, 0, 0, -L * 0.1));
    g.add(tail);
  } else if (f.shape === 'eel') {
    // A moray: a long spotted body in three pieces that waves, a gaping mouth.
    for (let k = 0; k < 3; k++) g.add(fbox(L * 0.14, L * 0.16, L * 0.32, f.body, 0, 0, L * (0.2 - k * 0.3)));
    for (let k = 0; k < 6; k++) g.add(fbox(L * 0.145, 0.03, 0.04, f.spots, 0, L * 0.06, L * (0.3 - k * 0.12)));
    g.add(fbox(L * 0.12, L * 0.05, L * 0.1, 0xe8d8c0, 0, -L * 0.07, L * 0.38));
    for (const s2 of [-1, 1]) g.add(fbox(0.03, 0.03, 0.03, 0xe8e040, s2 * L * 0.07, L * 0.05, L * 0.34));
    tail = new THREE.Group(); tail.position.z = -L * 0.35; tail.add(fbox(L * 0.1, L * 0.14, L * 0.3, f.body, 0, 0, -L * 0.15)); g.add(tail);
  } else if (f.shape === 'ray') {
    // A manta ray: a flat diamond, black above and white below, with two great wing fins and a thin tail.
    g.add(fbox(L * 0.32, L * 0.08, L * 0.5, f.body, 0, 0, 0)); g.add(fbox(L * 0.3, L * 0.02, L * 0.46, f.stripe, 0, -L * 0.045, 0));
    for (const s2 of [-1, 1]) { const p = new THREE.Group(); p.position.set(s2 * L * 0.15, 0, 0); p.add(fbox(L * 0.34, L * 0.03, L * 0.32, f.body, s2 * L * 0.17, 0, -L * 0.02)); g.add(p); fins.push(p); g.add(fbox(L * 0.04, L * 0.04, L * 0.12, f.body, s2 * L * 0.1, 0, L * 0.3)); }
    tail = new THREE.Group(); tail.position.z = -L * 0.25; tail.add(fbox(0.03, 0.03, L * 0.4, f.body, 0, 0, -L * 0.2)); g.add(tail);
  } else if (f.shape === 'seahorse') {
    // A seahorse stands up in the water: a horse's head, a pot belly, a tail curled under it.
    g.add(fbox(L * 0.35, L * 0.55, L * 0.32, f.body, 0, 0, 0)); g.add(fbox(L * 0.28, L * 0.25, L * 0.45, f.body, 0, L * 0.38, L * 0.12));
    g.add(fbox(L * 0.12, L * 0.12, L * 0.3, f.body, 0, L * 0.36, L * 0.42)); g.add(fbox(0.012, 0.012, 0.012, 0x111111, L * 0.15, L * 0.42, L * 0.2));
    tail = new THREE.Group(); tail.position.y = -L * 0.28; tail.add(fbox(L * 0.16, L * 0.4, L * 0.16, f.stripe, 0, -L * 0.2, -L * 0.04)); g.add(tail);
  } else {
    g.add(fbox(L * 0.32, L * 0.55, L, f.body, 0, 0, 0));
    if (f.bars) for (let k = 0; k < 4; k++) g.add(fbox(L * 0.33, L * 0.3, L * 0.06, f.bars, 0, L * 0.1, L * (0.25 - k * 0.15)));
    if (f.spots) for (let k = 0; k < 5; k++) g.add(fbox(L * 0.33, L * 0.06, L * 0.06, f.spots, 0, L * (0.15 - (k % 2) * 0.2), L * (0.3 - k * 0.14)));
    if (f.whiskers) for (const s2 of [-1, 1]) g.add(fbox(0.015, 0.015, L * 0.25, f.whiskers, s2 * L * 0.08, -L * 0.2, L * 0.55));
    if (f.fin) for (const zz of [-0.3, -0.38]) { g.add(fbox(L * 0.04, L * 0.08, L * 0.05, f.fin, 0, L * 0.3, L * zz)); g.add(fbox(L * 0.04, L * 0.08, L * 0.05, f.fin, 0, -L * 0.3, L * zz)); }
    if (f.shape === 'sword') g.add(fbox(L * 0.04, L * 0.04, L * 0.45, f.body, 0, L * 0.05, L * 0.7));
    if (f.shape === 'flying') for (const s2 of [-1, 1]) { const p = new THREE.Group(); p.position.set(s2 * L * 0.16, L * 0.1, L * 0.15); p.add(fbox(L * 0.7, 0.01, L * 0.45, 0x8ab0d8, s2 * L * 0.35, 0, -L * 0.15, { transparent: true, opacity: 0.8 })); g.add(p); fins.push(p); }
    if (kind === 'clownfish') for (const z of [-0.18, 0.12]) g.add(fbox(L * 0.34, L * 0.57, L * 0.12, f.stripe, 0, 0, z * L * 2));
    else g.add(fbox(L * 0.33, L * 0.12, L * 0.8, f.stripe, 0, -L * 0.18, 0));
    g.add(fbox(L * 0.06, L * 0.3, L * 0.3, f.body, 0, L * 0.38, -L * 0.05));
    g.add(fbox(0.03, 0.04, 0.04, 0x111111, -L * 0.17, L * 0.08, L * 0.32)); g.add(fbox(0.03, 0.04, 0.04, 0x111111, L * 0.17, L * 0.08, L * 0.32));
    tail = new THREE.Group(); tail.position.z = -L / 2;
    tail.add(fbox(L * 0.06, L * 0.5, L * 0.32, kind === 'blueTang' ? f.stripe : f.body, 0, 0, -L * 0.14));
    g.add(tail);
  }
  return { g, tail, fins };
}
function waterDepthAt(x, z) { let d = 0; for (let y = WL - 1; y > 0 && IS_WATERY[world.get(x, y, z)]; y--) d++; return d; }
let swimT = 0;
// ---------- the griffons that guard their nests ----------
// There are only a handful of nests in the world, all on the highest peaks. Climb up to one and the
// griffon comes for you. Get past it and the golden egg is yours.
let nestT = 0;
function guardNests(dt) {
  nestT -= dt;
  if (nestT > 0) return;
  nestT = 2;
  if (P.y < WL + 16) return;                       // nests are only found high in the mountains
  if (mobs.some((m) => m.kind === 'griffon' && !m.dead && Math.hypot(m.x - P.x, m.z - P.z) < 80)) return;
  const px = Math.floor(P.x), pz = Math.floor(P.z);
  for (let dz = -22; dz <= 22; dz += 2) for (let dx = -22; dx <= 22; dx += 2) {
    const x = px + dx, z = pz + dz;
    if (!world.inb(x, z)) continue;
    const gy = world.groundY(x, z);
    if (world.get(x, gy - 1, z) !== 156 && world.get(x, gy, z) !== 156) continue;
    const [mx, mz] = world.nearestLand(x + 5, z + 5);
    const g = addMob('griffon', mx + 0.5, mz + 0.5);
    if (g) {
      g.angry = 40; g.bites = 0; g.tx = P.x; g.tz = P.z;
      message('A griffon comes screaming down off the rocks — you are too near its nest!');
      sound.play('hurt');
      if (!G.talked.has('_griffon')) {
        G.talked.add('_griffon');
        showCard('A griffon!', 'The guardian of the nest', SPECIES.griffon.fact + '\n\nIts nest holds a golden egg. Break the nest open and the egg is yours — but you will have to get past the griffon first.');
      }
    }
    return;
  }
}
// ---------- the griffons of Atlantis ----------
// Three griffons circle high over the sea where Atlantis sank. Sail or swim near and they dive at you, again and again.
// Beat all three and they leave you alone for a while.
let atlT = 0, atlBeaten = -1e9;
function guardAtlantis(dt) {
  atlT -= dt; if (atlT > 0) return; atlT = 1;
  const at = MAPS[world.mapId].atlantis; if (!at) return;
  const cx = at[0] / HPB, cz = at[1] / HPB, d = Math.hypot(P.x - cx, P.z - cz);
  const guards = mobs.filter((m) => m.guard && !m.dead);
  if (d > 700) { for (const m of guards) { m.dead = true; entityGroup.remove(m.g); } return; }
  if (guards.length || performance.now() - atlBeaten < 600000 || d > 520) return;
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI * 2 / 3, r = 90 + i * 25;
    const m = addMob('griffon', cx + Math.cos(a) * r, cz + Math.sin(a) * r);
    m.guard = { cx, cz, a, r, h: 26 + i * 6, vx: 0, vy: 0, vz: 0, cool: 2 + i * 1.5, t: 0 };
    m.y = WL + m.guard.h; m.hp = 30;
  }
  if (!G.talked.has('_atlGriffons')) {
    G.talked.add('_atlGriffons');
    showCard('Griffons!', 'The guardians of Atlantis', 'Three griffons circle over the sea here. They guard the sunken city of Atlantis, and they dive at anyone who comes near.\n\nFight back (a bow is best), or dive deep under the water where they cannot follow.');
  }
}
function guardFly(m, dt) {
  const g = m.guard, sp0 = SPECIES[m.kind];
  g.t += dt; g.cool = Math.max(0, g.cool - dt);
  const near = Math.hypot(P.x - g.cx, P.z - g.cz) < g.r + 140, exposed = P.y > WL - 2.5 * U;   // deep under water you're safe
  let tx, ty, tz, speed;
  const other = mobs.some((o) => o !== m && o.guard && !o.dead && o.guard.diving);   // they take turns
  if (near && exposed && g.cool <= 0 && (g.diving || !other)) { tx = P.x; ty = P.y + 1.1 * U; tz = P.z; speed = 15 * U; g.diving = true; }
  else { g.a += dt * 0.3; tx = g.cx + Math.cos(g.a) * g.r; tz = g.cz + Math.sin(g.a) * g.r; ty = WL + g.h; speed = 9 * U; g.diving = false; }
  const dx = tx - m.x, dy = ty - m.y, dz = tz - m.z, L = Math.hypot(dx, dy, dz) || 1, k = Math.min(1, dt * (g.diving ? 2.6 : 1.4));
  g.vx += (dx / L * speed - g.vx) * k; g.vy += (dy / L * speed - g.vy) * k; g.vz += (dz / L * speed - g.vz) * k;
  m.x += g.vx * dt; m.y += g.vy * dt; m.z += g.vz * dt;
  const floor = Math.max(world.groundY(Math.floor(m.x), Math.floor(m.z)), WL) + 1;
  if (m.y < floor) { m.y = floor; g.vy = Math.abs(g.vy); }
  const hd = Math.atan2(g.vx, g.vz), turn = Math.atan2(Math.sin(hd - m.hd), Math.cos(hd - m.hd));
  m.hd = hd; m.g.rotation.y = hd;
  m.g.rotation.z += (-Math.max(-0.6, Math.min(0.6, turn / Math.max(dt, 1e-3) * 0.15)) - m.g.rotation.z) * Math.min(1, dt * 4);
  m.g.rotation.x = Math.max(-0.5, Math.min(0.6, -Math.atan2(g.vy, Math.hypot(g.vx, g.vz)) * 0.7));
  const flap = g.diving ? 0.25 : Math.sin(g.t * 7) * 0.9;
  m.wings.forEach((w, i) => { w.rotation.z = (i ? -1 : 1) * flap; });
  m.legs.forEach((l) => { l.rotation.x = 0.9; });
  if (m.tail) m.tail.rotation.x = -0.4;
  m.g.position.set(m.x, m.y, m.z);
  // A strike: claws and beak, then up and away to come round again.
  if (g.diving && Math.hypot(P.x - m.x, P.y + 1 * U - m.y, P.z - m.z) < 2.2 * U) {
    hurt(2, m, 'griffon'); sound.play('hurt'); g.cool = 6 + Math.random() * 4; g.vy = 10 * U; g.diving = false;
  }
}
function griffonFell(m) {
  if (!m.guard) return;
  if (!mobs.some((o) => o.guard && !o.dead && o !== m)) { atlBeaten = performance.now(); addStars(1, 'You beat the griffons of Atlantis!'); }
}
function spawnSwimmers(dt) {
  swimT -= dt;
  if (swimT > 0) return;
  swimT = 1.2;
  for (let i = swimmers.length - 1; i >= 0; i--) { const f = swimmers[i]; if (Math.hypot(f.x - P.x, f.z - P.z) > 64) { entityGroup.remove(f.g); swimmers.splice(i, 1); } }
  if (swimmers.length > 46) return;
  const a = Math.random() * Math.PI * 2, d = 10 + Math.random() * 22;
  const x = Math.floor(P.x + Math.cos(a) * d), z = Math.floor(P.z + Math.sin(a) * d);
  if (!world.inb(x, z)) return;
  const depth = waterDepthAt(x, z);
  if (depth < 2) return;
  const warm = z > world.n * 0.5, r = Math.random();
  let kind = 'sardine';
  // Warm seas: reef fish, turtles, jellyfish, and now squid, pufferfish and the odd sailfish out in the deep.
  if (warm) {
    kind = r < 0.2 ? 'clownfish' : r < 0.38 ? 'blueTang' : r < 0.54 ? 'yellowTang' : r < 0.63 && depth >= 4 ? 'turtle'
      : r < 0.71 && depth >= 5 ? 'jellyfish' : r < 0.8 ? 'squid' : r < 0.87 && depth >= 4 ? 'pufferfish'
        : r < 0.92 && depth >= 6 ? 'sailfish' : 'sardine';
  } else kind = r < 0.1 && depth >= 5 ? 'jellyfish' : r < 0.22 ? 'squid' : r < 0.28 && depth >= 6 ? 'sailfish' : 'sardine';
  // (test 41) Dolphins all over the sea, an octopus on the bottom, a shark now and then far out.
  const r2 = Math.random();
  if (r2 < 0.07 && depth >= 5) kind = 'dolphin'; else if (r2 < 0.11) kind = 'octopus'; else if (r2 < 0.13 && depth >= 7) kind = 'shark';
  // (test 44) And the newer fish, where each lives: rivers and lakes get freshwater fish only.
  const here = sample(MAPS.world, x / KM, z / KM), fresh = here.river < 0.45 && !(here.e < -6), land = landAt(x / KM, z / KM);
  const fit = Object.entries(FISH).filter(([, s2]) => s2.where === (fresh ? 'fresh' : 'sea') && (!s2.lands || s2.lands.includes(land)) && depth >= (s2.deep || 2));
  if (fresh ? fit.length : fit.length && Math.random() < 0.45) kind = fit[Math.floor(Math.random() * fit.length)][0];
  else if (fresh) return;
  const f = FISH[kind], count = f.school[0] + Math.floor(Math.random() * (f.school[1] - f.school[0] + 1));
  const y = WL - 1.5 - Math.random() * Math.max(0, depth - 2);
  let leader = null;
  for (let k = 0; k < count; k++) {
    const m = makeSwimmer(kind);
    const fish = { kind, x: x + 0.5 + (Math.random() - 0.5) * 2, y: y + (Math.random() - 0.5) * 0.6, z: z + 0.5 + (Math.random() - 0.5) * 2, vx: 0, vy: 0, vz: 0, tx: x, ty: y, tz: z, wait: 0, t: Math.random() * 10, leader, off: [(Math.random() - 0.5) * 2.2, (Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 2.2], ...m };
    if (!leader) leader = fish;
    fish.g.userData.entity = fish;
    entityGroup.add(fish.g);
    swimmers.push(fish);
  }
}
function wet(x, y, z) { return IS_WATERY[world.get(Math.floor(x), Math.floor(y), Math.floor(z))] === 1 && IS_WATERY[world.get(Math.floor(x), Math.floor(y + 0.35), Math.floor(z))] === 1; }
function updateSwimmers(dt) {
  spawnSwimmers(dt);
  for (const f of swimmers) {
    const spec = FISH[f.kind];
    f.t += dt;
    if (f.leader && swimmers.includes(f.leader)) {
      // (December 22) Sardines in danger close up into a whirling ball, so no one fish can be picked out.
      if (f.kind === 'sardine' && Math.hypot(f.leader.x - P.x, f.leader.z - P.z) < 6) { const a = dt * 3, c = Math.cos(a), sn = Math.sin(a), ox = f.off[0], oz = f.off[2]; f.off[0] = ox * c - oz * sn; f.off[2] = ox * sn + oz * c; }
      f.tx = f.leader.x + f.off[0]; f.ty = f.leader.y + f.off[1]; f.tz = f.leader.z + f.off[2];
    }
    else {
      f.wait -= dt;
      if (f.wait <= 0 || Math.hypot(f.tx - f.x, f.ty - f.y, f.tz - f.z) < 0.4) {
        f.wait = 2 + Math.random() * 4;
        for (let tries = 0; tries < 6; tries++) {
          const tx = f.x + (Math.random() - 0.5) * 12, ty = f.y + (Math.random() - 0.5) * 3, tz = f.z + (Math.random() - 0.5) * 12;
          if (wet(tx, ty, tz)) { f.tx = tx; f.ty = ty; f.tz = tz; break; }
        }
      }
    }
    // Fish dart away from you.
    const px = f.x - P.x, py = f.y - (P.y + 1), pz = f.z - P.z, pd = Math.hypot(px, py, pz);
    let speed = spec.speed;
    seaLife(f, pd, dt);
    if (pd < 3.2 && f.kind !== 'jellyfish' && f.kind !== 'turtle' && f.kind !== 'dolphin' && f.kind !== 'shark') { f.tx = f.x + px / pd * 5; f.ty = f.y + py / pd; f.tz = f.z + pz / pd * 5; speed *= 2.2; f.wait = 1; seaAbility(f, pd); }
    if (f.jet > 0) { f.jet -= dt; speed *= 3.5; }
    if (f.kind === 'turtle' && (f.breathT = (f.breathT ?? 30 + Math.random() * 40) - dt) <= 0) { f.breathT = 50 + Math.random() * 40; f.tx = f.x; f.tz = f.z; f.ty = WL - 0.5; f.wait = 8; }   // (up for a breath of air)
    if (f.kind === 'jellyfish' && f.tail?.material?.emissive) f.tail.material.emissive.setHex(night() ? 0xd040a0 : 0x552244);   // (glowing at night)
    const dx = f.tx - f.x, dy = f.ty - f.y, dz = f.tz - f.z, dl = Math.hypot(dx, dy, dz) || 1;
    const k = Math.min(dt * 2.5, 1);
    f.vx += (dx / dl * speed - f.vx) * k; f.vy += (dy / dl * speed * 0.5 - f.vy) * k; f.vz += (dz / dl * speed - f.vz) * k;
    if (f.kind === 'jellyfish') { f.vy += Math.sin(f.t * 1.6) * 0.25; }
    const nx = f.x + f.vx * dt, ny = f.y + f.vy * dt, nz = f.z + f.vz * dt;
    if (wet(nx, ny, nz)) { f.x = nx; f.y = ny; f.z = nz; }
    else { f.vx = -f.vx * 0.5; f.vz = -f.vz * 0.5; f.vy = -f.vy; f.wait = 0; if (f.leader) { f.off[0] *= -1; f.off[2] *= -1; } }
    f.g.position.set(f.x, f.y, f.z);
    // A sailfish leaps right out of the water now and then; a frightened pufferfish puffs up into a spiky ball.
    if (f.kind === 'catfish') f.g.rotation.z = Math.PI;   // (upside down, as the Egyptians drew it)
    if (FISH[f.kind].shape === 'ray') for (const p of f.fins || []) p.rotation.z = Math.sin(f.t * 2.2) * 0.35 * Math.sign(p.position.x);
    if (f.kind === 'seahorse') { f.g.rotation.x = 0; f.vx *= 0.9; f.vz *= 0.9; }
    // A flying fish in a fright leaps out and glides low over the waves.
    if (f.kind === 'flyingFish') {
      if (!f.glide && Math.hypot(f.x - P.x, f.z - P.z) < 6 && f.y > WL - 3 && !(f.glideT > performance.now())) { f.glide = { t: 0 }; f.glideT = performance.now() + 6000; for (const p of f.fins || []) p.rotation.z = 0; }
      if (f.glide) { f.glide.t += dt; const k = f.glide.t / 2.2; f.g.position.y = Math.max(f.y, WL + 0.4 + Math.sin(Math.min(k, 1) * Math.PI) * 0.8 - (k < 0.1 ? (0.1 - k) * 20 : 0)); f.x += Math.sin(f.g.rotation.y) * dt * 6; f.z += Math.cos(f.g.rotation.y) * dt * 6;
        if (k >= 1) { f.glide = null; if (!G.talked.has('ab:flyingFish')) { G.talked.add('ab:flyingFish'); message('A flying fish leapt out and glided over the waves on its wing fins!'); } } }
    }
    if (f.kind === 'sailfish' || f.kind === 'dolphin' || f.kind === 'swordfish' || f.kind === 'mantaRay') {
      if (!f.breach && (f.leapT = (f.leapT ?? 15 + Math.random() * 25) - dt) <= 0 && f.y > WL - 4 && Math.hypot(f.x - P.x, f.z - P.z) < 45) f.breach = { t: 0 };
      if (f.breach) { f.breach.t += dt; const k = f.breach.t / 1.4; f.g.position.y = f.y + Math.sin(Math.min(k, 1) * Math.PI) * (WL + 2.5 - f.y); if (k >= 1) { f.breach = null; f.leapT = 20 + Math.random() * 30; burst(f.x, WL, f.z, T.water); if (Math.hypot(f.x - P.x, f.z - P.z) < 30 && !G.talked.has('ab:sailfish')) { G.talked.add('ab:sailfish'); message(f.kind === 'mantaRay' ? 'A manta ray leapt right out of the sea and came down with a SPLASH! Nobody knows for sure why they do it.' : f.kind === 'swordfish' ? 'A swordfish leapt out of the water, sword and all!' : f.kind === 'dolphin' ? 'A dolphin leapt right out of the water! Dolphins jump for fun, and to travel faster.' : 'A sailfish leapt clean out of the water! Sailfish jump to shake off the little fish that cling to them.'); } } }
    }
    if (f.kind === 'pufferfish') { f.puffK = Math.max(0, Math.min(1, (f.puffK || 0) + dt * (f.puffed > 0 ? 3 : -0.6))); f.puffed = Math.max(0, (f.puffed || 0) - dt); f.g.scale.setScalar(1 + f.puffK * 0.9); }
    if (f.kind === 'jellyfish') { const s = 1 + Math.sin(f.t * 3.2) * 0.12; f.tail.scale.set(s, 1 / s, s); }
    else {
      const hv = Math.hypot(f.vx, f.vz);
      if (hv > 0.05) f.g.rotation.y = angleLerp(f.g.rotation.y, Math.atan2(f.vx, f.vz), Math.min(dt * 6, 1));
      f.g.rotation.x = -Math.atan2(f.vy, Math.max(hv, 0.2)) * 0.5;
      if (f.tail) { if (f.kind === 'dolphin') { f.tail.rotation.y = 0; f.tail.rotation.x = Math.sin(f.t * (4 + hv * 3)) * 0.35; } else if (f.kind === 'octopus') { f.tail.rotation.y = Math.sin(f.t * 1.5) * 0.2; f.tail.children.forEach((a, i) => { a.rotation.x = 0.3 + Math.sin(f.t * 3 + i) * 0.25; }); } else f.tail.rotation.y = Math.sin(f.t * (6 + hv * 6)) * 0.45; }
      f.fins.forEach((p, i) => { p.rotation.z = Math.sin(f.t * 2 + i) * 0.4 * (i % 2 ? 1 : -1); });
    }
  }
}
/// Sea creatures in danger: the squid's ink, the pufferfish's spikes.
function seaAbility(f, pd) {
  if ((f.kind === 'squid' || f.kind === 'octopus') && !(f.inkT > performance.now())) {
    f.inkT = performance.now() + 9000; f.jet = 1.2;
    puff(f.x, f.y, f.z, 0x14121c, 12, 0.8, 3.5);
    if (pd < 2.6) splat('#101018', 2.2);
    if (!G.talked.has('ab:' + f.kind)) { G.talked.add('ab:' + f.kind); message(f.kind === 'octopus' ? 'The octopus squirted ink and jetted away! An octopus has three hearts and blue blood.' : 'Whoosh! The squid squirted a cloud of ink and shot away. Squid hide behind their ink and jet off backwards.'); }
  }
  if ((f.kind === 'clownfish' || f.kind === 'blueTang' || f.kind === 'yellowTang') && !(f.hideT > performance.now())) {
    // Reef fish dive into the nearest coral or seagrass to hide (a clownfish into its anemone's stinging arms).
    f.hideT = performance.now() + 6000;
    for (let r = 1; r <= 6; r++) for (let k = 0; k < r * 8; k++) {
      const a = k / (r * 8) * Math.PI * 2, x = Math.floor(f.x + Math.cos(a) * r), z = Math.floor(f.z + Math.sin(a) * r);
      for (let y = Math.floor(f.y) + 2; y >= Math.floor(f.y) - 4; y--) { const b = world.get(x, y, z); if (IS_CROSS[b] && IS_WATERY[b]) { f.tx = x + 0.5; f.ty = y + 0.4; f.tz = z + 0.5; f.wait = 5; f.jet = 0.6; if (!G.talked.has('ab:reef')) { G.talked.add('ab:reef'); message('The little reef fish dived into the coral to hide. Clownfish live inside sea anemones, whose stings don\'t hurt them.'); } return; } }
    }
  }
  if (f.kind === 'pufferfish') { f.puffed = 5; if (!G.talked.has('ab:pufferfish')) { G.talked.add('ab:pufferfish'); message('The pufferfish swallowed water and blew itself up into a spiky ball! Touch it now and the spines will hurt.'); } }
}
/// (test 41) What the dolphins, sharks and octopuses do with you about.
function seaLife(f, pd, dt) {
  const now = performance.now();
  if (pd < 10 && !G.seen.has(f.kind)) sawKind(f.kind);
  if (f.kind === 'dolphin' && P.water && pd < 25) {
    // Curious: they come and swim round you. And a dolphin pushes a drowning swimmer up to the air (the Greeks told of
    // the singer Arion, carried to land on a dolphin's back).
    if (!f.leader) { f.tx = P.x + Math.sin(f.t * 0.6) * 4; f.tz = P.z + Math.cos(f.t * 0.6) * 4; f.ty = Math.min(WL - 1, P.y + 0.5); f.wait = 1; }
    if (G.breath < 3 && pd < 10 && !(f.rescueT > now)) { f.rescueT = now + 30000; G.breath = 10; P.vy = 7; message('A dolphin pushed you up to the surface! The Greeks told of dolphins carrying drowning sailors to the shore.'); }
    else if (pd < 8 && !G.talked.has('ab:dolphin2')) { G.talked.add('ab:dolphin2'); message('The dolphins have come to swim with you. They click and whistle to each other, and each dolphin has a whistle that is its own name.'); }
  }
  if (f.kind === 'shark') {
    const pod = swimmers.find((o) => o.kind === 'dolphin' && Math.hypot(o.x - f.x, o.z - f.z) < 10);
    if (pod) { f.tx = f.x + (f.x - pod.x) * 3; f.tz = f.z + (f.z - pod.z) * 3; f.wait = 2; if (pd < 20 && !G.talked.has('ab:sharkpod')) { G.talked.add('ab:sharkpod'); message('The dolphins chased the shark away! A pod of dolphins will gang up on a shark.'); } }
    else if (P.water && pd < 30) {
      // It circles closer, and closer still if you are hurt: a shark can smell a drop of blood from far away.
      const r = G.health <= 5 ? 2.5 : 6, a = f.t * 0.7;
      f.tx = P.x + Math.cos(a) * r; f.tz = P.z + Math.sin(a) * r; f.ty = Math.min(WL - 1, P.y + 0.6); f.wait = 1;
      if (pd < 12 && !G.talked.has('ab:shark')) { G.talked.add('ab:shark'); message('A shark is circling you! Get out of the water. Sharks can smell blood from hundreds of metres away.'); }
      if (pd < 1.9 && !(f.biteT > now) && (G.health <= 5 || Math.random() < 0.3)) { f.biteT = now + 5000; hurt(2, null, 'a shark'); P.vx += (P.x - f.x) * 3; P.vz += (P.z - f.z) * 3; }
    }
  }
  if (f.kind === 'octopus') {
    // An octopus turns the colour of the sea floor when something comes near.
    const skin = f.g.userData.skin;
    if (skin) {
      const b = world.get(Math.floor(f.x), Math.floor(f.y - 1), Math.floor(f.z)), n = BLOCKS[b]?.name || '';
      const want = pd < 7 ? new THREE.Color(/sand/i.test(n) ? 0xd8c090 : /grass|algae|sea/i.test(n) ? 0x5a8a4a : 0x8a8a80) : new THREE.Color(FISH.octopus.body);
      skin.color.lerp(want, Math.min(1, dt * 2));
      if (pd < 6 && !G.talked.has('ab:octocamo')) { G.talked.add('ab:octocamo'); message('The octopus changed colour to match the sea floor! It can change colour in less than a second.'); }
    }
  }
}
function touchSwimmer(f) {
  if (f.kind === 'dolphin') { message('You stroked the dolphin. Its skin is smooth like a wet rubber ball. Dolphins breathe air, just like you.'); return; }
  if (f.kind === 'shark') { hurt(2, null, 'a shark'); message('The shark bit you! Never grab a shark.'); return; }
  if (f.kind === 'octopus' && Math.random() < 0.5) { seaAbility(f, 0); message('The octopus squeezed through a tiny gap and got away. It has no bones, so it fits through any hole bigger than its beak.'); return; }
  if (f.kind === 'pufferfish' && f.puffK > 0.5) { hurt(1, null, 'pufferfish spines'); message('Ow! Its spines are sharp. Wait for the pufferfish to go down again.'); return; }
  if (f.kind === 'squid' && Math.random() < 0.5) { seaAbility(f, 0); f.tx = f.x + (f.x - P.x) * 3; f.tz = f.z + (f.z - P.z) * 3; return; }
  const spec = FISH[f.kind];
  if (f.kind === 'moray') { hurt(1, null, 'a moray eel'); message('The moray eel bit you and pulled back into its crack in the rocks!'); return; }
  if (f.kind === 'seahorse' || f.kind === 'mantaRay') { message(f.kind === 'seahorse' ? 'The seahorse held on to your finger with its tail! Seahorses are protected in many seas, so let it go.' : 'The manta ray glided slowly past your hand. They are gentle giants: let it swim on.'); if (spec.fact && !G.talked.has('fish:' + f.kind)) { G.talked.add('fish:' + f.kind); setTimeout(() => message(spec.fact), 2500); } return; }
  if (f.kind === 'turtle') { message('Sea turtles are endangered in the real world. Just enjoy watching this one glide by!'); return; }
  if (f.kind === 'jellyfish') { message("Careful! Jellyfish sting. Better to leave it alone."); P.vx -= Math.sin(P.yaw) * 4; P.vz -= Math.cos(P.yaw) * 4; return; }
  P.swing = 0.25;
  if (Math.random() < 0.6) {
    entityGroup.remove(f.g); swimmers.splice(swimmers.indexOf(f), 1);
    G.tried?.add('fish');
    const got = FISH[f.kind].catch ?? 'rawFish';
    give(got, FISH[f.kind].n || 1);
    if (spec.fact && !G.talked.has('fish:' + f.kind)) { G.talked.add('fish:' + f.kind); message(`You caught a ${spec.name}! ${spec.fact}`); return; }
    if (f.kind === 'pufferfish') message('You caught a pufferfish! Cook it carefully — a raw one is no good to eat.');
    else if (f.kind === 'sailfish') message('A sailfish! The fastest fish in the sea — it can swim at 100 kilometres an hour.');
    else if (!G.found.has('_fish')) { G.found.add('_fish'); message(`You caught a ${FISH[f.kind].name}! Cook fish on a campfire.`); }
  } else { f.tx = f.x + (f.x - P.x) * 3; f.tz = f.z + (f.z - P.z) * 3; f.wait = 1; message('It got away!'); }
}

// ---------- the three relics of Atlantis ----------
const relicObjs = [];
let haloTex = null;
function spawnRelics() {
  if (!haloTex) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,230,140,0.9)'); gr.addColorStop(0.4, 'rgba(120,230,255,0.35)'); gr.addColorStop(1, 'rgba(120,230,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    haloTex = new THREE.CanvasTexture(c);
  }
  for (const r of G.relicSpots || []) {
    if (G.relics.has(r.id)) continue;
    const grp = new THREE.Group();
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    halo.scale.set(1.6, 1.6, 1.6);
    // A detailed little sculpture (relics.js), turning slowly, with sparkles round it.
    const { g: model } = buildRelic(r.id);
    const sparkles = [];
    for (let k = 0; k < 5; k++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, color: 0xfff2b0 })); sp.scale.setScalar(0.18); grp.add(sp); sparkles.push(sp); }
    grp.add(halo, model);
    grp.userData.model = model; grp.userData.sparkles = sparkles;
    grp.position.set(r.x, r.y + 0.75, r.z);
    const ent = { kind: 'relic', id: r.id, x: r.x, z: r.z, base: r.y + 0.75, g: grp };
    grp.userData.entity = ent;
    entityGroup.add(grp);
    relicObjs.push(ent);
  }
}
function updateRelics(dt) {
  const t = performance.now() / 1000;
  for (const r of relicObjs) {
    r.g.position.y = r.base + Math.sin(t * 1.8 + r.x) * 0.12; r.g.children[0].material.opacity = 0.7 + Math.sin(t * 3 + r.z) * 0.25;
    const { model, sparkles } = r.g.userData;
    if (model) model.rotation.y = t * 0.6 + r.x;
    if (sparkles) sparkles.forEach((sp, k) => { const a = t * (0.8 + k * 0.13) + k * 1.3; sp.position.set(Math.cos(a) * 0.55, -0.3 + ((t * 0.4 + k * 0.2) % 1) * 1.1, Math.sin(a) * 0.55); sp.material.opacity = 0.5 + Math.sin(t * 6 + k * 2) * 0.5; });
  }
}
function takeRelic(r) {
  if (Math.hypot(r.x - P.x, r.z - P.z) > 4.5) { message('Walk closer to take it.'); return; }
  entityGroup.remove(r.g); relicObjs.splice(relicObjs.indexOf(r), 1);
  G.relics.add(r.id);
  give(r.id, 1);
  if (JADE_TEXT[r.id]) {
    const got = [...G.relics].filter((x) => JADE_TEXT[x]).length, left = 3 - got;
    addStars(left ? 1 : 3);
    const t = JADE_TEXT[r.id];
    showCard(t.name, `Out of the ruins · ${got} of 3 · Liangzhu`, t.body
      + (left ? `\n\n${left} more lie somewhere in the ruins.` : '\n\nYou have all three great jades of Liangzhu! Darius the trader has never seen anything like them.'));
  } else if (TOMB_TEXT[r.id]) {
    const got = [...G.relics].filter((x) => TOMB_TEXT[x]).length, left = 5 - got;
    addStars(left ? 1 : 3);
    const t = TOMB_TEXT[r.id];
    showCard(t.name, `Out of the tomb · ${got} of 5 · the Great Pyramid of Giza`, t.body
      + (left ? `\n\n${left} more lie somewhere in the pyramid.` : '\n\nYou have everything the pharaoh was buried with! Darius the trader would give a great deal for these.'));
  } else {
    const mine = [...G.relics].filter((x) => RELIC_TEXT[x]).length, all = mine >= 3;
    addStars(all ? 3 : 1);
    const t = RELIC_TEXT[r.id];
    showCard(t.name, `Relic ${mine} of 3 · Atlantis (a legend)`, t.body + (all ? '\n\nYou found all three relics of Atlantis! Three extra stars for you.' : `\n\n${3 - mine} more to find in this cave.`));
  }
  scheduleSave();
}

// ---------- people: guides at the wonders, and townspeople in the cities ----------
const npcs = [];
const LOOKS = {
  roman: [[0xdcae86, 0xece8dd, 0x8a3226], [0xc69772, 0xa83226, 0xece8dd], [0xb48262, 0x5d6d9c, 0x8c7656]],
  greek: [[0xdcae86, 0xf2efe2, 0x5d6d9c], [0xc69772, 0x5d6d9c, 0xf2efe2]],
  egyptian: [[0x9e6b47, 0xf2efe2, 0xf2efe2], [0x8c5e3d, 0xe9e4d4, 0xe9e4d4]],
  mesopotamian: [[0xbd8a61, 0x9c4b33, 0x9c4b33], [0xa87850, 0x4d5f99, 0x4d5f99]],
  persian: [[0xbd8a61, 0x4d5f99, 0x4d5f99], [0xa87850, 0xd2bb8c, 0xd2bb8c]],
  indus: [[0x94664a, 0xebe0c7, 0xc75c38], [0x805638, 0xc75c38, 0xebe0c7]],
  mesoamerican: [[0x9e6b47, 0xeae6d6, 0x338c73], [0x8c5e3d, 0xcc4d33, 0xeae6d6]],
  khmer: [[0xa37350, 0xb34d73, 0xd99a40], [0x94664a, 0x4d7359, 0xeae0cc]],
  judean: [[0xc69772, 0xece6d6, 0x8a7a5a], [0xb48262, 0x6a5a4a, 0xece6d6], [0xa87850, 0x3a5a8a, 0xd8c8a8]],
  punic: [[0xb48262, 0xf0e8d8, 0x6a2a6a], [0xa87850, 0x6a2a6a, 0xf0e8d8], [0x8c5e3d, 0xc9a46a, 0x5a4632]],
  chinese: [[0xe0bc94, 0x3a5a8a, 0x2a2a2a], [0xd4ac84, 0x6a6e74, 0x3a3a3a], [0xe0bc94, 0x8a3a2a, 0x2a2a2a], [0xd4ac84, 0x4a6a4a, 0x3a3a3a]],
};
function addNpc(kind, name, title, x, z, look, extra = {}) {
  const lk = { skin: look[0], shirt: look[1], sleeves: look[1], pants: look[2], hair: extra.hair ?? 0x8a8a86, robe: true, beard: extra.beard ?? kind === 'guide', longHair: true, necklace: true, hat: extra.hat };
  const body = person(lk);
  const y = extra.y ?? world.groundY(Math.floor(x), Math.floor(z));
  const n = { kind, name, title, x, z, y, home: [x, z], tx: x, tz: z, wait: Math.random() * 3, roam: extra.roam ?? 8, body, phase: 0, ...extra, y };
  body.g.userData.entity = n;
  body.g.position.set(x, y, z);
  if (kind === 'guide') {
    const mark = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), new THREE.MeshBasicMaterial({ color: 0xffcc33 }));
    mark.position.y = 2.55; body.g.add(mark); n.mark = mark;
  } else if (kind === 'famous' || (kind === 'story' && extra.role === 'survivor')) {
    // Someone worth talking to: a famous person (a blue diamond), or the one who escaped your village (gold).
    const mark = new THREE.Mesh(new THREE.OctahedronGeometry(0.2), new THREE.MeshBasicMaterial({ color: kind === 'famous' ? 0x66ccff : 0xffcc33 }));
    mark.position.y = 2.5; body.g.add(mark); n.mark = mark;
  } else if (kind === 'merchant' || kind === 'clerk') {
    // The market trader has a gold coin over their head; the ruler's clerk, a little purple-and-gold crown.
    const g = new THREE.Group();
    if (kind === 'merchant') { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 16), new THREE.MeshBasicMaterial({ color: 0xffcc33 })); c.rotation.x = Math.PI / 2; g.add(c); }
    else {
      g.add(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.34), new THREE.MeshBasicMaterial({ color: 0x8a3ad0 })));
      for (const [ox, oz] of [[-0.13, -0.13], [0.13, -0.13], [-0.13, 0.13], [0.13, 0.13]]) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.12, 0.07), new THREE.MeshBasicMaterial({ color: 0xffcc33 })); t.position.set(ox, 0.1, oz); g.add(t); }
    }
    g.position.y = 2.5; body.g.add(g); n.mark = g;
  }
  entityGroup.add(body.g);
  npcs.push(n);
  return n;
}
function spawnGuides() {
  for (const [id, p] of Object.entries(G.placed)) {
    const t = SITE_TEXT[id];
    if (!t || t.guide === 'nobody') continue;      // a ruin has nobody standing about in it
    if (id === 'florence' && G.leo) {
      // Leonardo, at his workshop door: a rose-coloured tunic (he liked them short and pink), a long grey beard and a dark cap.
      addNpc('guide', t.guide, t.title, G.leo.x, G.leo.z, [0xe2b896, 0xc4626e, 0x5a3a4a], { site: id, roam: 1.5, hair: 0xcfccc4, beard: true, hat: [['hat1', [0.56, 0.14, 0.56], [0, 0.47, 0], 0x2e2438], ['hat2', [0.36, 0.1, 0.36], [0, 0.57, -0.03], 0x2e2438]] });
      continue;
    }
    if (id === BANK_ID && G.bank) {
      // Nabu of the House of Egibi, in a deep blue Babylonian robe with a gold fringe, at the bank's north steps.
      const [hx, hz, hy] = G.bank.head;
      addNpc('guide', t.guide, t.title, hx, hz, [0xbd8a61, 0x2a3f8a, 0xd9b34a], { site: id, roam: 1.2, y: hy, beard: true, hair: 0x2a1a10 });
      continue;
    }
    const [gx, gz] = world.nearestLand(p.x + (id === 'greatWall' ? 3 : -14), p.z + 3);
    addNpc('guide', t.guide, t.title, gx + 0.5, gz + 0.5, [0xd2a07a, 0xd9b34a, 0x6b4e2e], { site: id, roam: 2.5 });
  }
}
/// Your market stall, in Athens, Carthage or Florence: a table under a striped awning beside the market trader, with
/// the things you've put out for sale on it.
const stallMeshes = new Map();
function showStall(city) {
  const old = stallMeshes.get(city);
  if (old) { scene.remove(old); old.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); stallMeshes.delete(city); }
  const st = money.S.stall[city], m = npcs.find((n) => n.kind === 'merchant' && n.city === city);
  if (!st || !st.owned || !m) return;
  const g = new THREE.Group(), stripe = { athens: 0x2f5fa8, carthage: 0x6a2a6a, florence: 0xb8322a }[city] || 0xb8322a;
  g.add(boxMesh(1.8, 0.1, 0.8, 0x8a5a2e, 0, 0.85, 0));
  for (const [ox, oz] of [[-0.8, -0.32], [0.8, -0.32], [-0.8, 0.32], [0.8, 0.32]]) g.add(boxMesh(0.09, 0.85, 0.09, 0x6e4422, ox, 0.42, oz));
  for (const ox of [-0.85, 0.85]) g.add(boxMesh(0.08, 1.5, 0.08, 0x6e4422, ox, 1.6, -0.42));
  for (let k = 0; k < 6; k++) { const a = boxMesh(0.31, 0.05, 1.15, k % 2 ? 0xf2efe6 : stripe, -0.78 + k * 0.312, 2.3, 0.1); a.rotation.x = 0.22; g.add(a); }
  st.items.slice(0, 4).forEach((r, i) => { const sp = iconSprite(r.id); sp.position.set(-0.6 + i * 0.4, 1.12, 0.05); sp.scale.set(0.36, 0.36, 0.36); g.add(sp); });
  const x = m.home[0] + 2.4, z = m.home[1] + 0.5;
  g.position.set(x, world.groundY(Math.floor(x), Math.floor(z), Math.floor(m.y + 1)), z);
  g.rotation.y = Math.atan2(m.home[0] - x, m.home[1] - z) + Math.PI / 2;
  scene.add(g); stallMeshes.set(city, g);
}
/// The money-changers at their counters in the World Bank, and in every city a market trader and the ruler's clerk.
function spawnTraders() {
  if (G.bank) G.bank.counters.forEach(([x, z, y, yaw], k) => {
    const [name, title, style, fact] = CHANGERS[k % CHANGERS.length], lk = (LOOKS[style] || LOOKS.roman)[k % 2];
    const n = addNpc('changer', name, title, x, z, lk, { y, roam: 0, wait: Infinity, fact, beard: k % 3 === 0 });
    n.body.g.rotation.y = yaw;
  });
  for (const [id, city] of Object.entries(G.cities)) {
    const m = MONEY[id], p = G.placed[id];
    if (!m || !city || !city.streets || !p) continue;
    let ok = [...city.streets, ...city.doors].map((q) => [q, walkable(q[0], q[2], q[1])]).filter(([q, g]) => g !== null && Math.abs(g - q[2]) < 1.1);
    if (!ok.length) {   // (Giza's workers' village has no streets: stand them on open ground round the middle of town)
      for (let k = 0; k < 16; k++) {
        const a = k / 16 * Math.PI * 2, [lx, lz] = world.nearestLand(Math.floor(city.center[0] + Math.cos(a) * 6), Math.floor(city.center[1] + Math.sin(a) * 6));
        const gy = world.groundY(lx, lz), g = walkable(lx + 0.5, gy, lz + 0.5);
        if (g !== null) ok.push([[lx + 0.5, lz + 0.5, g], g]);
      }
    }
    if (!ok.length) continue;
    const near = (tx, tz, not) => ok.filter(([q]) => !not || Math.hypot(q[0] - not[0], q[1] - not[1]) > 6).sort(([a], [b]) => Math.hypot(a[0] - tx, a[1] - tz) - Math.hypot(b[0] - tx, b[1] - tz))[0];
    // The trader stands by the market (the square nearest the middle of town); the clerk near the great building.
    const sq = [...(city.plazas || [])].sort((a, b) => Math.hypot(a[0] - city.center[0], a[1] - city.center[1]) - Math.hypot(b[0] - city.center[0], b[1] - city.center[1]))[0] || city.center;
    const ms = near(sq[0], sq[1]);
    const cs = near(p.x, p.z, ms && ms[0]) || ms;
    const looks = LOOKS[CITY_INFO[id].style] || LOOKS.roman;
    if (ms) addNpc('merchant', m.merchant[0], m.merchant[1], ms[0][0], ms[0][1], looks[0], { city: id, roam: 2, y: ms[1] });
    if (cs) addNpc('clerk', m.clerk[0], m.clerk[1], cs[0][0], cs[0][1], [looks[1][0], 0x6a2a8a, 0x3a2a4a], { city: id, roam: 2, y: cs[1], beard: true });
    if (isFree(id)) showStall(id);
  }
}
// ---------- Polis World 2: people who change the world ----------
// Some townspeople don't stay at a stall: farmers cut the ripe wheat (it grows again), woodcutters fell trees and
// plant a sapling in the stump (it grows back into the same tree), and masons build little stone houses, a block at
// a time. Everything they do is real: the blocks change, for you and for friends playing with you.
const TREE_LOGS = new Set(Object.keys(LOG_LEAVES).map(Number));
// What a farmer cuts: ripe wheat, maize, rice, barley and cotton (each grows back as it was).
const RIPE_CROP = new Set([50, 145, B2.riceCrop, B2.barleyCrop, B2.cottonPlant]);
/// Plants that grow as a column, one block on another (December 13): bamboo canes with their leafy tips, banana
/// trunks with their crowns, cacti and papyrus.
const COLUMN = new Set([137, B2.bambooSprig, B2.bananaStem, B2.bananaPlant, 13, 138]);
let GROW = [];        // things growing: [x, y, z, 'crop' | 'tree' | 'plant', ready (game clock), box or what it grows into]
// ---------- farming (December 13) ----------
// Till grass or earth with a hoe (or a digging stick, or a plough) and it becomes farmland. Plant seeds in it: a
// sprout comes up, grows twice, and becomes the crop. Water within 4 blocks makes it grow nearly twice as fast.
// Harvesting it gives the crop and seeds back (more than you planted), and the farmland stays for the next sowing.
const SOW = {
  wheatSeeds: 50, maizeSeeds: 145, rice: B2.riceCrop, barley: B2.barleyCrop, rawCotton: B2.cottonPlant,
  melonSeeds: B2.melon, pineapple: B2.pineapplePlant,
};
const SEED_OF = {};   // what each crop is grown from, the other way round
for (const [k, v] of Object.entries(SOW)) SEED_OF[v] = k;
const TILLABLE = new Set([1, 2, 26, B2.coarseDirt, B2.packedEarth, B2.mud].filter((b) => b !== undefined));
/// Earth you can till: grass and dirt of any sort (savanna grass, snowy grass, coarse dirt, packed earth, mud…).
const canTill = (b) => TILLABLE.has(b) || (IS_CUBE[b] && /grass|dirt|earth|soil|mud/i.test(BLOCKS[b].name) && !/path|bricks?/i.test(BLOCKS[b].name));
const isHoe = (s) => s && (ITEM[s.id].tool === 'hoe' || s.id === 'hoe');
const STAGE_TIME = () => 45 + Math.random() * 30;   // game seconds per stage (a game hour is a minute)
function wetNear(x, y, z) {
  for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) for (let dy = -1; dy <= 0; dy++) if (IS_WATER[world.peek(x + dx, y + dy, z + dz, 0)]) return true;
  return false;
}
/// X with a hoe or seeds in hand, looking at the ground. True if it did something (or explained why not).
function farmAction(t) {
  const s = heldItem();
  if (!s) return false;
  if (SOW[s.id] || /hoe|plough|diggingStick/i.test(s.id)) G.tried?.add('farm');
  if (s.id === 'silt' && useSilt(t)) return true;
  if (isHoe(s)) {
    if (!canTill(t.b) && t.b !== 51) return false;
    if (t.b === 51) { message('This is farmland already. Hold some seeds and press X to sow them.'); return true; }
    if (world.get(t.x, t.y + 1, t.z) && !IS_CROSS[world.get(t.x, t.y + 1, t.z)]) { message("There's something on top of it."); return true; }
    if (IS_CROSS[world.get(t.x, t.y + 1, t.z)]) setBlock(t.x, t.y + 1, t.z, 0);   // (the grass on it is turned under)
    setBlock(t.x, t.y, t.z, 51); P.swing = 0.25; sound.play('dig', 'dirt'); scheduleSave();
    if (!G.talked.has('_till')) { G.talked.add('_till'); message('You tilled the ground. Now hold seeds (wheat, maize, rice, barley, cotton, melon seeds or a pineapple) and press X on it.'); }
    return true;
  }
  const crop = SOW[s.id];
  if (crop === undefined) return false;
  if (t.b !== 51) {
    if (canTill(t.b)) { message('Till the ground with a hoe first (a digging stick will do: two sticks).'); return true; }
    return false;
  }
  if (world.get(t.x, t.y + 1, t.z) !== 0) { message("There's something growing here already."); return true; }
  if (crop === B2.riceCrop && !wetNear(t.x, t.y, t.z)) { message('Rice needs water close by. Dig a little channel next to the field.'); return true; }
  setBlock(t.x, t.y + 1, t.z, 47);
  GROW.push([t.x, t.y + 1, t.z, 'plant', G.clock + STAGE_TIME() * (wetNear(t.x, t.y, t.z) ? 0.55 : 1), crop]);
  inv.remove(s.id, 1); refreshHotbar(); P.swing = 0.25; sound.play('place'); scheduleSave();
  if (!G.talked.has('_sow')) { G.talked.add('_sow'); message(`Sown! It grows in a few minutes, faster with water close by. ${wetNear(t.x, t.y, t.z) ? 'This field has water.' : ''}`); }
  return true;
}
/// Harvest a crop you grew: the crop, seeds back, and a bit extra. The farmland under it stays.
function harvestDrops(j, drops) {
  if (world.get(j.x, j.y - 1, j.z) !== 51) return false;
  const seed = SEED_OF[j.b];
  if (j.b >= 47 && j.b <= 49) {   // pulled up before it was ready: you get your seed back
    const i = GROW.findIndex((g) => g[0] === j.x && g[1] === j.y && g[2] === j.z && g[3] === 'plant');
    if (i < 0) return false;
    drops.push([SEED_OF[GROW[i][5]] || 'wheatSeeds', 1]); GROW.splice(i, 1);
    return true;
  }
  if (!seed) return false;
  const info = BLOCKS[j.b];
  if (j.b === B2.melon) drops.push(['melonSlice', 4 + Math.floor(Math.random() * 4)]);
  else if (j.b === B2.pineapplePlant) drops.push(['pineapple', 2]);
  else { drops.push([info.drop, 2 + (Math.random() < 0.5 ? 1 : 0)]); if (seed !== info.drop) drops.push([seed, 1 + (Math.random() < 0.6 ? 1 : 0)]); else drops.push([seed, 1]); }
  const fi = G.fert.indexOf(world.idx(j.x, j.y, j.z));
  if (fi >= 0) { G.fert.splice(fi, 1); for (const d of drops) d[1] *= 2; message('The silt worked: twice the harvest!'); }
  G.harvests = (G.harvests || 0) + 1;
  if (!G.talked.has('_harvest')) { G.talked.add('_harvest'); addStars(1, 'Your first harvest!'); message('Your first harvest! Sow the seeds again — the farmland is ready.'); }
  return true;
}
let growT = 0, workScans = 0;
function updateGrowth(dt) {
  workScans = 1;      // one search for work per frame, so the busiest street never stutters
  growT -= dt;
  if (growT > 0) return;
  growT = 1.5;
  for (let i = GROW.length - 1; i >= 0; i--) {
    const g = GROW[i];
    if (G.clock < g[4]) continue;
    const [x, y, z, kind] = g, b = world.peek(x, y, z, -1);
    if (b === -1) continue;                     // (not in memory just now: it waits)
    if (kind === 'sapling') { if (SAPLING_KIND[b]) growSapling(x, y, z, g[5]); GROW.splice(i, 1); continue; }
    if (kind === 'revert') { if (b === 0) regrow(x, y, z, x, y, z); GROW.splice(i, 1); continue; }   // a picked flower or bush grows back
    if (kind === 'cane') {   // a bamboo cane or a banana plant you planted, growing a block at a time
      const bamboo = g[5] === 'bamboo', stem = bamboo ? 137 : B2.bananaStem, tip = bamboo ? B2.bambooSprig : B2.bananaPlant, max = bamboo ? 7 : 3;
      if (b !== stem) { GROW.splice(i, 1); continue; }
      let top = y, h = 0;
      while (world.get(x, top, z) === stem) { top++; h++; }
      const above = world.get(x, top, z);
      if (above !== 0 && above !== tip && !IS_CROSS[above]) { GROW.splice(i, 1); continue; }   // (something is in the way)
      if (h < max && world.get(x, top + 1, z) === 0) { setBlock(x, top, z, stem); setBlock(x, top + 1, z, tip); g[4] = G.clock + 40 + Math.random() * 40; continue; }
      if (above !== tip) setBlock(x, top, z, tip);
      GROW.splice(i, 1); continue;
    }
    if (kind === 'plant') {   // a crop you sowed: sprout, young, growing, then the crop itself
      if (b >= 47 && b < 49) { setBlock(x, y, z, b + 1); g[4] = G.clock + STAGE_TIME() * (wetNear(x, y - 1, z) ? 0.55 : 1); continue; }
      if (b === 49) setBlock(x, y, z, g[5]);
    } else if (kind === 'crop') {
      if (b >= 47 && b < 49) { setBlock(x, y, z, b + 1); g[4] = G.clock + 40 + Math.random() * 40; continue; }
      if (b === 49) regrow(x, y, z, x, y, z);   // ripe again, just as it was
    } else if (kind === 'tree' && b === 164) {
      const [x0, y0, z0, x1, y1, z1] = g[5];
      regrow(x0, y0, z0, x1, y1, z1);           // the sapling becomes the tree that was cut
      if (Math.hypot(x - P.x, z - P.z) < 40 * U) message('A tree has grown back.');
    }
    GROW.splice(i, 1);
  }
}
/// Puts a box of the world back as it first was (see world.revertBox) and redraws it.
function regrow(x0, y0, z0, x1, y1, z1) {
  world.revertBox(x0, y0, z0, x1, y1, z1, (i) => { G.edits.delete(i); if (net.role && !netApplying) netEdits.push(i, world.get(...world.unidx(i))); });
  for (let cz = Math.floor(z0 / CS) - 1; cz <= Math.floor(z1 / CS) + 1; cz++) for (let cx = Math.floor(x0 / CS) - 1; cx <= Math.floor(x1 / CS) + 1; cx++) if (chunks.has(chunkKey(cx, cz))) dirty.add(chunkKey(cx, cz));
}
/// Look round a working person for something to do. Returns a task: where to stand, what to do there, and for how long.
function findTask(pe) {
  const x0 = Math.floor(pe.x), z0 = Math.floor(pe.z), y0 = Math.floor(pe.y), R = 14 * U;
  if (pe.role === 'farmer') {
    let best = null, bd = 1e9;
    for (let dz = -R; dz <= R; dz += 2) for (let dx = -R; dx <= R; dx += 2) for (let dy = -1; dy <= 2; dy++) {
      if (!RIPE_CROP.has(world.peek(x0 + dx, y0 + dy, z0 + dz))) continue;
      const d = dx * dx + dz * dz;
      if (d < bd) { bd = d; best = [x0 + dx, y0 + dy, z0 + dz]; }
    }
    if (!best) return null;
    return { kind: 'harvest', at: best, stand: [best[0] + 0.5, best[2] + 0.5], anim: 'dig', t: 2.2 };
  }
  if (pe.role === 'woodcutter') {
    let best = null, bd = 1e9;
    for (let dz = -R * 1.5; dz <= R * 1.5; dz += 2) for (let dx = -R * 1.5; dx <= R * 1.5; dx += 2) for (let dy = 0; dy <= 3; dy++) {
      const b = world.peek(x0 + dx, y0 + dy, z0 + dz);
      if (!TREE_LOGS.has(b)) continue;
      const d = dx * dx + dz * dz;
      if (d < bd) { bd = d; best = [x0 + dx, y0 + dy, z0 + dz]; }
      break;
    }
    if (!best) return null;
    let [tx, ty, tz] = best;
    while (TREE_LOGS.has(world.get(tx, ty - 1, tz))) ty--;
    // Stand beside the trunk, on your own side of it.
    const ax = pe.x - tx, az = pe.z - tz, l = Math.hypot(ax, az) || 1;
    return { kind: 'fell', at: [tx, ty, tz], stand: [tx + 0.5 + (ax / l) * 1.2 * U, tz + 0.5 + (az / l) * 1.2 * U], anim: 'hammer', t: 6 };
  }
  // A gatherer picks flowers, herbs, berries and mushrooms (they grow back in a few hours); a quarryman cuts stone
  // from the bare rock outside town (a few dozen blocks a city, so the hills aren't dug away).
  if (pe.role === 'gatherer' || pe.role === 'quarryman') {
    const gather = pe.role === 'gatherer', cityId = pe.city || '', RR = gather ? R : R * 1.5;
    if (!gather && (G.quarried?.[cityId] || 0) >= 40) return null;
    let best = null, bd = 1e9;
    for (let k = 0; k < 40; k++) {
      const x = x0 + Math.floor((Math.random() * 2 - 1) * RR), z = z0 + Math.floor((Math.random() * 2 - 1) * RR);
      for (let dy = 3; dy >= -3; dy--) {
        const y = y0 + dy, b = world.peek(x, y, z);
        if (gather ? !GATHER.has(b) : !(STONE_KINDS.has(b) && world.peek(x, y + 1, z) === 0 && world.peek(x, y + 2, z) === 0)) continue;
        const d = Math.hypot(x - x0, z - z0);
        if (d < bd) { bd = d; best = [x, y, z]; }
        break;
      }
    }
    if (!best) return null;
    return { kind: gather ? 'gather' : 'quarry', at: best, stand: [best[0] + 0.5 + (gather ? 0.6 : 1.2), best[2] + 0.5], anim: gather ? 'dig' : 'hammer', t: gather ? 1.6 : 4, face: [best[0], best[2]] };
  }
  if (pe.role === 'mason') {
    if ((G.built || 0) >= 40) return null;   // (enough new houses for one world)
    // A patch of level open ground for a little house: 6 × 5 m, nothing on it.
    for (let tries = 0; tries < 6; tries++) {
      const a = Math.random() * Math.PI * 2, r = (4 + Math.random() * 10) * U;
      const sx = Math.floor(pe.x + Math.cos(a) * r), sz = Math.floor(pe.z + Math.sin(a) * r);
      const g = Math.floor(world.groundY(sx, sz));
      let ok = Math.abs(g - y0) < 6;
      for (let dz = -1; dz <= 5 && ok; dz++) for (let dx = -1; dx <= 6 && ok; dx++) {
        if (Math.floor(world.groundY(sx + dx, sz + dz)) !== g) ok = false;
        else for (let dy = 0; dy < 5 && ok; dy++) { const b = world.get(sx + dx, g + dy, sz + dz); if (b && !IS_CROSS[b]) ok = false; }
        if (ok && IS_WATERY[world.get(sx + dx, g - 1, sz + dz)]) ok = false;
      }
      if (!ok) continue;
      const plan = [];
      const mat = [55, 41, 52, 96][Math.floor(Math.random() * 4)];
      for (let y = 0; y < 3; y++) for (let dz = 0; dz < 5; dz++) for (let dx = 0; dx < 6; dx++) {
        const edge = dx === 0 || dx === 5 || dz === 0 || dz === 4;
        if (!edge) continue;
        if (dz === 0 && dx === 2 && y < 2) continue;                        // the doorway
        if ((dx === 0 || dx === 5) && dz === 2 && y === 1) continue;        // windows
        plan.push([sx + dx, g + y, sz + dz, (dx === 0 || dx === 5) && (dz === 0 || dz === 4) ? 23 : mat]);
      }
      for (let dz = -1; dz <= 5; dz++) for (let dx = -1; dx <= 6; dx++) plan.push([sx + dx, g + 3, sz + dz, 94]);   // a tiled roof
      return { kind: 'build', plan, i: 0, stand: [sx + 2.5, sz - 2], anim: 'hammer', t: 1e9, face: [sx + 2, sz + 2] };
    }
    return null;
  }
  return null;
}
/// Working at a task: true while they're busy with it (the street walking is skipped).
function workAt(pe, dt) {
  const T = pe.task;
  if (pe.path && pe.path.length) return false;                     // still walking there
  if (Math.hypot(pe.x - T.stand[0], pe.z - T.stand[1]) > 1.5 * U) { pe.task = null; pe.anim = null; return false; }   // couldn't get there
  pe.moving = false; pe.anim = T.anim;
  const f = T.face || T.at;
  pe.rot = angleLerp(pe.rot, Math.atan2(f[0] + 0.5 - pe.x, f[T.face ? 1 : 2] + 0.5 - pe.z), Math.min(dt * 6, 1));
  if (T.kind === 'build') {
    T.t2 = (T.t2 || 0) + dt;
    // A block every second and a half, like a real builder laying stones.
    while (T.t2 > 1.5 && T.i < T.plan.length) {
      T.t2 -= 1.5;
      for (let n = 0; n < 1 && T.i < T.plan.length; n++) {
        const [x, y, z, b] = T.plan[T.i++], cur = world.get(x, y, z);
        if (cur === 0 || IS_CROSS[cur]) setBlock(x, y, z, b);
      }
    }
    if (T.i >= T.plan.length) {
      G.built = (G.built || 0) + 1; pe.task = null; pe.anim = null; pe.wait = 3; scheduleSave();
      if (Math.hypot(pe.x - P.x, pe.z - P.z) < 30 * U) message(`${pe.name} has finished building a little house.`);
    }
    return true;
  }
  T.t -= dt;
  if (T.t > 0) return true;
  const [x, y, z] = T.at;
  if (T.kind === 'harvest' && RIPE_CROP.has(world.get(x, y, z))) {
    if (pe.v) addHaul(pe.v, BLOCKS[world.get(x, y, z)].drop || 'wheat', 2);
    setBlock(x, y, z, 47);   // cut, and the stubble sprouts again
    GROW.push([x, y, z, 'crop', G.clock + 40 + Math.random() * 40]);
  }
  if (T.kind === 'fell' && TREE_LOGS.has(world.get(x, y, z))) fellTreeFor(pe, x, y, z);
  if (T.kind === 'gather' && GATHER.has(world.get(x, y, z))) { const b = world.get(x, y, z); npcBreak(pe, x, y, z); if (pe.v) addHaul(pe.v, BLOCKS[b].drop || 'stick', 1); GROW.push([x, y, z, 'revert', G.clock + 300 + Math.random() * 300]); }
  if (T.kind === 'quarry' && STONE_KINDS.has(world.get(x, y, z))) { const b = world.get(x, y, z); npcBreak(pe, x, y, z); if (pe.v) addHaul(pe.v, BLOCKS[b].drop || 'cobblestone', 1); G.quarried ??= {}; G.quarried[pe.city || ''] = (G.quarried[pe.city || ''] || 0) + 1; scheduleSave(); }
  pe.task = null; pe.anim = null; pe.wait = 1 + Math.random() * 2;
  return true;
}
// ---------- people change the world too (December 13) ----------
// Townspeople, your villagers and the people of the roads break and place blocks the way you do: farmers till, sow
// and harvest real fields, gatherers pick flowers and berries (they grow back), quarrymen cut stone, woodcutters fell
// trees, masons build, your smith, baker and weaver set up a real furnace, oven or loom you can use, someone lights
// the camp fire every evening, and hunters on the road hunt real animals. Every change goes through setBlock, so it
// is saved and seen by friends playing with you.
const STONE_KINDS = new Set([3, 21, 52, 61, B2.andesite, B2.diorite].filter((b) => b !== undefined));
const GATHER = new Set([31, 32, B2.orchid, B2.rose, B2.goldenrod, B2.saffron, B2.heliconia, B2.blueberryBush, B2.mushroomPlant, B2.teaBush, B2.spicePlant].filter((b) => b !== undefined));
/// Someone breaks a block: the pieces fly and you hear it, if you're near.
function npcBreak(n, x, y, z) {
  const b = world.get(x, y, z);
  if (!b) return;
  setBlock(x, y, z, 0);
  const near = Math.hypot(x - P.x, z - P.z) < 40;
  if (near) { burst(x + 0.5, y + 0.5, z + 0.5, BLOCKS[b].side); sound.play(LOG_LEAVES[b] ? 'chop' : 'break'); }
  const above = world.get(x, y + 1, z);
  if (IS_CROSS[above] && !COLUMN.has(above)) setBlock(x, y + 1, z, 0);
}
function npcPlace(n, x, y, z, b) {
  const cur = world.get(x, y, z);
  if (cur && !IS_CROSS[cur]) return false;
  setBlock(x, y, z, b);
  if (Math.hypot(x - P.x, z - P.z) < 30) sound.play('place');
  if (n) n.swingT = 0.4;
  return true;
}
/// Your villagers' own work in the world: a farmer's field beside their workplace, the smith's furnace, the baker's
/// oven, the weaver's loom, the brick maker's clay pit.
const STATION_FOR = { smith: 59, baker: B2.oven, weaver: B2.loom };
function villagerWorld(n, dt) {
  const v = n.v;
  if (!v.role || !v.spot || Math.hypot(n.x - P.x, n.z - P.z) > 70) return;
  if ((n.worldT = (n.worldT ?? 5 + Math.random() * 10) - dt) > 0) return;
  n.worldT = 8 + Math.random() * 8;
  const [sx, sz, sy, rot] = v.spot, fx = Math.round(Math.sin(rot)), fz = Math.round(Math.cos(rot)), rx = fz, rz = -fx;   // facing, and to their right
  const X = Math.floor(sx), Z = Math.floor(sz);
  if (STATION_FOR[v.role] && !v.station) {
    // Set up a real workstation beside them (to their left), on firm ground.
    const x = X - rx * 2, z = Z - rz * 2, y = Math.floor(world.groundY(x, z));
    if (IS_SOLID[world.get(x, y - 1, z)] && npcPlace(n, x, y, z, STATION_FOR[v.role])) {
      v.station = [x, y, z]; scheduleSave();
      if (Math.hypot(x - P.x, z - P.z) < 40) message(`${v.name} has built ${v.role === 'smith' ? 'a furnace' : v.role === 'baker' ? 'an oven' : 'a loom'} beside their workplace. You can use it too!`);
    } else v.station = [0, 0, 0];   // (no room: they make do)
    return;
  }
  if (v.role === 'farmer') {
    // A field of six: two rows of three, behind them.
    for (let a = 0; a < 3; a++) for (let b2 = 1; b2 <= 2; b2++) {
      const x = X + rx * (a - 1) - fx * (b2 + 1), z = Z + rz * (a - 1) - fz * (b2 + 1);
      const gy = Math.floor(world.groundY(x, z)), ground = world.get(x, gy - 1, z), on = world.get(x, gy, z);
      if (ground === 51 && on === 50) { npcBreak(n, x, gy, z); addHaul(v, 'wheat', 2); addHaul(v, 'wheatSeeds', 1); return; }   // harvest
      if (ground === 51 && on === 0 && !GROW.some((g) => g[0] === x && g[1] === gy && g[2] === z)) {   // sow
        npcPlace(n, x, gy, z, 47); GROW.push([x, gy, z, 'plant', G.clock + STAGE_TIME() * (wetNear(x, gy - 1, z) ? 0.55 : 1), 50]); return;
      }
      if (canTill(ground) && (on === 0 || (IS_CROSS[on] && !COLUMN.has(on))) && !G.edits.has(world.idx(x, gy - 1, z))) { if (on) setBlock(x, gy, z, 0); setBlock(x, gy - 1, z, 51); if (Math.hypot(x - P.x, z - P.z) < 30) sound.play('dig', 'dirt'); return; }   // till
    }
    return;
  }
  if (v.role === 'brickmaker' && (v.dug || 0) < 8) {
    // Digging clay from a pit a few steps away.
    const x = X + rx * 3 + (v.dug % 3) - 1, z = Z + rz * 3 + Math.floor(v.dug / 3) - 1, gy = Math.floor(world.groundY(x, z));
    if ([1, 2, 4].includes(world.get(x, gy - 1, z)) && !G.edits.has(world.idx(x, gy - 1, z))) { npcBreak(n, x, gy - 1, z); addHaul(v, 'clay', 1); }
    v.dug = (v.dug || 0) + 1; scheduleSave();
  }
}
/// The camp fire: lit by one of your villagers every evening, put out in the morning.
function campFire() {
  if (!G.camp || !G.villagers.length || guestWorld) return;
  const h = (G.clock % 1440) / 60, want = h >= 19 || h < 6, [cx, cz] = G.camp.spawn;
  if (Math.hypot(P.x - cx, P.z - cz) > 80) return;
  if (want && !G.fire) {
    const [x, z] = world.nearestLand(Math.floor(cx - 3), Math.floor(cz + 3)), y = Math.floor(world.groundY(x, z));
    if (world.get(x, y, z) === 0 && npcPlace(null, x, y, z, 58)) { G.fire = [x, y, z]; scheduleSave(); message(`${G.villagers[0].name} lights the camp fire for the night.`); }
  } else if (!want && G.fire) {
    const [x, y, z] = G.fire;
    if (world.get(x, y, z) === 58) setBlock(x, y, z, 0);
    G.fire = null; scheduleSave();
  }
}
/// A hunter on the road goes after real game: deer, boar, wild goats…
function hunterHunt(n, dt) {
  if (n.talking) return;
  if (!n.prey || n.prey.dead || !mobs.includes(n.prey)) {
    n.prey = null; n.chaseMob = false;
    if ((n.huntT = (n.huntT ?? 6) - dt) > 0) return;
    n.huntT = 12;
    n.prey = mobs.find((m) => !m.dead && !m.tame && !m.guard && !isKept(m) && ['flee', undefined].includes(SPECIES[m.kind]?.temper) && Math.hypot(m.x - n.x, m.z - n.z) < 25) || null;
    return;
  }
  const m = n.prey, d = Math.hypot(m.x - n.x, m.z - n.z);
  n.tx = m.x; n.tz = m.z; n.home = [m.x, m.z]; n.wait = 0; n.chaseMob = true;
  if (d > 30) { n.prey = null; n.chaseMob = false; return; }
  if (d < 2) {
    mobDies(m); n.prey = null; n.chaseMob = false; n.huntT = 40;
    if (Math.hypot(n.x - P.x, n.z - P.z) < 40) { sound.play('hit'); message(`${n.name} the hunter caught ${/^[aeiou]/.test(mobName(m)) ? 'an' : 'a'} ${mobName(m)}.`); }
  }
}
/// Travellers and refugees pick a flower or some berries now and then as they walk.
function wandererPick(n, dt) {
  if ((n.pickT = (n.pickT ?? 15 + Math.random() * 20) - dt) > 0) return;
  n.pickT = 20 + Math.random() * 30;
  const x0 = Math.floor(n.x), z0 = Math.floor(n.z), y0 = Math.floor(n.y);
  for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) for (let dy = -1; dy <= 1; dy++) {
    if (!GATHER.has(world.get(x0 + dx, y0 + dy, z0 + dz))) continue;
    npcBreak(n, x0 + dx, y0 + dy, z0 + dz); GROW.push([x0 + dx, y0 + dy, z0 + dz, 'revert', G.clock + 300 + Math.random() * 300]); n.swingT = 0.4;
    return;
  }
}
/// A woodcutter brings a tree down: the trunk and its own leaves go, and a sapling goes in the stump.
function fellTreeFor(pe, x, y, z) {
  const log = world.get(x, y, z), leaf = LOG_LEAVES[log], seen = new Set(), q = [[x, y, z]], box = [x, y, z, x, y, z], parts = [];
  while (q.length && parts.length < 6000) {
    const [cx, cy, cz] = q.pop(), k = cx + ',' + cy + ',' + cz;
    if (seen.has(k)) continue;
    seen.add(k);
    const b = world.get(cx, cy, cz);
    if (b !== log && b !== leaf) continue;
    if (Math.abs(cx - x) > 14 * U || Math.abs(cz - z) > 14 * U || cy < y) continue;
    parts.push([cx, cy, cz]);
    box[0] = Math.min(box[0], cx); box[1] = Math.min(box[1], cy); box[2] = Math.min(box[2], cz);
    box[3] = Math.max(box[3], cx); box[4] = Math.max(box[4], cy); box[5] = Math.max(box[5], cz);
    for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) q.push([cx + dx, cy + dy, cz + dz]);
  }
  if (pe.v) addHaul(pe.v, BLOCKS[log].drop || 'oakLog', parts.filter(([cx, cy, cz]) => world.get(cx, cy, cz) === log).length);
  for (const [cx, cy, cz] of parts) setBlock(cx, cy, cz, 0);
  setBlock(x, y, z, 164);
  GROW.push([x, y, z, 'tree', G.clock + 240 + Math.random() * 120, box]);   // (four to six hours of the game's day)
  if (Math.hypot(x - P.x, z - P.z) < 30 * U) { sound.play('chop'); message(`${pe.name} cut down a tree and planted a sapling in its place.`); }
  scheduleSave();
}
// ---------- townspeople: crowds in the city streets ----------
// Each city's people are drawn as instances (one mesh per body part for the whole crowd), so a city can have
// well over a hundred people walking about without slowing the game down.
const crowds = new Map();
const PART_GEO = boxUvs(new THREE.BoxGeometry(1, 1, 1));
const MODEL_MAT = new THREE.MeshLambertMaterial({ vertexColors: true });
const CROWD_MAT = new THREE.MeshLambertMaterial({ color: 0xffffff });   // one material for every body part of every crowd
const MODELS = {};   // tool, load and workplace models, made once and shared by every city
const modelGeo = (kind, name) => MODELS[kind + name] ??= kind === 'tool' ? toolGeometry(name) : boxModel(kind === 'load' ? LOADS[name] : PROPS[name]);
const _o = new THREE.Matrix4(), _m = new THREE.Matrix4(), _p = new THREE.Matrix4(), _r = new THREE.Matrix4(), _r2 = new THREE.Matrix4(), _s = new THREE.Matrix4(), _t = new THREE.Matrix4(), _l = new THREE.Matrix4(), _u = new THREE.Matrix4(), _c = new THREE.Color();
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const _sU = new THREE.Matrix4().makeScale(U, U, U);
function seeded(str) { let h = 2166136261; for (const ch of str) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507) + 0x6d2b79f5 | 0; h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; }
const instanced = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, Math.max(1, n)); m.count = n; m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); return m; };
// ---------- Polis World 2: the streets round you ----------
// Cities with no people of their own borrow a nearby city's (their dress, their jobs, their names).
const CITY_ALIAS = { memphis: 'giza', thebes: 'giza', chichenItza: 'teotihuacan', uxmal: 'teotihuacan', tulum: 'teotihuacan', tikal: 'teotihuacan', florence: 'rome', liangzhu: 'wu' };
/// Spots along the middles of the streets within `r` blocks of (x, z): [x, z, y]. And `sides`: spots at the edges
/// of the streets, in front of the houses, where people set up their stalls, ovens, looms and anvils.
function streetsNear(city, x, z, r, sides = false) {
  const P = city.plan, out = [], hx = Math.floor(x * HPB), hz = Math.floor(z * HPB), hr = Math.ceil(r * HPB), y = P.gy / HPB;
  const ok = (qx, qz) => {
    const u = qx - P.cx, v = qz - P.cz, d = Math.hypot(u, v);
    if (d > P.R - 14) return false;   // (right out to the walls: the lanes between the fields too)
    if (P.houseZone && !P.houseZone(u, v)) return false;
    return !P.monuments.some((m) => u >= m.x0 - 4 && u <= m.x1 + 4 && v >= m.z0 - 4 && v <= m.z1 + 4);
  };
  const lines = (c0, c) => { const res = []; for (let k = Math.floor((c - hr - c0) / 40); k <= Math.ceil((c + hr - c0) / 40); k++) res.push(c0 + k * 40); return res; };
  const offs = sides ? [1, 5] : [3];
  // Streets running north–south (fixed x) and east–west (fixed z), a spot every 4 half-metre blocks along them.
  for (const lx of lines(P.cx, hx)) for (const o of offs) for (let qz = hz - hr; qz <= hz + hr; qz += 4) {
    const qx = lx + o;
    if (((qz - P.cz) % 40 + 40) % 40 < 6) continue;   // (not in the crossings)
    if (ok(qx, qz)) out.push([(qx + 0.5) / HPB, (qz + 0.5) / HPB, y]);
  }
  for (const lz of lines(P.cz, hz)) for (const o of offs) for (let qx = hx - hr; qx <= hx + hr; qx += 4) {
    const qz = lz + o;
    if (((qx - P.cx) % 40 + 40) % 40 < 6) continue;
    if (ok(qx, qz)) out.push([(qx + 0.5) / HPB, (qz + 0.5) / HPB, y]);
  }
  return out.filter((q) => Math.hypot(q[0] - x, q[1] - z) <= r);
}
// The tool each kind of world-changing worker carries.
const ROLE_TOOL = { farmer: 'sickle', woodcutter: 'axe', mason: 'hammer' };
function makeCrowd(id, city) {
  if (city.v2) {
    city.streets = streetsNear(city, P.x, P.z, 90 * U); city.doors = streetsNear(city, P.x, P.z, 70 * U, true); city.okStreets = null; city.near = [P.x, P.z];
    // No streets near you yet (you're just outside the walls): the people come once you're in among them.
    if (city.streets.length < 12 || city.doors.length < 12) return null;
  }
  const info = CITY_INFO[id], looks = LOOKS[info.style] || LOOKS.roman, n = city.count, rnd = seeded(id);
  const meshes = {};
  for (const [name] of BODY) meshes[name] = instanced(PART_GEO, CROWD_MAT, n);
  // About a third of the people are at work: each at their own workplace in front of a house or in a square,
  // spread out so no two workplaces are crowded together.
  const nWork = Math.round(n * 0.34), taken = [];
  const free = (q) => taken.every((t) => Math.abs(t[0] - q[0]) + Math.abs(t[1] - q[1]) > 3.5);
  // Only spots you can really stand on: a few street squares end up under a later building or the city wall, and a
  // person put there would be stuck inside it, walking on the spot.
  const standable = (q) => { if (city.v2) return true; if (q.length < 3) return false; const g = walkable(q[0], q[2], q[1]); return g !== null && Math.abs(g - q[2]) < 1.1; };
  const doorSpots = city.doors.filter(standable), streetSpots = city.streets.filter(standable);
  city.okStreets = streetSpots;
  if (scenery && !city.v2) scenery.decorateCity(id, city, info.style);
  const order = (arr) => arr.map((q) => [rnd(), q]).sort((u, v) => u[0] - v[0]).map((u) => u[1]);
  const homes = order(scenery?.stats[id]?.found?.map((f) => ({ f })) ?? []);
  const workPlaces = order([...doorSpots, ...order(streetSpots).slice(0, 400)]);
  const spots = [...streetSpots, ...streetSpots, ...doorSpots];
  const people = [], extras = { tool: {}, load: {}, prop: {} };
  for (let k = 0; k < n; k++) {
    const jobName = info.jobs[k % info.jobs.length][0], job = JOBS[jobName] || {};
    const worker = k < nWork;
    // Polis World 2: some of the rest have work that changes the world (and the tool for it in their hand).
    const role = city.v2 && !worker ? (k % 5 === 1 ? 'farmer' : k % 5 === 2 ? 'woodcutter' : k % 9 === 3 ? 'mason' : null) : null;
    let sp = spots[(k * 7919 + 13) % spots.length] || city.center;
    let work = null;
    let fixedRot, homeDoor;
    // Craftspeople work at home: just inside the door of their own house, where you can see them through the doorway.
    if (worker && INDOOR.has(jobName)) {
      for (const door of homes) {
        if (door.used) continue;
        const spot = indoorSpot(door, job.prop);
        if (spot) { door.used = true; work = spot; sp = spot; fixedRot = spot[3]; homeDoor = door.f; break; }
      }
    }
    if (worker && !job.walks && !work) { const q = workPlaces.find(free); if (q) { taken.push(q); work = q; sp = q; } }
    const x = work ? sp[0] : sp[0] + (Math.random() - 0.5) * 0.6, z = work ? sp[1] : sp[1] + (Math.random() - 0.5) * 0.6;
    const d = dress(info.style, looks[k % looks.length], rnd);
    const pe = {
      kind: 'citizen', city: id, job: k, name: info.names[k % info.names.length], x, z, y: sp[2] ?? world.groundY(Math.floor(x), Math.floor(z)), rot: Math.random() * 6.28,
      tx: x, tz: z, wait: Math.random() * 4, phase: Math.random() * 6, t0: Math.random() * 10, moving: false, idle: Math.random() < 0.3, speed: 1 + Math.random() * 0.5,
      ...d, anim: worker ? job.anim : null, work, settled: false, lift: 0, fixedRot, indoor: fixedRot !== undefined, homeDoor, role,
    };
    if (worker && job.anim === 'run') pe.speed = 2.6 + Math.random() * 0.4;
    // What they hold, carry or work at (counted now, made into instanced models below).
    for (const [kind, name] of [['tool', (worker && job.tool) || ROLE_TOOL[role]], ['load', worker && job.load], ['prop', work && job.prop]]) {
      if (!name) continue;
      const list = extras[kind][name] ??= [];
      pe[kind] = { name, i: list.length }; list.push(pe);
    }
    people.push(pe);
    BODY.forEach(([name, , , , key]) => meshes[name].setColorAt(k, _c.setHex(pe.colors[key])));
  }
  for (const m of Object.values(meshes)) m.instanceColor.needsUpdate = true;
  const models = {};
  for (const kind of ['tool', 'load', 'prop']) for (const [name, list] of Object.entries(extras[kind])) models[kind + name] = instanced(modelGeo(kind, name), MODEL_MAT, list.length);
  // Everyone in the crowd stays inside the city, so one sphere round the city tells the renderer when the whole crowd
  // is behind you or outside the sun's shadow area, and it skips drawing it.
  const bound = new THREE.Sphere(new THREE.Vector3(city.center[0], world.groundY(Math.floor(city.center[0]), Math.floor(city.center[1])), city.center[1]), city.R + 20);
  for (const m of [...Object.values(meshes), ...Object.values(models)]) { m.boundingSphere = bound; m.frustumCulled = true; }
  // Workplaces stay hidden until the ground under them has been built and we've found which way they can face.
  for (const pe of people) if (pe.prop) models['prop' + pe.prop.name].setMatrixAt(pe.prop.i, ZERO);
  const crowd = { id, city, meshes, models, people, visible: true };
  crowds.set(id, crowd);
  drawCrowd(crowd, 0);
  return crowd;
}
/// A worker's workplace goes in front of them, on level open ground; they face whichever way has room.
function settleWorker(c, pe) {
  const cx = Math.floor(pe.x), cz = Math.floor(pe.z);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (!chunks.has(chunkKey(Math.floor((cx + a * 3 * U) / CS), Math.floor((cz + b * 3 * U) / CS)))) return;
  pe.settled = true;
  const job = JOBS[CITY_INFO[pe.city].jobs[pe.job % CITY_INFO[pe.city].jobs.length][0]] || {};
  const g0 = walkable(pe.x, pe.y, pe.z);
  if (g0 === null) { pe.work = null; pe.anim = job.walks ? job.anim : null; if (pe.prop) c.models['prop' + pe.prop.name].setMatrixAt(pe.prop.i, ZERO); pe.prop = null; return; }
  pe.y = g0;
  if (pe.fixedRot !== undefined) {
    // At home: the workplace goes where we worked out when we chose the house.
    pe.workRot = pe.rot = pe.fixedRot;
    if (pe.prop) {
      const dist = (PROP_DIST[pe.prop.name] ?? 0.85) * U, fx = Math.sin(pe.fixedRot), fz = Math.cos(pe.fixedRot);
      _p.makeRotationY(pe.fixedRot + Math.PI).setPosition(pe.x + fx * dist, pe.y, pe.z + fz * dist).multiply(_sU);
      pe.propAt = [pe.x + fx * dist, pe.y, pe.z + fz * dist];
      c.models['prop' + pe.prop.name].setMatrixAt(pe.prop.i, _p);
      c.models['prop' + pe.prop.name].instanceMatrix.needsUpdate = true;
    }
    return;
  }
  if (!pe.prop) { pe.workRot = pe.rot = Math.floor(rnd4() * 4) * Math.PI / 2; return; }
  const dist = (PROP_DIST[pe.prop.name] ?? 0.85) * U, start = Math.floor(rnd4() * 4);
  for (let i = 0; i < 4; i++) {
    const r = ((start + i) % 4) * Math.PI / 2, fx = Math.sin(r), fz = Math.cos(r);
    // The workplace's spot (and, for long ones like a sledge, the ground halfway) must be clear and level.
    let ok = true;
    for (const f of dist > 1.2 * U ? [0.9 * U, dist, dist + 0.8 * U] : [Math.max(dist, 0.6 * U)]) {
      const gx = walkable(pe.x + fx * f, pe.y, pe.z + fz * f);
      if (gx === null || Math.abs(gx - pe.y) > 0.6) ok = false;
    }
    if (!ok) continue;
    pe.workRot = pe.rot = r;
    _p.makeRotationY(r + Math.PI).setPosition(pe.x + fx * dist, pe.y, pe.z + fz * dist).multiply(_sU);
    pe.propAt = [pe.x + fx * dist, pe.y, pe.z + fz * dist];
    c.models['prop' + pe.prop.name].setMatrixAt(pe.prop.i, _p);
    c.models['prop' + pe.prop.name].instanceMatrix.needsUpdate = true;
    if (job.lift) { pe.lift = job.lift; }
    return;
  }
  // Nowhere to put it: they just work standing (a stall or loom that won't fit stays hidden).
  pe.workRot = pe.rot;
}
// Jobs done at home, in a workshop room (the others work out in the streets, fields and squares).
const INDOOR = new Set(['baker', 'potter', 'vase painter', 'sculptor', 'papyrus maker', 'glassblower', 'bead maker', 'weaver', 'seal carver', 'obsidian worker', 'mural painter', 'scribe', 'paper maker', 'silk weaver']);
/// A spot inside a house, near its door, with room in front for the workplace: [x, z, floor, facing], or null.
function indoorSpot({ f: [x, z, h, dx, dz] }, prop) {
  const qx = x - dx, qz = z - dz, ux = -dz, uz = dx;            // the doorway, and the direction along the wall
  const inside = (cx, cz) => world.get(cx, h, cz) === 0 && world.get(cx, h + 1, cz) === 0 && world.solid(cx, h - 1, cz) && !world.skyOpen(cx, h, cz);
  const path = (cx, cz) => (cx === qx - dx && cz === qz - dz) || (cx === qx - dx * 2 && cz === qz - dz * 2);   // keep the way in clear
  const dist = prop ? (PROP_DIST[prop] ?? 0.85) : 0;
  if (dist > 1.2) return null;
  for (const k of [1, 2, 3]) for (const l of [1, -1, 2, -2, 0]) {
    const wx = qx - dx * k + ux * l, wz = qz - dz * k + uz * l;
    if (!inside(wx, wz) || path(wx, wz)) continue;
    // Face sideways first (so you see them side-on from the door), then inward.
    for (const [fx, fz] of [[-ux * Math.sign(l || 1), -uz * Math.sign(l || 1)], [-dx, -dz], [ux * Math.sign(l || 1), uz * Math.sign(l || 1)]]) {
      if (prop) {
        const px = Math.floor(wx + 0.5 + fx * dist), pz = Math.floor(wz + 0.5 + fz * dist);
        if ((px !== wx || pz !== wz) && (!inside(px, pz) || path(px, pz))) continue;
      }
      return [wx + 0.5, wz + 0.5, h, Math.atan2(fx, fz)];
    }
  }
  return null;
}
let _seed4 = 1; const rnd4 = () => (_seed4 = (_seed4 * 16807) % 2147483647) / 2147483647;
const _joint = {};
function drawCrowd(c, time) {
  c.people.forEach((pe, k) => {
    const hidden = pe.indoors || !chunks.has(chunkKey(Math.floor(pe.x / CS), Math.floor(pe.z / CS)));
    if (hidden) {
      for (const name in c.meshes) c.meshes[name].setMatrixAt(k, ZERO);
      if (pe.tool) c.models['tool' + pe.tool.name].setMatrixAt(pe.tool.i, ZERO);
      if (pe.load) c.models['load' + pe.load.name].setMatrixAt(pe.load.i, ZERO);
      return;
    }
    const po = pose(pe.talking ? null : pe.anim, time + pe.t0, pe.moving, pe.phase);
    _p.makeRotationY(pe.rot).setPosition(pe.x, pe.y + pe.lift * U, pe.z);
    if (pe.down > 0) _p.multiply(_t.makeTranslation(0, 0.18 * U, 0)).multiply(_r.makeRotationX(-Math.PI / 2));   // knocked out, lying flat
    _p.multiply(_sU);   // (built in metres, drawn U blocks to the metre)
    // The upper body leans round the hips.
    _u.copy(_p).multiply(_t.makeTranslation(0, 0.75, 0)).multiply(_r.makeRotationX(po.lean)).multiply(_m.makeTranslation(0, -0.75, 0));
    for (const j in JOINTS) {
      const J = JOINTS[j], M = (_joint[j] ??= new THREE.Matrix4());
      M.copy(isUpper(j) ? _u : _p).multiply(_t.makeTranslation(J[0], J[1], J[2]));
      if (j === 'legL') M.multiply(_r.makeRotationX(po.legL));
      else if (j === 'legR') M.multiply(_r.makeRotationX(po.legR));
      else if (j === 'armL') M.multiply(_r.makeRotationX(po.armLx)).multiply(_r2.makeRotationZ(po.armLz));
      else if (j === 'armR') M.multiply(_r.makeRotationX(po.armRx)).multiply(_r2.makeRotationZ(po.armRz));
      else if (j === 'head') M.multiply(_r.makeRotationX(po.head));
    }
    for (const [name, joint, ctr, size] of BODY) {
      let cc = ctr, sz = size;
      if (name[0] === 'h' && name[1] === 'a' && name[2] === 't') {
        const piece = pe.hat?.find((q) => q[0] === name);
        if (!piece) { c.meshes[name].setMatrixAt(k, ZERO); continue; }
        sz = piece[1]; cc = piece[2];
      } else if ((name === 'robe' && !pe.robe) || (name === 'beard' && !pe.beard) || (name === 'hairBack' && !pe.longHair) || (name === 'neck' && !pe.necklace)) { c.meshes[name].setMatrixAt(k, ZERO); continue; }
      _o.copy(_joint[joint]).multiply(_t.makeTranslation(cc[0], cc[1], cc[2])).multiply(_s.makeScale(sz[0], sz[1], sz[2]));
      c.meshes[name].setMatrixAt(k, _o);
    }
    if (pe.tool) c.models['tool' + pe.tool.name].setMatrixAt(pe.tool.i, _joint.armR);
    if (pe.load) c.models['load' + pe.load.name].setMatrixAt(pe.load.i, _o.copy(_joint.head).multiply(_t.makeTranslation(0, 0.54, 0)));
  });
  for (const m of Object.values(c.meshes)) m.instanceMatrix.needsUpdate = true;
  for (const [key, m] of Object.entries(c.models)) if (!key.startsWith('prop')) m.instanceMatrix.needsUpdate = true;
}
function walkable(x, y, z) {
  const fx = Math.floor(x), fz = Math.floor(z);
  const g = world.groundY(fx, fz, Math.floor(y + 0.55 * U));
  if (g > y + 0.55 * U || g < y - 2.5 * U) return null;
  for (let k = 0; k < 1.8 * U; k++) if (world.solid(fx, Math.floor(g) + k, fz)) return null;   // (room for a whole person)
  if (IS_WATERY[world.get(fx, Math.floor(g), fz)]) return null;
  return g;
}
let crowdClock = 0, pathBudget = 0;
const STEPS8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
/// The way from (x0, z0) to (x1, z1) over open ground, as square centres to walk through (null if there's no way within
/// about 24 blocks). Steps up or down at most one block; diagonal steps only where both squares beside them are open,
/// so nobody cuts through the corner of a wall. Then straight stretches are merged so people walk in smooth lines.
function findPath(x0, y0, z0, x1, z1) {
  const sx = Math.floor(x0), sz = Math.floor(z0), tx = Math.floor(x1), tz = Math.floor(z1);
  if (sx === tx && sz === tz) return [[x1, z1]];
  const key = (x, z) => (x + 2097152) * 4194304 + (z + 2097152);   // (room for Polis World 2's 120 km)
  const prev = new Map([[key(sx, sz), -1]]), ys = new Map([[key(sx, sz), y0]]), q = [[sx, sz]];
  const open = (x, z, y) => { const g = walkable(x + 0.5, y, z + 0.5); return g !== null && Math.abs(g - y) <= 1.05 ? g : null; };
  let found = false;
  for (let h = 0; h < q.length && q.length < 1400; h++) {
    const [x, z] = q[h], y = ys.get(key(x, z));
    if (x === tx && z === tz) { found = true; break; }
    for (const [dx, dz] of STEPS8) {
      const nx = x + dx, nz = z + dz, k = key(nx, nz);
      if (prev.has(k) || Math.abs(nx - sx) > 24 || Math.abs(nz - sz) > 24) continue;
      if (dx && dz && (open(x + dx, z, y) === null || open(x, z + dz, y) === null)) continue;
      const g = open(nx, nz, y);
      if (g === null) continue;
      prev.set(k, key(x, z)); ys.set(k, g); q.push([nx, nz]);
    }
  }
  if (!found) return null;
  const cells = [];
  for (let k = key(tx, tz); k !== -1; k = prev.get(k)) cells.push([Math.floor(k / 4194304) - 2097152 + 0.5, (k % 4194304) - 2097152 + 0.5]);
  cells.reverse();
  // Keep only the corners.
  const path = [];
  for (let i = 1; i < cells.length; i++) {
    const last = i === cells.length - 1;
    if (last) { path.push([x1, z1]); break; }
    const [ax, az] = cells[i - 1], [bx, bz] = cells[i], [cx, cz] = cells[i + 1];
    if (bx - ax !== cx - bx || bz - az !== cz - bz) path.push([bx, bz]);
  }
  return path;
}
function updateCities(dt) {
  crowdClock += dt;
  pathBudget = 8;      // ways worked out per frame, so a busy street never makes the game stutter
  for (const [id, city] of Object.entries(G.cities)) {
    if (!city || !city.count || !CITY_INFO[id]) continue;
    const d = Math.hypot(city.center[0] - P.x, city.center[1] - P.z) - city.R;
    let c = crowds.get(id);
    if (!c && d < (city.v2 ? 40 * U : 120) && !(city.v2 && (city.tryT = (city.tryT || 0) - dt) > 0)) { c = makeCrowd(id, city); if (!c) city.tryT = 1; }
    if (!c) continue;
    const show = d < (city.v2 ? 60 * U : 150);
    // Polis World 2: the crowd keeps round you. As you walk on, the streets near you are worked out again, and anyone
    // left far behind turns up somewhere ahead instead (out of sight), going about their business.
    if (city.v2 && show && Math.hypot(P.x - city.near[0], P.z - city.near[1]) > 25 * U) {
      city.near = [P.x, P.z];
      city.streets = streetsNear(city, P.x, P.z, 90 * U); city.doors = streetsNear(city, P.x, P.z, 70 * U, true); city.okStreets = null;
      for (const pe of c.people) {
        if (Math.hypot(pe.x - P.x, pe.z - P.z) < 80 * U || pe.talking) continue;
        const pool = (pe.work ? city.doors : city.streets).filter((q) => Math.hypot(q[0] - P.x, q[1] - P.z) > 35 * U);
        if (!pool.length) continue;
        const q = pool[Math.floor(Math.random() * pool.length)];
        pe.x = q[0]; pe.z = q[1]; pe.y = q[2]; pe.path = null; pe.wait = Math.random() * 3;
        if (pe.work) { pe.work = q; pe.settled = false; if (pe.prop) c.models['prop' + pe.prop.name].setMatrixAt(pe.prop.i, ZERO); }
      }
    }
    if (show !== c.visible) { c.visible = show; for (const m of [...Object.values(c.meshes), ...Object.values(c.models)]) m.visible = show; }
    if (!show) continue;
    // Smoke rises from the bakers' ovens and the glassblowers' kilns.
    c.smokeT = (c.smokeT ?? 0) - dt;
    if (c.smokeT <= 0 && d < 60) {
      c.smokeT = 0.7;
      for (const pe of c.people) if (pe.propAt && (pe.prop?.name === 'oven' || pe.prop?.name === 'kiln') && Math.abs(pe.x - P.x) < 50 && Math.abs(pe.z - P.z) < 50 && Math.random() < 0.6)
        smoke(pe.propAt[0] + (Math.random() - 0.5) * 0.2, pe.propAt[1] + (pe.prop.name === 'kiln' ? 1.4 : 1.0), pe.propAt[2] + (Math.random() - 0.5) * 0.2);
    }
    // Some of the people who aren't at a stall do work that changes things round them.
    if (city.v2 && !c.roles) { c.roles = true; c.people.forEach((pe, k) => { if (!pe.work && pe.role === undefined) pe.role = k % 5 === 1 ? 'farmer' : k % 5 === 2 ? 'woodcutter' : k % 9 === 3 ? 'mason' : k % 7 === 4 ? 'gatherer' : k % 11 === 6 ? 'quarryman' : null; }); }
    for (const pe of c.people) {
      if (pe.role && !pe.talking && Math.abs(pe.x - P.x) < 90 * U && Math.abs(pe.z - P.z) < 90 * U) {
        if (pe.task && workAt(pe, dt)) continue;
        if (!pe.task && !(pe.path && pe.path.length) && pe.wait <= 0 && workScans > 0 && Math.random() < 0.5) {
          workScans--;
          const t = findTask(pe);
          if (t) { pe.task = t; pe.path = [[t.stand[0], t.stand[1]]]; pe.wait = 0; }
        }
      }
      if (pe.talking) { pe.moving = false; pe.rot = angleLerp(pe.rot, Math.atan2(P.x - pe.x, P.z - pe.z), Math.min(dt * 8, 1)); continue; }
      if (pe.down > 0) { pe.moving = false; pe.task = null; continue; }   // knocked out (updateLives wakes them)
      if (pe.flee > 0) {   // running away from you
        pe.flee -= dt;
        const [fx, fz] = pe.fleeDir, nx = pe.x + fx * 3.2 * dt, nz = pe.z + fz * 3.2 * dt, g = world.groundY(Math.floor(nx), Math.floor(nz), Math.floor(pe.y + 1.05));
        if (g <= pe.y + 1.05 && g > pe.y - 2 && roomFor(nx, nz, g, 0.3, 2)) { pe.x = nx; pe.z = nz; pe.y = g; pe.moving = true; pe.phase = (pe.phase || 0) + dt * 10; } else pe.flee = 0;
        pe.rot = Math.atan2(fx, fz);
        continue;
      }
      if (Math.abs(pe.x - P.x) > 90 * U || Math.abs(pe.z - P.z) > 90 * U) continue;
      if (city.v2 && lifeStep(c, city, pe, dt)) continue;   // their own day: home, work, lunch, an evening out, bed
      // Workers stay at their workplace and get on with their job (turning back to it after a chat).
      if (pe.work) { if (!pe.settled) settleWorker(c, pe); else if (pe.workRot !== undefined) pe.rot = angleLerp(pe.rot, pe.workRot, Math.min(dt * 4, 1)); pe.moving = false; continue; }
      pe.moving = false;
      if (pe.wait > 0) {
        // Standing about: now and then glance round, like people do.
        pe.wait -= dt;
        if (pe.look !== undefined) pe.rot = angleLerp(pe.rot, pe.look, Math.min(dt * 3, 1));
        if (Math.random() < dt * 0.25) pe.look = pe.rot + (Math.random() - 0.5) * 2.2;
        continue;
      }
      if (!pe.path || !pe.path.length) {
        // Somewhere new: another spot in the streets nearby, and the way there along open ground (round corners,
        // never through walls). If there's no way through, try somewhere else in a moment.
        if (pathBudget <= 0) continue;
        pathBudget--;
        const streets = city.okStreets || city.streets;
        const near = city.v2
          ? streets.filter((q) => (Math.abs(q[0] - pe.x) < 1.5 || Math.abs(q[1] - pe.z) < 1.5) && Math.hypot(q[0] - pe.x, q[1] - pe.z) < 30 * U)   // (along the street they're on)
          : streets.filter((q) => Math.abs(q[0] - pe.x) < 16 && Math.abs(q[1] - pe.z) < 16);
        const q = near.length ? near[Math.floor(Math.random() * near.length)] : streets[Math.floor(Math.random() * streets.length)];
        pe.path = q ? (city.v2 ? [[q[0], q[1]]] : findPath(pe.x, pe.y, pe.z, q[0], q[1])) : null;
        pe.look = undefined;
        if (!pe.path) { pe.wait = 0.5 + Math.random(); continue; }
        continue;
      }
      const [wx, wz] = pe.path[0], dx = wx - pe.x, dz = wz - pe.z, dist = Math.hypot(dx, dz);
      if (dist < 0.12 * U) {
        pe.path.shift();
        if (!pe.path.length) pe.wait = pe.idle ? 4 + Math.random() * 10 : 0.5 + Math.random() * 3;   // there: stop for a while
        continue;
      }
      const step = Math.min(pe.speed * dt * U, dist), nx = pe.x + dx / dist * step, nz = pe.z + dz / dist * step;
      const g = walkable(nx, pe.y, nz);
      if (g === null) { pe.path = null; pe.wait = 0.4; continue; }       // something new in the way (you built a wall?): find another way
      pe.x = nx; pe.z = nz; pe.y = pe.y < g ? Math.min(g, pe.y + dt * 8 * U) : Math.max(g, pe.y - dt * 10 * U); pe.moving = true;
      pe.phase += dt * 8;
      // Face the way you're walking (turning smoothly round corners).
      pe.rot = angleLerp(pe.rot, Math.atan2(dx, dz), Math.min(dt * 7, 1));
    }
    drawCrowd(c, crowdClock);
  }
}
// ---------- Polis World 2: townspeople's lives ----------
// Everyone in town has a home (a front door near where you first see them) and a day: up at six, out to work or about
// their errands, lunch with everyone in the square at noon, an evening out talking with neighbours, and home to bed by
// half past nine. They hurry indoors when a downpour comes or a hungry predator prowls close, and come out again after.
const hourNow = () => (G.clock % 1440) / 60;
function lifePlan(c, city, pe) {
  if (pe.home) return;
  const pool = city.doors.length ? city.doors : city.streets;
  const q = pool[Math.floor(Math.random() * pool.length)] || [pe.x, pe.z, pe.y];
  pe.home = [q[0], q[1], q[2]];
  if (!c.square) {
    // The square where everyone meets: the street spot nearest the middle of the crowd.
    let sx = 0, sz = 0; for (const o of c.people) { sx += o.x; sz += o.z; } sx /= c.people.length; sz /= c.people.length;
    const best = city.streets.reduce((b, q2) => (!b || Math.hypot(q2[0] - sx, q2[1] - sz) < Math.hypot(b[0] - sx, b[1] - sz) ? q2 : b), null);
    c.square = best ? [best[0], best[1], best[2]] : [sx, sz, pe.y];
  }
  pe.lunchSpot = null;
}
/// Walks straight towards (gx, gz) along open ground. Returns true on arrival (or if the way is blocked: then they
/// just stop where they are).
function walkTo(pe, gx, gz, speed, dt) {
  const dx = gx - pe.x, dz = gz - pe.z, dist = Math.hypot(dx, dz);
  if (dist < 0.3 * U) { pe.moving = false; return true; }
  const step = Math.min(speed * dt * U, dist), nx = pe.x + dx / dist * step, nz = pe.z + dz / dist * step;
  const g = walkable(nx, pe.y, nz);
  if (g === null) { pe.moving = false; pe.blockedT = (pe.blockedT || 0) + dt; return pe.blockedT > 3; }
  pe.blockedT = 0;
  pe.x = nx; pe.z = nz; pe.y = pe.y < g ? Math.min(g, pe.y + dt * 8 * U) : Math.max(g, pe.y - dt * 10 * U);
  pe.moving = true; pe.phase += dt * (speed > 2 ? 12 : 8);
  pe.rot = angleLerp(pe.rot, Math.atan2(dx, dz), Math.min(dt * 7, 1));
  return false;
}
/// One townsperson's next moment of their day. Returns true if it handled them (they're going somewhere for a reason,
/// or at home), false to let them carry on as usual (working, or wandering the streets).
function lifeStep(c, city, pe, dt) {
  lifePlan(c, city, pe);
  const h = hourNow();
  // Danger: a hunting or angry animal close by sends everyone near running for their door.
  if ((c.dangerT = (c.dangerT ?? 0) - dt) <= 0) {
    c.dangerT = 1;
    c.danger = mobs.filter((m) => !m.dead && !m.tame && (m.hunting || m.angry > 0) && Math.abs(m.x - c.square[0]) < 90 * U && Math.abs(m.z - c.square[1]) < 90 * U);
  }
  const scared = c.danger.some((m) => Math.hypot(m.x - pe.x, m.z - pe.z) < 16 * U);
  if (scared && !pe.scared) { pe.scared = true; if (Math.hypot(pe.x - P.x, pe.z - P.z) < 25 * U && Math.random() < 0.3) message(`${pe.name}: "Run! Get inside!"`); }
  if (!scared && pe.scared && !c.danger.length) pe.scared = false;
  const night = h < 6 || h >= 21.5, storm = W.want >= 0.7 && W.now > 0.5;
  const goHome = night || pe.scared || (storm && !pe.work) || (pe.work && h >= 19);
  if (goHome) {
    pe.goal = 'home'; pe.anim = pe.work ? pe.anim : null;
    if (pe.indoors) return true;
    if (walkTo(pe, pe.home[0], pe.home[1], pe.scared ? 3.2 : storm ? 2.4 : 1.3, dt)) { pe.indoors = true; pe.away = !!pe.work; pe.moving = false; }
    if (pe.work) pe.away = true;
    return true;
  }
  if (pe.indoors) {
    // Out of the door again (in the morning, after the rain, once the danger's gone), a few at a time.
    if (Math.random() < dt * 0.4) { pe.indoors = false; pe.x = pe.home[0]; pe.z = pe.home[1]; pe.y = pe.home[2] ?? pe.y; pe.goal = null; }
    return true;
  }
  // Lunch in the square at noon; an evening out talking with friends.
  const lunch = h >= 12 && h < 13 && (!pe.work || pe.job % 2 === 0), evening = h >= 18 && !pe.work;
  if (lunch || evening) {
    if (!pe.lunchSpot || pe.goal !== (lunch ? 'lunch' : 'evening')) {
      const a = Math.random() * Math.PI * 2, r = (1.2 + Math.random() * 4) * U;
      const sx = c.square[0] + Math.cos(a) * r, sz = c.square[1] + Math.sin(a) * r;
      pe.lunchSpot = walkable(sx, c.square[2], sz) !== null ? [sx, sz] : [c.square[0], c.square[1]];
      pe.goal = lunch ? 'lunch' : 'evening';
    }
    if (pe.work) pe.away = true;
    if (!walkTo(pe, pe.lunchSpot[0], pe.lunchSpot[1], 1.2, dt)) { pe.anim = null; return true; }
    // There: face the middle of the square (and so each other), and eat, or talk.
    pe.rot = angleLerp(pe.rot, Math.atan2(c.square[0] - pe.x, c.square[1] - pe.z), Math.min(dt * 3, 1));
    pe.anim = lunch ? 'eat' : (pe.job % 3 === 0 ? 'wave' : 'chat');
    return true;
  }
  if (pe.goal === 'lunch' || pe.goal === 'evening') { pe.goal = null; pe.anim = null; }
  // Back to work after lunch (or in the morning), to the very spot they work at.
  if (pe.work && pe.away) {
    pe.anim = null;
    if (walkTo(pe, pe.work[0], pe.work[1], 1.4, dt)) { pe.away = false; pe.settled = false; pe.anim = (JOBS[CITY_INFO[pe.city].jobs[pe.job % CITY_INFO[pe.city].jobs.length][0]] || {}).anim || null; }
    return true;
  }
  return false;
}
/// What a townsperson says they're up to, by the time of day (for talking to them).
function lifeLine(pe) {
  const h = hourNow();
  if (pe.scared) return "There's a wild animal about! I'm not staying out here.";
  if (h >= 21 || h < 6) return "It's late — I'm off home to bed.";
  if (W.want >= 0.7 && W.now > 0.5) return 'What a downpour! I\'m getting indoors.';
  if (h >= 12 && h < 13) return 'Lunchtime! Everyone eats in the square at noon.';
  if (h >= 18) return pe.work ? "Nearly time to pack up and go home." : 'I always meet my friends in the square in the evening.';
  if (h < 8) return 'Good morning! I\'ve only just got up.';
  return null;
}
/// The townsperson your pointer is on, if any (a quick box test instead of testing every body part).
const _box = new THREE.Box3(), _hit = new THREE.Vector3();
function aimCrowd(r, maxT) {
  let best = null, bt = maxT;
  for (const c of crowds.values()) {
    if (!c.visible) continue;
    for (const pe of c.people) {
      if (pe.indoors || Math.abs(pe.x - P.x) > 8 * U || Math.abs(pe.z - P.z) > 8 * U) continue;
      _box.min.set(pe.x - 0.32 * U, pe.y, pe.z - 0.32 * U); _box.max.set(pe.x + 0.32 * U, pe.y + 2.05 * U, pe.z + 0.32 * U);
      if (r.intersectBox(_box, _hit)) { const t = _hit.distanceTo(r.origin); if (t < bt) { bt = t; best = pe; } }
    }
  }
  return best ? { who: best, t: bt } : null;
}
let roadsPlanned = false;
function updateNpcs(dt) {
  // Roads: once a session for everything built so far (villages from before roads get theirs), then laid bit by bit.
  if (!roadsPlanned && G.camp && G.villagers.length && soilY(Math.round(G.camp.spawn[0]), Math.round(G.camp.spawn[1])) && Math.hypot(P.x - G.camp.spawn[0], P.z - G.camp.spawn[1]) < 60) { roadsPlanned = true; try { roadsForAll(); } catch (err) { console.warn('roads', err); } }
  try { layPaths(dt); } catch (err) { console.warn('paths', err); }
  villageClock += dt;
  for (const n of npcs) {
    if (!n.body.g.visible) continue;
    if (Math.hypot(n.x - P.x, n.z - P.z) > 120) continue;
    if (n.down > 0) { n.body.g.rotation.x = -Math.PI / 2; n.body.g.position.set(n.x, n.y + 0.18 * U, n.z); continue; }   // knocked out: lying on the ground
    watchPlayer(n.body, n.x, n.z, dt);
    // In the saddle: he goes wherever his horse goes, and sits there while he talks to you.
    if (n.mounted && !n.mounted.dead) {
      const h = n.mounted;
      n.x = h.x; n.z = h.z; n.y = h.y + (h.kind === 'camel' ? 1.42 : 1.22);
      n.body.g.position.set(n.x, n.y, n.z);
      n.body.g.rotation.y = n.talking ? angleLerp(n.body.g.rotation.y, Math.atan2(P.x - n.x, P.z - n.z), Math.min(dt * 8, 1)) : h.g.rotation.y;
      n.body.legs[0].rotation.x = -1.35; n.body.legs[1].rotation.x = -1.35;
      n.body.arms[0].rotation.x = -0.8; n.body.arms[1].rotation.x = -0.8;
      continue;
    }
    // Villagers with a job stay at their workplace and get on with it.
    // A villager with a job and no house of their own sets out to build one (December 19).
    // First a workplace for their job (a farm, a quarry, a forge…), then the house (afternoon, December 19).
    // (Orders that were the job itself before workplaces, "harvest the crops" and "cut wood", don't stop them; and a
    // house not yet begun gives way to the workplace.)
    if (n.kind === 'villager' && (n.v.order === 'farm' || n.v.order === 'fell') && WORKPLACE[n.v.role] && n.v.work?.role !== n.v.role && !n.v.build) n.v.order = null;
    // As soon as they come to the village (December 19): a little shelter first, then a farm if the village has none,
    // then the workplace for their job. (A big house is for later, if you ask.) A house not yet begun gives way.
    const ours = (n.kind === 'villager' || n.kind === 'refugee') && n.v && !n.seek;
    if (ours && n.v.build?.type === 'house' && n.v.build.i === 0 && !n.v.homeBuilt && n.v.order !== 'build') { n.v.build = null; n.buildT = 0; }
    const wantBuild = ours && !n.v.build && !n.v.order && !n.talking ? nextToBuild(n) : null;
    if (wantBuild && (n.buildT = (n.buildT ?? 4 + n.phase0 % 6) - dt) <= 0) {
      n.buildT = 60;
      const near = Math.hypot(n.x - P.x, n.z - P.z) < 60;
      if (startBuilding(n.v, wantBuild)) { if (near) message(wantBuild === 'shelter' ? `${n.v.name} is clearing some ground to build a little shelter.` : wantBuild === 'farmstead' && n.v.role !== 'farmer' ? `${n.v.name} is going to make a farm for the village.` : `${n.v.name} is going to build ${BUILDINGS[wantBuild].name} to work in. First, to gather what it needs!`); }
      else if (near && !n.saidNoSite) { n.saidNoSite = true; message(`${n.v.name}: "There's nowhere near the camp I can clear: it's all water, cliffs, city or things you've built."`); }
    }
    if ((n.kind === 'villager' || n.kind === 'refugee') && n.v?.build && !n.seek && (!n.v.order || n.v.order === 'build') && !n.talking) { if (builderStep(n, dt)) continue; }
    else if (n.kind === 'villager' && n.v.work && n.v.work.role === n.v.role && !n.v.order && !n.talking) { if (workStep(n, dt)) continue; }
    else if (n.kind === 'villager' && n.v.order && n.v.order !== 'work' && !n.talking) { if (orderStep(n, dt)) continue; }
    else if (n.kind === 'villager' && n.v.spot && !n.talking && Math.hypot(n.x - n.v.spot[0], n.z - n.v.spot[1]) > 1.5) {
      n.tx = n.v.spot[0]; n.tz = n.v.spot[1]; n.home = [n.tx, n.tz]; n.roam = 0.2; n.wait = 0;   // back to work (walking)
    }
    else if (n.kind === 'villager' && n.v.spot && !n.talking) {
      try { villagerWorld(n, dt); } catch (err) { console.warn('villager work', err); }
      const r = ROLES[n.v.role], po = pose(r.anim, villageClock + n.phase0, false, 0);
      n.body.g.rotation.y = angleLerp(n.body.g.rotation.y, n.v.spot[3], Math.min(dt * 4, 1));
      n.body.legs[0].rotation.x = po.legL; n.body.legs[1].rotation.x = po.legR;
      n.body.arms[0].rotation.set(po.armLx, 0, po.armLz); n.body.arms[1].rotation.set(po.armRx, 0, po.armRz);
      n.body.g.position.set(n.x, n.y, n.z);
      continue;
    }
    // A refugee who has just arrived walks straight up to you to ask for help (and you decide their job).
    if (n.seek) {
      const d = Math.hypot(P.x - n.x, P.z - n.z);
      if (d > 70 || n.v.role) n.seek = false;
      else if (d < 2.6 && !openPanel && !dialogueOpen && !D.mode) { n.seek = false; n.talking = true; if (document.pointerLockElement) document.exitPointerLock(); villageTalk(n, 'start'); }
      else { n.tx = P.x + (n.x - P.x) / d * 1.8; n.tz = P.z + (n.z - P.z) / d * 1.8; n.wait = 0; }
    }
    if (n.chase && !n.talking) personChase(n, dt);
    let moving = false;
    if (n.talking) { n.body.g.rotation.y = angleLerp(n.body.g.rotation.y, Math.atan2(P.x - n.x, P.z - n.z), Math.min(dt * 8, 1)); }
    else {
      const dx = n.tx - n.x, dz = n.tz - n.z, dist = Math.hypot(dx, dz);
      if (n.wait > 0) n.wait -= dt;
      else if (dist < 0.2) { n.wait = 2 + Math.random() * 5; const a = Math.random() * Math.PI * 2, r = 1 + Math.random() * n.roam; n.tx = n.home[0] + Math.cos(a) * r; n.tz = n.home[1] + Math.sin(a) * r; }
      else {
        const spd = n.chase ? 3.6 : n.fleeT > 0 ? ((n.fleeT -= dt), 3.4) : n.chaseMob ? 3.2 : n.seek ? 2.4 : n.v?.order === 'follow' || n.v?.order === 'guard' ? (Math.hypot(n.x - P.x, n.z - P.z) > 8 ? 4.5 : 2.6) : 1.2, nx = n.x + dx / dist * Math.min(spd * dt, dist), nz = n.z + dz / dist * Math.min(spd * dt, dist);
        const g = world.groundY(Math.floor(nx), Math.floor(nz), Math.floor(n.y + 1.05));
        if (g <= n.y + 1.05 && g > n.y - 2.5 && roomFor(nx, nz, g, 0.34, 2) && !(world.hasWater(Math.floor(nx), Math.floor(nz)) && g < WL)) {
          n.x = nx; n.z = nz; moving = true;
          n.body.g.rotation.y = angleLerp(n.body.g.rotation.y, Math.atan2(dx, dz), Math.min(dt * 8, 1));
        } else { n.tx = n.x; n.tz = n.z; }
      }
    }
    const g = world.groundY(Math.floor(n.x), Math.floor(n.z), Math.floor(n.y + 1.05));
    n.y = n.y < g ? Math.min(g, n.y + dt * 8) : Math.max(g, n.y - dt * 10);
    n.phase = moving ? n.phase + dt * 8 : 0;
    const sw = moving ? Math.sin(n.phase) * 0.6 : 0;
    n.body.legs[0].rotation.x = sw; n.body.legs[1].rotation.x = -sw; n.body.arms[0].rotation.x = -sw; n.body.arms[1].rotation.x = sw;
    n.body.g.position.set(n.x, n.y, n.z);
    if (n.mark) n.mark.rotation.y += dt * 2;
  }
}
function interact(who) {
  if (who.kind === 'machine') { useMachine(who.m); return; }
  if (who.kind === 'jungle') { if (jungle) jungle.hit(who.c, toolDamage(heldTool()), P); P.swing = 0.25; return; }
  if (SPECIES[who.kind]) { hitMob(who); return; }
  if (FISH[who.kind]) { touchSwimmer(who); return; }
  if (who.kind === 'relic') { takeRelic(who); return; }
  if (who.kind === 'wanderer' && who.type === 'barbarian' && who.chase) { if (Math.hypot(who.x - P.x, who.z - P.z) < 4) hitBarbarian(who); return; }
  if (Math.hypot(who.x - P.x, who.z - P.z) > 5) { message(`Walk closer to talk to ${who.name}`); return; }
  if (who.down > 0) { message(`${personName(who)} is knocked out, and can't talk right now.`); return; }
  if (who.chase) { message(`${personName(who)} is too angry to talk! Get away, or fight back.`); return; }
  who.talking = true;
  talkPage(who, 'start');
}
// Leonardo, in his workshop: much more to say than an ordinary guide.
const LEO = {
  start: "Ah — a visitor! Come in, come in, but mind the drawings, they get everywhere. I am Leonardo, from the little town of Vinci in the hills near here. I paint, I build, I take things apart to see how they work — and I write everything down.",
  life: "I was born in 1452 in Vinci. My father was a notary, and when I was about fourteen he sent me here to Florence to learn in the workshop of Andrea del Verrocchio. I ground colours, cast bronze and learned to paint. People say that when my master saw an angel I painted in one of his pictures, he gave up painting altogether! Later I worked for the Duke of Milan for seventeen years. I write with my left hand, and I buy caged birds in the market just to set them free.",
  when: "You noticed! Everyone else in your world lived long, long before me — Plato in Athens lived almost two thousand years earlier. I live around the year 1500. We call this time the Renaissance, which means 'rebirth', because we are rediscovering the old books of Greece and Rome, and then going further than they did.",
  machines: "Look around the yard! The flying machine, the glider up on its tower, the aerial screw, the cart that drives itself, the armoured car, the great crossbow, the paddle boat down on the river, my knight and my lion. Here every one of them works — go and try them! Walk up to one and press X.",
  really: "Some, yes. In 2004 a museum here in Florence built my cart, and it rolled along by itself. A robot engineer built my knight in 2002, and it moved. In the year 2000 a skydiver floated down under a parachute built just like my drawing. But my flying machine never could have flown: a person's arms are far too weak to flap such big wings. Birds are mostly muscle and hollow bone. I did not understand that yet when I drew it.",
  fly: "Climb into the flying machine and press Space to beat the wings — keep pressing to climb higher. Steer by looking where you want to go, and hold W to fly forward. Shift brings you down gently. If you would rather float, climb the ladder up my tower and take the glider. And carry a parachute, just in case!",
  mirror: "I write from right to left, with every letter backwards. Hold my notebook up to a mirror and you can read it easily. Why do I do it? I am left-handed, so it keeps my hand out of the wet ink — and perhaps it keeps my ideas away from nosy eyes. Nobody knows for certain. More than 7,000 of my pages still exist, and perhaps as many again are lost.",
  notebooks: "I carry a little notebook on my belt wherever I go. In it I put faces I see in the market, the way water swirls round a rock, the bones of a hand, and lists of things to find out. One of them says: 'Describe the tongue of the woodpecker.' I never stop asking questions.",
  paint: "Only about fifteen or twenty of my paintings are left in the world — I start far more than I finish. For the Duke of Milan I painted The Last Supper on the wall of a dining hall. I tried a new way of painting and, alas, it started to flake off while I was still alive. And here in Florence I am painting a lady called Lisa, with a smile you can never quite catch. I have kept her with me for years, because I cannot stop adding to her. People will call her the Mona Lisa.",
  study: "Everything! How birds fly. How water flows — I have drawn plans to change the course of the river Arno. Plants, rocks, light and shadow, the moon. And how the human body works: bones, muscles and the heart. I drew the heart so carefully that doctors still study my drawings today. I also drew a man inside a circle and a square, to show how the body fits perfect shapes. People call it the Vitruvian Man.",
  legacy: "I will die in France in 1519, as the guest of the French king, and leave my notebooks to my pupil Francesco Melzi. After him they were scattered and sold page by page, and for hundreds of years almost nobody read them. When people finally did, they found a tank, a helicopter, a parachute, a diving suit and a robot knight, all drawn four hundred years too early. Today, when someone is good at everything, people call them 'a Renaissance man' — and they think of me.",
};
function leoTalk(who, page) {
  const go = (p) => () => leoTalk(who, p);
  const bye = ['Goodbye', () => closeDialogue(who)];
  const back = ['Ask something else', go('menu')];
  const menu = [
    ['Who are you?', go('life')], ['Tell me about your machines', go('machines')], ['Why is your writing backwards?', go('mirror')],
    ['What do you paint?', go('paint')], ['What else do you study?', go('study')], ['What happened to your ideas?', go('legacy')],
    ['Do you have anything I could use?', go('gifts')], ['I lost one of your machines…', go('lost')], bye,
  ];
  const show = (text, choices) => showDialogue(who.name, who.title, text, choices);
  if (!G.talked.has('florence')) { G.talked.add('florence'); addStars(1, 'You met Leonardo da Vinci!'); }
  if (LEO[page] && page !== 'start' && !G.talked.has('leo:' + page)) {
    G.talked.add('leo:' + page);
    const n = Object.keys(LEO).filter((k) => k !== 'start' && G.talked.has('leo:' + k)).length;
    if (n === 3 || n === 6 || n === Object.keys(LEO).length - 1) addStars(1, n === Object.keys(LEO).length - 1 ? 'You heard everything Leonardo had to tell you!' : 'Leonardo has taught you a lot!');
  }
  if (page === 'start') show(LEO.start, menu);
  else if (page === 'menu') show('What else would you like to know?', menu);
  else if (page === 'life') show(LEO.life, [['You live much later than everyone else!', go('when')], back, bye]);
  else if (page === 'machines') show(LEO.machines, [['Could they really work?', go('really')], ['How do I fly?', go('fly')], back, bye]);
  else if (page === 'mirror') show(LEO.mirror, [['What is in your notebooks?', go('notebooks')], back, bye]);
  else if (page === 'gifts') {
    if (!G.talked.has('leo:gifts')) {
      G.talked.add('leo:gifts');
      give('parachute', 1); give('divingSuit', 1); refreshHotbar(); scheduleSave();
      show("Take these! My parachute: a tent of linen on a wooden frame. Hold it in your hand, step off somewhere high, and you will float down gently. And my diving hood, from when I worked in Venice: put it on in your inventory and you can walk on the bottom of the sea and see far through the water. You can make more yourself — look under Tools and Clothing.", [['Thank you!', go('menu')], bye]);
    } else show("I have already given you my parachute and my diving hood. You can make more yourself: look under Tools and Clothing in your inventory. A parachute needs cotton cloth and sticks; a diving hood needs leather and glass.", [back, bye]);
  } else if (page === 'lost') {
    if (machines) machines.reset();
    show("Ha! It happens to the best inventors. I will build them again — there, every machine is back in the yard where it belongs, and the boat is back on the river.", [back, bye]);
  } else if (LEO[page]) show(LEO[page], [back, bye]);
}
function talkPage(who, page) {
  if (who.kind === 'refugee' || who.kind === 'villager') { villageTalk(who, page); return; }
  if (who.kind === 'king') { kingTalk(who, page); return; }
  if (who.kind === 'story') { storyTalk(who, page); return; }
  if (who.kind === 'wanderer') { wandererTalk(who, page); return; }
  if (who.kind === 'famous') { famousTalk(who, page); return; }
  if (who.kind === 'guard') { showDialogue(who.name, who.title, ['Stand back from the throne, please.', 'The ruler is right here. Speak to them, if you dare.', 'All quiet today. Just how I like it.'][Math.floor(Math.random() * 3)], [['Goodbye', () => closeDialogue(who)]]); return; }
  if (who.kind === 'merchant') { money.merchantTalk(who, page); return; }
  if (who.kind === 'clerk') { money.clerkTalk(who, page); return; }
  if (who.kind === 'changer') { money.changerTalk(who, page); return; }
  if (who.kind === 'guide' && who.site === BANK_ID) { money.nabuTalk(who, page); return; }
  if (who.kind === 'trader' || who.kind === 'hunter') { travellerTalk(who, page); return; }
  let text = '', choices = [];
  if (who.kind === 'guide' && who.site === 'florence') { leoTalk(who, page); return; }
  if (who.kind === 'guide') {
    const t = SITE_TEXT[who.site];
    if (page === 'more') { text = t.more; if (!G.talked.has(who.site)) { G.talked.add(who.site); addStars(1, `${who.name} taught you about ${t.name}!`); } choices = [['Back', 'start'], ['Goodbye', null]]; }
    else { text = `${t.hello} I'm ${who.name}, ${who.title.toLowerCase()}. ${t.fact}`; choices = [['Tell me more', 'more'], ['Goodbye', null]]; }
    showDialogue(who.name, who.title, text, choices.map(([l, p]) => [l, () => p ? talkPage(who, p) : closeDialogue(who)]));
    return;
  }
  const info = CITY_INFO[who.city], job = info.jobs[who.job % info.jobs.length], city = SITE_TEXT[who.city].name;
  const talk = TALK[who.city];
  if (!G.talked.has(who.name + who.city)) { G.talked.add(who.name + who.city); }
  const title = job[0][0].toUpperCase() + job[0].slice(1);
  // Each person starts at a different fact on each subject, and tells you the next one if you ask again.
  who.asked ??= {};
  const pick = (key, list) => {
    const n = who.asked[key] ?? 0; who.asked[key] = n + 1;
    const i = (who.job * 7 + who.name.length + n) % list.length;
    const id = `fact:${who.city}:${key}:${i}`;
    if (!G.talked.has(id)) {
      G.talked.add(id);
      const learned = [...G.talked].filter((k) => k.startsWith('fact:')).length;
      if (learned % 5 === 0) addStars(1, `You've learned ${learned} facts from the people of the ancient world! A star for you.`);
    }
    return list[i];
  };
  const go = (p) => () => talkPage(who, p);
  const bye = ['Goodbye', () => closeDialogue(who)];
  const more = ['Ask something else', go('ask')];
  const topics = [['What do you eat?', 'food'], ['What do children do here?', 'kids'], ['What are homes like?', 'home'], ['What do people believe?', 'gods'], ['What do you do for fun?', 'fun']];
  const show = (text, choices) => showDialogue(who.name, title, text, choices);
  if (!talk) {   // (every city has its own facts; this is only a safety net)
    show(`Hello! I'm ${who.name}, ${/^[aeiou]/i.test(job[0]) ? 'an' : 'a'} ${job[0]} here in ${city}. ${job[1]}`, [bye]);
    return;
  }
  const jobFacts = talk.jobs[job[0]] || [job[1]];
  const order = ORDERS[job[0]], askOrder = order ? [['Could you make something for me?', go('order')]] : [];
  // Anyone in a city will trade: buy and sell for the city's own money, or swap goods for goods.
  const askTrade = MONEY[who.city] ? [['Will you trade with me?', () => { closeDialogue(who); who.trade = job[0]; money.open('trade', who); }]] : [];
  if (page === 'start') {
    const hello = talk.hello[(who.job + who.name.length) % talk.hello.length];
    const me = info.style === 'indus'
      ? `We don't know what people here called themselves, because nobody can read our writing yet. Just call me ${who.name}.`
      : `I'm ${who.name}, ${/^[aeiou]/i.test(job[0]) ? 'an' : 'a'} ${job[0]} here in ${city}.`;
    const now = who.kind === 'citizen' && G.cities[who.city]?.v2 ? lifeLine(who) : null;
    show(`${hello} ${me} ${now ? now + ' ' : ''}${pick('job', jobFacts)}`, [['Tell me more about your work', go('job')], ...askTrade, ...askOrder, ['Ask about life here', go('life')], ['Tell me about the famous buildings', go('wonder')], ['Teach me a word', go('word')], bye]);
  } else if (page === 'ask') {
    show('What would you like to know?', [['Tell me more about your work', go('job')], ...askTrade, ...askOrder, ['Ask about life here', go('life')], ['Tell me about the famous buildings', go('wonder')], ['Teach me a word', go('word')], bye]);
  } else if (page === 'order' && order) {
    // Ask a craftsperson to make you something, in return for goods (people often bartered, goods for goods).
    const [item, n] = order.make, wants = order.want.map(([w, c]) => `${c} ${ITEM[w].name.toLowerCase()}`).join(' and ');
    const have = order.want.every(([w, c]) => inv.count(w) >= c);
    show(`I can make you ${n > 1 ? n + ' ' : (/^[aeiou]/i.test(ITEM[item].name) ? 'an ' : 'a ')}${ITEM[item].name.toLowerCase()}. In return, I'd like ${wants}.${have ? '' : ' Come back when you have them!'}`,
      have ? [[`Deal! (give ${wants})`, go('deal')], ['Maybe later', go('ask')], bye] : [['All right', go('ask')], bye]);
  } else if (page === 'deal' && order) {
    if (!order.want.every(([w, c]) => inv.count(w) >= c)) { talkPage(who, 'order'); return; }
    for (const [w, c] of order.want) inv.remove(w, c);
    const [item, n] = order.make, left = inv.add(item, n);
    if (left) dropItem(item, left, P.x, P.y + 1, P.z);
    refreshHotbar(); scheduleSave();
    if (!G.talked.has('order:' + who.city + ':' + job[0])) { G.talked.add('order:' + who.city + ':' + job[0]); addStars(1, `${who.name} made you something! A star for trading in ${city}.`); }
    show(order.done, [['Thank you!', go('ask')], bye]);
  } else if (page === 'life') {
    show(`Ask me anything about life in ${city} ${info.when}!`, [...topics.map(([l, k]) => [l, go(k)]), ['How many people live here?', go('people')], ['Back', go('ask')]]);
  } else if (page === 'job') {
    show(pick('job', jobFacts), [['Tell me more', go('job')], more, bye]);
  } else if (page === 'wonder') {
    show(pick('wonder', talk.wonder), [['Tell me more', go('wonder')], more, bye]);
  } else if (page === 'word') {
    show(pick('words', talk.words), [['Another word', go('word')], more, bye]);
  } else if (page === 'people') {
    const people = crowds.get(who.city)?.people.length || 1;
    const each = Math.round(info.population / people / (info.population / people > 10000 ? 1000 : 100)) * (info.population / people > 10000 ? 1000 : 100);
    show(`${info.guess ? 'Nobody counted for sure, but historians think perhaps' : 'About'} ${info.population.toLocaleString()} people lived in ${city} ${info.when}. In this game, each person you meet in the streets stands for about ${each.toLocaleString()} real people, so imagine how crowded it really was!`, [['Ask about life here', go('life')], more, bye]);
  } else if (talk[page]) {
    show(pick(page, talk[page]), [['Tell me more', go(page)], ['Ask about life here', go('life')], bye]);
  }
}

// ---------- refugees and your village ----------
let villageClock = 0, refugeeT = 70, villageFireT = 3;   // the first refugee comes along about a minute after you start
/// A spot near camp for someone's work, with level ground in front for their workplace: [x, z, y, facing].
// ---------- the travellers from the phone game ----------
// Darius the trader with his llama, and Tarkan the hunter with his horse, iron spear and eagle, camp near your home.
// (The third, the refugee looking for a new home, arrives on the road now and then: see updateVillage.)
const TRADES = {
  darius: [[['planks', 3], ['wheatSeeds', 4]], [['copperOre', 3], ['tea', 2]], [['planks', 8], ['silk', 2]], [['goldIngot', 1], ['blueCloth', 4]], [['tea', 1], ['coal', 4]], [['wool', 4], ['dates', 3]],
    // What came out of the pharaoh's tomb. Darius has never seen the like, and pays for it.
    [['goldenMask', 1], ['goldIngot', 9]], [['ankh', 1], ['goldIngot', 6]], [['canopicJar', 1], ['goldIngot', 5]],
    [['scarab', 1], ['goldIngot', 4]], [['shabti', 1], ['goldIngot', 4]],
    [['jadeCong', 1], ['goldIngot', 9]], [['jadeAxe', 1], ['goldIngot', 8]], [['jadeBi', 1], ['goldIngot', 6]]],
  tarkan: [[['leather', 4], ['ironSpear', 1]], [['leather', 2], ['ironOre', 2]], [['apple', 3], ['leather', 1]], [['rawBeef', 2], ['feather', 3]], [['wool', 2], ['fishingRod', 1]]],
};
let eagle = null;
function spawnTravellers() {
  if (!G.camp) return;
  const [cx, cz] = G.camp.spawn;
  const [dx, dz] = world.nearestLand(Math.floor(cx + 10), Math.floor(cz + 6));
  const d = addNpc('trader', 'Darius', 'Traveller', dx + 0.5, dz + 0.5, [0xbd8a5c, 0x1f3a8c, 0x1f3a8c], { roam: 4, who: 'darius',
    hat: [['hat1', [0.56, 0.2, 0.56], [0, 0.5, 0], 0xf0c24c], ['hat2', [0.42, 0.14, 0.42], [0, 0.66, 0], 0xe8b438]], beard: true, hair: 0x1e140c });
  d.body.g.add(boxMesh(0.62, 0.18, 0.18, 0x2a5fb0, 0, 1.55, -0.24));   // a rolled blue silk rug on his back
  d.body.g.add(boxMesh(0.66, 0.06, 0.2, 0xe0b84a, 0, 1.55, -0.24));
  const llama = addMob('llama', d.x + 1.5, d.z - 1); llama.follow = d; llama.tame = true;
  const [hx, hz] = world.nearestLand(Math.floor(cx - 11), Math.floor(cz - 8));
  const h = addNpc('hunter', 'Tarkan', 'Hunter', hx + 0.5, hz + 0.5, [0xcc9a70, 0x75522e, 0x4c3c2a], { roam: 5, who: 'tarkan',
    hat: [['hat1', [0.56, 0.22, 0.56], [0, 0.5, 0], 0x8a7058], ['hat2', [0.62, 0.08, 0.62], [0, 0.4, 0], 0xb8a080]], hair: 0x5a3820 });
  h.body.g.add(boxMesh(0.16, 0.6, 0.16, 0x6e4428, 0.18, 1.25, -0.22));   // a quiver of arrows on his back
  for (const ox of [0.14, 0.2, 0.24]) h.body.g.add(boxMesh(0.03, 0.2, 0.03, 0xe8e2d0, ox, 1.63, -0.22));
  if (ICON_CANVAS.has('ironSpear')) { const spear = new THREE.Mesh(itemModel('ironSpear', 'hand'), MODEL_MAT); h.body.arms[1].add(spear); }
  // Tarkan hunts from horseback, the way hunters did from Persia to the steppe. The horse roams near camp and he
  // rides it; nobody else can take his horse.
  const [phx, phz] = world.nearestLand(Math.floor(h.x + 2), Math.floor(h.z - 1));
  const horse = addMob('horse', phx + 0.5, phz + 0.5); horse.tame = true; horse.mount = h; horse.home = [phx + 0.5, phz + 0.5]; h.mounted = horse;
  // His eagle circles high overhead.
  const g = new THREE.Group(), wings = [];
  g.add(boxMesh(0.22, 0.2, 0.5, 0x5a3a20, 0, 0, 0)); g.add(boxMesh(0.18, 0.18, 0.18, 0xf2efe6, 0, 0.04, 0.32)); g.add(boxMesh(0.06, 0.06, 0.08, 0xe8b830, 0, 0.02, 0.44)); g.add(boxMesh(0.2, 0.04, 0.22, 0xf2efe6, 0, 0, -0.34));
  for (const sx of [-1, 1]) { const w = new THREE.Group(); w.position.set(sx * 0.1, 0.04, 0); w.add(boxMesh(0.7, 0.03, 0.3, 0x4a2e18, sx * 0.35, 0, 0)); g.add(w); wings.push(w); }
  scene.add(g); eagle = { g, wings, owner: h, a: 0 };
}
function updateTravellers(dt) {
  for (const m of mobs) if (m.follow && !m.angry && !(m.flee > 0)) { m.home = [m.follow.x + 1.4, m.follow.z - 1]; if (Math.hypot(m.x - m.home[0], m.z - m.home[1]) > 3) { m.tx = m.home[0]; m.tz = m.home[1]; m.wait = 0; } }
  if (eagle) { eagle.a += dt * 0.35; const o = eagle.owner, r = 9; eagle.g.position.set(o.x + Math.cos(eagle.a) * r, o.y + 13 + Math.sin(eagle.a * 2) * 0.8, o.z + Math.sin(eagle.a) * r); eagle.g.rotation.y = -eagle.a; eagle.g.rotation.z = -0.3; eagle.wings.forEach((w, i) => { w.rotation.z = (i ? -1 : 1) * Math.sin(performance.now() / 260) * 0.25; }); }
}
const itemName = (id, n) => `${n} ${ITEM[id].name}`;
function travellerTalk(who, page) {
  const go = (pg) => () => travellerTalk(who, pg), bye = ['Goodbye', () => closeDialogue(who)];
  const trades = TRADES[who.who];
  if (page.startsWith('trade:')) {
    const [[give, gn], [get, n]] = trades[Number(page.slice(6))];
    if (inv.count(give) < gn) { showDialogue(who.name, who.title, `You need ${itemName(give, gn)} for that. Come back when you have them!`, [['Back', go('trade')], bye]); return; }
    inv.remove(give, gn); const left = inv.add(get, n); if (left) dropItem(get, left, P.x, P.y + 1, P.z); refreshHotbar();
    if (!G.talked.has('trade:' + who.who)) { G.talked.add('trade:' + who.who); addStars(1, `Your first trade with ${who.name}!`); }
    scheduleSave();
    showDialogue(who.name, who.title, `A fair trade! Here ${n > 1 ? 'are' : 'is'} your ${itemName(get, n).toLowerCase()}. People traded like this for thousands of years before coins were invented.`, [['More trades', go('trade')], bye]);
    return;
  }
  if (page === 'trade') {
    const text = who.who === 'darius' ? 'Take a look. Fair prices, I promise. I\'ve had the same llama for nine years, so you know I\'m trustworthy.' : 'Bring me hides and I\'ll share my gear. A good hunter never wastes a skin.';
    showDialogue(who.name, who.title, text, [...trades.map(([[g, gn], [t, n]], k) => [`${itemName(t, n)} for ${itemName(g, gn)}${inv.count(g) >= gn ? '' : ' (you need more)'}`, go('trade:' + k)]), ['Back', go('start')]]);
    return;
  }
  if (who.who === 'darius') {
    if (page === 'story') { showDialogue(who.name, who.title, 'West, along the Silk Road, to the great cities. Rome pays well for Chinese silk! But the roads are not safe. When empires go to war, whole villages lose their homes. You may meet people looking for refuge. Oh, and plant wheat beside a river. Every great city started with farms by the water.', [['Let\'s trade', go('trade')], bye]); return; }
    showDialogue(who.name, who.title, 'Greetings, friend! I am Darius. My llama and I have crossed deserts and mountains. I carry blue silk rugs from the East, and tea that makes any meal sing.', [['Let\'s trade', go('trade')], ['Where are you going?', go('story')], bye]);
    return;
  }
  if (page === 'teach') { showDialogue(who.name, who.title, 'Click an animal to strike it. Swords and spears hit much harder than your fists. But be careful: tigers, jaguars, boars, crocodiles and elephants fight back! Deer and horses run, parrots fly off and sea turtles head for the water. Cows give leather, sheep give wool, chickens give feathers. My eagle spots them all from the sky.', [['Let\'s trade', go('trade')], bye]); return; }
  showDialogue(who.name, who.title, 'Shh… you\'ll scare the game. I\'m Tarkan, a hunter. My horse carries me far, and my eagle finds prey from the sky. This iron spear has never missed.', [['Let\'s trade', go('trade')], ['Teach me to hunt', go('teach')], bye]);
}

function villageSpot(prop) {
  const c = G.camp, [hx, hz] = c.house || [c.spawn[0] - 2, c.spawn[1] - 2], [px0, pz0, px1, pz1] = c.pen;   // (Polis World 2 camps have no house of their own)
  const busy = (x, z) => (x >= hx - 1 && x <= hx + 5 && z >= hz - 1 && z <= hz + 6) || (x >= px0 - 1 && x <= px1 + 1 && z >= pz0 - 1 && z <= pz1 + 1)
    || G.villagers.some((v) => v.spot && Math.abs(v.spot[0] - x - 0.5) + Math.abs(v.spot[1] - z - 0.5) < 3.5);
  const dist = PROP_DIST[prop] ?? 0.85;
  for (let r = 6; r <= 14; r++) for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2 + r, x = Math.floor(hx + 2 + Math.cos(a) * r), z = Math.floor(hz + 2 + Math.sin(a) * r);
    if (busy(x, z)) continue;
    const y = walkable(x + 0.5, world.groundY(x, z), z + 0.5);
    if (y === null || IS_WATER[world.get(x, Math.floor(y) - 1, z)]) continue;
    for (let q = 0; q < 4; q++) {
      const rot = q * Math.PI / 2, fx = Math.sin(rot), fz = Math.cos(rot);
      const py = walkable(x + 0.5 + fx * dist, y, z + 0.5 + fz * dist);
      if (py === null || Math.abs(py - y) > 0.01 || busy(Math.floor(x + 0.5 + fx * dist), Math.floor(z + 0.5 + fz * dist))) continue;
      return [x + 0.5, z + 0.5, y, rot];
    }
  }
  return null;
}
function addVillager(v) {
  const look = REFUGEE_LOOKS[v.look % REFUGEE_LOOKS.length];
  const body = person({ skin: look[0], shirt: look[1], sleeves: look[1], pants: look[2], hair: [0x241a12, 0x3a2716, 0x1a1410, 0x5a4632][v.look % 4], robe: v.look % 2 === 0, beard: v.look % 3 === 1, longHair: v.look % 2 === 1, belt: 0x5a3a22 });
  const at = v.spot || v.home;
  const n = { kind: v.role ? 'villager' : 'refugee', name: v.name, title: v.role ? ROLES[v.role].title : 'Refugee', x: at[0], z: at[1], y: world.groundY(Math.floor(at[0]), Math.floor(at[1])),
    home: v.home, tx: v.home[0], tz: v.home[1], wait: 1, roam: 3, body, phase: 0, phase0: Math.random() * 10, v };
  if (!v.role) { const pack = boxMesh(0.42, 0.42, 0.3, 0xa8946a, 0, 1.2, -0.3); body.g.add(pack); n.pack = pack; }   // everything they own, in a bundle
  body.g.userData.entity = n;
  body.g.position.set(n.x, n.y, n.z);
  entityGroup.add(body.g);
  npcs.push(n);
  if (v.role) setUpWork(n);
  return n;
}
/// Give a villager the tool for their job and build their workplace.
function setUpWork(n) {
  const v = n.v, r = ROLES[v.role];
  if (n.toolMesh) { n.body.arms[1].remove(n.toolMesh); n.toolMesh = null; }
  if (n.propMesh) { entityGroup.remove(n.propMesh); n.propMesh = null; }
  if (n.pack) { n.body.g.remove(n.pack); n.pack = null; }
  if (!v.spot) v.spot = villageSpot(r.prop);
  if (!v.spot) v.spot = [n.x, n.z, n.y, 0];
  [n.x, n.z, n.y] = v.spot; n.home = [n.x, n.z]; n.tx = n.x; n.tz = n.z;
  if (r.tool) { n.toolMesh = new THREE.Mesh(modelGeo('tool', r.tool), MODEL_MAT); n.toolMesh.castShadow = true; n.body.arms[1].add(n.toolMesh); }
  if (r.prop && !(v.work && v.work.role === v.role)) {
    const d = PROP_DIST[r.prop] ?? 0.85, rot = v.spot[3];
    n.propMesh = new THREE.Mesh(modelGeo('prop', r.prop), MODEL_MAT); n.propMesh.castShadow = n.propMesh.receiveShadow = true;
    n.propMesh.position.set(n.x + Math.sin(rot) * d, n.y, n.z + Math.cos(rot) * d); n.propMesh.rotation.y = rot + Math.PI;
    entityGroup.add(n.propMesh);
  }
  n.kind = 'villager'; n.title = r.title;
}
function spawnVillagers() { for (const v of G.villagers) addVillager(v); }
function updateVillage(dt) {
  if (!G.camp || openPanel || dialogueOpen) return;
  if ((villageFireT -= dt) <= 0) { villageFireT = 5; try { campFire(); } catch (err) { console.warn('camp fire', err); } }
  // A refugee arrives every four to six minutes, while you're near camp and the village has room.
  refugeeT -= dt;
  if (refugeeT <= 0) {
    refugeeT = 240 + Math.random() * 120;
    const [cx, cz] = G.camp.spawn;
    if (G.villagers.length < (G.royal ? 16 : 8) && Math.hypot(P.x - cx, P.z - cz) < 90) {
      const used = new Set(G.villagers.map((v) => v.name)), freeNames = REFUGEE_NAMES.filter((nm) => !used.has(nm)), name = freeNames[Math.floor(Math.random() * freeNames.length)];
      const a = Math.random() * Math.PI * 2, [sx, sz] = world.nearestLand(Math.floor(cx + Math.cos(a) * 22), Math.floor(cz + Math.sin(a) * 22));
      const v = { name: name || 'Traveller', role: null, look: Math.floor(Math.random() * 20), home: [cx + (Math.random() - 0.5) * 6, cz + 2 + Math.random() * 2], why: Math.floor(Math.random() * WHY.length), spot: null };
      G.villagers.push(v);
      const n = addVillager(v);
      n.x = sx + 0.5; n.z = sz + 0.5; n.y = world.groundY(sx, sz); n.tx = v.home[0]; n.tz = v.home[1]; n.wait = 0; n.seek = true;
      toast(`A refugee called ${v.name} is coming to find you…`);
      scheduleSave();
    }
  }
  // Every morning, your villagers bring you what they've made.
  const day = Math.floor(G.clock / 1440), hour = (G.clock % 1440) / 60;
  if (day > G.giftDay && hour >= 6) {
    G.giftDay = day;
    const got = new Map();
    // (only those with their workplace built and the tool of their trade: the others tell you what they need)
    const idle = G.villagers.filter((v) => v.role && ROLES[v.role]?.gift.length && !canProduce(v));
    for (const [id, k] of villageDay(day)) got.set(id, (got.get(id) || 0) + k);   // (what they made, less their pay and their food)
    const E = G.econ;
    const thinker = G.villagers.find((v) => v.role === 'philosopher' && canProduce(v));
    if (thinker) { const [say, who] = SAYINGS[day % SAYINGS.length]; setTimeout(() => toast(`${thinker.name} the philosopher has been thinking about this: "${say}" (${who})`), 5000); }
    if (idle.length) setTimeout(() => toast(`${idle.map((v) => v.name).join(', ')} couldn't work yesterday: talk to ${idle.length > 1 ? 'them' : idle[0].name} to find out what ${idle.length > 1 ? 'they need' : 'is needed'}.`), thinker ? 10000 : 5000);
    if (E.short > 0.01) setTimeout(() => toast(`The village went hungry: ${fmtR(E.short)} short of the ${fmtR(E.need)} rations everyone eats in a day. Hungry people make only half as much. (More farmers, a baker, or a granary full of grain would help.)`), 7500);
    // Tame farm animals kept by your camp give wool, milk, eggs or mushrooms.
    for (const m of mobs) { const gft = PET_GIFT[PET[m.kind]]; if (m.tame && !m.dead && !m.young && gft && isKept(m)) got.set(gft[0], (got.get(gft[0]) || 0) + gft[1]); }
    if (got.size) {
      for (const [id, k] of got) { const left = inv.add(id, k); if (left) dropItem(id, left, P.x, P.y + 1, P.z); }
      refreshHotbar();
      toast('Good morning! Your villagers brought you: ' + [...got].map(([id, k]) => `${k} ${ITEM[id].name.toLowerCase()}`).join(', ') + '.');
      scheduleSave();
    }
  }
}
// ---------- the village's food, pay and records (December 21) ----------
// Everyone eats a ration a day (a loaf of bread, or two sheaves of grain; a soldier in training eats half as much
// again). Until the village has a mint, people are paid in kind: each keeps a share of what they make (a skilled worker
// a quarter, anyone else a fifth). Once a mint is striking coins, wages come out of the treasury instead (in obols,
// like Athens: a labourer 4 a day, a skilled worker or a soldier 6), and they keep nothing back. What's left of the food
// goes into the granary, if there is one, until it holds five days' food; the rest comes to you.
const GRAINS = new Set(['wheat', 'barley', 'maize', 'rice']);
const rationOf = (id) => GRAINS.has(id) ? 0.5 : ITEM[id]?.food && ITEM[id].block === undefined ? Math.min(2, ITEM[id].food / 5) : 0;
const WAGE = { farmer: 4, shepherd: 4, woodcutter: 4, miner: 4, brickmaker: 4, potter: 5, weaver: 5, baker: 5, smith: 6, scholar: 6, philosopher: 6, architect: 6, moneyer: 6, soldier: 6 };
const SHARE = (role) => (WAGE[role] || 0) >= 6 ? 0.25 : 0.2;
const EATS = (v) => v.role === 'soldier' ? 1.5 : 1;
const METAL = { silverIngot: 60, goldIngot: 600, bronzeIngot: 8, copperIngot: 6 };   // obols struck from one bar
const COIN_OF = { greek: 'athens', roman: 'rome', egyptian: 'alexandria', maya: 'teotihuacan', chinese: 'wei' };
const villageCoin = () => { const c = COIN_OF[homeStyle(G.camp.spawn[0], G.camp.spawn[1])] || 'athens'; return MONEY[c] ? c : 'athens'; };
const fmtR = (r) => (Math.round(r * 10) / 10).toString();
const itemsText = (o) => Object.entries(o || {}).filter(([, k]) => k > 0).map(([id, k]) => `${k} ${ITEM[id]?.name.toLowerCase() || id}`).join(', ') || 'nothing';
const mintAtWork = () => G.villagers.find((v) => v.role === 'moneyer' && canProduce(v));
const granaryBuilt = () => allBuildings().some((b) => b.type === 'granary');
const rationsIn = (o) => Object.entries(o || {}).reduce((s2, [id, k]) => s2 + rationOf(id) * k, 0);
/// One day of the village: what it made, what it paid and ate, what went into the granary, and what's left for you.
function villageDay(day) {
  const E = { day, made: {}, kept: {}, need: 0, eaten: 0, fromStore: 0, short: 0, wages: 0, coins: false, struck: 0, toStore: {}, toYou: {} };
  const pool = new Map(), put = (m, id, k) => m.set(id, (m.get(id) || 0) + k);
  // The mint strikes coins from the metal it has (two bars a day at most).
  const mm = mintAtWork();
  if (mm) {
    G.mint ??= { metal: {} };
    let bars = 2;
    for (const id of ['silverIngot', 'goldIngot', 'bronzeIngot', 'copperIngot']) while (bars > 0 && (G.mint.metal[id] || 0) > 0) { G.mint.metal[id]--; bars--; E.struck += METAL[id]; }
    G.treasury = (G.treasury || 0) + E.struck;
  }
  // Pay: coins if the treasury can pay everyone, otherwise a share of what each makes.
  const workers = G.villagers.filter((v) => v.role && (canProduce(v) || (v.role === 'soldier' && atWork(v))));
  const bill = workers.reduce((s2, v) => s2 + (WAGE[v.role] || 0), 0);
  if (mm && bill > 0 && (G.treasury || 0) >= bill) { G.treasury -= bill; E.wages = bill; E.coins = true; }
  for (const v of G.villagers) {
    v.yield = {}; v.kept = {};
    if (!v.role || !ROLES[v.role] || !canProduce(v)) { v.haul = {}; continue; }
    const made = new Map();
    for (const [id, k] of ROLES[v.role].gift) put(made, id, k);
    for (const [id, k] of Object.entries(v.haul || {})) if (ITEM[id]) put(made, id, k);
    v.haul = {};
    for (const [id, k0] of made) {
      const k = v.hungry ? Math.ceil(k0 / 2) : k0, keep = E.coins ? 0 : Math.floor(k * SHARE(v.role));
      v.yield[id] = k; if (keep) v.kept[id] = keep;
      E.made[id] = (E.made[id] || 0) + k; if (keep) E.kept[id] = (E.kept[id] || 0) + keep;
      put(pool, id, k - keep);
      if (/Scroll$|Book$/.test(id)) G.libraryCount = (G.libraryCount || 0) + k;
    }
  }
  // Food: from today's food first, then from the granary.
  E.need = G.villagers.reduce((s2, v) => s2 + EATS(v), 0);
  let left = E.need;
  const store = new Map(Object.entries(G.store || {}));
  const eatFrom = (m, fromStore) => {
    for (const id of [...m.keys()].filter((id) => rationOf(id) > 0).sort((a, b) => rationOf(b) - rationOf(a)))
      while (left > 0.01 && m.get(id) > 0) { m.set(id, m.get(id) - 1); left -= rationOf(id); E.eaten += rationOf(id); if (fromStore) E.fromStore += rationOf(id); }
  };
  eatFrom(pool, false); if (left > 0.01) eatFrom(store, true);
  E.short = Math.max(0, left);
  // Not enough? That many people go hungry (and make half as much tomorrow).
  let hungry = Math.ceil(E.short - 0.01);
  for (const v of [...G.villagers].reverse()) { v.hungry = hungry > 0; if (v.hungry) hungry--; }
  // What's left: the granary keeps five days' food; the rest is yours.
  if (granaryBuilt()) {
    let room = E.need * 5 - rationsIn(Object.fromEntries(store));
    for (const id of [...pool.keys()].filter((id) => rationOf(id) > 0)) while (room > 0 && pool.get(id) > 0) { pool.set(id, pool.get(id) - 1); put(store, id, 1); room -= rationOf(id); E.toStore[id] = (E.toStore[id] || 0) + 1; }
  }
  G.store = Object.fromEntries([...store].filter(([, k]) => k > 0));
  const got = new Map([...pool].filter(([, k]) => k > 0));
  E.toYou = Object.fromEntries(got);
  G.econ = E;
  return got;
}
/// Every building the villagers have put up (and, for a world from before these were kept, the ones we can still tell).
function allBuildings() {
  const out = [...(G.buildings || [])], seen = new Set(out.map((b) => b.site[0] + ',' + b.site[1]));
  const add = (type, site, w, d) => { const k = site[0] + ',' + site[1]; if (seen.has(k) || !BUILDINGS[type]) return; seen.add(k); out.push({ type, site, w: w ?? BUILDINGS[type].w, d: d ?? BUILDINGS[type].d }); };
  for (const v of G.villagers) if (v.work?.site) add(v.work.type, v.work.site);
  for (const f of G.farms || []) add('farmstead', f);
  if (G.capital?.site) add('capital', G.capital.site, 13, 13);
  for (const q of G.builtSites || []) if (q[2] === 5 && q[3] === 5) add('granary', [q[0], q[1]]);   // (the only five-by-five that isn't somebody's workplace)
  return out;
}
/// The building you're looking at, or standing in or right by.
function buildingHere() {
  const a = aimFrom(), list = allBuildings();
  const inIt = (b, x, z, y) => x >= b.site[0] - 1 && x <= b.site[0] + b.w && z >= b.site[1] - 1 && z <= b.site[1] + b.d && (b.site[2] === undefined || y === undefined || (y >= b.site[2] - 4 && y <= b.site[2] + 14));
  if (a.block) { const b = list.find((q) => inIt(q, a.block.x, a.block.z, a.block.y)); if (b) return b; }
  return list.find((q) => inIt(q, Math.floor(P.x), Math.floor(P.z), Math.floor(P.y))) || null;
}
const workersOf = (B) => G.villagers.filter((v) => v.work?.site && v.work.site[0] === B.site[0] && v.work.site[1] === B.site[1]);
const STAT_NAME = { farmstead: 'The farm', farm: 'The farm', granary: 'The granary', barracks: 'The barracks', scriptorium: 'The library', mint: 'The mint', stoa: 'The stoa', drawingOffice: "The architect's office", capital: 'The capital' };
function payText(v) {
  if (!WAGE[v.role]) return 'no pay';
  if (G.econ?.coins) return `${WAGE[v.role]} obols a day`;
  if (v.role === 'soldier') return 'paid in grain: their rations';
  return `keeps ${SHARE(v.role) === 0.25 ? '1 in 4' : '1 in 5'} of what they make (no coins yet)`;
}
function personLine(v) {
  const made = itemsText(v.yield);
  return `• ${v.name} (${ROLES[v.role]?.title || 'refugee'}): ${canProduce(v) ? `made ${made} yesterday` : `not working: ${whyIdle(v)}`}. Eats ${EATS(v)} ration${EATS(v) > 1 ? 's' : ''} a day. Pay: ${payText(v)}.${v.hungry ? ' Hungry!' : ''}`;
}
const KIT_NONE = 'a wooden practice spear';
const kitText = (v) => { const k = v.kit || {}; return [k.weapon ? ITEM[k.weapon]?.name.toLowerCase() : KIT_NONE, k.body && ITEM[k.body]?.name.toLowerCase(), k.head && ITEM[k.head]?.name.toLowerCase()].filter(Boolean).join(', '); };
const soldiersAt = () => G.villagers.filter((v) => v.role === 'soldier' && atWork(v));
const discipline = (v) => Math.min(100, Math.round(15 + (v.trained || 0) * 1.7 * (atWork(v) ? 1 : 0.5)));
const coordination = (v) => Math.min(100, Math.round(10 + (v.trained || 0) * 1.1 + 6 * Math.max(0, soldiersAt().length - 1)));
/// How hard a soldier hits in a battle: their weapon, their discipline and how well they fight together.
const soldierPower = (v) => { const w = v.kit?.weapon ? toolDamage(ITEM[v.kit.weapon]) : 1; return (2 + (w - 1) * 0.5) * (0.7 + discipline(v) / 250 + coordination(v) / 300) * (v.kit?.body ? 1.15 : 1); };
/// Press Enter at one of the village's buildings: how it's doing.
function showBuildingStats(B) {
  const E = G.econ, people = G.villagers.length, need = G.villagers.reduce((s2, v) => s2 + EATS(v), 0), coin = MONEY[villageCoin()];
  const lines = [], btns = [];
  const header = `${people} people live in the village and eat ${fmtR(need)} rations a day. A ration is a loaf of bread, or two sheaves of grain (wheat, barley, maize or rice); a soldier in training eats one and a half.`;
  const close = ['Close', () => closeDialogue()];
  const w = workersOf(B);
  switch (B.type) {
    case 'farmstead': case 'farm': {
      const [sx, sz] = B.site, growing = GROW.filter((q) => q[3] === 'plant' && q[0] >= sx && q[0] < sx + B.w && q[2] >= sz && q[2] < sz + B.d).length;
      const made = {}; for (const v of w) for (const [id, k] of Object.entries(v.yield || {})) made[id] = (made[id] || 0) + k;
      const rations = rationsIn(made);
      lines.push(`Crops growing now: ${growing}. Harvested since it was built: ${w[0] ? (w[0].work.harvested || 0) : 0} plants.`);
      lines.push(`Yesterday's harvest: ${itemsText(made)}: enough to feed ${fmtR(rations)} people for a day.`);
      lines.push(...(w.length ? w.map(personLine) : ['Nobody works this farm yet: give a villager the job of farmer.']));
      lines.push(header);
      break;
    }
    case 'granary': {
      const r = rationsIn(G.store);
      lines.push(`In store: ${itemsText(G.store)}.`, `That's ${fmtR(r)} rations: food for the whole village for ${need ? fmtR(r / need) : '—'} days. It keeps up to five days' food (${fmtR(need * 5)} rations) and the rest of the harvest comes to you.`);
      if (E) lines.push(`Yesterday: ${itemsText(E.toStore)} went in, and the village ate ${fmtR(E.fromStore)} rations from it.${E.short > 0.01 ? ` Even so, they were ${fmtR(E.short)} rations short.` : ''}`);
      lines.push(header, 'Granaries kept people alive through bad years. In Egypt the pharaohs filled great granaries; in China the "ever-normal granaries" bought grain when it was cheap and sold it when it was dear.');
      if (r > need * 2) btns.push([`Take some food (leaving 2 days' worth)`, () => { let spare = r - need * 2; const got = {}; for (const id of Object.keys(G.store).sort((a, b) => rationOf(b) - rationOf(a))) while (spare >= rationOf(id) && G.store[id] > 0) { G.store[id]--; spare -= rationOf(id); got[id] = (got[id] || 0) + 1; give(id, 1); } closeDialogue(); message(`You took ${itemsText(got)} from the granary.`); scheduleSave(); }]);
      break;
    }
    case 'barracks': {
      const sol = soldiersAt();
      lines.push(sol.length ? `${sol.length} soldier${sol.length > 1 ? 's' : ''} train here:` : 'No soldiers train here yet: give a villager the job of soldier.');
      for (const v of sol) lines.push(`• ${v.name}: ${kitText(v)}. Discipline ${discipline(v)}%, coordination ${coordination(v)}% (drilled ${v.trained || 0} times). Strength in battle ${soldierPower(v).toFixed(1)}. Eats 1½ rations a day. Pay: ${G.econ?.coins ? '6 obols a day' : 'paid in grain'}.`);
      lines.push('Discipline grows with every drill; coordination grows too, and with every soldier who trains beside them. Give a soldier a weapon or armour (talk to them) to make them stronger.', 'A Greek hoplite was paid about a drachma (6 obols) a day; Roman legionaries trained so hard that people said their drills were bloodless battles, and their battles bloody drills.');
      break;
    }
    case 'scriptorium': {
      const made = {}; for (const v of w) for (const [id, k] of Object.entries(v.yield || {})) made[id] = (made[id] || 0) + k;
      lines.push(`Books and scrolls written here so far: ${G.libraryCount || 0}. Yesterday: ${itemsText(made)}.`);
      lines.push(...(w.length ? w.map(personLine) : ['No scholar works here yet.']));
      lines.push('Every book had to be copied out by hand. The great Library of Alexandria may have held hundreds of thousands of scrolls.');
      break;
    }
    case 'mint': {
      const t = G.treasury || 0, bill = G.villagers.filter((v) => v.role && WAGE[v.role] && (canProduce(v) || (v.role === 'soldier' && atWork(v)))).reduce((s2, v) => s2 + WAGE[v.role], 0);
      lines.push(`The treasury: ${t} obols (${Math.floor(t / coin.v)} ${t / coin.v >= 2 ? coin.units : coin.unit}). Wages cost ${bill} obols a day.`);
      lines.push(`Metal waiting to be struck: ${itemsText(G.mint?.metal)}. A bar of silver makes 60 obols, gold 600, bronze 8, copper 6; the mint strikes two bars a day.`);
      if (E) lines.push(`Yesterday: ${E.struck} obols struck; ${E.coins ? `${E.wages} obols paid out in wages.` : "wages were paid in kind, because the treasury couldn't pay everyone."}`);
      lines.push(...(w.length ? w.map(personLine) : ['No mint master works here yet.']));
      lines.push('The first coins were struck in Lydia, about 2,600 years ago, from electrum, a mix of gold and silver. Before coins, people were paid in grain, and traded silver by weight.');
      const metal = inv.slots.filter((s2) => s2 && METAL[s2.id]);
      if (metal.length) btns.push(['Give the mint your metal', () => { for (const s2 of metal) { G.mint.metal[s2.id] = (G.mint.metal[s2.id] || 0) + s2.n; inv.remove(s2.id, s2.n); } refreshHotbar(); closeDialogue(); message('The mint master will strike your metal into coins, two bars a day.'); scheduleSave(); }]);
      if (t > bill * 2) btns.push([`Take coins from the treasury (leaving 2 days' wages)`, () => { const take = t - bill * 2, n = Math.floor(take / coin.v); if (n > 0) { G.treasury -= n * coin.v; money.gift(villageCoin(), n, 'Your mint'); } closeDialogue(); scheduleSave(); }]);
      break;
    }
    default: {
      const made = {}; for (const v of w) for (const [id, k] of Object.entries(v.yield || {})) made[id] = (made[id] || 0) + k;
      lines.push(`Yesterday it made: ${itemsText(made)}.`);
      lines.push(...(w.length ? w.map(personLine) : ['Nobody works here.']));
      lines.push(header);
    }
  }
  if (E && !['granary', 'barracks', 'scriptorium', 'mint'].includes(B.type)) lines.push(`Yesterday the village made ${itemsText(E.made)}; people kept ${itemsText(E.kept)} as their pay, ate ${fmtR(E.eaten)} rations, and you got ${itemsText(E.toYou)}.`);
  showDialogue(STAT_NAME[B.type] || cap((BUILDINGS[B.type]?.name || B.name || 'a building').replace(/^an? /, '')), 'The village records', lines.join('\n'), [...btns, close]);
}
function villageTalk(who, page) {
  const v = who.v, go = (p) => () => villageTalk(who, p), bye = ['Goodbye', () => closeDialogue(who)];
  const jobs = Object.entries(ROLES).filter(([k]) => k !== 'moneyer' || G.capital).map(([k, r]) => [r.title, go('job:' + k)]);   // (coins come late: a mint once there's a capital)
  if (page.startsWith('job:')) {
    const role = page.slice(4), r = ROLES[role], first = !v.role;
    if (v.role !== role) { v.role = role; v.spot = null; setUpWork(who); }
    if (first && !G.talked.has('village:first')) { G.talked.add('village:first'); addStars(1, `${v.name} joined your village!`); }
    scheduleSave();
    showDialogue(v.name, r.title, `${first ? 'Thank you! We have a home again. ' : ''}${r.say} Every morning I'll bring you ${r.gift.map(([id, k]) => `${k} ${ITEM[id].name.toLowerCase()}`).join(' and ')}.`, [['Welcome to the village!', () => closeDialogue(who)]]);
    return;
  }
  if (!v.role) {
    // You decide what work each newcomer does: they set up their workplace beside your camp straight away.
    if (page === 'jobs') { showDialogue(v.name, 'Refugee', `Thank you… thank you! I'll work hard. You choose: what job should I do in your village?`, [...jobs, ['Let me think about it', () => closeDialogue(who)]]); return; }
    if (page === 'later') { showDialogue(v.name, 'Refugee', 'I understand. I\'ll wait by your camp. Come and find me if you change your mind.', [bye]); return; }
    showDialogue(v.name, 'Refugee', `Please… help me. ${v.whyText || WHY[v.why ?? 0]} I've walked for days. I'm ${v.name}. May I find refuge here with you?`, [["Yes, you're safe here", go('jobs')], ["I can't help right now", go('later')]]);
    return;
  }
  const r = ROLES[v.role];
  if (page === 'change') { showDialogue(v.name, r.title, 'What would you like me to do instead?', [...jobs, ['Stay as you are', go('start')]]); return; }
  if (page.startsWith('order:')) {
    const o = page.slice(6);
    if (o === 'war') { showDialogue(v.name, r.title, marchToWar(who), [['Thank you', () => closeDialogue(who)]]); return; }
    v.order = o === 'work' ? null : o; v.hold = o === 'stay' ? [who.x, who.z] : null; who.task = null; who.saidNone = false;
    if (o === 'work' && v.spot) { who.x = v.spot[0]; who.z = v.spot[1]; }
    scheduleSave();
    showDialogue(v.name, r.title, ORDER_SAY[o], [['Thank you', () => closeDialogue(who)]]);
    return;
  }
  const ask = (text) => { const reply = villagerHears(who, text); scheduleSave(); return reply; };
  // What to build, in groups so the list isn't too long (December 19).
  const GROUPS = { homes: ['Homes and farms', ['shelter', 'house', 'bigHouse', 'farm', 'barn', 'granary', 'well']], village: ['For the village', ['market', 'temple', 'tower', 'clearing', ...(WORKPLACE[v.role] ? [WORKPLACE[v.role]] : [])]], defence: ['Walls and forts', ['palisade', 'fort', 'wall', 'tower']] };
  if (page === 'buildmenu') {
    showDialogue(v.name, r.title, 'What shall I build?', [...Object.entries(GROUPS).map(([k, [label]]) => [label, go('bg:' + k)]), ['The capital of the village', go('capital')], ...(designs.length ? [['One of my own designs', go('designs')]] : []), ['Never mind', go('start')]], ask);
    return;
  }
  if (page.startsWith('bg:')) { const [label, list] = GROUPS[page.slice(3)]; showDialogue(v.name, r.title, label + ': which?', [...list.map((k) => [cap(BUILDINGS[k].name.replace(/^an? /, '')), go('b:' + k)]), ['Back', go('buildmenu')]], ask); return; }
  if (page === 'capital') {
    if (G.capital) { showDialogue(v.name, r.title, 'We have a capital already: the heart of the village. There can only be one!', [['Back', go('buildmenu')]], ask); return; }
    showDialogue(v.name, r.title, `Which kind of capital? (Most like the great cities near here: ${CAPITAL_STYLES[homeStyle(who.x, who.z)].replace(/, like.*$/, '')}.)`, [
      ...Object.keys(CAPITAL_STYLES).map((k) => [cap(CAPITAL_STYLES[k].replace(/,.*$/, '').replace(/^an? /, '')), go('b:capital:' + k)]),
      ...designs.slice(0, 6).map((d, i) => [`My design: ${d.name || 'design ' + (i + 1)}`, go('bdc:' + i)]),
      ['Back', go('buildmenu')]], ask);
    return;
  }
  if (page === 'designs') { showDialogue(v.name, r.title, 'Which of your designs shall I build?', [...designs.slice(0, 8).map((d, i) => [d.name || 'Design ' + (i + 1), go('bd:' + i)]), ['Back', go('buildmenu')]], ask); return; }
  if (page.startsWith('bd:') || page.startsWith('bdc:')) {
    const asCapital = page.startsWith('bdc:'), d = designs[+page.split(':')[1]];
    let said;
    if (!d) said = "I can't find that design.";
    else if (v.build && v.build.i < v.build.plan.length) said = `I'm still building ${bdef(v.build).name}. Ask me again when it's done!`;
    else if (asCapital && G.capital) said = 'We have a capital already!';
    else {
      const def = { name: asCapital ? 'the capital' : `your design "${d.name || 'a building'}"`, w: d.w, d: d.d };
      if (!startBuilding(v, asCapital ? 'capital' : 'design', null, { design: d, def, style: asCapital ? 'design' : undefined })) said = "There's nowhere near the camp I can clear for something that big.";
      else { v.order = 'build'; who.task = null; scheduleSave(); const N = stillNeeds(v.build); said = `I'll build it just as you designed it! I'll need about ${N.wood} wood and ${N.stone} stone${asCapital ? ': the finest building in the village' : ''}.`; }
    }
    showDialogue(v.name, r.title, said, [['Thank you', () => closeDialogue(who)]], ask);
    return;
  }
  if (page.startsWith('b:capital:')) { showDialogue(v.name, r.title, villagerHears(who, `build a ${page.slice(10)} capital`), [['Thank you', () => closeDialogue(who)]], ask); return; }
  if (page.startsWith('b:')) { showDialogue(v.name, r.title, villagerHears(who, 'build ' + BUILDINGS[page.slice(2)].name), [['Thank you', () => closeDialogue(who)]], ask); return; }
  if (page === 'give') {
    let wood = 0, stone = 0;
    for (const s2 of inv.slots) if (s2 && ITEM[s2.id].block !== undefined) { const m = matOf(ITEM[s2.id].block); if (m === 'wood') wood += s2.n * (TREE_LOGS.has(ITEM[s2.id].block) ? 4 : 1); else if (m === 'stone') stone += s2.n; }
    for (let i = 0; i < inv.slots.length; i++) { const s2 = inv.slots[i]; if (s2 && ITEM[s2.id].block !== undefined && matOf(ITEM[s2.id].block)) inv.slots[i] = null; }
    v.build.wood += wood; v.build.stone += stone; refreshHotbar(); scheduleSave();
    showDialogue(v.name, r.title, wood + stone ? `Thank you! That's ${wood} wood and ${stone} stone. It will save me a lot of walking.` : "You haven't got any wood or stone with you.", [['Goodbye', () => closeDialogue(who)]], ask);
    return;
  }
  if (page === 'orders') { showDialogue(v.name, r.title, 'Yes, my king? What are your orders? (You can also type to me.)', [...Object.entries(MY_ORDERS).filter(([k]) => (k !== 'work' || v.order) && k !== 'build' && (k !== 'war' || (v.role === 'soldier' && v.order !== 'war'))).map(([k, t]) => [t, go('order:' + k)]), ['Build something…', go('buildmenu')], ['Nothing for now', () => closeDialogue(who)]], ask); return; }
  const doing = v.build ? ` Right now I'm building ${bdef(v.build).name} (${Math.round(v.build.i / v.build.plan.length * 100)}% done; I have ${v.build.wood} wood and ${v.build.stone} stone).` : v.order ? ` Right now: ${MY_ORDERS[v.order].toLowerCase()}.${WORKPLACE[v.role] && v.work?.role !== v.role ? ` (Send me back to my job and I'll build ${BUILDINGS[WORKPLACE[v.role]].name}.)` : ''}` : v.noSite ? ` I want to build ${BUILDINGS[v.noSite].name}, but I can't find a place for it near the camp: it needs ground that isn't under water or already built on.` : v.work?.role === v.role ? ` I work at my ${BUILDINGS[v.work.type].name.replace(/^an? /, '')}.` : '';
  // The tool of their trade (December 21): give it, or find out what it is and how it's made.
  const tool = JOB_TOOLS[v.role], mine = tool && !hasTool(v) ? inv.slots.find((s2) => s2 && tool[1](s2.id)) : null;
  if (page === 'tool' && mine) {
    inv.remove(mine.id, 1); (v.tools ??= []).push(mine.id); refreshHotbar(); scheduleSave();
    showDialogue(v.name, r.title, `A ${ITEM[mine.id].name.toLowerCase()}! Thank you, now I can do my work properly.${atWork(v) ? ' I\'ll bring you what I make every morning.' : ` Once my ${BUILDINGS[WORKPLACE[v.role]].name.replace(/^an? /, '')} is built, I'll start.`}`, [['Thank you', () => closeDialogue(who)]], ask);
    return;
  }
  if (page === 'needtool') {
    const recipe = RECIPES.find((rc) => tool[1](rc.out));
    const how = recipe ? ` You can make ${/^[aeiou]/i.test(ITEM[recipe.out].name) ? 'an' : 'a'} ${ITEM[recipe.out].name.toLowerCase()} from ${recipe.inputs.map(([ids, k]) => `${k} ${ITEM[ids[0]]?.name.toLowerCase() || ids[0]}`).join(' and ')}${stationOf(recipe) === 'table' ? ' at a crafting table' : ''}.` : '';
    showDialogue(v.name, r.title, `To do my work I need ${tool[0]}. Bring me one and I'll get started!${how}`, [['I\'ll find one', () => closeDialogue(who)], ['Back', go('start')]], ask);
    return;
  }
  // A soldier's kit (December 21): a weapon, and armour for the body and the head.
  const kitFor = (s2) => { const it = ITEM[s2.id]; if (!it) return null; if (WEAPON_KINDS.has(it.tool)) return 'weapon'; if (it.wear && (it.slot === 'body' || it.slot === 'head') && /armour|mail|cuirass|lorica|greaves|helmet/i.test(it.name + s2.id)) return it.slot; return null; };
  const better = v.role === 'soldier' ? inv.slots.find((s2) => s2 && kitFor(s2) && v.kit?.[kitFor(s2)] !== s2.id) : null;
  if (page === 'kit' && better) {
    const slot = kitFor(better); v.kit ??= {};
    const old = v.kit[slot]; if (old) give(old, 1);
    inv.remove(better.id, 1); v.kit[slot] = better.id; refreshHotbar(); scheduleSave();
    showDialogue(v.name, r.title, `${ITEM[better.id].name}! I'll train with it every day.${old ? ` Here, take back my old ${ITEM[old].name.toLowerCase()}.` : ''} Now I carry: ${kitText(v)}.`, [['Thank you', () => closeDialogue(who)]], ask);
    return;
  }
  const need = !canProduce(v) && r.gift.length ? ` But I can't make anything yet: ${whyIdle(v)}.` : '';
  showDialogue(v.name, r.title, `Hello! ${r.say} Every morning I bring you ${r.gift.map(([id, k]) => `${k} ${ITEM[id].name.toLowerCase()}`).join(' and ')}.${need}${doing}`, [...(mine ? [[`Give ${v.name} your ${ITEM[mine.id].name.toLowerCase()}`, go('tool')]] : tool && !hasTool(v) ? [['What tool do you need?', go('needtool')]] : []), ...(better ? [[`Give ${v.name} your ${ITEM[better.id].name.toLowerCase()}`, go('kit')]] : []), ['I have orders for you', go('orders')], ...(v.build ? [['Take my wood and stone', go('give')]] : []), ['Could you do a different job?', go('change')], bye], ask);
}

// ---------- silt, saplings that grow, chests (December 19) ----------
const SAPLING_KIND = { 164: 'oak' };
for (const w of ['oak', 'birch', 'spruce', 'jungle', 'acacia', 'cherry', 'ginkgo', 'mangrove']) if (B2[w + 'Sapling'] !== undefined) SAPLING_KIND[B2[w + 'Sapling']] = w;
G.fert ??= [];
/// A sapling set in the earth grows into a tree of its kind in a few game hours (half that with silt).
function plantSapling(x, y, z, b) {
  if (!SAPLING_KIND[b] || !canTill(world.get(x, y - 1, z)) && world.get(x, y - 1, z) !== 51) return;
  GROW.push([x, y, z, 'sapling', G.clock + 200 + Math.random() * 120, SAPLING_KIND[b]]);
  if (!G.talked.has('_sapling')) { G.talked.add('_sapling'); message('You planted a sapling! It will grow into a tree in a few hours. Put silt on it (X with silt in your hand) and it grows twice as fast.'); }
}
function growSapling(x, y, z, kind) {
  const spec = TREE_KINDS[kind] || TREE_KINDS.oak;
  setBlock(x, y, z, 0);
  const put = (px, py, pz, b) => { const cur = world.get(px, py, pz); if (cur === 0 || IS_CROSS[cur] || LEAVES.has(cur)) setBlock(px, py, pz, b); };
  const soft = (px, py, pz, b) => { const cur = world.get(px, py, pz); if (cur === 0 || (IS_CROSS[cur] && !COLUMN.has(cur))) setBlock(px, py, pz, b); };
  growTree(put, soft, x, y, z, spec, Math.random());
  if (Math.hypot(x - P.x, z - P.z) < 40) message('Your sapling has grown into a tree!');
}
/// Silt: on a sapling it grows twice as fast; on a crop, the harvest is twice as big.
function useSilt(t) {
  const sap = SAPLING_KIND[t.b] ? t : null;
  if (sap) {
    let g = GROW.find((q) => q[0] === t.x && q[1] === t.y && q[2] === t.z && (q[3] === 'sapling' || q[3] === 'tree'));
    if (!g) { plantSapling(t.x, t.y, t.z, t.b); g = GROW.find((q) => q[0] === t.x && q[1] === t.y && q[2] === t.z); }
    if (!g) { message('Saplings only grow in earth.'); return true; }
    if (g.silt) { message('This sapling has had its silt already.'); return true; }
    g[4] = G.clock + Math.max(5, (g[4] - G.clock) / 2); g.silt = true; g[7] = 1;
    inv.remove('silt', 1); refreshHotbar(); scheduleSave();
    message('You spread silt round the sapling. It will grow twice as fast!'); burst(t.x + 0.5, t.y + 0.3, t.z + 0.5, T.silt);
    return true;
  }
  const crop = SOW_FINAL.has(t.b) || (t.b >= 47 && t.b <= 49) ? [t.x, t.y, t.z] : t.b === 51 ? [t.x, t.y + 1, t.z] : null;
  if (crop) {
    const i = world.idx(...crop);
    if (G.fert.includes(i)) { message('This crop has had its silt already.'); return true; }
    G.fert.push(i); if (G.fert.length > 400) G.fert.shift();
    inv.remove('silt', 1); refreshHotbar(); scheduleSave();
    message('You spread silt on the field. The Egyptians knew it: the Nile\'s silt made their fields the richest in the world. This crop will give twice as much!');
    burst(crop[0] + 0.5, crop[1] + 0.2, crop[2] + 0.5, T.silt);
    return true;
  }
  return false;
}
const SOW_FINAL = new Set(Object.values(SOW));

// A chest holds 8 stacks of things, kept in the save by where the chest stands (G.chests).
G.chests ??= {};
let chestAt = null;
function openStorage(t) {
  chestAt = world.idx(t.x, t.y, t.z);
  G.chests[chestAt] ??= Array(8).fill(null);
  closePanels(true); openPanel = 'chest'; renderPanel();
  if (document.pointerLockElement) document.exitPointerLock();
  refreshPaused();
}
function renderChest() {
  $('chest').hidden = false;
  const box = G.chests[chestAt] ||= Array(8).fill(null);
  const slot = (s, onClick) => { const el = document.createElement('button'); el.className = 'slot'; if (s) { el.innerHTML = iconImg(s.id, 32) + (s.n > 1 ? `<span class="n">${s.n}</span>` : ''); el.title = ITEM[s.id].name; } el.addEventListener('click', onClick); return el; };
  const cg = $('chestGrid'); cg.innerHTML = '';
  box.forEach((s, i) => cg.appendChild(slot(s, () => { if (!box[i]) return; const left = inv.add(box[i].id, box[i].n); box[i] = left ? { id: box[i].id, n: left } : null; refreshHotbar(); scheduleSave(); renderChest(); })));
  const ig = $('chestInv'); ig.innerHTML = '';
  inv.slots.forEach((s, i) => ig.appendChild(slot(s, () => {
    if (!s) return;
    const max = ITEM[s.id]?.max ?? 64;
    let left = s.n;
    for (const q of box) if (left && q && q.id === s.id && q.n < max) { const p = Math.min(max - q.n, left); q.n += p; left -= p; }
    for (let k = 0; k < 8 && left; k++) if (!box[k]) { box[k] = { id: s.id, n: Math.min(max, left) }; left -= box[k].n; }
    if (left === s.n) { message('The chest is full: it holds 8 stacks.'); return; }
    inv.slots[i] = left ? { id: s.id, n: left } : null; refreshHotbar(); scheduleSave(); renderChest();
  })));
}
// ---------- shelves of old writings (December 19) ----------
// Book shelves, bamboo shelves, scroll shelves and clay tablet shelves each hold four real old writings (library.js),
// in their own tongue, with a Translate button, and a blank book of your own, kept in the save by where the shelf is.
const SHELF_OF = { [B2.bookShelf]: 'bookShelf', [B2.bambooShelf]: 'bambooShelf', 101: 'scrollShelf', [B2.tabletShelf]: 'tabletShelf' };
G.books ??= {};
let libAt = null, libKey = null, libSel = 0, libEnglish = false;
function openLibrary(t) {
  libAt = world.idx(t.x, t.y, t.z); libKey = SHELF_OF[t.b]; libSel = 0; libEnglish = false;
  closePanels(true); openPanel = 'library'; renderPanel();
  if (document.pointerLockElement) document.exitPointerLock();
  refreshPaused();
  if (!G.talked.has('_library')) { G.talked.add('_library'); addStars(1, 'You found a shelf of old writings!'); }
}
function renderLibrary() {
  $('library').hidden = false;
  const S = SHELVES[libKey], list = $('libList'), mine = libSel === S.texts.length;
  $('libTitle').textContent = S.name;
  list.innerHTML = '';
  [...S.texts, null].forEach((tx, i) => {
    const b = document.createElement('button');
    if (tx) b.innerHTML = `${tx.title}<small>${tx.tongue} · ${tx.when}</small>`;
    else { const first = (G.books[libAt] || '').trim().split('\n')[0]; b.innerHTML = `${first ? first.slice(0, 28) : 'A blank book'}<small>Your own book: write in it</small>`; }
    b.className = i === libSel ? 'on' : '';
    b.addEventListener('click', () => { libSel = i; libEnglish = false; renderLibrary(); });
    list.appendChild(b);
  });
  const tx = S.texts[libSel];
  $('libName').textContent = mine ? 'Your own book' : tx.title;
  $('libWho').textContent = mine ? 'Write anything you like. It stays on this shelf, in your world.' : `By ${tx.who} · written in ${tx.tongue} · ${tx.when} · ${tx.where}`;
  $('libScript').hidden = mine || !tx.cuneiform; $('libScript').textContent = tx?.cuneiform || '';
  const text = $('libText'); text.hidden = mine; text.textContent = mine ? '' : tx.text; text.lang = mine ? '' : tx.lang;
  text.className = !mine && /^(zh|ja)/.test(tx.lang) ? 'cjk' : '';
  $('libEnglish').hidden = mine || !libEnglish; $('libEnglish').textContent = mine ? '' : tx.english;
  $('libAbout').hidden = mine; $('libAbout').textContent = mine ? '' : tx.about;
  $('libTranslate').hidden = mine; $('libTranslate').textContent = libEnglish ? 'Hide the English' : 'Translate';
  const w = $('libWrite'); w.hidden = !mine;
  if (mine) { w.value = G.books[libAt] || ''; setTimeout(() => w.focus(), 0); }
}
$('libTranslate').addEventListener('click', () => { libEnglish = !libEnglish; renderLibrary(); });
$('libWrite').addEventListener('input', (e) => { if (guestWorld) return; G.books[libAt] = e.target.value; if (!e.target.value) delete G.books[libAt]; scheduleSave(); });
$('libWrite').addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') { e.target.blur(); closePanels(); } });
/// A chest that's broken spills what was in it.
function spillChest(x, y, z) {
  const i = world.idx(x, y, z), box = G.chests[i];
  if (!box) return;
  for (const s of box) if (s) dropItem(s.id, s.n, x + 0.5, y + 0.5, z + 0.5, 0.6);
  delete G.chests[i];
}

// ---------- the outline round what you're pointing at (December 19) ----------
// It fits the block: the coloured part of a flower's picture, a slab's half, a stair's steps, a pole, a pineapple and
// its crown. Glass and glass panes keep the whole cube (you'd hardly see a box round clear glass).
const outlineCache = new Map();
function edgesOf(boxes) {
  const pos = [];
  for (const [x0, y0, z0, x1, y1, z1] of boxes) {
    const g = new THREE.EdgesGeometry(new THREE.BoxGeometry(x1 - x0 + 0.006, y1 - y0 + 0.006, z1 - z0 + 0.006));
    const a = g.attributes.position.array;
    for (let i = 0; i < a.length; i += 3) pos.push(a[i] + (x0 + x1) / 2, a[i + 1] + (y0 + y1) / 2, a[i + 2] + (z0 + z1) / 2);
    g.dispose();
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return geo;
}
/// Where a tile's picture is coloured: [u0, v0, u1, v1] (v from the top), from the 10 × 10 sheet.
function paintedPart(tile) {
  try {
    const c = tileSheet(atlasImg, extraImg); const g = c.getContext('2d', { willReadFrequently: true });
    const d = g.getImageData((tile % 8) * 10, Math.floor(tile / 8) * 10, 10, 10).data;
    let u0 = 10, v0 = 10, u1 = -1, v1 = -1;
    for (let y = 0; y < 10; y++) for (let x = 0; x < 10; x++) if (d[(y * 10 + x) * 4 + 3] > 40) { u0 = Math.min(u0, x); u1 = Math.max(u1, x); v0 = Math.min(v0, y); v1 = Math.max(v1, y); }
    return u1 < 0 ? [0, 0, 1, 1] : [u0 / 10, v0 / 10, (u1 + 1) / 10, (v1 + 1) / 10];
  } catch { return [0, 0, 1, 1]; }
}
function outlineBoxes(b) {
  const info = BLOCKS[b];
  if (b === 93 || b === B2.glassPane || IS_CUBE[b]) return [[0, 0, 0, 1, 1, 1]];
  if (SHAPED[b]) {
    const out = SHAPED[b].boxes.map((q) => q.map((v) => v / 16));
    if (SHAPED[b].crown) { const [w, h] = SHAPED[b].crown.size, r = 0.35 * w; out.push([0.5 - r, 1, 0.5 - r, 0.5 + r, 1 + h, 0.5 + r]); }
    return out;
  }
  if (info.shape === 'cross') {
    const [w, h, lift = 0] = info.size || [1, 1, 0], half = 0.35 * w, [u0, v0, u1, v1] = paintedPart(info.top);
    const reach = half * Math.max(Math.abs(u0 * 2 - 1), Math.abs(u1 * 2 - 1)) * 1.02;
    return [[0.5 - reach, lift + h * (1 - v1), 0.5 - reach, 0.5 + reach, lift + h * (1 - v0), 0.5 + reach]];
  }
  if (info.shape === 'fronds') return [[0.25, 0, 0.25, 0.75, (info.fronds?.lift || 0) + 0.6, 0.75]];
  if (info.shape === 'fence') return [[0.375, 0, 0.375, 0.625, 1, 0.625]];
  if (info.shape === 'column') return [[0.17, 0, 0.17, 0.83, 1, 0.83]];
  if (info.shape === 'bed') return [[0, 0, 0, 1, 0.56, 1]];
  if (info.shape === 'ladder') return [[0.05, 0, 0.05, 0.95, 1, 0.95]];
  if (info.shape === 'door' || info.shape === 'gate') return info.open ? (info.axis === 'x' ? [[0, 0, 0, 0.12, 1, 1]] : [[0, 0, 0, 1, 1, 0.12]]) : (info.axis === 'x' ? [[0, 0, 0.44, 1, 1, 0.56]] : [[0.44, 0, 0, 0.56, 1, 1]]);
  return [[0, 0, 0, 1, 1, 1]];
}
function aimOutline(t) {
  let geo = outlineCache.get(t.b);
  if (!geo) { geo = edgesOf(outlineBoxes(t.b)); outlineCache.set(t.b, geo); }
  if (outline.geometry !== geo) outline.geometry = geo;
  outline.position.set(t.x, t.y, t.z);
}

// ---------- villagers who build (December 19) ----------
// A villager builds a real building, block by block: first they gather what it needs (they fell trees for wood and
// cut stone from bare rock, or take what you give them), then they lay it, one block at a time, from the bottom up.
// Each villager builds a house of their own when they join, and you can ask for more, by choosing from their orders or
// by typing to them ("build a tower").
const BUILDINGS = {
  house: { name: 'a house', w: 6, d: 5, say: "I'll build myself a little house." },
  bigHouse: { name: 'a big house', w: 8, d: 7, say: 'A big house, with an upstairs! That will take a lot of wood and stone.' },
  tower: { name: 'a watchtower', w: 4, d: 4, say: 'A tall watchtower, so we can see anyone coming from far away.' },
  well: { name: 'a well', w: 3, d: 3, say: 'A well, so the village has fresh water.' },
  wall: { name: 'a wall', w: 10, d: 1, say: 'A strong stone wall, to keep the village safe.' },
  farm: { name: 'a farm', w: 7, d: 5, say: 'A farm: fields of good earth with water in the middle, and a fence round them.' },
  barn: { name: 'a barn', w: 7, d: 6, say: 'A wooden barn, to keep the hay and the animals dry.' },
  temple: { name: 'a temple', w: 9, d: 7, say: 'A temple with tall columns, the finest building in the village!' },
};
const WOODY = (b) => b !== 164 && /Plank|Log|Fence|Oak|Thatch|Hay|Wood|Stairs/.test(BLOCKS[b].name) && !/Stone|Brick|Marble/.test(BLOCKS[b].name);
const STONY = (b) => /Stone|Cobble|Brick|Marble|Granite|Sandstone|Terracotta|Tile|Limestone|Plaster/.test(BLOCKS[b].name);
const matOf = (b) => (b > 0 && BLOCKS[b] ? (WOODY(b) ? 'wood' : STONY(b) ? 'stone' : null) : null);
/// The blocks of a building, bottom to top: [x, y, z, block]. (sx, sz) is its corner, g the ground it stands on.
function blueprint(type, sx, sz, g, opt = {}) {
  const plan = [], P2 = (dx, dy, dz, b) => plan.push([sx + dx, g + dy, sz + dz, b]);
  const ring = (w, d, y, b, door = null) => { for (let dz = 0; dz < d; dz++) for (let dx = 0; dx < w; dx++) if (dx === 0 || dz === 0 || dx === w - 1 || dz === d - 1) { if (door && door(dx, dz, y)) continue; P2(dx, y, dz, b); } };
  const roof = (w, d, y, b) => { for (let dz = -1; dz <= d; dz++) for (let dx = -1; dx <= w; dx++) P2(dx, y, dz, b); };
  const SLAB = B2.stoneSlab ?? 22, MARBLE = 42;
  if (type === 'capital') { if (opt.design) designPlan(P2, opt.design); else capitalPlan(P2, opt.style || 'greek'); return plan.filter((q) => q[3] !== 0).sort((a, b) => a[1] - b[1]); }
  if (type === 'design') { designPlan(P2, opt.design); return plan.filter((q) => q[3] !== 0).sort((a, b) => a[1] - b[1]); }
  if (WORK_PLANS[type]) { WORK_PLANS[type](P2, ring); return plan.filter((q) => q[3] !== 0).sort((a, b) => a[1] - b[1]); }
  if (type === 'house') {
    for (let y = 0; y < 3; y++) for (let dz = 0; dz < 5; dz++) for (let dx = 0; dx < 6; dx++) {
      if (!(dx === 0 || dx === 5 || dz === 0 || dz === 4)) continue;
      if (dz === 0 && dx === 2 && y < 2) continue;
      if ((dx === 0 || dx === 5) && dz === 2 && y === 1) { P2(dx, y, dz, 93); continue; }
      P2(dx, y, dz, (dx === 0 || dx === 5) && (dz === 0 || dz === 4) ? 7 : 22);
    }
    roof(6, 5, 3, 23); for (let dz = 0; dz < 5; dz++) for (let dx = 1; dx < 5; dx++) P2(dx, 4, dz, 94);
  } else if (type === 'bigHouse') {
    for (let y = 0; y < 7; y++) {
      if (y === 3) { for (let dz = 0; dz < 7; dz++) for (let dx = 0; dx < 8; dx++) if (!(dx === 6 && dz === 5)) P2(dx, y, dz, 23); continue; }
      ring(8, 7, y, y < 3 ? 22 : 23, (dx, dz, yy) => (dz === 0 && dx === 3 && yy < 2) || ((dx === 0 || dx === 7) && (dz === 2 || dz === 4) && (yy === 1 || yy === 5)) || ((dz === 0 || dz === 6) && dx === 5 && yy === 5));
    }
    for (let y = 0; y < 4; y++) P2(6, y, 5, 73);   // a ladder up to the upstairs
    roof(8, 7, 7, 94);
  } else if (type === 'tower') {
    for (let y = 0; y < 9; y++) ring(4, 4, y, 22, (dx, dz, yy) => (dz === 0 && dx === 1 && yy < 2) || (yy === 5 && dx === 0 && dz === 2));
    for (let y = 0; y < 9; y++) P2(2, y, 2, 73);
    for (let dz = 0; dz < 4; dz++) for (let dx = 0; dx < 4; dx++) if (!(dx === 2 && dz === 2)) P2(dx, 9, dz, 23);
    ring(4, 4, 10, 22, (dx, dz) => (dx + dz) % 2 === 1);   // battlements
  } else if (type === 'well') {
    for (let dz = 0; dz < 3; dz++) for (let dx = 0; dx < 3; dx++) P2(dx, -1, dz, dx === 1 && dz === 1 ? 40 : 22);
    ring(3, 3, 0, 22);
    for (const [dx, dz] of [[0, 0], [2, 0], [0, 2], [2, 2]]) { P2(dx, 1, dz, 34); P2(dx, 2, dz, 34); }
    roof(3, 3, 3, SLAB);
  } else if (type === 'wall') {
    for (let y = 0; y < 3; y++) for (let dx = 0; dx < 10; dx++) P2(dx, y, 0, y === 2 && dx % 2 ? 0 : 22);
  } else if (type === 'farm') {
    for (let dz = 0; dz < 5; dz++) for (let dx = 0; dx < 7; dx++) P2(dx, -1, dz, dz === 2 ? 40 : 51);
    ring(9, 7, 0, 34, (dx, dz) => dz === 0 && dx === 4);
    plan.forEach((q, i) => { if (q[1] === g && q[3] === 34) { q[0] -= 1; q[2] -= 1; } });
  } else if (type === 'barn') {
    for (let y = 0; y < 4; y++) ring(7, 6, y, (y === 0 ? 7 : 23), (dx, dz, yy) => dz === 0 && (dx === 2 || dx === 3 || dx === 4) && yy < 3);
    roof(7, 6, 4, B2.thatch ?? 23); for (let dz = 0; dz < 6; dz++) for (let dx = 1; dx < 6; dx++) P2(dx, 5, dz, B2.thatch ?? 23);
    for (const [dx, dz] of [[1, 4], [5, 4], [1, 3]]) P2(dx, 0, dz, B2.hayBale ?? 23);
  } else if (type === 'temple') {
    for (let dz = -1; dz <= 7; dz++) for (let dx = -1; dx <= 9; dx++) P2(dx, 0, dz, MARBLE);   // the platform
    for (let y = 1; y <= 4; y++) for (const [dx, dz] of [[0, 0], [2, 0], [4, 0], [6, 0], [8, 0], [0, 6], [2, 6], [4, 6], [6, 6], [8, 6], [0, 3], [8, 3]]) P2(dx, y, dz, MARBLE);
    ring(5, 3, 1, 55, (dx, dz) => dz === 0 && dx === 2); ring(5, 3, 2, 55); ring(5, 3, 3, 55);
    plan.forEach((q) => { if (q[3] === 55) { q[0] += 2; q[2] += 2; } });
    for (let dz = -1; dz <= 7; dz++) for (let dx = -1; dx <= 9; dx++) P2(dx, 5, dz, MARBLE);
    for (let dz = 0; dz <= 6; dz++) for (let dx = 1; dx <= 7; dx++) P2(dx, 6, dz, SLAB);
  }
  return plan.filter((q) => q[3] !== 0);
}
/// Somewhere near your camp with level, open ground for a building w × d (and a metre round it).
function buildSite(w, d, near, roughOnly = false) {
  const [cx, cz] = near || G.camp.spawn, taken = [];
  // Everything already built or being built (the villagers' houses, workplaces and buildings), with room between.
  for (const v of G.villagers) {
    if (v.build?.site) taken.push([v.build.site[0], v.build.site[1], bdef(v.build)?.w || 6, bdef(v.build)?.d || 6]);
    if (v.work?.site) taken.push([v.work.site[0], v.work.site[1], BUILDINGS[v.work.type]?.w || 6, BUILDINGS[v.work.type]?.d || 6]);
    if (v.houseAt) taken.push([v.houseAt[0], v.houseAt[1], 6, 5]);
  }
  for (const b of G.builtSites || []) taken.push(b);
  // Ground someone has already cleared comes first.
  if (!roughOnly) for (const [k, c] of (G.cleared || []).entries()) {
    if (c[2] < w || c[3] < d) continue;
    const [sx, sz] = c, g = soilY(sx, sz);
    let ok = !!g && !taken.some(([tx, tz, tw, td]) => sx < tx + tw && tx < sx + w && sz < tz + td && tz < sz + d);
    for (let dz = 0; dz < d && ok; dz++) for (let dx = 0; dx < w && ok; dx++) { const y = soilY(sx + dx, sz + dz); if (Math.abs(y - g) > 0 || world.hasWater(sx + dx, sz + dz)) ok = false; for (let q = 0; q < 3 && ok; q++) { const b = world.get(sx + dx, g + q, sz + dz); if (b && !IS_CROSS[b]) ok = false; } }
    if (ok) { G.cleared.splice(k, 1); return [sx, sz, g, false]; }
  }
  for (let tries = 0; tries < (roughOnly ? 0 : 40); tries++) {
    const a = Math.random() * Math.PI * 2, r = 9 + Math.random() * (26 + tries * 0.6);
    const sx = Math.floor(cx + Math.cos(a) * r), sz = Math.floor(cz + Math.sin(a) * r), g = soilY(sx, sz);
    if (!g || g <= WL || inACity(sx + w / 2, sz + d / 2, Math.max(w, d)) || taken.some(([tx, tz, tw, td]) => sx < tx + tw + 2 && tx < sx + w + 2 && sz < tz + td + 3 && tz < sz + d + 3)) continue;
    if (Math.hypot(sx + w / 2 - cx, sz + d / 2 - cz) < 8) continue;   // (not on top of the camp)
    let ok = true;
    for (let dz = -1; dz <= d && ok; dz++) for (let dx = -1; dx <= w && ok; dx++) {
      const y = soilY(sx + dx, sz + dz);
      if (Math.abs(y - g) > 1 || world.hasWater(sx + dx, sz + dz) || G.edits.has(world.idx(sx + dx, y - 1, sz + dz))) ok = false;
      for (let k = 0; k < 4 && ok; k++) { const b = world.get(sx + dx, g + k, sz + dz); if (b && (LOG_LEAVES[b] || (IS_SOLID[b] && !IS_CROSS[b]))) ok = false; }
    }
    if (ok) return [sx, sz, g];
  }
  // No flat, open ground: they clear some. Somewhere less tidy (bumps, hollows, trees) is levelled first; the site
  // that needs the least digging and filling wins. First within 3 blocks up or down, then (further out) within 6.
  // (December 19: a farm needs 11 × 9 flat blocks, and in hilly or wooded country there often weren't any, so the farmer
  // looked for a site every minute and a half, for ever.)
  // (And last, steep or broken country: up to 10 blocks dug or filled, further out still.)
  // (Test 44: the ground rolls everywhere now, so a hillside will do too: up to 16 blocks of cutting and terracing.)
  for (const [maxDiff, reach, tries] of [[3, 70, 90], [6, 120, 140], [10, 160, 160], [16, 220, 220]]) {
    let best = null, bestWork = 1e9;
    for (let k = 0; k < tries; k++) {
      const a = Math.random() * Math.PI * 2, r = 9 + Math.random() * reach * Math.min(1, 0.4 + k / tries);
      const sx = Math.floor(cx + Math.cos(a) * r - w / 2), sz = Math.floor(cz + Math.sin(a) * r - d / 2);
      if (taken.some(([tx, tz, tw, td]) => sx < tx + tw + 2 && tx < sx + w + 2 && sz < tz + td + 3 && tz < sz + d + 3)) continue;
      if (Math.hypot(sx + w / 2 - cx, sz + d / 2 - cz) < 8 || inACity(sx + w / 2, sz + d / 2, Math.max(w, d))) continue;
      const hs = [];
      let ok = true, trees = 0;
      for (let dz = 0; dz < d && ok; dz++) for (let dx = 0; dx < w && ok; dx++) {
        const y = soilY(sx + dx, sz + dz);
        // (A road may be dug up and laid again round the new building: anything else somebody changed is left alone.)
        const road = world.get(sx + dx, y - 1, sz + dz) === 173;
        if (!y || y <= WL || world.hasWater(sx + dx, sz + dz) || (G.edits.has(world.idx(sx + dx, y - 1, sz + dz)) && !road) || siteOf(sx + dx, y - 1, sz + dz) !== null) { ok = false; break; }
        if (road) trees += 1.5;
        hs.push(y);
        // Only wild ground and trees get cleared away: never anything somebody built.
        for (let q = -4; q < 14 && ok; q++) { const b = world.get(sx + dx, y + q, sz + dz); if (b && !NATURAL(b)) ok = false; else if (b && (LOG_LEAVES[b] || COLUMN.has(b))) trees++; }
      }
      if (!ok) continue;
      hs.sort((p, q) => p - q);
      const g = hs[hs.length >> 1];
      if (hs[0] < g - maxDiff || hs[hs.length - 1] > g + maxDiff) continue;
      const work = hs.reduce((sum, y) => sum + Math.abs(y - g), 0) + trees * 4 + r * 0.3;
      if (work < bestWork) { bestWork = work; best = [sx, sz, g, true]; }
    }
    if (best) return best;
  }
  return null;
}
/// What a villager builds next, if anything.
function nextToBuild(n) {
  const v = n.v;
  if (!v.homeBuilt) return 'shelter';
  if (!(G.farms?.length || G.villagers.some((u) => u.work?.type === 'farmstead' || u.build?.type === 'farmstead'))) return 'farmstead';   // (one farm for the village, by whoever gets to it first)
  if (v.role && WORKPLACE[v.role] && v.work?.role !== v.role) {
    // A farmer takes over the village's farm if nobody works it yet.
    if (v.role === 'farmer') {
      const free = (G.farms || []).find((f) => !G.villagers.some((u) => u.work?.type === 'farmstead' && u.work.site[0] === f[0] && u.work.site[1] === f[1]));
      if (free) { workBuilt(n, v, { type: 'farmstead', site: free }); if (Math.hypot(n.x - P.x, n.z - P.z) < 60) message(`${v.name} will work the village farm.`); return null; }
      if (G.villagers.some((u) => u !== v && u.build?.type === 'farmstead' && u.role !== 'farmer')) return null;   // (someone is making the village farm: they'll work that)
    }
    return WORKPLACE[v.role];
  }
  return null;
}
/// A new farm is sown at once: every plot gets a sprout of its row's crop.
function sowFarm([sx, sz, g]) {
  for (const [dx, dz] of FARM_PLOTS) {
    const x = sx + dx, z = sz + dz;
    if (world.get(x, g - 1, z) !== 51 || world.get(x, g, z) !== 0 || GROW.some((q) => q[0] === x && q[1] === g && q[2] === z)) continue;
    setBlock(x, g, z, 47); GROW.push([x, g, z, 'plant', G.clock + STAGE_TIME() * (wetNear(x, g - 1, z) ? 0.55 : 1), FARM_ROW[dz]]);
  }
}
/// Inside (or right by) one of the great cities, where your villagers mustn't build.
function inACity(x, z, pad = 0) {
  for (const c of Object.values(G.cities || {})) { if (!c?.center) continue; const R = c.plan?.R ? c.plan.R / HPB : 120; if (Math.hypot(x - c.center[0], z - c.center[1]) < R + 15 + pad) return true; }
  return false;
}
/// Blocks that grow or lie there on their own: earth, rock, sand, snow, trees, plants.
// (December 19: and the jungle's own plants. Bamboo, banana trunks and pineapples aren't cross-shaped, so no jungle
// ground could ever be cleared: in the jungle nobody built anything bigger than a shelter.)
const NATURAL = (b) => LOG_LEAVES[b] || LEAVES.has(b) || IS_CROSS[b] || IS_WATERY[b] || COLUMN.has(b) || WILD_PLANT.has(b) || BLOCKS[b]?.size || BLOCKS[b]?.shape === 'fronds' || canTill(b) || STONE_KINDS.has(b) || b === 51 || /^(Sand|Red Sand|Gravel|Clay|Snow|Ice|Mud|Silt|Stone|Grass|Dirt|Coarse Dirt|Podzol|Mountain Soil|Black Sand)/.test(BLOCKS[b]?.name || '') || / Ore$/.test(BLOCKS[b]?.name || '');
/// Levelling a rough site, done before the building itself: trees felled, bumps dug away, hollows filled with earth.
/// A dig is block -1 in the plan.
const WILD_PLANT = new Set([B2.pineapplePlant, B2.palmCrown, B2.bambooSprig, B2.bananaStem, B2.bananaPlant, B2.naturalTar, 13, 137, 138].filter((b) => b != null));
function levelling(sx, sz, g, w, d) {
  const out = [];
  // On a hillside (test 44) the uphill part is cut away and the downhill part built up into a terrace: deep fill and
  // the terrace's edges are a wall of cobblestone, like the farming terraces of Greece, China and the Andes.
  let high = 0;
  for (let dz = 0; dz < d; dz++) for (let dx = 0; dx < w; dx++) high = Math.max(high, soilY(sx + dx, sz + dz) - g);
  const up = Math.max(14, high + 12);
  for (let dz = -1; dz <= d; dz++) for (let dx = -1; dx <= w; dx++) {
    const x = sx + dx, z = sz + dz, inside = dx >= 0 && dz >= 0 && dx < w && dz < d;
    for (let y = g + up; y >= g; y--) { const b = world.get(x, y, z); if (b && (inside || LOG_LEAVES[b] || LEAVES.has(b)) && !IS_WATERY[b]) out.push([x, y, z, -1]); }   // (and trees leaning over it; bamboo can be 10 tall)
    if (!inside) continue;
    const top = soilY(x, z), edge = dx === 0 || dz === 0 || dx === w - 1 || dz === d - 1, deep = g - top > 3;
    for (let y = top; y < g; y++) out.push([x, y, z, y === g - 1 && !(edge && g - top > 1) ? 1 : (edge && g - top > 1) || (deep && y < g - 2) ? 22 : 2]);   // earth with grass on top, or a stone terrace wall
  }
  return out;
}
function startBuilding(v, type, near, opt = {}) {
  const B = opt.def || BUILDINGS[type];
  if (type === 'palisade') {
    // Round the whole village: no site to find, just the ring.
    const [cx, cz] = G.camp.spawn, { plan } = palisadePlan(Math.round(cx), Math.round(cz));
    if (!plan.length) { v.noSite = type; return false; }
    v.build = { type, site: [Math.round(cx), Math.round(cz), soilY(Math.round(cx), Math.round(cz))], plan, i: 0, wood: v.build?.wood || 0, stone: v.build?.stone || 0, phase: 'gather', big: true };
    scheduleSave();
    return true;
  }
  const site = buildSite(B.w, B.d, near, type === 'clearing');
  if (!site) { v.noSite = type; return false; }
  v.noSite = null;
  const [sx, sz, g, rough] = site;
  const plan = [...(rough || type === 'clearing' ? levelling(sx, sz, g, B.w, B.d) : []), ...blueprint(type, sx, sz, g, opt)];
  v.build = { type, site: [sx, sz, g], plan, i: 0, def: opt.def, style: opt.style, wood: v.build?.wood || 0, stone: v.build?.stone || 0, phase: 'gather' };
  scheduleSave();
  return true;
}
/// How much wood and stone the rest of the building still needs.
function stillNeeds(B) { let wood = 0, stone = 0; for (let i = B.i; i < B.plan.length; i++) { const m = matOf(B.plan[i][3]); if (m === 'wood') wood++; else if (m === 'stone') stone++; } return { wood, stone }; }
/// One moment of a villager building: true if it posed them itself.
function builderStep(n, dt) {
  const v = n.v, B = v.build;
  if (!B) return false;
  const there = (x, z, r = 1.2) => workWalk(n, x, z, r, dt);
  const work = (anim, fx, fz) => {
    n.rot = Math.atan2(fx + 0.5 - n.x, fz + 0.5 - n.z); n.body.g.rotation.y = n.rot;
    const po = pose(anim, villageClock + n.phase0, false, 0);
    n.body.legs[0].rotation.x = po.legL; n.body.legs[1].rotation.x = po.legR;
    n.body.arms[0].rotation.set(po.armLx, 0, po.armLz); n.body.arms[1].rotation.set(po.armRx, 0, po.armRz);
    n.body.g.position.set(n.x, n.y, n.z);
  };
  const need = stillNeeds(B);
  const next = B.plan[B.i], nextMat = next && matOf(next[3]);
  // Gather when the next block needs something they haven't got (they gather enough for a good stretch at once).
  if (next && nextMat && B.gathering && B[nextMat] >= Math.min(need[nextMat], 12)) B.gathering = false;
  if (next && nextMat && (B[nextMat] <= 0 || B.gathering)) {
    B.gathering = true;
    if (!B.goal || B.goal.mat !== nextMat) B.goal = { mat: nextMat, at: null, tries: 0 };
    const goal = B.goal;
    if (!goal.at) {
      if ((n.findT = (n.findT || 0) - dt) > 0) return false;
      n.findT = 2;
      goal.at = nextMat === 'wood' ? findNear(n, (b) => TREE_LOGS.has(b), 45) : findNear(n, (b, x, y, z) => STONE_KINDS.has(b) && world.get(x, y + 1, z) === 0 && !PITS.some(([px, pz]) => x >= px - 1 && x <= px + 2 && z >= pz - 1 && z <= pz + 2), 45);
      // No bare rock about: they dig a little quarry pit and cut the stone out from under the earth.
      if (!goal.at && nextMat === 'stone' && goal.tries >= 1) goal.at = quarryPit(n, B);
      if (!goal.at && ++goal.tries > 4) {
        // Nothing to be had near here: they make do (stone becomes wood, or wood becomes stone), or ask you.
        const other = nextMat === 'wood' ? 'stone' : 'wood';
        if (B[other] > 0) { for (let i = B.i; i < B.plan.length; i++) if (matOf(B.plan[i][3]) === nextMat) B.plan[i][3] = other === 'wood' ? 23 : 22; }
        else if (!B.asked) { B.asked = true; if (Math.hypot(n.x - P.x, n.z - P.z) < 40) message(`${v.name}: "I can't find any ${nextMat === 'wood' ? 'trees' : 'stone'} near here. Could you bring me some ${nextMat === 'wood' ? 'logs or planks' : 'stone'}?"`); }
        goal.tries = 0;
      }
      return false;
    }
    const [gx, gy, gz] = goal.at;
    if (!goal.stand || goal.standFor !== goal.at) { goal.stand = standBy(n, gx, gy, gz); goal.standFor = goal.at; }
    if (!there(goal.stand[0], goal.stand[1], 1.2)) { if ((goal.walk = (goal.walk || 0) + dt) > 40 || n.blocked > 4) { if (goal.at[3] === 'pit') B.pit = null; goal.at = null; goal.walk = 0; n.blocked = 0; } return true; }
    work(nextMat === 'wood' ? 'chop' : 'hammer', gx, gz);
    if ((goal.t = (goal.t || 0) + dt) < (goal.at[3] === 'pit' ? 1.4 : 2.5)) return true;
    goal.t = 0; goal.walk = 0;
    if (nextMat === 'wood') {
      if (TREE_LOGS.has(world.get(gx, gy, gz))) { const lid = BLOCKS[world.get(gx, gy, gz)].drop || 'oakLog', had = v.haul?.[lid] || 0; fellTreeFor(n, gx, gy, gz); const got = (v.haul?.[lid] || 0) - had; if (v.haul && got > 0) v.haul[lid] -= got; B.wood += Math.max(4, got * 4); }
    } else if (goal.at[3] === 'pit') {
      // Dig the pit's highest block; any stone in it goes to the building (earth is just thrown aside).
      const b = world.get(gx, gy, gz);
      if (b && IS_SOLID[b]) { npcBreak(n, gx, gy, gz); if (STONE_KINDS.has(b) || b === 22 || b === B2.granite || b === B2.limestone) B.stone += 4; }
    } else {
      let got = 0;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const b = world.get(gx + dx, gy, gz + dz); if (STONE_KINDS.has(b) && world.get(gx + dx, gy + 1, gz + dz) === 0 && got < 6) { npcBreak(n, gx + dx, gy, gz + dz); got++; } }
      B.stone += got * 2;
    }
    goal.at = null; goal.stand = null; scheduleSave();
    return true;
  }
  if (!next) {
    v.build = null; n.task = null;
    if ((B.type === 'house' || B.type === 'shelter') && !v.homeBuilt) { v.homeBuilt = true; v.houseAt = B.site; }
    if (B.type === 'clearing') (G.cleared ??= []).push([B.site[0], B.site[1], BUILDINGS.clearing.w, BUILDINGS.clearing.d]);
    if (B.type === 'farmstead') { (G.farms ??= []).push(B.site); sowFarm(B.site); }
    if (bdef(B).work && WORKPLACE[v.role] === B.type && v.work?.role !== v.role) workBuilt(n, v, B);
    if (B.type === 'capital') { G.capital = { site: B.site, style: B.style || (B.def ? 'design' : 'greek') }; addStars(2, `${v.name} built the capital of your village!`); }
    if (B.type === 'fort' || B.type === 'palisade') addStars(1, `${v.name} built ${bdef(B).name}!`);
    if (B.type !== 'clearing' && B.type !== 'palisade') planRoad(B.site[0] + Math.floor(bdef(B).w / 2), B.site[1] - 1);
    (G.builtTypes ??= {})[B.type] = (G.builtTypes[B.type] || 0) + 1;
    if (B.type !== 'clearing' && B.type !== 'palisade') (G.buildings ??= []).push({ type: B.type, site: B.site, w: bdef(B).w, d: bdef(B).d, name: bdef(B).name });
    G.built = (G.built || 0) + 1; if (B.type !== 'clearing' && B.type !== 'palisade') (G.builtSites ??= []).push([B.site[0], B.site[1], bdef(B).w, bdef(B).d]); if (G.builtSites.length > 80) G.builtSites.shift(); scheduleSave();
    if (Math.hypot(n.x - P.x, n.z - P.z) < 60) message(`${v.name} has finished building ${bdef(B).name}!${!G.talked.has('_records') && B.type !== 'shelter' && B.type !== 'house' ? ' (Stand by it and press Enter to see its records.)' : ''}`);
    if (B.type !== 'shelter' && B.type !== 'house') G.talked.add('_records');
    if (!G.talked.has('_villageBuilt')) { G.talked.add('_villageBuilt'); addStars(1, `${v.name} built ${bdef(B).name}!`); }
    if (v.order === 'build') v.order = null;
    if (v.queue && !(v.queue === 'house' && v.homeBuilt)) { const q = v.queue; v.queue = null; if (q === 'house' && !v.order) { n.buildT = 2; } else if (startBuilding(v, q)) v.order = 'build'; } else v.queue = null;
    return false;
  }
  // Building: they stand at the front and lay a block every second or so.
  const [sx, sz] = B.site;
  if (B.big) { const st = standBy(n, next[0], next[1], next[2]); if (!there(st[0], st[1], 2.5)) return true; }
  else if (!there(sx + bdef(B).w / 2, sz - 1.6, B.reached ? 4 : 1.8)) return true;
  B.reached = true;
  work('hammer', next[0], next[2]);
  if ((B.t = (B.t || 0) + dt) < (next[3] === -1 || next[3] === 1 || next[3] === 2 ? 0.45 : 1.1) * (architectAtWork() ? 0.6 : 1)) return true;   // (digging and filling earth is quicker)
  B.t = 0;
  const [x, y, z, b] = next, cur = world.get(x, y, z);
  if (b === -1) {
    // Levelling: a tree comes down whole; anything else is dug away.
    if (cur && TREE_LOGS.has(cur)) fellOne(n, x, y, z, () => true);
    else if (cur && !IS_WATERY[cur]) npcBreak(n, x, y, z);
    B.i++;
    return true;
  }
  if (b === 51 || b === 40 || (cur === 0 || IS_CROSS[cur] || (y < B.site[2] && cur !== b))) {
    if (b === 51 || y < B.site[2]) setBlock(x, y, z, b); else npcPlace(n, x, y, z, b);
    const m = matOf(b); if (m) B[m]--;
  }
  B.i++;
  if (B.i % 20 === 0) scheduleSave();
  return true;
}
// ---------- workplaces (December 19, afternoon) ----------
// Every villager with a job builds a real workplace and then works it, changing the world as they go: the farmer
// tills, sows and harvests a fenced farm with a water channel; the miner digs a stepped quarry down into the rock; the
// woodcutter plants a wood and fells the trees as they grow, planting again; the shepherd keeps a flock in a pen; the
// brick maker digs clay and lays bricks out to dry before firing them in a kiln; the potter throws pots on a wheel and
// dries them in rows; the smith works bellows, anvil and quench in an open forge; the baker kneads and bakes; the
// weaver weaves cloth on a loom and stacks the bolts. What they make is added to what they bring you each morning.
const WORKPLACE = { soldier: 'barracks', farmer: 'farmstead', miner: 'quarry', woodcutter: 'woodlot', shepherd: 'pen', brickmaker: 'brickyard', potter: 'pottery', smith: 'forge', baker: 'bakery', weaver: 'weavingShed',
  scholar: 'scriptorium', philosopher: 'stoa', architect: 'drawingOffice', moneyer: 'mint' };
// (December 21) Nobody makes anything without their workplace and the tool of their trade: you give them the tool.
const JOB_TOOLS = {
  farmer: ['a hoe or a plough', (id) => id === 'hoe' || ITEM[id]?.tool === 'hoe'],
  miner: ['a pickaxe', (id) => ITEM[id]?.tool === 'pickaxe'],
  woodcutter: ['an axe', (id) => ITEM[id]?.tool === 'axe'],
  smith: ['a hammer', (id) => id === 'hammer'],
  shepherd: ['shears', (id) => ITEM[id]?.tool === 'shears'],
  brickmaker: ['a shovel', (id) => ITEM[id]?.tool === 'shovel'],
  potter: ["a potter's wheel", (id) => id === 'pottersWheel'],
  baker: ["a baker's peel", (id) => id === 'bakersPeel'],
  weaver: ['a spindle', (id) => id === 'spindle'],
  scholar: ['a pen: a reed pen, a quill or a stylus', (id) => ['reedPen', 'quillPen', 'stylus'].includes(id)],
  philosopher: ['something to write on: a wax tablet, a scroll or a book', (id) => ['waxTablet', 'clayTablet', 'papyrusScroll', 'parchmentScroll', 'paperBook', 'bambooBook'].includes(id)],
  architect: ['a set square', (id) => id === 'setSquare'],
  moneyer: ['a hammer', (id) => id === 'hammer'],
};
const hasTool = (v) => !JOB_TOOLS[v.role] || (v.tools || []).some((id) => JOB_TOOLS[v.role][1](id));
const atWork = (v) => !WORKPLACE[v.role] || v.work?.role === v.role;
const canProduce = (v) => !!v.role && hasTool(v) && atWork(v);
const whyIdle = (v) => !atWork(v) ? `my ${BUILDINGS[WORKPLACE[v.role]].name.replace(/^an? /, '')} isn't built yet` : `I need ${JOB_TOOLS[v.role][0]}`;
/// While an architect is at work, every builder in the village lays blocks faster.
const architectAtWork = () => G.villagers.some((v) => v.role === 'architect' && canProduce(v));
const SAYINGS = [
  ['The unexamined life is not worth living.', 'Socrates'], ['Do not do to others what you would not want done to you.', 'Confucius'],
  ['A journey of a thousand miles begins beneath your feet.', 'Laozi'], ['You cannot step into the same river twice.', 'Heraclitus'],
  ['Everything is made of water.', 'Thales'], ['Everything is made of tiny pieces too small to cut, called atoms.', 'Democritus'],
  ['Man is by nature an animal that lives in a city.', 'Aristotle'], ['It is not that we have a short time to live, but that we waste a lot of it.', 'Seneca'],
  ['To know what you know, and to know what you do not know: that is real knowledge.', 'Confucius'], ['Wealth is not having many things, but wanting few.', 'Epictetus'],
  ['The Earth is round: look at its shadow on the Moon in an eclipse.', 'Aristotle'], ['Give me a place to stand, and I will move the Earth.', 'Archimedes'],
];
Object.assign(BUILDINGS, {
  farmstead: { name: 'a farm', w: 11, d: 9, work: true, say: 'A real farm: rows of wheat, barley and maize, a water channel through the middle, a fence and a scarecrow.' },
  quarry: { name: 'a quarry', w: 8, d: 8, work: true, say: 'A quarry, cut down into the rock in steps, with a fence round it so nobody falls in.' },
  woodlot: { name: 'a wood', w: 11, d: 11, work: true, say: 'A wood of my own: six trees planted in rows, a chopping block and a log pile.' },
  pen: { name: 'a sheep pen', w: 9, d: 7, work: true, say: 'A pen for a flock of sheep, with hay and a water trough.' },
  brickyard: { name: 'a brickyard', w: 8, d: 6, work: true, say: 'A brickyard: a clay pit, a yard to dry the bricks in the sun, and a kiln to fire them.' },
  pottery: { name: 'a pottery', w: 7, d: 5, work: true, say: "A potter's yard: a wheel, a kiln, a clay pit and a place to dry the pots." },
  forge: { name: 'a forge', w: 5, d: 5, work: true, say: 'A forge with a roof: a furnace, an anvil and a barrel of water to cool the hot metal.' },
  bakery: { name: 'a bakery', w: 5, d: 5, work: true, say: 'A bakery with an oven, a table to knead the dough on, and sacks of grain.' },
  shelter: { name: 'a little shelter', w: 4, d: 4, say: 'A little shelter of planks with a thatched roof, to sleep in.' },
  clearing: { name: 'a clearing', w: 11, d: 9, say: 'I\'ll clear a good big space: cut the trees, dig the bumps away and fill the hollows.' },
  barracks: { name: 'a barracks yard', w: 9, d: 7, work: true, say: 'A barracks yard, fenced, with straw targets to practise on.' },
  scriptorium: { name: 'a scriptorium', w: 6, d: 5, work: true, say: 'A scriptorium: a writing room with shelves of scrolls and books, a desk and a lamp to write by.' },
  stoa: { name: 'a stoa', w: 9, d: 4, work: true, say: 'A stoa: a long porch of marble columns where people walk, sit and talk. Zeno taught under one in Athens, so his followers were called Stoics.' },
  mint: { name: 'a mint', w: 5, d: 5, work: true, say: 'A mint of stone: a furnace to melt the metal, an anvil with the coin dies, and a strongbox for the treasury.' },
  drawingOffice: { name: "an architect's office", w: 6, d: 5, work: true, say: "An architect's office: drawing tables for the plans, a model column, and blocks of cut stone to check." },
  weavingShed: { name: 'a weaving shed', w: 6, d: 5, work: true, say: 'A weaving shed with a loom, dye vats, and shelves for the cloth.' },
});
const FARM_ROW = { 1: 50, 2: B2.barleyCrop ?? 50, 3: 145, 5: 145, 6: B2.barleyCrop ?? 50, 7: 50 };
const FARM_PLOTS = [];
for (const dz of [1, 2, 3, 5, 6, 7]) for (let dx = 1; dx <= 9; dx++) if (!(dx === 9 && dz === 7)) FARM_PLOTS.push([dx, dz]);
const WOOD_SPOTS = [[1, 3], [5, 3], [9, 3], [1, 8], [5, 8], [9, 8]];
const SHED = (P2, w, d, roofB, floorB) => {
  for (let dz = 0; dz < d; dz++) for (let dx = 0; dx < w; dx++) { if (floorB) P2(dx, -1, dz, floorB); P2(dx, 3, dz, roofB); }
  for (const [dx, dz] of [[0, 0], [w - 1, 0], [0, d - 1], [w - 1, d - 1]]) for (let y = 0; y < 3; y++) P2(dx, y, dz, 7);
};
const WORK_PLANS = {
  shelter(P2) {
    for (let y = 0; y < 2; y++) for (let dz = 0; dz < 4; dz++) for (let dx = 0; dx < 4; dx++) {
      if (dx > 0 && dx < 3 && dz > 0 && dz < 3) continue;
      if (dz === 0 && dx === 1) continue;   // the doorway
      P2(dx, y, dz, (dx === 0 || dx === 3) && (dz === 0 || dz === 3) ? 7 : 23);
    }
    for (let dz = 0; dz < 4; dz++) for (let dx = 0; dx < 4; dx++) P2(dx, 2, dz, B2.thatch ?? 23);
    P2(2, 0, 2, B2.hayBale ?? 216);   // a bed of straw
  },
  clearing() {},
  barracks(P2, ring) {
    ring(9, 7, 0, 34, (dx, dz) => dz === 0 && dx === 4);
    for (const dx of [2, 4, 6]) { P2(dx, 0, 5, 34); P2(dx, 1, 5, B2.hayBale ?? 216); }   // straw targets on posts
    for (const [dx, dz] of [[0, 0], [8, 0], [0, 6], [8, 6]]) P2(dx, 1, dz, 56);
  },
  farmstead(P2, ring) {
    ring(11, 9, 0, 34, (dx, dz) => dz === 0 && dx === 5);
    P2(5, 0, 0, 120);                                                          // an open gate
    for (const [dx, dz] of FARM_PLOTS) P2(dx, -1, dz, 51);
    for (let dx = 1; dx <= 9; dx++) { P2(dx, -2, 4, 2); P2(dx, -1, 4, dx === 5 ? 23 : 40); }   // the channel, a plank to cross it
    P2(0, -1, 4, 22); P2(10, -1, 4, 22);
    P2(9, -1, 7, 2); P2(9, 0, 7, 34); P2(9, 1, 7, B2.hayBale ?? 216); P2(9, 2, 7, B2.hayBale ?? 216);   // the scarecrow
  },
  quarry(P2, ring) {
    ring(8, 8, 0, 34, (dx, dz) => dz === 0 && (dx === 3 || dx === 4));
    for (const [dx, dz] of [[0, 0], [7, 0], [0, 7], [7, 7]]) P2(dx, 1, dz, 56);
  },
  woodlot(P2) {
    P2(5, 0, 0, 7);                                                            // the chopping block
    for (const [dx, y] of [[8, 0], [9, 0], [8, 1], [9, 1]]) P2(dx, y, 0, 7);  // the log pile
    for (const [dx, dz] of WOOD_SPOTS) P2(dx, 0, dz, 164);
  },
  pen(P2, ring) {
    ring(9, 7, 0, 34, (dx, dz) => dz === 0 && dx === 4);
    P2(4, 0, 0, 118);                                                          // a gate, kept shut
    P2(1, 0, 5, B2.hayBale ?? 216); P2(7, 0, 5, B2.hayBale ?? 216); P2(7, 0, 4, B2.hayBale ?? 216);
    P2(3, -2, 5, 2); P2(4, -2, 5, 2); P2(3, -1, 5, 40); P2(4, -1, 5, 40);     // the water trough, sunk in the ground
  },
  brickyard(P2) {
    P2(7, 0, 4, 59); P2(7, 1, 4, 22); P2(7, 2, 4, 22); P2(7, 0, 5, 22); P2(7, 0, 3, 22);   // the kiln and its chimney
    P2(4, 0, 5, B2.hayBale ?? 216);                                            // straw to mix into the mud
  },
  pottery(P2) {
    P2(6, 0, 4, 59); P2(6, 1, 4, 22); P2(6, 2, 4, 22);                         // the kiln
    P2(3, 0, 3, B2.table ?? 23);                                               // the wheel
    P2(4, 0, 4, B2.amphoraBlock ?? 23);
  },
  forge(P2) {
    SHED(P2, 5, 5, B2.stoneSlab ?? 22, 22);
    P2(2, 0, 4, 59); for (let y = 1; y < 5; y++) P2(2, y, 4, 22);            // the furnace and its chimney through the roof
    P2(2, 0, 2, B2.ironBlock ?? 97);                                           // the anvil
    P2(3, 0, 4, B2.barrel ?? 23); P2(1, 0, 4, B2.table ?? 23);
  },
  bakery(P2) {
    SHED(P2, 5, 5, B2.thatch ?? 23, null);
    P2(2, 0, 4, B2.oven ?? 59); P2(2, 0, 2, B2.table ?? 23);
    P2(3, 0, 4, B2.hayBale ?? 216); P2(1, 0, 4, B2.barrel ?? 23);
  },
  scriptorium(P2) {
    SHED(P2, 6, 5, 23, B2.stoneSlab ?? 22);
    for (let y = 0; y < 2; y++) for (const [dx, b] of [[1, B2.bookShelf ?? 101], [2, 101], [3, B2.tabletShelf ?? 101], [4, B2.bookShelf ?? 101]]) P2(dx, y, 4, b);
    P2(2, 0, 2, B2.oakTable ?? 23); P2(3, 0, 2, B2.oakTable ?? 23); P2(3, 1, 2, 46);   // the desk, and a lamp on it
  },
  stoa(P2) {
    for (let dz = 0; dz < 4; dz++) for (let dx = 0; dx < 9; dx++) { P2(dx, -1, dz, 42); P2(dx, 3, dz, B2.marbleSlab ?? 42); }
    for (let dx = 0; dx < 9; dx += 2) for (let y = 0; y < 3; y++) P2(dx, y, 0, 44);   // the columns along the front
    for (let dx = 0; dx < 9; dx++) for (let y = 0; y < 3; y++) P2(dx, y, 3, 42);      // the back wall
    for (const dx of [2, 4, 6]) P2(dx, 0, 2, B2.marbleSlab ?? B2.stoneSlab ?? 42);    // benches
  },
  mint(P2) {
    SHED(P2, 5, 5, B2.stoneSlab ?? 22, 22);
    for (let y = 0; y < 3; y++) for (let k = 1; k < 4; k++) { P2(k, y, 4, 55); P2(0, y, k, 55); P2(4, y, k, 55); }   // stone walls
    P2(1, 0, 3, 59); P2(2, 0, 2, B2.ironBlock ?? 97); P2(3, 0, 3, B2.chest ?? 23);              // furnace, anvil, strongbox
  },
  drawingOffice(P2) {
    SHED(P2, 6, 5, 23, 23);
    P2(2, 0, 2, B2.oakTable ?? 23); P2(3, 0, 2, B2.oakTable ?? 23);                   // the drawing tables
    P2(1, 0, 4, 44); P2(1, 1, 4, 44);                                                  // a model column
    P2(4, 0, 4, 55); P2(5, 0, 3, 55); P2(4, 1, 4, 55);                                 // cut stone to check
  },
  weavingShed(P2) {
    SHED(P2, 6, 5, B2.thatch ?? 23, null);
    P2(2, 0, 2, B2.loom ?? 23); P2(1, 0, 4, B2.barrel ?? 23); P2(2, 0, 4, B2.barrel ?? 23);
  },
};
/// Sets off from the doorstep of the workplace (where they stand to build it, and where they rest at night).
const workFront = (W) => [W.site[0] + BUILDINGS[W.type].w / 2, W.site[1] - 1.4];
/// Walks someone toward (x, z): true once they're within r. Straight lines, clambering over a bank if they get stuck.
function workWalk(n, x, z, r, dt) {
  const d = Math.hypot(n.x - x, n.z - z);
  const under = world.get(Math.floor(n.x), Math.floor(n.y - 0.5), Math.floor(n.z));
  if (isTree(under)) n.y = soilY(Math.floor(n.x), Math.floor(n.z));   // (never up in a tree: down they climb)
  if (d <= r || (n.blocked > 3 && d < 3)) { n.stuck = 0; n.blocked = 0; n.wpath = null; n.walkT = 0; return true; }
  // A path round fences, walls and holes (worked out again if the goal moves or they get stuck), else a straight line.
  const key = Math.floor(x) + ',' + Math.floor(z);
  if (n.wkey !== key) n.walkT = 0;
  // Still not there after 25 s (cliffs, rivers, a path longer than the search): they find their own way round.
  if ((n.walkT = (n.walkT || 0) + dt) > 25) {
    const g = soilY(Math.floor(x), Math.floor(z));
    if (g) { n.x = x; n.z = z; n.y = g; n.walkT = 0; n.wpath = null; n.stuck = 0; n.blocked = 0; return true; }
  }
  if (n.wkey !== key || ((n.repath = (n.repath || 0) - dt) <= 0 && n.stuck > 0.6)) {
    n.wkey = key; n.repath = 3;
    n.wpath = d > 1.2 ? findPath(n.x, n.y, n.z, x, z) : null;
  }
  while (n.wpath && n.wpath.length > 1 && Math.hypot(n.x - n.wpath[0][0], n.z - n.wpath[0][1]) < 0.12) n.wpath.shift();
  const [wx, wz] = n.wpath?.length ? n.wpath[0] : [x, z];
  n.tx = n.x; n.tz = n.z; n.home = [x, z]; n.roam = 0.3; n.wait = 1;   // (so the ordinary wandering leaves them be)
  if (stepToward(n, wx, wz, dt)) n.stuck = 0; else n.stuck = (n.stuck || 0) + dt;
  if (n.stuck > 1.5) {
    // Still stuck: they clamber over whatever's in the way.
    n.stuck = 0;
    const dd = Math.hypot(wx - n.x, wz - n.z) || 1, nx = n.x + (wx - n.x) / dd * Math.min(dd, 0.9), nz = n.z + (wz - n.z) / dd * Math.min(dd, 0.9), g = world.groundY(Math.floor(nx), Math.floor(nz), Math.floor(n.y + 3.1));
    if (g <= n.y + 3.1 && g > n.y - 8 && roomFor(nx, nz, g, 0.3, 2) && !isTree(world.get(Math.floor(nx), Math.floor(g - 0.5), Math.floor(nz)))) { n.x = nx; n.z = nz; n.y = g; } else n.blocked = (n.blocked || 0) + 1;
  }
  return false;
}
/// One step of walking toward (wx, wz), legs swinging: true if they moved.
function stepToward(n, wx, wz, dt) {
  const dx = wx - n.x, dz = wz - n.z, dist = Math.hypot(dx, dz);
  let moved = false;
  if (dist > 0.01) {
    const st = Math.min(1.3 * dt, dist), nx = n.x + dx / dist * st, nz = n.z + dz / dist * st;
    const g = world.groundY(Math.floor(nx), Math.floor(nz), Math.floor(n.y + 1.05));
    if (g <= n.y + 1.05 && g > n.y - 3.5 && roomFor(nx, nz, g, 0.22, 2) && !(world.hasWater(Math.floor(nx), Math.floor(nz)) && g < WL)) {
      n.x = nx; n.z = nz; moved = true;
      n.body.g.rotation.y = angleLerp(n.body.g.rotation.y, Math.atan2(dx, dz), Math.min(dt * 8, 1));
    }
  }
  const g = world.groundY(Math.floor(n.x), Math.floor(n.z), Math.floor(n.y + 1.05));
  n.y = n.y < g ? Math.min(g, n.y + dt * 8) : Math.max(g, n.y - dt * 10);
  n.phase = moved ? n.phase + dt * 8 : 0;
  const sw = moved ? Math.sin(n.phase) * 0.6 : 0;
  n.body.legs[0].rotation.x = sw; n.body.legs[1].rotation.x = -sw; n.body.arms[0].rotation.set(-sw, 0, 0); n.body.arms[1].rotation.set(sw, 0, 0);
  n.body.g.position.set(n.x, n.y, n.z);
  return moved;
}
function workPose(n, anim, fx, fz) {
  if (fx !== undefined) { n.rot = Math.atan2(fx - n.x, fz - n.z); n.body.g.rotation.y = angleLerp(n.body.g.rotation.y, n.rot, 0.3); }
  const po = pose(anim, villageClock + n.phase0, false, 0);
  n.body.legs[0].rotation.x = po.legL; n.body.legs[1].rotation.x = po.legR;
  n.body.arms[0].rotation.set(po.armLx, 0, po.armLz); n.body.arms[1].rotation.set(po.armRx, 0, po.armRz);
  const g = world.groundY(Math.floor(n.x), Math.floor(n.z), Math.floor(n.y + 1.05));
  n.y = n.y < g ? Math.min(g, n.y + 0.15) : Math.max(g, n.y - 0.2);
  n.body.g.position.set(n.x, n.y, n.z);
}
/// Somewhere to stand right beside block (x, y, z), the nearest to them that a person fits.
function standBy(n, x, y, z) {
  let best = [x + 1.5, z + 0.5], bd = 1e9;
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const cx = x + dx + 0.5, cz = z + dz + 0.5, g = walkable(cx, y, cz);
    if (g === null) continue;
    const d = Math.hypot(cx - n.x, cz - n.z) + (dx && dz ? 0.5 : 0);
    if (d < bd) { bd = d; best = [cx, cz]; }
  }
  return best;
}
const nearWater = (x, y, z) => [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1]].some(([dx, dy, dz]) => IS_WATERY[world.get(x + dx, y + dy, z + dz)]);
const freeCell = (b) => b === 0 || (IS_CROSS[b] && !COLUMN.has(b) && !IS_WATERY[b]);
const lightKiln = (W, x, y, z, mins = 40) => { if (world.get(x, y, z) === 59) setBlock(x, y, z, 60); W.fire = [x, y, z, G.clock + mins]; };
/// The things a workplace's worker does, one at a time: { at: [x, z] to stand, r, anim, face: [x, z], t: seconds, do, then }.
const WORKS = {
  barracks: (n, W, site) => cycleWork(n, W, site, [
    { cell: [2, 4], face: [2, 5], anim: 'hammer', t: 5, do: () => { n.v.trained = Math.min(50, (n.v.trained || 0) + 1); } },
    { cell: [4, 4], face: [4, 5], anim: 'hammer', t: 5 },
    { cell: [6, 4], face: [6, 5], anim: 'hammer', t: 5 },
    { cell: [4, 2], face: [4, 0], anim: 'reach', t: 3 },
  ]),
  farmstead(n, W, [sx, sz, g]) {
    let best = null, bd = 1e9;
    for (const [dx, dz] of FARM_PLOTS) {
      const x = sx + dx, z = sz + dz, ground = world.get(x, g - 1, z), on = world.get(x, g, z), crop = FARM_ROW[dz];
      let job = null;
      if (ground === 51 && on === crop) job = 'harvest';
      else if (ground === 51 && on === 0 && !GROW.some((q) => q[0] === x && q[1] === g && q[2] === z)) job = 'sow';
      else if (ground !== 51 && canTill(ground) && freeCell(on) && !(on >= 47 && on <= 49)) job = 'till';
      if (!job) continue;
      const d = Math.hypot(x + 0.5 - n.x, z + 0.5 - n.z) - (job === 'harvest' ? 4 : 0);
      if (d < bd) { bd = d; best = [x, z, job, crop]; }
    }
    if (!best) return { at: [sx + 1 + Math.random() * 9, sz + 1.5 + Math.floor(Math.random() * 2) * 4], anim: 'dig', t: 4 };   // weeding
    const [x, z, job, crop] = best;
    return { at: [x + 0.5, z + 0.5], r: 0.6, anim: 'dig', face: [x + 0.5, z + 1.5], t: job === 'harvest' ? 2.5 : 3, do() {
      if (job === 'harvest' && world.get(x, g, z) === crop) {
        npcBreak(n, x, g, z); addHaul(n.v, BLOCKS[crop].drop || 'wheat', G.fert.includes(world.idx(x, g, z)) ? 2 : 1); if (SEED_OF[crop] && SEED_OF[crop] !== BLOCKS[crop].drop) addHaul(n.v, SEED_OF[crop], 1);
        W.harvested = (W.harvested || 0) + 1;
      } else if (job === 'sow' && world.get(x, g, z) === 0 && world.get(x, g - 1, z) === 51) {
        npcPlace(n, x, g, z, 47); GROW.push([x, g, z, 'plant', G.clock + STAGE_TIME() * (wetNear(x, g - 1, z) ? 0.55 : 1), crop]);
      } else if (job === 'till' && canTill(world.get(x, g - 1, z))) {
        if (world.get(x, g, z)) setBlock(x, g, z, 0);
        setBlock(x, g - 1, z, 51); if (Math.hypot(x - P.x, z - P.z) < 30) sound.play('dig', 'dirt');
      }
    } };
  },
  quarry(n, W, [sx, sz, g]) {
    if (!W.done) for (let L = 1; L <= 6; L++) for (let dz = L; dz <= 6; dz++) for (let dx = 1; dx <= 6; dx++) {
      const x = sx + dx, z = sz + dz, y = g - L, b = world.get(x, y, z);
      if (!b || y < 6 || !(IS_SOLID[b] || IS_CROSS[b]) || IS_WATERY[b] || nearWater(x, y, z)) continue;
      return { at: [x + 0.5, z + 0.5], r: 0.55, anim: 'dig', face: [x + 0.5, z + 1.5], t: 1.2 + Math.min(3, BLOCKS[b].hard || 1) * 0.6, do() {
        const b2 = world.get(x, y, z);
        if (!b2 || nearWater(x, y, z)) return;
        npcBreak(n, x, y, z);
        const drop = BLOCKS[b2].drop;
        if (drop && ITEM[drop] && !/dirt|grass|soil|sand|gravel|mud/i.test(drop)) addHaul(n.v, drop, 1);
        if (/Ore/.test(BLOCKS[b2].name) && Math.hypot(x - P.x, z - P.z) < 50) message(`${n.v.name} found ${BLOCKS[b2].name.toLowerCase()} in the quarry!`);
        W.cut = (W.cut || 0) + 1;
      } };
    }
    if (!W.done) { W.done = true; if (Math.hypot(sx - P.x, sz - P.z) < 60) message(`${n.v.name}'s quarry is six steps deep. Now they cut stone from its walls.`); scheduleSave(); }
    // Working the quarry face: stone comes away from the walls without making the pit any bigger.
    return { at: [sx + 3.5, sz + 6.5], r: 1, anim: 'dig', face: [sx + 3.5, sz + 7.5], t: 5, do() { if ((W.face = (W.face || 0) + 1) % 2 === 0) addHaul(n.v, 'cobblestone', 1); } };
  },
  woodlot(n, W, [sx, sz, g]) {
    for (const [dx, dz] of WOOD_SPOTS) {
      const x = sx + dx, z = sz + dz, b = world.get(x, g, z);
      if (TREE_LOGS.has(b)) return { at: standBy(n, x, g, z), r: 0.7, anim: 'hammer', face: [x + 0.5, z + 0.5], t: 5, do() {
        if (!TREE_LOGS.has(world.get(x, g, z))) return;
        fellOne(n, x, g, z, (px, pz) => WOOD_SPOTS.every(([ox, oz]) => Math.hypot(px - x, pz - z) <= Math.hypot(px - sx - ox, pz - sz - oz) + 0.01));
        if (npcPlace(n, x, g, z, 164)) woodSapling(x, g, z);
      } };
      if (b === 164 && !GROW.some((q) => q[0] === x && q[1] === g && q[2] === z)) return { at: standBy(n, x, g, z), anim: 'dig', face: [x + 0.5, z + 0.5], t: 2, do() { woodSapling(x, g, z); } };
      if (b !== 164 && freeCell(b) && canTill(world.get(x, g - 1, z))) return { at: standBy(n, x, g, z), anim: 'dig', face: [x + 0.5, z + 0.5], t: 3, do() { if (npcPlace(n, x, g, z, 164)) woodSapling(x, g, z); } };
    }
    // Splitting logs at the chopping block.
    return { at: [sx + 5.5, sz - 0.6], r: 0.8, anim: 'hammer', face: [sx + 5.5, sz + 0.5], t: 5, do() { const lg = Object.keys(n.v.haul || {}).find((k) => /Log$/.test(k) && n.v.haul[k] > 6); if (lg) { n.v.haul[lg]--; addHaul(n.v, 'planks', 4); } } };
  },
  pen(n, W, [sx, sz, g]) {
    const cx = sx + 4.5, cz = sz + 3.5, flock = mobs.filter((m) => !m.dead && m.home && Math.abs(m.home[0] - cx) < 4 && Math.abs(m.home[1] - cz) < 3);
    const kind = SPECIES.mouflon ? 'mouflon' : 'sheep';
    if (flock.length < 3 && Math.hypot(cx - P.x, cz - P.z) < 60 && (!W.stocked || G.clock > (W.lambT || 0))) {
      // The flock: three to start with, and a lamb now and then while there are fewer than three.
      for (let k = 0; k < (W.stocked ? 1 : 3); k++) {
        const m = addMob(kind, cx + (Math.random() - 0.5) * 4, cz + (Math.random() - 0.5) * 3, W.stocked || k === 2);
        if (m) { m.tame = true; m.home = [cx, cz]; m.flee = 0; m.sated = 999; }
      }
      if (Math.hypot(cx - P.x, cz - P.z) < 50) message(W.stocked ? `A lamb has been born in ${n.v.name}'s pen!` : `${n.v.name} has brought a flock of sheep to the pen.`);
      W.stocked = true; W.lambT = G.clock + 900; scheduleSave();
    }
    // Round the outside of the fence: feeding, counting, and shearing over the rails.
    const side = Math.floor(Math.random() * 3), t = Math.random();
    const at = side === 0 ? [sx + 0.5 + t * 8, sz - 0.7] : side === 1 ? [sx - 0.7, sz + 0.5 + t * 6] : [sx + 9.7, sz + 0.5 + t * 6];
    return { at, r: 0.8, anim: 'knead', face: [cx, cz], t: 5, do() { if (flock.length && (W.shorn = (W.shorn || 0) + 1) % 3 === 0) addHaul(n.v, 'wool', 1); } };
  },
  brickyard: (n, W, site) => yardWork(n, W, site, { pit: [[0, 3], [1, 3], [2, 3], [0, 4], [1, 4], [2, 4], [0, 5], [1, 5], [2, 5]], deep: (dz) => dz >= 4, slots: [[3, 1], [4, 1], [5, 1], [6, 1]],
    wet: () => 53, kiln: [7, 4], make: null, made: ['brick', 2] }),
  pottery: (n, W, site) => yardWork(n, W, site, { pit: [[0, 3], [1, 3], [0, 4], [1, 4]], deep: (dz) => dz >= 4, slots: [[0, 1], [1, 1], [2, 1], [4, 1], [5, 1]],
    wet: (k) => (k % 2 ? B2.amphoraBlock : B2.clayPotBlock) ?? 53, kiln: [6, 4], make: [3, 3], made: ['lamp', 1] }),
  forge: (n, W, site) => cycleWork(n, W, site, [
    { cell: [2, 3], face: [2, 4], anim: 'pull', t: 4, do: (x, z) => lightKiln(W, site[0] + 2, site[2], site[1] + 4, 20) },
    { cell: [2, 1], face: [2, 2], anim: 'hammer', t: 7 },
    { cell: [3, 3], face: [3, 4], anim: 'reach', t: 2.5, do: () => { if ((W.made = (W.made || 0) + 1) % 4 === 0) addHaul(n.v, 'bronzeIngot', 1); } },
  ]),
  bakery: (n, W, site) => cycleWork(n, W, site, [
    { cell: [2, 1], face: [2, 2], anim: 'knead', t: 7 },
    { cell: [2, 3], face: [2, 4], anim: 'reach', t: 3, do: () => { if ((W.made = (W.made || 0) + 1) % 3 === 0) addHaul(n.v, 'bread', 1); } },
    { cell: [3, 3], face: [3, 4], anim: 'reach', t: 2 },
  ]),
  scriptorium: (n, W, site) => cycleWork(n, W, site, [
    { cell: [2, 1], face: [2, 2], anim: 'knead', t: 8 },                                                     // writing at the desk
    { cell: [2, 3], face: [2, 4], anim: 'reach', t: 3, do: () => { if ((W.made = (W.made || 0) + 1) % 3 === 0) addHaul(n.v, landAt(site[0] / KM, site[1] / KM) === 'asia' ? 'bambooBook' : 'papyrusScroll', 1); } },
    { cell: [3, 1], face: [3, 2], anim: 'knead', t: 6 },
  ]),
  stoa: (n, W, site) => cycleWork(n, W, site, [
    { cell: [1, 1], face: [8, 1], anim: 'reach', t: 4 },                                                     // walking up and down, thinking
    { cell: [7, 1], face: [0, 1], anim: 'reach', t: 4, do: () => { if ((W.made = (W.made || 0) + 1) % 4 === 0) addHaul(n.v, 'parchmentScroll', 1); } },
    { cell: [4, 1], face: [4, 2], anim: 'knead', t: 7 },
  ]),
  mint: (n, W, site) => cycleWork(n, W, site, [
    { cell: [1, 2], face: [1, 3], anim: 'pull', t: 4, do: () => lightKiln(W, site[0] + 1, site[2], site[1] + 3, 15) },   // melting the metal
    { cell: [2, 1], face: [2, 2], anim: 'hammer', t: 6 },                                                    // striking the coins
    { cell: [3, 2], face: [3, 3], anim: 'reach', t: 3 },                                                     // into the strongbox
  ]),
  drawingOffice: (n, W, site) => cycleWork(n, W, site, [
    { cell: [2, 1], face: [2, 2], anim: 'knead', t: 8 },                                                     // drawing a plan
    { cell: [4, 3], face: [4, 4], anim: 'reach', t: 4, do: () => { if ((W.made = (W.made || 0) + 1) % 3 === 0) addHaul(n.v, 'stoneBricks', 1); } },   // checking the stone
    { cell: [3, 1], face: [3, 2], anim: 'knead', t: 6 },
  ]),
  weavingShed(n, W, [sx, sz, g]) {
    const slots = [[4, 1], [4, 2], [4, 3]], cloth = [203, B2.saffronClothBlock, B2.indigoClothBlock, B2.malachiteClothBlock].filter((b) => b !== undefined);
    W.step = ((W.step ?? -1) + 1) % 3;
    if (W.step === 0) return { at: [sx + 2.5, sz + 1.2], r: 0.6, anim: 'weave', face: [sx + 2.5, sz + 2.5], t: 9 };
    if (W.step === 1) return { at: [sx + 1.5, sz + 3.3], r: 0.6, anim: 'reach', face: [sx + 1.5, sz + 4.5], t: 3 };   // dyeing
    const top = (dx, dz) => { const y = soilY(sx + dx, sz + dz); return cloth.includes(world.get(sx + dx, y - 1, sz + dz)) ? y - 1 : y; };
    const free = slots.find(([dx, dz]) => freeCell(world.get(sx + dx, top(dx, dz), sz + dz))), full = slots.find(([dx, dz]) => cloth.includes(world.get(sx + dx, top(dx, dz), sz + dz)));
    if (!free && !full) return { at: [sx + 2.5, sz + 1.2], r: 0.6, anim: 'weave', face: [sx + 2.5, sz + 2.5], t: 9 };
    const [dx, dz] = free || full;
    return { at: [sx + dx - 0.6, sz + dz + 0.5], r: 0.6, anim: 'reach', face: [sx + dx + 0.5, sz + dz + 0.5], t: 2, do() {
      const x = sx + dx, z = sz + dz, y = top(dx, dz), b = world.get(x, y, z);
      if (free && freeCell(b)) npcPlace(n, x, y, z, cloth[(W.made = (W.made || 0) + 1) % cloth.length]);
      else if (cloth.includes(b)) { npcBreak(n, x, y, z); addHaul(n.v, BLOCKS[b].drop || 'redCloth', 1); }
    } };
  },
};
/// Fells one tree of a wood: its own trunk and branches, and the leaves nearer it than any other tree (mine(x, z)).
function fellOne(n, x, y, z, mine) {
  const log = world.get(x, y, z), leaf = LOG_LEAVES[log], logs = [], seen = new Set(), q = [[x, y, z]];
  while (q.length && logs.length < 60) {
    const [cx, cy, cz] = q.pop(), k = cx + ',' + cy + ',' + cz;
    if (seen.has(k)) continue;
    seen.add(k);
    if (world.get(cx, cy, cz) !== log || cy < y || Math.hypot(cx - x, cz - z) > 4 || !mine(cx, cz)) continue;
    logs.push([cx, cy, cz]);
    for (let dy = 0; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (dx || dy || dz) q.push([cx + dx, cy + dy, cz + dz]);
  }
  const top = Math.max(...logs.map((p) => p[1]));
  for (let cy = y + 1; cy <= top + 4; cy++) for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) if (world.get(x + dx, cy, z + dz) === leaf && mine(x + dx, z + dz)) setBlock(x + dx, cy, z + dz, 0);
  for (const [cx, cy, cz] of logs) setBlock(cx, cy, cz, 0);
  addHaul(n.v, BLOCKS[log].drop || 'oakLog', Math.min(8, logs.length));
  decayLeavesNear(x, y, z, 6);
  if (Math.hypot(x - P.x, z - P.z) < 30) { sound.play('chop'); message(`${n.v.name} cut down a tree and planted a sapling in its place.`); }
}
/// A woodlot sapling takes most of a day to become a tree worth cutting.
function woodSapling(x, y, z) {
  if (!GROW.some((q) => q[0] === x && q[1] === y && q[2] === z)) GROW.push([x, y, z, 'sapling', G.clock + 480 + Math.random() * 240, 'oak']);
}
/// Bricks and pots: dig clay, (shape it), lay it out to dry, fire it in the kiln.
function yardWork(n, W, [sx, sz, g], c) {
  W.slots ??= {};
  for (const [k, [dx, dz]] of c.slots.entries()) {
    const placed = W.slots[k];
    if (!Array.isArray(placed)) { delete W.slots[k]; continue; }
    const [t0, y] = placed, x = sx + dx, z = sz + dz;
    if (world.get(x, y, z) !== c.wet(k)) { delete W.slots[k]; continue; }
    if (G.clock - t0 > 90) return { at: [x + 0.5, z - 0.6], r: 0.6, anim: 'reach', face: [x + 0.5, z + 0.5], t: 2, do() {
      if (world.get(x, y, z) !== c.wet(k)) return;
      npcBreak(n, x, y, z); delete W.slots[k];
      n.act = { at: [sx + c.kiln[0] - 0.6, sz + c.kiln[1] + 0.5], r: 0.7, anim: 'reach', face: [sx + c.kiln[0] + 0.5, sz + c.kiln[1] + 0.5], t: 3, do() { lightKiln(W, sx + c.kiln[0], g, sz + c.kiln[1]); addHaul(n.v, ...c.made); } };
    } };
  }
  if ((W.clay || 0) > 0) for (const [k, [dx, dz]] of c.slots.entries()) {
    const x = sx + dx, z = sz + dz, y = soilY(x, z);
    if (W.slots[k] || !freeCell(world.get(x, y, z)) || Math.abs(y - g) > 1) continue;
    const lay = { at: [x + 0.5, z - 0.6], r: 0.6, anim: 'reach', face: [x + 0.5, z + 0.5], t: 2, do() { if (npcPlace(n, x, y, z, c.wet(k))) { W.slots[k] = [G.clock, y]; W.clay--; scheduleSave(); } } };
    if (!c.make) return lay;
    return { at: [sx + c.make[0] + 0.5, sz + c.make[1] - 0.6], r: 0.6, anim: 'knead', face: [sx + c.make[0] + 0.5, sz + c.make[1] + 0.5], t: 6, then: lay };
  }
  // Clay from the pit: the top layer first, then a second layer at the back, so there's a step out.
  for (const L of [1, 2]) for (const [dx, dz] of c.pit) {
    if (L === 2 && !c.deep(dz)) continue;
    const x = sx + dx, z = sz + dz, y = g - L, b = world.get(x, y, z);
    if (!b || !IS_SOLID[b] || nearWater(x, y, z)) continue;
    return { at: [x + 0.5, z + 0.5], r: 0.55, anim: 'dig', face: [x + 0.5, z + 1.5], t: 2.5, do() { if (IS_SOLID[world.get(x, y, z)] && !nearWater(x, y, z)) { npcBreak(n, x, y, z); W.clay = (W.clay || 0) + 2; } } };
  }
  const [dx, dz] = c.pit[c.pit.length - 1];
  return { at: [sx + dx + 0.5, sz + dz + 0.5], r: 0.8, anim: 'dig', t: 4, do() { W.clay = (W.clay || 0) + 1; } };   // (digging the pit's floor)
}
/// Round the stations of a workshop, one after another.
function cycleWork(n, W, [sx, sz], steps) {
  W.step = ((W.step ?? -1) + 1) % steps.length;
  const s = steps[W.step];
  return { at: [sx + s.cell[0] + 0.5, sz + s.cell[1] + 0.5], r: 0.6, anim: s.anim, face: [sx + s.face[0] + 0.5, sz + s.face[1] + 0.5], t: s.t, do: s.do };
}
/// A workplace has just been finished: it becomes the villager's place of work.
function workBuilt(n, v, B) {
  v.work = { type: B.type, role: v.role, site: B.site };
  const [fx, fz] = workFront(v.work);
  v.spot = [fx, fz, B.site[2], 0];
  if (n.propMesh) { entityGroup.remove(n.propMesh); n.propMesh = null; }
  if (B.type === 'forge') v.station = [B.site[0] + 2, B.site[2], B.site[1] + 4];
  if (B.type === 'bakery') v.station = [B.site[0] + 2, B.site[2], B.site[1] + 4];
  if (B.type === 'weavingShed') v.station = [B.site[0] + 2, B.site[2], B.site[1] + 2];
  if (B.type === 'woodlot') for (const [dx, dz] of WOOD_SPOTS) if (world.get(B.site[0] + dx, B.site[2], B.site[1] + dz) === 164) woodSapling(B.site[0] + dx, B.site[2], B.site[1] + dz);
  scheduleSave();
}
/// One moment of a villager at their workplace. True if it posed them itself; false to let them walk.
function workStep(n, dt) {
  const v = n.v, W = v.work, job = WORKS[W.type];
  if (!job) return false;
  if (W.fire && G.clock > W.fire[3]) { const [x, y, z] = W.fire; if (world.get(x, y, z) === 60) setBlock(x, y, z, 59); W.fire = null; }
  const h = (G.clock % 1440) / 60;
  if (h < 6.5 || h >= 19.5) {
    // Evening: home to bed, or to the workplace's doorstep if they haven't a house yet.
    n.act = null;
    const [hx, hz] = v.houseAt ? [v.houseAt[0] + 2.5, v.houseAt[1] - 1] : workFront(W);
    return !workWalk(n, hx, hz, 1.5, dt);
  }
  if (Math.hypot(n.x - P.x, n.z - P.z) > 70) return false;   // (they only change the world where it's loaded)
  if (!hasTool(v)) { n.act = null; const [fx, fz] = workFront(W); if (workWalk(n, fx, fz, 1.5, dt)) workPose(n, 'reach', W.site[0] + BUILDINGS[W.type].w / 2, W.site[1] + 1); return true; }   // (no tool: they can only wait)
  if (!n.act) { try { n.act = job(n, W, W.site); } catch (err) { console.warn('work', err); n.act = { at: workFront(W), anim: 'reach', t: 5 }; } }
  const a = n.act;
  if (!workWalk(n, a.at[0], a.at[1], a.r ?? 0.9, dt)) {
    a.walk = (a.walk || 0) + dt;
    const d = Math.hypot(n.x - a.at[0], n.z - a.at[1]);
    if (a.walk > 25) { n.x = a.at[0]; n.z = a.at[1]; n.y = soilY(Math.floor(n.x), Math.floor(n.z)); n.wpath = null; }   // (they find a way: over, under or round)
    else if (!(a.walk > 10 && d < 4)) return true;   // (after a while, near enough is near enough)
  }
  workPose(n, a.anim, ...(a.face || []));
  if ((a.t -= dt) > 0) return true;
  n.act = a.then || null;
  try { a.do?.(); } catch (err) { console.warn('work', err); }
  return true;
}
// ---------- walls, a fort, the capital, and roads (December 19, evening) ----------
// More for the villagers to build: a fort, a wooden palisade right round the village, a market, a granary, and the
// village's capital in the style of a great city (a Greek temple, a Roman basilica with a dome, an Egyptian temple
// with its pylon gate, a Maya pyramid, a Chinese palace), or one of your own designs from the building designer
// (H then B). And roads: every building gets a dirt path to the square round the camp fire, joining the paths already
// there, laid a block at a time.
Object.assign(BUILDINGS, {
  fort: { name: 'a fort', w: 15, d: 15, say: 'A stone fort with four towers and battlements, and a gate. The safest place for miles!' },
  palisade: { name: 'walls round the village', w: 1, d: 1, big: true, say: 'A wall of sharpened logs right round the village, with a gate on every side. That will take a lot of trees!' },
  capital: { name: 'the capital', w: 13, d: 13, say: 'The finest building of all, the heart of our village.' },
  market: { name: 'a market', w: 9, d: 7, say: 'A market with stalls and coloured awnings, for buying and selling.' },
  granary: { name: 'a granary', w: 5, d: 5, say: 'A granary of mud brick with a thatched roof, to keep the grain safe from rain and mice.' },
});
const CAPITAL_STYLES = {
  greek: 'a Greek temple of marble, with columns all round, like the Parthenon in Athens',
  roman: 'a Roman basilica of brick, with a columned porch and a great dome, like the Pantheon in Rome',
  egyptian: 'an Egyptian temple of sandstone, with a pylon gateway and a hall of columns, like Karnak',
  maya: 'a Maya pyramid of limestone, with a temple on top, like the ones at Tikal and Chichén Itzá',
  chinese: 'a Chinese palace hall of red lacquered pillars under a golden roof, like the Forbidden City',
};
/// The capital's style that suits the land the village is in.
function homeStyle(x, z) { const l = landAt(x / KM, z / KM); return l === 'egypt' ? 'egyptian' : l === 'yucatan' ? 'maya' : l === 'asia' ? 'chinese' : 'greek'; }
/// A building's name and size: one of BUILDINGS, or one of your designs.
const bdef = (b) => b?.def || BUILDINGS[b?.type] || { name: 'a building', w: 6, d: 6 };
Object.assign(WORK_PLANS, {
  fort(P2) {
    const S = B2.stoneBricks ?? 55, ring = (dx, dz) => dx === 0 || dz === 0 || dx === 14 || dz === 14;
    const tower = (dx, dz) => (dx < 3 || dx > 11) && (dz < 3 || dz > 11);
    for (let y = 0; y < 4; y++) for (let dz = 0; dz < 15; dz++) for (let dx = 0; dx < 15; dx++) {
      if (!ring(dx, dz) || (dz === 0 && dx >= 6 && dx <= 8 && y < 3)) continue;   // (the gate)
      P2(dx, y, dz, S);
    }
    for (let dz = 0; dz < 15; dz++) for (let dx = 0; dx < 15; dx++) if (ring(dx, dz) && !tower(dx, dz) && (dx + dz) % 2 === 0) P2(dx, 4, dz, S);   // battlements
    for (const [ox, oz] of [[0, 0], [12, 0], [0, 12], [12, 12]]) {
      for (let y = 0; y < 7; y++) for (let dz = 0; dz < 3; dz++) for (let dx = 0; dx < 3; dx++) if (dx !== 1 || dz !== 1) P2(ox + dx, y, oz + dz, S);
      for (const [dx, dz] of [[0, 0], [2, 0], [0, 2], [2, 2]]) P2(ox + dx, 7, oz + dz, S);
      P2(ox + 1, 7, oz + 1, 56);
    }
    for (let y = 0; y < 5; y++) P2(7, y, 8, 34);   // the flagpole, and its flag
    P2(8, 4, 8, 98); P2(9, 4, 8, 98); P2(8, 3, 8, 98); P2(9, 3, 8, 98);
  },
  market(P2) {
    const awnings = [98, 203, B2.saffronClothBlock ?? 98, B2.indigoClothBlock ?? 203, B2.malachiteClothBlock ?? 98, 98];
    let k = 0;
    for (const z0 of [0, 4]) for (const x0 of [0, 3, 6]) {
      for (const [dx, dz] of [[0, 0], [2, 0], [0, 2], [2, 2]]) { P2(x0 + dx, 0, z0 + dz, 34); P2(x0 + dx, 1, z0 + dz, 34); }
      for (let dz = 0; dz < 3; dz++) for (let dx = 0; dx < 3; dx++) P2(x0 + dx, 2, z0 + dz, awnings[k % awnings.length]);
      P2(x0 + 1, 0, z0 + (z0 ? 2 : 0), B2.table ?? 23);
      k++;
    }
  },
  granary(P2) {
    for (let y = 0; y < 4; y++) for (let dz = 0; dz < 5; dz++) for (let dx = 0; dx < 5; dx++) {
      if (!(dx === 0 || dz === 0 || dx === 4 || dz === 4) || ((dx === 0 || dx === 4) && (dz === 0 || dz === 4))) continue;
      if (dz === 0 && dx === 2 && y < 2) continue;
      P2(dx, y, dz, 53);
    }
    for (let dz = 0; dz < 5; dz++) for (let dx = 0; dx < 5; dx++) if (!((dx === 0 || dx === 4) && (dz === 0 || dz === 4))) P2(dx, 4, dz, B2.thatch ?? 23);
    for (let dz = 1; dz < 4; dz++) for (let dx = 1; dx < 4; dx++) P2(dx, 5, dz, B2.thatch ?? 23);
    P2(2, 6, 2, B2.thatch ?? 23);
    P2(1, 0, 3, B2.hayBale ?? 216); P2(3, 0, 3, B2.hayBale ?? 216);
  },
});
/// The capital, in one of the five styles. Footprint 13 × 13, front at dz 0.
function capitalPlan(P2, style) {
  const ringOf = (lo, hi, f) => { for (let dz = lo; dz <= hi; dz++) for (let dx = lo; dx <= hi; dx++) if (dx === lo || dz === lo || dx === hi || dz === hi) f(dx, dz); };
  if (style === 'maya') {
    const L = 52;
    for (let k = 0; k < 6; k++) ringOf(k, 12 - k, (dx, dz) => P2(dx, k, dz, L));   // six steps, each a block high: you can climb it
    ringOf(5, 7, (dx, dz) => { if (!(dz === 5 && dx === 6)) { P2(dx, 6, dz, B2.redMarble ?? 41); P2(dx, 7, dz, B2.redMarble ?? 41); } });
    for (let dz = 5; dz <= 7; dz++) for (let dx = 5; dx <= 7; dx++) P2(dx, 8, dz, L);
    for (const dx of [5, 6, 7]) { P2(dx, 9, 6, L); if (dx === 6) P2(dx, 10, 6, L); }   // the roof comb
    P2(6, 6, 7, 56);
    return;
  }
  if (style === 'egyptian') {
    const S = 21;
    for (let y = 0; y < 5; y++) for (let dz = 3; dz <= 12; dz++) for (let dx = 1; dx <= 11; dx++) if ((dx === 1 || dx === 11 || dz === 12 || dz === 3) && !(dz === 3 && dx >= 5 && dx <= 7 && y < 4)) P2(dx, y, dz, S);
    for (const ox of [0, 8]) for (let y = 0; y < 8; y++) for (let dz = 0; dz <= 2; dz++) for (let dx = 0; dx <= 4; dx++) {
      const inset = y >= 6 ? 1 : 0;   // the pylon towers lean in at the top
      if (dx < inset || dx > 4 - inset) continue;
      if (dx > inset && dx < 4 - inset && dz === 1) continue;
      P2(ox + dx, y, dz, y === 5 && dz === 0 ? (B2.blueTile ?? 43) : S);
    }
    for (let y = 4; y < 6; y++) for (let dx = 5; dx <= 7; dx++) P2(dx, y, 1, S);   // over the gate
    for (const [dx, dz] of [[4, 6], [8, 6], [4, 9], [8, 9]]) for (let y = 0; y < 5; y++) P2(dx, y, dz, S);
    for (let dz = 3; dz <= 12; dz++) for (let dx = 1; dx <= 11; dx++) P2(dx, 5, dz, S);
    P2(6, 0, 10, B2.goldBlock ?? 45); P2(6, 1, 10, B2.goldBlock ?? 45);
    return;
  }
  if (style === 'chinese') {
    const R = B2.redLacquer ?? 92, Y = B2.yellowRoof ?? 90;
    for (let dz = 0; dz <= 12; dz++) for (let dx = 0; dx <= 12; dx++) P2(dx, 0, dz, B2.granite ?? 61);
    ringOf(1, 11, (dx, dz) => { if (dx % 2 === 1 && dz % 2 === 1) for (let y = 1; y <= 4; y++) P2(dx, y, dz, R); });
    ringOf(3, 9, (dx, dz) => { for (let y = 1; y <= 4; y++) if (!(dz === 3 && (dx === 5 || dx === 6 || dx === 7) && y < 4)) P2(dx, y, dz, R); });
    for (let k = 0; k < 6; k++) ringOf(k, 12 - k, (dx, dz) => P2(dx, 5 + k, dz, Y));
    for (const [dx, dz] of [[0, 0], [12, 0], [0, 12], [12, 12]]) P2(dx, 6, dz, Y);   // upturned eaves
    P2(6, 11, 6, B2.goldBlock ?? 45);
    return;
  }
  if (style === 'roman') {
    const Br = 41, M = 42, Lm = 52;
    for (let y = 0; y < 6; y++) for (let dz = 3; dz <= 11; dz++) for (let dx = 1; dx <= 11; dx++) if ((dx === 1 || dx === 11 || dz === 3 || dz === 11) && !(dz === 3 && dx >= 5 && dx <= 7 && y < 4)) P2(dx, y, dz, Br);
    for (const dx of [1, 3, 5, 7, 9, 11]) for (let y = 0; y < 5; y++) P2(dx, y, 0, B2.column ?? 44);   // the porch
    for (let dz = 0; dz <= 2; dz++) for (let dx = 0; dx <= 12; dx++) P2(dx, 5, dz, M);
    for (let dx = 1; dx <= 11; dx++) P2(dx, 6, 0, M);
    // The dome, with the open eye at the top (the oculus).
    for (let k = 0; k <= 4; k++) {
      const r = Math.sqrt(Math.max(0, 25 - (k * 1.2) ** 2));
      for (let dz = 3; dz <= 11; dz++) for (let dx = 1; dx <= 11; dx++) {
        const d = Math.hypot(dx - 6, dz - 7);
        if (k === 0) P2(dx, 6, dz, d > 4.6 ? Br : Lm);   // the flat roof, and the foot of the dome
        else if (d <= r + 0.3 && d > r - 1.1 && d > 0.9) P2(dx, 6 + k, dz, Lm);
      }
    }
    return;
  }
  // Greek: a marble temple standing on its platform, columns all round, the room for the statue in the middle.
  const M = 42, C = B2.column ?? 44, T = B2.clayTiles ?? 215;
  for (let dz = 0; dz <= 12; dz++) for (let dx = 0; dx <= 12; dx++) P2(dx, 0, dz, M);
  ringOf(1, 11, (dx, dz) => { if (dx % 2 === 1 && dz % 2 === 1) for (let y = 1; y <= 4; y++) P2(dx, y, dz, C); });
  ringOf(3, 9, (dx, dz) => { for (let y = 1; y <= 4; y++) if (!(dz === 3 && dx === 6 && y < 3)) P2(dx, y, dz, M); });
  P2(6, 1, 7, B2.goldBlock ?? 45); P2(6, 2, 7, B2.goldBlock ?? 45);
  for (let dz = 1; dz <= 11; dz++) for (let dx = 1; dx <= 11; dx++) P2(dx, 5, dz, M);
  for (let k = 0; k < 6; k++) for (let dz = 1; dz <= 11; dz++) for (let dx = 1 + k; dx <= 11 - k; dx++) {
    if (dz === 1 || dz === 11) P2(dx, 6 + k, dz, dx === 1 + k || dx === 11 - k ? T : M);   // the pediments at each end
    else if (dx === 1 + k || dx === 11 - k) P2(dx, 6 + k, dz, T);
  }
}
/// The village's wall of logs: a ring right round everything, with a gate at each side and wherever a road goes out.
function palisadePlan(cx, cz) {
  let R = 18;
  for (const v of G.villagers) for (const s of [v.houseAt, v.work?.site]) if (s) R = Math.max(R, Math.hypot(s[0] - cx, s[1] - cz) + 8);
  for (const [sx, sz, w, d] of G.builtSites || []) R = Math.max(R, Math.hypot(sx + w / 2 - cx, sz + d / 2 - cz) + Math.max(w, d) / 2 + 4);
  R = Math.min(48, Math.round(R));
  const plan = [], seen = new Set();
  for (let a = 0; a < Math.PI * 2; a += 0.4 / R) {
    const x = Math.round(cx + Math.cos(a) * R), z = Math.round(cz + Math.sin(a) * R), k = x + ',' + z;
    if (seen.has(k)) continue;
    seen.add(k);
    const gate = [0, Math.PI / 2, Math.PI, Math.PI * 1.5, Math.PI * 2].some((g) => Math.abs(a - g) * R < 2.2);
    const road = PATHS.has(k) || PATHS.has((x + 1) + ',' + z) || PATHS.has(x + ',' + (z + 1));
    const y = soilY(x, z);
    if (!y || y <= WL || world.hasWater(x, z) || inACity(x, z)) continue;
    if (gate || road) continue;
    const post = [0, Math.PI / 2, Math.PI, Math.PI * 1.5, Math.PI * 2].some((g) => { const d = Math.abs(a - g) * R; return d >= 2.2 && d < 3.2; });
    for (let k2 = 0; k2 < (post ? 4 : 3); k2++) plan.push([x, y + k2, z, B2.spruceLog ?? 11]);
    if (post) plan.push([x, y + 4, z, 56]);
  }
  return { plan, R };
}
/// Building one of your own designs (from the building designer), as it is, facing the camp.
function designPlan(P2, d) {
  const r = rotated(d, 0);
  for (let y = 0; y < r.h; y++) for (let dz = 0; dz < r.d; dz++) for (let dx = 0; dx < r.w; dx++) { const b = r.at(dx, y, dz); if (b && !IS_WATER[b]) P2(dx, y, dz, b); }
}

// Roads: dirt paths from every building's door to the square round the camp fire, joining the paths already there.
const PATHS = new Set(), LAID = new Set();   // 'x,z' of every path square planned; of those laid (saved as G.paths)
const PATH_QUEUE = [];                  // still to lay
const PATHABLE = (b) => b === 1 || b === 2 || b === 26 || b === 4 || /^(Coarse Dirt|Podzol|Mountain Soil|Red Sand|Snowy Grass)$/.test(BLOCKS[b]?.name || '');
/// The square round the fire, and a road from (fx, fz) to it, or to the nearest road already there.
function planRoad(fx, fz) {
  const [cx, cz] = G.camp.spawn, size = 170, ox = Math.round(cx) - size / 2, oz = Math.round(cz) - size / 2;
  const inside = (x, z) => x >= ox && z >= oz && x < ox + size && z < oz + size;
  if (!inside(fx, fz)) return 0;
  // The square: a ring of path round the fire.
  if (!G.plaza) {
    for (let dz = -5; dz <= 5; dz++) for (let dx = -5; dx <= 5; dx++) { const d = Math.hypot(dx, dz); if (d >= 2.5 && d <= 4.6) layLater(Math.round(cx) + dx, Math.round(cz) + dz); }
    G.plaza = true;
  }
  const blocked = [];
  for (const v of G.villagers) {
    if (v.houseAt) blocked.push([v.houseAt[0], v.houseAt[1], 6, 5]);
    if (v.work?.site) blocked.push([v.work.site[0], v.work.site[1], BUILDINGS[v.work.type]?.w || 6, BUILDINGS[v.work.type]?.d || 6]);
  }
  for (const b of G.builtSites || []) blocked.push(b);
  const wall = (x, z) => blocked.some(([sx, sz, w, d]) => x >= sx && z >= sz && x < sx + w && z < sz + d);
  // Cheapest way over the ground: level and old road are easy, a step up or down costs more; no climbing over 1.
  const N = size * size, cost = new Float32Array(N).fill(1e9), from = new Int32Array(N).fill(-1), ht = new Int16Array(N);
  const id = (x, z) => (z - oz) * size + (x - ox);
  const heap = [[0, fx, fz]];
  cost[id(fx, fz)] = 0; ht[id(fx, fz)] = soilY(fx, fz);
  let end = -1;
  const pop = () => { let bi = 0; for (let i = 1; i < heap.length; i++) if (heap[i][0] < heap[bi][0]) bi = i; const t = heap[bi]; heap[bi] = heap[heap.length - 1]; heap.pop(); return t; };
  let steps = 0;
  while (heap.length && steps++ < 12000) {
    const [c, x, z] = pop(), i = id(x, z);
    if (c > cost[i]) continue;
    if ((PATHS.has(x + ',' + z) && c > 0) || Math.hypot(x - cx, z - cz) < 4.7) { end = i; break; }
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, nz = z + dz;
      if (!inside(nx, nz)) continue;
      const j = id(nx, nz), y = soilY(nx, nz);
      if (!y || y <= WL || world.hasWater(nx, nz) || wall(nx, nz) || Math.abs(y - ht[i]) > 1) continue;
      const top = world.get(nx, y - 1, nz), above = world.get(nx, y, nz);
      if (above && !IS_CROSS[above]) continue;   // (something standing there)
      const nc = c + (PATHS.has(nx + ',' + nz) ? 0.3 : 1) + Math.abs(y - ht[i]) * 1.5 + (PATHABLE(top) || top === 173 ? 0 : 2);
      if (nc < cost[j]) { cost[j] = nc; from[j] = i; ht[j] = y; heap.push([nc, nx, nz]); }
    }
  }
  if (end < 0) return 0;
  const cells = [];
  for (let i = end; i >= 0; i = from[i]) cells.push([ox + (i % size), oz + Math.floor(i / size)]);
  // Two blocks wide, like a road.
  for (let k = 0; k < cells.length; k++) {
    const [x, z] = cells[k], [px, pz] = cells[Math.min(cells.length - 1, k + 1)];
    layLater(x, z);
    if (px !== x) layLater(x, z + 1); else layLater(x + 1, z);
  }
  return cells.length;
}
function layLater(x, z) { const k = x + ',' + z; if (PATHS.has(k)) return; PATHS.add(k); PATH_QUEUE.push([x, z]); }
let pathT = 0;
/// A few path squares laid each second, while you're near enough to see it happen.
function layPaths(dt) {
  if (!PATH_QUEUE.length || !G.camp || Math.hypot(P.x - G.camp.spawn[0], P.z - G.camp.spawn[1]) > 160) return;
  if ((pathT += dt) < 0.25) return;
  pathT = 0;
  for (let n = 0; n < 2 && PATH_QUEUE.length; n++) {
    const [x, z] = PATH_QUEUE.shift(), y = soilY(x, z);
    if (!y) { PATH_QUEUE.push([x, z]); return; }   // (not in memory yet)
    const top = world.get(x, y - 1, z), above = world.get(x, y, z);
    if (!PATHABLE(top)) continue;
    if (above && IS_CROSS[above] && !IS_WATERY[above]) setBlock(x, y, z, 0);
    setBlock(x, y - 1, z, 173);
    LAID.add(x + ',' + z);
  }
  G.paths = [...LAID];
  if (!PATH_QUEUE.length) scheduleSave();
}
/// Roads for everything already built (once, for villages from before roads), and for each new building.
function roadsForAll() {
  const fronts = [];
  for (const v of G.villagers) {
    if (v.houseAt) fronts.push([v.houseAt[0] + 2, v.houseAt[1] - 1]);
    if (v.work?.site) fronts.push([v.work.site[0] + Math.floor((BUILDINGS[v.work.type]?.w || 6) / 2), v.work.site[1] - 1]);
  }
  for (const [sx, sz, w] of G.builtSites || []) fronts.push([sx + Math.floor(w / 2), sz - 1]);
  for (const [x, z] of fronts) planRoad(x, z);
}
/// The quarry pit a builder digs when there's no bare rock: 2 × 2, at most 5 deep, then they start another.
const PITS = [];   // (the pits dug this session: their bottoms aren't bare rock to quarry)
function quarryPit(n, B) {
  const ok = (x, z) => { const y = soilY(x, z), b = world.get(x, y - 1, z); return b !== 51 && (canTill(b) || STONE_KINDS.has(b) || /sand|gravel|clay/i.test(BLOCKS[b]?.name || '')) && !IS_WATERY[world.get(x, y, z)]; };
  for (let pass = 0; pass < 2; pass++) {
    if (!B.pit) {
      const [cx, cz] = G.camp.spawn;
      for (let k = 0; k < 30 && !B.pit; k++) {
        const a = Math.random() * Math.PI * 2, r = 12 + Math.random() * 8, x = Math.floor(n.x + Math.cos(a) * r), z = Math.floor(n.z + Math.sin(a) * r);
        if (Math.hypot(x - cx, z - cz) < 9) continue;
        const [sx, sz] = B.site; if (x > sx - 3 && x < sx + bdef(B).w + 3 && z > sz - 4 && z < sz + bdef(B).d + 3) continue;
        if (PITS.some(([px, pz]) => Math.abs(px - x) < 4 && Math.abs(pz - z) < 4)) continue;
        if ([[0, 0], [1, 0], [0, 1], [1, 1]].every(([dx, dz]) => ok(x + dx, z + dz) && world.get(x + dx, soilY(x + dx, z + dz), z + dz) === 0)) { B.pit = [x, z, soilY(x, z)]; PITS.push(B.pit); if (PITS.length > 60) PITS.shift(); }
      }
      if (!B.pit) return null;
    }
    const [px, pz, top] = B.pit;
    let best = null;
    for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const y = soilY(px + dx, pz + dz) - 1; if (y >= top - 6 && (!best || y > best[1])) best = [px + dx, y, pz + dz]; }
    if (best && IS_SOLID[world.get(...best)]) return [...best, 'pit'];
    B.pit = null;   // that pit is as deep as it goes: dig another
  }
  return null;
}
/// The nearest block round someone that passes test(b, x, y, z), searched on the ground's surface.
function findNear(n, test, R) {
  let best = null, bd = 1e9;
  for (let k = 0; k < 90; k++) {
    const a = Math.random() * Math.PI * 2, r = 3 + Math.random() * R, x = Math.floor(n.x + Math.cos(a) * r), z = Math.floor(n.z + Math.sin(a) * r), g = soilY(x, z);
    for (let dy = -1; dy <= 3; dy++) { const y = g + dy - 1, b = world.get(x, y, z); if (b && test(b, x, y, z)) { const d = Math.hypot(x - n.x, z - n.z); if (d < bd) { bd = d; best = [x, y, z]; } break; } }
  }
  return best;
}
/// What a villager makes of what you type to them.
const BUILD_WORDS = [[/shelter|\bhut\b/i, 'shelter'], [/clearing/i, 'clearing'], [/capital|palace|town hall|forum|citadel|parliament/i, 'capital'], [/\bfort\b|fortress|castle|stronghold/i, 'fort'], [/palisade|\bwalls\b|village wall|city wall|wall (round|around)|stockade/i, 'palisade'], [/market|bazaar|stalls/i, 'market'], [/granary|grain store|storehouse/i, 'granary'], [/quarry|\bmine\b/i, 'quarry'], [/wood ?lot|\ba wood\b|grove|plantation|forest/i, 'woodlot'], [/sheep|\bpen\b|\bfold\b|paddock/i, 'pen'], [/brick ?yard/i, 'brickyard'], [/pottery|potter/i, 'pottery'], [/forge|smithy/i, 'forge'], [/bakery|bakehouse/i, 'bakery'], [/weav/i, 'weavingShed'], [/scriptorium|library|writing room/i, 'scriptorium'], [/\bstoa\b|academy|porch|colonnade/i, 'stoa'], [/architect|drawing office|office/i, 'drawingOffice'], [/\bmint\b|coin/i, 'mint'], [/barracks|training/i, 'barracks'], [/farm|field/i, 'farmstead'], [/big house|mansion|villa|two.?stor/i, 'bigHouse'], [/tower|lookout/i, 'tower'], [/well/i, 'well'], [/wall/i, 'wall'], [/farm|field/i, 'farm'], [/barn|stable|shed/i, 'barn'], [/temple|shrine|church/i, 'temple'], [/house|home|hut|cottage/i, 'house']];
function villagerHears(who, text) {
  const v = who.v, t = text.trim().toLowerCase();
  if (!t) return 'Yes?';
  if (/\b(clear|level|flatten)\b/.test(t) && !/\bfarm|house|tower|well|wall|barn|temple|shelter|quarry|pen\b/.test(t)) {
    if (v.build && v.build.i < v.build.plan.length) { v.queue = 'clearing'; return `I'm still building ${bdef(v.build).name}. I'll clear some ground next!`; }
    if (!startBuilding(v, 'clearing', [who.x, who.z])) return "There's nowhere near here I can clear: it's all water, cliffs, city or things you've built.";
    v.order = 'build'; who.task = null; scheduleSave();
    return BUILDINGS.clearing.say + ' Then anyone can build there.';
  }
  if (/\b(build|make|construct|put up|raise)\b/.test(t) || BUILD_WORDS.some(([re]) => re.test(t)) && /\b(a|an|the|some)\b/.test(t)) {
    const hit = BUILD_WORDS.find(([re]) => re.test(t));
    if (!hit) return `What shall I build? I know how to build ${Object.values(BUILDINGS).map((b) => b.name).join(', ').replace(/, ([^,]*)$/, ' or $1')}.`;
    if (v.build && v.build.i < v.build.plan.length) { v.queue = hit[1]; return `I'm still building ${bdef(v.build).name}. I'll build ${BUILDINGS[hit[1]].name} next, once it's done!`; }
    if (hit[1] === 'capital') {
      if (G.capital) return 'We have a capital already! There can only be one heart of the village.';
      if (G.villagers.some((u) => u.build?.type === 'capital')) return 'Someone is already building the capital!';
      const style = Object.keys(CAPITAL_STYLES).find((k) => t.includes(k.slice(0, 4))) || homeStyle(who.x, who.z);
      if (!startBuilding(v, 'capital', null, { style })) return "There's nowhere near the camp I can clear for that: it's all water, cliffs, city or things you've built.";
      v.order = 'build'; who.task = null; scheduleSave();
      const N = stillNeeds(v.build);
      return `The capital! I'll build ${CAPITAL_STYLES[style]}. It's big: about ${N.wood} wood and ${N.stone} stone, so it will take a while. You can give me some to help.`;
    }
    if (!startBuilding(v, hit[1])) return "There's nowhere near the camp I can clear for that: it's all water, cliffs, city or things you've built.";
    v.order = 'build'; who.task = null; scheduleSave();
    const N = stillNeeds(v.build);
    return `${BUILDINGS[hit[1]].say} I'll need about ${N.wood} wood and ${N.stone} stone, so first I'll go and gather some.`;
  }
  if (/follow|come (with|here)/.test(t)) { v.order = 'follow'; return ORDER_SAY.follow; }
  if (/\b(wait|stay|stop)\b/.test(t)) { v.order = 'stay'; v.hold = [who.x, who.z]; return ORDER_SAY.stay; }
  if (/\bwar\b|attack|conquer|invade|march|take over|army|battle/.test(t)) return v.role === 'soldier' ? marchToWar(who) : "I'm no soldier! Give someone the soldier's job, and they'll train for war.";
  if (/guard|protect|defend/.test(t)) { v.order = 'guard'; return ORDER_SAY.guard; }
  if (/harvest|crop/.test(t)) { v.order = 'farm'; return ORDER_SAY.farm; }
  if (/wood|chop|tree|log/.test(t)) { v.order = 'fell'; return ORDER_SAY.fell; }
  if (/work|job/.test(t)) { v.order = null; return ORDER_SAY.work; }
  if (/\b(hi|hello|hey|good (morning|evening|day))\b/.test(t)) return `Hello! It's good to see you.`;
  if (/name/.test(t)) return `My name is ${v.name}.`;
  if (/how are you|are you (ok|well|happy)/.test(t)) return v.homeBuilt ? 'Very well, thank you! I love my little house.' : "I'm well, thank you. I'll be happier with a roof over my head!";
  if (/thank/.test(t)) return "You're welcome!";
  return `Hmm? I don't quite understand. You can ask me to build ${Object.values(BUILDINGS).map((b) => b.name).join(', ').replace(/, ([^,]*)$/, ' or $1')}, or to follow you, wait, guard you, chop wood or harvest the crops.`;
}

// ---------- the story (December 13) ----------
// Your village was burned by the soldiers of the nearest empire, and its people taken (story.js has the words). This
// builds the ruins and the soldiers' camp in the world with setBlock (so they are kept like anything you build), puts
// the survivor, the captain, his soldiers and the captives there, and moves the story on a step at a time.
const LEAVES = new Set(Object.values(LOG_LEAVES));
const isTree = (b) => !!LOG_LEAVES[b] || LEAVES.has(b);
/// The top of the soil at (x, z): the first air above it, ignoring trees and plants.
function soilY(x, z) {
  for (let y = Math.min(H - 2, Math.floor(world.groundY(x, z)) + 1); y > 1; y--) {
    const b = world.get(x, y - 1, z);
    if (IS_SOLID[b] && !isTree(b)) return y;
  }
  return 0;
}
/// (test 42) Putting you on the ground. The game used to set you at world.groundY, which counts the top of a tree, a
/// bamboo cane or a cactus as ground, so you could start a world, wake up or arrive somewhere up in the treetops; and a
/// saved spot could be in the air or (after the ground changed in test 36) inside a hill.
const notGround = (b) => isTree(b) || COLUMN.has(b);
/// Can you stand at (x, y, z)? Room for your body, and real ground or a built floor under your feet (or water round you).
function canStand(x, y, z) {
  if (collides(x, y + 0.01, z)) return false;
  const fx = Math.floor(x), fz = Math.floor(z), b = world.get(fx, Math.floor(y - 0.05), fz);
  if (IS_WATER[world.get(fx, Math.floor(y + 0.2), fz)]) return true;
  return !!IS_SOLID[b] && !notGround(b) && y - Math.floor(y - 0.05) <= (BLOCKS[b].topY ?? 1) + 0.06;
}
/// The height to stand at in the column (x, z), nearest to `fromY`: down first (out of a tree, or down from the air onto
/// the floor below you), then up (out of a hill). Null if there's nowhere.
function standY(x, z, fromY) {
  const fx = Math.floor(x), fz = Math.floor(z), tops = [];
  for (let y = H - 2; y >= 1; y--) {
    const b = world.get(fx, y - 1, fz);
    if (IS_SOLID[b] && !notGround(b)) { const top = y - 1 + (BLOCKS[b].topY ?? 1); if (!collides(x, top + 0.01, z)) tops.push(top); }
  }
  const below = tops.find((t) => t <= fromY + 0.6), above = tops.filter((t) => t > fromY + 0.6).pop();
  // Inside a block (the ground rose round you): up to the nearest place above first, so you don't drop into a cave.
  return collides(x, fromY + 0.01, z) ? above ?? below ?? null : below ?? above ?? null;
}
/// Put you on the ground at (x, z), or as near it as there's dry ground to stand on. `fromY` keeps you on the floor you
/// were on (a saved spot, an upper storey you built); without it you go on the ground itself.
function setOnGround(x, z, fromY) {
  let y = fromY != null ? standY(x, z, fromY) : null;
  if (y == null) {
    const sp = groundSpot(x, z, 16);
    if (sp) { [x, z] = sp; y = sp[2]; } else { y = soilY(Math.floor(x), Math.floor(z)) || world.groundY(Math.floor(x), Math.floor(z)); }
  }
  P.x = x; P.z = z; P.y = y; P.vx = P.vy = P.vz = 0;
}
/// Somewhere a person can stand on the real ground near (x, z): on the soil, not on top of a tree's leaves (the
/// ordinary nearestLand counts a tree's crown as ground, which put the survivor up in the treetops), with room for
/// their head. [x, z, y] or null.
function groundSpot(x0, z0, reach = 12) {
  for (let r = 0; r <= reach; r++) for (let k = 0; k < Math.max(1, r * 8); k++) {
    const a = (k / Math.max(1, r * 8)) * Math.PI * 2, x = Math.floor(x0 + Math.cos(a) * r), z = Math.floor(z0 + Math.sin(a) * r);
    const y = soilY(x, z);
    if (y <= WL || world.hasWater(x, z)) continue;
    const free = (b) => b === 0 || (IS_CROSS[b] && !COLUMN.has(b));
    if (free(world.get(x, y, z)) && free(world.get(x, y + 1, z)) && !isTree(world.get(x, y, z))) return [x + 0.5, z + 0.5, y];
  }
  return null;
}
const storyGoal = () => G.story ? goalText(G.story) : '';
function refreshGoal() {
  const el = $('goalPill'), st = G.story;
  if (!el) return;
  el.hidden = !st || guestWorld || st.step >= STEPS.indexOf('done') && G.talked.has('_storyDoneSeen');
  if (st) el.innerHTML = `<span class="label">${st.step >= STEPS.indexOf('done') ? 'The end' : 'Your story'}</span>${storyGoal()}`;
}
/// Point the compass somewhere without the usual message.
function storyAim(name, x, z) { G.aim = { name, x: Math.round(x), z: Math.round(z), story: true }; compassLast = ''; }
/// A good flat, dry, treeless spot near (x, z) for something w × d: [x, z, y] or null.
function clearSpot(x0, z0, w, d, tries = 30, spread = 20) {
  for (let t = 0; t < tries; t++) {
    const a = t * 2.4, r = t === 0 ? 0 : 3 + (t / tries) * spread;
    const x = Math.floor(x0 + Math.cos(a) * r), z = Math.floor(z0 + Math.sin(a) * r);
    const y = soilY(x, z);
    if (y <= WL || world.hasWater(x, z)) continue;
    let ok = true;
    for (let dz = -1; dz <= d && ok; dz++) for (let dx = -1; dx <= w && ok; dx++) {
      const yy = soilY(x + dx, z + dz);
      if (Math.abs(yy - y) > 1 || world.hasWater(x + dx, z + dz)) ok = false;
      for (let k = 0; k < 6 && ok; k++) { const b = world.get(x + dx, yy + k, z + dz); if (b && (isTree(b) || (IS_SOLID[b] && !IS_CROSS[b]))) ok = false; }
      if (G.edits.has(world.idx(x + dx, yy, z + dz)) || G.edits.has(world.idx(x + dx, yy - 1, z + dz))) ok = false;
    }
    if (ok) return [x, z, y];
  }
  return null;
}
/// Every chunk within r blocks of (x, z) is in memory (so building there is cheap and lands on the real ground).
function chunksReady(x, z, r) {
  for (let cz = Math.floor((z - r) / CS); cz <= Math.floor((z + r) / CS); cz++) for (let cx = Math.floor((x - r) / CS); cx <= Math.floor((x + r) / CS); cx++) if (!world.has(cx, cz)) return false;
  return true;
}
/// Your burned village: the shells of five houses in charred planks and burnt beams on stone footings, floors of ash,
/// embers still glowing, and in the middle, stuck in the ground, the banner the soldiers left behind.
function buildRuins(st) {
  const [cx, cz] = st.at;
  let made = 0;
  const houses = [];
  for (let k = 0; k < 10 && made < 5; k++) {
    const a = (k / 10) * Math.PI * 2 + 0.3, r = 12 + (k % 3) * 4;
    if (st.fresh && Math.cos(a) > 0.7) continue;   // (leave the side your pen is on)
    const sp = clearSpot(cx + Math.cos(a) * r, cz + Math.sin(a) * r, 5, 4, 12, 6);
    if (!sp) continue;
    const [hx, hz, y] = sp;
    if (Math.hypot(hx + 2 - cx, hz + 2 - cz) < 7) continue;
    made++;
    houses.push([hx, hz, y]);
    for (let dz = 0; dz < 4; dz++) for (let dx = 0; dx < 5; dx++) {
      const x = hx + dx, z = hz + dz, edge = dx === 0 || dx === 4 || dz === 0 || dz === 3;
      if (IS_CROSS[world.get(x, y, z)]) setBlock(x, y, z, 0);
      if (!edge) { setBlock(x, y - 1, z, B2.ashes); continue; }
      const corner = (dx === 0 || dx === 4) && (dz === 0 || dz === 3);
      setBlock(x, y - 1, z, 22);   // the stone footing survives the fire
      const h = corner ? 2 + (((x * 7 + z * 3) & 3) === 0 ? 1 : 0) : (((x * 13 + z * 5 + k) % 5) < 2 ? 0 : ((x + z) % 3 === 0 ? 2 : 1));
      if (dz === 0 && dx === 2) continue;   // the doorway
      for (let yy = 0; yy < h; yy++) setBlock(x, y + yy, z, corner ? B2.charredLog : B2.charredPlanks);
    }
    setBlock(hx + 2, y, hz + 2, 58);   // embers, still smouldering
    if (made % 2) { setBlock(hx + 1, y, hz + 1, B2.charredLog); setBlock(hx + 3, y, hz + 1, B2.charredLog); }   // a fallen roof beam
  }
  // The banner they left: a post with the empire's cloth, by the door of the farthest house (where the clue is).
  const far = houses.sort((a, b) => Math.hypot(b[0] - cx, b[1] - cz) - Math.hypot(a[0] - cx, a[1] - cz))[0];
  const [bx, bz] = far ? [far[0] + 1, far[1] - 1] : world.nearestLand(Math.floor(cx + 9), Math.floor(cz - 9)), by = soilY(bx, bz);
  setBlock(bx, by, bz, 34); setBlock(bx, by + 1, bz, 34); setBlock(bx, by + 2, bz, EMPIRE_CLOTH[st.empire] || 98);
  st.banner = [bx, bz];
  st.ruinsBuilt = true;
}
const EMPIRE_CLOTH = { persepolis: 105, babylon: 99, forbiddenCity: 105, wei: 99, shu: 99, angkor: 105 };
/// The soldiers' camp: three tents, a fire, a fenced pen for the captives, and the empire's banner.
function buildSoldierCamp(st) {
  const sp = clearSpot(st.camp[0], st.camp[1], 12, 10, 40, 40) || [Math.floor(st.camp[0]), Math.floor(st.camp[1]), soilY(Math.floor(st.camp[0]), Math.floor(st.camp[1]))];
  const [x0, z0, y] = sp;
  st.camp = [x0 + 6, z0 + 5];
  const put = (x, z, dy, b) => { const yy = soilY(x, z) + dy; if (IS_CROSS[world.get(x, yy, z)]) setBlock(x, yy, z, 0); setBlock(x, yy, z, b); };
  for (const [tx, tz] of [[0, 0], [4, 0], [8, 0]]) {   // the tents: wool over a ridge, open at the ends
    for (let dz = 0; dz < 3; dz++) { put(x0 + tx, z0 + tz + dz, 0, B2.whiteWool); put(x0 + tx + 2, z0 + tz + dz, 0, B2.whiteWool); put(x0 + tx + 1, z0 + tz + dz, 1, B2.whiteWool); }
  }
  put(x0 + 5, z0 + 5, 0, 58);   // the fire
  // The pen: a ring of fence, 5 × 5.
  const px = x0 + 2, pz = z0 + 6;
  for (let dz = 0; dz < 5; dz++) for (let dx = 0; dx < 5; dx++) if (dx === 0 || dx === 4 || dz === 0 || dz === 4) put(px + dx, pz + dz, 0, 34);
  st.pen = [px + 2.5, pz + 2.5];
  put(x0 + 10, z0 + 6, 0, 34); put(x0 + 10, z0 + 6, 1, 34); put(x0 + 10, z0 + 6, 2, EMPIRE_CLOTH[st.empire] || 98);
  st.campBuilt = true;
}
/// Begin the story: in a new world your village is right where you start; in a world you've already been playing,
/// it stood over the hills, a little way from your camp.
function startStory(fresh) {
  if (G.story || guestWorld || !G.camp) return;
  const [hx, hz] = G.camp.spawn;
  let at = [hx, hz];
  if (!fresh) {
    let best = null;
    for (let k = 0; k < 16 && !best; k++) {
      const a = k * 2.39, r = 80 + (k % 4) * 15, x = Math.floor(hx + Math.cos(a) * r), z = Math.floor(hz + Math.sin(a) * r);
      const c = sampleAt(x, z);
      if (c.sea || c.city || c.e < 1 || c.e > 200 || world.hasWater(x, z)) continue;
      best = [x, z];
    }
    at = best || [hx + 90, hz];
  }
  // Who came: the soldiers of the nearest empire.
  let emp = null, ed = Infinity;
  for (const id of Object.keys(EMPIRES)) { const c = G.cities[id]; if (!c) continue; const d = Math.hypot(c.center[0] - at[0], c.center[1] - at[1]); if (d < ed) { ed = d; emp = id; } }
  if (!emp) return;
  const [empireName, soldiers, sign, captain, why] = EMPIRES[emp];
  const land = landAt(at[0] / KM, at[1] / KM) || 'mediterranean', names = VILLAGE_NAMES[land] || VILLAGE_NAMES.mediterranean;
  const village = names[Math.floor(Math.random() * names.length)];
  const folk = [...NEIGHBOURS].sort(() => Math.random() - 0.5).slice(0, 4);
  // The survivor hides a little way off; the camp is on the road towards the empire's city.
  const sa = Math.random() * Math.PI * 2, sx = at[0] + Math.cos(sa) * 55, sz = at[1] + Math.sin(sa) * 55;
  const c = G.cities[emp], dx = c.center[0] - at[0], dz = c.center[1] - at[1], dl = Math.hypot(dx, dz) || 1;
  const cd = Math.max(140, Math.min(320, dl - c.R - 80, dl * 0.4));
  G.story = { step: 0, fresh: !!fresh, village, empire: emp, empireName, soldiers, sign, captain, why, at, survivor: folk[0], survivorAt: [sx, sz],
    captives: folk.slice(1), freed: 0, camp: [at[0] + dx / dl * cd, at[1] + dz / dl * cd], built: 0, people: G.villagers.length, began: G.clock };
  const st = G.story;
  if (chunksReady(at[0], at[1], 28) || fresh) buildRuins(st);
  storyAim(`The ruins of ${village}`, at[0], at[1]);
  setTimeout(() => showCard(fresh ? `The night the soldiers came` : `News from ${village}`, `${village} · the story begins`,
    fresh ? `For a hundred years your family lived in ${village}, a little village of farmers and herders. Last night the ${soldiers} came. They burned the houses, took the animals, and marched the people away. You hid in the woods until morning.\n\nNow the village is ashes. Search the ruins. Maybe someone else escaped.\n\nYour story is always shown on the left (click it, or press J, to read it again). Press H any time to see the controls.`
      : `A traveller brings terrible news: ${village}, the village where you were born, just over the hills, has been burned by the ${soldiers}. Its people were marched away.\n\nGo and search the ruins (follow the gold marker on your compass). Maybe someone escaped.`), fresh ? 700 : 4000);
  refreshGoal(); scheduleSave();
}
const sampleAt = (x, z) => sample(MAPS.world, x / KM, z / KM);
function nextStep(name) { G.story.step = STEPS.indexOf(name); if (G.aim?.story) G.aim = null; compassLast = ''; refreshGoal(); scheduleSave(); }
const storyFolk = [];   // the survivor, the captain, his soldiers and the captives, while you're near
let storyT = 0;
function updateStory(dt) {
  const st = G.story;
  if (!st || guestWorld || (storyT -= dt) > 0) return;
  storyT = 1;
  try { updateFootprints(); } catch (err) { console.warn('footprints', err); }
  const step = STEPS[st.step], dHome = Math.hypot(P.x - st.at[0], P.z - st.at[1]);
  if (!st.ruinsBuilt && dHome < 140 && chunksReady(st.at[0], st.at[1], 28)) buildRuins(st);
  if (step === 'ruins' && st.ruinsBuilt && G.aim?.x !== Math.round(st.banner[0])) storyAim(`The ruins of ${st.village}`, st.banner[0], st.banner[1]);
  if (step === 'ruins' && st.ruinsBuilt && Math.hypot(P.x - st.banner[0] - 0.5, P.z - st.banner[1] - 0.5) < 4) {
    nextStep('survivor');
    addStars(1, `You searched the ruins of ${st.village}`);
    showCard('A clue in the ashes', st.village, `Among the ashes you find ${st.sign}. It was the ${st.soldiers}, from ${G.cities[st.empire]?.name || st.empireName}!\n\nAnd in the mud by the well: small footprints, running away. Somebody escaped! Follow them.`);
    storyAim('Footprints', st.survivorAt[0], st.survivorAt[1]);
  }
  // The survivor, hiding.
  const sv = storyFolk.find((n) => n.role === 'survivor');
  if (step === 'survivor' && !sv && Math.hypot(P.x - st.survivorAt[0], P.z - st.survivorAt[1]) < 110) {
    const sp = groundSpot(st.survivorAt[0], st.survivorAt[1]) || [...world.nearestLand(Math.floor(st.survivorAt[0]), Math.floor(st.survivorAt[1])).map((v) => v + 0.5), undefined];
    st.survivorAt = [sp[0], sp[1]];   // (so the footprints end right at their feet)
    if (prints) { scene.remove(prints); prints.geometry.dispose(); prints = null; }
    const n = addNpc('story', st.survivor, `From ${st.village}`, sp[0], sp[1], REFUGEE_LOOKS[st.survivor.length % REFUGEE_LOOKS.length], { role: 'survivor', roam: 1, hair: 0x3a2716, y: sp[2] });
    n.body.g.add(boxMesh(0.42, 0.42, 0.3, 0xa8946a, 0, 1.2, -0.3));
    storyFolk.push(n);
  }
  if (sv && step !== 'survivor') { removeNpc(sv); storyFolk.splice(storyFolk.indexOf(sv), 1); }
  // When you come close, they call out and come running to you.
  if (sv && step === 'survivor' && !sv.talking) {
    const d = Math.hypot(P.x - sv.x, P.z - sv.z);
    if (d < 22 && !sv.called) { sv.called = true; message(`${st.survivor}: "Over here! It's me, ${st.survivor}!"`); sound.play('call', [700, 900, 0.25, 'triangle']); }
    if (sv.called && d > 2.5) { sv.tx = P.x + (sv.x - P.x) / d * 1.8; sv.tz = P.z + (sv.z - P.z) / d * 1.8; sv.home = [sv.tx, sv.tz]; sv.wait = 0; }
  }
  // The soldiers' camp, built and peopled as you come near.
  const dCamp = Math.hypot(P.x - st.camp[0], P.z - st.camp[1]);
  if (st.step >= STEPS.indexOf('camp') && !st.campBuilt && dCamp < 150 && chunksReady(st.camp[0], st.camp[1], 30)) buildSoldierCamp(st);
  const atCamp = storyFolk.some((n) => n.role === 'captain');
  if (st.campBuilt && st.step <= STEPS.indexOf('free') && dCamp < 130 && !atCamp) spawnCampFolk(st);
  if (atCamp && (dCamp > 200 || st.step > STEPS.indexOf('free'))) for (const n of storyFolk.filter((q) => q.role !== 'survivor')) { removeNpc(n); storyFolk.splice(storyFolk.indexOf(n), 1); }
  if (step === 'camp' && st.campBuilt && dCamp < 28) {
    nextStep('free');
    showCard(`The camp of ${st.empireName}`, `${andList(st.captives)} are here!`, `There they are, in a pen by the tents: ${andList(st.captives)}. ${st.captain} and his soldiers guard them.\n\nHow will you free them?\n· Talk to ${st.captain}: he might take a ransom.\n· Ask the ruler of ${G.cities[st.empire]?.name || st.empireName} for a pardon.\n· Or come back at night, when the guards are asleep…`);
  }
  // Soldiers sleep at night: they lie down by the fire.
  const night = nightNow();
  for (const n of storyFolk) if (n.role === 'soldier' || n.role === 'captain') { n.asleep = night; n.wait = night ? Infinity : Math.min(n.wait, 3); if (n.zzz) n.zzz.visible = night; }
  if (step === 'rebuild') {
    st.people = G.villagers.length;
    if ((st.built || 0) >= REBUILD_BLOCKS && st.people >= REBUILD_PEOPLE) {
      nextStep('shelter');
      addStars(5, `${st.village} lives again!`);
      showCard(`${st.village} lives again!`, 'The end of the first story… and the start of the next', `New houses stand where the ashes were, and ${st.people} people live in ${st.village} again. ${st.survivor} lights the first fire in the new village square, and everyone sings.\n\nYou are the founder of the new ${st.village}. But why stop at a village? Next, the story will walk you through turning it into a real city, one chapter at a time: homes, fields, workshops, a market, walls and a capital.`);
    } else refreshGoal();
  }
  // Building the city (December 19): a chapter at a time, each with its card of what to do and a little history.
  if (CITY_ORDER.includes(step)) {
    const bt = G.builtTypes || {}, mine = G.villagers;
    st.people = mine.length;
    st.homes = mine.filter((v) => v.homeBuilt).length;
    st.jobs = mine.filter((v) => v.work && v.work.role === v.role).length;
    st.well = !!bt.well; st.granary = !!bt.granary;
    const done = {
      shelter: st.people > 0 && st.homes >= st.people,
      farm: !!(G.farms?.length || mine.some((v) => v.work?.type === 'farmstead') || bt.farm || bt.farmstead),
      jobs: st.jobs >= CITY_JOBS,
      stores: st.well && st.granary,
      market: !!bt.market,
      walls: !!(bt.palisade || bt.fort),
      capital: !!G.capital,
      city: st.people >= CITY_PEOPLE,
    }[step];
    if (done) {
      const k = CITY_ORDER.indexOf(step), [title] = CHAPTERS[step](st);
      addStars(step === 'city' ? 5 : 2, `Chapter done: ${title.toLowerCase()}!`);
      nextStep(CITY_ORDER[k + 1] || 'done');
      if (step === 'city') showCard(`The city of ${st.village}!`, 'The end of the story', `${st.village} was a heap of ashes when you found it. Now it is a city of ${st.people} people, with homes, fields, workshops, a market, walls and a capital. ${st.survivor} says the people want to call you its first ruler.\n\nThe story is over, but the world goes on: there are more cities to visit, more people to meet, and more to build.`);
    } else {
      // The chapter's card, once, when no other card is showing.
      if (!(st.chapterShown ??= {})[step] && $('card').hidden) { st.chapterShown[step] = true; const [title, text] = CHAPTERS[step](st); showCard(`Chapter ${CITY_ORDER.indexOf(step) + 1}: ${title}`, `Building the city of ${st.village}`, text); scheduleSave(); }
      refreshGoal();
    }
  }
}
const CITY_ORDER = ['shelter', 'farm', 'jobs', 'stores', 'market', 'walls', 'capital', 'city'];
/// The survivor's footprints: small dark prints in the earth, left, right, left, from the clue in the ruins to where
/// they are hiding. Drawn as flat marks on the ground (not blocks), only while you are following them.
let prints = null;
function updateFootprints() {
  const st = G.story, want = st && STEPS[st.step] === 'survivor' && st.banner;
  if (!want) { if (prints) { scene.remove(prints); prints.geometry.dispose(); prints = null; } return; }
  if (prints || Math.hypot(P.x - st.banner[0], P.z - st.banner[1]) > 140) return;
  const [x0, z0] = [st.banner[0] + 0.5, st.banner[1] + 0.5], [x1, z1] = st.survivorAt, len = Math.hypot(x1 - x0, z1 - z0), steps = Math.floor(len / 0.75);
  // A bare footprint: the heel, the ball of the foot and five toes, pressed dark into the earth.
  const cv = document.createElement('canvas'); cv.width = 16; cv.height = 32; const g2 = cv.getContext('2d'); g2.fillStyle = '#fff';
  g2.beginPath(); g2.ellipse(8, 24, 4.2, 6, 0, 0, 6.3); g2.fill(); g2.beginPath(); g2.ellipse(8.6, 12, 5, 5.5, 0.15, 0, 6.3); g2.fill();
  for (const [x, y, r] of [[4.5, 4.5, 2], [7.5, 3.2, 1.6], [10, 3.4, 1.4], [12.2, 4.6, 1.2], [13.6, 6.6, 1]]) { g2.beginPath(); g2.arc(x, y, r, 0, 6.3); g2.fill(); }
  const tex = new THREE.CanvasTexture(cv); tex.magFilter = THREE.NearestFilter;
  const geo = new THREE.PlaneGeometry(0.22, 0.42); geo.rotateX(-Math.PI / 2); geo.rotateY(Math.PI);   // (toes forward)
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: 0x24180e, map: tex, transparent: true, opacity: 0.85, alphaTest: 0.4, depthWrite: false, side: THREE.DoubleSide }), steps);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), flip = new THREE.Vector3(-1, 1, 1);
  let n = 0;
  for (let k = 2; k < steps; k++) {
    const t = k / steps, wob = Math.sin(t * 9) * 2.2;   // (the trail wanders a little, the way someone running would)
    const ang = Math.atan2(x1 - x0, z1 - z0), side = (k % 2 ? 1 : -1) * 0.13;
    const x = x0 + (x1 - x0) * t + Math.cos(ang) * (wob + side), z = z0 + (z1 - z0) * t - Math.sin(ang) * (wob + side);
    const y = soilY(Math.floor(x), Math.floor(z));
    if (!y || world.hasWater(Math.floor(x), Math.floor(z))) continue;
    e.set(0, ang + Math.cos(t * 9) * 0.3, 0); q.setFromEuler(e);
    m.compose(v.set(x, y + 0.12, z), q, (k % 2 ? one : flip)); mesh.setMatrixAt(n++, m);   // (a little above the ground, or the blocks' shading hides them; left feet mirrored)
  }
  mesh.count = n; mesh.instanceMatrix.needsUpdate = true; mesh.frustumCulled = false; mesh.layers.enableAll();
  scene.add(mesh); prints = mesh;
}
const nightNow = () => { const h = (G.clock % 1440) / 60; return h >= 21 || h < 5; };
function spawnCampFolk(st) {
  const style = CITY_INFO[CITY_ALIAS[st.empire] || st.empire]?.style || 'roman', looks = LOOKS[style] || LOOKS.roman;
  const at = (ox, oz) => groundSpot(st.camp[0] + ox, st.camp[1] + oz) || [...world.nearestLand(Math.floor(st.camp[0] + ox), Math.floor(st.camp[1] + oz)).map((v) => v + 0.5), undefined];
  const [cx, cz, cy] = at(-1, -2);
  storyFolk.push(addNpc('story', st.captain, `Captain of ${st.empireName}`, cx, cz, [looks[0][0], 0xa82a2a, 0x6b4a2b], { role: 'captain', roam: 2, hat: CROWN_HELMET, beard: true, y: cy }));
  for (const o of [[3, -3], [-4, 1]]) { const [x, z, y] = at(...o); storyFolk.push(addNpc('story', 'Soldier', `Soldier of ${st.empireName}`, x, z, [looks[1 % looks.length][0], 0xa82a2a, 0x6b4a2b], { role: 'soldier', roam: 3, hat: HELMET, y })); }
  const left = st.captives.slice(st.freed || 0);
  left.forEach((name, k) => {
    const x = (st.pen?.[0] ?? st.camp[0]) - 0.8 + k * 0.8, z = st.pen?.[1] ?? st.camp[1] + 3;
    const n = addNpc('story', name, `Captive from ${st.village}`, x, z, REFUGEE_LOOKS[(k + 1) % REFUGEE_LOOKS.length], { role: 'captive', roam: 0.6, hair: [0x241a12, 0x5a4632, 0x8a8a86][k % 3] });
    storyFolk.push(n);
  });
}
const CROWN_HELMET = [['hat1', [0.56, 0.22, 0.56], [0, 0.48, 0], 0xd8b040], ['hat2', [0.08, 0.3, 0.5], [0, 0.7, 0], 0xd82a2a]];
/// A captive goes free: they run to your camp and join your village.
function freeCaptive(name) {
  const st = G.story, n = storyFolk.find((q) => q.role === 'captive' && q.name === name);
  if (n) { removeNpc(n); storyFolk.splice(storyFolk.indexOf(n), 1); }
  st.freed = (st.freed || 0) + 1;
  const [cx, cz] = G.camp.spawn;
  const v = { name, role: null, look: name.length + st.freed, home: [cx + (Math.random() - 0.5) * 6, cz + 2 + Math.random() * 2], why: 1, whyText: `The ${st.soldiers} burned ${st.village}. You set me free!`, spot: null };
  G.villagers.push(v); addVillager(v);
  if (st.freed >= st.captives.length) {
    nextStep('rebuild');
    addStars(3, `You freed the people of ${st.village}!`);
    setTimeout(() => showCard('Free!', `The people of ${st.village} are going home`, `${andList(st.captives)} are free, and on their way to your camp. Give each of them a job there.\n\nNow rebuild ${st.village}: build ${REBUILD_BLOCKS} blocks of new houses near your camp, and gather ${REBUILD_PEOPLE} people to live in the village (refugees on the road need a home too).`), 600);
  } else refreshGoal();
  scheduleSave();
}
function storyTalk(who, page) {
  const st = G.story, go = (p) => () => storyTalk(who, p), bye = ['Goodbye', () => closeDialogue(who)];
  const say = (text, choices) => showDialogue(who.name, who.title, text, choices);
  if (!st) { say('…', [bye]); return; }
  if (who.role === 'survivor') {
    if (page === 'what') { say(`It was the ${st.soldiers}. They came in the night with torches. They took ${andList(st.captives)} and marched them off ${dirWord(st.camp[0] - who.x, st.camp[1] - who.z)}, ${st.why}. I heard the captain say they would camp on the road for a few days.`, [['We will get them back', go('join')]]); return; }
    if (page === 'join') {
      removeNpc(who); storyFolk.splice(storyFolk.indexOf(who), 1);
      const [cx, cz] = G.camp.spawn;
      const v = { name: st.survivor, role: null, look: st.survivor.length, home: [cx + 1, cz + 3], why: 1, whyText: `I hid when the ${st.soldiers} burned ${st.village}.`, spot: null };
      G.villagers.push(v); const n = addVillager(v); n.x = who.x; n.z = who.z;
      closeDialogue(who);
      nextStep('camp'); addStars(1, `${st.survivor} is safe!`);
      storyAim(`Soldiers' camp`, st.camp[0], st.camp[1]);
      message(`${st.survivor} will wait at your camp (give them a job there). Follow the gold marker on your compass to the soldiers' camp.`);
      return;
    }
    say(`You! You're alive! I'm ${st.survivor} — I hid in the reeds all night. Our ${st.village}… it's all gone.`, [['What happened?', go('what')]]);
    return;
  }
  const cur = moneyOf(st.empire), m = cur && MONEY[cur], price = m ? Math.max(1, Math.round(RANSOM / m.v)) : 0, left = st.captives.length - (st.freed || 0);
  if (who.role === 'soldier') { say(who.asleep ? 'Zzz… zzz… (The soldier is fast asleep.)' : ['Keep moving, peasant.', `Orders from ${st.captain}. Nobody goes near the prisoners.`, 'Long march tomorrow. My feet hurt.'][Math.floor(Math.random() * 3)], [bye]); return; }
  if (who.role === 'captain') {
    if (who.asleep) { say(`Zzz… (${st.captain} snores by the fire. The guards are all asleep…)`, [bye]); return; }
    if (page === 'pay') {
      if (!money.take(cur, price)) { say(`You don't have ${fmtMoney(cur, price)}. No coins, no prisoner. (Sell things in any city, or change money at the World Bank.)`, [bye]); return; }
      const name = st.captives[st.freed || 0]; closeDialogue(who); sound.play('coin');
      message(`${st.captain} takes the coins and opens the pen. ${name} runs to your camp!`); freeCaptive(name); return;
    }
    if (page === 'pardon') {
      inv.remove('royalPardon', 1); refreshHotbar(); closeDialogue(who);
      message(`${st.captain} reads the pardon, bows, and opens the pen. Everyone is free!`);
      for (const name of st.captives.slice(st.freed || 0)) freeCaptive(name);
      return;
    }
    const opts = [];
    if (m) opts.push([`Pay ${fmtMoney(cur, price)} to free one`, go('pay')]);
    if (inv.count('royalPardon')) opts.push([`Show him the ruler's pardon`, go('pardon')]);
    say(`Halt! I am ${st.captain}, of ${st.empireName}. These ${left} prisoners are going ${st.why}. Unless… someone pays their ransom: ${m ? fmtMoney(cur, price) : 'gold'} each. Or brings me a pardon from the ruler of ${G.cities[st.empire]?.name || st.empireName}.`, [...opts, bye]);
    return;
  }
  if (who.role === 'captive') {
    if (page === 'run') { closeDialogue(who); message(`${who.name} slips out between the fence rails while the guards sleep, and runs for your camp!`); freeCaptive(who.name); return; }
    const out = storyFolk.filter((q) => q.role === 'soldier' || q.role === 'captain').every((q) => q.down > 0);
    if (out) { showDialogue(who.name, who.title, `You knocked out the guards! Quick, before they wake up!`, [['Run! Go to my camp!', go('run')]]); return; }
    if (nightNow()) { say(`Psst! You came! The guards are asleep. Quick, help me over the fence!`, [['Run! Go to my camp!', go('run')]]); return; }
    say(`It's you! Get us out of here! The captain wants money for each of us… or a pardon from the ruler. Or come back at night: the guards sleep then.`, [bye]);
  }
}
const andList = (a) => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
const dirWord = (dx, dz) => ['south', 'south-east', 'east', 'north-east', 'north', 'north-west', 'west', 'south-west'][(Math.round(Math.atan2(dx, dz) / (Math.PI / 4)) + 8) % 8];
/// The journal: the story so far.
// ---------- things to try: the first hour (test 45) ----------
// A gentle path through the game for a new player, one step at a time, shown under the story (and in J). Each is
// ticked off the moment it's done, for a star; the whole list is a few hours of play at most.
const TRY = [
  ['wood', 'Chop a tree: hold the click on its trunk', () => inv.count?.('planks') > 0 || Object.keys(ITEM).some((k) => /Log$|^log/.test(k) && inv.count?.(k) > 0)],
  ['table', 'Make a crafting table: E, then 4 planks', () => inv.count?.('craftingTable') > 0 || G.tried.has('placedTable')],
  ['eat', 'Eat something: hold food and press F', null],
  ['bed', 'Make a bed and press X on it: your spawn point', () => !!G.spawn],
  ['guide', 'Meet 10 kinds of animal (N opens your field guide)', () => G.seen.size >= 10],
  ['tame', 'Tame an animal: hold its favourite food and press X', () => mobs.some((m) => m.tame && !m.dead)],
  ['fish', 'Catch a fish: swim up to one and press X', null],
  ['farm', 'Plant seeds: dig the grass with a hoe or digging stick', null],
  ['villager', 'Take in a villager (Y shows your village)', () => G.villagers.length > 0],
  ['city', 'Find one of the great cities (M for the map)', () => [...G.found].some((k) => G.cities?.[k])],
];
let tryT = 0;
function showTries() {
  const lines = TRY.map(([id, text]) => `${G.tried.has(id) ? '✓' : '○'} ${text}`).join('\n');
  showDialogue('Things to try', `${TRY.filter(([id]) => G.tried.has(id)).length} of ${TRY.length} done`, lines + '\n\nEach one is a star.', [
    ['OK', () => closeDialogue()],
    [G.tried.has('hideTries') ? 'Show this list on screen' : 'Hide this list', () => { if (G.tried.has('hideTries')) G.tried.delete('hideTries'); else G.tried.add('hideTries'); tryT = 0; closeDialogue(); scheduleSave(); }],
  ]);
}
function updateTries(dt) {
  if ((tryT -= dt) > 0 || !G.started || guestWorld) return;
  tryT = 2;
  for (const [id, , test] of TRY) if (!G.tried.has(id) && test?.()) G.tried.add(id);
  for (const [id, text] of TRY) if (G.tried.has(id) && !G.tried.has('✓' + id)) { G.tried.add('✓' + id); G.stars++; toast(`Done: ${text.split(':')[0]} ★`); refreshHud(); scheduleSave(); break; }
  const next = TRY.find(([id]) => !G.tried.has(id)), el = $('tryPill');
  if (!el) return;
  el.hidden = !next || G.tried.has('hideTries');
  if (next) el.innerHTML = `<span class="label">Things to try · ${TRY.filter(([id]) => G.tried.has(id)).length} of ${TRY.length}</span>${next[1]}`;
}
function showStory() {
  const st = G.story;
  if (!st) return;
  if (st.step >= STEPS.indexOf('done')) G.talked.add('_storyDoneSeen');
  const lines = [`Your village: ${st.village}. Burned by the ${st.soldiers} of ${st.empireName}.`];
  if (st.step > 0) lines.push(`✓ You searched the ruins and found ${st.sign}.`);
  if (st.step > 1) lines.push(`✓ You found ${st.survivor}, who escaped.`);
  if (st.step > 2) lines.push(`✓ You found the soldiers' camp of ${st.captain}.`);
  if (st.step > 3) lines.push(`✓ You freed ${andList(st.captives)}.`);
  if (st.step > 4) lines.push(`✓ You rebuilt ${st.village}.`);
  for (const [k, c] of CITY_ORDER.entries()) if (st.step > STEPS.indexOf(c)) lines.push(`✓ Chapter ${k + 1}: ${CHAPTERS[c](st)[0].toLowerCase()}.`);
  lines.push('', st.step >= STEPS.indexOf('done') ? 'The story is over, but the world goes on!' : `Now: ${storyGoal()}.`);
  if (CITY_ORDER.includes(STEPS[st.step])) lines.push('', CHAPTERS[STEPS[st.step]](st)[1].split('\n\n')[0]);
  showCard('Your story', st.village, lines.join('\n'));
  refreshGoal();
}

// ---------- people on the roads (December 13) ----------
// A traveller with news, a pedlar, a hunter, a refugee looking for a home, and now and then a barbarian raider: they
// walk the open country between the cities, a few at a time, and go on their way.
const wanderers = [];
let wanderT = 40;
function nearestCityTo(x, z) { let best = null, bd = Infinity; for (const [id, c] of Object.entries(G.cities)) { const d = Math.hypot(c.center[0] - x, c.center[1] - z) - c.R; if (d < bd) { bd = d; best = id; } } return [best, bd]; }
// ---------- the rivers (test 45) ----------
// Reach a river and its name comes up, with a little of its story. And by the rivers live fishers: talk to one for the
// river's story, and once a day they give you a fish.
const RIVER_FACT = {
  'the Nile': 'The longest river in the world. Every summer it flooded and left rich black mud on the fields: the Egyptians called their land Kemet, "the black land".',
  'the Nile (the western branch)': 'Near the sea the Nile splits into branches that spread out like a fan: the delta, named after the Greek letter Δ.',
  'the Nile (the eastern branch)': 'Near the sea the Nile splits into branches that spread out like a fan: the delta, named after the Greek letter Δ.',
  'the Euphrates': 'Babylon, Ur and Uruk grew up along the Euphrates. Mesopotamia means "the land between the rivers".',
  'the Tigris': 'The fast-flowing Tigris, the other river of Mesopotamia. Assyria\'s great cities, Nineveh and Ashur, stood on its banks.',
  'the Indus': 'The cities of the Indus, like Mohenjo-daro, had drains and baths 4,500 years ago, when most of the world had neither.',
  'the Yellow River': 'It carries so much yellow mud that it is called "China\'s Sorrow": its floods drowned whole provinces, and its silt fed the first Chinese farms.',
  'the Yangtze': 'The longest river in Asia. Rice farming began along it more than 8,000 years ago.',
  'the Mekong': 'Angkor\'s rice fields were fed by the Mekong and the great lake it fills every rainy season.',
  'the Arno': 'Florence grew on the Arno, where the Romans built a bridge. The Ponte Vecchio, its old bridge with shops on it, still stands.',
  'the Tiber': 'Rome grew up where the Tiber could be crossed, by seven hills. Legend says Romulus and Remus were washed up on its bank as babies.',
  'the Jordan': 'The Jordan runs from the Sea of Galilee down into the Dead Sea, the lowest place on land.',
  'the Usumacinta': 'The great river of the Maya, the road for their canoes: cities like Palenque and Yaxchilán stood along it.',
  'the canal to the Nile': 'Alexandria had no river of its own, so a canal brought Nile water and boats to the city.',
  'the Bagradas': 'The Bagradas watered the wheat fields that made Carthage rich, and later fed Rome.',
  'the Ilissos': 'Socrates liked to sit with his friends under a plane tree on the Ilissos, outside the walls of Athens.',
  'the Pleistos': 'The Pleistos runs in a deep gorge below Delphi, through olive groves down to the sea.',
  'the Alpheios': 'Hercules turned the Alpheios through the stables of King Augeas to wash them clean in a single day.',
  'the Pulvar': 'The Pulvar flows past Persepolis, the great palace of the Persian kings.',
  'the Yongding': 'Beijing\'s river. Its floods were so bad that its name means "forever calm", as a wish.',
  'the Bian': 'The Bian canal joined the Yellow River to the south, and boats of grain came along it to feed the capital.',
  'the Wusong': 'The Wusong runs from the lake country round Suzhou down to the sea, past where Shanghai stands today.',
  'the Tiaoxi': 'The Tiaoxi flows past Liangzhu, where people built great dams and waterways 5,000 years ago.',
  'the Holmul': 'A slow jungle river, thick with water lilies, the flower the Maya carved on their kings.',
  'the San Juan': 'The San Juan flowed right through Teotihuacan: the city\'s builders turned it to fit their streets.',
};
const RIVER_LINES = [
  ...CITY_RIVERS.map((R) => ({ name: R.name, pts: R.pts })),
  ...PARTS.flatMap(([id, ox, oz]) => (MAPS[id].rivers || []).filter((R) => R.name).map((R) => ({ name: R.name, pts: R.pts.map(([x, z]) => [x + ox, z + oz]) }))),
];
function nearestRiver(xb, zb) {
  const x = xb / KM, z = zb / KM;
  let best = null, bd = Infinity, at = null;
  for (const R of RIVER_LINES) for (let i = 0; i + 1 < R.pts.length; i++) {
    const [ax, az] = R.pts[i], [bx, bz] = R.pts[i + 1], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)), px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x - px, z - pz);
    if (d < bd) { bd = d; best = R; at = [px * KM, pz * KM]; }
  }
  return best ? { river: best, d: bd * KM, at } : null;
}
// ---------- the villages (test 51) ----------
// Little farming villages between the cities (villages.js, built into the land by geo.js). Walk into one and it's
// found: a star, its name, and it's on your map to travel back to. A few of its people are about while you're near.
let villageT = 0;
const VILLAGE_LAND = { mediterranean: 'Europe', egypt: 'Egypt', asia: 'Asia', yucatan: 'the Maya lands' };
function nearestVillage(x, z) {
  let best = null, bd = Infinity;
  for (const V of allVillages()) { const d = Math.hypot(V.x - x, V.z - z); if (d < bd) { bd = d; best = V; } }
  return best ? [best, bd] : [null, Infinity];
}
function updateVillages(dt) {
  if ((villageT -= dt) > 0 || !G.started) return;
  villageT = 1;
  const [V, d] = nearestVillage(P.x, P.z);
  if (!V) return;
  const key = 'village:' + V.id;
  if (d < VILLAGE_R + 6 && !G.found.has(key)) {
    G.found.add(key); toast(V.name);
    addStars(1, `You found the village of ${V.name}, in ${VILLAGE_LAND[V.land] || 'the countryside'}! It's on your map now: you can travel back here any time.`);
    scheduleSave();
  }
  // Its people, while you're close (they go when you walk away, and come back when you return).
  if (guestWorld) return;
  const here = wanderers.filter((w) => w.type === 'local' && w.village === V.id);
  if (d < 140 && !here.length) {
    const folk = VILLAGE_FOLK[V.land] || VILLAGE_FOLK.mediterranean, n = 3 + (V.seed & 1);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + 0.6, sp = groundSpot(V.x + Math.cos(a) * 8, V.z + Math.sin(a) * 8, 6);
      if (!sp) continue;
      const [nm, job] = folk[(Math.abs(V.seed) + k) % folk.length];
      const [city] = nearestCityTo(sp[0], sp[1]);
      spawnWanderer('local', sp[0], sp[1], city, sp[2], { name: nm, title: `${job} of ${V.name}` });
      const w = wanderers[wanderers.length - 1]; w.village = V.id; w.vname = V.name; w.vland = V.land; w.dir = [0, 0]; w.roam = 14; w.home = [V.x + 0.5, V.z + 0.5];
    }
  }
}
let riverT = 0;
function updateRivers(dt) {
  if ((riverT -= dt) > 0 || !G.started) return;
  riverT = 2;
  const nr = nearestRiver(P.x, P.z);
  if (!nr || nr.d > 260) return;
  const name = nr.river.name, key = 'river:' + name;
  if (nr.d < 160 && !G.riverSaid?.[name]) { G.riverSaid = { ...(G.riverSaid || {}), [name]: true }; toast(cap(name)); if (!G.talked.has(key)) { G.talked.add(key); message(`${cap(name)}. ${RIVER_FACT[name] || ''}`); } }
  // A fisher on the bank, now and then (one at a time).
  if (guestWorld || wanderers.some((w) => w.type === 'fisher') || (G.fisherT || 0) > G.clock) return;
  G.fisherT = G.clock + 90;
  const ang = Math.atan2(P.z - nr.at[1], P.x - nr.at[0]);
  for (const off of [140, 120, 160, 100]) {
    const sp = groundSpot(nr.at[0] + Math.cos(ang) * off * 0.5, nr.at[1] + Math.sin(ang) * off * 0.5, 14);
    if (!sp || Math.hypot(sp[0] - P.x, sp[1] - P.z) < 18) continue;
    const [city] = nearestCityTo(sp[0], sp[1]);
    spawnWanderer('fisher', sp[0], sp[1], city, sp[2]);
    const n = wanderers[wanderers.length - 1]; n.river = name; n.dir = [0, 0]; n.roam = 2;
    break;
  }
}
function updateWanderers(dt) {
  if (guestWorld) return;
  for (const n of [...wanderers]) {
    const d = Math.hypot(n.x - P.x, n.z - P.z);
    if (d > 170 || n.gone) { removeNpc(n); wanderers.splice(wanderers.indexOf(n), 1); continue; }
    if (n.talking) continue;
    if (n.chase || n.down > 0) continue;   // (updateNpcs moves them while they chase you; knocked out, they lie still)
    if (n.type === 'hunter') { hunterHunt(n, dt); if (n.prey) continue; }
    if (n.type === 'traveller' || n.type === 'refugee') wandererPick(n, dt);
    // Walking on: the spot they wander round moves slowly along the road.
    n.home[0] += n.dir[0] * dt * 0.7; n.home[1] += n.dir[1] * dt * 0.7;
    if (n.leaving) { n.tx = n.home[0]; n.tz = n.home[1]; n.wait = 0; }
  }
  if ((wanderT -= dt) > 0) return;
  wanderT = 45 + Math.random() * 60;
  if (wanderers.length >= 2 || !G.camp) return;
  const a = Math.random() * Math.PI * 2, r = 40 + Math.random() * 25;
  const sp = groundSpot(P.x + Math.cos(a) * r, P.z + Math.sin(a) * r, 6);
  if (!sp) return;
  const [x, z] = [Math.floor(sp[0]), Math.floor(sp[1])];
  const [city, cd] = nearestCityTo(x, z);
  if (cd < 60 || Math.hypot(x - P.x, z - P.z) < 25 || world.hasWater(x, z)) return;
  const dCamp = Math.hypot(x - G.camp.spawn[0], z - G.camp.spawn[1]);
  let kinds = Object.entries(WANDERER_KINDS);
  if (dCamp < 120 || G.clock < 600) kinds = kinds.filter(([k]) => k !== 'barbarian');   // no raiders right by your camp, or on your first day
  let t = Math.random() * kinds.reduce((s, [, w]) => s + w, 0), kind = kinds[0][0];
  for (const [k, w] of kinds) { t -= w; if (t <= 0) { kind = k; break; } }
  spawnWanderer(kind, x + 0.5, z + 0.5, city, sp[2]);
}
const WANDER_LOOK = {
  traveller: { look: [0xc69772, 0x6a5a3a, 0x4a3a2a], hat: [['hat1', [0.7, 0.06, 0.7], [0, 0.44, 0], 0x5a4632], ['hat2', [0.4, 0.2, 0.4], [0, 0.55, 0], 0x5a4632]], beard: true, hair: 0x9a9a96 },
  trader: { look: [0xbd8a5c, 0x8a3a2a, 0x3a3a5a], hat: [['hat1', [0.56, 0.18, 0.56], [0, 0.5, 0], 0xe8e0c8]], beard: true, hair: 0x2a1a10 },
  hunter: { look: [0xb48262, 0x5a6a3a, 0x4c3c2a], hat: [['hat1', [0.56, 0.2, 0.56], [0, 0.5, 0], 0x6a5038]], beard: false, hair: 0x5a3820 },
  refugee: { look: [0xa87850, 0x8a7a5a, 0x5a4632], beard: false, hair: 0x3a2716 },
  local: { look: [0xb8845c, 0x9a7a4a, 0x5a4632], hat: [['hat1', [0.6, 0.06, 0.6], [0, 0.44, 0], 0xc8b070]], beard: false, hair: 0x3a2a1a },
  fisher: { look: [0xb07c56, 0x4a6a8a, 0x5a4a3a], hat: [['hat1', [0.7, 0.05, 0.7], [0, 0.44, 0], 0xd8c890], ['hat2', [0.34, 0.16, 0.34], [0, 0.52, 0], 0xd8c890]], beard: true, hair: 0x5a4a3a },
  barbarian: { look: [0xe0b894, 0x6a5038, 0x3a3020], hat: [['hat1', [0.6, 0.24, 0.6], [0, 0.5, 0], 0x8a7058], ['hat2', [0.08, 0.28, 0.08], [0.32, 0.72, 0], 0xece4d0], ['hat3', [0.08, 0.28, 0.08], [-0.32, 0.72, 0], 0xece4d0]], beard: true, hair: 0xc85a20 },
};
function spawnWanderer(kind, x, z, city, y, who = null) {
  const L = WANDER_LOOK[kind], land = world.landAt?.(Math.floor(x), Math.floor(z));
  const names = kind === 'barbarian' ? (BARBARIANS[land] || BARBARIANS.medit)[2] : kind === 'fisher' ? FISHER_NAMES : WANDERER_NAMES[kind] || ['Someone'], name = who?.name || names[Math.floor(Math.random() * names.length)];
  const title = who?.title || (kind === 'barbarian' ? cap((BARBARIANS[land] || BARBARIANS.medit)[0].replace(/^an? /, '')) : { traveller: 'Wandering traveller', trader: 'Pedlar', hunter: 'Hunter', refugee: 'Refugee', fisher: 'Fisher' }[kind]);
  const n = addNpc('wanderer', name, title, x, z, L.look, { type: kind, roam: 4, hat: L.hat, beard: L.beard, hair: L.hair, land, city: moneyOf(city) || 'rome', y: y ?? soilY(Math.floor(x), Math.floor(z)) });
  const a = Math.random() * Math.PI * 2; n.dir = [Math.cos(a), Math.sin(a)];
  if (kind === 'trader' || kind === 'refugee' || kind === 'traveller') n.body.g.add(boxMesh(0.44, 0.48, 0.3, kind === 'trader' ? 0x8a5a2e : 0xa8946a, 0, 1.2, -0.3));   // a pack
  if (kind === 'fisher') n.body.arms[1].add(boxMesh(0.04, 0.04, 1.8, 0x8a6a3a, 0, -0.5, 0.8));   // a fishing rod
  if (kind === 'hunter' || kind === 'barbarian') { const tool = kind === 'hunter' ? 'ironSpear' : 'ironAxe'; if (ICON_CANVAS.has(tool)) n.body.arms[1].add(new THREE.Mesh(itemModel(tool, 'hand'), MODEL_MAT)); }
  if (kind === 'barbarian') n.hp = 8;
  wanderers.push(n);
  if (kind === 'fisher' || kind === 'local') return;   // (no announcement: they're just there by the water, or at home)
  if (!G.talked.has('wander:' + kind)) message(kind === 'barbarian' ? `Look out: ${title.toLowerCase().replace(/^/, 'a ')} is on the road nearby!` : `Someone is coming along the road: ${name}, ${title.toLowerCase()}.`);
}
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const FISHER_NAMES = ['Old Peleus', 'Nebamun', 'Halieus', 'Li the Fisher', 'Ix Tz\'ib', 'Glaucus', 'Menna', 'Kofi', 'Rana', 'Tiro'];
function wandererTalk(who, page) {
  const go = (p) => () => wandererTalk(who, p), bye = ['Goodbye', () => { closeDialogue(who); }];
  const say = (text, choices) => showDialogue(who.name, who.title, text, choices);
  if (who.type === 'local') {
    const lines = VILLAGE_TALK[who.vland] || VILLAGE_TALK.mediterranean;
    if (page === 'about') { say(lines[Math.floor(Math.random() * lines.length)], [['Tell me more', go('about')], ['Can I stay here?', go('stay')], bye]); return; }
    if (page === 'stay') { say(`Of course! Sleep by our well tonight: if you ever faint on the road, you'll wake up here in ${who.vname}.`, [['Thank you!', () => { closeDialogue(who); const V = allVillages().find((q) => q.id === who.village); if (V) { G.spawn = { at: [V.x + 3.5, V.gy, V.z + 0.5] }; scheduleSave(); message(`${who.vname} is your spawn point now.`); } }], ['No, thank you', go('start')]]); return; }
    if (page === 'trade') { closeDialogue(who); money.open('trade', { name: who.name, city: who.city, kind: 'merchant', title: who.title, shop: who.shop }); return; }
    say(`Welcome to ${who.vname}! ${['Travellers are always welcome here.', 'Have you come far? Have some water from our well.', 'It is a quiet place, but we like it.'][Math.floor(Math.random() * 3)]}`, [['Tell me about your village', go('about')], ['Have you anything to trade?', go('trade')], ['Can I stay here?', go('stay')], bye]);
    return;
  }
  if (who.type === 'fisher') {
    const river = who.river || 'the river', day = Math.floor(G.clock / 1440);
    if (page === 'river') { say(RIVER_FACT[river] || 'This river has fed my family for as long as anyone remembers.', [['Can you spare a fish?', go('fish')], bye]); return; }
    if (page === 'fish') {
      if ((G.fishGift || -1) === day) { say('One a day, friend: the river has to feed my family too. Come back tomorrow!', [bye]); return; }
      G.fishGift = day; give('rawFish', 2); G.tried?.add('fish');
      say('Here, two from this morning\'s catch. Cook them on a fire. If you want to catch your own, swim up close and grab them: they are quick!', [['Tell me about the river', go('river')], bye]); return;
    }
    say(`Good day! I fish ${river}. ${['The fish are biting this morning.', 'Quiet, or you will scare them off!', 'My father fished here, and his father before him.'][Math.floor(Math.random() * 3)]}`, [['Tell me about the river', go('river')], ['Can you spare a fish?', go('fish')], bye]);
    return;
  }
  const first = !G.talked.has('wander:' + who.type);
  if (first && page === 'start') { G.talked.add('wander:' + who.type); addStars(1, `You met ${{ traveller: 'a wandering traveller', trader: 'a pedlar', hunter: 'a hunter', refugee: 'a refugee', barbarian: 'a barbarian' }[who.type]}!`); }
  const st = G.story;
  if (who.type === 'traveller') {
    if (page === 'rumour') { say(RUMOURS[Math.floor(Math.random() * RUMOURS.length)], [['Any other news?', go('rumour')], ['Where should I explore?', go('where')], bye]); return; }
    if (page === 'where') {
      let best = null, bd = Infinity;
      for (const [id, c] of Object.entries(G.cities)) { if (G.found.has(id)) continue; const d = Math.hypot(c.center[0] - P.x, c.center[1] - P.z); if (d < bd) { bd = d; best = [CITY_NAME[id] || id, c.center]; } }
      if (!best) { say("You've been everywhere I know of! Perhaps you should be the one telling me stories.", [bye]); return; }
      say(`Have you been to ${best[0]}? It lies ${Math.round(bd / 1000) || 'less than 1'} km ${dirWord(best[1][0] - P.x, best[1][1] - P.z)} of here. I'll mark it on your compass.`, [['Thank you!', () => { closeDialogue(who); aimFor(best[0], best[1][0], best[1][1]); }]]);
      return;
    }
    const hint = st && STEPS[st.step] === 'camp' ? ` I passed soldiers of ${st.empireName} camped on the road, ${dirWord(st.camp[0] - who.x, st.camp[1] - who.z)} of here, with prisoners in a pen.` : '';
    say(`Greetings! I'm ${who.name}. I walk from city to city and write down everything I see.${hint}`, [['Any news?', go('rumour')], ['Where should I explore?', go('where')], bye]);
    return;
  }
  if (who.type === 'trader') {
    if (page === 'trade') { closeDialogue(who); money.open('trade', { name: who.name, city: who.city, kind: 'merchant', title: 'Pedlar on the road', shop: who.shop }); return; }
    say(`Pots, cloth, spices! Everything a traveller needs, and fair prices in ${MONEY[who.city]?.units || 'any coin'}. Or we can swap.`, [['Show me your goods', go('trade')], bye]);
    return;
  }
  if (who.type === 'hunter') {
    if (page.startsWith('t:')) {
      const [[g, gn], [t, n]] = HUNTER_TRADES[Number(page.slice(2))];
      if (inv.count(g) < gn) { say(`You need ${itemName(g, gn)} for that.`, [['Back', go('trades')], bye]); return; }
      inv.remove(g, gn); give(t, n); refreshHotbar(); scheduleSave();
      say(`A good trade. Here's ${itemName(t, n).toLowerCase()}.`, [['More trades', go('trades')], bye]); return;
    }
    if (page === 'trades') { say('What have you got?', [...HUNTER_TRADES.map(([[g, gn], [t, n]], k) => [`${itemName(t, n)} for ${itemName(g, gn)}${inv.count(g) >= gn ? '' : ' (you need more)'}`, go('t:' + k)]), ['Back', go('start')]]); return; }
    if (page === 'tip') {
      const sorts = [...G.talked].filter((k) => k.startsWith('sort:')).length;
      say(`${HUNTER_TIPS[Math.floor(Math.random() * HUNTER_TIPS.length)]}${sorts ? ` You've seen ${sorts} different sorts of animals so far. Not bad!` : ''}`, [['Another tip', go('tip')], ['Let\'s trade', go('trades')], bye]); return;
    }
    say(`Quiet… there's game about. I'm ${who.name}. I trade hides and meat, and I know every animal of these lands.`, [['Let\'s trade', go('trades')], ['Any tips?', go('tip')], bye]);
    return;
  }
  if (who.type === 'refugee') {
    const foods = [...new Set(inv.slots.filter(Boolean).map((s) => s.id))].filter((id) => ITEM[id].food && !ITEM[id].block);
    if (page.startsWith('give:')) {
      const id = page.slice(5); inv.remove(id, 1); refreshHotbar();
      if (G.villagers.length < (G.royal ? 16 : 8) && G.camp) {
        const [cx, cz] = G.camp.spawn;
        const v = { name: who.name, role: null, look: Math.floor(Math.random() * 20), home: [cx + (Math.random() - 0.5) * 6, cz + 2 + Math.random() * 2], why: Math.floor(Math.random() * WHY.length), spot: null };
        G.villagers.push(v); addVillager(v); who.gone = true; closeDialogue(who); scheduleSave();
        message(`${who.name} eats gratefully, and sets off for your camp. Give them a job when you get back.`);
        if (G.story && STEPS[G.story.step] === 'rebuild') refreshGoal();
      } else { who.leaving = true; say('Thank you, you are kind. I will walk on and find somewhere to live.', [bye]); }
      return;
    }
    say(`Please… I haven't eaten in two days. ${WHY[(who.name.length) % WHY.length]} Is there a place for me in your village?`, [...foods.slice(0, 3).map((id) => [`Give ${ITEM[id].name.toLowerCase()} and invite them home`, go('give:' + id)]), ...(foods.length ? [] : [['(You have no food to give)', () => closeDialogue(who)]]), bye]);
    return;
  }
  if (who.type === 'barbarian') {
    const [what, fact] = BARBARIANS[who.land] || BARBARIANS.medit;
    const cur = moneyHere || moneyLast || who.city, toll = cur && MONEY[cur] ? Math.max(1, Math.round(15 / MONEY[cur].v)) : 0;
    const foods = [...new Set(inv.slots.filter(Boolean).map((s) => s.id))].filter((id) => ITEM[id].food && !ITEM[id].block && inv.count(id) >= 2);
    if (page === 'pay') { if (money.take(cur, toll)) { who.leaving = true; who.dir = [-(P.x - who.x), -(P.z - who.z)].map((v) => v / (Math.hypot(P.x - who.x, P.z - who.z) || 1)); say('Ha! A sensible one. Go on your way.', [bye]); } else say("You haven't got that much! Then hand over some food, or fight!", [['Fight!', go('fight')], bye]); return; }
    if (page.startsWith('food:')) { inv.remove(page.slice(5), 2); refreshHotbar(); who.leaving = true; say('Mmm. Good. You may pass.', [bye]); return; }
    if (page === 'who') { say(`${fact}`, [['Back', go('start')]]); return; }
    if (page === 'fight') { closeDialogue(who); who.chase = true; who.hitT = 1; message(`${who.name} charges at you! Hit (click) to drive them off — or run!`); return; }
    if (who.beaten) { say('You beat me fair. I go now.', [bye]); return; }
    say(`HALT! I am ${who.name}, ${what}! This road is mine. Pay me ${toll ? fmtMoney(cur, toll) : 'something'}, or hand over food… or fight!`,
      [...(toll ? [[`Pay ${fmtMoney(cur, toll)}`, go('pay')]] : []), ...foods.slice(0, 1).map((id) => [`Give 2 ${ITEM[id].name.toLowerCase()}`, go('food:' + id)]), ['Who are your people?', go('who')], ['I will not! (fight)', go('fight')]]);
  }
}
function barbarianChase(n, dt, d) {
  if (d > 28) { n.chase = false; n.leaving = true; message(`${n.name} gives up the chase.`); return; }
  n.tx = P.x; n.tz = P.z; n.wait = 0; n.home = [P.x, P.z];
  n.hitT = (n.hitT || 0) - dt;
  if (d < 1.7 && n.hitT <= 0) { n.hitT = 1.4; hurt(1, n, `${n.name} the barbarian knocked you down.`); }
}   // (kept for older callers; people now chase with personChase)
function hitBarbarian(n) {
  sound.play('hit'); P.swing = 0.25;
  n.hp -= toolDamage(heldTool());
  n.chase = true;
  if (n.hp <= 0) {
    n.chase = false; n.beaten = true; n.leaving = true; n.dir = [n.x - P.x, n.z - P.z].map((v) => v / (Math.hypot(n.x - P.x, n.z - P.z) || 1));
    dropItem('leather', 2, n.x, n.y + 1, n.z); if (Math.random() < 0.5) dropItem('ironIngot', 1, n.x, n.y + 1, n.z);
    if (!G.talked.has('_barbarianBeaten')) { G.talked.add('_barbarianBeaten'); addStars(1, 'You drove off a barbarian!'); }
    message(`${n.name} drops everything and runs off!`);
  }
}


// ---------- everyone has lives (December 13) ----------
// Every person has hearts, like you. Hit someone (click) and they lose some: their hearts show over their head for a
// few seconds, they cry out, and they either run from you or (guards, soldiers, captains, hunters, barbarians) come at
// you. Hit a townsperson or a ruler and the royal guards of that city come for you too, and the ruler likes you less.
// Nobody dies: at no hearts they are knocked out, lie on the ground for half a minute, then get up again with all their
// hearts back. To talk to someone, press X (or right-click) instead.
const FIGHTERS = new Set(['guard', 'soldier', 'captain', 'hunter', 'barbarian']);
const roleOf = (w) => w.role || w.type || w.kind;
function maxHp(w) {
  const r = roleOf(w);
  return { guard: 12, captain: 14, soldier: 10, barbarian: 8, hunter: 8, king: 8, trader: 8 }[r] ?? 6;
}
const isPerson = (w) => !!w && (w.kind === 'citizen' || (w.body && !SPECIES[w.kind] && !FISH[w.kind] && !['machine', 'jungle', 'relic'].includes(w.kind)));
const hurtFolk = new Set();   // people whose hearts are showing (or who are getting better)
function personName(w) { return w.name || (w.kind === 'citizen' ? 'The townsperson' : 'They'); }
function hitPerson(w, dmgIn, reach = 4.2) {
  if (!isPerson(w)) return false;
  if (Math.hypot(w.x - P.x, w.z - P.z) > reach * U) return true;
  if (w.down > 0) { message(`${personName(w)} is knocked out. Leave them be!`); return true; }
  if (w.type === 'barbarian') { hitBarbarian(w); w.hp = Math.max(0, w.hp); w.max = 8; showHearts(w); return true; }
  w.max ??= maxHp(w); w.hp ??= w.max;
  const dmg = dmgIn ?? Math.max(1, toolDamage(heldTool()));
  w.hp = Math.max(0, w.hp - dmg); w.hitAt = G.clock; w.calmT = 0;
  sound.play('hit'); P.swing = 0.25;
  burst(w.x, w.y + 1.2 * U, w.z, T.redCloth);
  if (w.talking) closeDialogue(w);
  showHearts(w);
  if (!G.talked.has('_hitPerson')) { G.talked.add('_hitPerson'); message('Ow! Clicking hits people. To talk to someone, press X (or right-click) instead.'); }
  if (w.hp <= 0) { knockOut(w); return true; }
  const r = roleOf(w);
  if (FIGHTERS.has(r)) { w.chase = true; w.chaseT = 20; w.asleep = false; say(w, ['Hey! You asked for it!', 'Halt!', 'Now you are in trouble!'][Math.floor(Math.random() * 3)]); }
  else { fleeFrom(w); say(w, ['Ow!', 'Ouch! Why did you do that?', 'Help! Guards!', 'Stop it!'][Math.floor(Math.random() * 4)]); }
  // In a city, the ruler's guards come, and the ruler is not pleased.
  const city = w.kind === 'king' ? w.city : w.kind === 'citizen' ? w.city : null;
  if (city) {
    for (const g of courts.get(city) || []) if (g.kind === 'guard' && !(g.down > 0) && Math.hypot(g.x - P.x, g.z - P.z) < 70) { g.chase = true; g.chaseT = 25; g.max ??= maxHp(g); g.hp ??= g.max; hurtFolk.add(g); }
    G.favour ??= {};
    if (KINGS[city] && (G.favour[city] || 0) > 0 && G.clock - (G.lastScold?.[city] || -1e9) > 60) { G.favour[city]--; (G.lastScold ??= {})[city] = G.clock; message(`${KINGS[city][0]} heard that you hit someone, and likes you less.`); }
  }
  return true;
}
/// Someone's words float up as a message, if you're close enough to hear.
function say(w, text) { if (Math.hypot(w.x - P.x, w.z - P.z) < 25) message(`${personName(w)}: "${text}"`); }
function fleeFrom(w) {
  const ax = w.x - P.x, az = w.z - P.z, l = Math.hypot(ax, az) || 1, fx = w.x + ax / l * 9, fz = w.z + az / l * 9;
  if (w.kind === 'citizen') { w.flee = 3; w.fleeDir = [ax / l, az / l]; w.task = null; w.path = []; }
  else { w.tx = fx; w.tz = fz; w.wait = 0; w.fleeT = 3; }
}
function knockOut(w) {
  w.down = 30; if (w.chase) endChase(w); w.flee = 0;
  if (w.talking) closeDialogue(w);
  say(w, '…');
  message(`${personName(w)} is knocked out! They will wake up in a little while.`);
  if (w.body) { w.body.g.rotation.x = -Math.PI / 2; }
}
/// Hearts over someone's head: a little picture, redrawn when their hearts change.
function showHearts(w) {
  w.max ??= maxHp(w);
  if (!w.hearts) {
    const c = document.createElement('canvas'); c.width = 128; c.height = 20;
    const tex = new THREE.CanvasTexture(c); tex.magFilter = THREE.NearestFilter; tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
    sp.scale.set(1.2, 0.19, 1); sp.renderOrder = 5; sp.layers.enableAll(); scene.add(sp);
    w.hearts = { sp, c, tex, last: -1 };
  }
  const H2 = w.hearts, n = Math.ceil(w.max / 2), hp = Math.max(0, w.hp ?? w.max);
  if (H2.last !== hp) {
    H2.last = hp;
    const g = H2.c.getContext('2d'); g.clearRect(0, 0, 128, 20);
    const step = Math.min(18, 126 / n), x0 = (128 - step * n) / 2;
    for (let i = 0; i < n; i++) {
      const fill = Math.max(0, Math.min(1, (hp - i * 2) / 2)), x = x0 + i * step + 1;
      heart(g, x, 3, '#3a1414'); if (fill > 0) { g.save(); g.beginPath(); g.rect(x, 0, 16 * fill, 20); g.clip(); heart(g, x, 3, '#e8282a'); g.restore(); }
    }
    H2.tex.needsUpdate = true;
  }
  H2.shownT = 4; H2.sp.visible = true;
  hurtFolk.add(w);
}
function heart(g, x, y, col) { g.fillStyle = col; g.beginPath(); g.moveTo(x + 8, y + 14); g.lineTo(x + 1, y + 6); g.arc(x + 4.5, y + 4.5, 3.6, Math.PI * 0.9, 0); g.arc(x + 11.5, y + 4.5, 3.6, Math.PI, Math.PI * 0.1); g.closePath(); g.fill(); }
/// Each frame: hearts follow their owners and fade; knocked-out people lie still and then get up; hearts grow back.
function updateLives(dt) {
  for (const w of [...hurtFolk]) {
    const H2 = w.hearts;
    if (w.down > 0) {
      w.down -= dt;
      if (w.down <= 0) { w.down = 0; w.hp = w.max; if (w.body) w.body.g.rotation.x = 0; if (H2) H2.shownT = 0; say(w, 'Ooh… my head.'); }
    }
    if (w.hp < w.max && !(w.down > 0) && (w.calmT = (w.calmT || 0) + dt) > 8) { w.calmT = 0; w.hp = Math.min(w.max, w.hp + 1); if (H2) { H2.shownT = Math.max(H2.shownT, 1.5); showHearts(w); } }
    if (w.chase && (w.chaseT = (w.chaseT ?? 20) - dt) <= 0) endChase(w);
    if (H2) {
      H2.shownT -= dt;
      H2.sp.visible = H2.shownT > 0 && !(w.down > 0) && Math.hypot(w.x - P.x, w.z - P.z) < 40;
      H2.sp.position.set(w.x, w.y + (w.down > 0 ? 0.6 : 2.35) * U, w.z);
    }
    const gone = w.body ? !npcs.includes(w) : false;
    if (gone || (w.hp >= w.max && !(w.down > 0) && !w.chase && (!H2 || H2.shownT <= 0))) { if (H2) { scene.remove(H2.sp); H2.tex.dispose(); H2.sp.material.dispose(); w.hearts = null; } hurtFolk.delete(w); }
  }
}
/// Someone coming at you: guards, soldiers, a barbarian. They give up if you get far enough away.
function endChase(n) {
  n.chase = false;
  if (n.home0) { n.home = n.home0; n.tx = n.home[0]; n.tz = n.home[1]; n.home0 = null; }   // (back to their post)
  if (n.type === 'barbarian') { n.leaving = true; message(`${n.name} gives up the chase.`); }
}
function personChase(n, dt) {
  const d = Math.hypot(P.x - n.x, P.z - n.z);
  if (d > 30) { endChase(n); return; }
  n.home0 ??= [...n.home];
  n.tx = P.x; n.tz = P.z; n.wait = 0; n.home = [P.x, P.z];
  n.hitT = (n.hitT ?? 0.8) - dt;
  if (d < 1.7 && n.hitT <= 0) { n.hitT = 1.4; hurt(roleOf(n) === 'guard' || roleOf(n) === 'captain' ? 2 : 1, n, `${n.name} knocked you down.`); }
}

// ---------- famous people in the cities (December 13) ----------
function famousTalk(who, page) {
  const go = (p) => () => famousTalk(who, p), bye = ['Goodbye', () => closeDialogue(who)];
  const [name, title, hello, tell, gift] = who.famous, key = 'famous:' + name;
  if (page === 'tell') {
    let extra = '';
    if (!G.talked.has(key)) {
      G.talked.add(key); addStars(1, `You met ${name}!`);
      if (gift && ITEM[gift[0]]) { give(gift[0], gift[1]); refreshHotbar(); extra = `\n\n(${name} gives you ${itemName(gift[0], gift[1]).toLowerCase()}.)`; }
      scheduleSave();
    }
    showDialogue(name, title, tell + extra, [bye]);
    return;
  }
  showDialogue(name, title, `${hello} I am ${name}, ${title.toLowerCase()}.`, [['Tell me about your work', go('tell')], bye]);
}

/// Waking up after you faint: at your camp, or (once you know them) in the nearest city you've found, or back by your
/// burned village.
function chooseWakePlace(why, from) {
  const places = [['At my camp', G.camp.spawn]];
  const sp = spawnPoint();
  if (sp) places.unshift([sp.bed ? 'In my bed (my spawn point)' : 'At my spawn point', [sp.at[0], sp.at[2]], sp.at[1]]);
  let best = null, bd = Infinity;
  for (const [id, c] of Object.entries(G.cities)) { if (!G.found.has(id)) continue; const d = Math.hypot(c.center[0] - P.x, c.center[1] - P.z); if (d < bd) { bd = d; best = [`In ${CITY_NAME[id] || id}`, [c.center[0] + c.R + 20, c.center[1]]]; } }
  if (best) places.push(best);
  for (const [k, h] of Object.entries(G.otherHomes || {})) if (h && places.length < 4) places.push([`At my old home (${MAPS[k]?.name || k})`, h]);
  return places;
}

// ---------- Polis World 2: kings, your orders, pets and workshops ----------
// Every great city has its ruler, in the middle of town with two guards: talk to them for royal tasks (bring what the
// city needs, for coins, stars and the ruler's favour). Win a ruler's favour three times and they make you a king or
// queen in your own right. Your villagers take your orders (follow me, wait here, guard me, harvest, cut wood, build a
// house); tame animals help you (a dog guards you, a cat hunts, a parrot spots places you've not found, a turtle helps
// you hold your breath, and farm animals give wool, milk and eggs every morning).
const KINGS = {
  rome: ['Augustus', 'First Emperor of Rome'], florence: ["Lorenzo de' Medici", 'Lord of Florence'], athens: ['Pericles', 'First Citizen of Athens'],
  olympia: ['Theron', 'Chief Judge of the Games'], delphi: ['The Pythia', 'Oracle of Apollo'], carthage: ['Hamilcar', 'Suffete of Carthage'], jerusalem: ['Solomon', 'King of Israel'],
  alexandria: ['Ptolemy', 'Pharaoh of Egypt'], giza: ['Khufu', 'Pharaoh of Egypt'], memphis: ['Ramesses', 'Pharaoh of Egypt'], thebes: ['Hatshepsut', 'Pharaoh of Egypt'],
  babylon: ['Nebuchadnezzar', 'King of Babylon'], persepolis: ['Darius', 'King of Kings'], mohenjoDaro: ['The Priest-King', 'Ruler of Mohenjo-daro'],
  forbiddenCity: ['The Yongle Emperor', 'Son of Heaven'], wei: ['Cao Cao', 'King of Wei'], shu: ['Liu Bei', 'Emperor of Shu'], wu: ['Sun Quan', 'Emperor of Wu'],
  liangzhu: ['The Jade Chief', 'Ruler of Liangzhu'], angkor: ['Suryavarman', 'King of the Khmer'],
  chichenItza: ["K'ak'upakal", 'Lord of Chichén Itzá'], uxmal: ['Lord Chak', 'Ruler of Uxmal'], tulum: ['Halach Uinic', 'Lord of Tulum'],
  tikal: ["Jasaw Chan K'awiil", 'Holy Lord of Tikal'], teotihuacan: ['Spearthrower Owl', 'Lord of Teotihuacan'],
};
const KING_TASKS = [
  ['bread', 6, 'bread for the palace kitchens'], ['stoneBricks', 24, 'stone bricks to mend the city walls'], ['ironIngot', 4, 'iron for the armoury'],
  ['woolCloth', 4, "cloth for the soldiers' cloaks"], ['amphora', 3, 'amphoras to store the olive oil'], ['planks', 32, 'timber for the shipyards'],
  ['glass', 8, 'glass for the palace windows'], ['candle', 6, 'candles for the temple'], ['bronzeIngot', 4, 'bronze for a statue of me'],
  ['rope', 6, 'rope for the harbour'], ['clayTiles', 16, 'tiles for the market roofs'], ['honey', 4, 'honey for the feast'],
];
const CROWN = [['hat1', [0.56, 0.12, 0.56], [0, 0.48, 0], 0xe8c040], ['hat2', [0.1, 0.12, 0.1], [0, 0.6, 0.25], 0xd02a2a], ['hat3', [0.1, 0.12, 0.1], [0, 0.6, -0.25], 0x2a6ad0]];
const HELMET = [['hat1', [0.56, 0.22, 0.56], [0, 0.48, 0], 0xcf8d40], ['hat2', [0.08, 0.22, 0.44], [0, 0.66, 0], 0xa82a2a]];
const courts = new Map();   // city → the people of its court (despawned when you go far away)
let courtT = 0;
function removeNpc(n) { entityGroup.remove(n.body.g); const i = npcs.indexOf(n); if (i >= 0) npcs.splice(i, 1); }
const moneyOf = (id) => (MONEY[id] ? id : MONEY[CITY_ALIAS[id]] ? CITY_ALIAS[id] : null);
function updateCourts(dt) {
  if ((courtT -= dt) > 0 || !world.mapId) return;
  courtT = 2;
  for (const [id, city] of Object.entries(G.cities)) {
    if (!city.v2) continue;
    const d = Math.hypot(P.x - city.center[0], P.z - city.center[1]), have = courts.get(id);
    if (have && d > 700 * U) { have.forEach(removeNpc); courts.delete(id); continue; }
    if (have || d > 260 * U || !KINGS[id]) continue;
    if (!chunks.has(chunkKey(Math.floor(city.center[0] / CS), Math.floor(city.center[1] / CS)))) continue;
    // The ruler stands in the street nearest the middle of the city, with a guard on each side.
    const spots = streetsNear(city, city.center[0], city.center[1], 90 * U).map((q) => [q, walkable(q[0], q[2], q[1])]).filter(([, g]) => g !== null)
      .sort(([a], [b]) => Math.hypot(a[0] - city.center[0], a[1] - city.center[1]) - Math.hypot(b[0] - city.center[0], b[1] - city.center[1]));
    if (!spots.length) continue;
    const [[kx, kz], ky] = spots[0], [name, title] = KINGS[id], style = CITY_INFO[CITY_ALIAS[id] || id]?.style || 'roman';
    const looks = LOOKS[style] || LOOKS.roman, folk = [];
    folk.push(addNpc('king', name, title, kx, kz, [looks[0][0], 0x5a1a6a, 0x3a1a4a], { city: id, roam: 1.5, y: ky, beard: !/Hatshepsut/.test(name), hat: CROWN, hair: 0x2a2018 }));
    for (const s of [-1, 1]) {
      const gx = kx + s * 1.6, g = walkable(gx, ky, kz);
      if (g !== null) folk.push(addNpc('guard', 'Royal guard', `${title.replace(/^.* of /, '')}'s guard`, gx, kz, [looks[1][0], 0xa82a2a, 0x6b4a2b], { city: id, roam: 0, wait: Infinity, y: g, hat: HELMET }));
    }
    // The market trader and the ruler's clerk, a little way off.
    const cur = moneyOf(id), m = cur && MONEY[cur];
    if (m) {
      const away = spots.filter(([q]) => Math.hypot(q[0] - kx, q[1] - kz) > 10 * U);
      if (away[0]) folk.push(addNpc('merchant', m.merchant[0], m.merchant[1], away[0][0][0], away[0][0][1], looks[0], { city: cur, roam: 2, y: away[0][1] }));
      if (away[3]) folk.push(addNpc('clerk', m.clerk[0], m.clerk[1], away[3][0][0], away[3][0][1], [looks[1][0], 0x6a2a8a, 0x3a2a4a], { city: cur, roam: 2, y: away[3][1], beard: true }));
    }
    // The city's famous people, not far off (story.js FAMOUS).
    const away2 = spots.filter(([q]) => Math.hypot(q[0] - kx, q[1] - kz) > 6 * U);
    (FAMOUS[id] || []).forEach((f, k) => {
      const sp = away2[6 + k * 3] || away2[2 + k];
      if (sp) folk.push(addNpc('famous', f[0], f[1], sp[0][0], sp[0][1], [looks[k % looks.length][0], [0x2a4a8a, 0x6a4a2a, 0x2a6a4a][k % 3], 0xe8e0cc], { city: id, roam: 2, y: sp[1], famous: f, beard: !/Hippocrates|Atalanta|Hatshepsut|Ix /.test(f[0]) && k === 0, hair: 0x4a3a2a }));
    });
    courts.set(id, folk);
  }
}
// ---------- soldiers, and taking a city (December 19) ----------
// Give a villager the soldier's job and they build a barracks yard and train there. Tell a soldier to march to war
// (from their orders, or type "march to war") and every soldier in your village follows you. Walk into a city with
// your army and talk to its ruler: if they won't hand the city over, their guards come out to fight your soldiers.
// Knock out every one of the defenders and the city is yours: its ruler pays you tribute each day. Nobody dies:
// knocked-out people lie down for half a minute and then get up again.
G.conquered ??= {};
let battle = null;   // { city, t, lost }
const armyOf = () => npcs.filter((n) => n.kind === 'villager' && n.v.role === 'soldier' && n.v.order === 'war');
const armyNear = (r = 30) => armyOf().filter((n) => !(n.down > 0) && Math.hypot(n.x - P.x, n.z - P.z) < r);
/// How many defenders a city turns out: bigger cities have more.
function defendersFor(id) { const c = G.cities[id]; return Math.max(3, Math.min(8, 2 + Math.round((c?.count || 60) / 40))); }
function marchToWar(who) {
  const army = npcs.filter((n) => n.kind === 'villager' && n.v.role === 'soldier');
  if (!army.length) return 'We have no soldiers! Give someone the soldier\'s job first.';
  for (const n of army) { n.v.order = 'war'; n.task = null; n.max = 10; n.hp ??= 10; }
  scheduleSave();
  return army.length === 1 ? 'To war! I\'ll follow you. Lead me to a city and talk to its ruler. (One soldier isn\'t much of an army: more would help!)'
    : `To war! All ${army.length} of us will follow you. Lead us to a city and talk to its ruler.`;
}
function startBattle(id) {
  const folk = courts.get(id); if (!folk) return;
  const king = folk.find((f) => f.kind === 'king'), looks = LOOKS[CITY_INFO[CITY_ALIAS[id] || id]?.style || 'roman'] || LOOKS.roman;
  // The guards at the ruler's side, and more from the city's barracks.
  const have = folk.filter((f) => f.kind === 'guard').length;
  for (let k = have; k < defendersFor(id); k++) {
    const a = (k / defendersFor(id)) * Math.PI * 2, gx = king.x + Math.cos(a) * 4, gz = king.z + Math.sin(a) * 4, g = walkable(gx, king.y, gz);
    if (g === null) continue;
    folk.push(addNpc('guard', 'City guard', `Defender of ${G.cities[id]?.name || id}`, gx, gz, [looks[1][0], 0xa82a2a, 0x6b4a2b], { city: id, roam: 0, wait: Infinity, y: g, hat: HELMET }));
  }
  for (const f of folk) if (f.kind === 'guard') { f.max = 12; f.hp = 12; f.down = 0; f.chase = false; f.wait = Infinity; f.foe = null; hurtFolk.add(f); }
  for (const n of armyOf()) { n.max = 10; n.hp = n.max; n.down = 0; hurtFolk.add(n); }
  battle = { city: id, t: 0 };
  sound.play('hit');
  message(`To arms! The guards of ${G.cities[id]?.name || id} come out to fight your soldiers. Help them: click a guard to hit them.`);
}
/// One moment of the battle: soldiers and defenders find each other and fight.
function battleStep(dt) {
  if (!battle) return;
  battle.t += dt;
  const id = battle.city, defenders = (courts.get(id) || []).filter((f) => f.kind === 'guard'), army = armyOf();
  const king = (courts.get(id) || []).find((f) => f.kind === 'king');
  if (!king || Math.hypot(king.x - P.x, king.z - P.z) > 120) {
    // You walked away: the army goes with you, and the city's guards go back to their posts.
    battle = null;
    for (const w of [...defenders, ...army]) { w.foe = null; w.chase = false; if (w.down > 100) w.down = 2; }
    message('Your army leaves the battle and follows you.');
    return;
  }
  const up = (w) => !(w.down > 0);
  const fight = (a, foes, dmg, every, isSoldier) => {
    if (!up(a)) return;
    let foe = a.foe && up(a.foe) && foes.includes(a.foe) ? a.foe : null;
    if (!foe) { let bd = 1e9; for (const f of foes) if (up(f)) { const d = Math.hypot(f.x - a.x, f.z - a.z); if (d < bd) { bd = d; foe = f; } } a.foe = foe; }
    if (!foe) return;
    const d = Math.hypot(foe.x - a.x, foe.z - a.z);
    if (d > 2.2) { if (!stepToward(a, foe.x, foe.z, dt * 1.6)) a.stuckT = (a.stuckT || 0) + dt; if (a.stuckT > 3) { a.stuckT = 0; const nx = a.x + (foe.x - a.x) * 0.3, nz = a.z + (foe.z - a.z) * 0.3, g = walkable(nx, a.y, nz); if (g !== null) { a.x = nx; a.z = nz; a.y = g; } } return; }   // (a spear reaches two metres)
    workPose(a, 'hammer', foe.x, foe.z);
    if ((a.hitT = (a.hitT ?? Math.random() * every) - dt) > 0) return;
    a.hitT = every * (0.8 + Math.random() * 0.4);
    foe.max ??= maxHp(foe); foe.hp = Math.max(0, (foe.hp ?? foe.max) - dmg); foe.calmT = 0; hurtFolk.add(foe); showHearts(foe);
    if (Math.hypot(a.x - P.x, a.z - P.z) < 30) sound.play('hit');
    burst(foe.x, foe.y + 1.2, foe.z, T.redCloth);
    if (foe.hp <= 0) { foe.down = 999; foe.foe = null;   // (out of the fight until it's over)
 if (foe.body) foe.body.g.rotation.x = -Math.PI / 2; if (Math.hypot(foe.x - P.x, foe.z - P.z) < 40) message(`${foe.name || 'A soldier'} is knocked out!`); }
  };
  for (const n of army) fight(n, defenders, soldierPower(n.v), 1.2, true);   // (December 21: weapon, armour, discipline, coordination)
  // The defenders go for your soldiers; if none are near, they come for you.
  for (const g of defenders) {
    const nearSoldier = army.some((n) => up(n) && Math.hypot(n.x - g.x, n.z - g.z) < 30);
    if (nearSoldier) { g.chase = false; g.wait = Infinity; fight(g, army, 2, 1.4, false); }
    else if (up(g) && !g.chase) { g.chase = true; g.chaseT = 20; }
  }
  const standing = defenders.filter(up).length, ours = army.filter((n) => up(n) && Math.hypot(n.x - P.x, n.z - P.z) < 80).length;
  const wake = () => { for (const w of [...defenders, ...army]) if (w.down > 100) w.down = 3 + Math.random() * 4; };
  if (!standing) { wake(); conquer(id); return; }
  if (!ours && battle.t > 2) {
    battle = null; wake();
    for (const g of defenders) { g.chase = false; g.foe = null; }
    showCard('Your army was beaten', `${G.cities[id]?.name || id} holds out`, `All your soldiers were knocked out. They will get up in a little while, and limp home to rest.\n\nArmies in the ancient world often lost: walls were strong, and defenders knew their streets. A bigger army, better weapons, or help from you in the fight would give you a better chance next time.`);
    for (const n of npcs) if (n.kind === 'villager' && n.v.order === 'war') n.v.order = null;
    scheduleSave();
  }
}
function conquer(id) {
  const place = G.cities[id]?.name || id, [name] = KINGS[id] || ['The ruler'];
  battle = null;
  G.conquered[id] = { day: Math.floor(G.clock / 1440), paid: -1 };
  for (const g of courts.get(id) || []) { g.chase = false; g.foe = null; }
  for (const n of armyOf()) { n.v.trained = (n.v.trained || 0) + 5; }
  addStars(3, `You have taken ${place}!`);
  const n = Object.keys(G.conquered).length;
  showCard(`${place} is yours!`, `${name} hands you the keys of the city`, `Your soldiers have beaten the defenders of ${place}. ${name} bows: "The city is yours. We will pay you tribute every day."\n\nTalk to ${name} once a day to collect it.${n > 1 ? `\n\nYou rule ${n} cities now: an empire!` : ''}\n\nThis is how the first empires were made. About 2300 BC Sargon of Akkad took the cities of Sumer one by one and made the first empire in history. Later the Assyrians, the Persians, Alexander and the Romans did the same, on a bigger and bigger scale. Many conquered cities had to pay tribute every year: grain, metal, cloth or coins.`);
  scheduleSave();
}
/// What a ruler says to the one who has taken their city.
function conqueredTalk(who, page) {
  const id = who.city, [name, title] = KINGS[id], place = G.cities[id]?.name || id, c = G.conquered[id], day = Math.floor(G.clock / 1440);
  const go = (p) => () => conqueredTalk(who, p), bye = ['Goodbye', () => closeDialogue(who)];
  if (page === 'tribute') {
    if (c.paid === day) { showDialogue(name, title, `We have paid you today already. Come back tomorrow.`, [bye]); return; }
    c.paid = day;
    const cur = moneyOf(id);
    if (cur) money.gift(cur, Math.max(1, Math.ceil(60 / MONEY[cur].v)), name); else give('goldIngot', 1);
    scheduleSave();
    showDialogue(name, title, `Here is today's tribute from ${place}, as we promised.`, [bye]);
    return;
  }
  if (page === 'free') {
    delete G.conquered[id]; scheduleSave();
    showDialogue(name, title, `You would give ${place} back to us? Then you are a generous ruler, and ${place} will remember it.`, [bye]);
    G.favour ??= {}; G.favour[id] = (G.favour[id] || 0) + 1;
    return;
  }
  showDialogue(name, title, `My ruler. ${place} is yours, and we obey you.`, [['I have come for the tribute', go('tribute')], [`Set ${place} free`, go('free')], bye]);
}
function kingTalk(who, page) {
  if (G.conquered?.[who.city] && KINGS[who.city]) { conqueredTalk(who, page); return; }
  const id = who.city, [name, title] = KINGS[id], place = G.cities[id]?.name || id;
  G.favour ??= {}; G.kingTask ??= {};
  const fav = G.favour[id] || 0, go = (p) => () => kingTalk(who, p), bye = ['Thank you, Your Majesty', () => closeDialogue(who)];
  if (page === 'task' || page === 'give') {
    let t = G.kingTask[id];
    if (!t) { const k = ([...id].reduce((s, c) => s + c.charCodeAt(0), 0) + fav * 5) % KING_TASKS.length; t = G.kingTask[id] = { item: KING_TASKS[k][0], n: KING_TASKS[k][1], why: KING_TASKS[k][2] }; scheduleSave(); }
    const it = ITEM[t.item].name.toLowerCase(), have = inv.count(t.item);
    if (page === 'give' && have >= t.n) {
      inv.remove(t.item, t.n); refreshHotbar(); delete G.kingTask[id];
      G.favour[id] = fav + 1;
      const cur = moneyOf(id);
      if (cur) money.gift(cur, Math.max(1, Math.ceil((40 + fav * 20) / MONEY[cur].v)), name); else give('goldIngot', 1 + fav);
      addStars(1, `${name} is pleased with you!`);
      if (G.favour[id] === 3) {
        G.royal = true; give('goldCrown', 1);
        showDialogue(name, title, `Three times you have served ${place} well. Kneel… Rise, a king — or a queen — in your own right! Take this crown. Your own village shall grow: more people will come to you for shelter, and they will follow your every order.`, [['I will rule well', () => closeDialogue(who)]]);
      } else showDialogue(name, title, `Splendid! Just what ${place} needed. Take this, with my thanks. Come back to me: there is always more to do in a kingdom.`, [bye]);
      scheduleSave();
      return;
    }
    showDialogue(name, title, `${place} needs ${t.why}. Bring me ${t.n} ${it} and you will be rewarded. (You have ${have}.)`, [...(have >= t.n ? [[`Here are ${t.n} ${it}`, go('give')]] : []), bye]);
    return;
  }
  if (page === 'about') {
    const info = CITY_INFO[CITY_ALIAS[id] || id];
    showDialogue(name, title, info ? `${info.life || ''} ${info.population ? `About ${info.population.toLocaleString('en')} people live here.` : ''}` : `This is ${place}, and it is mine.`, [['Do you have a task for me?', go('task')], bye]);
    return;
  }
  // The Pythia, Apollo's priestess at Delphi, answers questions — in riddles, as she always did.
  if (page === 'prophecy') {
    const P2 = [
      'When the wooden walls stand firm, the city will be saved. (She told Athens this when the Persians came. The Athenians decided the "wooden walls" meant their ships — and won the battle of Salamis!)',
      'If you cross the great river, a great empire will fall. (King Croesus heard this, crossed the river to attack Persia… and the empire that fell was his own.)',
      'Know yourself. (These words were carved over the door of the Temple of Apollo.)',
      'Nothing too much. (Also carved at the temple: the Greeks thought too much of anything, even good things, brought trouble.)',
      'Where the eagles of Zeus meet, there is the middle of the world. (Zeus let two eagles fly from the ends of the earth, and they met at Delphi. The Greeks called it the navel of the world: look for the stone called the omphalos.)',
      'Seek the city beneath the waves, but beware the griffons that guard it. (Atlantis lies far out to sea, west of Greece — and griffons circle above it.)',
    ];
    const k = Math.floor(Math.random() * P2.length);
    showDialogue(name, title, `The Pythia breathes in the sweet smoke, and speaks: "${P2[k]}"`, [['Ask again', go('prophecy')], bye]);
    return;
  }
  // The story: the ruler whose soldiers burned your village can pardon its people, if you have served them.
  const sty = G.story, plea = sty && STEPS[sty.step] === 'free' && sty.empire === id;
  if (page === 'pardon' && plea) {
    if (inv.count('royalPardon')) { showDialogue(name, title, 'You already have my pardon. Show it to my captain.', [bye]); return; }
    if (fav < 1) { showDialogue(name, title, `My soldiers did that? Hmm. I do not free prisoners for strangers. Serve ${place} first: do a task for me, and then ask again.`, [['Do you have a task for me?', go('task')], bye]); return; }
    give('royalPardon', 1); refreshHotbar(); scheduleSave();
    showDialogue(name, title, `You have served me well, so I will be merciful. Take this pardon, sealed with my seal. Show it to ${sty.captain}, and the people of ${sty.village} will be set free.`, [['Thank you, Your Majesty!', () => closeDialogue(who)]]);
    return;
  }
  const hello = fav >= 3 ? `Welcome, my fellow ruler!` : fav ? `Welcome back, my friend.` : `Who comes before the ${/Pharaoh/.test(title) ? 'Pharaoh' : /Emperor|Son of Heaven/.test(title) ? 'Emperor' : 'throne'}?`;
  if (id === 'delphi') { showDialogue(name, title, `${fav ? 'You return to Apollo\'s temple.' : 'Who comes to the oracle of Apollo?'} I am the Pythia. Ask, and the god will answer through me.`, [['What does the future hold?', go('prophecy')], ['Do you have a task for me?', go('task')], [`Tell me about ${place}`, go('about')], bye]); return; }
  if (page === 'demand') { showDialogue(name, title, battle ? 'My guards are already fighting yours!' : `Hand over ${place}? Never! Guards! Drive them out!`, battle ? [bye] : [['To battle!', () => { closeDialogue(who); startBattle(id); }]]); return; }
  const demand = !battle && armyNear().length ? [[`Hand ${place} over to me, or my army will take it!`, go('demand')]] : [];
  showDialogue(name, title, `${hello} I am ${name}, ${title}.`, [...demand, ...(plea ? [[`Your soldiers took the people of ${sty.village}! Free them!`, go('pardon')]] : []), ['Do you have a task for me?', go('task')], [`Tell me about ${place}`, go('about')], bye]);
}

// Your villagers' orders. Each villager keeps theirs (it's saved), until you give another.
const MY_ORDERS = { work: 'Go back to your job', war: 'March to war (all the soldiers)', follow: 'Follow me', stay: 'Wait here', guard: 'Guard me', farm: 'Harvest the crops', fell: 'Cut wood', build: 'Build a house' };
const ORDER_SAY = {
  work: "Back to work, then!", follow: "Right behind you!", stay: "I'll wait right here until you need me.",
  guard: "No wild animal will get near you while I'm here.", farm: "I'll cut the ripe crops near here, and bring you the harvest each morning.",
  fell: "I'll cut down trees near here, plant saplings in their place, and bring you the logs each morning.", build: "I'll gather wood and stone and build a house near the camp.",
};
function addHaul(v, id, n) { if (!v || !ITEM[id]) return; v.haul ??= {}; v.haul[id] = (v.haul[id] || 0) + n; }
/// One moment of a villager carrying out your orders. True if it posed them itself (working); false to let them walk
/// to wherever their order has set (n.tx, n.tz).
function orderStep(n, dt) {
  const v = n.v, o = v.order, there = (x, z, r = 2) => { if (Math.hypot(n.x - x, n.z - z) > r) { n.tx = x; n.tz = z; n.home = [x, z]; n.roam = 0.3; n.wait = 0; } };
  if (o === 'war') {
    if (battle && Math.hypot(n.x - P.x, n.z - P.z) < 90) return true;   // (battleStep moves them)
    const back = 2.6 + (n.phase0 % 3);
    there(P.x - Math.sin(P.yaw) * back + (n.phase0 % 4 - 2), P.z - Math.cos(P.yaw) * back, 2.2);
    return false;
  }
  if (o === 'follow' || o === 'guard') {
    if (o === 'guard') {
      const foe = mobs.find((m) => !m.dead && !m.tame && (m.hunting || m.angry > 0) && Math.hypot(m.x - P.x, m.z - P.z) < 14 * U);
      if (foe) { fightFoe(n, foe, dt); return false; }
    }
    const back = 2.2 * U;
    there(P.x - Math.sin(P.yaw) * back + (n.phase0 % 2 - 1), P.z - Math.cos(P.yaw) * back, 2.6);
    return false;
  }
  if (o === 'stay') { if (v.hold) there(v.hold[0], v.hold[1], 0.6); return false; }
  if (o === 'build') {   // (December 19: they gather the materials and build it themselves, see builderStep)
    if (!v.build && !startBuilding(v, v.queue || 'house')) { v.order = null; if (Math.hypot(n.x - P.x, n.z - P.z) < 40) message(`${v.name}: "There's nowhere near the camp I can clear to build on."`); return false; }
    v.queue = null;
    return builderStep(n, dt);
  }
  if (o === 'farm' || o === 'fell') {
    n.role = { farm: 'farmer', fell: 'woodcutter' }[o];
    if (!n.task) {
      if ((n.findT = (n.findT || 0) - dt) > 0) return false;
      n.findT = 3; n.task = findTask(n);
      if (!n.task) { if (!n.saidNone) { n.saidNone = true; if (Math.hypot(n.x - P.x, n.z - P.z) < 30) message(`${v.name}: "${o === 'farm' ? 'There are no ripe crops near here.' : o === 'fell' ? 'There are no trees near here.' : 'There is no flat empty ground near here.'}"`); } return false; }
      n.saidNone = false; n.taskWalk = 0;
    }
    const T = n.task;
    if (Math.hypot(n.x - T.stand[0], n.z - T.stand[1]) > 1.0 * U) {
      there(T.stand[0], T.stand[1], 0.5);
      if ((n.taskWalk += dt) > 40) n.task = null;   // (couldn't get there)
      return false;
    }
    n.rot = n.body.g.rotation.y;
    workAt(n, dt);
    const po = pose(n.anim || 'hammer', villageClock + n.phase0, false, 0);
    n.body.g.rotation.y = n.rot;
    n.body.legs[0].rotation.x = po.legL; n.body.legs[1].rotation.x = po.legR;
    n.body.arms[0].rotation.set(po.armLx, 0, po.armLz); n.body.arms[1].rotation.set(po.armRx, 0, po.armRz);
    n.body.g.position.set(n.x, n.y, n.z);
    return true;
  }
  return false;
}
/// A guard (a villager or a pet) going for a wild animal that's after you.
function fightFoe(n, foe, dt) {
  n.tx = foe.x; n.tz = foe.z; n.wait = 0; n.home = [foe.x, foe.z];
  n.hitT = (n.hitT || 0) - dt;
  if (Math.hypot(n.x - foe.x, n.z - foe.z) < 1.8 * U && n.hitT <= 0) {
    n.hitT = 0.9; foe.hp -= n.bite || 3; foe.flee = 3; foe.angry = 0; foe.hunting = false; sound.play('hit');
    if (foe.hp <= 0) { mobDies(foe); if (Math.hypot(n.x - P.x, n.z - P.z) < 30) message(`${n.name || 'Your ' + mobName(n)} saw off the ${mobName(foe)}!`); }
  }
}

// ---------- pets ----------
const PET = {
  wolf: 'guard', jackal: 'guard', hyena: 'guard', lynx: 'hunt', leopard: 'hunt', cheetah: 'hunt', snowLeopard: 'hunt', jaguar: 'hunt',
  parrot: 'scout', toucan: 'scout', peacock: 'scout', turtle: 'breath', sheep: 'wool', cow: 'milk', goat: 'milk', yak: 'milk', camel: 'milk',
  chicken: 'eggs', duck: 'eggs', pig: 'truffles', boar: 'truffles', horse: 'ride', elephant: 'ride', llama: 'wool',
  mouflon: 'wool', aurochs: 'milk', junglefowl: 'eggs', bezoar: 'milk', wildCamel: 'milk', guanaco: 'wool',
  mongoose: 'guard', caracal: 'hunt', eagle: 'hunt', turkey: 'eggs',   // (test 41: house mongooses, kings' caracals, eagle hunters, Maya turkeys)
};
const PET_SAY = {
  guard: 'It will follow you and fight off wild animals that come after you.',
  hunt: 'It will follow you, and now and then it brings you meat it has caught.',
  scout: 'It will follow you, and squawk when it spots a place you have not found yet.',
  breath: 'While it swims near you, you can hold your breath twice as long.',
  wool: 'Kept near your camp, it gives you wool every morning.', milk: 'Kept near your camp, it gives you milk every morning.',
  eggs: 'Kept near your camp, it lays eggs for you every morning.', truffles: 'Kept near your camp, it snuffles up mushrooms for you every morning.',
  ride: 'You can ride it: walk up to it and press X.',
};
const FOLLOWS = new Set(['guard', 'hunt', 'scout', 'breath']);
const PET_GIFT = { wool: ['wool', 2], milk: ['milk', 1], eggs: ['fowlEgg', 2], truffles: ['mushroom', 2] };
let petT = 0;
function updatePets(dt) {
  const tame = mobs.filter((m) => m.tame && !m.dead && !m.ridden && P.ride !== m);
  for (const m of tame) {
    const perk = PET[m.kind];
    if (!FOLLOWS.has(perk) || Math.hypot(m.x - P.x, m.z - P.z) > 60 * U) continue;
    if (perk === 'guard') {
      const foe = mobs.find((o) => o !== m && !o.dead && !o.tame && (o.hunting || o.angry > 0) && Math.hypot(o.x - P.x, o.z - P.z) < 14 * U);
      if (foe) { m.bite = 4; fightFoe(m, foe, dt); continue; }
    }
    // Following you: a few steps behind, and running to catch up when you get far ahead.
    const d = Math.hypot(m.x - P.x, m.z - P.z);
    if (d > 3.5 * U) { m.home = [P.x - Math.sin(P.yaw) * 2, P.z - Math.cos(P.yaw) * 2]; m.tx = m.home[0]; m.tz = m.home[1]; m.wait = 0; if (d > 10 * U) m.flee = 0.5; }
  }
  if ((petT -= dt) > 0) return;
  petT = 20;
  for (const m of tame) {
    const perk = PET[m.kind];
    if (Math.hypot(m.x - P.x, m.z - P.z) > 30 * U) continue;
    if (perk === 'hunt' && Math.random() < 0.12) { dropItem('rawBeef', 1, m.x, m.y + 0.6, m.z, 1); message(`Your ${mobName(m)} brought you some meat!`); }
    if (perk === 'scout' && Math.random() < 0.3) {
      let best = null, bd = 1e9;
      for (const [cid, c] of Object.entries(G.cities)) { if (G.found.has(cid) || !c.center) continue; const dd = Math.hypot(c.center[0] - P.x, c.center[1] - P.z); if (dd < bd) { bd = dd; best = c; } }
      if (best) {
        const a = Math.atan2(best.center[0] - P.x, -(best.center[1] - P.z)), dirs = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
        message(`Squawk! Your ${mobName(m)} spotted something ${dirs[(Math.round(a / (Math.PI / 4)) + 8) % 8]} — ${bd > 2000 ? Math.round(bd / 1000) + ' km' : Math.round(bd / 10) * 10 + ' m'} away.`);
      }
    }
  }
}
const petBreath = () => mobs.some((m) => m.tame && !m.dead && PET[m.kind] === 'breath' && Math.hypot(m.x - P.x, m.z - P.z) < 30 * U);

// ---------- workshops ----------
// Some things need the right workshop near you: flour needs a mill, cloth and dye a loom, bread and cakes an oven.
// Click the workshop to open what it makes. (A blast furnace counts as a furnace.)
const STATION = {};
for (const id of ['flour']) STATION[id] = 'mill';
for (const id of ['woolCloth', 'linenCloth', 'kermesCloth', 'saffronCloth', 'indigoCloth', 'malachiteCloth', 'tyrianCloth', 'dyedCloth', 'silkCarpet', 'tradersCarpet']) STATION[id] = 'loom';
for (const id of ['bread', 'honeyCake', 'datePastry', 'porridge', 'chineseNoodles']) STATION[id] = 'oven';
// (December 19) Tools, furniture and boats are made at a crafting table; the simple things (planks, sticks, torches,
// rope, the table itself) anywhere, as before.
const TABLE_CATS = new Set(['Tools', 'Decor', 'Travel']);
const stationOf = (r) => STATION[r.out] || (TABLE_CATS.has(r.cat) ? 'table' : null);
const STATION_BLOCK = { mill: B2.mill, loom: B2.loom, oven: B2.oven, table: B2.craftingTable };
const STATION_NAME = { mill: 'a mill', loom: 'a loom', oven: 'an oven', table: 'a crafting table' };
function nearStation(kind) {
  const want = STATION_BLOCK[kind], px = Math.floor(P.x), py = Math.floor(P.y), pz = Math.floor(P.z);
  for (let dy = -2; dy <= 3; dy++) for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) if (world.get(px + dx, py + dy, pz + dz) === want) return true;
  return false;
}
let stationFilter = null;
const STATION_OF_BLOCK = { [B2.mill]: 'mill', [B2.loom]: 'loom', [B2.oven]: 'oven', [B2.craftingTable]: 'table' };
/// The book on the crafting table: how to use it.
const CRAFT_BOOK = `<div class="craftbook"><b>📖 The Crafting Book</b>
<ol><li>Stand next to this table. Click it (or press X), or press E while you're close to it.</li>
<li>Pick a group at the top: Tools, Building, Decor, Travel…</li>
<li>Green squares are things you can make right now. Grey ones need more things first.</li>
<li>Click a square to see what it needs, then press <b>Craft</b>.</li></ol>
<p>Simple things (planks, sticks, torches, rope) you can make anywhere. Tools, furniture and boats must be made at a crafting table.</p>
<p><i>Long ago, carpenters in Egypt and Rome worked at wooden benches like this one, with saws, chisels, mallets and bow drills.</i></p></div>`;
function openStation(kind) { if (kind === 'table') { stationFilter = null; craftPick = null; if (openPanel !== 'inventory') togglePanel('inventory'); else renderPanel(); return; } stationFilter = kind; craftCat = 'All'; if (openPanel !== 'inventory') togglePanel('inventory'); else renderPanel(); }

// ---------- the map and the compass you can hold ----------
// Holding a map shows the land round you in the corner of the screen, with you in the middle; holding a compass shows
// which way home is and how far.
let heldMapT = 0;
function updateHeldThings(dt) {
  const s = heldItem(), id = s && s.id, box = $('heldMap'), line = $('heldCompass');
  if (!box || !line) return;
  box.hidden = id !== 'map'; line.hidden = id !== 'compass';
  if (id === 'compass' && G.camp) {
    const dx = G.camp.spawn[0] - P.x, dz = G.camp.spawn[1] - P.z, d = Math.hypot(dx, dz);
    const rel = Math.atan2(dx, dz) - P.yaw, arrows = ['⬆', '⬈', '➡', '⬊', '⬇', '⬋', '⬅', '⬉'];
    line.textContent = d < 8 ? 'You are home.' : `Home: ${arrows[((Math.round(-rel / (Math.PI / 4)) % 8) + 16) % 8]} ${d > 2000 ? (d / 1000).toFixed(1) + ' km' : Math.round(d) + ' m'}`;
  }
  if (id === 'map' && (heldMapT -= dt) <= 0) {
    heldMapT = 0.5;
    const c = $('heldMapCanvas'), g = c.getContext('2d'), N = c.width, span = 1600 * U;   // 1.6 km across
    const hl = landAt(P.x / KM, P.z / KM), hv = hl ? landView(hl) : null;   // (a picture of the land you're in)
    if (hv && heldBase && heldBase.map === hl) {
      const pic = heldBase.pic, k = pic.width / (hv[2] * KM), sx = (P.x - span / 2 - hv[0] * KM) * k, sz = (P.z - span / 2 - hv[1] * KM) * k, sw = span * k;
      g.imageSmoothingEnabled = false; g.fillStyle = '#2c5c9e'; g.fillRect(0, 0, N, N);
      g.drawImage(pic, sx, sz, sw, sw, 0, 0, N, N);
    } else {
      g.fillStyle = '#3a4a2a'; g.fillRect(0, 0, N, N);
      if (hl && heldAsked !== hl) { heldAsked = hl; mapPicture(world.mapId, 1024, hv).then((pic) => { heldBase = { map: hl, pic }; }); }
    }
    for (const [, c2] of Object.entries(G.cities)) {
      if (!c2.center) continue;
      const x = (c2.center[0] - P.x) / span * N + N / 2, y = (c2.center[1] - P.z) / span * N + N / 2;
      if (x < 0 || y < 0 || x > N || y > N) continue;
      g.fillStyle = '#c8302a'; g.fillRect(x - 3, y - 3, 6, 6); g.fillStyle = '#fff'; g.font = '10px sans-serif'; g.fillText(c2.name, x + 5, y + 3);
    }
    if (G.camp) { const x = (G.camp.spawn[0] - P.x) / span * N + N / 2, y = (G.camp.spawn[1] - P.z) / span * N + N / 2; g.fillStyle = '#ffd040'; g.font = 'bold 13px sans-serif'; g.fillText('⌂', x - 4, y + 4); }
    g.save(); g.translate(N / 2, N / 2); g.rotate(-P.yaw + Math.PI);
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -7); g.lineTo(5, 6); g.lineTo(-5, 6); g.closePath(); g.fill(); g.restore();
  }
}
let heldBase = null, heldAsked = null;

// ---------- the bow ----------
// Hold the bow and click (or press X) to shoot an arrow where you're looking. Arrows fly in an arc and hurt animals.
const arrows = [];
const ARROW_GEO = new THREE.BoxGeometry(0.04, 0.04, 0.6), ARROW_MAT = new THREE.MeshLambertMaterial({ color: 0x8a6a3a });
const SADDLES = ['saddle', 'leatherSaddle', 'silkSaddle', 'clothSaddle'];

// ---------- oracle bones ----------
// Hold an oracle bone and press X: you heat it, it cracks, and you read the answer in the cracks, the way the priests of
// the Shang kings did. The answer points you towards a great city you haven't found yet.
const ORACLE_ASKS = [
  'Will it rain on the millet?', 'Will the hunt go well?', 'Should the king go to war in the spring?', 'Will the new city be lucky?',
  'Will there be a good harvest?', 'Is the river god angry?', 'Will the king\'s journey be safe?', 'Will the baby be born strong?',
];
function readOracleBone() {
  inv.remove('oracleBone', 1); refreshHotbar(); scheduleSave(); sound.play('chop');
  const q = ORACLE_ASKS[Math.floor(Math.random() * ORACLE_ASKS.length)];
  let best = null, bd = 1e18;
  for (const [id, c] of Object.entries(G.cities || {})) { if (G.found.has(id)) continue; const d = Math.hypot(c.center[0] - P.x, c.center[1] - P.z); if (d < bd) { bd = d; best = c; } }
  const dirs = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
  let ans = 'The cracks say: you have found every great city. The heavens are pleased with you!';
  if (best) {
    const a = Math.atan2(best.center[0] - P.x, -(best.center[1] - P.z)), dir = dirs[((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8];
    ans = `The cracks run ${dir}. "Go ${dir}, ${bd > 4000 ? 'a long way' : bd > 1200 ? 'a good way' : 'not far'}, and you will find ${best.name}."`;
  }
  showCard('The oracle bone cracks!', 'Reading the cracks, like a Shang priest', `You asked: "${q}"\n\n${ans}\n\nIn Shang China the priests carved the king's question on the bone, heated it until it cracked, and carved the answer beside the cracks. Over 150,000 oracle bones have been found, and they are the oldest Chinese writing.`);
}
function shootArrow() {
  const quiver = inv.count('quiver') > 0;   // a quiver: arrows without feathers, and they fly further
  if (!quiver && !inv.count('feather') && !inv.count('whiteFeather')) { message('You need feathers to make arrows: keep a feather in your things (chickens drop them), or make a quiver.'); return; }
  const dir = new THREE.Vector3(); camera.getWorldDirection(dir);
  const m = new THREE.Mesh(ARROW_GEO, ARROW_MAT); m.scale.setScalar(U);
  m.position.copy(camera.position).addScaledVector(dir, 0.6 * U);
  scene.add(m);
  arrows.push({ m, v: dir.multiplyScalar((quiver ? 46 : 32) * U), t: 0 });
  sound.play('click'); P.swing = 0.25;
}
function updateArrows(dt) {
  for (let i = arrows.length - 1; i >= 0; i--) {
    const a = arrows[i]; a.t += dt; a.v.y -= 9.8 * U * dt;
    a.m.position.addScaledVector(a.v, dt);
    a.m.lookAt(a.m.position.clone().add(a.v));
    const p = a.m.position, hitM = mobs.find((m) => !m.dead && Math.abs(m.x - p.x) < 0.8 * U && Math.abs(m.z - p.z) < 0.8 * U && p.y > m.y && p.y < m.y + 1.8 * U);
    if (hitM) { hitM.hp -= 4; hitM.flee = 3; sound.play('hit'); if (hitM.hp <= 0) mobDies(hitM); scene.remove(a.m); arrows.splice(i, 1); continue; }
    const hitP = npcs.find((n) => isPerson(n) && n.kind !== 'villager' && !(n.down > 0) && Math.abs(n.x - p.x) < 0.6 * U && Math.abs(n.z - p.z) < 0.6 * U && p.y > n.y && p.y < n.y + 1.9 * U);
    if (hitP) { hitWith(hitP, 4); scene.remove(a.m); arrows.splice(i, 1); continue; }
    if (world.solid(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z)) || a.t > 6) { if (a.t > 6) scene.remove(a.m); else { a.v.set(0, 0, 0); a.stuck = (a.stuck || 0) + dt; } if (a.t > 6 || a.stuck > 4) { scene.remove(a.m); arrows.splice(i, 1); } }
  }
}

// ---------- the automaton ----------
// Hero of Alexandria's automatons were worked by strings wound round a drum: each turn of the drum, one step. Yours
// is told what to do with blocks of orders (forward, turn, up, dig, place, repeat). Place it, click it, put the orders
// together, and press Go.
const AUTO_STEPS = { forward: 'Forward', left: 'Turn left', right: 'Turn right', up: 'Up', down: 'Down', dig: 'Dig in front', place: 'Place in front', repeat: 'Repeat all ×3' };
const automatons = [];
function automatonAt(x, y, z) { let a = automatons.find((o) => o.x === x && o.y === y && o.z === z && !o.running); if (!a) { a = { x, y, z, dir: 0, prog: [], running: false, i: 0, t: 0, block: 3 }; automatons.push(a); } return a; }
function openAutomaton(x, y, z) {
  const a = automatonAt(x, y, z), held = heldItem();
  const render = () => {
    const prog = a.prog.length ? a.prog.map((s, k) => `${k + 1}. ${AUTO_STEPS[s]}`).join('<br>') : '<em>No orders yet: add some below.</em>';
    showDialogue('Automaton', `Orders (${a.prog.length}/24)`, prog, [
      ...Object.entries(AUTO_STEPS).map(([k, t]) => [`+ ${t}`, () => { if (a.prog.length < 24) a.prog.push(k); render(); }]),
      ['Take the last one off', () => { a.prog.pop(); render(); }],
      ['Go!', () => { closeDialogue({}); runAutomaton(a); }],
    ]);
  };
  if (held && ITEM[held.id].block) a.block = ITEM[held.id].block;
  render();
}
function runAutomaton(a) {
  if (!a.prog.length) { message('Give the automaton some orders first.'); return; }
  const steps = []; for (const s of a.prog) if (s !== 'repeat') steps.push(s);
  a.steps = a.prog.includes('repeat') ? [...steps, ...steps, ...steps] : steps;
  a.i = 0; a.t = 0.6; a.running = true;
  message(`The automaton whirs into life… (${a.steps.length} steps; it places ${BLOCKS[a.block].name.toLowerCase()})`);
}
function updateAutomatons(dt) {
  for (const a of automatons) {
    if (!a.running || (a.t -= dt) > 0) continue;
    a.t = 0.6;
    if (world.get(a.x, a.y, a.z) !== B2.automaton) { a.running = false; continue; }
    const s = a.steps[a.i++], [fx, fz] = [[0, 1], [1, 0], [0, -1], [-1, 0]][a.dir];
    const move = (nx, ny, nz) => { if (world.get(nx, ny, nz) === 0 || IS_WATERY[world.get(nx, ny, nz)]) { setBlock(a.x, a.y, a.z, 0); a.x = nx; a.y = ny; a.z = nz; setBlock(a.x, a.y, a.z, B2.automaton); } };
    if (s === 'forward') move(a.x + fx, a.y, a.z + fz);
    else if (s === 'up') move(a.x, a.y + 1, a.z);
    else if (s === 'down') move(a.x, a.y - 1, a.z);
    else if (s === 'left') a.dir = (a.dir + 1) % 4;
    else if (s === 'right') a.dir = (a.dir + 3) % 4;
    else if (s === 'dig') { const b = world.get(a.x + fx, a.y, a.z + fz); if (b && BLOCKS[b].hard >= 0 && b !== 20) { setBlock(a.x + fx, a.y, a.z + fz, 0); const d = BLOCKS[b].drop; if (d && ITEM[d]) dropItem(d, 1, a.x + fx + 0.5, a.y + 0.5, a.z + fz + 0.5, 1); } }
    else if (s === 'place') { if (world.get(a.x + fx, a.y, a.z + fz) === 0) setBlock(a.x + fx, a.y, a.z + fz, a.block); }
    if (a.i >= a.steps.length) { a.running = false; message('The automaton has finished its orders.'); }
  }
}

// ---------- discovering the wonders ----------
const rectDist = (r, px, pz) => Math.max(Math.max(r[0] - px, 0, px - (r[2] + 1)), Math.max(r[1] - pz, 0, pz - (r[3] + 1)));
function siteOf(x, y, z) { const v = world.protected.get(world.idx(x, y, z)); return v === undefined ? null : v; }
let discoverT = 0;
// Florence and Liangzhu are added here rather than in data.js, which is generated and would lose a
// hand-made entry. Florence is much later than everything else in this world — the others are ancient,
// this one is 1500 CE — and Leonardo says so himself when you ask him.
SITE_TEXT.florence = {
  name: 'Florence',
  place: 'Tuscany, Italy',
  date: 'The Renaissance, c. 1500 CE',
  fact: "Florence is where the Renaissance began. Its cathedral is crowned by the biggest brick dome ever built, raised by Filippo Brunelleschi without any scaffolding from the ground — nobody had known how to do it for a thousand years. And in a workshop here lives Leonardo da Vinci, who painted, sculpted, built bridges and filled thousands of pages with machines nobody would build for four hundred years.",
  more: "Leonardo wrote his notes backwards, in mirror writing, so they read properly only in a looking-glass. He left about 7,000 pages behind. In them are a flying machine, a parachute, a diving suit, a tank, a helicopter and a self-propelled cart — and drawings of the human heart so exact that doctors still recognise them. He finished very few of his paintings. He was always more interested in the next question.",
  hello: 'Benvenuto a Firenze!',
  guide: 'Leonardo',
  title: 'Painter, Engineer and Inventor',
};
CITY_INFO.florence = {
  population: 60000,
  when: 'around 1500 CE',
  style: 'roman',
  life: 'We live in tall stone houses along narrow streets, above the shop or the workshop where we work. The wool trade made this city rich, and the Medici bank made it richer.',
  names: ['Lucia', 'Piero', 'Caterina', 'Niccolo', 'Bianca', 'Sandro', 'Giulia', 'Donato', 'Isabella', 'Marco', 'Fiammetta', 'Tomaso'],
  jobs: [
    ['wool dyer', 'I dye cloth in great vats by the river. Florence grew rich on wool: it comes in raw from England and goes out as the finest cloth in Europe.'],
    ['apprentice', "I grind pigments and prepare panels in a master's workshop. Boys start at about twelve and sweep the floor for years before they are let near a brush."],
    ['stonecarver', 'I cut marble from Carrara, up the coast. A block for a statue takes weeks to bring down the mountain and along the river.'],
    ['banker', 'I keep the ledgers. We invented double-entry bookkeeping here: every sum written twice, so the books must balance, and a mistake shows itself.'],
  ],
};
TALK.florence = {
  hello: ['Benvenuto!', 'Buongiorno, traveller.', 'Welcome to Florence!'],
  jobs: {
    'wool dyer': [
      'I dye cloth by the Arno. The whole wool guild works along this river — washing, combing, spinning, weaving and dyeing, each in its own street.',
      'The best red comes from a little insect brought all the way from the east, and it costs more than silver. A cloak dyed with it says more about a man than his name does.',
      'One in three people in this city works in wool somewhere along the line. It is the wool that paid for the cathedral.',
    ],
    apprentice: [
      'I grind colours all day. Blue is the dearest of all: it comes from a stone, lapis lazuli, carried from mountains far away in the east.',
      'Master Leonardo keeps a notebook hanging from his belt and draws in it wherever he goes — a face in the market, a bird turning in the air, water going round a post.',
      'They say he buys caged birds at the market just to open the cages and let them go, so he can watch how they climb away.',
    ],
    stonecarver: [
      'The marble comes from Carrara. Michelangelo goes up there himself to choose his blocks — he says he can see the figure already inside the stone.',
      'The dome above us is brick, not stone: two shells, one inside the other, laid in a herringbone pattern so each ring holds itself up while the mortar sets.',
      'Brunelleschi would not tell anyone how he meant to raise it. He won the commission with an egg: he asked the judges to stand one on end, and when none of them could, he cracked its base on the table.',
    ],
    banker: [
      'We write every sum twice, once owed and once owing. If the two columns do not agree, somebody has made a mistake — and the books will tell you so.',
      'The florin of this city is good anywhere in Europe. A coin people trust is worth more than an army.',
      'The Medici pay for the painters and the builders. It buys them something money cannot: that in five hundred years people will still say their name.',
    ],
  },
};

// Liangzhu is added here rather than in data.js, which is generated and would lose a hand-made entry.
SITE_TEXT.liangzhu = {
  name: 'The Ruins of Liangzhu',
  place: 'Zhejiang, China',
  date: 'c. 3300–2300 BCE',
  fact: 'Liangzhu was a city of jade and water on the marshes south of the Yangtze, five thousand years ago — older than the pyramids of Giza. Its people raised earth walls three miles round and built the oldest dams anywhere in the world to hold back the floods.',
  more: 'Jade is so hard that it cannot be cut. Every piece here was ground down with wet sand, a little at a time, for months on end. The city was abandoned when the water finally won, and lay lost under the rice fields until 1936.',
  hello: 'Nothing is standing here now but the earth and the water.',
  guide: 'nobody',
  title: 'Ruins',
};

// The World Bank is made up for this game (there was never one bank for the whole world), but the bankers in it are
// real: the House of Egibi in Babylon, Pasion of Athens, Caecilius Iucundus of Pompeii, Giovanni de' Medici…
SITE_TEXT.worldBank = {
  name: 'The World Bank',
  place: 'Between the rivers, south of Babylon',
  date: 'Made up for this game',
  fact: "There was never one bank for the whole ancient world. But there were money-changers in every market, and the first banking family we know of lived right here, beside Babylon, about 2,600 years ago: the House of Egibi. They lent silver, kept other people's money safe, and wrote it all down on clay tablets. Here, any money in the world can be changed for any other.",
  more: "The word 'bank' comes from the Italian 'banca', the bench that money-changers sat at in the markets of Florence. In Greek a bank is still called a 'trapeza', a table.",
  hello: 'Welcome, traveller, to the World Bank!',
  guide: 'Nabu',
  title: 'Banker of the House of Egibi',
};

// ---------- money: which city you're in, and your purse on the screen ----------
let moneyHere = null, moneyLast = null, moneyT = 0, moneyShown = '';
function placeAt(x, z) {
  const b = G.placed[BANK_ID];
  if (b && x >= b.rect[0] - 8 && x <= b.rect[2] + 8 && z >= b.rect[1] - 8 && z <= b.rect[3] + 8) return BANK_ID;
  let best = null, bd = Infinity;
  for (const [id, c] of Object.entries(G.cities)) {
    if (!c || !MONEY[id]) continue;
    // The town itself, or close to its great building (not the whole of a big site: your camp is just inside Giza's).
    const p = G.placed[id], d = Math.max(Math.abs(x - c.center[0]), Math.abs(z - c.center[1])) - (c.R + 8);
    const dp = p ? Math.max(Math.abs(x - p.x), Math.abs(z - p.z)) - 24 : Infinity;
    const dd = Math.min(d, dp);
    if (dd <= 0 && dd < bd) { bd = dd; best = id; }
  }
  return best;
}
/// The purse on the screen: the money of the city you're in, or (out in the country) whatever you have most of.
function refreshMoney(force) {
  const here = moneyHere, el = $('moneyPill');
  let cur = MONEY[here] ? here : null;
  if (!cur) { let most = 0; for (const c of Object.keys(MONEY)) { const v = money.has(c) * MONEY[c].v; if (v > most) { most = v; cur = c; } } }
  const key = `${here}|${cur}|${cur ? money.has(cur) : 0}`;
  if (!force && key === moneyShown) return;
  moneyShown = key;
  if (!cur) { el.hidden = here !== BANK_ID; el.innerHTML = '<span class="label">World Bank</span>'; return; }
  el.hidden = false;
  el.innerHTML = `${coinImg(cur, 20)}<b>${money.has(cur).toLocaleString('en')}</b><span class="label">${money.has(cur) === 1 ? MONEY[cur].unit : MONEY[cur].units}${here === BANK_ID ? ' · World Bank' : ''}</span>`;
}
function updateMoney(dt) {
  money.tick(dt);
  moneyT -= dt;
  if (moneyT > 0) return;
  moneyT = 0.5;
  const here = placeAt(P.x, P.z);
  if (here !== moneyHere) { moneyHere = here; if (MONEY[here]) moneyLast = here; }
  {
    // The first time you're in a city (one you've found) after money arrived in the game, a card about it.
    if (here && !G.talked.has('money:intro') && (MONEY[here] ? G.found.has(here) : G.found.has(BANK_ID))) {
      G.talked.add('money:intro');
      const m = MONEY[here];
      showCard('Money has come to Polis World!', m ? `${SITE_TEXT[here].name} · ${m.units}` : 'The World Bank',
        `Every city now has its own money, the money its people really used${m ? `: here it's ${m.units}` : ''}. Get some by selling things to the townspeople: talk to anyone and ask to trade.\n\nThe World Bank, on the island of Sicily in the Mediterranean, changes any money for any other. In Athens, Carthage and Florence, where there was no king, you can own a market stall and put money into ships and companies.\n\nPress G (or tap Money) to see your purse.`);
    }
  }
  refreshMoney();
}

function updateDiscovery(dt) {
  discoverT -= dt;
  if (discoverT > 0) return;
  discoverT = 0.5;
  for (const [id, p] of Object.entries(G.placed)) {
    if (G.found.has(id) || rectDist(p.rect, P.x, P.z) > 9) continue;
    G.found.add(id);
    const t = SITE_TEXT[id];
    addStars(1);
    showCard(`You found ${['giza', 'greatWall'].includes(id) ? 'the ' : ''}${t.name}!`, `${t.place} · ${t.date}`, `${t.fact}` + (t.guide === 'nobody' ? '' : `\n\nLook for ${t.guide} (the gold diamond) to learn more and earn another star.`) + (id === 'atlantis' ? '\n\nIn this game, a narrow shaft in the floor of Poseidon\'s temple leads down to a hidden cave with three relics. Climb down the ladder!' : '')
      + (id === 'liangzhu' ? '\n\nNobody lives here any more. The great mound in the middle held the palace, and there is an altar on top of it. A smaller mound away to the north-west is the kings\' burial ground, with a stair cut down into it. Three great jades are still here somewhere.' : '')
      + (id === 'giza' ? '\n\nThere is a doorway on the north face of the Great Pyramid, nine courses up, with steps leading to it. Inside are the passages to the burial chamber — and the pharaoh\'s treasure. Take a torch.' : '')
      + (id === BANK_ID ? '\n\nInside, eight money-changers at their counters will change any money in the world for any other, and buy gold and treasure from you.' : '')
      + (MONEY[id] ? `\n\nMoney here: ${MONEY[id].units}. ${MONEY[id].merchant[0]}, the market trader (the gold coin), buys and sells, and ${MONEY[id].clerk[0]}, the ${MONEY[id].clerk[1].replace(/^The /, '').replace(/^./, (c) => c.toLowerCase())} (the purple crown), has paid work.` : ''));
    return;
  }
  // The famous buildings inside each city: a note the first time you walk up to one.
  for (const [id, city] of Object.entries(G.cities)) {
    if (!city || !city.monuments) continue;
    for (const m of city.monuments) {
      const key = 'm:' + m.name;
      if (G.found.has(key) || Math.hypot(m.x - P.x, m.z - P.z) > 11) continue;
      G.found.add(key);
      message(`${m.name} · ${SITE_TEXT[id]?.name ?? ''}`);
      scheduleSave();
      return;
    }
  }
  // Battles and other great events: a card (and a star) the first time you reach each one's marker stone.
  const ne = events && events.nearest(P.x, P.z);
  if (ne && ne.d < 24 && !G.found.has('ev:' + ne.e.id)) {
    const e = ne.e;
    G.found.add('ev:' + e.id); addStars(1);
    const who = e.kind === 'land' ? `\n\nWatch the ${ARMIES[e.sides[0]].name} and the ${ARMIES[e.sides[1]].name} re-enact it.` : e.kind === 'sea' ? `\n\nWatch the fleets re-enact it: ${FLEETS_OF[e.sides[0]].name} against ${FLEETS_OF[e.sides[1]].name}.` : '';
    showCard(e.name, `${e.date} · ${e.kind === 'event' ? 'A turning point in history' : 'A great battle'}`, e.text + who);
    return;
  }
  // The ships: a card about each kind the first time you get close to one — the warships out at sea, and the
  // working boats tied up in the ports.
  const ns = ships && ships.nearest(P.x, P.z);
  if (ns && ns.d < 40 && !G.found.has('ship:' + ns.s.type)) {
    const t = ns.s.t;
    G.found.add('ship:' + ns.s.type); addStars(1);
    const where = t.yours ? 'Yours, and nobody else\'s' : `${t.civil ? 'In the port of' : 'Warship ·'} ${SITE_TEXT[ns.s.city]?.name ?? ''}`;
    showCard(`You spotted ${t.title.replace(/^An? /, (a) => a.toLowerCase())}!`, where,
      t.body + '\n\nSwim up to its side and press Space (or the jump button) to climb aboard. Then walk to the stern and press X to take the steering oars yourself.');
    return;
  }
  const cy = G.canyon;
  if (cy && !G.found.has('_canyon') && P.x >= cy.rect[0] && P.x <= cy.rect[2] && P.z >= cy.rect[1] && P.z <= cy.rect[3] && P.y < WL + 12) {
    G.found.add('_canyon'); addStars(1);
    showCard(`You found ${CANYON_TEXT.name}!`, CANYON_TEXT.place, CANYON_TEXT.body);
    return;
  }
  const rs = G.relicSpots;
  if (rs && rs.length && !G.found.has('_cave')) {
    const mx = rs.reduce((a, r) => a + r.x, 0) / rs.length, mz = rs.reduce((a, r) => a + r.z, 0) / rs.length;
    if (Math.hypot(P.x - mx, P.z - mz) < 9 && P.y < rs[0].y + 4) { G.found.add('_cave'); addStars(1); showCard(CAVE_TEXT.name, CAVE_TEXT.place, CAVE_TEXT.body); }
  }
}
function addStars(n, why) { sound.play('star'); G.stars += n; if (why) toast(why); refreshHud(); scheduleSave(); }

// ---------- the player ----------
function blockTop(b) { return BLOCKS[b].topY ?? 1; }
function collides(x, y, z) {
  for (let by = Math.floor(y - 0.5); by <= Math.floor(y + 1.79 * U); by++)
    for (let bz = Math.floor(z - 0.3 * U); bz <= Math.floor(z + 0.3 * U); bz++)
      for (let bx = Math.floor(x - 0.3 * U); bx <= Math.floor(x + 0.3 * U); bx++) {
        const b = world.get(bx, by, bz);
        if (!IS_SOLID[b]) continue;
        const S = SHAPED[b];
        if (S) {
          // A shaped block: only its own boxes are in the way (so you can walk up stairs and stand on a slab).
          for (const q of S.wall || S.boxes) if (x + 0.3 * U > bx + q[0] / 16 && x - 0.3 * U < bx + q[3] / 16 && z + 0.3 * U > bz + q[2] / 16 && z - 0.3 * U < bz + q[5] / 16 && y < by + q[4] / 16 && y + 1.8 * U > by + q[1] / 16) return true;
          // A pane (glass) also reaches out to whatever it joins on to, so you can't slip past it.
          if (S.connect === 'pane') for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nb = world.get(bx + dx, by, bz + dz);
            if (!(SHAPED[nb]?.connect === 'pane' || (IS_CUBE[nb] && !IS_CUT[nb]))) continue;
            const x0 = bx + (dx === 1 ? 0.5 : dx === -1 ? 0 : 0.44), x1 = bx + (dx === 1 ? 1 : dx === -1 ? 0.5 : 0.56), z0 = bz + (dz === 1 ? 0.5 : dz === -1 ? 0 : 0.44), z1 = bz + (dz === 1 ? 1 : dz === -1 ? 0.5 : 0.56);
            if (x + 0.3 * U > x0 && x - 0.3 * U < x1 && z + 0.3 * U > z0 && z - 0.3 * U < z1 && y < by + 1 && y + 1.8 * U > by) return true;
          }
          continue;
        }
        if (y < by + blockTop(b) && y + 1.8 * U > by) return true;
      }
  return !!ships && ships.solid(x, y, z);   // a warship's hull, and its deck to stand on
}
function updatePlayer(dt) {
  if (G.hover && DEBUG_PAGE) { P.vx = P.vy = P.vz = 0; playerBody.g.position.set(P.x, P.y, P.z); return; }   // (testing: hang in the air for overview pictures)
  const k = input.keys;
  let fwd = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
  let side = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
  if (input.mode === 'touch') { fwd = input.joy.y; side = input.joy.x; }
  if (openPanel || dialogueOpen) { fwd = 0; side = 0; }
  if (P.steering) { fwd = 0; side = 0; }   // at the steering oars your hands are full: W A S D sails the ship instead
  if (P.ride) { updateRide(dt, fwd, side); return; }   // in the saddle, W A S D rides
  if (machines && machines.riding) { driveMachine(dt, fwd, side); return; }   // in one of Leonardo's machines
  const amt = Math.min(Math.hypot(fwd, side), 1);
  const fx0 = Math.floor(P.x), fz0 = Math.floor(P.z);
  const feet = world.get(fx0, Math.floor(P.y + 0.4 * U), fz0);
  P.water = IS_WATERY[feet] === 1 || IS_WATERY[world.get(fx0, Math.floor(P.y + 1.2 * U), fz0)] === 1;
  const lo = world.get(fx0, Math.floor(P.y + 0.2 * U), fz0), hi = world.get(fx0, Math.floor(P.y + 1.2 * U), fz0);
  P.ladder = !!(BLOCKS[lo].climb || BLOCKS[hi].climb);
  // A drainer vine holds you up like a ladder, but it drinks your health while you hang on.
  if (lo === 160 || hi === 160) {
    P.vineT = (P.vineT ?? 1.2) - dt;
    if (P.vineT <= 0) { P.vineT = 3; hurt(1, null); if (!G.talked.has('_vine')) { G.talked.add('_vine'); message('Drainer vines are good for climbing, but they drain your health while you hold on. Climb fast!'); } }
  } else P.vineT = 1.2;
  const flowV = P.water ? currentAt(fx0, Math.floor(P.y + 0.4 * U), fz0) : [0, 0, 0];
  const sprint = k.has('ShiftLeft') || k.has('ShiftRight');
  const suit = G.worn && G.worn.head === 'divingSuit';   // Leonardo's diving hood: walk the sea bed, and quicker under water
  const tarry = BLOCKS[world.get(fx0, Math.floor(P.y - 0.3 * U), fz0)]?.sticky;   // natural tar sticks to your feet
  if (tarry && !G.talked.has('_tar')) { G.talked.add('_tar'); message('Sticky! This is natural tar, oozing out of the ground. It slows you down — but dig some up: it makes torches and seals ships.'); }
  const slow = (jungle ? jungle.state.slow : 1) * (tarry ? 0.4 : 1) * (P.heldUntil > performance.now() ? 0.12 : 1);   // (and a boa's squeeze)   // sponge leeches make you slow and heavy
  const speed = (P.water ? (suit ? 3.8 : 2.6) : sprint ? 6.4 : 4.3) * (G.hunger <= 0 ? 0.7 : 1) * slow * U;
  let vx = 0, vz = 0;
  if (amt > 0.08) {
    const sy = Math.sin(P.yaw), cy = Math.cos(P.yaw);
    // Forward is where the camera looks.
    const fx2 = sy, fz2 = cy, rx = -cy, rz = sy;
    vx = (fx2 * fwd + rx * side) / Math.max(amt, 1e-3) * amt * speed;
    vz = (fz2 * fwd + rz * side) / Math.max(amt, 1e-3) * amt * speed;
    P.heading = Math.atan2(vx, vz);
    P.walk += dt * 9 * amt;
    breaking = null;
  } else P.walk = 0;
  // Running water carries you along.
  vx += flowV[0] * 2.2 * U; vz += flowV[2] * 2.2 * U;
  // A flash flood (or anything else) shoving you along.
  if (P.pushT > 0) { P.pushT -= dt; vx += P.pushX; vz += P.pushZ; P.vx = vx; P.vz = vz; }
  P.vx += (vx - P.vx) * Math.min(dt * (P.water ? 6 : 14), 1);
  P.vz += (vz - P.vz) * Math.min(dt * (P.water ? 6 : 14), 1);
  // Gravity, jumping, swimming and climbing.
  if (P.ladder) {
    const up = k.has('Space') || (input.mode === 'touch' ? false : fwd > 0.5 && blockedAhead()), down = k.has('ShiftLeft') || k.has('ShiftRight') || fwd < -0.5;
    P.vy = (up ? 3.2 : down ? -3.2 : -0.6) * U;
    P.ground = false;
  } else if (P.water) {
    // Water holds you up: you sink slowly, and Space swims you up. Falling water pushes you down.
    P.vy += ((k.has('Space') ? 5 : -1.6) * dt * 4 + flowV[1] * dt * 14) * U;
    P.vy *= Math.max(0, 1 - dt * 1.5);
    P.vy = Math.max(-3 * U, Math.min(P.vy, 4 * U));
    // Look down and swim forward (or hold Shift) to dive; look up to come back up.
    const diving = k.has('ShiftLeft') || k.has('ShiftRight');
    if (amt > 0.08) P.vy += Math.sin(P.pitch) * fwd * dt * 12 * U;
    if (diving) P.vy -= dt * 10 * U;
    if (suit && !k.has('Space')) P.vy -= dt * 9 * U;   // the hood's weights keep you down on the bottom
    P.vy = Math.max(-3.5 * U, Math.min(P.vy, 4 * U));
    if (!k.has('Space') && !diving && !suit && !(amt > 0.08 && P.pitch < -0.3) && world.get(Math.floor(P.x), Math.floor(P.y + 1.5 * U), Math.floor(P.z)) === 0) P.vy = Math.max(P.vy, 0) * 0.5;
  } else {
    P.vy -= 28 * U * dt;
    if (P.ground && k.has('Space')) { P.vy = 8.6 * U * Math.max(0.7, slow); P.ground = false; sound.play('jump'); }
    // Holding Leonardo's parachute, you float down instead of falling.
    if (!P.ground && P.vy < -2.4 * U && heldItem()?.id === 'parachute') {
      P.vy = -2.4 * U; P.chute = true;
      if (!G.talked.has('_chute')) { G.talked.add('_chute'); addStars(1, 'You floated down under Leonardo\'s parachute!'); }
    }
  }
  // Move one axis at a time; step up one block automatically.
  for (const axis of ['x', 'z']) {
    const step = (axis === 'x' ? P.vx : P.vz) * dt;
    if (!step) continue;
    const nx = axis === 'x' ? P.x + step : P.x, nz = axis === 'z' ? P.z + step : P.z;
    if (!collides(nx, P.y, nz)) { P.x = nx; P.z = nz; }
    else if ((P.ground || P.water) && !collides(nx, P.y + 1.05, nz) && !collides(P.x, P.y + 1.05, P.z)) {
      // A step up (only one block: two-block walls are too tall to walk up).
      let top = P.y + 1.05;
      while (top > P.y && !collides(nx, top - 0.05, nz)) top -= 0.05;
      // Your eyes rise smoothly onto the step instead of jumping up a whole block in one frame.
      P.eyeLag = Math.max(-1.2 * U, (P.eyeLag || 0) - (top - P.y));
      P.y = top; P.x = nx; P.z = nz;
    }
  }
  const ny = P.y + P.vy * dt;
  if (collides(P.x, ny, P.z)) {
    if (P.vy < 0) {
      // Land exactly on the surface (a search between where you were and where you'd fall to). Landing to the nearest
      // centimetre used to leave you hovering a little, so you'd drop and land again every few frames: a shiver, and
      // sometimes no step-up because you weren't "on the ground" that frame.
      P.ground = true;
      if (!collides(P.x, P.y, P.z)) { let lo = ny, hi = P.y; for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2; if (collides(P.x, m, P.z)) lo = m; else hi = m; } P.y = hi; }
      else { let y = ny; while (collides(P.x, y, P.z) && y < ny + 2) y += 0.01; P.y = y; }
    }
    P.vy = 0;
  } else { P.y = ny; P.ground = false; }
  P.x = Math.max(1, Math.min(world.n - 1, P.x)); P.z = Math.max(1, Math.min(world.n - 1, P.z));
  if (P.y < -10) setOnGround(P.x, P.z);
  // Body.
  const b = playerBody;
  b.g.position.set(P.x, P.y, P.z);
  b.g.rotation.y = G.firstPerson ? P.yaw : angleLerp(b.g.rotation.y, P.heading ?? b.g.rotation.y, Math.min(dt * 12, 1));
  const sw = P.walk ? Math.sin(P.walk) * 0.75 : 0;
  b.legs[0].rotation.x = sw; b.legs[1].rotation.x = -sw; b.arms[0].rotation.x = -sw;
  if (breaking || P.swing > 0) { P.swing = Math.max(0, P.swing - dt); b.arms[1].rotation.x = breaking ? -1.3 + Math.sin(performance.now() / 60) * 0.6 : -1.6 * Math.sin(P.swing / 0.25 * Math.PI); }
  else b.arms[1].rotation.x = sw;
}
function blockedAhead() { const x = P.x + Math.sin(P.yaw) * 0.45 * U, z = P.z + Math.cos(P.yaw) * 0.45 * U; return collides(x, P.y + 0.05, z) || BLOCKS[world.get(Math.floor(x), Math.floor(P.y + 0.5 * U), Math.floor(z))].climb === true; }
const angleLerp = (a, b, t) => { let d = ((b - a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; return a + d * t; };

let shake = 0;
function updateCamera(dt) {
  if (P.eyeLag) { P.eyeLag *= Math.exp(-dt * 14); if (P.eyeLag > -0.002) P.eyeLag = 0; }
  const head = new THREE.Vector3(P.x, P.y + 1.62 * U + (P.eyeLag || 0), P.z);
  const dir = new THREE.Vector3(Math.sin(P.yaw) * Math.cos(P.pitch), Math.sin(P.pitch), Math.cos(P.yaw) * Math.cos(P.pitch));
  let fp = G.firstPerson;
  if (!fp) {
    // Back off behind your head until something solid is in the way.
    const back = dir.clone().negate();
    let d = 0.4 * U, allowed = G.camDist * U;
    while (d < G.camDist * U) { const q = head.clone().addScaledVector(back, d); const bb = world.get(Math.floor(q.x), Math.floor(q.y), Math.floor(q.z)); if (IS_CUBE[bb] && !IS_CUT[bb]) { allowed = Math.max(d - 0.35, 0.3); break; } d += 0.25; }
    camCur = allowed < camCur ? allowed : camCur + (allowed - camCur) * Math.min(dt * 3, 1);
    if (camCur < 1.1 * U) fp = true;
    else camera.position.copy(head).addScaledVector(back, camCur).add(new THREE.Vector3(0, 0.25 * U, 0));
  }
  if (fp) camera.position.copy(head);
  playerBody.g.visible = !fp;
  // The hand bobs as you walk and swings when you dig, hit or build.
  fpHand.visible = fp && !D.mode;
  if (fp) {
    const bob = P.walk ? Math.sin(P.walk) : 0, sw = breaking ? Math.sin(performance.now() / 70) * 0.5 + 0.5 : P.swing > 0 ? Math.sin(P.swing / 0.25 * Math.PI) : 0;
    fpHand.position.set(0.3 + bob * 0.02, -0.3 - Math.abs(bob) * 0.025 - sw * 0.04, -0.9 - sw * 0.06);
    fpHand.rotation.set(0.25 - sw * 0.9, -0.18, sw * 0.15);
    // A weapon's own moves (December 21): a thrust or a stab straight out, a slash across, a throw over the shoulder.
    if (P.attack) {
      const k = 1 - P.attack.t / P.attack.dur, out = Math.sin(k * Math.PI);
      if (P.attack.kind === 'thrust' || P.attack.kind === 'stab') { fpHand.position.z -= out * 0.55; fpHand.position.x -= out * 0.12; fpHand.rotation.set(0.25 - out * 1.35, -0.18 + out * 0.1, 0); }
      else if (P.attack.kind === 'slash') { fpHand.position.x = 0.45 - k * 0.8; fpHand.position.y += out * 0.12; fpHand.rotation.set(0.25 - out * 0.6, 0.9 - k * 1.8, -0.5 + k * 1.0); }
      else if (P.attack.kind === 'throw') { fpHand.position.y += (k < 0.4 ? k : 0.4 - (k - 0.4)) * 0.4; fpHand.position.z -= (k > 0.4 ? (k - 0.4) * 0.9 : -k * 0.3); fpHand.rotation.x = 0.25 - (k > 0.4 ? 1.2 : -0.6) * out; }
      else if (P.attack.kind === 'draw') { fpHand.position.z += out * 0.12; }
    } else if (weaponHold !== null) { const held = Math.min(1, (performance.now() - weaponHold) / 350); fpHand.position.z += held * 0.15; fpHand.rotation.x = 0.25 + held * 0.4; }   // (drawing back to stab)
  }
  camera.lookAt(camera.position.clone().add(dir));
  if (shake > 0) { shake = Math.max(0, shake - dt); const s = shake * 0.3; camera.position.x += (Math.random() - 0.5) * s; camera.position.y += (Math.random() - 0.5) * s; }
  sky.position.copy(camera.position);
}
let camCur = 5.5 * U;

// ---------- day and night ----------
let localLight = 1, localT = 0;
const SUN_STEP = Math.PI / 720;
const _toSun = new THREE.Vector3(), _sx = new THREE.Vector3(), _sy = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _target = new THREE.Vector3();
const C = (r, g, b) => new THREE.Color(r, g, b);
/// The weather turns on its own: long dry spells, then it clouds over, rains, and clears again.
/// Everything is measured on the game clock, so it doesn't rain for an hour while you read a card.
function updateWeather(dt) {
  // On a world that has been played for days, the clock is already high: set the first spell from now.
  if (W.next < 0) { W.next = G.clock + 120 + Math.random() * 480; return; }
  // (In a friend's world, their computer decides the weather and sends it.)
  if (G.clock >= W.next && !guestWorld) {
    if (W.want > 0) {
      // The rain is passing. Dry for a good while before the next one.
      W.want = 0;
      W.next = G.clock + 420 + Math.random() * 900;
    } else {
      // A shower, a steady rain, or now and then a proper downpour.
      const r = Math.random();
      W.want = r < 0.45 ? 0.35 : r < 0.85 ? 0.7 : 1;
      W.next = G.clock + (W.want < 0.4 ? 25 + Math.random() * 35 : 60 + Math.random() * 110);
      if (!G.talked.has('_rain')) {
        G.talked.add('_rain');
        message('It\'s starting to rain. Stand under a roof and listen to it.');
      }
    }
  }
  // It comes on and goes off gradually, never in a snap.
  const want = jungle && jungle.state.inside ? 1 : W.want;   // in Hugh's megajungle it never stops raining
  const rate = (want > W.now ? (want === 1 && W.want < 1 ? 0.2 : 0.055) : 0.085) * dt;
  W.now += Math.max(-rate, Math.min(rate, want - W.now));
  look.rain = W.now;
}

function updateDaylight(dt) {
  // Time stands still while you read a card or look at your things, except when friends are here: it's their day too.
  G.clock += dt * ((openPanel || dialogueOpen) && !together() ? 0 : 1);
  updateWeather(dt);
  const hour = (G.clock % 1440) / 60;
  let light = 1;
  if (hour < 5 || hour >= 20) light = 0.38; else if (hour < 7) light = 0.38 + (hour - 5) / 2 * 0.62; else if (hour >= 18) light = 1 - (hour - 18) / 2 * 0.62;
  light *= 1 - W.now * 0.3;          // a grey sky under the rain
  const dayK = Math.max(0, (light - 0.38) / 0.62);   // (at night the rain can't make it any darker than night)
  const warm = Math.max(0, 1 - Math.abs(hour - 6.5) / 1.5) + Math.max(0, 1 - Math.abs(hour - 18.8) / 1.5);
  const warmK = Math.min(warm, 1) * (1 - W.now * 0.8);
  // The sun gives the light (and the shadows) from first light until dusk is nearly over; then the moon does. The swap
  // happens when the light is dim, so the shadows don't jump in broad daylight.
  const up = hour >= 5 && hour < 19.8;
  const rain = Math.min(W.now, 1);
  // The sun moves in small steps (a quarter of a degree, about once a second), not every frame: a shadow map that turns a
  // tiny bit each frame makes every shadow edge crawl and shimmer.
  const arc = Math.round(Math.PI * (up ? (hour - 6) / 12 : (((hour + 6) % 24) / 12)) / SUN_STEP) * SUN_STEP;
  const toSun = _toSun.set(Math.cos(arc), Math.max(Math.sin(arc), 0.28), 0.45).normalize();
  // The shadow follows you, but only in whole shadow-map texels (measured across the sun's view), so the shadows stay
  // perfectly still as you walk instead of jumping every few steps.
  const texel = gfx.settings.shadowR * 2 / gfx.settings.shadow;
  _sx.crossVectors(_up, toSun).normalize(); _sy.crossVectors(toSun, _sx);
  const u = Math.round((_sx.x * P.x + _sx.y * P.y + _sx.z * P.z) / texel) * texel;
  const v = Math.round((_sy.x * P.x + _sy.y * P.y + _sy.z * P.z) / texel) * texel;
  const w = toSun.x * P.x + toSun.y * P.y + toSun.z * P.z;
  const target = _target.set(0, 0, 0).addScaledVector(_sx, u).addScaledVector(_sy, v).addScaledVector(toSun, w);
  sun.position.copy(target).addScaledVector(toSun, 1200 * U);   // (high enough over the tallest mountain to catch every shadow near you)
  sun.target.position.copy(target);
  sun.color = C(1, 0.96, 0.88).lerp(C(1, 0.66, 0.4), warmK * 0.85);
  if (!up || dayK < 0.05) sun.color = C(0.6, 0.68, 1);
  sun.intensity = 0.35 + 2.4 * dayK;
  localT -= dt;
  if (localT <= 0) { localT = 0.25; localGoal = world.skyLight(Math.floor(P.x), Math.floor(P.y + 1.5 * U), Math.floor(P.z)); }
  localLight += (localGoal - localLight) * Math.min(dt * 1.5, 1);
  const adapt = 0.55 + 0.45 * localLight;
  hemi.intensity = (0.35 + 1.25 * dayK) * adapt;
  hemi.color = C(0.55, 0.64, 1).lerp(C(0.78, 0.86, 1), dayK);
  hemi.groundColor = C(0.25, 0.22, 0.2).lerp(C(0.45, 0.38, 0.3), dayK);
  if (rain > 0.01) { hemi.color.lerp(C(0.62, 0.66, 0.72), rain * 0.72); sun.intensity *= 1 - rain * 0.72 * 0.45; }
  // Under a thunderstorm it gets properly gloomy, so the lightning has something to light up.
  const dark = storm.dark;
  if (dark > 0.001) { hemi.intensity *= 1 - 0.32 * dark * (0.4 + 0.6 * dayK); sun.intensity *= 1 - 0.5 * dark * dayK; }
  // ----- the sky (linear light; these land on the intended screen colours after the tone curve) -----
  // Where the sun and moon really are: unlike the light that casts shadows, these go all the way down to the horizon.
  const sArc = Math.PI * (hour - 6) / 12, nArc = Math.PI * (((hour + 6) % 24) - 0) / 12;
  const sunDir = _sunDir.set(Math.cos(sArc), Math.sin(sArc), 0.42).normalize();
  const moonDir = _moonDir.set(Math.cos(nArc), Math.sin(nArc), 0.3).normalize();
  const night = 1 - dayK;
  const zenith = C(0.0136, 0.0167, 0.0402).lerp(C(0.061, 0.173, 0.71), dayK);
  const horizon = C(0.0256, 0.0316, 0.0652).lerp(C(0.264, 0.6, 1.4), dayK);
  // At sunrise and sunset the whole low sky warms, and the horizon on the sun's side glows orange and pink.
  horizon.lerp(C(0.95, 0.42, 0.22), warmK * 0.55 * (0.25 + 0.75 * dayK));
  zenith.lerp(C(0.09, 0.12, 0.38), warmK * 0.35 * dayK);
  if (rain > 0.01) {
    const g = 0.3 + 0.7 * dayK;   // a grey lid of cloud; slate-blue and much darker in a thunderstorm, lighter low down
    zenith.lerp(C(0.124, 0.139, 0.165).lerp(C(0.066, 0.076, 0.104), dark).multiplyScalar(g), rain * 0.8);
    horizon.lerp(C(0.228, 0.254, 0.294).lerp(C(0.15, 0.165, 0.205), dark).multiplyScalar(g), rain * 0.8);
  }
  shared.uZenith.value.copy(zenith); shared.uHorizon.value.copy(horizon);
  shared.uGround.value.copy(horizon).multiplyScalar(0.55);
  shared.uWarmCol.value.setRGB(1.0, 0.24, 0.09).lerp(C(0.95, 0.35, 0.55), 0.25);
  shared.uWarm.value = warmK * (0.25 + 0.75 * dayK);
  shared.uSunDir.value.copy(sunDir);
  const sunUp = Math.max(0, Math.min(1, (sunDir.y + 0.04) / 0.12));
  shared.uSunGlow.value.copy(sun.color).multiplyScalar((0.32 + warmK * 0.5) * sunUp * (1 - rain * 0.85));
  shared.uSunDisk.value.setRGB(60, 54, 44).lerp(C(48, 20, 6), warmK).multiplyScalar(sunUp * (1 - rain));
  shared.uNight.value = Math.max(0, Math.min(1, (night - 0.25) / 0.6)) * (1 - rain);
  shared.uMoonDir.value.copy(moonDir);
  // The moon's phase changes from night to night: full, then a fat half, then back.
  const day = Math.floor(G.clock / 1440), ph = 1.25 * (1 - Math.cos(day * 0.6)) / 2;
  _side.crossVectors(_up, moonDir).normalize();
  shared.uMoonLit.value.copy(moonDir).negate().multiplyScalar(Math.cos(ph)).addScaledVector(_side, Math.sin(ph)).normalize();
  _starM.makeRotationAxis(_axis.set(0.2, 0.9, 0.38).normalize(), G.clock / 1440 * Math.PI * 2);
  shared.uStarRot.value.setFromMatrix4(_starM);
  // Clouds: a few on a fine day, more on some days than others, a grey lid when it rains. They drift with the wind.
  shared.uCover.value = Math.min(1, 0.4 + 0.12 * Math.sin(day * 1.7 + 0.5) + rain * 0.62);
  shared.uWind.value.x += dt * 9; shared.uWind.value.y += dt * 3.5;
  const cloudSun = shared.uCloudSun.value;
  if (sunDir.y > -0.1) {
    shared.uCloudSunDir.value.copy(sunDir).setY(Math.max(sunDir.y, 0.04)).normalize();
    cloudSun.setRGB(2.6, 2.45, 2.2).lerp(C(2.6, 1.05, 0.45), warmK).multiplyScalar(Math.max(0.03, sunUp) * (1 - rain * 0.75) * (1 - 0.6 * dark));
  } else {
    shared.uCloudSunDir.value.copy(moonDir);
    cloudSun.setRGB(0.06, 0.07, 0.1);
  }
  shared.uCloudAmb.value.copy(zenith).multiplyScalar(1.6).lerp(C(0.42, 0.43, 0.46).multiplyScalar(0.25 + 0.75 * dayK), rain * 0.6).multiplyScalar(1 - 0.4 * dark).addScalar(0.01);
  // A rainbow, for a little while after a shower, if the sun is out and low enough.
  rainbowT = W.want > 0 ? 1 : Math.max(0, rainbowT - dt / 90);
  shared.uRainbow.value = (W.want === 0 && rainbowT > 0 && W.now < 0.25 && sunDir.y > 0.05 && sunDir.y < 0.7) ? Math.min(rainbowT * 1.6, 1) * (1 - W.now * 4) : 0;
  look.day = dayK; look.warm = warm; look.horizon.copy(horizon);
  // What the drifting smoke and falling leaves are lit by, and how big a point looks on screen.
  look.light.copy(hemi.color).multiplyScalar(hemi.intensity * 0.42).add(_lc2.copy(sun.color).multiplyScalar(sun.intensity * 0.22));
  look.px = gfx.pixelHeight / (2 * Math.tan(camera.fov * Math.PI / 360));
  // Water: its colour follows the daylight, and with your eyes under water everything fades into blue close by.
  const deep = C(0.02, 0.17, 0.36).multiplyScalar(0.15 + 0.85 * dayK);
  shared.uDeep.value.copy(deep); shared.uDay.value = 0.12 + 0.88 * dayK;
  shared.uSunCol.value.copy(sun.color).multiplyScalar(dayK);
  shared.uSkyCol.value.copy(horizon); shared.uSkyTop.value.copy(zenith);
  const cx = Math.floor(camera.position.x), cy = Math.floor(camera.position.y), cz = Math.floor(camera.position.z), cb = world.get(cx, cy, cz);
  const under = IS_WATERY[cb] === 1 && camera.position.y < cy + waterHeight(cb, world.get(cx, cy + 1, cz)) - 0.02;
  shared.uCamUnder.value = under ? 1 : 0;
  look.under = under;
  // Haze: thin at noon, thicker at dawn (morning mist in the valleys), thick in the rain, and always closing in
  // just before the edge of the land that has been drawn.
  const mist = Math.max(0, 1 - Math.abs(hour - 6.3) / 1.8);
  // (all measured in metres, and turned into blocks: U to a metre)
  shared.uFogDensity.value = (0.0005 + 0.0035 * mist + 0.0055 * rain) / U;
  shared.uFogBase.value = WL + (2 + (1 - mist) * 14) * U; shared.uFogFall.value = 0.035 / U;
  scene.fog.color.copy(horizon);
  if (under) {
    const suit = G.worn && G.worn.head === 'divingSuit';
    scene.fog.color.copy(deep).multiplyScalar(0.9 * localLight + 0.1); const depthM = Math.max(0, (WL - camera.position.y) / U);   // (deeper down, the light fades: you see less far)
    scene.fog.near = (suit ? 4 : 0.5) * U; scene.fog.far = Math.max(8, (18 + 22 * dayK * localLight) * (suit ? 2.4 : 1) - depthM * 0.5) * U;
    if (suit && !G.talked.has('_dive')) { G.talked.add('_dive'); addStars(1, 'You walked under the sea in Leonardo\'s diving hood!'); }
    shared.uFogMode.value = 1;
  } else if (jungle && jungle.state.mist) { scene.fog.color.setRGB(0.78, 0.78, 0.74); scene.fog.near = 1.5; scene.fog.far = 9; shared.uFogMode.value = 1; }   // a swarm of mist mimic moths
  else { scene.fog.near = viewChunks * CS * 0.66; scene.fog.far = viewChunks * CS * 1.06; shared.uFogMode.value = 0; }
  shared.uFogNear.value = scene.fog.near; shared.uFogFar.value = scene.fog.far; shared.uFogFlat.value.copy(scene.fog.color);
  if (farland && shared.uFogMode.value === 0) { shared.uFogNear.value = 1400; shared.uFogFar.value = 3600; scene.fog.near = 200; scene.fog.far = 1600; }
  if (far2 && shared.uFogMode.value === 0) { shared.uFogNear.value = 30000; shared.uFogFar.value = 85000; scene.fog.near = 3000; scene.fog.far = 85000; }
  if (farland) farland.update();
  $('underwater').hidden = !under;
  shared.uTime.value += dt;
  shared.uRain.value = rain;
  // Things dry off slowly after the rain stops.
  shared.uWet.value += ((W.now > 0.05 ? 1 : 0) - shared.uWet.value) * Math.min(1, dt * (W.now > 0.05 ? 0.05 : 0.012));
  shared.uProjM.value.copy(camera.projectionMatrix);
  const torch = heldItem()?.id === 'torch';
  shared.uHand.value.set(P.x, P.y + 1.5 * U, P.z, torch ? 9 * U : 0);
  // ----- the finished picture: how bright, what colour, how much sunbeam -----
  const gr = gfx.grade, beams = gfx.beams;
  gr.exposure = 1.1 * (1 + 0.45 * night) * (1 + 0.55 * (1 - localLight)) * (under ? 1.15 : 1);
  gr.tint.setRGB(1, 1, 1).lerp(C(1.08, 1.0, 0.88), warmK * 0.8 * dayK).lerp(C(0.86, 0.93, 1.12), night * 0.8);
  gr.sat = 1.1 - rain * 0.18 - night * 0.15 - dark * 0.08;
  gr.bloom = 0.04 + night * 0.025;
  beams.dir.copy(toSun);
  beams.color.copy(sun.color).multiplyScalar(sun.intensity);
  beams.density = under ? 0.03 : up ? (0.003 + 0.009 * warmK + 0.008 * mist) * Math.min(1, dayK * 1.5) * (1 - rain * 0.85) : 0;
  beams.under = under ? 1 : 0;
  if (under) {
    beams.color.multiply(C(0.35, 0.75, 0.95));
    let sy = cy; while (sy < H - 1 && IS_WATERY[world.get(cx, sy + 1, cz)]) sy++;
    beams.waterY = sy + waterHeight(world.get(cx, sy, cz), world.get(cx, sy + 1, cz));
  }
  beams.maxDist = under ? 28 * U : gfx.settings.shadowR;
  beams.ext = (under ? 0.06 : 0.008) / U;
  beams.g = under ? 0.5 : 0.7;
  updateStorm(dt, under);
}
let rainbowT = 0;

// ---------- thunderstorms ----------
// In a real downpour the sky goes dark, and now and then lightning strikes somewhere in view: a jagged white-hot bolt
// from the clouds to the ground, a flash that lights up the clouds round it and the land below, and thunder rolling in
// a moment later (sound is slower than light: about a third of a kilometre a second). Some flashes stay inside the
// clouds and only light them up from within.
const storm = { t: 10, flash: 0, ft: 9, dark: 0, sheet: false, warm: false };
/// A little random-number maker that gives the same numbers for the same seed (mulberry32).
function seededN(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// The bolt: ribbons that always turn their face to you, each with a white-hot core and a violet glow round it.
const boltMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  uniforms: { uK: { value: 0 }, uPx: { value: 0.002 } },
  // prof: which side (-1 or 1), how bright, how thick the white-hot core is. The glow round it is several times wider,
  // and the core is never drawn thinner than a pixel, so a far bolt doesn't break up into dashes.
  vertexShader: /* glsl */ `
    uniform float uPx; attribute vec3 dir; attribute vec3 prof; varying vec2 vP; varying float vCore;
    void main() {
      vec3 w = (modelMatrix * vec4(position, 1.0)).xyz;
      vec3 toCam = cameraPosition - w; float px = length(toCam) * uPx;
      vec3 side = normalize(cross(dir, normalize(toCam)) + vec3(1e-4, 0.0, 1e-4));
      float core = max(prof.z, px * 0.75), hw = max(core * 14.0, px * 12.0);
      vP = prof.xy; vCore = core / hw;
      gl_Position = projectionMatrix * viewMatrix * vec4(w + side * prof.x * hw, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform float uK; varying vec2 vP; varying float vCore;
    void main() {
      float x = abs(vP.x);
      float core = 1.0 - smoothstep(vCore * 0.4, vCore, x), glow = exp(-x * 4.0) - exp(-4.0);
      gl_FragColor = vec4((vec3(0.85, 0.9, 1.0) * core * 30.0 + vec3(0.6, 0.55, 1.0) * glow * 2.6) * vP.y * uK, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});
function boltGeometry(pos = [0, 0, 0, 0, 0, 0, 0, 0, 0], dir = [0, 1, 0, 0, 1, 0, 0, 1, 0], prof = [0, 0, 0, 0, 0, 0, 0, 0, 0], idx = [0, 1, 2]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('dir', new THREE.Float32BufferAttribute(dir, 3));
  g.setAttribute('prof', new THREE.Float32BufferAttribute(prof, 3));
  g.setIndex(idx);
  return g;
}
// It starts as a single empty triangle, drawn once so its shader is ready before the first strike.
const bolt = new THREE.Mesh(boltGeometry(), boltMat);
bolt.frustumCulled = false; bolt.renderOrder = 8; scene.add(bolt);
function shapeBolt(x, z, top, ground, rnd = Math.random) {
  const pos = [], dir = [], prof = [], idx = [];
  // A strip along a path of points: each point gets two vertices, which the shader pushes out sideways.
  const strip = (pts, w, b, tip) => {
    const base = pos.length / 3;
    pts.forEach((p, i) => {
      const a = pts[Math.max(0, i - 1)], c = pts[Math.min(pts.length - 1, i + 1)];
      const ww = tip && i === pts.length - 1 ? w * 0.25 : w;
      for (const s of [-1, 1]) { pos.push(p[0], p[1], p[2]); dir.push(c[0] - a[0], c[1] - a[1], c[2] - a[2]); prof.push(s, b, ww); }
      if (i > 0) { const k = base + (i - 1) * 2; idx.push(k, k + 1, k + 3, k, k + 3, k + 2); }
    });
  };
  const path = (x0, y0, z0, y1, jag) => { const pts = [[x0, y0, z0]]; let px = x0, pz = z0; for (let y = y0 - 7; y > y1; y -= 5 + rnd() * 6) { px += (rnd() - 0.5) * jag; pz += (rnd() - 0.5) * jag; pts.push([px, y, pz]); } pts.push([px + (rnd() - 0.5) * 2, y1, pz + (rnd() - 0.5) * 2]); return pts; };
  const main = path(x, top, z, ground, 7);
  strip(main, 0.3, 1, false);
  const forks = 2 + Math.floor(rnd() * 3);
  for (let k = 0; k < forks; k++) {   // forks, fainter, that stop in mid-air
    const from = main[1 + Math.floor(rnd() * Math.max(1, main.length - 3))];
    strip(path(from[0], from[1], from[2], Math.max(ground + 10, from[1] - 20 - rnd() * 30), 9), 0.16, 0.5, true);
  }
  bolt.geometry.dispose();
  bolt.geometry = boltGeometry(pos, dir, prof, idx);
}
/// Lightning at (x, z): a bolt down to the ground there, or with `sheet` a flash that stays in the clouds above it.
/// `seed` shapes the bolt, so friends standing together see the very same one.
function strike(x, z, sheet = false, seed = Math.floor(Math.random() * 2 ** 31)) {
  const dist = Math.hypot(x - P.x, z - P.z);
  const ground = world.inb(Math.floor(x), Math.floor(z)) ? world.groundY(Math.floor(x), Math.floor(z)) : WL;
  if (!sheet) shapeBolt(x, z, 165, Math.max(ground, WL), seededN(seed));
  if (net.role === 'host') net.all({ t: 'bolt', x: Math.round(x), z: Math.round(z), s: sheet ? 1 : 0, k: seed });
  storm.sheet = sheet; storm.ft = 0;
  shared.uFlashDir.value.set(x - camera.position.x, 175 - camera.position.y, z - camera.position.z).normalize();
  sound.play('thunder', { delay: dist / 340, near: Math.max(0, Math.min(1, 1 - (dist - 70) / 150)) * (sheet ? 0.5 : 1) });
  if (!sheet && !G.talked.has('_thunder')) { G.talked.add('_thunder'); message('A thunderstorm! Lightning is a giant spark between the clouds and the ground, hotter than the surface of the sun. Thunder is the boom of the air it heats.'); }
}
function updateStorm(dt, under) {
  // The gloom gathers over a downpour, and lifts as it passes.
  storm.dark += ((W.want === 1 && W.now > 0.5 ? 1 : 0) - storm.dark) * Math.min(1, dt * 0.07);
  const heavy = W.want === 1 && W.now > 0.7 && !under;
  storm.t -= dt;
  if (heavy && storm.t <= 0 && !guestWorld) {   // (in a friend's world, the strikes come from their computer)
    storm.t = 6 + Math.random() * 10;
    // Most strikes land somewhere ahead of you, so you get to see the bolts and not only the flashes.
    const ahead = Math.random() < 0.65;
    const a = ahead ? Math.PI / 2 - P.yaw + (Math.random() - 0.5) * 1.4 : Math.random() * Math.PI * 2, dist = 70 + Math.random() * 150;
    strike(P.x + Math.cos(a) * dist, P.z + Math.sin(a) * dist, Math.random() < 0.3);
  }
  // A strike is a few strokes down the same channel, a few hundredths of a second apart: the bolt flickers, and
  // the flash with it, then the glow dies away.
  const ft = storm.ft += dt;
  const stroke = ft < 0.07 ? 1 : ft < 0.13 ? 0.18 : ft < 0.2 ? 0.85 : ft < 0.26 ? 0.15 : ft < 0.3 ? 0.55 : Math.max(0, 0.3 - (ft - 0.3) * 1.5);
  storm.flash = ft < 0.3 ? stroke : ft < 1.2 ? 0.55 * Math.exp(-(ft - 0.3) * 8) : 0;
  boltMat.uniforms.uK.value = storm.sheet ? 0 : stroke;
  boltMat.uniforms.uPx.value = 1 / Math.max(1, look.px);
  bolt.visible = !storm.warm || (!storm.sheet && ft < 0.5);
  storm.warm = true;
  if (storm.flash > 0.001) {
    const k = storm.flash * (storm.sheet ? 0.45 : 1);
    hemi.intensity += 1.8 * k; hemi.color.lerp(C(0.8, 0.86, 1), Math.min(1, k * 0.7));
    shared.uZenith.value.add(_lc2.setRGB(0.08, 0.09, 0.13).multiplyScalar(k));
    shared.uHorizon.value.add(_lc2.setRGB(0.12, 0.13, 0.18).multiplyScalar(k));
    shared.uGround.value.copy(shared.uHorizon.value).multiplyScalar(0.55);
    if (!under) scene.fog.color.copy(shared.uHorizon.value);
    look.light.add(_lc2.setRGB(0.9, 0.95, 1.2).multiplyScalar(k));
  }
  shared.uFlash.value = storm.flash;
}
const _lc2 = new THREE.Color(), _sunDir = new THREE.Vector3(), _moonDir = new THREE.Vector3(), _side = new THREE.Vector3(), _axis = new THREE.Vector3(), _starM = new THREE.Matrix4();
let localGoal = 1;

// ---------- survival ----------
let hungerWarn = 10;
// ---------- health ----------
// Ten hearts. Only animals you've attacked can hurt you; if your hearts run out you faint and wake up safe at camp,
// with everything you were carrying. Hearts come back by themselves while you're not hungry.
let regenT = 0;
function hurt(n, from, why) {
  sound.play('hurt');
  G.health = Math.max(0, G.health - n);
  shake = 0.35;
  const f = $('hurt'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on');
  if (from) { const ax = P.x - from.x, az = P.z - from.z, l = Math.hypot(ax, az) || 1, push = from.push ?? SPECIES[from.kind]?.push ?? 5; P.vx = ax / l * push; P.vz = az / l * push; if (!P.water) { P.vy = 5; P.ground = false; } }
  refreshHud();
  if (G.health <= 0) faint(from, why);
}
function faint(from, why) {
  fallGrace = 4; G.breath = 10;
  $('fade').classList.add('on');
  if (machines && machines.riding) machines.leave(P, true);
  // Fainting in the megajungle, you wake at the foot of its stair instead of all the way back at camp.
  const wild = jungle && G.mj && G.mj.stairs && Math.hypot(P.x - G.mj.cx, P.z - G.mj.cz) < G.mj.R + 20;
  setTimeout(() => {
    for (const n of wanderers) if (n.chase) { n.chase = false; n.leaving = true; }
    for (const n of npcs) if (n.chase) endChase(n);
    const wake = (xz, where, y) => {
      setOnGround(xz[0], xz[1], y); P.pushT = 0;
      G.health = 10; G.hunger = Math.max(G.hunger, 5);
      for (const m of mobs) if (m.angry > 0) { m.angry = 0; m.flee = 3; }
      $('fade').classList.remove('on'); refreshHud();
      if (why) { showCard('You fainted!', where, `${why} You woke up safe, with everything you were carrying.`); return; }
      if (wild) { showCard('You fainted!', 'At the foot of the megajungle', `${from && from.name ? `The ${from.name} was too much for you. ` : 'The megajungle was too much for you. '}You woke up at the bottom of the stair, with everything you were carrying. Rest until your hearts come back, then try again!`); return; }
      showCard('You fainted!', where, `${from ? `The ${from.name ?? mobName(from) ?? 'animal'} was too strong. ` : ''}You woke up safe, with everything you were carrying. Wild animals only fight back if you attack them, so be careful who you pick a fight with!`);
    };
    if (wild) { wake(G.mj.stairs, 'At the foot of the megajungle'); return; }
    // You choose where to wake up: your camp, or the nearest city you have found (December 13).
    const places = chooseWakePlace();
    if (places.length < 2) { wake(G.camp.spawn, 'Back at camp'); return; }
    G.health = 10; refreshHud();
    for (const m of mobs) if (m.angry > 0) { m.angry = 0; m.flee = 3; }
    $('fade').classList.remove('on');
    showDialogue('You fainted…', 'Where do you wake up?', 'Everything goes dark. When you open your eyes, where are you?', places.map(([label, xz, y]) => [label, () => { closeDialogue(); wake(xz, label, y); }]));
  }, 900);
}
// ---------- falling and drowning (Polis World 2) ----------
// A fall of more than three and a half metres hurts (water, ladders and Leonardo's parachute break a fall), and so
// does staying under water too long: your breath lasts about fifteen seconds (Leonardo's diving hood gives you air).
G.breath = 10;
let drownT = 0, fallSaid = false, fallGrace = 6;   // (no falls counted while the world first appears round you)
function updateFall(dt) {
  fallGrace -= dt;
  if (fallGrace > 0 || G.hover || P.water || P.ladder || P.chute || P.ride || (machines && machines.riding)) { P.fallTop = P.y; return; }
  if (!P.ground) { P.fallTop = Math.max(P.fallTop ?? P.y, P.y); return; }
  const drop = ((P.fallTop ?? P.y) - P.y) / U;
  P.fallTop = P.y;
  if (drop <= 3.5) return;
  const n = Math.min(10, Math.ceil((drop - 3) * 0.75));
  sound.play('land');
  hurt(n, null, `You fell ${Math.round(drop)} metres.`);
  if (!fallSaid && G.health > 0) { fallSaid = true; message('Ouch! That was a long way down. Falls of more than three or four metres hurt — climb down, or land in water.'); }
}
function updateBreath(dt) {
  const eye = world.get(Math.floor(P.x), Math.floor(P.y + 1.62 * U), Math.floor(P.z));
  const under = IS_WATERY[eye] === 1 && !G.hover, suit = G.worn?.head === 'divingSuit';
  if (under && !suit) {
    G.breath = Math.max(0, G.breath - dt / (petBreath() ? 3 : 1.5));
    if (G.breath <= 0) { drownT += dt; if (drownT > 1.2) { drownT = 0; hurt(1, null, 'You ran out of breath under the water.'); } }
    else if (G.breath < 3 && !G.talked.has('_breath')) { G.talked.add('_breath'); message('Your breath is running out! Swim up to the surface (Space).'); }
  } else { G.breath = Math.min(10, G.breath + dt * 4); drownT = 0; }
  const show = G.breath < 10;
  $('breathPill').hidden = !show;
  if (show) { $('breath').style.width = G.breath * 10 + '%'; $('breath').classList.toggle('low', G.breath < 3); }
}
function updateSurvival(dt) {
  updateBreath(dt);
  updateFall(dt);
  if (openPanel || dialogueOpen) return;
  if (G.health < 10 && G.hunger > 3) { regenT += dt; if (regenT > 6) { regenT = 0; G.health = Math.min(10, G.health + 1); refreshHud(); } }
  G.hunger = Math.max(0, G.hunger - dt / 60 * 0.5);
  if (G.hunger < 3 && hungerWarn >= 3) message("You're getting hungry. Hold some food and press F (or right-click) to eat.");
  if (G.hunger <= 0 && hungerWarn > 0) message('Your hunger bar is empty — you walk slowly until you eat.');
  hungerWarn = G.hunger;
}

// ---------- user interface ----------
let openPanel = null, dialogueOpen = false;
function selectSlot(i) { selected = i; breaking = null; refreshHotbar(); }
function give(id, n) {
  sound.play('pickup');
  const left = inv.add(id, n);
  if (left < n) toast(`+${n - left} ${ITEM[id]?.name ?? id}`, id);
  if (left > 0) message('Your bag is full!');
  refreshHotbar();
  if (openPanel === 'inventory') renderPanel();
}
/// A townsperson turns their head, and their eyes, toward you when you come near. Past about eight
/// blocks they look back where they were going. It is what makes a street feel lived in.
function watchPlayer(body, x, z, dt, range = 8.5) {
  if (!body || !body.head) return;
  const d = Math.hypot(x - P.x, z - P.z);
  let turn = 0, nod = 0;
  if (d < range) {
    // How far their head has to come round from the way their body is facing.
    const to = Math.atan2(P.x - x, P.z - z);
    let off = to - body.g.rotation.y;
    while (off > Math.PI) off -= Math.PI * 2;
    while (off < -Math.PI) off += Math.PI * 2;
    // Nobody turns their head further than this; past that they just face forward.
    if (Math.abs(off) < 1.5) {
      const near = 1 - Math.min(d / range, 1);
      turn = off * (0.55 + 0.35 * near);
      nod = Math.max(-0.4, Math.min(0.45, Math.atan2((P.y + 1.3) - (body.g.position.y + 1.6), Math.max(d, 0.6)) * -0.8));
    }
  }
  const k = Math.min(dt * 5, 1);
  body.head.rotation.y += (turn - body.head.rotation.y) * k;
  body.head.rotation.x += (nod - body.head.rotation.x) * k;
  if (body.pupils) for (const q of body.pupils) {
    q.position.x += (q.userData.x + body.head.rotation.y * 0.05 - q.position.x) * k;
    q.position.y += (q.userData.y - body.head.rotation.x * 0.025 - q.position.y) * k;
  }
}

// ---------- the dressing figure beside your things ----------
// A little scene of its own with you standing in it, wearing whatever you have on. Its head and eyes
// follow your mouse, so it looks back at you while you decide what to put on it.
const dressPreview = (() => {
  let rend = null, scn = null, cam = null, fig = null, canvas = null;
  const aim = { x: 0, y: 0 };              // where the pointer is, -1 … 1 across the little canvas
  let turn = 0, nod = 0;
  function setup() {
    canvas = $('dressCanvas');
    if (!canvas || rend) return;
    try { rend = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch (_) { rend = null; return; }
    rend.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    rend.setSize(canvas.width, canvas.height, false);
    scn = new THREE.Scene();
    cam = new THREE.PerspectiveCamera(32, canvas.width / canvas.height, 0.1, 40);
    cam.position.set(0, 1.12, 4.4); cam.lookAt(0, 1.0, 0);
    scn.add(new THREE.HemisphereLight(0xdde8ff, 0x55483a, 2.1));
    const key = new THREE.DirectionalLight(0xfff2dd, 1.5); key.position.set(2, 3.4, 3); scn.add(key);
    canvas.addEventListener('pointermove', (e) => {
      const r = canvas.getBoundingClientRect();
      aim.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      aim.y = ((e.clientY - r.top) / r.height) * 2 - 1;
    });
    canvas.addEventListener('pointerleave', () => { aim.x = 0; aim.y = 0; });
    rebuild();
  }
  function rebuild() {
    if (!scn) return;
    if (fig) scn.remove(fig.g);
    fig = person(outfitLook());
    fig.g.position.y = -0.02;
    scn.add(fig.g);
  }
  /// Called every frame while the inventory is open.
  function render(dt) {
    if (!rend || !fig) return;
    // The head turns toward the pointer and the eyes lead it, the way a real head does.
    const wantTurn = Math.max(-0.85, Math.min(0.85, aim.x * 0.9));
    const wantNod = Math.max(-0.45, Math.min(0.5, aim.y * 0.55));
    turn += (wantTurn - turn) * Math.min(dt * 7, 1);
    nod += (wantNod - nod) * Math.min(dt * 7, 1);
    fig.head.rotation.y = turn;
    fig.head.rotation.x = nod;
    fig.g.rotation.y = turn * 0.3;          // the shoulders follow a little
    if (fig.pupils) for (const q of fig.pupils) { q.position.x = q.userData.x + turn * 0.055; q.position.y = q.userData.y - nod * 0.03; }
    rend.render(scn, cam);
  }
  return { setup, rebuild, render, get canvas() { return canvas; }, headAngles: () => (fig ? { turn: +fig.head.rotation.y.toFixed(3), nod: +fig.head.rotation.x.toFixed(3) } : null) };
})();

function iconImg(id, size = 32) { return `<img src="${ICONS[id] ?? ''}" width="${size}" height="${size}" alt="">`; }
function refreshHotbar() {
  const bar = $('hotbar');
  bar.innerHTML = '';
  for (let i = 0; i < 9; i++) {
    const s = inv.slots[i], el = document.createElement('button');
    el.className = 'slot' + (i === selected ? ' sel' : '');
    el.setAttribute('aria-label', s ? `${ITEM[s.id].name}, ${s.n}` : `Empty slot ${i + 1}`);
    el.innerHTML = (s ? iconImg(s.id) + (s.n > 1 ? `<span class="n">${s.n}</span>` : '') : '') + `<span class="k">${i + 1}</span>`;
    el.addEventListener('click', () => selectSlot(i));
    bar.appendChild(el);
  }
  const s = heldItem();
  $('heldName').textContent = s ? ITEM[s.id].name : '';
  // What's in your hand.
  if (heldMesh) { playerBody.arms[1].remove(heldMesh); heldMesh = null; }
  if (fpHeld) { fpHand.remove(fpHeld); fpHeld = null; }
  if (s) {
    const it = ITEM[s.id];
    if (ICON_CANVAS.has(s.id)) {
      // A solid 3D model of the picture: a tool held by its handle, or the thing itself in your hand.
      heldMesh = new THREE.Mesh(itemModel(s.id, 'hand'), MODEL_MAT); heldMesh.castShadow = true;
      playerBody.arms[1].add(heldMesh);
      fpHeld = new THREE.Mesh(itemModel(s.id, 'flat'), MODEL_MAT.clone()); onTop(fpHeld);
      // Seen in first person, close to your eyes: true to size, but never so small you can't see it or so big it fills the screen.
      const tool = isHandTool(s.id), { ps, extent } = itemScale(s.id), seen = Math.min(0.42, Math.max(0.07, extent * ps * 0.33));
      fpHeld.scale.setScalar(seen / extent);
      fpHeld.position.set(tool ? 0.02 : 0, tool ? 0.1 : 0.06, tool ? -0.12 : -0.13);
      fpHeld.rotation.set(tool ? -0.15 : 0, tool ? -1.15 : -0.5, tool ? 0.25 : 0);
      fpHand.add(fpHeld);
    } else {
      heldMesh = it.block && !IS_CROSS[it.block] ? cubeMesh(it.block, 0.28) : iconSprite(s.id);
      heldMesh.position.set(0, -0.72, 0.15);
      playerBody.arms[1].add(heldMesh);
      fpHeld = it.block && !IS_CROSS[it.block] ? cubeMesh(it.block, 0.2) : iconSprite(s.id);
      if (fpHeld.isSprite) fpHeld.scale.set(0.13, 0.13, 0.13); else fpHeld.scale.setScalar(0.45);
      fpHeld.material = fpHeld.material.clone(); onTop(fpHeld);
      fpHeld.position.set(-0.01, 0.07, -0.1);
      fpHeld.rotation.y = 0.5;
      fpHand.add(fpHeld);
    }
  }
}
// ---------- the compass ----------
// North is the top of the map, so what the compass says and what the map shows always agree. It also points the way
// home (blue) and to the place you picked on the map (gold), with how far it is.
const bearingOf = (dx, dz) => ((Math.atan2(dx, -dz) * 180 / Math.PI) + 360) % 360;
const heading = () => bearingOf(Math.sin(P.yaw), Math.cos(P.yaw));
const compassMarks = (() => {
  const track = $('compassTrack'), out = [];
  const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  for (let b = 0; b < 360; b += 15) {
    const el = document.createElement('div');
    el.className = 'cmark' + (names[b] === undefined ? ' tick' : b % 90 ? ' minor' : '') + (b === 0 ? ' north' : '');
    if (names[b] !== undefined) el.textContent = names[b];
    track.appendChild(el); out.push({ el, b });
  }
  const pin = (cls) => { const el = document.createElement('div'); el.className = 'cpin ' + cls; el.hidden = true; track.appendChild(el); return el; };
  return { out, home: pin('home'), aim: pin('aim') };
})();
let compassLast = '';
function updateCompass() {
  if (!G.started) return;
  const W = $('compass').clientWidth || 300, span = 150, ppd = W / span, h = heading();
  const off = (b) => ((b - h + 540) % 360) - 180;
  const key = h.toFixed(1) + (G.aim ? G.aim.x + ',' + G.aim.z : '') + Math.round(P.x / 4) + ',' + Math.round(P.z / 4) + W;
  if (key === compassLast) return;
  compassLast = key;
  for (const m of compassMarks.out) {
    const o = off(m.b);
    m.el.hidden = Math.abs(o) > span / 2 - 4;
    if (!m.el.hidden) m.el.style.transform = `translateX(calc(-50% + ${(o * ppd).toFixed(1)}px))`;
  }
  // Markers for home and for where you're heading; one that's behind you sits at the edge, pointing the way to turn.
  const place = (el, x, z, label) => {
    const d = Math.hypot(x - P.x, z - P.z);
    if (d < 4) { el.hidden = true; return d; }
    let o = off(bearingOf(x - P.x, z - P.z));
    const edge = Math.abs(o) > span / 2 - 14;
    if (edge) o = Math.sign(o) * (span / 2 - 14);
    el.hidden = false;
    el.classList.toggle('edge', edge);
    el.textContent = edge ? (o < 0 ? '◀ ' + label : label + ' ▶') : label;
    el.style.transform = `translateX(calc(-50% + ${(o * ppd).toFixed(1)}px))`;
    return d;
  };
  place(compassMarks.home, G.camp.spawn[0], G.camp.spawn[1], 'Home');
  if (G.aim) {
    const d = place(compassMarks.aim, G.aim.x, G.aim.z, G.aim.name);
    $('compassRead').textContent = `${G.aim.name} · ${Math.round(d)} blocks`;
    if (d < 24 && !G.aim.story) { message(`You made it to ${G.aim.name}!`); G.aim = null; compassMarks.aim.hidden = true; scheduleSave(); }   // (the story's marks stay until that step is done)
  } else { compassMarks.aim.hidden = true; $('compassRead').textContent = Math.round(h) + '°'; }
}
/// Pick a place on the map to head for: a gold marker appears on the compass.
function aimFor(name, x, z) {
  G.aim = { name, x: Math.round(x), z: Math.round(z) };
  compassLast = '';
  scheduleSave();
  closePanels();
  message(`Follow the gold ${name} marker on your compass. When you get there you can travel back to it from the map any time.`);
}

function refreshHud() {
  $('stars').textContent = G.stars;
  const h = Math.floor((G.clock % 1440) / 60), m = Math.floor(G.clock % 60);
  $('clock').textContent = `Day ${Math.floor(G.clock / 1440) + 1} · ${h}:${String(m).padStart(2, '0')}`;
  $('hunger').style.width = `${G.hunger * 10}%`;
  $('hunger').classList.toggle('low', G.hunger < 3);
  $('health').style.width = `${G.health * 10}%`;
  $('healthPill').hidden = G.health >= 10;   // the hearts bar shows only while you're hurt
}
let msgTimer = null, lastMsg = '', lastMsgT = 0;
function message(text) {
  if (text === lastMsg && performance.now() - lastMsgT < 1500) return;
  lastMsg = text; lastMsgT = performance.now();
  const el = $('message');
  el.textContent = text; el.hidden = false;
  clearTimeout(msgTimer);
  msgTimer = setTimeout(() => { el.hidden = true; }, 4200);
}
function toast(text, id) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = (id ? iconImg(id, 16) : '') + `<span>${text}</span>`;
  $('toasts').appendChild(el);
  setTimeout(() => el.remove(), 2600);
}
// A card that comes while another is still open waits its turn, so none is lost (two at once, a welcome and a wonder found).
const cardQueue = [];
function showCard(title, sub, body) {
  if (openPanel === 'card' && !$('card').hidden) { if (cardQueue.length < 6) cardQueue.push([title, sub, body]); return; }
  $('cardTitle').textContent = title; $('cardSub').textContent = sub; $('cardBody').textContent = body;
  openPanel = 'card'; $('card').hidden = false;
  if (document.pointerLockElement) document.exitPointerLock();
  refreshPaused();
}
$('cardOk').addEventListener('click', () => { closePanels(); if (cardQueue.length) showCard(...cardQueue.shift()); });
for (const id of ['invDone', 'mapDone', 'helpDone', 'chestDone', 'libDone']) $(id).addEventListener('click', () => closePanels());
// Polis World 2: moving your home anywhere in the world (all four lands are one world now), and travelling far.
$('mapMoveHome').addEventListener('click', async () => {
  closePanels(true);
  const pick = await pickHome({ home: G.camp.spawn, marks: G.otherHomes, title: 'Move your home' });
  if (!pick) return;
  G.camp = makeCamp(pick.home); save();
  message('Your home has moved. Press M and click Home to travel there.');
});
$('mapWhole').addEventListener('click', () => { mapWhole = !mapWhole; drawMap(); });
$('mapSpawn').addEventListener('click', () => setSpawnHere());
$('tryPill')?.addEventListener('click', () => showTries());
$('btnGuide2')?.addEventListener('click', () => togglePanel('guide'));
$('btnVillage2')?.addEventListener('click', () => togglePanel('village'));
// (test 45) A speed check: 15 seconds of play timed frame by frame, then what it found. Run it on the device the game
// is really played on: the test computers here have no graphics chip, so they can't say how fast it is for Hugh.
// Sound check: four clean notes. If they crackle too, the trouble is the sound itself, not the music.
$('btnSoundCheck')?.addEventListener('click', () => {
  const r = sound.check();
  if (r) message(`Sound check: four clear notes should play (${r.rate} Hz, ${r.state}${r.base ? ', ' + Math.round(r.base * 1000) + ' ms' : ''}).`);
});
$('btnSpeed')?.addEventListener('click', () => {
  closePanels(); message('Speed check: play normally for 15 seconds…');
  const times = []; let last = performance.now(); const end = last + 15000;
  const tick = (t) => { times.push(t - last); last = t; if (t < end) requestAnimationFrame(tick); else done(); };
  const done = () => {
    const ms = times.slice(5).sort((a, b) => a - b), avg = ms.reduce((a, b) => a + b, 0) / ms.length, slow = ms[Math.floor(ms.length * 0.95)] || avg;
    const fps = Math.round(1000 / avg), verdict = fps >= 50 ? 'Smooth.' : fps >= 30 ? 'Fine to play.' : 'Slow: try the Fast graphics setting (H, then Graphics).';
    showCard('Speed check', `${fps} frames a second`, `On average a picture took ${avg.toFixed(1)} ms (${fps} a second); the slowest one in twenty took ${slow.toFixed(1)} ms. Graphics: ${QUALITY[gfx.quality].name}. ${verdict}\n\nAnimals near you: ${mobs.filter((m) => !m.dead).length} · sea creatures: ${swimmers.length} · villagers: ${G.villagers.length}.`);
    console.log('speed check', { fps, avg, slow, quality: gfx.quality, mobs: mobs.length, swimmers: swimmers.length, ua: navigator.userAgent });
  };
  requestAnimationFrame((t) => { last = t; requestAnimationFrame(tick); });
});
$('bookDone')?.addEventListener('click', () => closePanels());
$('mapLands').addEventListener('click', async () => {
  closePanels(true);
  const pick = await pickHome({ home: null, marks: { ...G.otherHomes, here: [Math.round(P.x), Math.round(P.z)] }, title: 'Travel somewhere', travel: true });
  if (!pick) return;
  travel(pick.home[0], pick.home[1]);
});
/// Reaching one of the great cities for the first time.
let visitT = 0;
function updateCityVisits(dt) {
  visitT -= dt;
  if (visitT > 0) return;
  visitT = 1;
  for (const [id, c] of Object.entries(G.cities)) {
    if (G.found.has(id) || Math.hypot(P.x - c.center[0], P.z - c.center[1]) > c.R) continue;
    G.found.add(id);
    addStars(2, `You reached ${CITY_NAME[id] || id}!`);
    scheduleSave();
  }
}
function showDialogue(name, title, text, choices, ask = null) {
  dialogueOpen = true;
  $('dlgName').textContent = name; $('dlgTitle').textContent = title; $('dlgText').textContent = text;
  // Some people (your villagers) you can type to: what they make of it comes back in the same box (December 19).
  $('dlgAsk').hidden = !ask; dlgAsk = ask;
  if (ask) { $('dlgInput').value = ''; setTimeout(() => { if (dialogueOpen && dlgAsk === ask && input.mode === 'desk') $('dlgInput').focus(); }, 50); }
  const box = $('dlgChoices'); box.innerHTML = '';
  for (const [label, fn] of choices) { const b = document.createElement('button'); b.textContent = label; b.addEventListener('click', fn); box.appendChild(b); }
  $('dialogue').hidden = false;
  if (document.pointerLockElement) document.exitPointerLock();
  refreshPaused();
}
let dlgAsk = null;
function sayToThem() {
  const t = $('dlgInput').value;
  if (!dlgAsk || !t.trim()) return;
  const reply = dlgAsk(t);
  $('dlgText').textContent = `You: "${t.trim()}"\n\n${reply}`;
  $('dlgInput').value = '';
}
$('dlgSend').addEventListener('click', sayToThem);
$('dlgInput').addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') sayToThem(); if (e.key === 'Escape') { e.target.blur(); closeDialogue(); } });
function closeDialogue(who) {
  // Without a particular person (Escape, or any window closing), nobody is left mid-conversation:
  // a townsperson still marked "talking" stands rooted to the spot, and the flag below stops X working.
  if (who) who.talking = false;
  else for (const n of npcs) n.talking = false;
  dialogueOpen = false; $('dialogue').hidden = true;
  if (input.mode === 'desk') requestLock();
}
function refreshPaused() {
  $('paused').hidden = document.pointerLockElement === canvas || (input.freeLook && !input.letGo) || !G.started || input.mode !== 'desk' || !!openPanel || dialogueOpen;
  updateCursor();
}
/// Hide the mouse pointer while you play (even when the browser won't let the game hold the mouse); it comes back
/// for windows, talking, menus and the pause veil.
let nativeHidden = null;
function updateCursor() {
  const playing = G.started && input.mode === 'desk' && !openPanel && !dialogueOpen && (document.pointerLockElement === canvas || (input.freeLook && !input.letGo));
  if (playing !== document.body.classList.contains('playing')) document.body.classList.toggle('playing', playing);
  // (in the app, it hides the pointer itself: a hidden pointer can't wander off anything)
  const h = window.webkit?.messageHandlers?.polis;
  if (h && playing !== nativeHidden) { nativeHidden = playing; try { h.postMessage({ hidePointer: playing }); } catch (_) { /* not the app */ } }
}
function togglePanel(name) { if (openPanel === name) closePanels(); else { closePanels(true); openPanel = name; renderPanel(); if (document.pointerLockElement) document.exitPointerLock(); refreshPaused(); } }   // (refreshPaused shows the pointer straight away, even without the lock)
function closePanels(keepUnlocked) {
  for (const id of ['inventory', 'map', 'help', 'card', 'designs', 'friends', 'shop', 'chest', 'library', 'book']) $(id).hidden = true;
  stationFilter = null;
  if (designer && designer.isOpen()) designer.close();
  const was = openPanel || dialogueOpen;
  // Shutting the windows shuts a conversation too. Before this, Escape left the talk box up with the
  // game still thinking you were talking, and X (build, ride, feed, doors, furnaces) quietly stopped working.
  // (done here rather than through closeDialogue, so this function keeps charge of the mouse itself)
  if (dialogueOpen) { for (const n of npcs) n.talking = false; dialogueOpen = false; $('dialogue').hidden = true; }
  if (!$('nameBox').hidden) { $('nameBox').hidden = true; D.pending = null; }
  openPanel = null;
  if (!keepUnlocked && was && input.mode === 'desk' && G.started) requestLock();
  refreshPaused();
}
let craftCat = 'All', picked = null, craftPick = null;
// The inventory's search box (December 13): it greys out the things that don't match and narrows the recipes to those
// that make or use them. Typing in it never moves you or opens anything.
const invQuery = () => ($('invSearch')?.value || '').trim().toLowerCase();
const nameHit = (id, q) => !q || (ITEM[id]?.name || id).toLowerCase().includes(q);
const recipeHit = (r, q) => !q || nameHit(r.out, q) || r.inputs.some(([ids]) => ids.some((i) => nameHit(i, q)));
function openFurnace() { stationFilter = null; craftCat = 'Smelting'; if (openPanel !== 'inventory') togglePanel('inventory'); else renderPanel(); }
// ---------- putting clothes on and taking them off ----------
/// Wear the clothing in inventory slot `i`. Whatever was on that part of you goes back in your bag.
function wearFrom(i) {
  const st = inv.slots[i];
  if (!st || !ITEM[st.id] || !ITEM[st.id].wear) { message('That is not something you can wear.'); return false; }
  const id = st.id, slot = ITEM[id].slot;
  const was = G.worn[slot];
  // Take it out of the bag first, so there is room for whatever comes off.
  inv.slots[i] = st.n > 1 ? { id, n: st.n - 1 } : null;
  if (was) inv.add(was, 1);
  G.worn[slot] = id;
  sound.play('give');
  message(`You put on the ${ITEM[id].name.toLowerCase()}.`);
  if (!G.talked.has('_dressed')) { G.talked.add('_dressed'); addStars(1, 'You got dressed!'); }
  redressPlayer(); refreshHotbar(); renderPanel(); scheduleSave();
  return true;
}
/// Take off whatever is on that part of you and put it back in your bag.
function takeOffWorn(slot) {
  const id = G.worn[slot];
  if (!id) return;
  if (inv.add(id, 1) > 0) { message('Your bag is full — make room before you take that off.'); return; }
  G.worn[slot] = null;
  sound.play('give');
  message(`You took off the ${ITEM[id].name.toLowerCase()}.`);
  redressPlayer(); refreshHotbar(); renderPanel(); scheduleSave();
}

// Dragging a piece of clothing from your things onto the figure.
let dragging = null, dragGhost = null;
function startDrag(i, e) {
  const st = inv.slots[i];
  if (!st || !ITEM[st.id] || !ITEM[st.id].wear) return;
  dragging = i;
  dragGhost = document.createElement('img');
  dragGhost.id = 'dragGhost'; dragGhost.src = ICONS[st.id] ?? '';
  document.body.appendChild(dragGhost);
  moveDrag(e);
  e.preventDefault();
}
function moveDrag(e) {
  if (!dragGhost) return;
  dragGhost.style.left = e.clientX + 'px';
  dragGhost.style.top = e.clientY + 'px';
  const c = dressPreview.canvas;
  if (c) c.classList.toggle('over', overFigure(e));
}
/// Is the pointer over the figure (or over the little row of what you're wearing)?
function overFigure(e) {
  const c = dressPreview.canvas;
  const boxes = [c, ...document.querySelectorAll('.wslot')].filter(Boolean);
  return boxes.some((el) => { const r = el.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; });
}
function endDrag(e) {
  if (dragging === null) return;
  const i = dragging; dragging = null;
  if (dragGhost) { dragGhost.remove(); dragGhost = null; }
  const c = dressPreview.canvas;
  if (c) c.classList.remove('over');
  if (overFigure(e)) wearFrom(i);
}
addEventListener('pointermove', moveDrag);
addEventListener('pointerup', endDrag);
addEventListener('pointercancel', endDrag);

// ---------- the field guide and your village (test 45) ----------
// N opens the field guide: every animal and fish in the world, each one filled in once you've met it (within 14 m, or
// caught it), with where it lives and its fact. Y opens your village: everyone, their job, what they're doing, and what
// they're waiting for. Both share one window (#book).
G.seen = new Set();
const LAND_NAME = { yucatan: 'the Maya lands', mediterranean: 'the Mediterranean', asia: 'Asia', egypt: 'Egypt', medit: 'Europe', africa: 'Africa', levant: 'the Levant', mesopotamia: 'Mesopotamia', persia: 'Persia', india: 'India', seasia: 'South-east Asia', china: 'China', steppe: 'the steppes', america: 'the Maya lands' };
function sawKind(k) { if (!G.seen.has(k)) { G.seen.add(k); if (G.seen.size % 10 === 0) toast(`Field guide: ${G.seen.size} kinds of animal met! (N)`); } }
let guideFilter = 'all';
function renderGuide() {
  const animals = Object.keys(SPECIES).filter((k) => !['sheep', 'cow', 'pig', 'chicken', 'goat', 'camel', 'llama', 'griffon'].includes(k) || G.seen.has(k));
  const fish = Object.keys(FISH);
  const list = guideFilter === 'fish' ? fish : guideFilter === 'land' ? animals : [...animals, ...fish];
  const met = list.filter((k) => G.seen.has(k)).length;
  const card = (k) => {
    const isFish = !!FISH[k] && !SPECIES[k], sp = isFish ? FISH[k] : SPECIES[k], seen = G.seen.has(k);
    const name = (sp?.name || k).replace(/^./, (c) => c.toUpperCase());
    const where = isFish ? (sp.where === 'fresh' ? 'Rivers and lakes' : 'The sea') + (sp.lands ? ': ' + sp.lands.map((l) => LAND_NAME[l] || l).join(', ') : '') : (HOME[k]?.lands || []).map((l) => LAND_NAME[l] || l).filter((v, i, a) => a.indexOf(v) === i).join(', ');
    return seen ? `<div class="gcard"><b>${name}</b><i>${where || ''}</i><span>${sp.fact || ''}</span></div>` : `<div class="gcard unseen"><b>???</b><i>${where ? 'Lives in ' + where : ''}</i></div>`;
  };
  $('bookTitle').textContent = 'Field guide';
  $('bookBody').innerHTML = `<div class="gtabs">${[['all', 'Everything'], ['land', 'Animals'], ['fish', 'Fish and sea creatures']].map(([k, t]) => `<button data-f="${k}" class="${guideFilter === k ? 'on' : ''}">${t}</button>`).join('')}</div>
    <p class="gcount">You have met <b>${met}</b> of ${list.length}. Go and find the rest!</p><div class="ggrid">${list.map(card).join('')}</div>`;
  $('bookBody').querySelectorAll('.gtabs button').forEach((b) => b.addEventListener('click', () => { guideFilter = b.dataset.f; renderGuide(); }));
}
/// What a villager is up to, in a few words, and what (if anything) they're waiting for.
function villagerStatus(v) {
  const n = npcs.find((q) => q.v === v), job = v.role ? ROLES[v.role]?.title || v.role : 'No job yet';
  let doing = 'resting', wait = '';
  if (v.order === 'war') doing = 'marching with you to war';
  else if (v.order === 'follow') doing = 'following you';
  else if (v.order === 'stay' || v.order === 'guard') doing = v.order === 'guard' ? 'guarding you' : 'waiting where you told them';
  else if (v.build) { const B = bdef(v.build); doing = `building ${B?.name || v.build.type} (${Math.round((v.build.i / Math.max(1, v.build.plan.length)) * 100)}%)`; if (v.build.phase === 'gather') doing += ', fetching wood and stone'; }
  else if (v.role && canProduce(v)) doing = `working at the ${BUILDINGS[WORKPLACE[v.role]]?.name?.replace(/^an? /, '') || 'workplace'}`;
  if (v.noSite) wait = `can't find room to build ${BUILDINGS[v.noSite]?.name || v.noSite}: try "clear some ground"`;
  else if (v.role && ROLES[v.role]?.gift?.length && !canProduce(v)) wait = whyIdle(v).replace(/^my /, 'their ').replace(/^I need /, 'needs ');
  if (!v.role) wait = wait || 'give them a job in their talk (press X near them)';
  if (v.hungry) wait = (wait ? wait + '; ' : '') + 'hungry: the granary is short of food';
  const far = n ? Math.round(Math.hypot(n.x - P.x, n.z - P.z)) : null;
  return { job, doing, wait, far };
}
function renderVillage() {
  $('bookTitle').textContent = 'Your village';
  if (!G.villagers.length) { $('bookBody').innerHTML = '<p class="gcount">Nobody lives in your village yet. Refugees come to your camp now and then: feed them and they stay.</p>'; return; }
  const rows = G.villagers.map((v) => { const st = villagerStatus(v); return `<tr><td><b>${v.name}</b></td><td>${st.job}</td><td>${st.doing}${st.far != null ? ` <small>(${st.far} m away)</small>` : ''}</td><td class="${st.wait ? 'wait' : 'ok'}">${st.wait || 'nothing: all well'}</td></tr>`; }).join('');
  $('bookBody').innerHTML = `<p class="gcount"><b>${G.villagers.length}</b> people · food in the granary: <b>${Object.values(G.store || {}).reduce((a, b) => a + b, 0)}</b></p><table class="vtab"><tr><th>Name</th><th>Job</th><th>Doing</th><th>Waiting for</th></tr>${rows}</table>`;
}
function renderPanel() {
  if (openPanel === 'guide') { $('book').hidden = false; renderGuide(); return; }
  if (openPanel === 'village') { $('book').hidden = false; renderVillage(); return; }
  if (openPanel === 'chest') { renderChest(); return; }
  if (openPanel === 'library') { renderLibrary(); return; }
  if (openPanel === 'inventory') {
    $('inventory').hidden = false;
    const grid = $('invGrid'); grid.innerHTML = '';
    const order = [...Array(27).keys()].map((i) => i + 9).concat([...Array(9).keys()]);
    order.forEach((i, k) => {
      const s = inv.slots[i], el = document.createElement('button');
      const q = invQuery();
      el.className = 'slot' + (picked === i ? ' sel' : '') + (k === 27 ? ' gap' : '') + (q ? (s && nameHit(s.id, q) ? ' hit' : ' dim') : '');
      el.setAttribute('aria-label', s ? `${ITEM[s.id].name}, ${s.n}` : 'Empty slot');
      el.innerHTML = s ? iconImg(s.id) + (s.n > 1 ? `<span class="n">${s.n}</span>` : '') : '';
      el.title = s ? ITEM[s.id].name : '';
      el.addEventListener('click', () => {
        if (picked !== null) { const a = inv.slots[picked], b = inv.slots[i]; if (a && b && a.id === b.id && picked !== i) { const p = Math.min(ITEM[b.id].max - b.n, a.n); b.n += p; a.n -= p; if (!a.n) inv.slots[picked] = null; } else { inv.slots[picked] = b; inv.slots[i] = a; } picked = null; refreshHotbar(); }
        else if (s) picked = i;
        renderPanel();
      });
      // Clothes can be dragged onto the figure, or just double-clicked to put on.
      if (s && ITEM[s.id] && ITEM[s.id].wear) {
        el.classList.add('wearable');
        el.addEventListener('pointerdown', (e) => startDrag(i, e));
        el.addEventListener('dblclick', () => wearFrom(i));
        el.title = `${ITEM[s.id].name} — drag me onto you, or double-click`;
      }
      grid.appendChild(el);
    });
    dressPreview.setup();
    for (const el of document.querySelectorAll('.wslot')) {
      const slot = el.dataset.slot, id = G.worn[slot];
      el.innerHTML = id ? iconImg(id) : '';
      el.classList.toggle('full', !!id);
      el.title = id ? `${ITEM[id].name} — click to take it off` : { head: 'Nothing on your head', body: 'Nothing on', neck: 'Nothing round your neck' }[slot];
      if (!el.dataset.wired) { el.dataset.wired = '1'; el.addEventListener('click', () => takeOffWorn(el.dataset.slot)); }
    }
    $('invHint').textContent = picked !== null && inv.slots[picked] ? `${ITEM[inv.slots[picked].id].name} — click another slot to move it` : 'Click an item, then another slot to move it. The bottom row is your hotbar.';
    const cats = ['All', 'Basics', 'Food', 'Clothing', 'Building', 'Decor', 'Tools', 'Travel', 'Smelting'];
    const chips = $('chips'); chips.innerHTML = '';
    for (const c of cats) { const b = document.createElement('button'); b.className = 'chip' + (c === craftCat ? ' on' : ''); b.textContent = c; b.addEventListener('click', () => { craftCat = c; renderPanel(); }); chips.appendChild(b); }
    const list = RECIPES.filter((r) => (craftCat === 'All' || r.cat === craftCat) && (!stationFilter || stationOf(r) === stationFilter));
    if (stationFilter) { const b = document.createElement('button'); b.className = 'chip on'; b.textContent = `Made at ${STATION_NAME[stationFilter]} ✕`; b.addEventListener('click', () => { stationFilter = null; renderPanel(); }); chips.prepend(b); }
    const q = invQuery(), shown = list.filter((r) => recipeHit(r, q));
    const sorted = shown.filter((r) => inv.canMake(r)).concat(shown.filter((r) => !inv.canMake(r)));
    const furnace = nearFurnace();
    const box = $('recipes'); box.innerHTML = '';
    if (!sorted.length) box.innerHTML = `<div class="recipes-none">${q ? `No recipes make or use “${q.replace(/[<>&"]/g, '')}”.` : 'No recipes here.'}</div>`;
    if (craftPick && !sorted.includes(craftPick)) craftPick = null;
    // The recipes as a grid of small tiles (green: you can make it now). Pick one to see what it needs, and make it.
    for (const r of sorted) {
      const at = stationOf(r), atOk = !at || nearStation(at);
      const can = inv.canMake(r) && (!r.furnace || furnace) && atOk;
      const tile = document.createElement('button');
      tile.className = 'rtile' + (can ? ' can' : ' no') + (craftPick === r ? ' on' : '');
      tile.title = ITEM[r.out].name;
      tile.setAttribute('aria-label', `${ITEM[r.out].name}${can ? ', can make' : ''}`);
      tile.innerHTML = iconImg(r.out, 32) + (r.n > 1 ? `<span class="n">${r.n}</span>` : '');
      tile.addEventListener('click', () => { craftPick = craftPick === r ? null : r; renderPanel(); });
      box.appendChild(tile);
    }
    const info = $('recipeInfo'); info.innerHTML = '';
    const r = craftPick || (q && sorted.length === 1 ? sorted[0] : null);
    if (r) {
      const at = stationOf(r), atOk = !at || nearStation(at);
      const can = inv.canMake(r) && (!r.furnace || furnace) && atOk;
      const row = document.createElement('div'); row.className = 'recipe';
      row.innerHTML = `<div class="ri">${iconImg(r.out, 32)}${r.n > 1 ? `<span class="n">${r.n}</span>` : ''}</div>
        <div class="rt"><b>${ITEM[r.out].name}</b>${r.furnace && !furnace ? '<em>Stand next to a furnace</em>' : ''}${!atOk ? `<em>Stand next to ${STATION_NAME[at]}${at === 'table' ? ' (4 planks make one)' : ''}</em>` : ''}${r.note ? `<small>${r.note}</small>` : ''}
        <div class="needs">${r.inputs.map(([ids, c]) => { const have = inv.countAny(ids); return `<span class="${have >= c ? 'ok' : 'no'}" title="${ITEM[ids[0]].name}">${iconImg(ids[0], 16)}${ITEM[ids[0]].name} ${have}/${c}</span>`; }).join('')}</div></div>`;
      const btn = document.createElement('button');
      btn.className = 'make'; btn.disabled = !can; btn.textContent = r.furnace ? 'Smelt' : 'Craft';
      btn.addEventListener('click', () => {
        if (r.furnace) { smelt(r); return; }
        for (const [ids, c] of r.inputs) inv.removeAny(ids, c);
        give(r.out, r.n);
        sound.play('craft');
        renderPanel();
      });
      row.appendChild(btn); info.appendChild(row);
    } else if (nearStation('table')) info.innerHTML = CRAFT_BOOK;   // (the book lying open on the crafting table)
    else if (sorted.length) info.innerHTML = '<div class="rhint">Pick a recipe to see what it needs. Green ones you can make right now.</div>';
  } else if (openPanel === 'map') {
    $('map').hidden = false;
    drawMap();
  } else if (openPanel === 'help') {
    $('help').hidden = false;
  } else if (openPanel === 'designs') {
    renderDesigns();
  } else if (openPanel === 'friends') {
    renderFriends();
  } else if (openPanel === 'shop') {
    $('shop').hidden = false;
    money.render($('shopBox'));
  }
}
// The map: the whole world from above, the wonders, and you.
let mapBase = null, mapWhole = false;
function drawMap() {
  const c = $('mapCanvas'), n = world.n;
  // Polis World 2: the map shows the land you're in (or the whole world), drawn from its shape in the background.
  const landHere = landAt(P.x / KM, P.z / KM), showLand = mapWhole ? null : landHere;
  const view = landView(showLand), vkey = view.join(',');
  fitMap(c, view);
  if (!mapBase || mapBase.key !== vkey) {
    mapBase = { key: vkey, pic: null };
    mapPicture(world.mapId, 512, view).then((pic) => { if (mapBase.key === vkey) { mapBase.pic = pic; if (openPanel === 'map') drawMap(); } });
  }
  const size = c.width, s = size / n, g = c.getContext('2d');
  g.fillStyle = '#2c5c9e'; g.fillRect(0, 0, c.width, c.height);
  g.imageSmoothingEnabled = true;
  if (mapBase.pic) g.drawImage(mapBase.pic, 0, 0, c.width, c.height);
  $('mapTitle').textContent = showLand ? MAPS[showLand].name : MAPS[world.mapId].name;
  $('mapWhole').textContent = showLand || !landHere ? 'Whole world' : `Just ${MAPS[landHere].name}`;
  $('mapWhole').hidden = !landHere;
  const L = (x) => ((x / KM - view[0]) / view[2]) * 100, T = (z) => ((z / KM - view[1]) / view[3]) * 100;
  const pins = $('mapPins'); pins.innerHTML = '';
  for (const [id, p] of Object.entries(G.placed)) {
    const b = document.createElement('button');
    // Every city is named on the map, so you can learn where they are; ones you haven't visited yet are grey, and you
    // can only travel to a place once you've walked there yourself. Atlantis stays a mystery until you find it.
    const found = G.found.has(id), secret = id === 'atlantis' && !found;
    b.className = 'pin' + (found ? ' found' : ' unfound');
    b.style.left = `${L(p.x)}%`; b.style.top = `${T(p.z)}%`;
    b.textContent = secret ? '?' : SITE_TEXT[id].name;
    b.title = found ? `Travel to ${SITE_TEXT[id].name}` : secret ? 'A legend… somewhere under the sea?' : `${SITE_TEXT[id].name}: not visited yet. Click to put it on your compass, then walk there.`;
    b.addEventListener('click', () => { if (!G.found.has(id)) { if (secret) message('Nobody knows where Atlantis is. Keep exploring!'); else aimFor(SITE_TEXT[id].name, p.x, p.z); return; } if (id === BANK_ID && G.bank) travel(G.bank.door[0], G.bank.door[1]); else travel(p.x - 14, p.z + 3); });
    pins.appendChild(b);
  }
  // The great cities of this land. Found ones can be travelled to; the others go on your compass.
  for (const [id, c2] of Object.entries(G.cities)) {
    const b = document.createElement('button'), found = G.found.has(id), name = CITY_NAME[id] || id;
    b.className = 'pin' + (found ? ' found' : ' unfound');
    b.style.left = `${L(c2.center[0])}%`; b.style.top = `${T(c2.center[1])}%`;
    b.textContent = name;
    b.title = found ? `Travel to ${name}` : `${name}: not visited yet. Click to put it on your compass, then walk there.`;
    b.addEventListener('click', () => { if (!G.found.has(id)) { aimFor(name, c2.center[0], c2.center[1]); return; } travel(c2.center[0] + c2.R + 20, c2.center[1]); });
    pins.appendChild(b);
  }
  // (test 51) The villages: the ones you've walked into can be travelled to; the rest go on your compass.
  for (const V of allVillages()) {
    const b = document.createElement('button'), found = G.found.has('village:' + V.id);
    b.className = 'pin village' + (found ? ' found' : ' unfound');
    b.style.left = `${L(V.x)}%`; b.style.top = `${T(V.z)}%`;
    b.textContent = V.name;
    b.title = found ? `Travel to the village of ${V.name}` : `The village of ${V.name}: not visited yet. Click to put it on your compass, then walk there.`;
    b.addEventListener('click', () => { if (!found) { aimFor(V.name, V.x, V.z); return; } travel(V.x + 4, V.z + 4); });
    pins.appendChild(b);
  }
  if (G.mj) {
    // Hugh's megajungle, up on its plateau. Once you've been there you can travel to the foot of its stair.
    const mjb = document.createElement('button'), found = G.found.has('megajungle');
    mjb.className = 'pin' + (found ? ' found' : ' unfound'); mjb.textContent = 'Megajungle';
    mjb.style.left = `${L(G.mj.cx)}%`; mjb.style.top = `${T(G.mj.cz)}%`;
    mjb.title = found ? 'Travel to the megajungle' : 'The megajungle: not visited yet. Walk (or fly) there to unlock travel.';
    mjb.addEventListener('click', () => { if (!found) { aimFor('Megajungle', G.mj.cx, G.mj.cz); return; } const st = G.mj.stairs || [G.mj.cx, G.mj.cz + G.mj.R + 8]; travel(st[0], st[1]); });
    pins.appendChild(mjb);
  }
  const home = document.createElement('button');
  home.className = 'pin home'; home.textContent = 'Home';
  home.style.left = `${L(G.camp.spawn[0])}%`; home.style.top = `${T(G.camp.spawn[1])}%`;
  home.addEventListener('click', () => travel(G.camp.spawn[0], G.camp.spawn[1]));
  pins.appendChild(home);
  const sp = G.spawn && Array.isArray(G.spawn.at) ? G.spawn : null;
  if (sp) {
    const b = document.createElement('button');
    b.className = 'pin spawn'; b.textContent = G.spawn.bed ? 'Bed' : 'Spawn'; b.title = 'Your spawn point: where you wake up after you faint';
    b.style.left = `${L(sp.at[0])}%`; b.style.top = `${T(sp.at[2])}%`;
    b.addEventListener('click', () => { travel(sp.at[0], sp.at[2]); setOnGround(sp.at[0], sp.at[2], sp.at[1]); });
    pins.appendChild(b);
  }
  if ($('mapSpawn')) $('mapSpawn').textContent = sp ? 'Move my spawn point here' : 'Make this my spawn point';
  // Every animal you've tamed, so you can always find your horse again (the iPhone game does this too).
  for (const m of mobs) {
    if (!m.tame || m.dead) continue;
    const t = document.createElement('div');
    t.className = 'pin tamed'; t.title = `Your ${mobName(m)}`;
    t.style.left = `${L(m.x)}%`; t.style.top = `${T(m.z)}%`;
    pins.appendChild(t);
  }
  // Friends playing here with you: their names, so you can find each other.
  for (const o of others.values()) {
    if (!o.s) continue;
    const f = document.createElement('div');
    f.className = 'pin friend'; f.textContent = o.name; f.title = `${o.name} is here`;
    f.style.left = `${L(o.x)}%`; f.style.top = `${T(o.z)}%`;
    pins.appendChild(f);
  }
  // You: a red dot on top of everything (it used to hide under the Home label).
  const me = document.createElement('div');
  me.className = 'pin you arrow'; me.title = 'You are here, facing this way';
  me.style.left = `${L(P.x)}%`; me.style.top = `${T(P.z)}%`;
  me.style.transform = `translate(-50%, -50%) rotate(${heading().toFixed(0)}deg)`;
  pins.appendChild(me);
  // Anything outside the part being shown is left off.
  for (const el of pins.children) { const l = parseFloat(el.style.left), t = parseFloat(el.style.top); if (l < -1 || t < -1 || l > 101 || t > 101) el.hidden = true; }
  // Names that would pile on top of each other (Athens, Delphi and Olympia are close together) shrink to dots, the
  // places you've found and the bigger cities keeping their names first.
  const named = [...pins.querySelectorAll('.pin.found, .pin.unfound')].sort((a, b) => (b.classList.contains('found') - a.classList.contains('found')));
  requestAnimationFrame(() => declutter([pins.querySelector('.pin.home'), ...named].filter(Boolean)));
  void s;
}
function travel(x, z) {
  fallGrace = 3;
  if (machines && machines.riding) machines.leave(P, true);   // the machine stays behind where you left it
  if (P.ride) { const m = P.ride; P.ride = null; m.ridden = false; m.tx = m.x; m.tz = m.z; m.home = [m.x, m.z]; }   // your horse stays where it was grazing
  const [lx, lz] = world.nearestLand(Math.floor(x), Math.floor(z));
  setOnGround(lx + 0.5, lz + 0.5);
  closePanels();
  message('You travelled there.');
}
function updateHelp() {
  $('helpDesk').hidden = input.mode !== 'desk';
  $('helpTouch').hidden = input.mode !== 'touch';
  $('pausedHint').textContent = input.mode === 'desk' ? 'Click to play' : 'Tap to play';
  $('helpLook').textContent = input.freeLook ? 'Move the mouse to look around (rest it by the edge to keep turning)' : 'Look around';
}


// ---------- designs: save something you built as a design, then build copies of it anywhere ----------
const DESIGN_KEY = 'polis-world-designs-1', MAX_DESIGN = 40;
let designs = (() => { try { return JSON.parse(localStorage.getItem(DESIGN_KEY) || '[]'); } catch (_) { return []; } })();
const saveDesigns = () => { try { localStorage.setItem(DESIGN_KEY, JSON.stringify(designs)); } catch (_) { /* storage off: designs last until you close the page */ } };
const D = { mode: null, a: null, pick: null, rot: 0, ghost: null, anchor: null, jobs: [], free: false };
try { D.free = localStorage.getItem('polis-world-free-build') === '1'; } catch (_) { /* ignore */ }
const selBox = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: 0xffd34d }));
selBox.visible = false; scene.add(selBox);
/// The item a block is built from (and what building it costs).
const blockItem = (() => { const m = new Map(SELF); m.set(60, 'furnace'); return (b) => m.get(b) ?? null; })();
function rle(arr) { const out = []; for (let i = 0; i < arr.length;) { let j = i; while (j < arr.length && arr[j] === arr[i] && j - i < 65535) j++; out.push(arr[i], j - i); i = j; } return out; }
function unrle(r, n) { const a = new Uint16Array(n); let k = 0; for (let i = 0; i < r.length; i += 2) for (let c = 0; c < r[i + 1]; c++) a[k++] = r[i]; return a; }
function designCells(d) { if (!d._cells) d._cells = unrle(d.cells, d.w * d.h * d.d); return d._cells; }
/// The design turned `rot` quarter-turns: returns its size and a function giving the block at (x, y, z).
function rotated(d, rot) {
  const c = designCells(d), W = rot % 2 ? d.d : d.w, Dp = rot % 2 ? d.w : d.d;
  const at = (x, y, z) => {
    let sx, sz;
    if (rot === 0) { sx = x; sz = z; } else if (rot === 1) { sx = z; sz = d.d - 1 - x; } else if (rot === 2) { sx = d.w - 1 - x; sz = d.d - 1 - z; } else { sx = d.w - 1 - z; sz = x; }
    return c[(y * d.d + sz) * d.w + sx];
  };
  return { w: W, h: d.h, d: Dp, at };
}
function designCost(d) {
  const need = new Map(), c = designCells(d);
  for (const b of c) { if (!b || IS_WATER[b]) continue; const id = blockItem(b); if (id) need.set(id, (need.get(id) || 0) + 1); }
  return need;
}
function missing(need) { const out = []; for (const [id, n] of need) { const have = inv.count(id); if (have < n) out.push([id, n - have]); } return out; }
function startDesign(mode, pick = null) {
  closePanels(true);
  D.mode = mode; D.a = null; D.pick = pick; D.rot = 0;
  if (D.ghost) { scene.remove(D.ghost); D.ghost = null; }
  if (mode === 'place') buildGhost();
  $('designBar').hidden = false; document.body.classList.add('designing');
  designText();
  if (input.mode === 'desk') requestLock();
}
function endDesign() {
  D.mode = null; D.a = null; selBox.visible = false;
  if (D.ghost) { scene.remove(D.ghost); D.ghost.traverse((o) => o.geometry?.dispose()); D.ghost = null; }
  $('designBar').hidden = true; document.body.classList.remove('designing');
}
function designText() {
  const t = $('designText'), go = $('designGo'), rot = $('designRotate');
  rot.hidden = D.mode !== 'place';
  if (D.mode === 'corner1') { t.textContent = 'Point at one bottom corner of your building and ' + (input.mode === 'desk' ? 'click.' : 'press Mark.'); go.textContent = 'Mark'; }
  else if (D.mode === 'corner2') { t.textContent = 'Now point at the opposite top corner and ' + (input.mode === 'desk' ? 'click.' : 'press Mark.'); go.textContent = 'Mark'; }
  else if (D.mode === 'place') {
    const d = designs[D.pick], miss = D.free ? [] : missing(designCost(d));
    t.textContent = `${d.name}: ` + (miss.length ? `you still need ${miss.slice(0, 3).map(([id, n]) => `${n} ${ITEM[id].name}`).join(', ')}${miss.length > 3 ? '…' : ''}` : (input.mode === 'desk' ? 'click to build it here · R or right-click to turn it' : 'press Build here'));
    go.textContent = 'Build here';
  }
}
function aimCell() {
  const a = aimFrom();
  if (!a.block) return null;
  const t = a.block;
  return IS_CROSS[t.b] ? [t.x, t.y, t.z] : [t.x + t.face[0], t.y + t.face[1], t.z + t.face[2]];
}
function designAction() {
  if (D.mode === 'corner1' || D.mode === 'corner2') {
    const a = aimFrom();
    if (!a.block) { message('Point at a block.'); return; }
    const c = [a.block.x, a.block.y, a.block.z];
    if (D.mode === 'corner1') { D.a = c; D.mode = 'corner2'; designText(); return; }
    const lo = [0, 1, 2].map((k) => Math.min(D.a[k], c[k])), hi = [0, 1, 2].map((k) => Math.max(D.a[k], c[k]));
    const size = [0, 1, 2].map((k) => hi[k] - lo[k] + 1);
    if (size.some((v) => v > MAX_DESIGN)) { message(`That's too big: a design can be up to ${MAX_DESIGN} blocks each way.`); return; }
    const cells = new Uint16Array(size[0] * size[1] * size[2]);
    let count = 0;
    for (let y = 0; y < size[1]; y++) for (let z = 0; z < size[2]; z++) for (let x = 0; x < size[0]; x++) {
      let b = world.get(lo[0] + x, lo[1] + y, lo[2] + z);
      if (IS_WATER[b] || (IS_CROSS[b] && b !== 56 && b !== 58 && !(b >= 47 && b <= 50)) || b === 20) b = 0;
      cells[(y * size[2] + z) * size[0] + x] = b; if (b) count++;
    }
    if (!count) { message('There are no blocks in there.'); return; }
    D.pending = { w: size[0], h: size[1], d: size[2], cells: rle([...cells]), count };
    endDesign();
    $('designName').value = `My building ${designs.length + 1}`;
    $('nameBox').hidden = false; openPanel = 'name';
    if (document.pointerLockElement) document.exitPointerLock();
    setTimeout(() => { $('designName').focus(); $('designName').select(); }, 50);
    return;
  }
  if (D.mode === 'place') buildHere();
}
function buildGhost() {
  if (D.ghost) { scene.remove(D.ghost); D.ghost.traverse((o) => o.geometry?.dispose()); }
  const d = designs[D.pick], r = rotated(d, D.rot);
  const mini = { n: Math.max(r.w, r.d), meshRange: () => [0, r.h], get(x, y, z) { return x < 0 || z < 0 || x >= r.w || z >= r.d || y < 0 || y >= r.h ? 0 : r.at(x, y, z); } };
  const g = new THREE.Group();
  if (!D.ghostMat) D.ghostMat = new THREE.MeshLambertMaterial({ map: atlasTex, transparent: true, opacity: 0.55, depthWrite: false, alphaTest: 0.1 });
  for (let cz = 0; cz * CS < mini.n; cz++) for (let cx = 0; cx * CS < mini.n; cx++) {
    const m = meshChunk(mini, cx, cz, mini);
    for (const geo of [m.solid, m.cut]) if (geo) g.add(new THREE.Mesh(geo, D.ghostMat));
  }
  g.userData.size = r;
  D.ghost = g; scene.add(g);
}
function updateDesign(dt) {
  // Building a design, one layer at a time.
  for (let i = D.jobs.length - 1; i >= 0; i--) {
    const j = D.jobs[i];
    j.t -= dt;
    if (j.t > 0) continue;
    j.t = 0.12;
    const y = j.layer++;
    for (let z = 0; z < j.r.d; z++) for (let x = 0; x < j.r.w; x++) {
      const b = j.r.at(x, y, z);
      if (!b) continue;
      const wx = j.o[0] + x, wy = j.o[1] + y, wz = j.o[2] + z, cur = world.get(wx, wy, wz);
      if ((cur === 0 || (IS_CROSS[cur] && !IS_WATERY[cur]) || IS_WATER[cur]) && siteOf(wx, wy, wz) === null && wy > 0 && wy < H - 1) setBlock(wx, wy, wz, b);
      else { const id = blockItem(b); if (id && !j.free) j.refund.set(id, (j.refund.get(id) || 0) + 1); }
    }
    if (y % 2 === 0) burst(j.o[0] + j.r.w / 2, j.o[1] + y + 0.5, j.o[2] + j.r.d / 2, T.planks);
    if (j.layer >= j.r.h) {
      D.jobs.splice(i, 1);
      for (const [id, n] of j.refund) give(id, n);
      message(`${j.name} is built!` + (j.refund.size ? ' (Some spots were blocked, so you got those blocks back.)' : ''));
      scheduleSave();
    }
  }
  if (!D.mode) return;
  if (D.mode === 'corner1' || D.mode === 'corner2') {
    const a = aimFrom();
    const c = a.block ? [a.block.x, a.block.y, a.block.z] : null;
    const p = D.a || c;
    if (!p) { selBox.visible = false; return; }
    const q = D.a && c ? c : p;
    const lo = [0, 1, 2].map((k) => Math.min(p[k], q[k])), hi = [0, 1, 2].map((k) => Math.max(p[k], q[k]));
    selBox.visible = true;
    selBox.scale.set(hi[0] - lo[0] + 1.02, hi[1] - lo[1] + 1.02, hi[2] - lo[2] + 1.02);
    selBox.position.set((lo[0] + hi[0] + 1) / 2, (lo[1] + hi[1] + 1) / 2, (lo[2] + hi[2] + 1) / 2);
    return;
  }
  if (D.mode === 'place' && D.ghost) {
    const c = aimCell();
    D.ghost.visible = !!c;
    if (!c) return;
    const r = D.ghost.userData.size;
    // The building starts where you point and stretches away from you, so it never lands on top of you.
    const fx = Math.sin(P.yaw), fz = Math.cos(P.yaw);
    if (Math.abs(fx) > Math.abs(fz)) D.anchor = [fx > 0 ? c[0] : c[0] - r.w + 1, c[1], c[2] - Math.floor(r.d / 2)];
    else D.anchor = [c[0] - Math.floor(r.w / 2), c[1], fz > 0 ? c[2] : c[2] - r.d + 1];
    D.ghost.position.set(...D.anchor);
    const miss = D.free ? [] : missing(designCost(designs[D.pick]));
    D.ghostMat.color.setHex(miss.length ? 0xff7a6a : 0x9cff9c);
  }
}
function buildHere() {
  if (!D.anchor) { message('Point at the ground where you want it.'); return; }
  const d = designs[D.pick], need = designCost(d), miss = D.free ? [] : missing(need);
  const r = D.ghost.userData.size, o = D.anchor;
  if (P.x + 0.3 > o[0] && P.x - 0.3 < o[0] + r.w && P.z + 0.3 > o[2] && P.z - 0.3 < o[2] + r.d && P.y + 1.8 > o[1] && P.y < o[1] + r.h) { message("Step back a little: you're standing where it would go."); return; }
  if (miss.length) { message(`You need ${miss.slice(0, 3).map(([id, n]) => `${n} more ${ITEM[id].name}`).join(', ')}${miss.length > 3 ? ', and more' : ''}.`); return; }
  if (!D.free) for (const [id, n] of need) inv.remove(id, n);
  refreshHotbar();
  D.jobs.push({ name: d.name, r: rotated(d, D.rot), o: D.anchor.slice(), layer: 0, t: 0, refund: new Map(), free: D.free });
  endDesign();
}
function renderDesigns() {
  $('designs').hidden = false;
  $('designFree').checked = D.free;
  const box = $('designList'); box.innerHTML = '';
  if (!designs.length) { box.innerHTML = '<p class="maphint">No designs yet. Press “Design a building” to make one.</p>'; return; }
  designs.forEach((d, i) => {
    const need = designCost(d), miss = missing(need);
    const row = document.createElement('div'); row.className = 'recipe';
    const parts = [...need].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, n]) => { const have = inv.count(id); return `<span class="${have >= n || D.free ? 'ok' : 'no'}">${iconImg(id, 16)}${have}/${n}</span>`; }).join('');
    row.innerHTML = `<div class="ri">${iconImg('_plan', 32)}</div><div class="rt"><b></b><small>${d.w} × ${d.h} × ${d.d} blocks · ${d.count} blocks to build</small><div class="needs">${parts}${need.size > 5 ? '<span>…</span>' : ''}</div></div>`;
    row.querySelector('b').textContent = d.name;
    if (d.parts) { const ed = document.createElement('button'); ed.className = 'make edit'; ed.textContent = 'Change'; ed.title = 'Change this design in the designer'; ed.addEventListener('click', () => openDesigner(d, i)); row.appendChild(ed); }
    const go = document.createElement('button'); go.className = 'make'; go.textContent = 'Place';
    go.disabled = !D.free && miss.length > 0;
    go.title = go.disabled ? 'Collect the blocks first, or turn on free building' : 'Place a copy';
    go.addEventListener('click', () => startDesign('place', i));
    const del = document.createElement('button'); del.className = 'make del'; del.textContent = 'Delete';
    del.addEventListener('click', () => { if (del.dataset.sure) { designs.splice(i, 1); saveDesigns(); renderDesigns(); } else { del.dataset.sure = '1'; del.textContent = 'Sure?'; } });
    row.appendChild(go); row.appendChild(del); box.appendChild(row);
  });
}
$('designNew').addEventListener('click', () => startDesign('corner1'));
$('designDraw').addEventListener('click', () => openDesigner(null, designs.length + 1));
// The designer window (designer.js): made once the block pictures are ready.
let designer = null;
function openDesigner(d, i) {
  if (!designer) return;
  closePanels(true);
  openPanel = 'designer';
  if (document.pointerLockElement) document.exitPointerLock();
  input.keys.clear(); input.mining = false;
  designer.open(d, d ? i : i);
  refreshPaused();
}
function makeDesigner() {
  // The designer has a studio light of its own: plain blocks, without the weather, cloud shadows or rain of the world.
  const studio = { solid: blockMaterial(atlasTex, 'solid', QUALITY.fast, true), cut: blockMaterial(atlasTex, 'cut', QUALITY.fast, true) };
  designer = createDesigner({
    mats: studio, ghostTex: atlasTex, rle, message,
    iconOf: (id) => ICONS[id] ?? '', itemOf: (b) => blockItem(b), count: (id) => inv.count(id), free: () => D.free,
    onSave(design, index) {
      if (index >= 0 && designs[index]) designs[index] = design; else designs.push(design);
      saveDesigns();
      toast(`Saved the design “${design.name}”`, '_plan');
    },
    onClose(saved) {
      if (openPanel === 'designer') openPanel = null;
      if (saved) { openPanel = 'designs'; renderPanel(); } else if (input.mode === 'desk' && G.started) requestLock();
      refreshPaused();
    },
  });
}
$('designFree').addEventListener('change', (e) => { D.free = e.target.checked; try { localStorage.setItem('polis-world-free-build', D.free ? '1' : '0'); } catch (_) { /* ignore */ } renderDesigns(); });
$('designsDone').addEventListener('click', () => closePanels());
$('designGo').addEventListener('click', () => designAction());
$('designRotate').addEventListener('click', () => { D.rot = (D.rot + 1) % 4; buildGhost(); });
$('designCancel').addEventListener('click', () => { endDesign(); message('Cancelled.'); });
$('nameSave').addEventListener('click', () => {
  const name = $('designName').value.trim() || `My building ${designs.length + 1}`;
  designs.push({ name, ...D.pending }); D.pending = null; saveDesigns();
  $('nameBox').hidden = true; openPanel = null;
  toast(`Saved the design “${name}”`, '_plan');
  togglePanel('designs');
});
$('nameCancel').addEventListener('click', () => { D.pending = null; $('nameBox').hidden = true; openPanel = null; closePanels(); });
$('invSearch').addEventListener('input', () => { craftPick = null; if (openPanel === 'inventory') renderPanel(); });
$('invSearch').addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') { if (e.target.value) { e.target.value = ''; renderPanel(); } else { e.target.blur(); closePanels(); } } });
$('designName').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('nameSave').click(); e.stopPropagation(); });

// ---------- saving (in this browser) ----------
let saveTimer = 0, saveSoon = false;
function scheduleSave() { saveSoon = true; }
function save() {
  if (guestWorld) return;   // a guest saves nothing: their own world at home stays exactly as it was
  try {
    const edits = [];
    for (const [i, b] of world.allEdits()) edits.push(i, b);
    const bag = new Inventory(); bag.slots = inv.slots.map((s) => s && { ...s });
    for (const d of drops) bag.add(d.id, d.n);
    localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 1, wv: WORLD_VERSION, n: world.n, map: world.mapId, layout: 4, home: G.camp.spawn, otherHomes: G.otherHomes || undefined, grow: GROW, story: G.story || undefined, fire: G.fire || undefined, fert: G.fert, chests: G.chests, books: G.books, conquered: G.conquered, farms: G.farms || undefined, buildings: G.buildings?.length ? G.buildings : undefined, store: G.store, treasury: G.treasury || undefined, mint: G.mint, econ: G.econ, libraryCount: G.libraryCount || undefined, ground: drops.some((d) => d.thrown) ? drops.filter((d) => d.thrown).map((d) => [d.id, d.n, +d.x.toFixed(2), +d.y.toFixed(2), +d.z.toFixed(2)]) : undefined, builtTypes: G.builtTypes || undefined, cleared: G.cleared || undefined, paths: G.paths || undefined, capital: G.capital || undefined, builtSites: G.builtSites || undefined, quarried: G.quarried || undefined, built: G.built || 0, edits, inv: bag.slots, p: [P.x, P.y, P.z, P.yaw, P.pitch], clock: G.clock, stars: G.stars, found: [...G.found], talked: [...G.talked], hunger: G.hunger, health: G.health, sel: selected, fp2: G.firstPerson, relics: [...G.relics], villagers: G.villagers, giftDay: G.giftDay, worn: G.worn, aim: G.aim || undefined, favour: G.favour, kingTask: G.kingTask, royal: G.royal || undefined, machines: machines ? machines.state() : undefined,
      animals: keptAnimals(), money: money.state(), terrain: 5, keep: G.keep?.length ? G.keep : undefined, keep3: G.keep3?.length ? G.keep3 : undefined, keep4: G.keep4?.length ? G.keep4 : undefined, keep5: G.keep5?.length ? G.keep5 : undefined, spawn: G.spawn || undefined, seen: G.seen?.size ? [...G.seen] : undefined, tried: G.tried?.size ? [...G.tried] : undefined }));
  } catch (_) { /* storage may be off (private window): the game still plays */ }
}
/// Your own animals (in the pens, and any you've tamed), as they're saved.
/// The 64 m squares of a world saved before the ground changed that should keep their old ground: everywhere anything
/// was built or changed, your home, where you were standing, your villagers and your animals.
function oldGround(s) {
  const cells = new Set(), n = MAP_SIZE, add = (x, z) => { if (Number.isFinite(x) && Number.isFinite(z)) cells.add(Math.floor(x / 64) + ',' + Math.floor(z / 64)); };
  const ed = s.edits || [];
  for (let i = 0; i + 1 < ed.length; i += 2) { const k = ed[i]; add(k % n, Math.floor(k / n) % n); }
  if (s.home) add(s.home[0], s.home[1]);
  for (const h of Object.values(s.otherHomes || {})) if (Array.isArray(h)) add(h[0], h[1]);
  if (s.p) add(s.p[0], s.p[2]);
  for (const v of s.villagers || []) { if (v.home) add(v.home[0], v.home[1]); if (v.spot) add(v.spot[0], v.spot[1]); if (v.work?.site) add(v.work.site[0], v.work.site[1]); if (v.houseAt) add(v.houseAt[0], v.houseAt[1]); }
  for (const a of s.animals || []) { add(a.x, a.z); if (a.home) add(a.home[0], a.home[1]); }
  const st = s.story;
  if (st) for (const k of ['at', 'camp', 'survivorAt', 'captivesAt']) if (Array.isArray(st[k])) add(st[k][0], st[k][1]);
  return [...cells].map((k) => k.split(',').map(Number));
}
function keptAnimals() { return mobs.filter((m) => !m.dead && !m.mount && !m.follow && (isKept(m) || m.tame)).map((m) => ({ kind: m.kind, vr: m.vr || undefined, x: m.x, z: m.z, home: m.home, young: m.young, age: m.age, bred: m.bred, tame: !!m.tame, clones: m.clones || 0, cloneDay: m.cloneDay ?? -1 })); }
function load() {
  try { const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); return s && s.v === 1 ? s : null; } catch (_) { return null; }
}
// Only save once the game has started: on the launch page there's nothing to save yet, and saving then would write an empty world over yours.
addEventListener('visibilitychange', () => { if (document.hidden && world && G.started) save(); });
addEventListener('pagehide', () => { if (world && G.started) save(); });

// ---------- playing together ----------
// One computer is the host: its world, its save. Friends join it from their own computers with a code (net.js), once
// the host has let them in. The host is in charge of the world: every block anyone changes goes to the host, which
// keeps it (and saves it) and passes it on to everyone; the host also keeps the time of day, the weather and the
// lightning. Everyone keeps their own body, hunger, things and stars. A guest never saves anything: their own world at
// home stays exactly as it was, and what they build here stays in the host's world.
const NAME_KEY = 'polis-name';                       // the name you last played under (kept apart from the world)
const FRIEND_BACKUPS = 'polis-friend-backups';       // the spare copies made as friends came in (only the newest 3 are kept)
const net = createNet({ request: netRequest, joined: netJoined, left: netLeft, message: netMessage, lost: netLost });
const others = new Map();                            // everyone else here: id → { name, body, tag, mount, s (where they are) … }
let netEdits = [], netQuiet = [], netApplying = false;
let guestWorld = null;                               // (a guest) the host's world as it arrived; set for as long as you're a guest
let netMe = -1, netHostName = '', netQueue = [], netAsking = [], netBackedUp = false, netNoRoom = false, netRefused = false, netGoHome = false;
let netSendT = 0, netIdleT = 0, netSkyT = 0, netLastP = '', netLastLook = '', netWhoSeen = false;
const together = () => !!guestWorld || (net.role === 'host' && others.size > 0);
function storedName() { try { return cleanName(localStorage.getItem(NAME_KEY) || ''); } catch (_) { return ''; } }
function keepName(n) { try { localStorage.setItem(NAME_KEY, n); } catch (_) { /* storage off */ } }
// Friends you've let in before come straight in next time. Each computer or tablet has a long random number of its own
// (made the first time it joins anyone, and only ever sent to the world it's joining); the host remembers the numbers of
// the ones it said yes to. Nobody can guess one, so a stranger who guesses a code still has to knock.
const DEVICE_KEY = 'polis-device', KNOWN_KEY = 'polis-known-friends';
function myDevice() {
  try {
    let d = localStorage.getItem(DEVICE_KEY);
    if (!/^[0-9a-f]{32}$/.test(d || '')) { d = [...crypto.getRandomValues(new Uint8Array(16))].map((v) => v.toString(16).padStart(2, '0')).join(''); localStorage.setItem(DEVICE_KEY, d); }
    return d;
  } catch (_) { return null; }
}
function knownFriends() { try { const k = JSON.parse(localStorage.getItem(KNOWN_KEY) || '{}'); return k && typeof k === 'object' && !Array.isArray(k) ? k : {}; } catch (_) { return {}; } }
function rememberFriend(dev, name) {
  if (typeof dev !== 'string' || !/^[0-9a-f]{32}$/.test(dev)) return;
  const k = knownFriends();
  delete k[dev]; k[dev] = name;   // (newest last)
  const keys = Object.keys(k);
  for (const old of keys.slice(0, Math.max(0, keys.length - 20))) delete k[old];
  try { localStorage.setItem(KNOWN_KEY, JSON.stringify(k)); } catch (_) { /* storage off: they'll knock next time */ }
}
/// The link a friend taps to come to your door: this page, with your code on the end.
function inviteLink() {
  const u = new URL(location.href), peer = u.searchParams.get('peer');   // (peer: testing only, a PeerServer on this computer)
  u.search = ''; u.hash = '';
  u.searchParams.set('join', net.code);
  if (peer) u.searchParams.set('peer', peer);
  return u.toString();
}
let invited = null;   // (a friend) the code from the invite link this page was opened with
const NET_TROUBLE = {
  nolib: "Couldn't fetch the part of the game that connects computers. Check the internet connection and try again.",
  noserver: "Couldn't reach the free service that puts computers in touch. Check the internet connection and try again in a minute. (Inside Claude this copy of the game can't go online: open hughsgames.github.io instead.)",
  nobody: "There's no world open with that code right now. Ask your friend to open their world and send a new invite (or check the code: it's on their screen).",
  nowebrtc: "This browser can't play with friends. An up-to-date Chrome, Safari, Edge or Firefox can.",
  failed: "Couldn't connect to your friend's computer. Some school and office networks block this; at home it normally works.",
  busy: 'Already playing together.',
};

// ----- what goes between the computers -----
/// Where you are, ten times a second: x, y, z, which way you look (yaw, pitch), which way your body faces,
/// what you're doing (1 digging or swinging, 2 in water) and the animal you're riding.
function myState() {
  const r = (v) => Math.round(v * 100) / 100;
  return [r(P.x), r(P.y), r(P.z), r(P.yaw), r(P.pitch), r(playerBody.g.rotation.y), (breaking || P.swing > 0 ? 1 : 0) | (P.water ? 2 : 0), P.ride ? P.ride.kind : 0];
}
function cleanState(a) {
  if (!Array.isArray(a) || a.length < 7) return null;
  for (let i = 0; i < 7; i++) if (typeof a[i] !== 'number' || !Number.isFinite(a[i])) return null;
  return [a[0], a[1], a[2], a[3], a[4], a[5], a[6] | 0, typeof a[7] === 'string' && SPECIES[a[7]] ? a[7] : 0];
}
const cleanHeld = (id) => (typeof id === 'string' && ITEM[id] ? id : null);
function cleanWorn(w) {
  const ok = (id) => (typeof id === 'string' && ITEM[id] && ITEM[id].wear ? id : null);
  return w && typeof w === 'object' ? { body: ok(w.body), head: ok(w.head), neck: ok(w.neck) } : { body: null, head: null, neck: null };
}
/// Changed blocks, as pairs: the block's place (world.idx) and what's there now. Anything that isn't a real place or a
/// real block is left out, so nothing a friend's computer sends can spoil the world.
function cleanEdits(a) {
  if (!Array.isArray(a) || !world) return [];
  const max = world.n * world.n * H, out = [];
  for (let i = 0; i + 1 < a.length; i += 2) {
    const idx = a[i], b = a[i + 1];
    if (Number.isInteger(idx) && idx >= 0 && idx < max && Number.isInteger(b) && b >= 0 && b < 1024 && BLOCKS[b]) out.push(idx, b);
  }
  return out;
}
/// Someone else's blocks: changed here too, with the sound and the crumbs if it's near you. (`q` are blocks a sponge
/// emptied: they mustn't wake the water round them, or it would pour straight back in.)
function applyEdits(e, q) {
  if (!world || (!e.length && !q.length)) return;
  const n = world.n;
  let near = null;
  netApplying = true;
  try {
    for (let i = 0; i < e.length; i += 2) {
      const idx = e[i], b = e[i + 1], x = idx % n, z = Math.floor(idx / n) % n, y = Math.floor(idx / (n * n)), old = world.get(x, y, z);
      if (old === b) continue;
      setBlock(x, y, z, b);
      if (!near && Math.abs(x - P.x) < 16 && Math.abs(z - P.z) < 16 && Math.abs(y - P.y) < 12) near = [x, y, z, old, b];
    }
    for (let i = 0; i < q.length; i += 2) {
      const idx = q[i], b = q[i + 1], x = idx % n, z = Math.floor(idx / n) % n, y = Math.floor(idx / (n * n));
      if (world.get(x, y, z) === b) continue;
      world.set(x, y, z, b); G.edits.set(idx, b); markDirty(x, z, 1);
    }
  } finally { netApplying = false; }
  if (near) {
    const [x, y, z, old, b] = near;
    if (b === 0 && IS_SOLID[old]) { burst(x + 0.5, y + 0.5, z + 0.5, BLOCKS[old].side); sound.play(LOG_LEAVES[old] ? 'chop' : 'break'); }
    else if (b && !IS_WATER[b]) sound.play('place');
  }
  if (net.role === 'host') scheduleSave();
}
function netFlush() {
  if (!netEdits.length && !netQuiet.length) return;
  const m = { t: 'e', e: netEdits, q: netQuiet };
  netEdits = []; netQuiet = [];
  if (net.role === 'host') net.all(m); else if (net.role === 'guest') net.send(m);
}
/// The host's world as a guest needs it: the blocks, the time, the weather, the village and the animals, and where
/// the host is standing (the guest arrives beside them).
function worldForGuest() {
  const edits = [];
  for (const [i, b] of G.edits) edits.push(i, b);
  return { t: 'world', wv: WORLD_VERSION, n: world.n, edits, keep: G.keep, keep3: G.keep3, keep4: G.keep4, keep5: G.keep5, clock: G.clock, want: W.want, now: W.now, relics: [...G.relics], villagers: G.villagers,
    machines: machines ? machines.state() : undefined, animals: keptAnimals(), at: [P.x, P.y, P.z] };
}
/// (A guest) a saved game made from the host's world, with your own things, clothes and stars from your own world at
/// home if you have one there (only read, never written back), or a starter kit if you don't.
function guestSave() {
  const w = guestWorld, own = readSave(SAVE_KEY);
  const kit = new Inventory();
  for (const [id, n] of [['bronzePickaxe', 1], ['bronzeAxe', 1], ['apple', 4], ['torch', 3]]) kit.add(id, n);
  const at = w.at || [G.camp.spawn[0], world.groundY(G.camp.spawn[0], G.camp.spawn[1]), G.camp.spawn[1]];
  return { v: 1, wv: w.wv, n: w.n, edits: cleanEdits(w.edits), inv: own && Array.isArray(own.inv) ? own.inv.map((x) => (x ? { ...x } : null)) : kit.slots,
    p: [at[0], at[1], at[2], 0, -0.15], clock: Number(w.clock) || 0, stars: own ? own.stars || 0 : 0, found: own ? own.found || [] : [], talked: own ? own.talked || [] : [],
    hunger: 10, health: 10, sel: own ? own.sel ?? 0 : 0, fp2: own ? own.fp2 ?? true : true, relics: Array.isArray(w.relics) ? w.relics : [], villagers: Array.isArray(w.villagers) ? w.villagers : [],
    giftDay: Math.floor((Number(w.clock) || 0) / 1440), worn: own ? own.worn : undefined, money: own ? own.money : undefined, machines: w.machines, animals: Array.isArray(w.animals) ? w.animals.filter((a) => a && SPECIES[a.kind]) : [] };
}
/// (A guest) just arrived: stand beside the host, say where you are, and catch up on anything that happened meanwhile.
function guestArrived() {
  const at = guestWorld.at;
  if (Array.isArray(at)) {
    let placed = false;
    for (const [ox, oz] of [[1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6], [1.3, 1.3], [-1.3, -1.3], [0, 0]]) {
      if (canStand(at[0] + ox, at[1], at[2] + oz)) { P.x = at[0] + ox; P.y = at[1]; P.z = at[2] + oz; placed = true; break; }
    }
    if (!placed) setOnGround(at[0] + 1.6, at[2], at[1]);   // (the host is up a tree or in the air: you go on the ground below)
    P.yaw = Math.atan2(at[0] - P.x, at[2] - P.z) || 0;
  }
  guestWorld.edits = null;   // (built: no need to keep that copy)
  W.want = Number(guestWorld.want) || 0; W.now = Number(guestWorld.now) || 0;
  $('title').textContent = `${netHostName}'s world`;
  showCard(`Welcome to ${netHostName}'s world!`, 'Playing together', `You can build and dig here with ${netHostName}. Everything you build stays in ${netHostName}'s world.\n\nYour own world at home is safe: nothing you do here changes it. What you collect here is just for this visit.\n\nPress P (or tap Friends) to see who's here, or to go home.`);
  netLastP = ''; netLastLook = '';
  for (const m of netQueue.splice(0)) netMessage(null, m);
  refreshNetPill();
  if (!net.role) netLost('closed');
}

// ----- the host -----
function netRequest(g) {
  const h = g.hello || {};
  if (h.build !== BUILD || h.wv !== WORLD_VERSION) { net.answer(g.id, false, 'version'); return; }
  if (typeof h.dev === 'string' && knownFriends()[h.dev] !== undefined) { rememberFriend(h.dev, g.name); net.answer(g.id, true); renderFriends(); return; }   // let in before: straight in
  netAsking.push(g);
  g.askT = setTimeout(() => answerFriend(g.id, false), 90000);   // nobody answered: not this time
  sound.play('star');
  if (openPanel !== 'friends') togglePanel('friends'); else renderFriends();
}
function answerFriend(id, yes) {
  const i = netAsking.findIndex((g) => g.id === id);
  if (i < 0) return;
  const [g] = netAsking.splice(i, 1);
  clearTimeout(g.askT);
  if (yes) rememberFriend(g.hello && g.hello.dev, g.name);
  net.answer(id, yes);
  renderFriends();
  if (yes && !netAsking.length && openPanel === 'friends') closePanels();
}
/// Before the first friend comes in, a spare copy of your world, so anything a friend knocks down can be brought back
/// (the launch page's "Bring back my older world"). Only if there's plenty of room: a full browser couldn't save at all.
function backupBeforeFriends() {
  if (netBackedUp) return;
  netBackedUp = true;
  try {
    save();
    const cur = localStorage.getItem(SAVE_KEY);
    if (!cur) return;
    let used = 0;
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); used += k.length + (localStorage.getItem(k) || '').length; }
    if (used + cur.length * 2 > 2400000) { netNoRoom = true; return; }
    const key = BACKUP_PREFIX + Date.now();
    localStorage.setItem(key, cur);
    const list = JSON.parse(localStorage.getItem(FRIEND_BACKUPS) || '[]').filter((k) => typeof k === 'string' && k.startsWith(BACKUP_PREFIX) && localStorage.getItem(k) !== null);
    list.push(key);
    while (list.length > 3) localStorage.removeItem(list.shift());
    localStorage.setItem(FRIEND_BACKUPS, JSON.stringify(list));
  } catch (_) { netNoRoom = true; }
}
function everyone() {
  const list = [[0, net.name, G.worn, heldItem()?.id || null]];
  for (const g of net.guests.values()) if (g.state === 'in') list.push([g.id, g.name, g.worn || null, g.held || null]);
  return list;
}
function netJoined(g) {
  backupBeforeFriends();
  netFlush();
  net.to(g.id, { t: 'hi', you: g.id, host: net.name });
  net.to(g.id, worldForGuest());
  addOther(g.id, g.name);
  net.all({ t: 'who', list: everyone() });
  netSky();
  toast(`${g.name} came into your world`);
  renderFriends();
}
function netLeft(g, why) {
  const i = netAsking.indexOf(g);
  if (i >= 0) { netAsking.splice(i, 1); clearTimeout(g.askT); }
  if (others.has(g.id)) {
    removeOther(g.id);
    toast(why === 'home' ? `${g.name} went home` : why === 'closed' ? `${g.name} left` : `${g.name} went home`);
    net.all({ t: 'left', id: g.id, name: g.name });
  }
  renderFriends();
}

// ----- messages -----
function netMessage(g, m) {
  if (g) {   // the host, hearing from a guest
    if (m.t === 'p') { const s = cleanState(m.a); if (!s) return; const o = others.get(g.id); if (o) o.s = s; net.all({ t: 'ps', a: [[g.id, ...s]] }, g.id); return; }
    if (m.t === 'look') { g.worn = cleanWorn(m.worn); g.held = cleanHeld(m.held); const o = others.get(g.id); if (o) setOtherLook(o, g.worn, g.held); net.all({ t: 'look', id: g.id, worn: g.worn, held: g.held }, g.id); return; }
    if (m.t === 'e') { const e = cleanEdits(m.e), q = cleanEdits(m.q); if (!e.length && !q.length) return; netFlush(); applyEdits(e, q); net.all({ t: 'e', e, q }); return; }
    if (m.t === 'coins') {   // a guest giving money: to the host, or passed on to another guest
      const n = Math.floor(Number(m.n));
      if (!MONEY[m.cur] || !(n > 0 && n <= 1e6)) return;
      if (m.to === 0) money.gift(m.cur, n, g.name);
      else if (Number.isInteger(m.to) && net.guests.has(m.to)) net.to(m.to, { t: 'coins', cur: m.cur, n, from: g.name });
      return;
    }
    return;
  }
  // a guest, hearing from the host
  if (!G.started && !['wait', 'no', 'hi', 'world'].includes(m.t)) { netQueue.push(m); return; }
  switch (m.t) {
    case 'wait': joinStatus(`Asking ${cleanName(m.host) || 'your friend'} to let you in…`); return;
    case 'no': {
      netRefused = true;
      const who = netHostName || 'Your friend';
      joinStatus(m.why === 'full' ? 'That world is full: four players is the most.' : m.why === 'version' ? "Your game and your friend's are different versions. Both of you reload the page (hold Shift and click Reload), then try again." : `${who === 'Your friend' ? 'Your friend' : who} said not right now.`);
      joinIdle();
      net.stop(true);
      return;
    }
    case 'hi': netMe = m.you; netHostName = cleanName(m.host) || 'Your friend'; return;
    case 'world':
      if (guestWorld || G.started) return;
      if (m.wv !== WORLD_VERSION || !Array.isArray(m.edits)) { netRefused = true; joinStatus("Your game and your friend's are different versions. Both of you reload the page (hold Shift and click Reload), then try again."); net.stop(); return; }
      guestWorld = m;
      joinStatus(`${netHostName} let you in!`);
      launch();   // the world is built as soon as the land is ready (start), from the host's world instead of yours
      return;
    case 'who': {
      const ids = new Set();
      for (const row of Array.isArray(m.list) ? m.list : []) {
        const [id, name, worn, held] = row;
        if (!Number.isInteger(id) || id === netMe) continue;
        ids.add(id);
        const nm = cleanName(name) || 'A friend';
        let o = others.get(id);
        if (!o || o.name !== nm) { const s = o && o.s; o = addOther(id, nm); o.s = s; if (netWhoSeen) toast(`${nm} came into ${netHostName}'s world`); }
        setOtherLook(o, cleanWorn(worn), cleanHeld(held));
      }
      for (const id of [...others.keys()]) if (!ids.has(id)) removeOther(id);
      netWhoSeen = true;
      renderFriends();
      return;
    }
    case 'ps': for (const row of Array.isArray(m.a) ? m.a : []) { const o = others.get(row[0]), s = cleanState(row.slice(1)); if (o && s) o.s = s; } return;
    case 'look': { const o = others.get(m.id); if (o) setOtherLook(o, cleanWorn(m.worn), cleanHeld(m.held)); return; }
    case 'left': { const o = others.get(m.id); if (o) { toast(`${o.name} went home`); removeOther(m.id); renderFriends(); } return; }
    case 'e': applyEdits(cleanEdits(m.e), cleanEdits(m.q)); return;
    case 'coins': { const n = Math.floor(Number(m.n)); if (MONEY[m.cur] && n > 0 && n <= 1e6) money.gift(m.cur, n, cleanName(m.from) || netHostName); return; }
    case 'sky': {
      if (typeof m.c !== 'number' || !Number.isFinite(m.c)) return;
      W.want = [0, 0.35, 0.7, 1].includes(m.w) ? m.w : 0;
      if (typeof m.n === 'number' && Math.abs(W.now - m.n) > 0.12) W.now = Math.max(0, Math.min(1, m.n));
      const d = m.c - G.clock;
      if (Math.abs(d) > 4) G.clock = m.c; else G.clock += d * 0.5;
      return;
    }
    case 'bolt': {
      if (!Number.isFinite(m.x) || !Number.isFinite(m.z)) return;
      // Close by, you see the very same bolt as your friend; far away, it lands somewhere in front of you instead.
      if (Math.hypot(m.x - P.x, m.z - P.z) < 260) strike(m.x, m.z, !!m.s, m.k | 0);
      else { const r = seededN(m.k | 0), a = Math.PI / 2 - P.yaw + (r() - 0.5) * 1.4, d = 70 + r() * 150; strike(P.x + Math.cos(a) * d, P.z + Math.sin(a) * d, !!m.s, m.k | 0); }
      return;
    }
  }
}
function netLost(why) {
  if (netRefused) return;
  if (!G.started && !guestWorld) { joinIdle(); joinStatus(why === 'home' ? 'Your friend said not right now.' : "Lost touch with your friend's world. Try again?"); return; }
  if (!G.started) return;   // (still building: guestArrived shows the card)
  for (const id of [...others.keys()]) removeOther(id);
  refreshNetPill();
  netGoHome = true;
  closePanels(true);
  showCard(why === 'home' ? `${netHostName} sent you home` : `${netHostName}'s world has closed`, 'Playing together', 'Your own world at home is just as you left it. Press Continue to go back to the start.');
}
$('cardOk').addEventListener('click', () => { if (netGoHome) location.reload(); });

// ----- every frame -----
function netTick(dt) {
  if (!net.role) return;
  if (net.role === 'host' && !net.guests.size) { netEdits.length = 0; netQuiet.length = 0; return; }
  netFlush();
  // (Timed by the clock on the wall, not the game's frames: a slow computer still sends ten times a second.)
  const now = performance.now();
  if (now >= netSendT && (net.role === 'guest' ? G.started : true)) {
    netSendT = now + 100;
    const s = myState(), key = s.join(',');
    if (key !== netLastP || now > netIdleT) {
      netLastP = key; netIdleT = now + 1000;
      if (net.role === 'host') net.all({ t: 'ps', a: [[0, ...s]] }); else net.send({ t: 'p', a: s });
    }
    const held = heldItem()?.id || null, look = JSON.stringify([G.worn, held]);
    if (look !== netLastLook) {
      netLastLook = look;
      if (net.role === 'host') net.all({ t: 'look', id: 0, worn: G.worn, held }); else net.send({ t: 'look', worn: G.worn, held });
    }
  }
  if (net.role === 'host' && now >= netSkyT) netSky();
}
/// (The host) the time and the weather, every couple of seconds and whenever they jump (a night slept through).
function netSky() { if (net.role !== 'host') return; netSkyT = performance.now() + 2000; net.all({ t: 'sky', c: G.clock, w: W.want, n: Math.round(W.now * 1000) / 1000 }); }

// ----- the other players -----
function nameTag(text) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96;
  const g = c.getContext('2d');
  g.font = '900 52px Nunito, ui-rounded, system-ui, sans-serif';
  const w = Math.min(500, g.measureText(text).width + 48);
  g.fillStyle = 'rgba(12, 14, 20, 0.62)';
  g.beginPath(); if (g.roundRect) g.roundRect((512 - w) / 2, 10, w, 76, 24); else g.rect((512 - w) / 2, 10, w, 76); g.fill();
  g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 50);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, fog: false }));
  sp.renderOrder = 997; sp.center.set(0.5, 0);
  return sp;
}
/// What someone holds, as it sits in their hand (the same models as your own hand in third person).
function handModel(id) {
  const it = ITEM[id];
  if (!it) return null;
  if (ICON_CANVAS.has(id)) { const m = new THREE.Mesh(itemModel(id, 'hand'), MODEL_MAT); m.castShadow = true; return m; }
  if (!ICONS[id]) return null;
  const m = it.block && !IS_CROSS[it.block] ? cubeMesh(it.block, 0.28) : iconSprite(id);
  m.position.set(0, -0.72, 0.15);
  return m;
}
function addOther(id, name) {
  removeOther(id);
  const o = { id, name, worn: null, held: null, body: null, lookKey: null, tag: nameTag(name), mount: null, rideKind: 0, s: null, x: 0, y: 0, z: 0, ry: 0, px: 0, pz: 0, walk: 0, seen: false };
  scene.add(o.tag);
  others.set(id, o);
  setOtherLook(o, null, null);
  return o;
}
function dropBody(body) {
  scene.remove(body.g);
  body.g.traverse((m) => { if (m.isMesh && m.material === PERSON_MAT) m.geometry.dispose(); });
}
function setOtherLook(o, worn, held) {
  const key = JSON.stringify([worn, held]);
  if (o.body && key === o.lookKey) return;
  o.lookKey = key; o.worn = worn; o.held = held;
  const vis = !!(o.body && o.body.g.visible);
  if (o.body) dropBody(o.body);
  o.body = person(outfitLook(worn || {}));
  o.body.g.visible = vis;
  scene.add(o.body.g);
  const h = held && handModel(held);
  if (h) o.body.arms[1].add(h);
}
function removeOther(id) {
  const o = others.get(id);
  if (!o) return;
  if (o.body) dropBody(o.body);
  scene.remove(o.tag); o.tag.material.map.dispose(); o.tag.material.dispose();
  if (o.mount) scene.remove(o.mount.g);
  others.delete(id);
}
function updateOthers(dt) {
  for (const o of others.values()) {
    const s = o.s, b = o.body;
    if (!s) { b.g.visible = false; o.tag.visible = false; continue; }
    const [x, y, z, , pitch, ry, flags, ride] = s;
    // Glide to where they are (news comes ten times a second); a long way off means they travelled: jump there.
    if (!o.seen || Math.hypot(x - o.x, z - o.z) > 10 || Math.abs(y - o.y) > 6) { o.x = o.px = x; o.y = y; o.z = o.pz = z; o.ry = ry; o.seen = true; }
    else { const k = Math.min(1, dt * 12); o.x += (x - o.x) * k; o.y += (y - o.y) * k; o.z += (z - o.z) * k; o.ry = angleLerp(o.ry, ry, Math.min(1, dt * 14)); }
    const speed = Math.hypot(o.x - o.px, o.z - o.pz) / Math.max(dt, 1e-3);
    o.px = o.x; o.pz = o.z;
    b.g.visible = true;
    b.g.position.set(o.x, o.y, o.z); b.g.rotation.y = o.ry;
    b.head.rotation.x = -Math.max(-0.8, Math.min(0.8, pitch)) * 0.7;
    // Riding: their animal under them.
    if (ride !== o.rideKind) {
      if (o.mount) { scene.remove(o.mount.g); o.mount = null; }
      o.rideKind = ride;
      if (ride) { try { o.mount = makeAnimal(ride); o.mount.phase = 0; scene.add(o.mount.g); } catch (_) { o.mount = null; } }
    }
    if (o.mount) {
      const m = o.mount;
      m.g.position.set(o.x, o.y - seatY({ kind: ride }), o.z); m.g.rotation.y = o.ry;
      m.phase = speed > 0.5 ? m.phase + dt * 14 : 0;
      const sw = speed > 0.5 ? Math.sin(m.phase) * 0.75 : 0;
      m.legs.forEach((l, i) => { l.rotation.x = sw * (i === 0 || i === 3 ? 1 : -1); });
      b.legs[0].rotation.x = -1.35; b.legs[1].rotation.x = -1.35; b.arms[0].rotation.x = -0.75; b.arms[1].rotation.x = -0.75;
    } else {
      o.walk = speed > 0.4 ? o.walk + dt * 9 * Math.min(1, speed / 4.3) : 0;
      const sw = o.walk ? Math.sin(o.walk) * 0.75 : 0;
      b.legs[0].rotation.x = sw; b.legs[1].rotation.x = -sw; b.arms[0].rotation.x = -sw;
      b.arms[1].rotation.x = flags & 1 ? -1.3 + Math.sin(performance.now() / 60) * 0.6 : sw;
    }
    // Their name over their head, big enough to read from far away (and seen through walls, so you can find them).
    o.tag.position.set(o.x, o.y + 2.08, o.z);
    const d = camera.position.distanceTo(o.tag.position), k = Math.max(1, d / 12);
    o.tag.scale.set(2.4 * 0.62 * k, 0.45 * 0.62 * k, 1);
    o.tag.visible = d < 700 && d > 0.8;
  }
}

// ----- the Friends window (P) and the bit of the screen that says who's here -----
function refreshNetPill() {
  const el = $('netPill');
  if (!el) return;
  const names = [...others.values()].map((o) => o.name);
  if (guestWorld) { el.hidden = !names.length; el.textContent = `Playing with ${names.join(', ')}`; return; }
  if (net.role === 'host') {
    el.hidden = false;
    el.textContent = netAsking.length ? `${netAsking[0].name} is at the door: ${input.mode === 'touch' ? 'tap Friends' : 'press P'}` : names.length ? `With ${names.join(', ')} · code ${net.code}` : `Code ${net.code}: waiting for friends`;
    el.classList.toggle('knock', netAsking.length > 0);
    return;
  }
  el.hidden = true;
}
function renderFriends() {
  refreshNetPill();
  if (openPanel !== 'friends') return;
  $('friends').hidden = false;
  const hosting = net.role === 'host', guest = !!guestWorld;
  $('fStart').hidden = hosting || guest;
  $('fHosting').hidden = !hosting;
  $('fGuest').hidden = !guest;
  $('fAsk').hidden = !(hosting && netAsking.length);
  $('fStop').hidden = !hosting; $('fLeave').hidden = !guest;
  if (hosting && netAsking.length) $('fAskName').textContent = `${netAsking[0].name} wants to come into your world`;
  if (hosting) {
    $('fCode').textContent = net.code; $('fRoom').hidden = !netNoRoom;
    $('fShare').textContent = navigator.share ? 'Send an invite' : 'Copy the invite link';
    $('fLink').textContent = inviteLink();
  }
  const known = Object.values(knownFriends()).map((n) => cleanName(n) || 'a friend');
  $('fKnownBox').hidden = guest || !known.length;
  if (known.length) $('fKnown').textContent = `${known.length > 1 ? known.slice(0, -1).join(', ') + ' and ' + known[known.length - 1] : known[0]} can come straight in, because you let them in before.`;
  if (!hosting && !guest && !$('fName').value) $('fName').value = storedName();
  if (guest) $('fGuestText').textContent = `You're in ${netHostName}'s world. Everything you build stays here, and your own world at home hasn't changed.`;
  const list = $('fList'); list.innerHTML = '';
  const row = (name, note, id, kick) => {
    const r = document.createElement('div'); r.className = 'frow';
    r.innerHTML = `<b></b><span></span>`; r.querySelector('b').textContent = name; r.querySelector('span').textContent = note;
    if (id !== undefined) { const c = document.createElement('button'); c.textContent = 'Give coins'; c.addEventListener('click', () => giveCoins(id, name)); r.appendChild(c); }
    if (kick !== undefined) { const k = document.createElement('button'); k.textContent = 'Send home'; k.addEventListener('click', () => { net.kick(kick); }); r.appendChild(k); }
    list.appendChild(r);
  };
  if (hosting) { row(net.name, 'you'); for (const g of net.guests.values()) if (g.state === 'in') row(g.name, '', g.id, g.id); }
  else if (guest) { for (const o of others.values()) row(o.name, o.id === 0 ? "it's their world" : '', o.id); row(storedName() || 'You', 'you'); }
  list.hidden = !hosting && !guest;
  $('fCoins').hidden = !fCoinsTo;
  if (fCoinsTo) renderCoinGift();
}
/// Giving coins to a friend. Money moves freely where people are free to trade: in Athens, Carthage and Florence, and
/// at the World Bank. (Under a king, money changed hands at his prices, and his tax collectors watched.)
let fCoinsTo = null, fCoinsCur = null, fCoinsN = 1;
function giveCoins(id, name) {
  if (!(isFree(moneyHere) || moneyHere === BANK_ID)) { $('fStatus').textContent = 'You can give coins to a friend in Athens, Carthage or Florence, where trade is free, or at the World Bank.'; return; }
  fCoinsTo = [id, name]; fCoinsCur = null; fCoinsN = 1; $('fStatus').textContent = ''; renderFriends();
}
function renderCoinGift() {
  const [id, name] = fCoinsTo, box = $('fCoins'), held = Object.keys(MONEY).filter((c) => money.has(c) > 0);
  if (!held.includes(fCoinsCur)) fCoinsCur = held.includes(moneyHere) ? moneyHere : held[0] || null;
  fCoinsN = Math.max(1, Math.min(fCoinsN, fCoinsCur ? money.has(fCoinsCur) : 1));
  box.innerHTML = `<b>Give coins to ${name.replace(/[<>&]/g, '')}</b>` + (held.length
    ? `<div class="curgrid">${held.map((c) => `<button class="cur small${c === fCoinsCur ? ' on' : ''}" data-c="${c}">${coinImg(c, 20)}<span>${fmtMoney(c, money.has(c))}</span></button>`).join('')}</div>`
      + `<div class="drow"><span class="stepper"><button data-n="-10">−10</button><button data-n="-1">−1</button><b>${fmtMoney(fCoinsCur, fCoinsN)}</b><button data-n="1">+1</button><button data-n="10">+10</button></span><button class="go" data-give="1">Give</button><button data-cancel="1">Cancel</button></div>`
    : '<p class="fp">Your purse is empty.</p><div class="drow"><button data-cancel="1">OK</button></div>');
  box.querySelectorAll('[data-c]').forEach((b) => b.addEventListener('click', () => { fCoinsCur = b.dataset.c; renderCoinGift(); }));
  box.querySelectorAll('[data-n]').forEach((b) => b.addEventListener('click', () => { fCoinsN += Number(b.dataset.n); renderCoinGift(); }));
  box.querySelectorAll('[data-cancel]').forEach((b) => b.addEventListener('click', () => { fCoinsTo = null; renderFriends(); }));
  box.querySelectorAll('[data-give]').forEach((b) => b.addEventListener('click', () => {
    const n = fCoinsN, cur = fCoinsCur;
    if (!cur || !money.take(cur, n)) return;
    if (net.role === 'host') net.to(id, { t: 'coins', cur, n, from: net.name });
    else net.send({ t: 'coins', cur, n, to: id });
    sound.play('coin'); toast(`You gave ${name} ${fmtMoney(cur, n)}`);
    fCoinsTo = null; renderFriends();
  }));
}
$('fOpen').addEventListener('click', async () => {
  const name = cleanName($('fName').value);
  if (!name) { $('fStatus').textContent = 'Type your name first: it goes over your head, so your friends know who you are.'; $('fName').focus(); return; }
  keepName(name);
  $('fOpen').disabled = true; $('fStatus').textContent = 'Opening your world…';
  $('fShareNote').textContent = '';
  let opened = false;
  try { await net.host(name); $('fStatus').textContent = ''; opened = true; }
  catch (e) { $('fStatus').textContent = NET_TROUBLE[e.code] || NET_TROUBLE.noserver; }
  $('fOpen').disabled = false;
  renderFriends();
  if (opened) sendInvite(true);   // straight on to sending it (if the browser still counts this as the same tap)
});
/// Send the invite: the share sheet where there is one (Messages, Mail, AirDrop…), or else the link copied, ready to
/// paste into a message. `first`: right after opening the world, when the browser may not allow it without a new tap
/// (then the "Send an invite" button is there to press).
async function sendInvite(first) {
  if (net.role !== 'host') return;
  const url = inviteLink(), note = $('fShareNote');
  const text = `Come and play in ${net.name}'s world in Polis World! Tap the link to knock on the door (or type the code ${net.code}).`;
  if (navigator.share) {
    try { await navigator.share({ title: 'Polis World', text, url }); note.textContent = 'Invite sent! When your friend taps it, they knock on your door.'; return; }
    catch (e) { if (e && e.name === 'AbortError') return; if (first) { note.textContent = ''; return; } }
  }
  try { await navigator.clipboard.writeText(`${text} ${url}`); note.textContent = 'Invite copied! Paste it into a message to your friend.'; }
  catch (_) {
    note.textContent = first ? '' : 'Copy this link and send it to your friend:';
    const r = document.createRange(); r.selectNodeContents($('fLink')); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
  }
}
$('fShare').addEventListener('click', () => sendInvite(false));
$('fForget').addEventListener('click', () => { try { localStorage.removeItem(KNOWN_KEY); } catch (_) { /* storage off */ } renderFriends(); });
$('fName').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('fOpen').click(); e.stopPropagation(); });
$('fStop').addEventListener('click', () => {
  for (const g of [...netAsking]) clearTimeout(g.askT);
  netAsking = [];
  net.stop();
  for (const id of [...others.keys()]) removeOther(id);
  netBackedUp = false;
  toast('Your world is just yours again');
  renderFriends();
});
$('fLeave').addEventListener('click', () => { net.stop(); location.reload(); });
$('fAskYes').addEventListener('click', () => { if (netAsking.length) answerFriend(netAsking[0].id, true); });
$('fAskNo').addEventListener('click', () => { if (netAsking.length) answerFriend(netAsking[0].id, false); });
$('friendsDone').addEventListener('click', () => closePanels());
$('btnFriends').addEventListener('click', () => togglePanel('friends'));
$('btnFriends2').addEventListener('click', () => togglePanel('friends'));

// ----- joining from the launch page -----
function joinStatus(text) { const el = $('jStatus'); el.textContent = text; el.hidden = !text; }
$('btnJoin').addEventListener('click', () => {
  $('joinBox').hidden = false; $('btnJoin').hidden = true;
  $('jName').value = $('jName').value || storedName();
  ($('jName').value ? $('jCode') : $('jName')).focus();
});
$('jCancel').addEventListener('click', () => {
  if (net.role === 'guest' && !guestWorld) net.stop();
  $('joinBox').hidden = true; $('btnJoin').hidden = false; joinIdle(); joinStatus('');
});
async function joinFriend() {
  if (guestWorld || net.role) return;
  const name = cleanName($('jName').value), code = readCode($('jCode').value);
  if (!name) { joinStatus('Type your name first: it goes over your head, so your friend knows who you are.'); $('jName').focus(); return; }
  if (!code) { joinStatus('The code is a word and two numbers, like FOX-27.'); $('jCode').focus(); return; }
  keepName(name);
  netRefused = false;
  $('jGo').disabled = true; $('btnPlay').disabled = true; $('btnNew').disabled = true;
  joinStatus("Looking for your friend's world…");
  try { await net.join(code, name, { build: BUILD, wv: WORLD_VERSION, dev: myDevice() }); }
  catch (e) { joinIdle(); joinStatus(NET_TROUBLE[e.code] || NET_TROUBLE.failed); }
}
/// Not joining after all: the launch page's own buttons work again.
function joinIdle() { $('jGo').disabled = false; $('btnPlay').disabled = false; $('btnNew').disabled = false; }
$('jGo').addEventListener('click', joinFriend);
for (const id of ['jName', 'jCode']) $(id).addEventListener('keydown', (e) => { if (e.key === 'Enter') joinFriend(); e.stopPropagation(); });
// Opened from an invite (…?join=FOX-27): the code is filled in and, if this computer knows your name, off you go to
// knock on the door. (The code comes off the address, so going home or reloading brings back your own world.)
{
  const q = new URLSearchParams(location.search), code = readCode(q.get('join') || '');
  if (q.has('join')) { q.delete('join'); try { history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash); } catch (_) { /* fine as it is */ } }
  if (code) {
    invited = code;
    $('joinBox').hidden = false; $('btnJoin').hidden = true;
    $('jIntro').textContent = "You've been invited into a friend's world!";
    $('jCode').value = code; $('jName').value = storedName();
    try { $('joinBox').scrollIntoView({ block: 'center' }); } catch (_) { /* old browser */ }
    if ($('jName').value) joinFriend(); else { joinStatus('Type your name (it goes over your head), then press Join.'); $('jName').focus(); }
  }
}

// ---------- the launch page ----------
// Continue your world, or start a new one. Starting over never throws a world away: the old one is kept as a backup
// (as many as storage holds), and the newest backup can be brought back from this page, swapping places with the current one.
const BACKUP_PREFIX = SAVE_KEY + '-backup-';
let launchGo;
const launched = new Promise((r) => { launchGo = r; });
function readSave(key) { try { const s = JSON.parse(localStorage.getItem(key) || 'null'); return s && s.v === 1 ? s : null; } catch (_) { return null; } }
function backupKeys() { const out = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(BACKUP_PREFIX)) out.push(k); } } catch (_) { /* no storage */ } return out.sort(); }
function describeSave(s) {
  const places = (s.found || []).filter((k) => SITE_TEXT[k]).length;
  return `<b>${s.stars || 0}</b> stars · <b>${places}</b> of ${Object.keys(SITE_TEXT).length} places found · day <b>${Math.floor((s.clock || 0) / 1440) + 1}</b>`;
}
function setUpLaunch(note) {
  const cur = readSave(SAVE_KEY), keys = backupKeys(), bak = keys.length ? readSave(keys[keys.length - 1]) : null;
  $('btnBackup').hidden = !$('backupBox').hidden;
  $('saveInfo').hidden = !cur && !note;
  $('saveInfo').innerHTML = note || (cur ? 'Your world: ' + describeSave(cur) : '');
  $('btnPlay').textContent = cur ? 'Continue my world' : 'Start a new world';
  $('btnNew').hidden = !cur; $('newConfirm').hidden = true;
  $('btnRestore').hidden = !bak;
  if (bak) $('btnRestore').textContent = `Bring back my older world (${bak.stars || 0} stars)`;
}
let launchChoice = null;
// ---------- bringing your first world across (test 45) ----------
// A world from the first Polis World (before Polis World 2) can't come across block by block: the land is a different
// map. What comes is everything you carry and own: your things, stars, the places you found, your relics, your coins,
// what you're wearing, your villagers and your tame animals, all at your new home. The first world itself is never
// changed, so it can be played again or carried across again.
let carryFrom = null;
const isFirstWorld = (o) => !!o && o.v === 1 && Array.isArray(o.inv) && !o.map;
function carryAcross(o) {
  let things = 0, left = 0;
  for (const sl of o.inv || []) { if (!sl || !ITEM[sl.id]) continue; things += sl.n || 1; const rest = inv.add(sl.id, sl.n || 1); if (rest > 0) { left += rest; dropItem(sl.id, rest, P.x + (Math.random() - 0.5) * 2, P.y + 0.5, P.z + 1.5, 0.6); } }
  G.stars += o.stars || 0;
  for (const k of o.found || []) if (G.cities?.[k] || SITE_TEXT[k]) G.found.add(k);
  for (const r of o.relics || []) G.relics.add(r);
  try { if (o.money) money.load(o.money); } catch (_) { /* a purse from an older game: start with an empty one */ }
  if (o.worn && typeof o.worn === 'object') { const w = {}; for (const [k, id] of Object.entries(o.worn)) if (ITEM[id]) w[k] = id; G.worn = { ...(G.worn || {}), ...w }; }
  const [cx, cz] = G.camp.spawn, used = new Set(G.villagers.map((v) => v.name));
  let folk = 0;
  for (const v0 of o.villagers || []) {
    if (!v0 || !v0.name || used.has(v0.name) || G.villagers.length >= 16) continue;
    const v = { name: v0.name, role: v0.role || null, look: v0.look ?? Math.floor(Math.random() * 20), why: v0.why ?? 0, home: [cx + (Math.random() - 0.5) * 8, cz + 3 + Math.random() * 3], spot: null };
    G.villagers.push(v); used.add(v.name); folk++;
    const n = addVillager(v); n.x = v.home[0]; n.z = v.home[1]; n.y = soilY(Math.floor(n.x), Math.floor(n.z)); n.tx = n.x; n.tz = n.z;
  }
  let pets = 0;
  for (const a of o.animals || []) {
    const kind = ANCESTOR[a.kind] || a.kind;
    if (!SPECIES[kind] || pets >= 12) continue;
    const m = addMob(kind, cx + 6 + (Math.random() - 0.5) * 4, cz + (Math.random() - 0.5) * 4, !!a.young);
    m.tame = true; m.home = [m.x, m.z]; pets++;
  }
  refreshHotbar(); refreshHud(); save();
  try { localStorage.setItem('polis-carried', String(Date.now())); } catch (_) { /* no storage */ }
  showCard('Your first world came with you', 'Welcome to Polis World 2',
    `You brought ${things} things${left ? ` (${left} wouldn't fit in your pack, so they're on the ground beside you)` : ''}, ${o.stars || 0} stars, ${(o.found || []).length} places you'd found${folk ? `, ${folk} villager${folk > 1 ? 's' : ''}` : ''}${pets ? ` and ${pets} tame animal${pets > 1 ? 's' : ''}` : ''}. The land is all new, so your buildings stayed behind in your first world, which is still there, just as you left it.`);
}
function launch() { $('launch').hidden = true; launchGo(); }
/// Polis World 2: a new world starts by choosing a land and where your home goes.
async function chooseAndLaunch() {
  if (readSave(SAVE_KEY)) { launch(); return; }
  $('launch').hidden = true;
  const pick = await pickHome({ story: true });
  if (!pick) { $('launch').hidden = false; return; }
  // (test 51) Your burnt village stands a little way off from any of the villages that are still standing.
  for (const V of allVillages()) { const d = Math.hypot(pick.home[0] - V.x, pick.home[1] - V.z); if (d < VILLAGE_R + 70) { const k = (VILLAGE_R + 80) / Math.max(1, d); pick.home = [Math.round(V.x + (pick.home[0] - V.x) * k + (d < 1 ? VILLAGE_R + 80 : 0)), Math.round(V.z + (pick.home[1] - V.z) * k)]; } }
  launchChoice = pick;
  launch();
}
// The browser only lets a page make a sound after a click, so the first touch of mouse or keyboard
// anywhere starts the music, whichever way the game was opened.
for (const ev of ['pointerdown', 'keydown', 'touchstart']) window.addEventListener(ev, () => sound.start(), { capture: true });
$('btnPlay').addEventListener('click', () => sound.start());
$('btnPlay').addEventListener('click', chooseAndLaunch);
function refreshSoundBtns() {
  for (const id of ['btnSound', 'btnSound2']) { const b = $(id); if (b) b.textContent = 'Sound: ' + (sound.on ? 'on' : 'off'); }
  for (const id of ['btnMusic', 'btnMusic2']) { const b = $(id); if (b) b.textContent = 'Music: ' + (sound.musicOn ? 'on' : 'off'); }
}
// The graphics setting: Fast, Balanced or Amazing. It is kept in this browser (not in the saved world).
const GFX_ORDER = ['fast', 'balanced', 'amazing'];
const GFX_HINT = {
  fast: 'Fast: the simple look, for older computers and phones.',
  balanced: 'Balanced: glowing light, sunbeams and clear water — made for phones and smaller computers.',
  amazing: 'Amazing: everything — reflections in the water, sharper shadows and the smoothest edges. Best on a computer.',
};
function refreshGraphicsUI() {
  const q = gfx.quality;
  for (const id of ['btnGfx', 'btnGfx2']) { const b = $(id); if (b) b.textContent = 'Graphics: ' + QUALITY[q].name; }
  for (const id of ['gfxHint', 'gfxHint2']) { const h = $(id); if (h) h.textContent = GFX_HINT[q] + (gfx.floatOK ? '' : ' (This browser can only show Fast.)'); }
}
for (const id of ['btnGfx', 'btnGfx2']) $(id)?.addEventListener('click', () => {
  let i = GFX_ORDER.indexOf(gfx.quality);
  for (let k = 0; k < 3; k++) { i = (i + 1) % 3; if (gfx.setQuality(GFX_ORDER[i])) break; }
  refreshGraphicsUI(); sound.play('click');
});
refreshGraphicsUI();
for (const id of ['btnSound', 'btnSound2']) $(id)?.addEventListener('click', () => { sound.start(); sound.setOn(!sound.on, sound.musicOn); refreshSoundBtns(); sound.play('click'); });
for (const id of ['btnMusic', 'btnMusic2']) $(id)?.addEventListener('click', () => { sound.start(); sound.setOn(sound.on, !sound.musicOn); refreshSoundBtns(); sound.play('click'); });
refreshSoundBtns();
if ($('buildStamp')) $('buildStamp').textContent = BUILD;
$('btnNew').addEventListener('click', () => { $('newConfirm').hidden = false; $('btnNew').hidden = true; });
$('btnNewNo').addEventListener('click', () => setUpLaunch());
$('btnNewYes').addEventListener('click', () => {
  try {
    const cur = localStorage.getItem(SAVE_KEY);
    if (cur) localStorage.setItem(BACKUP_PREFIX + Date.now(), cur);   // if this fails (storage full), the old world stays put
    localStorage.removeItem(SAVE_KEY);
  } catch (_) { setUpLaunch('There isn\'t room to keep a backup of your world, so it hasn\'t been reset.'); return; }
  chooseAndLaunch();
});
// Backing up a world as text: it can be kept anywhere, pasted back after a browser clears its storage, and carried
// to another computer (or to a new web address, where the browser's own storage starts empty again).
$('btnBackup').addEventListener('click', () => {
  const cur = (() => { try { return localStorage.getItem(SAVE_KEY); } catch (_) { return null; } })();
  $('backupText').value = cur || '';
  $('backupBox').hidden = false;
  $('btnBackup').hidden = true;
  if (!cur) { $('backupText').value = ''; $('backupText').placeholder = "You don't have a world saved yet. Play for a moment, then come back."; }
  else { $('backupText').focus(); $('backupText').select(); }
});
$('btnBackupDone').addEventListener('click', () => { $('backupBox').hidden = true; $('btnBackup').hidden = false; setUpLaunch(); });
$('btnCopy').addEventListener('click', async () => {
  const b = $('btnCopy'), text = $('backupText').value;
  if (!text) return;
  try { await navigator.clipboard.writeText(text); b.textContent = 'Copied!'; }
  catch (_) { $('backupText').focus(); $('backupText').select(); b.textContent = 'Press Ctrl+C (or Cmd+C)'; }
  setTimeout(() => { b.textContent = 'Copy it'; }, 2500);
});
$('btnPasteBack').addEventListener('click', () => {
  const text = $('restoreText').value.trim();
  if (!text) { setUpLaunch('Paste your backup text into the box first.'); return; }
  let save = null;
  try { save = JSON.parse(text); } catch (_) { /* not a backup */ }
  if (!save || save.v !== 1 || !Array.isArray(save.inv)) { setUpLaunch("That doesn't look like a Polis World backup. Copy the whole text, from the first { to the last }."); return; }
  if (isFirstWorld(save)) { startCarry(save); return; }   // (a world from the first Polis World: bring what can come)
  try {
    const cur = localStorage.getItem(SAVE_KEY);
    if (cur) localStorage.setItem(BACKUP_PREFIX + Date.now(), cur);   // the world that was here is kept too
    localStorage.setItem(SAVE_KEY, text);
  } catch (_) { setUpLaunch("There isn't room in this browser to store that world."); return; }
  $('backupBox').hidden = true; $('btnBackup').hidden = false;
  setUpLaunch('That world is back. Press Continue to play it.');
});
$('btnRestore').addEventListener('click', () => {
  try {
    const keys = backupKeys(), k = keys[keys.length - 1], old = localStorage.getItem(k), cur = localStorage.getItem(SAVE_KEY);
    if (cur) localStorage.setItem(BACKUP_PREFIX + Date.now(), cur);
    localStorage.setItem(SAVE_KEY, old); localStorage.removeItem(k);
    setUpLaunch('Your older world is back. Press Continue to play it.');
  } catch (_) { setUpLaunch('Couldn\'t swap worlds: storage is full.'); }
});
/// Start a new world and bring a first world's things, stars, villagers and animals into it.
function startCarry(old) {
  try {
    const cur = localStorage.getItem(SAVE_KEY);
    if (cur) localStorage.setItem(BACKUP_PREFIX + Date.now(), cur);   // (the Polis World 2 world that was here is kept as a backup)
    localStorage.removeItem(SAVE_KEY);
  } catch (_) { setUpLaunch("There isn't room to keep a backup of your world, so nothing has changed."); return; }
  carryFrom = old;
  $('backupBox').hidden = true; $('btnBackup').hidden = false;
  chooseAndLaunch();
}
try { $('btnCarry').hidden = !localStorage.getItem(OLD_SAVE_KEY); } catch (_) { /* no storage */ }
$('btnCarry').addEventListener('click', () => {
  let old = null;
  try { old = JSON.parse(localStorage.getItem(OLD_SAVE_KEY)); } catch (_) { /* no storage */ }
  if (!isFirstWorld(old)) { setUpLaunch("Couldn't read your first world."); return; }
  if (readSave(SAVE_KEY) && !confirm('Start a new Polis World 2 world with your first world\'s things? The world you have now is kept as a backup.')) return;
  startCarry(old);
});
// (test 45) Your world as a file: keep it anywhere (a USB stick, an email, iCloud Drive), and load it back here or on
// another computer. A first-world file works too: it's brought across into a new world.
$('btnSaveFile').addEventListener('click', async () => {
  let text = null;
  try { text = localStorage.getItem(SAVE_KEY); } catch (_) { /* no storage */ }
  if (!text) { setUpLaunch("You don't have a world saved yet. Play for a moment, then come back."); return; }
  const name = `polis-world-2-${new Date().toISOString().slice(0, 10)}.json`, blob = new Blob([text], { type: 'application/json' });
  // On a phone or tablet the share sheet saves it to Files or iCloud; on a computer it goes to Downloads.
  try { const f = new File([blob], name, { type: 'application/json' }); if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f], title: 'My Polis World' }); setUpLaunch('Your world was saved.'); return; } } catch (err) { if (err?.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  setUpLaunch('Your world was saved as a file in your Downloads. Keep it safe!');
});
$('btnLoadFile').addEventListener('click', () => $('loadFile').click());
$('loadFile').addEventListener('change', async () => {
  const f = $('loadFile').files?.[0];
  if (!f) return;
  let text = '', save = null;
  try { text = await f.text(); save = JSON.parse(text); } catch (_) { /* not a world */ }
  $('loadFile').value = '';
  if (!save || save.v !== 1 || !Array.isArray(save.inv)) { setUpLaunch("That file isn't a Polis World world."); return; }
  if (isFirstWorld(save)) { startCarry(save); return; }
  try {
    const cur = localStorage.getItem(SAVE_KEY);
    if (cur) localStorage.setItem(BACKUP_PREFIX + Date.now(), cur);
    localStorage.setItem(SAVE_KEY, text);
  } catch (_) { setUpLaunch("There isn't room in this browser to store that world."); return; }
  setUpLaunch('That world is here now. Press Continue to play it.');
});
// The world from before Polis World 2 is still in this browser, untouched. It can be saved as a file to keep.
try { $('btnOldWorld').hidden = !localStorage.getItem(OLD_SAVE_KEY); } catch (_) { /* no storage */ }
$('btnOldWorld').addEventListener('click', () => {
  let text = null;
  try { text = localStorage.getItem(OLD_SAVE_KEY); } catch (_) { /* no storage */ }
  if (!text) return;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  a.download = `polis-world-first-world-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  setUpLaunch('Your first world was saved as a file in your Downloads. It also stays safe in this browser.');
});
setUpLaunch();
{ // (testing: ?debug&map=egypt&home=37000,30000 goes straight into the game)
  const q = new URLSearchParams(location.search);
  if (q.get('map')) launchChoice = { map: 'world', home: (q.get('home') || '57000,11000').split(',').map(Number) };
  if (q.has('debug') && !q.has('stay') && !invited) (launchChoice ? launch() : chooseAndLaunch());
}   // (testing: straight into the game; &stay stays on the launch page)

// ---------- if the device takes the 3D picture away ----------
// A phone or tablet sometimes drops a page's 3D drawing when you switch to another app or it needs memory back, and
// a computer can do the same when its graphics chip restarts. The game can't rebuild it all in place, so it saves your
// world and offers to carry on: one tap reloads the page and goes straight back into your world.
const RESUME_KEY = 'polis-resume';
let glLost = false;
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();   // (so the browser may give the picture back later)
  if (glLost) return;
  glLost = true;
  if (world && G.started) save();
  closePanels(true); $('glLost').hidden = false;
  try { document.exitPointerLock?.(); } catch (_) { /* not held */ }
}, false);
canvas.addEventListener('webglcontextrestored', () => { $('glLostText').textContent = 'The picture is ready again. Your world is saved.'; }, false);
$('glLostGo').addEventListener('click', () => {
  try { if (world && G.started && !guestWorld) { save(); sessionStorage.setItem(RESUME_KEY, '1'); } } catch (_) { /* storage off: the launch page will ask */ }
  location.reload();
});
try { if (sessionStorage.getItem(RESUME_KEY) === '1') { sessionStorage.removeItem(RESUME_KEY); if (readSave(SAVE_KEY) && !invited) launch(); } } catch (_) { /* no storage */ }

// ---------- start-up ----------
const atlasImg = new Image(), extraImg = new Image(), extraIcons = new Image();
const loadImg = (img, src) => new Promise((res) => { img.onload = res; img.onerror = res; img.src = src; });
function loadAtlas() { return Promise.all([loadImg(atlasImg, ATLAS_PNG), loadImg(extraImg, EXTRA_TILES_PNG), loadImg(extraIcons, EXTRA_ICONS_PNG)]); }
/// Icons for the new items: a little cube for blocks (drawn like the iPhone game's), a picture for everything else.
const SHEET_ICONS = { ancientMetal: 0, ancientPickaxe: 1, ancientAxe: 2, ancientShovel: 3, ancientSword: 4, kelp: 5, seagrass: 6, purpleFan: 7, yellowFan: 8, ladder: 9, trident: 10, lawTablet: 11, seahorse: 12, driedKelp: 13, _plan: 14 };
async function makeIcons() {
  const sheet = tileSheet(atlasImg, extraImg);
  const tileCanvas = (t) => { const c = document.createElement('canvas'); c.width = c.height = 10; c.getContext('2d').drawImage(sheet, (t % 8) * 10, Math.floor(t / 8) * 10, 10, 10, 0, 0, 10, 10); return c; };
  // Detailed pictures painted in code (icons.js): tools, food, ingots and the newer things to make. They replace the
  // older 16-pixel pictures, and each one can become a 3D model for your hand.
  for (const id of Object.keys(ITEM)) { const pic = paintItem(id, ITEM[id]); if (pic) { const cv = pic.canvas(); ICON_CANVAS.set(id, cv); ICONS[id] = cv.toDataURL(); } }
  useToolModels((name) => { const id = PEOPLE_TOOL[name]; return id && ICON_CANVAS.has(id) ? itemModel(id, 'hand') : null; });
  for (const [id, it] of Object.entries(ITEM)) {
    if (ICONS[id]) continue;
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    if (SHEET_ICONS[id] !== undefined) {
      const k = SHEET_ICONS[id];
      g.drawImage(extraIcons, (k % 8) * 16, Math.floor(k / 8) * 16, 16, 16, 0, 0, 32, 32);
    } else if (it.block && BLOCKS[it.block].shape === 'cube') {
      drawCube(g, BLOCKS[it.block], tileCanvas);
    } else if (it.block) {
      // Anything that isn't a cube — grass, vines, bamboo, papyrus, a ladder — can't be drawn as a
      // little box, so its picture is shown flat instead. Without this it had no picture at all.
      g.drawImage(tileCanvas(BLOCKS[it.block].side), 0, 0, 10, 10, 0, 0, 32, 32);
    } else continue;
    ICONS[id] = c.toDataURL();
    if (!it.block || IS_CROSS[it.block]) ICON_CANVAS.set(id, c);
  }
  // The older 16-pixel pictures from the phone game (meat, wheat, torches…) become 3D models too.
  await Promise.all(Object.entries(ITEM).filter(([id, it]) => ICONS[id] && !ICON_CANVAS.has(id) && (!it.block || IS_CROSS[it.block])).map(async ([id]) => {
    const img = new Image(); img.src = ICONS[id];
    try { await img.decode(); } catch (_) { return; }
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = false; g.drawImage(img, 0, 0);
    ICON_CANVAS.set(id, c);
  }));
  ICONS._plan = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(extraIcons, 6 * 16, 16, 16, 16, 0, 0, 32, 32); return c.toDataURL(); })();
}
/// A block's little cube: its top and two sides, each face 16 × 16 in a 32-pixel picture (`face(t)` gives a face's picture).
function drawCube(g, info, face) {
  const side = (t, m, dark) => { g.setTransform(...m); g.drawImage(face(t), 0, 0, 16, 16); if (dark) { g.fillStyle = `rgba(0,0,0,${dark})`; g.fillRect(0, 0, 16, 16); } };
  side(info.top, [14 / 16, 7 / 16, -14 / 16, 7 / 16, 16, 2], 0);
  side(info.side, [14 / 16, 7 / 16, 0, 1, 2, 9], 0.22);
  side(info.side, [14 / 16, -7 / 16, 0, 1, 16, 16], 0.4);
  g.setTransform(1, 0, 0, 1, 0, 0);
}
/// Once the finely painted blocks are ready, the little cubes in the hotbar and the bag are drawn again from them. Each
/// face of a 32-pixel cube is about 16 pixels across, so each face is the new picture shrunk to exactly 16 × 16 (every
/// pixel the average of the 5 × 5 it covers): as sharp as before, with the new detail.
function sharperCubeIcons(d) {
  const Tl = 10 * d.scale, C = 16 * d.scale, Pd = 3 * d.scale, faces = new Map();
  const face = (t) => {
    if (faces.has(t)) return faces.get(t);
    const c = document.createElement('canvas'); c.width = c.height = 16;
    const g = c.getContext('2d'), img = g.createImageData(16, 16), ox = (t % 16) * C + Pd, oy = Math.floor(t / 16) * C + Pd;
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const x0 = Math.floor(x * Tl / 16), x1 = Math.max(x0 + 1, Math.floor((x + 1) * Tl / 16)), y0 = Math.floor(y * Tl / 16), y1 = Math.max(y0 + 1, Math.floor((y + 1) * Tl / 16));
      let r = 0, gg = 0, b = 0, a = 0, n = 0;
      for (let sy = y0; sy < y1; sy++) for (let sx = x0; sx < x1; sx++) {
        const o = ((d.h - 1 - (oy + sy)) * d.w + ox + sx) * 4, al = d.rgba[o + 3];   // (the atlas rows run bottom-up)
        r += d.rgba[o] * al; gg += d.rgba[o + 1] * al; b += d.rgba[o + 2] * al; a += al; n++;
      }
      const o = (y * 16 + x) * 4;
      if (a) { img.data[o] = r / a; img.data[o + 1] = gg / a; img.data[o + 2] = b / a; }
      img.data[o + 3] = a / n < 100 ? 0 : 255;   // see-through or not, as the blocks themselves are drawn
    }
    g.putImageData(img, 0, 0);
    faces.set(t, c);
    return c;
  };
  for (const [id, it] of Object.entries(ITEM)) {
    if (!it.block || BLOCKS[it.block].shape !== 'cube' || SHEET_ICONS[id] !== undefined || ICON_CANVAS.has(id)) continue;
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    drawCube(g, BLOCKS[it.block], face);
    ICONS[id] = c.toDataURL();
  }
}
function setLoading(text, p) { $('loadText').textContent = text; $('loadBar').style.width = `${Math.round(p * 100)}%`; }

async function boot() {
  updateHelp();
  setLoading('Loading pictures…', 0.02);
  await loadAtlas();
  await makeIcons();
  // The blocks' pictures are painted afresh at eight times the detail of the original art (textures.js), in the
  // background while the world is built; a machine with no graphics chip gets them at four times. If that fails for any
  // reason, the original art is used, enlarged.
  const painted = paintAtlas(atlasImg, extraImg, gfx.settings === QUALITY.fast || renderer.capabilities.maxTextureSize < 4096 ? 4 : 8, 'pixel');   // (Polis World 2: the 8-bit look, in hard pixels)
  let picturesDone = null;
  const pictures = new Promise((res) => { picturesDone = res; });   // the textures and materials are all made
  // Polis World 2: there's no world to build up front. The land is made a chunk at a time around you once you've
  // chosen your land and your home (start).
  setLoading('Getting ready…', 0.3);
  Promise.all([launched, pictures]).then(start);
  const atlasReady = painted.then((d) => ({ ...atlasTextures(d), data: d })).catch((err) => {
    console.warn('painting the blocks', err);
    const atlasCanvas = buildAtlas(atlasImg, extraImg, 4);
    const map = new THREE.CanvasTexture(atlasCanvas);
    map.colorSpace = THREE.SRGBColorSpace; map.magFilter = THREE.NearestFilter; map.minFilter = THREE.NearestMipmapLinearFilter;
    return { map, normal: normalAtlas(atlasCanvas) };
  });
  const tex = await atlasReady;
  if (tex.data) { try { sharperCubeIcons(tex.data); } catch (err) { console.warn('block icons', err); } }   // (before start, which draws the hotbar)
  atlasTex = tex.map;
  atlasTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  shared.tMat.value = surfaceTable();
  shared.tNrm.value = tex.normal;
  shared.tNrm.value.anisotropy = atlasTex.anisotropy;
  mats = { solid: blockMaterial(atlasTex, 'solid', gfx.settings), cut: blockMaterial(atlasTex, 'cut', gfx.settings), water: waterMaterial(atlasTex, gfx.settings) };
  // Changing the graphics setting swaps the water and redraws the blocks with the extras that setting has.
  gfx.onChange((q) => {
    setBlockQuality(mats.solid, q); setBlockQuality(mats.cut, q);
    const old = mats.water; mats.water = waterMaterial(atlasTex, q);
    for (const g of chunks.values()) for (const m of g.children) if (m.material === old) m.material = mats.water;
    old.dispose();
    refreshGraphicsUI();
  });
  cubeMat = new THREE.MeshLambertMaterial({ map: atlasTex });
  makeDesigner();
  picturesDone();
}

/// Where your home is: you start here, your animals live here, and Home on the compass points here.
function makeCamp(home) {
  const [x, z] = home.map(Math.round);
  return { spawn: [x, z], door: [x, z + 4 * U], pen: [x + 5 * U, z - 3 * U, x + 11 * U, z + 3 * U] };
}
function start() {
  // Polis World 2: the world comes from your save (or a friend's), or from the land and home you just picked.
  const s0 = guestWorld ? null : load();
  const choice = guestWorld ? { map: guestWorld.map, home: guestWorld.home } : s0 && MAPS[s0.map] ? { map: s0.map, home: s0.home } : launchChoice;
  if (!choice || !MAPS[choice.map]) { setLoading('Choose a land to play in first. Reload the page to try again.', 0); return; }
  const startEdits = new Map(), src = guestWorld ? guestWorld.edits : s0 ? s0.edits : [];
  for (let i = 0; src && i + 1 < src.length; i += 2) startEdits.set(src[i], src[i + 1]);
  // December 21: the ground is more dramatic now (geo.js, `drama`). A world saved before keeps its old, gentler ground
  // wherever anything was built or anyone was: worked out once, the first time it loads, and kept in the save.
  G.keep = guestWorld ? (guestWorld.keep || []) : s0 ? (s0.terrain >= 2 ? (s0.keep || []) : oldGround(s0)) : [];
  // (test 43) And rivers now run beside the cities that had none: they don't come through anywhere already built on.
  G.keep3 = guestWorld ? (guestWorld.keep3 || []) : s0 ? (s0.terrain >= 3 ? (s0.keep3 || []) : oldGround(s0)) : [];
  // (test 44) The plains roll now: not where anything was built before.
  G.keep4 = guestWorld ? (guestWorld.keep4 || []) : s0 ? (s0.terrain >= 4 ? (s0.keep4 || []) : oldGround(s0)) : [];
  // (test 51) And villages: none where anything was built before they came.
  G.keep5 = guestWorld ? (guestWorld.keep5 || []) : s0 ? (s0.terrain >= 5 ? (s0.keep5 || []) : oldGround(s0)) : [];
  setKeep(G.keep, G.keep3, G.keep4, G.keep5);
  world = new ChunkWorld(choice.map, startEdits);
  world.startWorkers(Math.min(3, Math.max(2, (navigator.hardwareConcurrency || 4) >> 1)));
  G.placed = {}; G.cities = citiesOf(choice.map); G.camp = makeCamp(choice.home); G.otherHomes = (s0 && s0.otherHomes) || {};
  GROW = (s0 && Array.isArray(s0.grow)) ? s0.grow : []; G.built = (s0 && s0.built) || 0;
  G.story = (s0 && s0.story && EMPIRES[s0.story.empire]) ? s0.story : null;
  G.fire = (s0 && s0.fire) || null; G.quarried = (s0 && s0.quarried) || {};
  G.fert = (s0 && Array.isArray(s0.fert)) ? s0.fert : []; G.chests = (s0 && s0.chests) || {}; G.books = (s0 && s0.books) || {}; G.conquered = (s0 && s0.conquered) || {}; G.farms = (s0 && s0.farms) || []; G.builtTypes = (s0 && s0.builtTypes) || {}; G.buildings = (s0 && s0.buildings) || []; G.store = (s0 && s0.store) || {}; G.treasury = (s0 && s0.treasury) || 0; G.mint = (s0 && s0.mint) || { metal: {} }; G.econ = (s0 && s0.econ) || null; G.libraryCount = (s0 && s0.libraryCount) || 0; groundLater = (s0 && Array.isArray(s0.ground)) ? s0.ground : []; G.cleared = (s0 && s0.cleared) || []; G.paths = (s0 && s0.paths) || []; G.capital = (s0 && s0.capital) || null; PATHS.clear(); LAID.clear(); for (const k of G.paths) { PATHS.add(k); LAID.add(k); } G.builtSites = (s0 && Array.isArray(s0.builtSites)) ? s0.builtSites : [];
  // Townspeople: each city keeps a crowd of people round you as you walk its streets, doing their jobs.
  for (const C of MAPS[choice.map].cities) {
    const city = G.cities[C.id], alias = CITY_ALIAS[C.id];
    if (!CITY_INFO[C.id] && alias && CITY_INFO[alias]) CITY_INFO[C.id] = { ...CITY_INFO[alias], name: CITY_NAME[C.id] };
    if (!CITY_INFO[C.id]) continue;
    Object.assign(city, { v2: true, plan: planQ(C), count: 56, streets: [], doors: [] });
  }
  G.relicSpots = []; G.canyon = null; G.wake = []; G.leo = null; G.mj = null; G.bank = null; G.spawn = null; G.seen = new Set(); G.tried = new Set();
  scenery = createScenery({ scene, world, H, WL, isSolid: (x, y, z) => world.solid(x, y, z), isAir: (x, y, z) => world.get(x, y, z) === 0,
    groundY: (x, z) => world.groundY(x, z), lights: world.lights, glow: (b) => GLOW[b] > 0, skyOpen: (x, y, z) => world.skyOpen(x, y, z) });
  const s = guestWorld ? guestSave() : load();
  // A world made at a different size (before the October 23 bigger map): your things, stars, discoveries, villagers and
  // animals all come with you, but buildings can't, because the land under them has moved. You start at your new camp.
  const resized = !!s && (s.n || 560) !== world.n;
  if (s && resized) { s.edits = []; s.p = null; for (const v of s.villagers || []) { v.home = [G.camp.spawn[0] + (Math.random() - 0.5) * 6, G.camp.spawn[1] + 2]; v.spot = null; } }
  if (s) {
    // Cities that are new or rebuilt since this world was saved replace anything built where they now stand.
    const changed = (s.wv >= WORLD_VERSION ? [] : s.wv === 14 || s.wv === 13 ? [] : s.wv === 12 || s.wv === 11 ? ['florence'] : s.wv === 10 ? ['liangzhu', 'florence'] : s.wv === 9 || s.wv === 8 || s.wv === 7 ? ['giza', 'liangzhu', 'florence'] : s.wv === 6 || s.wv === 5 ? ['rome', 'giza', 'liangzhu', 'florence'] : s.wv === 4 ? ['olympia', 'rome', 'giza', 'liangzhu', 'florence'] : Object.keys(G.cities).concat('liangzhu', 'florence'))
      .concat(s.wv >= 15 ? [] : ['worldBank']);   // the World Bank is new in 15: only its own square is rebuilt (with the slope round it)
    const inCity = (x, z) => changed.some((id) => { const c = G.cities[id], p = G.placed[id], k = id === 'worldBank' ? 6 : 2; return (c && Math.abs(x - c.center[0]) <= c.R + 8 && Math.abs(z - c.center[1]) <= c.R + 8) || (p && x >= p.rect[0] - k && x <= p.rect[2] + k && z >= p.rect[1] - k && z <= p.rect[3] + k); });
    for (let i = 0; i + 1 < s.edits.length; i += 2) G.edits.set(s.edits[i], s.edits[i + 1]);   // (already in the world: it puts them back as each chunk is made)
    inv.slots = s.inv.map((x) => x && ITEM[x.id] ? x : null);
    if (s.p) { [P.x, P.y, P.z, P.yaw, P.pitch] = s.p; if (!canStand(P.x, P.y, P.z)) setOnGround(P.x, P.z, P.y); }
    else { setOnGround(G.camp.spawn[0], G.camp.spawn[1]); P.yaw = 0; P.pitch = -0.2; }
    money.load(s.money);
    G.spawn = s.spawn && Array.isArray(s.spawn.at) ? s.spawn : null;
    G.seen = new Set(Array.isArray(s.seen) ? s.seen : []);   // (test 45: the field guide)
    G.tried = new Set(Array.isArray(s.tried) ? s.tried : []);   // (test 45: things to try)   // (test 43: your bed, or wherever you set it)
    G.clock = s.clock; G.stars = s.stars; G.found = new Set(s.found); G.talked = new Set(s.talked); G.hunger = s.hunger; G.health = s.health ?? 10; selected = s.sel ?? 0; G.firstPerson = s.fp2 ?? true; G.relics = new Set(s.relics || []); G.villagers = s.villagers || []; G.worn = { body: null, head: null, neck: null, ...(s.worn || {}) }; G.aim = s.aim || null; if (G.aim && (G.aim.x > world.n || G.aim.z > world.n)) G.aim = null; G.giftDay = s.giftDay ?? Math.floor(G.clock / 1440); G.favour = s.favour || {}; G.kingTask = s.kingTask || {}; G.royal = !!s.royal;
    if (s.oneWorld && !G.talked.has('_oneworld')) { G.talked.add('_oneworld'); setTimeout(() => message('The four lands are one big world now! Everything you built in each land is still there. Press M and click "Whole world" to see it all.'), 5000); }
    for (const [i, b] of G.edits) if (b === 60) { const n = world.n; world.set(i % n, Math.floor(i / (n * n)), Math.floor(i / n) % n, 59); }
  } else {
    inv.add('bronzePickaxe', 1); inv.add('bronzeAxe', 1); inv.add('apple', 4); inv.add('torch', 3);
    setOnGround(G.camp.spawn[0], G.camp.spawn[1]);
    const tx = G.camp.door[0] + 0.5 - P.x, tz = G.camp.door[1] + 0.5 - P.z;
    P.yaw = Math.atan2(tx, tz); P.pitch = -0.2;
  }
  // Sheep in the pen, guides at the wonders.
  const pen = G.camp.pen;
  const penMid = [(pen[0] + pen[2]) / 2 + 0.5, (pen[1] + pen[3]) / 2 + 0.5];
  if (s && s.animals) for (const a of s.animals) {
    if (ANCESTOR[a.kind]) a.kind = ANCESTOR[a.kind];   // farm animals from older saves become their wild ancestors (still tame)
    if (!SPECIES[a.kind]) continue;
    const vr = VARIANTS[a.kind]?.[a.vr] ? a.vr : null;
    const m = resized ? addMob(a.kind, penMid[0] + (Math.random() - 0.5) * 3, penMid[1] + (Math.random() - 0.5) * 2, a.young, vr) : addMob(a.kind, a.x, a.z, a.young, vr);
    m.home = resized ? [...penMid] : a.home; m.age = a.age || 0; m.bred = a.bred ?? -999; m.tame = !!a.tame;
    m.clones = a.clones || 0; m.cloneDay = a.cloneDay ?? -1;
  }
  else for (let k = 0; k < 3; k++) { const m = addMob('mouflon', (pen[0] + pen[2]) / 2 + k - 1 + 0.5, (pen[1] + pen[3]) / 2 + 0.5); m.home = [(pen[0] + pen[2]) / 2 + 0.5, (pen[1] + pen[3]) / 2 + 0.5]; }
  redressPlayer();          // put back on whatever you were wearing when you saved
  // Polis World 2: the guides, traders, travellers, relics, ships, battles and far land come back as the cities are
  // rebuilt at life size; for now only your own villagers do.
  for (const f of [spawnVillagers]) { try { f(); } catch (err) { console.warn(f.name, err); } }
  ships = null;
  machines = null; jungle = null; events = null;
  for (const [x, y, z] of G.wake || []) wakeWater(x, y, z);
  refreshHotbar(); refreshHud();
  farland = null;
  try { far2 = createFarLand2({ mapId: choice.map, scene, holeNear: viewChunks * CS - 12 }); } catch (err) { console.warn('far land', err); far2 = null; }
  // Build the chunks right around you before showing the world.
  setLoading('Drawing the land…', 0.92);
  // Make the land right round you now (it's only a few chunks), so you never start standing on nothing.
  { const pcx = Math.floor(P.x / CS), pcz = Math.floor(P.z / CS); for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) world.chunk(pcx + dx, pcz + dz); }
  streamChunks(500);
  G.started = true;
  $('loading').hidden = true;
  refreshPaused();
  if (carryFrom && !s) { const o = carryFrom; carryFrom = null; setTimeout(() => carryAcross(o), 1500); }
  // The story: a new world begins in the ashes of your village; a world you've been playing hears the news.
  try { if (!guestWorld) { if (!G.story) startStory(!s); refreshGoal(); } } catch (err) { console.warn('story', err); }
  if (guestWorld) guestArrived();
  else if (resized && s.metres) showCard('Bigger blocks!', 'Polis World 2 · December 2026', 'Blocks are a metre across again, and some are smaller shapes now: steps, slabs, posts, fences and panes. Your things, stars, discoveries, villagers and animals all came with you to your home. Anything you built was made of the little blocks, so it stayed behind.');
  else if (resized) showCard('The world got bigger!', 'Polis World · October 2026', 'The map is now twice as big, and the great cities are further apart. Your things, stars, discoveries, villagers and animals all came with you to your new camp. Anything you built was on land that has moved, so it stayed behind in the old world.');
  else if (!s && !G.story) showCard('Welcome to Polis World!', 'The computer version', 'Explore the ancient world: find the wonders, from the Pyramids of Giza to Angkor Wat, and talk to their guides. Chop trees, dig into caves, smelt bronze in a furnace and build anything you like.\n\nYour camp is right here, with your house and your sheep. Darius the trader and Tarkan the hunter are camped nearby, and before long someone will come asking for a new home. Press H any time to see the controls.');
  last = performance.now();
  requestAnimationFrame(loop);
}

/// What a block sounds like underfoot or under a pick.
function soundMat(b) {
  if (b === 1 || b === 2 || b === 51) return 'dirt';
  if (b === 4 || b === 5 || b === 24) return 'sand';
  if ([7, 9, 11, 24, 23, 26, 73, 92, 110, 118].includes(b)) return 'wood';
  return 'stone';
}
let soundT = 0, stepDist = 0, lastSx = 0, lastSz = 0, chirpT = 3, wasWet = false;
/// Everything the world does to your ears, once a frame.
function updateSound(dt) {
  if (!sound.started) return;
  // Footsteps, and hoofbeats when you're in the saddle.
  const moved = Math.hypot(P.x - lastSx, P.z - lastSz);
  lastSx = P.x; lastSz = P.z;
  const underB = world.get(Math.floor(P.x), Math.floor(P.y) - 1, Math.floor(P.z));
  if (!P.water && (P.ground || P.ride) && moved > 0.0005) {
    stepDist += moved;
    if (stepDist > (P.ride ? 1.9 : 1.9)) { stepDist = 0; sound.play(P.ride ? 'hoof' : 'step', soundMat(underB)); }
  }
  // Going into the water, and swimming in it.
  if (P.water && !wasWet) sound.play('splash');
  if (P.water && moved > 0.02 && Math.random() < dt * 3) sound.play('swim');
  wasWet = P.water;

  soundT -= dt;
  if (soundT > 0) return;
  soundT = 1.1;
  // Which land's music? The great city you're nearest to, if you're anywhere near one.
  let best = null, bd = 1e9;
  for (const [id, c] of Object.entries(G.cities)) {
    if (!c) continue;
    const d = Math.hypot(c.center[0] - P.x, c.center[1] - P.z);
    if (d < c.R + 80 && d < bd) { bd = d; best = id; }
  }
  const hour = (G.clock % 1440) / 60, night = hour >= 19.5 || hour < 5.5;
  sound.setLand(best ? (CITY_LAND[best] || 'wild') : (night ? 'night' : 'wild'));
  // Wind outside and waves by the sea; both muffled when you're underground or indoors.
  const surf = world.groundY(Math.floor(P.x), Math.floor(P.z));
  const roofed = P.y < surf - 2;
  let sea = false;
  for (const [ox, oz] of [[8, 0], [-8, 0], [0, 8], [0, -8], [14, 14], [-14, -14]]) if (world.hasWater(Math.floor(P.x + ox), Math.floor(P.z + oz))) sea = true;
  sound.setBed(roofed ? 0.25 : 1, sea);
  // Rain is loud outside, a drumming on the roof when you're under one.
  sound.setRain(W.now, roofed ? 0.22 : 1);
  // Birds by day, crickets at night, both only out of doors.
  chirpT -= 1.1;
  if (chirpT <= 0 && !roofed && W.now < 0.35) {      // the birds go quiet in the rain
    chirpT = night ? 1.2 + Math.random() * 2 : 3 + Math.random() * 7;
    sound.play(night ? 'cricket' : 'bird');
  }
}

let last = 0, hudT = 0;
/// Each frame. The next frame is asked for first, so that a mistake anywhere in the game can never stop it: before, one
/// error (riding a sea turtle that had no legs) stopped every frame after it and the screen froze. A mistake is told
/// to the console once, and the game carries on.
const loopTrouble = new Set();
function loop(now) {
  requestAnimationFrame(loop);
  try { frame(now); }
  catch (err) {
    const key = String(err && err.message);
    if (!loopTrouble.has(key)) { loopTrouble.add(key); console.error('Polis World kept going after a mistake:', err); }
    if (P.ride && (!mobs.includes(P.ride) || !P.ride.legs)) { const m = P.ride; P.ride = null; if (m) m.ridden = false; }
  }
}
function frame(now) {
  // (Never below nought: the first frame's time can be a moment before the world finished starting, and a step
  // backwards in time threw everyone indoors up through the ceiling.)
  const dt = Math.max(0, Math.min((now - last) / 1000, 0.05));
  last = now;
  // A safety net: if the game still thinks you're in a conversation but no talk box is showing,
  // let go of it. X does nothing at all while that flag is stuck, which looks like the key is broken.
  if (dialogueOpen && $('dialogue').hidden) { dialogueOpen = false; for (const n of npcs) n.talking = false; }
  if (world) {
    if (ships) {
      const k = input.keys, atHelm = !!ships.helm, canSteer = atHelm && !openPanel && !dialogueOpen;
      const drive = canSteer ? { fwd: (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) || (input.mode === 'touch' ? input.joy.y : 0), turn: (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0) || (input.mode === 'touch' ? input.joy.x : 0) } : {};
      P.steering = atHelm;   // a card or window pauses the ship, but you keep the oars
      const boarded = ships.update(dt, P, input.keys.has('Space'), !G.hover, drive);
      if (boarded) { input.keys.delete('Space'); message(`You climbed aboard the ${boarded.t.name}! Walk to the back and press X to take the steering oars.`); }
    }
    updatePlayer(dt);
    if (machines) machines.update(dt, P);
    if (jungle) { jungle.update(dt, P); jungleVisit(); }
    if (P.ground || P.water || P.ride || (machines && machines.riding) || heldItem()?.id !== 'parachute') P.chute = false;
    canopy.visible = !!P.chute;
    if (P.chute) { canopy.position.set(P.x, P.y, P.z); canopy.rotation.y = playerBody.g.rotation.y; }
    // Hold the mouse button to dig; let go and digging stops (on a touch screen one tap digs the whole block).
    if (input.mode === 'desk') {
      if (input.mining && !openPanel && !dialogueOpen) {
        const a = aimFrom();
        if (a.block && (!breaking || breaking.x !== a.block.x || breaking.y !== a.block.y || breaking.z !== a.block.z)) startBreak(a.block);
        if (!a.block) breaking = null;
      } else breaking = null;
    }
    updateBreaking(dt);
    updateFx(dt); updateDrops(dt); updateBeams(dt); updateLeafDecay(dt); updateTries(dt); updateRivers(dt); updateVillages(dt); updatePuffs(dt); updateParticles(dt); updateFurnaces(dt);
    updateMobs(dt); guardNests(dt); guardAtlantis(dt); updateTravellers(dt); updateNpcs(dt); try { battleStep(dt); } catch (err) { console.warn('battle', err); } updateHerds(dt); updateCities(dt); updateDiscovery(dt); updateVillage(dt); updateMoney(dt); updateStory(dt); updateWanderers(dt); updateLives(dt);
    updateFlow(dt); updateSwimmers(dt); updateRelics(dt); updateDesign(dt); updateSpray(dt);
    updateSurvival(dt); updateDaylight(dt); updateCityVisits(dt); updateGrowth(dt); updateCourts(dt); updatePets(dt); updateHeldThings(dt); updateArrows(dt); updateWeapons(dt); updateAutomatons(dt);
    updateSound(dt); sound.tick();
    if (scenery) scenery.update(dt, { P, ...look });
    if (openPanel === 'inventory') dressPreview.render(dt);
    if (events) events.update(dt, P);
    updateCamera(dt);
    updateOthers(dt); netTick(dt);
    updateCompass();
    // What you're pointing at.
    if (input.mode === 'desk' && !openPanel) { const a = aimFrom(); outline.visible = !!a.block; if (a.block) aimOutline(a.block); }
    else outline.visible = false;
    streamChunks(6);
    if (far2) far2.update(P.x, P.z);
    updateCursor(); edgeTurn(dt);
    hudT -= dt; if (hudT <= 0) { hudT = 0.5; refreshHud(); refreshPaused(); }
    saveTimer -= dt; if (saveTimer <= 0 || (saveSoon && saveTimer < 12)) { saveTimer = 15; saveSoon = false; save(); }
  }
  if (openPanel !== 'designer') gfx.render(scene, camera, dt);
}

// For testing: open the page with ?debug to reach the game from the browser console.
if (new URLSearchParams(location.search).has('debug')) window.polisDebug = { P, G, sound, W, inv, money, BLOCKS, B2, ITEM, SHAPED, stepSurvive: (dt, n) => { for (let i = 0; i < n; i++) { updatePlayer(dt); updateSurvival(dt); } return [G.health, G.breath, P.y]; }, lifeLine, MONEY, placeAt, get moneyHere() { return moneyHere; }, interact, crowds_: () => crowds, input, wildHere, LAND, get world() { return world; }, travel, setBlock, give, camera, shared, scene, swimmers, D, designs, spawnSwimmers, waterDepthAt, simWater: (k) => { for (let i = 0; i < k; i++) { flowT = 0; updateFlow(1); } return flowQ.length; }, closePanels, wakeWater, flowQ, chunks, renderer, openDesigner, crowds, JOBS, talk: (who, p) => talkPage(who, p), findPath, get scenery() { return scenery; }, get ships() { return ships; }, get events() { return events; }, npcs, updateNpcs, mobs, addMob, hitMob, hurt, mount, dismount, RIDE, NO_RIDE, updateRide, heldItem, offerTreat, sound, updateSound, guardNests, SPECIES, FISH, makeSwimmer, cloneAnimal, W, look, stepWeather: (dt) => updateWeather(dt), dressPreview, wearFrom, takeOffWorn, outfitLook, mobStep: (dt, n) => { for (let i = 0; i < n; i++) updateMobs(dt); }, roomFor, mobR, mobH, breed: () => { breedT = 0; herdT = 0; breed(); return mobs.length; }, save, toggleDoor, villageTalk, get refugeeT() { return refugeeT; }, set refugeeT(v) { refugeeT = v; }, stepCities: (dt, n) => { for (let i = 0; i < n; i++) updateCities(dt); }, get designer() { return designer; }, get machines() { return machines; }, get farland() { return farland; }, get far2() { return far2; }, get mats() { return mats; }, storm, strike, get jungle() { return jungle; }, JUNGLE, net, others, addOther, updateOthers, get guestWorld() { return guestWorld; }, get netAsking() { return netAsking; }, answerFriend, applyEdits, worldForGuest, netFlush, get netEdits() { return netEdits; }, cleanEdits, toggleFriends: () => togglePanel('friends'), chop: (x, y, z) => finishBreak({ x, y, z, b: world.get(x, y, z) }), get fx() { return fx; }, get fellWhy() { return fellWhy; }, compass: () => { compassLast = ""; updateCompass(); }, stepPlayer: (dt, n) => { for (let i = 0; i < n; i++) { updatePlayer(dt); if (machines) machines.update(dt, P); if (jungle) { jungle.update(dt, P); jungleVisit(); } updateCamera(dt); } }, render: (tweak) => { updateCamera(0.016); streamChunks(400); updateDaylight(0.001); if (scenery) scenery.update(0.016, { P, ...look }); if (tweak) tweak(); gfx.render(scene, camera, 1 / 60); }, gfx, useOrPlace: () => useOrPlace(), hitPerson, updateLives, groundSpot, refreshHotbar, addVillager, villagerWorld, campFire, hunterHunt, findTask, workAt, updateFootprints, get prints() { return prints; }, get GROW2() { return GROW; }, storyTalk, updateStory, storyFolk, wanderers, spawnWanderer, wandererTalk, famousTalk, startStory, showStory, freeCaptive, hitBarbarian, faint, get storyState() { return G.story; }, farmAction, harvestDrops, updateGrowth, get GROW() { return GROW; }, finishBreak, startBreak, get breaking() { return breaking; }, renderPanel, togglePanel, canopy, leoTalk: (who, p) => leoTalk(who, p), MACHINES, capitalPlan, palisadePlan, planRoad, layPaths, PATHS, PATH_QUEUE, roadsForAll, stillNeeds, SELF, RECIPES, fellTree, get drops() { return drops; }, get fx() { return fx; }, buildSite, soilY, togglePanel, carryAcross, isFirstWorld, villagerStatus, nearestRiver, updateRivers, wanderers, updateTries, TRY, levelling, spawnSwimmers, FISH, useBed, setSpawnHere, spawnPoint, chooseWakePlace, placeBlock, canStand, standY, setOnGround, startTrick, TRICKS, REAL, lifeSize, seaLife, seaAbility, makeSwimmer, ABILITY, climbOf, updateSwimmers, touchSwimmer, puffs, weaponDown, weaponUp, showBuildingStats, allBuildings, buildingHere, villageDay, soldierPower, addMob, updateVillage, save, toggleBeams, updateBeams, openStation, SELF, selectSlot, updateDrops, throwHeld, soilY, G2edits() { return G.edits; }, levelling, updateCourts, updateBreaking, openLibrary, startBattle, battleStep, marchToWar, conquer, get battle() { return battle; }, courts, workStep, WORKS, workBuilt, WORKPLACE, plantSapling, growSapling, useSilt, openStorage, renderChest, aimOutline, startBuilding, builderStep, villagerHears, blueprint, BUILDINGS, get chestAt() { return chestAt; } };
boot();

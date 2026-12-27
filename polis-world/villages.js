// Polis World 2: the villages (test 51). Between the great cities, little farming villages of a few houses round a
// well, with fields and paths, each with its own name and its people. Like the hidden places (sites.js) every one is
// worked out from where it is, so each chunk of one can be built on its own and always comes out the same; unlike them,
// they're on the map, and once you've walked into one you can travel back to it.
//
// No DOM and no imports from the page: geo.js builds them into the chunks, and the game lists them for the map.

import { B2 } from './catalog.js';

export const VCELL = 6000;   // metres: one possible village every 6 km square
export const VR = 34;        // metres: the flattened ground of a village, from its well
const EDGE = 12;             // metres more over which the village ground blends into the land round it

function hash(x, z, s) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ Math.imul(s | 0, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// The names, by land: real villages and small towns of the ancient world (some grew into cities later).
export const VILLAGE_NAMES = {
  mediterranean: ['Alba', 'Lavinium', 'Gabii', 'Corioli', 'Aricia', 'Tusculum', 'Veii', 'Fidenae', 'Cumae', 'Paestum', 'Velia', 'Tiryns', 'Pylos',
    'Eleusis', 'Marathon', 'Akrotiri', 'Emporion', 'Gadir', 'Tartessos', 'Numantia', 'Massalia', 'Arelate', 'Utica', 'Hippo', 'Thapsus',
    'Kerkouane', 'Segesta', 'Selinus', 'Himera', 'Lerna', 'Dimini', 'Sesklo', 'Nemea', 'Asine', 'Iolkos', 'Bibracte', 'Lepcis'],
  egypt: ['Nekhen', 'Abydos', 'Badari', 'Elkab', 'Naqada', 'Buto', 'Tanis', 'Sais', 'Bubastis', 'Edfu', 'Kom Ombo', 'Esna', 'Dendera', 'Koptos',
    'Akhmim', 'Asyut', 'Merimde', 'Hermopolis', 'Deir el-Medina', 'Amarna', 'Elephantine', 'Kerma', 'Napata', 'Mendes', 'Athribis', 'Tebtunis',
    'Karanis', 'Medinet Madi', 'Hawara', 'Lahun', 'Meidum', 'Tod', 'Armant', 'Qau'],
  asia: ['Banpo', 'Jiahu', 'Taosi', 'Hemudu', 'Erlitou', 'Liyang', 'Mengzi', 'Dawenkou', 'Shimao', 'Panlongcheng', 'Jericho', 'Byblos', 'Ugarit',
    'Megiddo', 'Hazor', 'Lachish', 'Çatalhöyük', 'Göbekli', 'Mari', 'Ebla', 'Eridu', 'Lagash', 'Kish', 'Nippur', 'Susa', 'Pasargadae', 'Harappa',
    'Lothal', 'Dholavira', 'Mehrgarh', 'Jarmo', 'Hassuna', 'Samarra', 'Tepe Yahya', 'Shahr-i Sokhta'],
  yucatan: ['Ek Balam', 'Cobá', 'Izamal', 'Mayapán', 'Dzibilchaltún', 'Xcaret', 'Kabah', 'Sayil', 'Labná', 'Edzná', 'Becán', 'Xpuhil',
    'Yaxchilán', 'Bonampak', 'Piedras Negras', 'Copán', 'Quiriguá', 'Caracol', 'Lamanai', 'Altun Ha', 'Xunantunich', 'Cerén', 'Nakbé',
    'Uaxactún', 'Yaxhá', 'Ceibal', 'Toniná', 'Cuello', 'Cahal Pech', 'Komchén', 'Oxkintok', 'Chunchucmil', 'Aké'],
};
// What each land's houses are made of: walls, roof, the corner posts, and the crop in the fields.
const B = { grass: 1, dirt: 2, stone: 3, sand: 4, cobble: 22, planks: 23, fence: 34, water: 40, lamp: 46, farmland: 51, wheat: 50, limestone: 52,
  mudBrick: 53, redWood: 92, terracotta: 94, plaster: 96, oakLog: 7, maize: 145, torch: 56, hay: 0 };
const STYLE = {
  mediterranean: { wall: B.plaster, roof: () => B2.clayTiles || B.terracotta, post: B.oakLog, crop: B.wheat, flat: false },
  egypt: { wall: B.mudBrick, roof: () => B.mudBrick, post: B.mudBrick, crop: B.wheat, flat: true },
  asia: { wall: B.planks, roof: () => B2.clayTiles || B.terracotta, post: B.redWood, crop: () => B2.riceCrop || B.wheat, flat: false },
  yucatan: { wall: B.limestone, roof: () => B2.thatch || B.planks, post: B.oakLog, crop: B.maize, flat: false },
};
const val = (v) => (typeof v === 'function' ? v() : v);

/// The village in grid cell (i, j), if there is one: { id, i, j, x, z (metres), e (metres above the sea), land }.
/// `look(x, z)` (metres) gives the land there (geo.js sample, with `land`); `ok(x, z)` says the ground may be used (no city
/// near, nothing a player built, no hidden place).
export function villageIn(i, j, look, ok) {
  if (hash(i, j, 9101) > 0.8) return null;
  // (a few tries in each square, so hilly lands get their villages too)
  for (let t = 0; t < 5; t++) {
    const x = Math.round((i + 0.15 + 0.7 * hash(i, j, 9102 + t * 7)) * VCELL), z = Math.round((j + 0.15 + 0.7 * hash(i, j, 9103 + t * 7)) * VCELL);
    const c = look(x, z);
    if (!c || c.sea || c.city || c.cenote || c.e < 1.8 || c.e > 320 || !STYLE[c.land]) continue;
    if (c.biomeName === 'snow' || c.biomeName === 'rock' || c.biomeName === 'beach' || c.biomeName === 'mangrove' || c.biomeName === 'sea') continue;
    if (c.river < 0.15) continue;
    // Fairly level ground, and dry all round.
    let lo = c.e, hi = c.e, wet = false;
    for (const [dx, dz] of [[VR, 0], [-VR, 0], [0, VR], [0, -VR], [VR * 0.7, VR * 0.7], [-VR * 0.7, VR * 0.7], [VR * 0.7, -VR * 0.7], [-VR * 0.7, -VR * 0.7]]) {
      const q = look(x + dx, z + dz);
      if (!q || q.sea || q.e < 1.2 || q.river < 0.1) { wet = true; break; }
      lo = Math.min(lo, q.e); hi = Math.max(hi, q.e);
    }
    if (wet || hi - lo > 14) continue;
    if (!ok(x, z)) continue;
    return { id: `v${i}_${j}`, i, j, x, z, e: (lo + hi + c.e * 2) / 4, land: c.land, seed: (i * 73856093) ^ (j * 19349663) };
  }
  return null;
}

/// The houses, well and fields of a village, in metres from its well: worked out once from its seed.
export function villagePlan(V) {
  if (V.plan) return V.plan;
  const s = V.seed, n = 5 + Math.floor(hash(s, 1, 9201) * 4), houses = [], fields = [];
  const turn = hash(s, 2, 9202) * Math.PI * 2;
  const overlaps = (a) => houses.some((b) => Math.abs(a.u - b.u) * 2 < a.w + b.w + 3 && Math.abs(a.v - b.v) * 2 < a.d + b.d + 3);
  for (let k = 0; k < n; k++) {
    const a = turn + (k / n) * Math.PI * 2 + (hash(s, k, 9203) - 0.5) * 0.4, r = 13 + hash(s, k, 9204) * 11;
    const w = 5 + 2 * Math.floor(hash(s, k, 9205) * 2), d = 5 + 2 * Math.floor(hash(s, k, 9206) * 1.6);
    const h = { u: Math.round(Math.cos(a) * r), v: Math.round(Math.sin(a) * r), w, d };
    // The door faces the well.
    h.door = Math.abs(h.u) > Math.abs(h.v) ? (h.u > 0 ? 'w' : 'e') : (h.v > 0 ? 'n' : 's');
    if (!overlaps(h)) houses.push(h);
  }
  for (let k = 0; k < 2; k++) {
    const a = turn + Math.PI / n + k * Math.PI + 0.3, r = 27;
    const f = { u: Math.round(Math.cos(a) * r), v: Math.round(Math.sin(a) * r), w: 9, d: 6 };
    if (!houses.some((b) => Math.abs(f.u - b.u) * 2 < f.w + b.w + 2 && Math.abs(f.v - b.v) * 2 < f.d + b.d + 2)) fields.push(f);
  }
  V.plan = { houses, fields };
  return V.plan;
}

/// How high the ground of a village is at (dx, dz) metres from its well, given the land's own height `top` there (both
/// as the first air block). Null if the village doesn't reach here.
export function villageGround(V, dx, dz, top) {
  const d = Math.hypot(dx, dz);
  if (d > VR + EDGE) return null;
  return Math.round(top + (V.gy - top) * (1 - smooth(VR, VR + EDGE, d)));
}

/// Builds the village's column at (dx, dz) metres from its well, whose ground (first air) is `g`. `put(y, b)` sets a block.
export function villageColumn(V, dx, dz, g, put) {
  const P = villagePlan(V), S = STYLE[V.land] || STYLE.mediterranean, gy = V.gy;
  if (g !== gy) return;   // (only the level middle has anything built on it)
  // The well: a kerb of cobbles round two blocks of water, with a lamp on a post beside it.
  const a = Math.abs(dx), b = Math.abs(dz);
  if (a <= 1 && b <= 1) {
    for (let y = gy - 4; y < gy; y++) put(y, B.cobble);
    if (a === 0 && b === 0) { put(gy - 1, B.water); put(gy - 2, B.water); }
    else put(gy, B.cobble);
    return;
  }
  if (dx === 2 && dz === 2) { put(gy, B.fence); put(gy + 1, B.fence); put(gy + 2, B.lamp); return; }
  for (const h of P.houses) {
    const hu = Math.floor(h.w / 2), hv = Math.floor(h.d / 2), u = dx - h.u, v = dz - h.v;
    const roofTop = gy + 4 + Math.ceil(Math.min(h.w, h.d) / 2);   // (the highest the roof reaches, and a little more)
    if (Math.abs(u) > hu + 1 || Math.abs(v) > hv + 1) continue;
    const inside = Math.abs(u) < hu && Math.abs(v) < hv, wall = Math.abs(u) <= hu && Math.abs(v) <= hv && !inside;
    for (let y = gy; y < roofTop + 1; y++) put(y, 0);
    if (Math.abs(u) <= hu && Math.abs(v) <= hv) put(gy - 1, inside ? B.planks : S.post);
    if (wall) {
      const corner = Math.abs(u) === hu && Math.abs(v) === hv;
      const doorHere = (h.door === 'w' && u === -hu && v === 0) || (h.door === 'e' && u === hu && v === 0) || (h.door === 'n' && v === -hv && u === 0) || (h.door === 's' && v === hv && u === 0);
      const window = !corner && !doorHere && ((Math.abs(u) === hu && v === 0) || (Math.abs(v) === hv && u === 0));
      for (let y = gy; y < gy + 3; y++) {
        if (doorHere && y < gy + 2) continue;
        if (window && y === gy + 1) continue;
        put(y, corner ? S.post : S.wall);
      }
    }
    // The roof: flat in Egypt (with a low wall round it), stepped in to a ridge everywhere else, from eaves just
    // outside the walls, level with their tops.
    if (S.flat) { if (Math.abs(u) <= hu && Math.abs(v) <= hv) { put(gy + 3, S.wall); if (wall) put(gy + 4, S.wall); } }
    else {
      const k = Math.min(hu + 1 - Math.abs(u), hv + 1 - Math.abs(v));
      if (k >= 0) put(gy + 3 + Math.max(0, k - 1), val(S.roof));
    }
    // A torch inside, by the wall facing the door.
    if (inside && ((h.door === 'w' && u === hu - 1 && v === 0) || (h.door === 'e' && u === -hu + 1 && v === 0) || (h.door === 'n' && v === hv - 1 && u === 0) || (h.door === 's' && v === -hv + 1 && u === 0))) put(gy, B.torch);
    return;
  }
  for (const f of P.fields) {
    const u = dx - f.u, v = dz - f.v, hu = Math.floor(f.w / 2), hv = Math.floor(f.d / 2);
    if (Math.abs(u) > hu || Math.abs(v) > hv) continue;
    if (Math.abs(u) === hu || Math.abs(v) === hv) { put(gy, B.fence); return; }
    put(gy - 1, B.farmland); put(gy, val(S.crop));
    return;
  }
  // Paths of trodden earth from every door to the well, and round it.
  const r = Math.hypot(dx, dz);
  if (r >= 1.6 && r <= 3.2) { put(gy - 1, B2.dirtPath || B.dirt); return; }
  for (const h of P.houses) {
    const hu = Math.floor(h.w / 2), hv = Math.floor(h.d / 2);
    const door = h.door === 'w' ? [h.u - hu - 1, h.v] : h.door === 'e' ? [h.u + hu + 1, h.v] : h.door === 'n' ? [h.u, h.v - hv - 1] : [h.u, h.v + hv + 1];
    const L = Math.hypot(door[0], door[1]), t = (dx * door[0] + dz * door[1]) / (L * L);
    if (t < 0 || t > 1) continue;
    const px = door[0] * t - dx, pz = door[1] * t - dz;
    if (Math.hypot(px, pz) < 0.75) { put(gy - 1, B2.dirtPath || B.dirt); return; }
  }
}

/// Some of the people of a village: [name, what they do].
export const VILLAGE_FOLK = {
  mediterranean: [['Marcus', 'Farmer'], ['Lucia', 'Weaver'], ['Gaius', 'Shepherd'], ['Theodora', 'Potter'], ['Nikias', 'Olive grower'], ['Flavia', 'Baker']],
  egypt: [['Ahmose', 'Farmer'], ['Nefret', 'Weaver'], ['Khufu', 'Fisherman'], ['Meryt', 'Brewer'], ['Senu', 'Potter'], ['Tiye', 'Baker']],
  asia: [['Wei', 'Rice farmer'], ['Lan', 'Silk weaver'], ['Enlil-bani', 'Farmer'], ['Ninsun', 'Brewer'], ['Darius', 'Shepherd'], ['Mei', 'Potter']],
  yucatan: [['Balam', 'Maize farmer'], ['Ixchel', 'Weaver'], ['Chac', 'Bee keeper'], ['Ixmucane', 'Potter'], ['Kukul', 'Hunter'], ['Itzel', 'Cook']],
};
/// What a villager says about their village, by land.
export const VILLAGE_TALK = {
  mediterranean: ['We grow wheat, olives and grapes here, and keep a few sheep. Most people in the ancient world lived in villages like ours, not in cities.',
    'Every morning someone fetches water from the well. It is the heart of the village: that is where all the news is told!',
    'Twice a year we take our olive oil and wool to market in the city, and come back with pots and tools.'],
  egypt: ['When the Nile floods each summer it leaves black mud on our fields. That mud is why Egypt grows so much food.',
    'Our houses are made of mud bricks dried in the sun. They keep us cool in the day and warm at night.',
    "Part of every harvest goes to Pharaoh's storehouses. In bad years, the storehouses feed everyone."],
  asia: ['We grow rice in flooded fields, and millet where it is dry. A good harvest needs the whole village to work together.',
    'Our potters are famous: people come from far away for our painted pots.',
    'In the winter, when the fields rest, we mend tools, weave and tell stories.'],
  yucatan: ['We grow maize, beans and squash together: the three sisters. The beans climb the maize, and the squash shades the soil.',
    'Our houses have walls of stone and roofs of thatch. The steep roof lets the heavy rain run off.',
    'We keep stingless bees for their honey. The Maya have kept bees for thousands of years.'],
};

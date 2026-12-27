// Polis World 2: choosing a map and where your home is, the pictures of the maps, and the cities' names.
import { MAPS, KM, SIZE, sample, PARTS, landAt, landView, WORLD_VIEW, allVillages } from './geo.js';

export const CITY_NAME = {
  alexandria: 'Alexandria', giza: 'Giza', memphis: 'Memphis', thebes: 'Thebes', babylon: 'Babylon', persepolis: 'Persepolis',
  mohenjoDaro: 'Mohenjo-daro', forbiddenCity: 'Beijing', wei: 'Wei', shu: 'Shu', wu: 'Wu', liangzhu: 'Liangzhu', angkor: 'Angkor',
  rome: 'Rome', florence: 'Florence', athens: 'Athens', olympia: 'Olympia', delphi: 'Delphi', carthage: 'Carthage', jerusalem: 'Jerusalem',
  worldBank: 'The World Bank', chichenItza: 'Chichén Itzá', uxmal: 'Uxmal', tulum: 'Tulum', tikal: 'Tikal', teotihuacan: 'Teotihuacan',
};

// One worker draws the map pictures (they take a moment: every pixel is worked out from the map's shape).
// `view` is the part to draw, [x, z, size] in km (the whole map if left out).
let painter = null;
const pictures = new Map(), waiting = new Map();
export function mapPicture(mapId, n, view = null) {
  const k = mapId + '@' + n + '@' + (view ? view.join(',') : 'all');
  if (pictures.has(k)) return Promise.resolve(pictures.get(k));
  if (waiting.has(k)) return waiting.get(k).p;
  if (!painter) {
    painter = new Worker(new URL('./chunkworker.js', import.meta.url), { type: 'module' });
    painter.onmessage = (e) => {
      const m = e.data, c = document.createElement('canvas');
      c.width = m.n; c.height = m.h || m.n;
      c.getContext('2d').putImageData(new ImageData(m.px, c.width, c.height), 0, 0);
      pictures.set(m.key, c);
      waiting.get(m.key)?.res(c); waiting.delete(m.key);
    };
  }
  let res; const p = new Promise((r) => { res = r; });
  waiting.set(k, { p, res });
  painter.postMessage({ kind: 'map', map: mapId, n, view, key: k });
  return p;
}

/// Labels on a map that would sit on top of each other: the later ones shrink to a dot (their name shows when you
/// point at them). `els` in order of importance.
export function declutter(els) {
  const kept = [];
  for (const el of els) {
    if (el.hidden || !el.textContent) continue;
    el.classList.remove('crowded');
    const r = el.getBoundingClientRect();
    if (!r.width) continue;
    if (kept.some((k) => r.left < k.right + 2 && r.right > k.left - 2 && r.top < k.bottom + 1 && r.bottom > k.top - 1)) {
      el.title = el.title || el.textContent; el.classList.add('crowded');
    } else kept.push(r);
  }
}
/// Sizes a map's canvas (and the box it sits in) to the shape of the part of the world it shows.
export function fitMap(canvas, view) {
  const w = view[2], h = view[3] || view[2];
  canvas.height = Math.round(canvas.width * h / w);
  const box = canvas.parentElement;
  box.style.aspectRatio = `${w} / ${h}`; box.style.maxWidth = `calc(68vh * ${(w / h).toFixed(3)})`; box.style.marginLeft = box.style.marginRight = 'auto';
}

/// Cities in block coordinates, the way the game keeps them (centre and reach).
export function citiesOf(mapId) {
  const out = {};
  for (const c of MAPS[mapId].cities) out[c.id] = { center: [Math.round(c.x * KM), Math.round(c.z * KM)], R: Math.round(c.r * KM), name: CITY_NAME[c.id] || c.id, level: c.e, land: c.land };
  return out;
}

/// Is this a good place for a home: dry land, not in the sea, a river or a city?
export function homeOK(mapId, bx, bz) {
  const c = sample(MAPS[mapId], bx / KM, bz / KM);
  if (c.sea || c.e < 1 || c.river < 0.3 || c.cenote) return 'That spot is in the water. Pick some dry land.';
  if (c.city) return `That's inside ${CITY_NAME[c.city.id] || 'a city'}. Pick a spot outside the city walls (close by is fine).`;
  if (c.e > 250) return "That's high in the mountains. Pick somewhere lower down.";
  if (bx < SIZE / 100 || bz < SIZE / 100 || bx > SIZE * 0.99 || bz > SIZE * 0.99) return "That's right at the edge of the map. Pick somewhere further in.";
  return null;
}

const LAND_LABEL = Object.fromEntries(PARTS.map(([id]) => [id, MAPS[id].name]));

/// The world map, then a close-up of one land to put your home on (or, with `travel`, to pick where to go). Resolves
/// with { map, home: [x, z] } in blocks, or null if the player backs out. `home` is marked; `marks` are other places to
/// show ({ egypt: [x, z], here: [x, z] }: old homes from before the lands were joined, and where you are now).
export function pickHome({ home = null, marks = {}, title = null, travel = false, story = false } = {}) {
  const mapId = 'world', W = MAPS.world;
  const box = document.getElementById('worldPick');
  const cards = document.getElementById('wpMaps'), big = document.getElementById('wpBig');
  const canvas = document.getElementById('wpCanvas'), pins = document.getElementById('wpPins'), note = document.getElementById('wpNote');
  const go = document.getElementById('wpGo'), back = document.getElementById('wpBack');
  box.hidden = false; cards.hidden = true; big.hidden = false;
  go.textContent = travel ? 'Go there' : story ? 'My village was here' : 'Make my home here';
  return new Promise((resolve) => {
    let view = WORLD_VIEW, land = null, spot = home;
    const finish = (v) => { box.hidden = true; go.onclick = back.onclick = canvas.onclick = null; resolve(v); };
    const pos = (x, z) => [((x / KM - view[0]) / view[2]) * 100, ((z / KM - view[1]) / view[3]) * 100];
    const pin = (cls, x, z, text) => {
      const [l, t] = pos(x, z);
      if (l < -2 || t < -2 || l > 102 || t > 102) return;
      const d = document.createElement('div'); d.className = cls; d.style.left = `${l}%`; d.style.top = `${t}%`; d.textContent = text; pins.appendChild(d);
    };
    const draw = () => {
      fitMap(canvas, view);
      const g = canvas.getContext('2d'), want = view.join(',');
      g.fillStyle = '#2c5c9e'; g.fillRect(0, 0, canvas.width, canvas.height);
      mapPicture(mapId, land ? 400 : 480, view).then((pic) => { if (view.join(',') === want) { g.imageSmoothingEnabled = true; g.drawImage(pic, 0, 0, canvas.width, canvas.height); } });
      pins.innerHTML = '';
      if (!land) for (const [id, x, z] of PARTS) pin('wpland', (x + 20) * KM, (z + 20) * KM, LAND_LABEL[id]);
      else {
        for (const c of W.cities) pin('wpcity', c.x * KM, c.z * KM, CITY_NAME[c.id] || c.id);
        // (test 51) and the villages, so you can choose to live beside one
        for (const V of allVillages()) pin('wpcity wpvillage', V.x, V.z, V.name);
      }
      for (const [k, h] of Object.entries(marks || {})) if (h) pin('wphome old', h[0], h[1], k === 'here' ? '●' : '⌂');
      if (spot) pin('wphome', spot[0], spot[1], travel ? '★' : '⌂');
      requestAnimationFrame(() => declutter([...pins.querySelectorAll('.wpcity')]));
    };
    const showWorld = () => {
      view = WORLD_VIEW; land = null;
      document.getElementById('wpTitle').textContent = title || (story ? 'Where was your village?' : 'Choose where to live');
      document.getElementById('wpSub').textContent = story ? 'Your story begins in a little village somewhere in the ancient world. You choose where. Tap a land to look closer.' : 'The whole ancient world is one big land you can walk across. Tap a land to look closer.';
      note.textContent = spot ? (travel ? '' : 'Your home is marked. Tap a land to choose somewhere else.') : 'All one land: the Maya lands in the west, then Europe and the Mediterranean, Asia to the east and Egypt to the south.';
      back.textContent = 'Back'; back.onclick = () => finish(null);
      go.disabled = !spot; go.hidden = false; go.onclick = () => spot && finish({ map: mapId, home: spot });
      draw();
    };
    const showLand = (id) => {
      land = id; view = landView(id);
      document.getElementById('wpTitle').textContent = MAPS[id].name;
      document.getElementById('wpSub').textContent = travel ? 'Tap the map where you want to go.' : story ? 'Tap the map where your village stood. That is where you start. Near a great city, its soldiers will be the ones who came for your village.' : 'Tap the map where you want your home. That is where you start, and where you come back to. You can move it later.';
      note.textContent = '40 km across. The red dots are the great cities, the green ones villages.';
      back.textContent = 'Whole world'; back.onclick = showWorld;
      draw();
    };
    canvas.onclick = (e) => {
      const r = canvas.getBoundingClientRect();
      const kx = view[0] + ((e.clientX - r.left) / r.width) * view[2], kz = view[1] + ((e.clientY - r.top) / r.height) * view[3];
      if (!land) { const id = landAt(kx, kz); if (id) showLand(id); else note.textContent = "That's the open ocean. Tap one of the lands."; return; }
      const bx = Math.round(kx * KM), bz = Math.round(kz * KM);
      const why = homeOK(mapId, bx, bz);
      if (why) { note.textContent = travel ? why.replace('for a home', '') : why; return; }
      spot = [bx, bz];
      let near = null, nd = 1e9;
      for (const c of W.cities) { const d = Math.hypot(c.x - kx, c.z - kz); if (d < nd) { nd = d; near = c; } }
      note.textContent = (travel ? 'Going ' : story ? 'Your village: ' : 'Home: ') + (near ? `${nd < 0.1 ? 'right by' : nd.toFixed(1) + ' km from'} ${CITY_NAME[near.id] || near.id}.` : 'here.');
      go.disabled = false;
      draw();
    };
    // Start close up on the land your home (or you) are in, if there is one.
    const startIn = spot ? landAt(spot[0] / KM, spot[1] / KM) : marks.here ? landAt(marks.here[0] / KM, marks.here[1] / KM) : null;
    showWorld();
    if (startIn) showLand(startIn);
  });
}

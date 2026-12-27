// Tests 51–52: loose water where the lands now meet (Yucatán and Europe; Europe and Egypt) (still water with air beside or under it, at or above the sea).
const G = await import(new URL('../../../polis-world/geo.js', import.meta.url));
const { CS, SL } = G;
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
let bad = 0, chunks = 0, wet = 0;
for (let k = 0; k < 400; k++) {
  const [x, z] = k % 2 ? [28000 + rnd() * 24000, rnd() * 42000] : [36000 + rnd() * 48000, 28000 + rnd() * 24000], cx = Math.floor(x / CS), cz = Math.floor(z / CS);
  const c = G.genChunk(G.MAPS.world, cx, cz), cells = c.cells, HC = cells.length / (CS * CS);
  const get = (x, y, z) => (x < 0 || z < 0 || x >= CS || z >= CS || y < 0 || y >= HC) ? -1 : cells[(y * CS + z) * CS + x];
  let b = 0, w = 0;
  for (let y = SL; y < HC; y++) for (let zz = 0; zz < CS; zz++) for (let xx = 0; xx < CS; xx++) { if (get(xx, y, zz) !== 40) continue; w++; if (get(xx, y - 1, zz) === 0 || get(xx + 1, y, zz) === 0 || get(xx - 1, y, zz) === 0 || get(xx, y, zz + 1) === 0 || get(xx, y, zz - 1) === 0) b++; }
  chunks++; bad += b; wet += w ? 1 : 0; if (b) console.log('loose water', b, 'at chunk', cx, cz);
}
console.log(`chunks ${chunks}, with water ${wet}, loose water blocks ${bad}`);

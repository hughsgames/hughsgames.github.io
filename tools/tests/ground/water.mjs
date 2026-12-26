const NEW = await import(new URL('../../../polis-world/geo.js', import.meta.url));
const OLD = await import(process.env.OLD_GEO || '/tmp/geo-before/geo.js');   // (a copy of polis-world/ from before your change)
const { CS, SL } = NEW;
function audit(G, cx, cz) {
  const c = G.genChunk(G.MAPS.world, cx, cz), cells = c.cells, HC = cells.length / (CS * CS);
  const get = (x, y, z) => (x < 0 || z < 0 || x >= CS || z >= CS || y < 0 || y >= HC) ? -1 : cells[(y * CS + z) * CS + x];
  let bad = 0;
  for (let y = SL; y < HC; y++) for (let z = 0; z < CS; z++) for (let x = 0; x < CS; x++) {
    if (get(x, y, z) !== 40) continue;
    if (get(x, y - 1, z) === 0 || get(x + 1, y, z) === 0 || get(x - 1, y, z) === 0 || get(x, y, z + 1) === 0 || get(x, y, z - 1) === 0) bad++;
  }
  return bad;
}
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const areas = [[44000, 6000], [52000, 3000], [36000, 6000], [73000, 12000], [104000, 29000], [70000, 45000], [14000, 22000], [90000, 8000], [55000, 9000], [62000, 22000]];
let o = 0, n = 0, k = 0;
for (const [ax, az] of areas) for (let t = 0; t < 60; t++) {
  const cx = Math.floor((ax + (rnd() - 0.5) * 8000) / CS), cz = Math.floor((az + (rnd() - 0.5) * 8000) / CS);
  const a = audit(OLD, cx, cz), b = audit(NEW, cx, cz); o += a; n += b; k++;
  if (b > a) console.log('more loose water at chunk', cx, cz, a, '->', b);
}
console.log('chunks', k, 'loose water old', o, 'new', n);

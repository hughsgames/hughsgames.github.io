// Test 51: Yucatán moved east. Its cities and its land (away from where it now meets Europe) must come out the same,
// just moved; and every other land must not change at all away from the new join.
const NEW = await import(new URL('../../../polis-world/geo.js', import.meta.url));
const OLD = await import(process.env.OLD_GEO || '/tmp/geo-before/geo.js');
const DX = NEW.YUC_DX, oldC = new Map(OLD.MAPS.world.cities.map((C) => [C.id, C]));
let bad = 0;
for (const C of NEW.MAPS.world.cities) { const O = oldC.get(C.id); let n = 0, mx = 0; for (let dz = -C.r; dz <= C.r; dz += 0.02) for (let dx = -C.r; dx <= C.r; dx += 0.02) { if (Math.hypot(dx, dz) > C.r) continue; const o = OLD.sample(OLD.MAPS.world, O.x + dx, O.z + dz).e, e = NEW.sample(NEW.MAPS.world, C.x + dx, C.z + dz).e; if (Math.abs(o - e) > 1e-9) { n++; mx = Math.max(mx, Math.abs(o - e)); } } if (n) { bad++; console.log('city', C.id, n, mx.toFixed(3)); } }
console.log('cities with any change:', bad);
// The land, on a 100 m grid: Yucatán (west of the join) against its old place, the rest against itself.
let yn = 0, ych = 0, rn = 0, rch = 0, ymax = 0;
for (let z = 0.05; z < 74; z += 0.1) for (let x = 0.05; x < 120; x += 0.1) {
  if (x >= 40 - 0.05 && x <= 40 + DX + 3 && z < 43) continue;   // the join, and a little more
  const yuc = x < 40 && z < 41;
  if (yuc && x < DX) continue;
  const o = OLD.sample(OLD.MAPS.world, yuc ? x - DX : x, z), e = NEW.sample(NEW.MAPS.world, x, z);
  if (yuc) { yn++; if (Math.abs(o.e - e.e) > 1e-6 || o.biome !== e.biome) { ych++; ymax = Math.max(ymax, Math.abs(o.e - e.e)); } } else { rn++; if (Math.abs(o.e - e.e) > 1e-6 || o.biome !== e.biome) rch++; }
}
console.log(`Yucatán points changed: ${ych} of ${yn} (largest ${ymax.toFixed(2)} m); elsewhere: ${rch} of ${rn}`);

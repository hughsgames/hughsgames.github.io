// Test 52: the lands repositioned (Egypt moved below Europe; Yucatán back where it was before test 51). Every city must
// come out the same, and every land's ground away from the joins too, against where it was before (OLD_GEO: a copy of
// polis-world/ from before test 51).
const NEW = await import(new URL('../../../polis-world/geo.js', import.meta.url));
const OLD = await import(process.env.OLD_GEO || '/tmp/geo-before/geo.js');
const [EX, EZ] = NEW.MOVED.egypt, oldC = new Map(OLD.MAPS.world.cities.map((C) => [C.id, C]));
let bad = 0;
for (const C of NEW.MAPS.world.cities) { const O = oldC.get(C.id); let n = 0, mx = 0; for (let dz = -C.r; dz <= C.r; dz += 0.02) for (let dx = -C.r; dx <= C.r; dx += 0.02) { if (Math.hypot(dx, dz) > C.r) continue; const o = OLD.sample(OLD.MAPS.world, O.x + dx, O.z + dz).e, e = NEW.sample(NEW.MAPS.world, C.x + dx, C.z + dz).e; if (Math.abs(o - e) > 1e-9) { n++; mx = Math.max(mx, Math.abs(o - e)); } } if (n) { bad++; console.log('city', C.id, n, mx.toFixed(3)); } }
console.log('cities with any change:', bad);
const near = (x, z) => Math.abs(x - 40) < 13 && z < 44 || Math.abs(z - 39.75) < 13 && x > 36 && x < 84;   // the joins
let n = [0, 0, 0], ch = [0, 0, 0];
for (let z = 0.05; z < 80; z += 0.1) for (let x = 0.05; x < 120; x += 0.1) {
  if (near(x, z)) continue;
  const eg = x >= 39.4 && x < 79.4 && z >= 39.75, row = z < 40;
  if (!eg && !row) continue;   // (open sea that was Egypt's)
  const o = OLD.sample(OLD.MAPS.world, eg ? x - EX : x, eg ? z - EZ : z), e = NEW.sample(NEW.MAPS.world, x, z), k = eg ? 1 : x < 40 ? 0 : 2;
  if (o.e < 0 && e.e < 0) continue;   // (the sea floor may change)
  n[k]++; if (Math.abs(o.e - e.e) > 1e-6 || o.biome !== e.biome) ch[k]++;
}
console.log(`changed away from the joins: Yucatán ${ch[0]} of ${n[0]}, Egypt ${ch[1]} of ${n[1]}, Europe and Asia ${ch[2]} of ${n[2]}`);

const NEW = await import(new URL('../../../polis-world/geo.js', import.meta.url));
const OLD = await import(process.env.OLD_GEO || '/tmp/geo-before/geo.js');   // (a copy of polis-world/ from before your change)
let bad = 0;
for (const C of NEW.MAPS.world.cities) { let n = 0, mx = 0; const R = C.r + 0.0; for (let dz = -R; dz <= R; dz += 0.02) for (let dx = -R; dx <= R; dx += 0.02) { if (Math.hypot(dx, dz) > R) continue; const o = OLD.sample(OLD.MAPS.world, C.x + dx, C.z + dz).e, e = NEW.sample(NEW.MAPS.world, C.x + dx, C.z + dz).e; if (Math.abs(o - e) > 1e-9) { n++; mx = Math.max(mx, Math.abs(o - e)); } } if (n) { bad++; console.log(C.id, n, mx.toFixed(3)); } }
console.log('cities with any change:', bad);

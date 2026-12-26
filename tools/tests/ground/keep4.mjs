const NEW = await import(new URL('../../../polis-world/geo.js', import.meta.url));
const OLD = await import(process.env.OLD_GEO || '/tmp/geo-before/geo.js');   // (a copy of polis-world/ from before your change)
const pts = [[44.2, 8.3], [73.1, 12.4], [100.5, 20.2], [20.3, 22.1]];
NEW.setKeep([], pts.map(([x, z]) => [Math.floor(x * 1000 / 64), Math.floor(z * 1000 / 64)]), pts.map(([x, z]) => [Math.floor(x * 1000 / 64), Math.floor(z * 1000 / 64)]));
OLD.setKeep([], pts.map(([x, z]) => [Math.floor(x * 1000 / 64), Math.floor(z * 1000 / 64)]));
for (const [x, z] of pts) { const a = OLD.sample(OLD.MAPS.world, x + 0.01, z + 0.01).e, b = NEW.sample(NEW.MAPS.world, x + 0.01, z + 0.01).e; console.log(x, z, 'kept square: old', a.toFixed(2), 'new', b.toFixed(2)); }
NEW.setKeep([], [], []);
for (const [x, z] of pts) console.log(x, z, 'not kept: new', NEW.sample(NEW.MAPS.world, x + 0.01, z + 0.01).e.toFixed(2));

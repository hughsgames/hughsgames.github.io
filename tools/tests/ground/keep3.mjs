const NEW = await import(new URL('../../../polis-world/geo.js', import.meta.url));
const { CS } = NEW;
const R = NEW.CITY_RIVERS[1], p = R.pts[2], bx = p[0] * 1000, bz = p[1] * 1000, cx = Math.floor(bx / CS), cz = Math.floor(bz / CS);
const cnt = () => { const c = NEW.genChunk(NEW.MAPS.world, cx, cz); let n = 0; for (const b of c.cells) if (b === 40) n++; return n; };
console.log('no keep', cnt());
NEW.setKeep([], [[Math.floor(bx / 64), Math.floor(bz / 64)]]);
console.log('kept (built there before)', cnt());
NEW.setKeep([], []);
console.log('again', cnt());

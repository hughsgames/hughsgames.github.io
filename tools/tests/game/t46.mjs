import { open } from './harness.mjs';
// A jungle home: start there, check where you stand; then save you up a tree, inside the hill, in the air; reload each.
const HOME = process.argv[2] || '20000,20000';
const { page, D, close, errs } = await open({ q: 'fast', w: 800, h: 500, url: '?debug&map=world&home=' + HOME, start: false });
const where = () => D(() => { const d = window.polisDebug, P = d.P, b = d.world.get(Math.floor(P.x), Math.floor(P.y - 0.05), Math.floor(P.z));
  return `at ${P.x.toFixed(1)},${P.y.toFixed(2)},${P.z.toFixed(1)} on ${d.BLOCKS[b]?.name} soil ${d.soilY(Math.floor(P.x), Math.floor(P.z))} canStand ${d.canStand(P.x, P.y, P.z)}`; });
try {
  await page.waitForFunction(() => window.polisDebug?.world && window.polisDebug.G.started, null, { timeout: 600000 });
  await page.waitForTimeout(1500);
  console.log('new world:', await where());
  for (const test of ['tree', 'hill', 'air', 'floor']) {
    console.log(test, await D((test) => { const d = window.polisDebug, w = d.world, P = d.P;
      let x = Math.floor(P.x), z = Math.floor(P.z), y;
      if (test === 'tree') { // the nearest treetop
        let best = null; for (let r = 1; r < 40 && !best; r++) for (let dx = -r; dx <= r && !best; dx++) for (const dz of [-r, r]) { const g = w.groundY(x + dx, z + dz), s = d.soilY(x + dx, z + dz); if (g - s > 4) { best = [x + dx, z + dz, g]; break; } }
        if (!best) return 'no tree'; [x, z, y] = best;
      } else if (test === 'hill') y = d.soilY(x, z) - 4;
      else if (test === 'air') y = d.soilY(x, z) + 25;
      else { y = d.soilY(x, z) + 6; for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) d.setBlock(x + i, y - 1, z + k, 5); }
      d.P.x = x + 0.5; d.P.z = z + 0.5; d.P.y = y; window.requestAnimationFrame = () => 0; d.save();
      const s = JSON.parse(localStorage.getItem('polis-world-3')); Storage.prototype.setItem = function () {}; return 'saved at y ' + s.p[1] + ' (soil ' + d.soilY(x, z) + ')'; }, test));
    await page.goto(page.url().replace(/\?.*/, '?debug'));
    await page.waitForFunction(() => window.polisDebug?.world && window.polisDebug.G.started, null, { timeout: 600000 });
    await page.waitForTimeout(500);
    console.log('  loaded:', await where());
  }
  // waking up and travelling
  console.log('travel:', await D(() => { const d = window.polisDebug; d.travel?.(20400, 20300); const P = d.P; const b = d.world.get(Math.floor(P.x), Math.floor(P.y - 0.05), Math.floor(P.z)); return d.BLOCKS[b]?.name + ' canStand ' + d.canStand(P.x, P.y, P.z) + ' y-soil ' + (P.y - d.soilY(Math.floor(P.x), Math.floor(P.z))).toFixed(2); }));
} catch (e) { console.log('FAIL', e.message); }
console.log('errors:', errs.slice(0, 8).join('\n'));
await close();

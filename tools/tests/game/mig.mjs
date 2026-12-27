// Test 51: an old world with things built in Yucatán, saved by the old game, loads in the new one with everything moved
// 14.4 km east and every block round it the same.
import { open } from './harness.mjs';
import fs from 'fs';
const phase = process.argv[2];
const HOME = (process.env.HOME_AT || '20000,20000').split(',').map(Number), DX = +(process.env.DX ?? 14400), DZ = +(process.env.DZ ?? 0), FILE = process.env.FILE || '/tmp/mig-old.json';
if (phase === 'old') {
  const { page, D, close, errs } = await open({ q: 'fast', w: 800, h: 500, url: `?debug&map=world&home=${HOME}`, start: false });
  await page.waitForFunction(() => window.polisDebug?.world && window.polisDebug.G.started, null, { timeout: 900000 });
  await page.waitForTimeout(8000);
  const out = await D(() => { const d = window.polisDebug, w = d.world, x0 = Math.floor(d.P.x) + 3, z0 = Math.floor(d.P.z) + 3;
    let gy = 0; for (let y = 300; y > 0; y--) if (w.get(x0, y, z0) && w.get(x0, y, z0) !== 40) { gy = y + 1; break; }
    for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) for (let h = 0; h < 3; h++) if (i === 0 || i === 3 || k === 0 || k === 3) d.setBlock(x0 + i, gy + h, z0 + k, 23);
    d.save(true);
    const box = []; for (let y = gy - 6; y < gy + 14; y++) for (let z = z0 - 12; z < z0 + 16; z++) for (let x = x0 - 12; x < x0 + 16; x++) box.push(w.get(x, y, z));
    return { save: localStorage.getItem('polis-world-3'), x0, z0, gy, box, p: [d.P.x, d.P.z], v: d.G.story ? d.G.story.at : null }; });
  fs.writeFileSync(FILE, JSON.stringify(out));
  console.log('old: house at', out.x0, out.gy, out.z0, 'player', out.p.map(Math.round), 'villagers', JSON.stringify(out.v), 'errors', errs.length);
  await close();
} else {
  const O = JSON.parse(fs.readFileSync(FILE));
  const { page, D, close, errs } = await open({ q: 'fast', w: 800, h: 500, url: '?debug', start: false, init: { 'polis-world-3': O.save } });
  await page.evaluate(() => document.getElementById('btnPlay')?.click());
  await page.waitForFunction(() => window.polisDebug?.world && window.polisDebug.G.started, null, { timeout: 900000 });
  await page.waitForTimeout(15000);
  const r = await D(([O, DX, DZ]) => { const d = window.polisDebug, w = d.world; let diff = 0, n = 0, ex = [];
    let i = 0; for (let y = O.gy - 6; y < O.gy + 14; y++) for (let z = O.z0 - 12; z < O.z0 + 16; z++) for (let x = O.x0 - 12; x < O.x0 + 16; x++) { const b = w.get(x + DX, y, z + DZ), a = O.box[i++]; n++; if (a !== b) { diff++; if (ex.length < 8) ex.push(`${x},${y},${z}:${a}->${b}`); } }
    const s = JSON.parse(localStorage.getItem('polis-world-3'));
    return { diff, n, ex, p: [Math.round(d.P.x), Math.round(d.P.z)], home: d.G.camp.spawn, v: d.G.story ? d.G.story.at : null, layout: s.layout, backup: !!localStorage.getItem('polis-world-3-before-lands-moved') }; }, [O, DX, DZ]);
  console.log('new: player', r.p, 'home', JSON.stringify(r.home), 'villagers', JSON.stringify(r.v), 'layout', r.layout, 'backup', r.backup);
  console.log(`blocks round the house: ${r.diff} of ${r.n} different`, r.ex.join(' '));
  console.log('errors:', errs.slice(0, 6).join('\n'));
  await close();
}

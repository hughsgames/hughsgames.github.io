import { open } from './harness.mjs';
const { page, D, close, errs } = await open({ q: 'fast', w: 900, h: 600, url: '?debug&map=world&home=' + (process.argv[2] || '73000,12000'), start: false });
const log = (x) => console.log(typeof x === 'string' ? x : JSON.stringify(x));
try {
  await page.waitForFunction(() => window.polisDebug?.world && window.polisDebug.G.started, null, { timeout: 600000 });
  await page.waitForTimeout(1500);
  log(await D(() => { const d = window.polisDebug, P = d.P, out = []; d.closePanels?.(true); for (const id of ['card', 'paused']) { const e = document.getElementById(id); if (e) e.style.display = 'none'; }
    // a bed: put it down in front of you
    d.inv.add('bed', 1); const slot = d.inv.slots.findIndex((s) => s && s.id === 'bed'); d.selectSlot(slot);
    const x = Math.floor(P.x) + 2, z = Math.floor(P.z), y = d.soilY(x, z);
    P.yaw = Math.PI / 2;   // looking along +x
    const placed = d.placeBlock({ x, y: y - 1, z, b: d.world.get(x, y - 1, z), face: [0, 1, 0] });
    out.push('placed ' + placed + ': foot ' + d.world.get(x, y, z) + ' head ' + d.world.get(x + 1, y, z) + ' / ' + d.world.get(x - 1, y, z) + ' / ' + d.world.get(x, y, z + 1) + ' / ' + d.world.get(x, y, z - 1));
    d.G.clock = Math.floor(d.G.clock / 1440) * 1440 + 12 * 60;
    d.useBed({ x, y, z, b: 38 }); out.push('spawn ' + JSON.stringify(d.G.spawn));
    out.push('wake places: ' + d.chooseWakePlace().map((p) => p[0]).join(' | '));
    window.__bed = [x, y, z];
    // walk away, then faint
    P.x += 40; P.z += 30; d.setOnGround?.(P.x, P.z); d.faint(null, 'Test.');
    return out; }));
  await page.waitForTimeout(2000);
  log(await D(() => [document.getElementById('dlgName').textContent, [...document.querySelectorAll('#dlgChoices button')].map((b) => b.textContent)]));
  await D(() => document.querySelectorAll('#dlgChoices button')[0].click());
  await page.waitForTimeout(600);
  log(await D(() => { const d = window.polisDebug, P = d.P, [x, y, z] = window.__bed; return `woke at ${P.x.toFixed(1)},${P.y.toFixed(2)},${P.z.toFixed(1)}; bed at ${x},${y},${z}; distance ${Math.hypot(P.x - x - 0.5, P.z - z - 0.5).toFixed(1)}`; }));
  // map button, then break the bed
  log(await D(() => { const d = window.polisDebug, P = d.P, out = []; d.closePanels?.(true);
    P.x += 10; d.setOnGround(P.x, P.z); document.getElementById('mapSpawn').click(); out.push('map spawn ' + JSON.stringify(d.G.spawn.at.map((v) => +v.toFixed(1))) + ' bed ' + !!d.G.spawn.bed);
    const [x, y, z] = window.__bed; d.useBed({ x, y, z, b: 38 });
    const before = d.inv.count?.('bed') ?? '?';
    d.finishBreak({ x: x + 1, y, z, b: 37, gets: true });
    out.push('after breaking the head: foot ' + d.world.get(x, y, z) + ' head ' + d.world.get(x + 1, y, z) + ', drops ' + d.drops.filter((q) => q.id === 'bed').length + ', spawn now ' + (d.spawnPoint() ? 'kept' : 'gone'));
    out.push('wake places: ' + d.chooseWakePlace().map((p) => p[0]).join(' | '));
    d.save(); const s = JSON.parse(localStorage.getItem('polis-world-3')); out.push('saved terrain ' + s.terrain + ' keep3 ' + (s.keep3 ? s.keep3.length : 0) + ' spawn ' + !!s.spawn);
    return out; }));
} catch (e) { console.log('FAIL', e.message); }
console.log('errors:', errs.slice(0, 8).join('\n'));
await close();

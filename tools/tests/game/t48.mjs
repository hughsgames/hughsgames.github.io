import { open } from './harness.mjs';
const { page, D, close, errs } = await open({ q: 'fast', w: 800, h: 500, url: '?debug&map=world&home=' + (process.argv[2] || '73000,12000'), start: false });
const log = (x) => console.log(typeof x === 'string' ? x : JSON.stringify(x));
try {
  await page.waitForFunction(() => window.polisDebug?.world && window.polisDebug.G.started, null, { timeout: 600000 });
  await page.waitForTimeout(1500);
  log(await D(() => { const d = window.polisDebug, out = [];
    for (const k of Object.keys(d.FISH)) { try { d.makeSwimmer(k); } catch (e) { out.push(k + ' ERR ' + e.message); } }
    out.push('fish kinds ' + Object.keys(d.FISH).length);
    // a building site on rough ground: how steep, and how many stone terrace blocks
    const res = []; for (let i = 0; i < 6; i++) { const s = d.buildSite(11, 9, null, true); if (!s) { res.push('none'); continue; } const lv = d.levelling(s[0], s[1], s[2], 11, 9); let lo = 1e9, hi = -1e9; for (let dz = 0; dz < 9; dz++) for (let dx = 0; dx < 11; dx++) { const y = d.soilY(s[0] + dx, s[1] + dz); lo = Math.min(lo, y); hi = Math.max(hi, y); } res.push(`site rise ${hi - lo}, stone ${lv.filter((q) => q[3] === 22).length}, earth ${lv.filter((q) => q[3] === 2 || q[3] === 1).length}, digs ${lv.filter((q) => q[3] === -1).length}`); }
    out.push(...res);
    // and on a real slope
    let best = null; for (let i = 0; i < 400 && !best; i++) { const x = Math.floor(d.P.x + (Math.random() - 0.5) * 300), z = Math.floor(d.P.z + (Math.random() - 0.5) * 300); const hs = []; for (let dz = 0; dz < 9; dz++) for (let dx = 0; dx < 11; dx++) hs.push(d.soilY(x + dx, z + dz)); hs.sort((a, b) => a - b); if (hs[hs.length - 1] - hs[0] >= 8 && hs[0] > 63) best = [x, z, hs[hs.length >> 1], hs[hs.length - 1] - hs[0]]; }
    if (best) { const lv = d.levelling(best[0], best[1], best[2], 11, 9); out.push(`slope of ${best[3]}: stone ${lv.filter((q) => q[3] === 22).length}, earth ${lv.filter((q) => q[3] === 2 || q[3] === 1).length}, digs ${lv.filter((q) => q[3] === -1).length}`); }
    return out; }));
  // sea fish here and in a river
  for (const spot of [[78100, 52500], [70000, 10000]]) {
    await D(([x, z]) => { const d = window.polisDebug; d.P.x = x; d.P.z = z; d.setOnGround(x, z); }, spot); await page.waitForTimeout(40000);
    log(await D(([x, z]) => { const d = window.polisDebug; d.setOnGround(x, z); const seen = {}; d.swimmers.length = 0;
      for (let i = 0; i < 400; i++) { d.spawnSwimmers(1.3); for (const f of d.swimmers) seen[f.kind] = (seen[f.kind] || 0) + 1; for (const f of d.swimmers.splice(0)) f.g.parent?.remove(f.g); }
      return `${x},${z}: ` + Object.entries(seen).map(([k, n]) => k + ' ' + n).join(', '); }, spot));
    await D(() => { const d = window.polisDebug; for (let i = 0; i < 100; i++) d.updateSwimmers(0.05); });
  }
} catch (e) { console.log('FAIL', e.message); }
console.log('errors:', errs.slice(0, 8).join('\n'));
await close();

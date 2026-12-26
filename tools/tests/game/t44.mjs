import { open } from './harness.mjs';
const { page, D, close, errs } = await open({ q: 'fast', w: 900, h: 600, url: '?debug&map=world&home=' + (process.argv[2] || '73000,12000'), start: false });
const log = (x) => console.log(typeof x === 'string' ? x : JSON.stringify(x));
try {
  await page.waitForFunction(() => window.polisDebug?.world && window.polisDebug.G.started, null, { timeout: 600000 });
  await page.waitForTimeout(3000);
  // 1. a step of one block: does a boar walk up it?
  log(await D(() => { const d = window.polisDebug, w = d.world, out = []; d.closePanels?.(true);
    for (const id of ['card', 'paused']) { const e = document.getElementById(id); if (e) e.style.display = 'none'; }
    const px = Math.floor(d.P.x) + 30, pz = Math.floor(d.P.z) + 30;
    // flatten a 3x12 strip, then a step of one block on its second half
    const y0 = d.soilY(px, pz);
    for (let z = pz; z < pz + 12; z++) for (let x = px - 1; x <= px + 1; x++) { for (let y = y0 + 1; y < y0 + 8; y++) d.setBlock(x, y, z, 0); d.setBlock(x, y0, z, 1); if (z >= pz + 6) d.setBlock(x, y0 + 1, z, 1); }
    for (const kind of ['boar', 'deer', 'ibex']) {
      const m = d.addMob(kind, px + 0.5, pz + 1.5); m.y = y0 + 1; m.tx = px + 0.5; m.tz = pz + 10.5; m.wait = 0; m.noWander = true;
      window['__' + kind] = m;
    }
    window.__y0 = y0; window.__px = px; window.__pz = pz; return 'step at y ' + y0;
  }));
  for (let i = 0; i < 40; i++) {
    await D(() => { const d = window.polisDebug; for (const k of ['boar', 'deer', 'ibex']) { const m = window['__' + k]; m.tx = window.__px + 0.5; m.tz = window.__pz + 10.5; m.wait = 0; m.flee = 0; m.angry = 0; m.sleep = false; m.lie = false; } d.mobStep(0.05, 4); });
  }
  log(await D(() => ['boar', 'deer', 'ibex'].map((k) => { const m = window['__' + k]; return k + ' y+' + (m.y - window.__y0).toFixed(2) + ' z+' + (m.z - window.__pz).toFixed(1) + ' x+' + (m.x - window.__px).toFixed(1); }).join(' | ')));
  // 2. squid ink
  log(await D(() => { const d = window.polisDebug; const f = { kind: 'squid', x: d.P.x + 1, y: d.P.y + 1, z: d.P.z + 1, vx: 0, vy: 0, vz: 0, tx: 0, ty: 0, tz: 0, wait: 0, t: 0 };
    const before = d.puffs.length; d.seaAbility(f, 1.5); const sp = document.getElementById('splat');
    return 'puffs ' + before + ' -> ' + d.puffs.length + ', jet ' + f.jet + ', splat ' + (sp ? getComputedStyle(sp).opacity + ' ' + sp.style.background : 'none'); }));
  // 3. pufferfish spikes
  log(await D(() => { const d = window.polisDebug; const h = d.G.health; const f = { kind: 'pufferfish', x: d.P.x, y: d.P.y, z: d.P.z, puffK: 1 }; d.touchSwimmer(f); return 'health ' + h + ' -> ' + d.G.health; }));
  // 4. armadillo armour, goat butt
  log(await D(() => { const d = window.polisDebug, out = []; d.G.health = 10;
    const a = d.addMob('armadillo', d.P.x + 1.5, d.P.z); const hp = a.hp; d.hitMob(a, 3); out.push('armadillo hp ' + hp + ' -> ' + a.hp + ' rolled ' + !!a.trick);
    const g = d.addMob('goat', d.P.x + 1.2, d.P.z); g.y = d.P.y; d.hitMob(g, 1); out.push('goat angry ' + g.angry + ' flee ' + g.flee);
    window.__goat = g; window.__h0 = d.G.health; return out; }));
  for (let i = 0; i < 6; i++) await D(() => { const d = window.polisDebug, g = window.__goat; g.x = d.P.x + 1.2; g.z = d.P.z; d.mobStep(0.1, 5); });
  log(await D(() => { const d = window.polisDebug; return 'after goat: health ' + window.__h0 + ' -> ' + d.G.health + ' P.v ' + d.P.vx.toFixed(1) + ',' + (d.P.vy||0).toFixed(1) + ',' + d.P.vz.toFixed(1); }));
  // 5. every species has an ability or a trick
  log(await D(() => { const d = window.polisDebug; return 'abilities ' + Object.keys(d.ABILITY).length; }));
} catch (e) { console.log('FAIL', e.message); }
console.log('errors:', errs.slice(0, 8).join('\n'));
await close();

import { open } from './harness.mjs';
const SP = new URL('./shots/', import.meta.url).pathname;
const KINDS = (process.env.KINDS || 'cow').split(',');
const { page, D, close, errs } = await open({ q: 'fast', w: 1280, h: 720, url: '?debug&map=world&home=' + (process.env.HOME2 || '73000,12000'), start: false });
try {
  await page.waitForFunction(() => window.polisDebug?.world && window.polisDebug.G.started, null, { timeout: 500000 });
  await page.waitForTimeout(2000);
  const r = await D((kinds) => {
    const d = window.polisDebug; d.closePanels?.(true);
    for (const id of ['card', 'paused']) { const e = document.getElementById(id); if (e) e.style.display = 'none'; }
    document.querySelectorAll('.overlay').forEach((o) => { if (o.id !== 'launch') o.hidden = true; });
    d.G.clock = Math.floor(d.G.clock / 1440) * 1440 + 11 * 60; d.W.now = 0; d.W.want = 0;
    for (const m of d.mobs) { m.g.visible = false; m.dead = true; }
    window.requestAnimationFrame = () => 0;
    const x0 = Math.floor(d.P.x), z0 = Math.floor(d.P.z), y0 = Math.floor(d.P.y) + 40;
    for (let x = x0 - 12; x <= x0 + 12; x++) for (let z = z0 - 2; z <= z0 + 16; z++) { d.setBlock(x, y0, z, 1); for (let y = y0 + 1; y < y0 + 9; y++) d.setBlock(x, y, z, 0); }
    const per = kinds.length;
    kinds.forEach((k, i) => { const row = Math.floor(i / per), col = i % per; const [kk, vv] = k.split('.'); const m = d.addMob(kk, x0 - 7.5 + col * (15 / Math.max(1, per - 1)) + 0.5, z0 + 5 + 0.5, false, vv); m.y = y0 + 1; m.g.position.y = m.y; m.wait = 999; m.trickNext = 999; m.habT = 1e9; m.eating = false; m.hd = Math.PI / 2 + 0.4; m.g.rotation.y = m.hd; m.noMove = true; window.__z = (window.__z || []).concat(m); });
    d.P.x = x0 + 0.5; d.P.z = z0 - 2.5; d.P.y = y0 + 2.2; d.P.yaw = 0; d.P.pitch = -0.2; d.selectSlot?.(8); d.G.hover = true;
    return d.mobs.filter((m) => !m.dead).map((m) => m.kind + ':' + (m.sz || 1).toFixed(2)).join(' ');
  }, KINDS);
  console.log(r);
  await D(() => { const d = window.polisDebug; for (const m of window.__z) { m.y = d.P.y - 2.2; } for (let i = 0; i < 4; i++) d.render(); });
  await page.screenshot({ path: SP + (process.env.NAME || 'zoo') + '.png' });
} catch (e) { console.log('FAIL', e.message); }
console.log('errors:', errs.slice(0, 15).join('\n'));
await close();

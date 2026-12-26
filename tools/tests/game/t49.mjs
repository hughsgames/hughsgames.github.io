import { open } from './harness.mjs';
const SP = new URL('./shots/', import.meta.url).pathname;
const { page, D, close, errs } = await open({ q: 'fast', w: 1100, h: 700, url: '?debug&map=world&home=' + (process.argv[2] || '58300,11200'), start: false });
const log = (x) => console.log(typeof x === 'string' ? x : JSON.stringify(x));
try {
  await page.waitForFunction(() => window.polisDebug?.world && window.polisDebug.G.started, null, { timeout: 600000 });
  await page.waitForTimeout(2000);
  log(await D(() => { const d = window.polisDebug, out = []; d.closePanels?.(true); for (const id of ['card', 'paused']) { const e = document.getElementById(id); if (e) e.style.display = 'none'; }
    // carry a first world across
    const old = { v: 1, wv: 15, n: 560, inv: [{ id: 'goldIngot', n: 5 }, { id: 'apple', n: 3 }, { id: 'nonsenseThing', n: 2 }], stars: 41, found: ['rome', 'athens', 'giza'], relics: [], villagers: [{ name: 'Marcus', role: 'farmer', look: 3 }, { name: 'Livia', role: null }], animals: [{ kind: 'sheep', tame: true }, { kind: 'horse', tame: true }], money: null };
    out.push('first world? ' + d.isFirstWorld(old) + ', this save? ' + d.isFirstWorld(JSON.parse(localStorage.getItem('polis-world-3') || '{"v":1,"inv":[],"map":"world"}')));
    const st0 = d.G.stars, v0 = d.G.villagers.length; d.carryAcross(old);
    out.push(`stars ${st0}->${d.G.stars}, gold ${d.inv.count('goldIngot')}, villagers ${v0}->${d.G.villagers.length}, tame ${d.mobs.filter((m) => m.tame && !m.dead).map((m) => m.kind).join(',')}, found rome ${d.G.found.has('rome')}`);
    out.push('card: ' + document.getElementById('cardTitle').textContent);
    d.closePanels(true);
    // village window
    out.push('status: ' + JSON.stringify(d.villagerStatus(d.G.villagers[0])));
    // hit boxes
    const a = d.addMob('armadillo', d.P.x + 2, d.P.z); out.push('armadillo hitbox ' + a.g.children.some((c) => c.userData.hitBox));
    // tries
    d.G.tried.add('eat'); d.updateTries(3); out.push('tries: ' + [...d.G.tried].join(','));
    return out; }));
  await D(() => window.polisDebug.togglePanel('village'));
  await page.waitForTimeout(400); await page.screenshot({ path: SP + 'village.png' });
  await D(() => { const d = window.polisDebug; d.closePanels(true); for (const m of d.mobs.slice(0, 12)) d.G.seen.add(m.kind); d.G.seen.add('tuna'); d.togglePanel('guide'); });
  await page.waitForTimeout(400); await page.screenshot({ path: SP + 'guide.png' });
  await D(() => window.polisDebug.closePanels(true));
  // a river and its fisher: walk to the Tiber (it passes Rome)
  log(await D(() => { const d = window.polisDebug; const nr = d.nearestRiver(d.P.x, d.P.z); d.P.x = nr.at[0] + 90; d.P.z = nr.at[1] + 60; d.setOnGround(d.P.x, d.P.z); d.G.fisherT = 0;
    d.updateRivers(3); const n2 = d.nearestRiver(d.P.x, d.P.z); const f = d.wanderers.find((w) => w.type === 'fisher');
    return `${n2.river.name} ${Math.round(n2.d)} m; fisher ${f ? f.name + ' at ' + Math.round(Math.hypot(f.x - d.P.x, f.z - d.P.z)) + ' m' : 'none'}`; }));
  // animals in the trees: run a jungle-ish patch for a while and count any standing on leaves
  log(await D(() => { const d = window.polisDebug; let worst = 0; for (let i = 0; i < 300; i++) { d.mobStep(0.1, 1); let n = 0; for (const m of d.mobs) { if (m.dead) continue; const b = d.world.get(Math.floor(m.x), Math.floor(m.y - 0.5), Math.floor(m.z)); if (d.BLOCKS[b] && /Leaves|Log/.test(d.BLOCKS[b].name)) n++; } worst = Math.max(worst, n); } return 'most animals on leaves at once over 30 s: ' + worst + ' (of ' + d.mobs.filter((m) => !m.dead).length + ')'; }));
} catch (e) { console.log('FAIL', e.message); }
console.log('errors:', errs.slice(0, 8).join('\n'));
await close();

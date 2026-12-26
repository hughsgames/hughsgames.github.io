import { open } from './harness.mjs';
const { page, D, close, errs } = await open({ q: 'fast', w: 900, h: 600, url: '?debug&map=world&home=' + (process.argv[2] || '73000,12000'), start: false });
const log = (x) => console.log(typeof x === 'string' ? x : JSON.stringify(x));
try {
  await page.waitForFunction(() => window.polisDebug?.world && window.polisDebug.G.started, null, { timeout: 600000 });
  await page.waitForTimeout(2000);
  await D(() => { const d = window.polisDebug; d.closePanels?.(true); for (const id of ['card', 'paused']) { const e = document.getElementById(id); if (e) e.style.display = 'none'; } window.__msgs = []; });
  // every new kind: make it, run it, hit it, do its trick
  log(await D(() => { const d = window.polisDebug, out = [];
    const NEW = 'howlerMonkey spiderMonkey ocelot puma peccary tamandua opossum skunk agouti boa rattlesnake quetzal harpyEagle turkey kingVulture giraffe zebra baboon porcupine honeyBadger onager oryx caracal hedgehog hare beaver bison vulture eagle owl stork tortoise monitor chameleon monkSeal orangutan slothBear mongoose blackbuck takin saiga marmot slowLoris komodo muntjac fruitBat cloudedLeopard'.split(' ');
    const miss = NEW.filter((k) => !d.ABILITY[k] || !d.TRICKS[k] || !d.SPECIES[k]);
    out.push('missing: ' + miss.join(','));
    for (const k of NEW) { try { const m = d.addMob(k, d.P.x + 3, d.P.z + 3); d.startTrick(m, true); d.G.health = 10; d.hitMob(m, 1); d.mobStep(0.05, 10); m.dead = true; d.scene.remove?.(m.g); } catch (e) { out.push(k + ' ERR ' + e.message); } }
    for (const k of ['lion', 'deer', 'peacock', 'junglefowl', 'duck', 'aurochs', 'ibex', 'bezoar', 'blackbuck', 'saiga', 'quetzal', 'muntjac', 'mouflon']) { try { const m = d.addMob(k, d.P.x + 5, d.P.z + 5, false, 'female'); d.mobStep(0.05, 3); m.dead = true; } catch (e) { out.push(k + ' female ERR ' + e.message); } }
    return out; }));
  log(await D(() => { const d = window.polisDebug, out = []; d.G.health = 10;
    const o = d.addMob('opossum', d.P.x + 1.5, d.P.z); const hp = o.hp; d.hitMob(o, 2); d.mobStep(0.05, 4); out.push('opossum hp ' + hp + '->' + o.hp + ' playDead ' + (o.playDead || 0).toFixed(1) + ' rot ' + o.g.rotation.z.toFixed(2));
    const deer = d.addMob('deer', d.P.x + 4, d.P.z + 4); const s = d.addMob('skunk', d.P.x + 1.5, d.P.z + 1); d.hitMob(s, 1); d.mobStep(0.05, 4); out.push('stink ' + (d.G.stink || 0).toFixed(0) + ' deer flee ' + (deer.flee || 0).toFixed(1));
    d.G.stink = 0;
    const mm = []; for (let i = 0; i < 3; i++) mm.push(d.addMob('marmot', d.P.x + 5 + i, d.P.z)); d.mobStep(0.05, 30); out.push('marmots hidden ' + mm.map((m) => (m.hidden || 0).toFixed(1) + (m.g.visible ? 'v' : 'h')).join(' '));
    const b = d.addMob('boa', d.P.x + 1.2, d.P.z); b.y = d.P.y; d.hitMob(b, 1); for (let i = 0; i < 10; i++) { b.x = d.P.x + 1.2; b.z = d.P.z; d.mobStep(0.05, 2); } out.push('boa held ' + ((d.P.heldUntil || 0) > performance.now()));
    const h = d.addMob('hedgehog', d.P.x + 1.2, d.P.z); d.G.health = 10; const hh = h.hp; d.hitMob(h, 2); out.push('hedgehog hp ' + hh + '->' + h.hp + ' health ' + d.G.health);
    const c = d.addMob('chameleon', d.P.x + 3, d.P.z + 2); const c0 = c.body.material.color.getHexString(); d.mobStep(0.1, 40); out.push('chameleon ' + c0 + '->' + c.body.material.color.getHexString());
    d.W.now = 1; const ou = d.addMob('orangutan', d.P.x + 6, d.P.z + 2); d.mobStep(0.05, 3); out.push('umbrella ' + !!(ou.leaf && ou.leaf.visible)); d.W.now = 0;
    const co = d.addMob('cobra', d.P.x + 20, d.P.z + 20), mg = d.addMob('mongoose', d.P.x + 21, d.P.z + 20); const cohp = co.hp; for (let i = 0; i < 80; i++) { mg.idleNext = 0; d.mobStep(0.05, 1); } out.push('cobra hp ' + cohp + '->' + co.hp + ' (mongoose)');
    const lions = d.mobs.filter((m) => m.kind === 'lion' && !m.dead).map((m) => m.vr); out.push('lion vrs ' + lions.join(','));
    return out; }));
  // sizes
  log(await D(() => { const d = window.polisDebug; return ['fox', 'wolf', 'armadillo', 'junglefowl', 'giraffe', 'horse', 'elephant', 'scorpion'].map((k) => { const m = d.addMob(k, d.P.x + 30, d.P.z + 30); m.dead = true; return k + ' ' + m.sz.toFixed(2); }).join(' | '); }));
} catch (e) { console.log('FAIL', e.message); }
console.log('errors:', errs.slice(0, 8).join('\n'));
await close();

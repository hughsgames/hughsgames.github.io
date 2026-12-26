import { open } from './harness.mjs';
const SP = new URL('./shots/', import.meta.url).pathname;
const { page, D, close, errs } = await open({ q: 'fast', w: 1100, h: 720, url: '?debug&map=world&home=54500,11000', start: false });
try {
  await page.waitForFunction(() => window.polisDebug?.world && window.polisDebug.G.started, null, { timeout: 600000 });
  await page.waitForTimeout(1500);
  console.log(await D(async () => { const d = window.polisDebug; d.save(); const k = 'polis-world-3'; const s = JSON.parse(localStorage.getItem(k)); const had = !!s.story; delete s.story; s.edits = []; s.p = null;
    s.animals = [{ kind: 'parrot', vr: 'hyacinth', x: s.home[0] + 3, z: s.home[1], home: s.home, tame: true }];
    localStorage.setItem(k, JSON.stringify(s)); Storage.prototype.setItem = function () {}; return 'had story ' + had; }));
  await page.goto(page.url().replace(/\?.*/, '?debug'));
  await page.waitForFunction(() => window.polisDebug?.world && window.polisDebug.G.started, null, { timeout: 600000 });
  await page.waitForTimeout(5000);
  console.log(await D(async () => { const d = window.polisDebug, st = d.storyState, out = [];
    out.push(st ? `story: ${st.village} at ${Math.round(Math.hypot(st.at[0] - d.G.camp.spawn[0], st.at[1] - d.G.camp.spawn[1]))} m, ruins ${st.ruinsBuilt}, card: ${document.getElementById('cardTitle').textContent}` : 'no story');
    out.push('parrot vr: ' + d.mobs.filter((m) => m.kind === 'parrot').map((m) => m.vr).join(','));
    const S = await import('./story.js'); d.famousTalk({ famous: S.FAMOUS.rome[0], name: 'Cicero', title: 'x' }, 'tell'); out.push(document.getElementById('dlgText').textContent.slice(0, 80) + ' / stars ' + d.G.stars);
    d.G.found.add('rome'); d.faint(null, 'Test.');
    return out; }));
  await page.waitForTimeout(2000);
  console.log(await D(() => [document.getElementById('dlgName').textContent, [...document.querySelectorAll('#dlgChoices button')].map((b) => b.textContent)]));
  await D(() => document.querySelectorAll('#dlgChoices button')[1].click());
  await page.waitForTimeout(500);
  console.log(await D(() => { const d = window.polisDebug; return [Math.round(d.P.x), Math.round(d.P.z), d.G.health, document.getElementById('cardSub').textContent]; }));
} catch (e) { console.log('FAIL', e.message); }
console.log('errors:', errs.slice(0, 15).join('\n'));
await close();

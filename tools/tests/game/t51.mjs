// Test 51: the villages (built, found, people, on the map, travel) and the lands pushed together.
import { open } from './harness.mjs';
const SP = '/home/claude/webtest/shots/';
const [vx, vz] = (process.argv[2] || '75152,4972').split(',').map(Number);
const { page, D, close, errs } = await open({ q: 'fast', w: 1100, h: 700, url: `?debug&map=world&home=${vx + 60},${vz + 50}`, start: false });
const log = (x) => console.log(typeof x === 'string' ? x : JSON.stringify(x));
try {
  await page.waitForFunction(() => window.polisDebug?.world && window.polisDebug.G.started, null, { timeout: 900000 });
  await page.waitForTimeout(3000);
  await D(() => { const d = window.polisDebug; d.closePanels?.(true); for (const id of ['card', 'paused', 'tryPill']) { const e = document.getElementById(id); if (e) e.style.display = 'none'; } });
  // walk into the village
  log(await D(([x, z]) => { const d = window.polisDebug; d.P.x = x + 12; d.P.z = z + 12; d.setOnGround(d.P.x, d.P.z); return 'at ' + Math.round(d.P.x) + ',' + Math.round(d.P.y) + ',' + Math.round(d.P.z); }, [vx, vz]));
  await page.waitForTimeout(25000);
  log(await D(([x, z]) => { const d = window.polisDebug, w = d.world, out = {};
    out.found = [...d.G.found].filter((k) => k.startsWith('village:'));
    out.locals = d.wanderers.filter((n) => n.type === 'local').map((n) => n.name + ' (' + n.title + ')');
    let gy = 0; for (let y = 300; y > 0; y--) { const b = w.get(x, y, z); if (b && b !== 40) { gy = y; break; } } out.wellTop = [gy, w.get(x, gy, z), w.get(x, gy - 1, z)];
    const kinds = {}; for (let dz = -30; dz <= 30; dz++) for (let dx = -30; dx <= 30; dx++) for (let y = gy - 2; y < gy + 9; y++) { const b = w.get(x + dx, y, z + dz); if (b) kinds[b] = (kinds[b] || 0) + 1; }
    out.blocks = Object.entries(kinds).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([b, n]) => (d.BLOCKS[b]?.name || b) + ' ' + n).join(', ');
    return out; }, [vx, vz]));
  // a picture from above the well, looking across the village
  await D(([x, z]) => { const d = window.polisDebug; window.requestAnimationFrame = () => 0; d.P.x = x + 0.5; d.P.z = z + 30; d.setOnGround(x, z); d.P.y += 22; d.P.z = z + 34; d.P.yaw = Math.PI; d.P.pitch = -0.62; for (let i = 0; i < 6; i++) d.render(); }, [vx, vz]);
  await page.waitForTimeout(500);
  await page.screenshot({ path: SP + 'village51.png' });
  // talk to a local
  log(await D(() => { const d = window.polisDebug, n = d.wanderers.find((q) => q.type === 'local'); if (!n) return 'no local'; d.wandererTalk(n, 'start'); const t = document.getElementById('dlgText')?.textContent; d.wandererTalk(n, 'about'); return [t, document.getElementById('dlgText')?.textContent]; }));
  await D(() => window.polisDebug.closePanels?.(true));
  // the map: villages, and travel to the found one
  log(await D(() => { const d = window.polisDebug; d.togglePanel('map'); const pins = [...document.querySelectorAll('#mapPins .pin.village')]; return { villagePins: pins.length, found: pins.filter((p) => p.classList.contains('found')).map((p) => p.textContent) }; }));
  await page.waitForTimeout(800); await page.screenshot({ path: SP + 'map51.png' });
  log(await D(() => { const d = window.polisDebug; d.togglePanel('map'); d.P.x += 3000; d.setOnGround(d.P.x, d.P.z); d.togglePanel('map'); const b = [...document.querySelectorAll('#mapPins .pin.village.found')][0]; b?.click(); return 'travelled to ' + Math.round(d.P.x) + ',' + Math.round(d.P.z); }));
  // choosing a new home: the villages are on that map too
  log(await D(async () => { const d = window.polisDebug; d.closePanels(true); d.togglePanel('map'); const btn = [...document.querySelectorAll('#map button')].find((b) => /Move my home/.test(b.textContent)); btn?.click(); await new Promise((r) => setTimeout(r, 1500)); return { pickVillages: document.querySelectorAll('#wpPins .wpvillage').length, title: document.getElementById('wpTitle')?.textContent }; }));
  await page.screenshot({ path: SP + 'pick51.png' });
} catch (e) { console.log('FAIL', e.message); }
console.log('errors:', errs.slice(0, 8).join('\n'));
await close();

import { open } from './harness.mjs';
const { page, D, close, errs } = await open({ q: 'fast', w: 900, h: 560, url: '?debug&map=world&home=58300,11200', start: false });
try {
  await page.waitForFunction(() => window.polisDebug?.world && window.polisDebug.G.started, null, { timeout: 900000 });
  await page.waitForTimeout(4000);
  const st = () => D(() => ({ locked: document.pointerLockElement?.id || null, free: window.polisDebug.input.freeLook, letGo: window.polisDebug.input.letGo, panel: document.querySelector('.overlay:not([hidden])')?.id || null, paused: !document.getElementById('paused').hidden, card: !document.getElementById('card')?.hidden, cardDisp: getComputedStyle(document.getElementById('card')).display, dlg: !document.getElementById('dialogue').hidden }));
  console.log('start', JSON.stringify(await st()));
  for (let k = 0; k < 6; k++) { const vis = await page.evaluate(() => { const c = document.getElementById('card'); return c && !c.hidden && getComputedStyle(c).display !== 'none'; }); if (!vis) break; await page.click('#cardOk', { timeout: 3000 }).catch(() => {}); await page.waitForTimeout(600); }
  console.log('card closed', JSON.stringify(await st()));
  await page.mouse.click(450, 280); await page.waitForTimeout(800);
  console.log('after click', JSON.stringify(await st()));
  await page.waitForTimeout(3000);
  console.log('3 s later', JSON.stringify(await st()));
  await page.mouse.click(450, 280); await page.waitForTimeout(800);
  console.log('second click', JSON.stringify(await st()));
} catch (e) { console.log('FAIL', e.message); }
console.log('errors:', errs.slice(0, 5).join('\n'));
await close();

import { open } from './harness.mjs';
const { page, D, close, errs } = await open({ q: 'fast', w: 900, h: 560, url: '?debug&map=world&home=58300,11200', start: false });
await page.addInitScript(() => {});
try {
  await page.evaluate(() => { HTMLCanvasElement.prototype.requestPointerLock = function () { setTimeout(() => document.dispatchEvent(new Event('pointerlockerror')), 10); return Promise.reject(new Error('no')); }; });
  await page.waitForFunction(() => window.polisDebug?.world && window.polisDebug.G.started, null, { timeout: 900000 });
  await page.waitForTimeout(3000);
  for (let k = 0; k < 6; k++) { const vis = await page.evaluate(() => getComputedStyle(document.getElementById('card')).display !== 'none'); if (!vis) break; await page.click('#cardOk', { timeout: 3000 }).catch(() => {}); await page.waitForTimeout(600); }
  await page.mouse.move(450, 280); await page.mouse.click(450, 280); await page.waitForTimeout(3000);
  const yaw0 = await D(() => ({ free: window.polisDebug.input.freeLook, yaw: window.polisDebug.P.yaw }));
  await page.mouse.move(890, 280, { steps: 10 }); await page.mouse.move(1200, 280, { steps: 3 });
  await page.evaluate(() => document.dispatchEvent(new MouseEvent('mouseleave', { clientX: 905, clientY: 280 })));
  await page.waitForTimeout(1500);
  const yaw1 = await D(() => window.polisDebug.P.yaw);
  await page.waitForTimeout(1500);
  const yaw2 = await D(() => window.polisDebug.P.yaw);
  console.log('free look', yaw0.free, 'yaw', yaw0.yaw.toFixed(2), yaw1.toFixed(2), yaw2.toFixed(2), '(keeps turning outside the window:', Math.abs(yaw2 - yaw1) > 0.3, ')');
} catch (e) { console.log('FAIL', e.message); }
console.log('errors:', errs.slice(0, 5).join('\n'));
await close();

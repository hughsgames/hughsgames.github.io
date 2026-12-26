// Shared test harness: serves the game folder, opens it in headless Chromium with Three.js stubbed locally,
// and gives a page with polisDebug ready. Usage: const { page, D, close, errs } = await open({ q, w, h, url, start });
const { chromium } = await import(process.env.PLAYWRIGHT || '/opt/npm-tools/node_modules/playwright-core/index.mjs');   // (or wherever your playwright-core is)
import http from 'http'; import fs from 'fs'; import path from 'path';
export const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';
export const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const types = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html' };
export function serve(root = process.env.ROOT || new URL('../../../polis-world', import.meta.url).pathname) {
  const port = 8300 + Math.floor(Math.random() * 1500);
  const srv = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]);
    const p = path.join(root, u === '/' ? 'index.html' : u);
    if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); r.end(fs.readFileSync(p));
  }).listen(port);
  return { port, srv };
}
export async function routes(ctx) {
  await ctx.route('https://cdn.jsdelivr.net/**', (r) => {
    const u = r.request().url();
    if (u.includes('peerjs')) return r.fulfill({ body: fs.readFileSync(process.env.PEERJS || '/tmp/peerjs.min.js'), contentType: 'text/javascript' });
    return r.fulfill({ body: fs.readFileSync(process.env.THREE || new URL('../../three-0.160.0.module.min.js', import.meta.url).pathname), contentType: 'text/javascript' });
  });
  await ctx.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ body: '', contentType: 'text/css' }));
}
export async function open({ q = 'fast', w = 960, h = 540, url = '?debug', start = true, init = null, extraArgs = [] } = {}) {
  const { port, srv } = serve();
  const b = await chromium.launch({ executablePath: CHROME, args: [...ARGS, ...extraArgs] });
  const ctx = await b.newContext({ viewport: { width: w, height: h } });
  await routes(ctx);
  await ctx.addInitScript(([q, init]) => { try { localStorage.setItem('polis-graphics', JSON.stringify({ q, auto: false })); if (init) for (const [k, v] of Object.entries(init)) localStorage.setItem(k, v); } catch (_) {} }, [q, init]);
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => { const m = String(e).split('\n')[0]; errs.push(m); if (process.env.V) console.log('PAGEERROR', m); });
  page.on('console', (m) => { const t = m.text(); if (process.env.V) console.log('[page]', t.slice(0, 200)); if ((m.type() === 'error' || m.type() === 'warning') && !/favicon|GPU stall|Automatic fallback|ERR_CONNECTION|Failed to load resource|WebGL 1 support/.test(t)) errs.push(t.slice(0, 240)); });
  await page.goto(`http://localhost:${port}/${url}`, { waitUntil: 'load' });
  if (start) {
    if (!(await page.evaluate(() => document.getElementById('launch')?.hidden))) await page.click('#btnPlay');
    await page.waitForFunction(() => window.polisDebug?.world && window.polisDebug.G.started, null, { timeout: 600000 });
  }
  const D = (f, ...a) => page.evaluate(f, ...a);
  const close = async () => { await b.close(); srv.close(); };
  return { b, ctx, page, D, close, errs, port };
}

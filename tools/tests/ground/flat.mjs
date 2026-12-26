const NEW = await import(new URL('../../../polis-world/geo.js', import.meta.url));
const OLD = await import(process.env.OLD_GEO || '/tmp/geo-before/geo.js');   // (a copy of polis-world/ from before your change)
// how flat: share of land points whose ground differs from 50 m away by under 1 m
let seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (const [G, n] of [[OLD, 'before'], [NEW, 'after']]) { let flat = 0, tot = 0, sum = 0;
  for (let i = 0; i < 4000; i++) { const x = rnd() * 120, z = rnd() * 72, a = G.sample(G.MAPS.world, x, z); if (a.sea || a.city || a.e < 1) continue; const b = G.sample(G.MAPS.world, x + 0.05, z); tot++; const d = Math.abs(a.e - b.e); sum += d; if (d < 1) flat++; }
  console.log(n, 'flat share', (flat / tot * 100).toFixed(0) + '%', 'mean slope per 50 m', (sum / tot).toFixed(2), 'm'); seed = 3; }

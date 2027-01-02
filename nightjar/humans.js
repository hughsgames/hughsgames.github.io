// The people of Vesper. Bodies are lofted from cross-sections, faces are sculpted from a sphere, and the shader bends
// shoulders, elbows, hips and knees. Everyone is modelled 1.8 m tall and then scaled.
// role: 1 coat, 2 skin, 3 trousers, 4 hair, 5 umbrella or glider, 0 keeps its own colour.
// part: 1/2 legs, 3/4 arms, 5 head, 6 umbrella or glider.
import { THREE, Model, shared, LIGHT, TAU, rng, clamp, lerp } from './core.js';

const W = '#ffffff', sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, G = (x, y, sx, sy) => Math.exp(-(x * x) / (sx * sx) - (y * y) / (sy * sy));
function surface(nu, nv, f, keep) { // f(u,v) -> [x,y,z,shade or [r,g,b]]
  const P = [], C = [], I = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = f(i / nu, j / nv); P.push(q[0], q[1], q[2]); const c = q[3] ?? 1; Array.isArray(c) ? C.push(...c) : C.push(c, c, c); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { if (keep && !keep((i + .5) / nu, (j + .5) / nv)) continue; const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; I.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('vc', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals();
  const N = g.attributes.normal; for (let j = 0; j <= nv; j++) { const a = j * (nu + 1), b = a + nu; if (Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]) < 1e-5) { const x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1; N.setXYZ(a, x / l, y / l, z / l); N.setXYZ(b, x / l, y / l, z / l); } }
  return g;
}
// secs: [x, y, z, half-width, half-depth, squareness]; open leaves a gap of that many radians at the front
function loft(secs, { seg = 18, sub = 3, open = 0, fold = 0, freq = 46, arc = null } = {}) {
  const cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t), n = secs.length - 1, at = (k, i) => secs[clamp(k, 0, n)][i] ?? 2;
  return surface(seg, n * sub, (u, v) => { const q = Math.min(v * n, n - 1e-6), k = Math.floor(q), t = q - k, s = [0, 1, 2, 3, 4, 5].map(i => cr(at(k - 1, i), at(k, i), at(k + 1, i), at(k + 2, i), t)); const R = arc ? arc(v) : null, a = R ? lerp(R[0], R[1], u) : open / 2 + u * (TAU - open), e = 2 / Math.max(s[5], 1.2), sx = Math.sin(a), cz = Math.cos(a), w = 1 + fold * Math.sin(s[1] * freq + Math.sin(a * 2 + s[1] * 9) * 2.2) * (.6 + .4 * Math.sin(a * 3)); return [s[0] + Math.sign(sx) * Math.abs(sx) ** e * Math.max(s[3], 0) * w, s[1], s[2] + Math.sign(cz) * Math.abs(cz) ** e * Math.max(s[4], 0) * w, 1 + (w - 1) * 5]; });
}
const BODY = { // shoulder, chest w/d, waist w/d, hip w/d, neck, upper arm, forearm, thigh, calf, bust, height
  m: { sh: .218, c: [.184, .124], w: [.146, .104], h: [.152, .110], n: .070, ua: .055, fa: .043, th: .088, cf: .060, b: 0, H: 1.84 },
  f: { sh: .168, c: [.141, .102], w: [.110, .086], h: [.153, .112], n: .049, ua: .037, fa: .033, th: .080, cf: .050, b: .022, H: 1.71 },
  y: { sh: .174, c: [.136, .096], w: [.120, .088], h: [.130, .098], n: .047, ua: .042, fa: .035, th: .070, cf: .048, b: 0, H: 1.62 }, // young people
};
// ---- faces ----
function face(sex, old, o0 = 0, mask = null) { // returns a function from sphere angles to a point on the head, pushed out by o
  const m = sex === 'm', y = sex === 'y', jaw = m ? .95 : y ? .84 : .78, brow = m ? .0085 : .0015, nose = m ? .024 : y ? .015 : .0165;
  return (u, v) => { const th = v * Math.PI, ph = u * TAU, X = Math.sin(th) * Math.sin(ph), Y = Math.cos(th), Z = Math.sin(th) * Math.cos(ph), f = sm(.05, .55, Z), ax = Math.abs(X), lo = sm(-.1, -.85, Y), o = mask ? lerp(-.007, o0, mask(X, Y, Z)) : o0;
    let x = X * (.0800 + o) * lerp(1, jaw, lo) * (m ? 1.05 : 1), yy = Y * ((Y > 0 ? .109 : .117) + o) - lo * .004, z = Z * (.0985 + o) - .004; if (Z < 0) z *= 1.06; x *= 1 + .10 * G(0, Y - .62, 1, .28); z *= 1 + .05 * G(0, Y - .6, 1, .3); x += Math.sign(X) * (m ? .0045 : 0) * G(ax - .62, Y + .58, .25, .2);
    let d = brow * G(ax - .36, Y - .25, .26, .09) - .0125 * G(ax - .40, Y - .07, .19, .12) + nose * G(X, Y + .17, .105, .13) + nose * .55 * G(X, Y - .02, .075, .2) + .0055 * G(ax - .14, Y + .235, .06, .05) + (m ? .005 : .0065) * G(ax - .56, Y + .12, .2, .14) + (m ? .0045 : .0064) * G(X, Y + .475, .24, .045) + (m ? .005 : .0070) * G(X, Y + .570, .20, .05) - .0055 * G(X, Y + .522, .25, .018) + (m ? .013 : .008) * G(X, Y + .86, .24, .16) - .003 * G(X, Y + .69, .25, .05) - .002 * G(X, Y + .36, .035, .07); if (old) d -= .0022 * G(ax - .36, Y + .36, .035, .17) + .0016 * Math.max(0, Math.sin(Y * 52)) * sm(.4, .6, Y);
    z += d * f; let c = [1, 1, 1]; if (!o0) { const lip = (G(X, Y + .480, .27, .030) * 1.1 + G(X, Y + .562, .22, .034) * 1.15) * f, k = clamp(lip * 1.15); c = m ? [1 - .22 * k, 1 - .42 * k, 1 - .40 * k] : y ? [1 - .08 * k, 1 - .36 * k, 1 - .32 * k] : [1 - .10 * k, 1 - .66 * k, 1 - .56 * k]; const blush = (m ? .05 : .13) * G(ax - .58, Y + .2, .2, .16) * f; c[1] -= blush; c[2] -= blush; const sock = (m ? .14 : .20) * G(ax - .40, Y - .12, .17, .06) * f, line = .62 * G(X, Y + .521, .25, .011) * f; c = c.map(q => q * (1 - sock - line)); if (m) { const st = .34 * sm(-.28, -.5, Y) * sm(-.35, .15, Z) * (1 - k); c = [c[0] * (1 - st), c[1] * (1 - st * .95), c[2] * (1 - st * .8)]; } }
    return [x, yy, z, c]; };
}
const dir = (u, v) => { const t = v * Math.PI, p = u * TAU; return [Math.sin(t) * Math.sin(p), Math.cos(t), Math.sin(t) * Math.cos(p)]; };
function head(m, o, fine) {
  const { sex, hair = 'short', old, beard, eyes = '#5a3a1e' } = o, at = [0, 1.664, .012], hd = { at, color: W, part: 5 }, nu = fine ? 64 : 22, nv = fine ? 52 : 16, girl = sex === 'f'; m.add(surface(nu, nv, face(sex, old)), { ...hd, role: 2 });
  for (const s of [-1, 1]) {
    m.ball(.021, { at: [at[0] + s * .077, at[1] - .004, at[2] - .006], scale: [.38, 1.35, .8], color: '#f0e6e0', role: 2, part: 5 }, 8, 6); const ex = s * .0305, ey = at[1] + .0065, ez = at[2] + (sex === 'm' ? .0745 : .0750);
    m.ball(.0128, { at: [ex, ey, ez], scale: [1.12, .80, .75], color: '#f4f2ee', glow: .05, part: 5 }, fine ? 14 : 7, fine ? 10 : 5); if (!fine) { m.ball(.0062, { at: [ex, ey, ez + .0066], scale: [1, 1, .5], color: '#1a100a', part: 5 }, 6, 4); }
    else { m.ball(sex === 'm' ? .0066 : .0076, { at: [ex, ey, ez + .0060], scale: [1, 1, .55], color: eyes, part: 5 }, 12, 8).ball(.0032, { at: [ex, ey, ez + .0094], scale: [1, 1, .4], color: '#050304', part: 5 }, 8, 6).ball(.0016, { at: [ex + .0024, ey + .0028, ez + .0112], color: '#ffffff', glow: 2.2, part: 5 }, 5, 4);
      m.add(new THREE.SphereGeometry(.0145, 14, 6, 0, TAU, 0, 1.15), { at: [ex, ey + .0006, ez - .0004], scale: [1.14, .86, .86], rot: [.42, 0, 0], color: '#d8c4b8', role: 2, part: 5 });
      if (girl || sex === 'y') for (let k = -3; k <= 3; k++) m.box(.0011, .0052, .0011, { at: [ex + k * .0036 + s * .001, ey + .0098 - Math.abs(k) * .0008, ez + .0075 - Math.abs(k) * .0011], rot: [.75, 0, -k * .16 - s * .12], color: '#0a0608', part: 5 }); }
    for (let k = 0; k < (fine ? 6 : 2); k++) { const t = fine ? k / 5 : k; m.box(fine ? .0075 : .016, sex === 'm' ? .0062 : .0035, .004, { at: [s * (.014 + t * .032), at[1] + .0265 + Math.sin(t * 2.4) * (girl ? .0062 : .0032) - t * .002, at[2] + .0875 - t * t * .0135], rot: [0, s * t * .5, s * (.30 - t * .75) * (girl ? 1 : .7)], color: W, role: 4, part: 5 }); }
  }
  const strand = (u, v) => .58 + .5 * Math.abs(Math.sin(u * 90 + Math.sin(v * 14) * 2)) * (.7 + .3 * Math.sin(u * 37)), un = fine ? 88 : 24, vn2 = fine ? 64 : 18;
  if (hair !== 'bald') { const long = hair !== 'short', puff = { short: .012, bob: .019, long: .018, bun: .012, tail: .013, curls: .034 }[hair], jag = (X, Z) => .012 * Math.sin(X * 23 + Z * 11), mk = (X, Y, Z) => { const front = sm(.50, .74, Y + jag(X, Z) + .16 * Math.abs(X) - (sex === 'm' ? .02 : 0)), side = sm(long ? -.30 : -.02, long ? -.12 : .14, Y + jag(X, Z) * .6), back = sm(long ? -.9 : -.62, long ? -.7 : -.40, Y); const a = sm(.50, .20, Z), b = sm(.05, -.35, Z); return lerp(front, lerp(side, back, b), a); }, f = face(sex, 0, puff, mk); m.add(surface(un, vn2, (u, v) => { const q = f(u, v), [X, Y, Z] = dir(u, v), k = mk(X, Y, Z), lift = (hair === 'short' ? .012 * sm(.35, .95, Y) * sm(-.3, .6, Z) : .010 * sm(.5, 1, Y)) * k, w = hair === 'curls' ? .0045 * Math.sin(u * 84) * Math.sin(v * 62) * k : .0007 * Math.sin(u * 140 + Y * 5) * k; return [q[0] * (1 + w * 4), q[1] + lift + w, q[2] + w, strand(u, v) * (.75 + .25 * k)]; }), { ...hd, role: 4 }); }
  const sheet = (secs, open) => { const g = loft(secs, { seg: fine ? 30 : 14, open }), c = g.attributes.vc; for (let i = 0; i < c.count; i++) { const a = Math.atan2(g.attributes.position.getX(i), g.attributes.position.getZ(i)), k = .6 + .5 * Math.abs(Math.sin(a * 21 + g.attributes.position.getY(i) * 9)); c.setXYZ(i, k, k, k); } m.add(g, { color: W, role: 4, part: 5 }); };
  if (hair === 'long') sheet([[0, 1.745, -.004, .089, .108], [0, 1.68, -.012, .098, .108], [0, 1.60, -.022, .100, .098], [0, 1.52, -.040, .112, .092], [0, 1.43, -.062, .116, .084], [0, 1.35, -.078, .098, .060], [0, 1.31, -.084, .070, .040]].map(q => [q[0], q[1] - .019, ...q.slice(2)]), 1.75);
  if (hair === 'bob') sheet([[0, 1.745, -.002, .091, .108], [0, 1.68, -.006, .101, .110], [0, 1.62, -.008, .104, .106], [0, 1.575, -.006, .096, .098]].map(q => [q[0], q[1] - .019, ...q.slice(2)]), 1.6);
  if (hair === 'bun') m.ball(.046, { at: [0, 1.752, -.088], color: '#dddddd', role: 4, part: 5 }, 16, 12); if (hair === 'tail') m.add(loft([[0, 1.74, -.10, .012, .012], [0, 1.73, -.135, .034, .030], [0, 1.64, -.155, .036, .026], [0, 1.52, -.150, .026, .018], [0, 1.42, -.145, .004, .004]], { seg: 12 }), { color: '#d0d0d0', role: 4, part: 5 });
  if (beard) { const mk = (X, Y, Z) => { const ax = Math.abs(X), jawline = sm(-.50, -.68, Y + .25 * sm(.25, .7, ax) * -1 + .42 * sm(.3, .62, ax) * -1 + .0), cheek = sm(-.08, -.34, Y + .5 * (.62 - ax)) * sm(.30, .50, ax), chin = sm(-.60, -.70, Y), tash = G(X, Y + .385, .30, .055) * 1.5, mouth = 1 - sm(.25, .75, G(X, Y + .52, .34, .105)); return clamp(Math.max(chin, cheek, Math.min(1, tash))) * mouth * sm(-.25, .05, Z); }, f = face(sex, 0, o.old ? .011 : .0060, mk); m.add(surface(un, vn2, (u, v) => { const q = f(u, v); return [q[0], q[1], q[2], strand(u, v) * .85]; }), { ...hd, role: 4 }); }
}
// ---- bodies ----
export function figureGeo(o = {}) {
  const { sex = 'm', fine = true, hero = false, coat = 'long' } = o, B = BODY[sex], m = new Model(), S = fine ? 1 : .5, seg = fine ? 26 : 12, sub = fine ? 4 : 2, girl = sex === 'f', J = .014 + (sex === 'm' ? .006 : 0);
  const [cw, cd] = B.c, [ww, wd] = B.w, [hw, hd] = B.h, tor = (p, k = 1) => [[0, .90, 0, hw + p, hd + p, 2.2], [0, .98, 0, hw + p * .9, hd + p, 2.2], [0, 1.10, .002, ww + p * k, wd + p * k, 2.2], [0, 1.22, .004, lerp(ww, cw, .62) + p, lerp(wd, cd, .6) + p + B.b * .3, 2.3], [0, 1.31, .005 + B.b * .55, cw + p, cd + p + B.b * .75, 2.4], [0, 1.39, .002, cw + .008 + p, cd - .006 + p, 2.5], [0, 1.440, -.006, B.sh - .030 + p, cd * .76 + p, 2.3], [0, 1.478, -.008, lerp(B.sh, B.n, .55) + p * .8, B.n * 1.5 + p * .6, 2.1], [0, 1.500, -.008, B.n * 1.5 + p * .6, B.n * 1.3 + p * .6], [0, 1.515, -.008, B.n * 1.12, B.n * 1.1]];
  m.add(loft(tor(0), { seg, sub }), { color: girl ? '#3a3f46' : '#4a4e52' }); m.add(loft([[0, 1.47, -.010, B.n * 1.25, B.n * 1.15], [0, 1.52, -.006, B.n, B.n], [0, 1.60, .004, B.n * .96, B.n * .98]], { seg, sub }), { color: '#ece2dc', role: 2 });
  // jacket or long coat, open at the front, with lapels and a collar
  const hem = coat === 'long' ? [[0, sex === 'y' ? .58 : .48, .0, hw + .075, hd + .075, 2.2], [0, .70, 0, hw + .050, hd + .052, 2.2]] : [[0, .86, 0, hw + .026, hd + .028, 2.2]], body = tor(J, girl ? .72 : 1.1); m.add(loft([...hem, ...body.slice(1, 9)], { seg: seg + 8, sub, open: coat === 'apron' ? .1 : .62, fold: .018 }), { color: W, role: 1 });
  if (fine) { const jk = tor(J + .009, girl ? .72 : 1.1).slice(3, 8); for (const s of [-1, 1]) { m.add(loft(jk, { seg: 8, sub: 6, arc: v => { const w = Math.sin(Math.min(1, v * 1.25) * Math.PI * .72) * (girl ? .34 : .42); return s > 0 ? [.29, .31 + w] : [TAU - .31 - w, TAU - .29]; } }), { color: '#9c9c9c', role: 1 }); m.box(.078, .010, .006, { at: [s * (hw * .74), .985, hd + J + .002], rot: [0, s * .62, s * -.08], color: '#8a8a8a', role: 1 }); } for (let k = 0; k < 6; k++) m.ball(.0052, { at: [0, 1.14 + k * .052, lerp(wd, cd, clamp(k / 3)) + B.b * clamp(k / 3) + .004], scale: [1, 1, .5], color: '#8a8f94' }, 6, 5); }
  m.add(loft([[0, 1.455, -.012, B.n * 1.75, B.n * 1.6], [0, 1.490, -.014, B.n * 1.42, B.n * 1.42], [0, 1.526, -.018, B.n * 1.40, B.n * 1.46], [0, 1.530, -.018, B.n * 1.56, B.n * 1.62], [0, 1.480, -.014, B.n * 1.86, B.n * 1.80]], { seg, sub, open: 1.5 }), { color: '#d0d0d0', role: 1 });
  m.add(loft([[0, 1.045, .002, ww + J + .012, wd + J + .012, 2.2], [0, 1.085, .002, ww + J + .010, wd + J + .010, 2.2]], { seg, sub: 1 }), { color: '#14100e' }); m.box(.040, .036, .012, { at: [0, 1.065, wd + J + .016], color: '#b8a070' });
  for (const s of [-1, 1]) {
    const L = s < 0 ? 1 : 2, A = s < 0 ? 3 : 4, x = s * hw * .54, t = B.th, c = B.cf;
    m.add(loft([[x * .9, .95, 0, t * 1.02, t * 1.12], [x, .84, .002, t, t * 1.08], [x, .68, .004, t * .84, t * .92], [x, .52, .006, t * .66, t * .74], [x, .44, -.002, c * 1.0, c * 1.1], [x, .34, -.010, c * 1.06, c * 1.18], [x, .20, -.006, c * .84, c * .9]], { seg: fine ? 18 : 9, sub, fold: .016, freq: 70 }), { color: W, role: 3, part: L });
    const bt = '#17130f', heel = girl ? .035 : .018; m.add(loft([[x, .30, -.008, c * 1.16, c * 1.25], [x, .18, -.006, c * .98, c * 1.04], [x, .09, 0, c * .92, c * 1.05], [x, .05, .03, c * .86, c * 1.6, 2.4], [x, .012, .045, c * .88, c * 1.95, 2.6], [x, 0, .045, c * .86, c * 1.9, 2.6]], { seg: fine ? 18 : 9, sub }), { color: bt, part: L }); m.box(c * 1.5, heel, .055, { at: [x, heel / 2, -.035], color: '#0a0807', part: L });
    const sx = s * (B.sh + .004), u = B.ua, f = B.fa, out = s * .020, k = J * .75; m.add(loft([[s * (B.sh - .060), 1.462, -.006, u * .5, u * .7], [s * (B.sh - .026), 1.450, -.004, u * .92 + k, u * 1.10 + k], [sx - s * .004, 1.40, 0, u * 1.04 + k, u * 1.20 + k], [sx + out * .5, 1.30, 0, u * 1.02 + k, u * 1.10 + k], [sx + out, 1.17, 0, u * .84 + k, u * .88 + k], [sx + out, 1.08, .004, f * 1.10 + k, f * 1.14 + k], [sx + out, .935, .008, f * .84 + k, f * .84 + k], [sx + out, .915, .008, f * .70, f * .70]], { seg: fine ? 18 : 9, sub, fold: .022, freq: 62 }), { color: W, role: 1, part: A });
    const hs = sex === 'm' ? 1.1 : girl ? .86 : .84, hx = sx + out, hg = { color: '#f0e4dc', role: 2, part: A }; m.add(loft([[hx, .935, .008, .022 * hs, .024 * hs], [hx, .885, .010, .020 * hs, .038 * hs], [hx, .845, .012, .016 * hs, .040 * hs], [hx, .825, .012, .012 * hs, .036 * hs]], { seg: fine ? 14 : 8, sub }), hg);
    if (fine) { for (let q = 0; q < 4; q++) { const z = .012 + (q - 1.5) * .0185 * hs, ln = [.058, .070, .066, .050][q] * hs; m.add(loft([[hx, .835, z, .0085 * hs, .0088 * hs], [hx - s * .004, .835 - ln * .55, z + .002, .0078 * hs, .0080 * hs], [hx - s * .012, .835 - ln, z + .004, .0055 * hs, .0058 * hs], [hx - s * .013, .835 - ln - .005, z + .004, .001, .001]], { seg: 8, sub: 2 }), hg); } m.add(loft([[hx, .90, .036 * hs, .010 * hs, .011 * hs], [hx - s * .010, .865, .058 * hs, .009 * hs, .010 * hs], [hx - s * .014, .838, .064 * hs, .003, .003]], { seg: 8, sub: 2 }), hg); } else m.ball(.022 * hs, { at: [hx, .80, .014], scale: [.7, 1.5, 1.3], ...hg }, 7, 5);
  }
  head(m, o, fine);
  if (hero) { // Wren's flight jacket: a live seam, a visor pushed up on the forehead, and a small jet pack
    for (const s of [-1, 1]) { m.cyl(.050, .040, .26, { at: [s * .068, 1.25, -.165], color: '#2a3138' }, 14).ring(.050, .006, { at: [s * .068, 1.33, -.165], rot: [Math.PI / 2, 0, 0], color: '#8a9298' }, 16).cyl(.034, .034, .02, { at: [s * .068, 1.115, -.165], color: '#8dffea', glow: 3 }, 12); m.box(.05, .03, .11, { at: [s * .145, 1.475, -.01], rot: [0, 0, -s * .35], color: '#3a444c' }); }
    m.box(.018, .24, .014, { at: [0, 1.26, -.150], color: '#ffb02e', glow: 2.6 }); for (let k = 0; k < 11; k++) m.box(.012, .036, .010, { at: [.066 + Math.sin(k * .5) * .006, .95 + k * .038, .112 + Math.sin(k * .28) * .012], color: '#ffb02e', glow: 2.8 });
    m.add(new THREE.CylinderGeometry(.093, .096, .030, 26, 1, true, -1.2, 2.4), { at: [0, 1.752, .010], rot: [-.15, 0, 0], color: '#ffb02e', glow: 2.2, part: 5 }); m.add(new THREE.CylinderGeometry(.0905, .0935, .044, 26, 1, true), { at: [0, 1.752, .006], rot: [-.15, 0, 0], color: '#161b1f', part: 5 }); m.box(.030, .022, .070, { at: [.208, .965, .01], color: '#8dffea', glow: 1.3, part: 4 });
    for (let k = -3; k < 3; k++) { const a = (k + .5) * .36, at = z => [Math.sin(a) * 1.75, 1.97 + Math.cos(a) * .75, z], rot = [0, 0, -a * .8]; m.box(.60, .015, .62, { at: at(.05), rot, color: W, role: 5, part: 6, glow: .5 }).box(.60, .03, .03, { at: at(.36), rot, color: W, role: 5, part: 6, glow: 4 }).box(.60, .03, .03, { at: at(-.26), rot, color: W, role: 5, part: 6, glow: 2.5 }); }
  } else { const ux = B.sh + .02, uz = .33; m.cyl(.008, .008, 1.05, { at: [ux, 1.72, uz], color: '#2a2630', part: 6 }, 6).lathe([[0, .33], [.25, .29], [.50, .18], [.68, 0]], { at: [ux - .12, 2.05, uz - .2], color: W, role: 5, part: 6, glow: .08 }, 10).lathe([[.68, 0], [.50, .17], [.25, .28], [0, .32]], { at: [ux - .12, 2.045, uz - .2], color: W, role: 5, part: 6, glow: .22 }, 10).ring(.68, .009, { at: [ux - .12, 2.05, uz - .2], rot: [Math.PI / 2, 0, 0], color: W, role: 5, part: 6, glow: 2.2 }, 10); }
  const g = m.build(THREE.InstancedBufferGeometry); g.userData.scale = (o.small ? .70 : 1) * B.H / 1.8 * (o.tall || 1); return g;
}
const VS = /* glsl */`
attribute vec3 color;attribute float glow,part,role;attribute vec4 iPos,iAnim;attribute vec3 iCoat,iSkin,iLeg,iHair,iUmb;
varying vec3 vC,vN,vP,vL;varying float vG,vR;uniform float uTime,uS;
void rx(inout vec3 p,inout vec3 n,float a,vec3 o){float c=cos(a),s=sin(a);p-=o;p.yz=mat2(c,s,-s,c)*p.yz;n.yz=mat2(c,s,-s,c)*n.yz;p+=o;}
void main(){vec3 p=position,n=normal;vL=position;float ph=iAnim.x,am=iAnim.y,um=iAnim.z,up=iAnim.w,s=sin(ph);
 if(part==1.||part==2.){float q=part==1.?1.:-1.;float k=max(0.,sin(ph*1.+(part==1.?1.9:5.04)))*am*1.5+.04;rx(p,n,k*smoothstep(.57,.43,p.y),vec3(0,.50,0));rx(p,n,q*s*am,vec3(0,.93,0));}
 if(part==3.||part==4.){float q=part==3.?-1.:1.;float h=part==4.?um:0.;float e=mix(.22+am*.9,1.75,h)*(1.-up);rx(p,n,-e*smoothstep(1.22,1.08,p.y),vec3(0,1.15,0));rx(p,n,mix(q*s*am*.85,-.50,h)-up*(3.-.5*h*0.),vec3(0,1.44,0));}
 if(part==5.){float a=sin(uTime*.7+iPos.x)*.05;float c=cos(a),t=sin(a);p.xz=mat2(c,-t,t,c)*p.xz;n.xz=mat2(c,-t,t,c)*n.xz;}
 if(part==0.&&p.y<.88){p.z-=(.88-p.y)*am*.35;p.x+=sin(uTime*2.+p.y*6.)*(.88-p.y)*.03;}
 if(part==6.){float k=step(.01,um);p=mix(vec3(.3,1.1,0.),p,um*k);p.y+=up*.16*um;}
 if(part==0.&&p.y>1.1)p*=vec3(1.,1.,1.+.012*sin(uTime*1.6+iPos.z));
 p.y+=abs(cos(ph))*am*.035-am*.02;p*=uS;
 float c=cos(iPos.w),t=sin(iPos.w);mat3 R=mat3(c,0,-t,0,1,0,t,0,c);p=R*p+iPos.xyz;n=R*n;
 vC=color;vR=role;if(role==1.)vC*=iCoat;else if(role==2.)vC*=iSkin;else if(role==3.)vC*=iLeg;else if(role==4.)vC*=iHair;else if(role==5.)vC*=iUmb;
 vG=glow;vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;vN=mat3(modelMatrix)*n;gl_Position=projectionMatrix*viewMatrix*w;}`;
const FS = LIGHT + /* glsl */`
varying vec3 vC,vN,vP,vL;varying float vG,vR;
void main(){ vec3 n=normalize(vN)*(gl_FrontFacing?1.:-1.),V=normalize(cameraPosition-vP);float d=length(cameraPosition-vP);vec3 alb=vC;float gl=.12,pw=18.;
 if(vG<.01&&d<22.){ if(vR==2.){float pore=vn(vL.xy*900.);alb*=.96+.07*pore;gl=.20;pw=26.;} else if(vR==4.){gl=.34;pw=34.;} else {float wv=.5+.5*sin(vL.y*1500.)*sin((vL.x+vL.z)*1500.);float b=vn(vL.xy*28.)*.5+vn(vL.zy*55.)*.5;alb*=mix(1.,.86+.2*wv,smoothstep(6.,2.,d))*(.78+.42*b);gl=.24;pw=14.;} }
 vec3 L=lightAt(vP,n);L=mix(L,vec3(dot(L,vec3(.33))),(vR==2.?.80:.45)*(1.-uDawn));if(vR==2.)L=min(L,vec3(.55+uDawn));
 // a soft key light that only reaches people near the camera, so faces can always be read
 vec3 K=normalize(V+vec3(.25,.75,.1)+cross(vec3(0,1,0),V)*.7);float k=smoothstep(16.,3.,d)*(1.-uDawn*.6);float wrap=vR==2.?.45:.15;float kd=max((dot(n,K)+wrap)/(1.+wrap),0.);vec3 K2=normalize(-V*.5+vec3(0.,.6,0.)-cross(vec3(0,1,0),V));float k2=pow(max(dot(n,K2),0.),1.5)*k;
 vec3 c=alb*(L*1.5+k*(vR==2.?.82:.72)*vec3(1.,.93,.86)*kd+k2*.55*vec3(.45,.85,.95));if(vR==2.)c+=alb*vec3(.16,.035,.02)*k*pow(1.-abs(dot(n,V)),2.);
 vec3 H=normalize(K+V);c+=gl*pow(max(dot(n,H),0.),pw)*(k*.5+dot(L,vec3(.33))*.8)*mix(vec3(1.),alb*2.5,.3);
 float rim=pow(1.-max(dot(n,V),0.),3.5);c+=rim*(lmap(vP.xz,3.)*exp(-vP.y/60.)*.55+mix(vec3(.03,.045,.05),vec3(.4,.25,.15),uDawn));
 c+=vC*vG;gl_FragColor=vec4(fogged(c,vP),1.);}`;
export class Crowd {
  constructor(n, o = {}) {
    const g = figureGeo(o); this.n = n; this.attr = {}; for (const [k, s] of [['iPos', 4], ['iAnim', 4], ['iCoat', 3], ['iSkin', 3], ['iLeg', 3], ['iHair', 3], ['iUmb', 3]]) { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); this.attr[k] = a; }
    g.instanceCount = n; this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: shared({ uS: { value: g.userData.scale } }), vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide })); this.mesh.frustumCulled = false; this.eye = 1.69 * g.userData.scale;
  }
  look(i, { coat, skin, leg, hair, umb }) { const c = new THREE.Color(); for (const [k, v] of [['iCoat', coat], ['iSkin', skin], ['iLeg', leg], ['iHair', hair], ['iUmb', umb]]) { c.set(v); this.attr[k].setXYZ(i, c.r, c.g, c.b); this.attr[k].needsUpdate = true; } }
  pose(i, x, y, z, yaw, phase, amp, umb, up = 0) { this.attr.iPos.setXYZW(i, x, y, z, yaw); this.attr.iAnim.setXYZW(i, phase, amp, umb, up); }
  flush() { this.attr.iPos.needsUpdate = this.attr.iAnim.needsUpdate = true; }
}

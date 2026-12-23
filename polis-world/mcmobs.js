// Polis World 2: animals made the way Minecraft makes its mobs (December 2026). Every animal is a handful of plain
// boxes (a body, a head, four legs, a tail) measured in pixels (16 to a metre), and each box wears a little pixel
// picture painted for it: a cow's patches, a tiger's stripes, a fox's white-tipped tail, eyes and noses on the front
// of every face. The parts come back the same way animals.js gives them (legs, wings, head, tail), so everything that
// moves an animal works on these too. Animals Minecraft doesn't have (lions, elephants, ostriches…) are built in the
// same spirit.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

// ---------- painting ----------
const rgb = (c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
function seeded(s) { let a = s >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash = (str) => { let h = 2166136261; for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619); return h >>> 0; };

/// One face of one box as a little picture: w × h pixels.
function paintFace(cube, face, w, h, rnd) {
  const px = new Array(w * h);
  const set = (x, y, c) => { if (x >= 0 && y >= 0 && x < w && y < h) px[y * w + x] = c; };
  const get = (x, y) => px[y * w + x];
  for (let i = 0; i < w * h; i++) px[i] = cube.c;
  const side = face === 'px' || face === 'nx', top = face === 'py', bottom = face === 'ny', front = face === 'pz', back = face === 'nz';
  // Along the animal's length, which pixel column (sides) or row (top/bottom) is where.
  const along = (fn) => {
    if (side) for (let x = 0; x < w; x++) { const zz = face === 'px' ? w - 1 - x : x; for (let y = 0; y < h; y++) fn(x, y, zz, y, w); }
    else if (top || bottom) for (let y = 0; y < h; y++) { const zz = top ? h - 1 - y : y; for (let x = 0; x < w; x++) fn(x, y, zz, top ? 0 : 99, h); }
  };
  // Darker on the back, paler underneath.
  if (cube.back !== undefined) { if (top) px.fill(cube.back); if (side || front || back) for (let x = 0; x < w; x++) set(x, 0, cube.back); }
  if (cube.belly !== undefined) { if (bottom) px.fill(cube.belly); if (side || front || back) for (let x = 0; x < w; x++) { set(x, h - 1, cube.belly); if (h > 5 && (x + 1) % 3) set(x, h - 2, cube.belly); } }
  const m = cube.mark;
  if (m && !front || (m && cube.markFront)) {
    if (m === 'stripes') along((x, y, zz, yy) => { if ((zz + 1) % 4 === 0 && (yy === 99 || yy < h * 0.75 + (zz % 3)) ) set(x, y, cube.c2); });
    if (m === 'rings') along((x, y, zz) => { if (Math.floor(zz / 2) % 2 === 0) set(x, y, cube.c2); });
    if (m === 'band') along((x, y, zz, yy) => { if (zz % 3 === 0 && (yy === 99 || yy < h - 1)) set(x, y, cube.c2); });
    if (m === 'spots' || m === 'rosettes') for (let i = 0; i < w * h * (m === 'spots' ? 0.07 : 0.05); i++) {
      const x = Math.floor(rnd() * w), y = Math.floor(rnd() * h);
      if (bottom) continue;
      set(x, y, cube.c2);
      if (m === 'rosettes') { set(x + 1, y, cube.c2); set(x, y + 1, cube.c2); set(x + 1, y + 1, cube.c3 ?? cube.c); }
    }
    if (m === 'patches' && !bottom) for (let i = 0; i < Math.max(1, w * h / 40); i++) {
      const cx = rnd() * w, cy = rnd() * h, r = 1.2 + rnd() * 2.6;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if ((x - cx) ** 2 + (y - cy) ** 2 * 1.3 < r * r) set(x, y, cube.c2);
    }
  }
  // The end of a tail, a white muzzle, socks.
  if (cube.tip !== undefined) {
    const n = cube.tipN || 2;
    if (cube.tipDown) { if (side || front || back) for (let y = h - n; y < h; y++) for (let x = 0; x < w; x++) set(x, y, cube.tip); if (bottom) px.fill(cube.tip); }
    else { if (back) px.fill(cube.tip); along((x, y, zz) => { if (zz < n) set(x, y, cube.tip); }); }
  }
  if (cube.sock !== undefined && (side || front || back)) for (let y = h - (cube.sockN || 3); y < h; y++) for (let x = 0; x < w; x++) set(x, y, cube.sock);
  // The face: eyes, a nose, a mouth, cheeks — on the front.
  const F = cube.face;
  if (front && F) {
    const mid = w / 2;
    if (F.patch !== undefined) for (const s of [-1, 1]) for (let y = 0; y < 3; y++) for (let x = 0; x < 2; x++) set(Math.floor(mid + s * (F.ex + 0.5) + (s > 0 ? x - 1 : -x) + (s > 0 ? 1 : 0)), F.ey - 1 + y, F.patch);
    if (F.cheek !== undefined) for (let y = F.ey + 1; y < h; y++) for (let x = 0; x < w; x++) if (Math.abs(x + 0.5 - mid) > mid - 2 - (y - F.ey) * 0.5) set(x, y, F.cheek);
    if (F.ey !== undefined) for (const s of [-1, 1]) {
      const ex = s < 0 ? Math.floor(mid - F.ex - 1) : Math.ceil(mid + F.ex);
      set(ex, F.ey, F.eye ?? 0x141414);
      if (F.white !== false) set(ex + (s < 0 ? 1 : -1), F.ey, F.whiteC ?? 0xf4f4f0);
      if (F.big) set(ex, F.ey + 1, F.eye ?? 0x141414);
    }
    if (F.nose !== undefined) { const nw = F.nw ?? 2, ny = F.ny ?? h - 2; for (let x = 0; x < nw; x++) set(Math.floor(mid - nw / 2) + x, ny, F.nose); }
    if (F.nostrils !== undefined) { const ny = F.ny ?? Math.floor(h / 2); set(Math.floor(mid) - 2, ny, F.nostrils); set(Math.ceil(mid) + 1, ny, F.nostrils); }
    if (F.mouth !== undefined) for (let x = 1; x < w - 1; x++) set(x, F.my ?? h - 1, F.mouth);
    if (F.teeth !== undefined) for (let x = 1; x < w - 1; x += 2) set(x, (F.my ?? h - 1) - 1, F.teeth);
  }
  if (front && cube.frontC !== undefined) { const keep = px.slice(); px.fill(cube.frontC); if (F) for (let i = 0; i < keep.length; i++) if (keep[i] !== cube.c) px[i] = keep[i]; }
  // Every pixel a touch lighter or darker than the next, the way Minecraft's pictures are, and the odd darker fleck.
  const n = cube.n ?? 0.1;
  const out = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const [r, g, b] = rgb(px[i]);
    let k = 1 + (rnd() - 0.5) * n * 2;
    if (rnd() < 0.05 && px[i] === cube.c) k *= 0.88;
    out[i * 4] = r * k; out[i * 4 + 1] = g * k; out[i * 4 + 2] = b * k; out[i * 4 + 3] = 255;
    void get;
  }
  return out;
}

// ---------- building ----------
const FACES = [
  // name, normal, the face's corners (u to the right, v down), and its size in the box's (w, h, d)
  ['px', [1, 0, 0], (x0, y0, z0, x1, y1, z1) => [[x1, y1, z1], [x1, y1, z0], [x1, y0, z1], [x1, y0, z0]], (s) => [s[2], s[1]]],
  ['nx', [-1, 0, 0], (x0, y0, z0, x1, y1, z1) => [[x0, y1, z0], [x0, y1, z1], [x0, y0, z0], [x0, y0, z1]], (s) => [s[2], s[1]]],
  ['py', [0, 1, 0], (x0, y0, z0, x1, y1, z1) => [[x0, y1, z0], [x1, y1, z0], [x0, y1, z1], [x1, y1, z1]], (s) => [s[0], s[2]]],
  ['ny', [0, -1, 0], (x0, y0, z0, x1, y1, z1) => [[x0, y0, z1], [x1, y0, z1], [x0, y0, z0], [x1, y0, z0]], (s) => [s[0], s[2]]],
  ['pz', [0, 0, 1], (x0, y0, z0, x1, y1, z1) => [[x0, y1, z1], [x1, y1, z1], [x0, y0, z1], [x1, y0, z1]], (s) => [s[0], s[1]]],
  ['nz', [0, 0, -1], (x0, y0, z0, x1, y1, z1) => [[x1, y1, z0], [x0, y1, z0], [x1, y0, z0], [x0, y0, z0]], (s) => [s[0], s[1]]],
];
const made = new Map();   // kind → { tex, geos, pivots, legH } (shared by every animal of that kind)

/// Packs every face of every box onto one picture, then makes a geometry for each moving part.
function assemble(kind, spec) {
  const rnd = seeded(hash(kind));
  const S = (spec.scale || 1) / 16;
  // Lay the faces out in rows on the picture, each with a pixel of margin all round (so nothing bleeds).
  const faces = [];
  for (const cube of spec.cubes) for (const [name, , , dims] of FACES) {
    const [w, h] = dims(cube.s).map((v) => Math.max(1, Math.round(v)));
    faces.push({ cube, name, w, h });
  }
  const order = faces.map((f, i) => i).sort((a, b) => faces[b].h - faces[a].h);
  let W = 64;
  const tryPack = (W) => {
    let x = 0, y = 0, row = 0;
    for (const i of order) {
      const f = faces[i];
      if (x + f.w + 2 > W) { x = 0; y += row; row = 0; }
      f.u = x + 1; f.v = y + 1; x += f.w + 2; row = Math.max(row, f.h + 2);
    }
    return y + row;
  };
  while (tryPack(W) > W) W *= 2;
  const H = W;
  const img = new Uint8ClampedArray(W * H * 4);
  for (const f of faces) {
    const pix = paintFace(f.cube, f.name, f.w, f.h, rnd);
    for (let y = -1; y <= f.h; y++) for (let x = -1; x <= f.w; x++) {
      const sx = Math.min(f.w - 1, Math.max(0, x)), sy = Math.min(f.h - 1, Math.max(0, y)), si = (sy * f.w + sx) * 4;
      const di = ((f.v + y) * W + f.u + x) * 4;
      img[di] = pix[si]; img[di + 1] = pix[si + 1]; img[di + 2] = pix[si + 2]; img[di + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(img, W, H, THREE.RGBAFormat);
  tex.flipY = false; tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace; tex.needsUpdate = true;
  // Geometry for each part, relative to its pivot.
  const pivots = spec.pivots || {};
  const parts = {};
  for (const cube of spec.cubes) (parts[cube.p] ||= []).push(cube);
  const piv = {};
  for (const [p, cubes] of Object.entries(parts)) {
    if (pivots[p]) piv[p] = pivots[p];
    else if (/^(leg|wing)/.test(p)) { const c = cubes[0]; piv[p] = [c.o[0] + c.s[0] / 2, c.o[1] + c.s[1], c.o[2] + c.s[2] / 2]; if (/^wing/.test(p)) piv[p][0] = p === 'wing0' ? c.o[0] + c.s[0] : c.o[0]; }
    else piv[p] = [0, 0, 0];
  }
  const geos = {};
  for (const [p, cubes] of Object.entries(parts)) {
    const pos = [], nor = [], uv = [], idx = [];
    const [ox, oy, oz] = piv[p];
    for (const cube of cubes) {
      const x0 = cube.o[0] - ox, y0 = cube.o[1] - oy, z0 = cube.o[2] - oz, x1 = x0 + cube.s[0], y1 = y0 + cube.s[1], z1 = z0 + cube.s[2];
      for (const [name, n, corners] of FACES) {
        const f = faces.find((q) => q.cube === cube && q.name === name);
        const base = pos.length / 3;
        const cs = corners(x0, y0, z0, x1, y1, z1);
        const uvs = [[f.u, f.v], [f.u + f.w, f.v], [f.u, f.v + f.h], [f.u + f.w, f.v + f.h]];
        for (let k = 0; k < 4; k++) { pos.push(cs[k][0] * S, cs[k][1] * S, cs[k][2] * S); nor.push(...n); uv.push(uvs[k][0] / W, uvs[k][1] / H); }
        idx.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeBoundingSphere();
    geos[p] = g;
  }
  return { tex, geos, piv, S, legH: (spec.legH || 6) * S };
}

/// A ready-to-use animal: the same shape animals.js's buildWild gives back.
export function buildMC(kind, vr = null) {
  const v = vr && VARIANTS[kind]?.[vr], fn = v ? v.model : MODELS[kind], key = v ? kind + '.' + vr : kind;
  if (!fn) return null;
  if (!made.has(key)) made.set(key, assemble(key, fn()));
  const { tex, geos, piv, S, legH } = made.get(key);
  const mat = new THREE.MeshLambertMaterial({ map: tex });
  const g = new THREE.Group();
  const mesh = (p) => { const m = new THREE.Mesh(geos[p], mat); m.castShadow = true; return m; };
  const body = mesh('body'); g.add(body);
  const legs = [], wings = [];
  let head = null, tail = null;
  for (const p of Object.keys(geos).sort()) {
    if (p === 'body') continue;
    const grp = new THREE.Group(); grp.rotation.order = 'YXZ';
    grp.position.set(piv[p][0] * S, piv[p][1] * S, piv[p][2] * S); grp.add(mesh(p)); g.add(grp);
    if (p.startsWith('leg')) legs.push(grp); else if (p.startsWith('wing')) wings.push(grp);
    else if (p === 'head') head = grp; else if (p === 'tail') tail = grp;
  }
  return { g, legs, wings, head, body, mat, tail, autoHead: false, legH, mc: true };
}
export const hasMC = (kind) => !!MODELS[kind];

// ---------- the animals ----------
// Helpers that lay out boxes in pixels. Origin: on the ground under the middle of the body; +z is the front.
const C = (p, o, s, c, more = {}) => ({ p, o, s, c, ...more });

/// A four-legged animal: body, legs, head (with snout, ears and horns), neck and tail, from a handful of numbers.
function quad(q) {
  const cubes = [];
  const [bw, bh, bd] = q.body, lh = q.legH, lw = q.legW || 4, ld = q.legD || lw;
  const by = lh + (q.bodyLift || 0);
  const inset = q.legInset ?? 0;
  cubes.push(C('body', [-bw / 2, by, -bd / 2], [bw, bh, bd], q.col, { mark: q.mark, c2: q.c2, c3: q.c3, back: q.back, belly: q.belly, n: q.n }));
  if (q.hump) cubes.push(C('body', [-q.hump[0] / 2, by + bh, -q.hump[2] / 2 + (q.humpZ || 0)], q.hump, q.col, { back: q.back }));
  if (q.skirt) cubes.push(C('body', [-bw / 2 - 1, by - q.skirt, -bd / 2 + 1], [bw + 2, q.skirt + 2, bd - 2], q.skirtC ?? q.col, { n: 0.16 }));
  if (q.saddle) cubes.push(C('body', [-bw / 2 - 0.5, by - 0.5, -q.saddle / 2], [bw + 1, bh + 1, q.saddle], q.saddleC));
  const legC = q.legC ?? q.col;
  const front = q.frontLegH ?? lh;
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz], i) => {
    const h = sz > 0 ? front : lh;
    const x = sx * (bw / 2 - lw / 2 - inset) - lw / 2, z = sz * (bd / 2 - ld / 2 - inset) - ld / 2;
    cubes.push(C('leg' + i, [x, 0, z], [lw, h + 1, ld], legC, { sock: q.sock, sockN: q.sockN, n: q.n, mark: q.legMark, c2: q.c2 }));
  });
  // Neck and head.
  const [hw, hh, hd] = q.head;
  const top = by + bh;
  let hx = 0, hy = q.headY ?? (top - hh * 0.65), hz = bd / 2 - (q.headIn ?? 1);
  if (q.neck) {
    const [nw, nh, nd] = q.neck, nz = bd / 2 - nd - (q.neckIn ?? 0) + (q.neckFwd || 0);
    cubes.push(C('head', [-nw / 2, top - 3, nz], [nw, nh + 3, nd], q.neckC ?? q.col, { back: q.mane, n: q.n }));
    if (q.mane !== undefined) cubes.push(C('head', [-1, top - 1, nz - 1], [2, nh + 2, 2], q.mane));
    hy = top + nh - hh + (q.headDrop ? -q.headDrop : 1); hz = nz + (q.headBack ?? 0);
  }
  const face = q.face || { ey: Math.floor(hh * 0.35), ex: Math.max(0.5, hw / 2 - 2.5) };
  cubes.push(C('head', [hx - hw / 2, hy, hz], [hw, hh, hd], q.headC ?? q.col, { face, back: q.headBack2, frontC: q.faceC, mark: q.headMark, c2: q.c2, n: q.n }));
  const hf = hz + hd;   // the front of the head
  if (q.snout) { const [sw, sh, sd, sc] = q.snout; cubes.push(C('head', [-sw / 2, hy + (q.snoutY ?? 0), hf], [sw, sh, sd], sc, { face: q.snoutFace ?? { nostrils: 0x2a1a14, ny: Math.floor(sh / 2) } })); }
  if (q.mane2) { const [mw, mh, md, mc] = q.mane2; cubes.push(C('head', [-mw / 2, hy + hh / 2 - mh / 2 + 1, hz - md + 2], [mw, mh, md], mc, { n: 0.18 })); }
  if (q.ears) {
    const [ew, eh, ed, ec, kind] = q.ears;
    for (const s of [-1, 1]) {
      if (kind === 'side') cubes.push(C('head', [s < 0 ? -hw / 2 - ew : hw / 2, hy + hh - eh - 1, hz + hd - 3], [ew, eh, ed], ec ?? q.col));
      else if (kind === 'flop') cubes.push(C('head', [s < 0 ? -hw / 2 - ew : hw / 2, hy + hh - eh - 1, hz + 1], [ew, eh, ed], ec ?? q.col));
      else cubes.push(C('head', [s * (hw / 2 - ew / 2 - (q.earIn ?? 0.5)) - ew / 2, hy + hh, hz + (q.earZ ?? 1)], [ew, eh, ed], ec ?? q.col, { tip: q.earTip, tipDown: false }));
    }
  }
  if (q.horns) {
    const hc = q.hornC ?? 0xe6dcc4;
    for (const s of [-1, 1]) for (const [x, y, z, w, h, d] of q.horns) cubes.push(C('head', [s > 0 ? hw / 2 + x : -hw / 2 - x - w, hy + hh + y, hz + z], [w, h, d], hc, { n: 0.06 }));
  }
  if (q.extra) for (const e of q.extra(hy, hz, hw, hh, hd, top, by)) cubes.push(e);
  // Tail.
  if (q.tail) {
    const [tw, th, td, tc] = q.tail;
    const ty = q.tailY ?? (top - 2), tz = -bd / 2;
    if (q.tailHang) cubes.push(C('tail', [-tw / 2, ty - th, tz - td], [tw, th, td], tc ?? q.col, { tip: q.tailTip, tipDown: true, tipN: q.tipN || 2 }));
    else cubes.push(C('tail', [-tw / 2, ty - th / 2, tz - td], [tw, th, td], tc ?? q.col, { tip: q.tailTip, tipN: q.tipN || 2, mark: q.tailMark, c2: q.tailC2 ?? q.c2 }));
  }
  const pivots = { head: q.neck ? [0, top - 1, bd / 2 - q.neck[2] / 2] : [0, hy + hh / 2, hz + 1], tail: [0, (q.tailY ?? top - 2), -bd / 2] };
  return { cubes, pivots, legH: lh, scale: q.scale };
}

/// A bird: body, two legs, a head with a beak, folded wings and a tail.
function bird(q) {
  const cubes = [];
  const [bw, bh, bd] = q.body, lh = q.legH;
  cubes.push(C('body', [-bw / 2, lh, -bd / 2], [bw, bh, bd], q.col, { belly: q.belly, back: q.back }));
  for (const s of [-1, 1]) cubes.push(C(s < 0 ? 'leg0' : 'leg1', [s * 1.5 - (q.legW || 1) / 2, 0, -0.5], [q.legW || 1, lh + 1, q.legW || 1], q.legC));
  if (q.feet) for (const s of [-1, 1]) cubes.push(C(s < 0 ? 'leg0' : 'leg1', [s * 1.5 - 1.5, 0, -0.5], [3, 0.6, 3], q.legC));
  const top = lh + bh;
  let hy = top - 1, hz = bd / 2 - 1;
  const [hw, hh, hd] = q.head;
  if (q.neck) {
    const [nw, nh, nd] = q.neck;
    cubes.push(C('head', [-nw / 2, top - 2, bd / 2 - nd - 1], [nw, nh + 2, nd], q.neckC ?? q.col));
    hy = top + nh - 1; hz = bd / 2 - nd - 1 + (q.headBack ?? 0);
  } else hy = top - (q.headLow ?? 2);
  cubes.push(C('head', [-hw / 2, hy, hz], [hw, hh, hd], q.headC ?? q.col, { face: { ey: q.eyeY ?? 1, ex: Math.max(0, hw / 2 - 1.5), white: false } }));
  if (q.crest) cubes.push(C('head', [-0.5, hy + hh, hz + 1], [1, q.crest[0], 2], q.crest[1]));
  const [bkw, bkh, bkd, bkc] = q.beak;
  cubes.push(C('head', [-bkw / 2, hy + (q.beakY ?? 0), hz + hd], [bkw, bkh, bkd], bkc, { tip: q.beakTip, tipN: 1 }));
  if (q.pouch) cubes.push(C('head', [-bkw / 2 + 0.5, hy + (q.beakY ?? 0) - q.pouch[0], hz + hd], [bkw - 1, q.pouch[0], bkd - 1], q.pouch[1]));
  if (q.wattle) cubes.push(C('head', [-1, hy - 1, hz + hd], [2, 2, 1], q.wattle));
  // Wings, folded along the sides (they flap from the shoulder).
  const [ww, wh, wd] = q.wing || [1, bh - 1, bd - 2];
  for (const s of [-1, 1]) cubes.push(C(s < 0 ? 'wing0' : 'wing1', [s < 0 ? -bw / 2 - ww : bw / 2, top - wh, -bd / 2 + 1], [ww, wh, wd], q.wingC ?? q.col, { tip: q.wingTip, tipN: 2 }));
  if (q.tail) { const [tw, th, td, tc] = q.tail; cubes.push(C('tail', [-tw / 2, top - th - (q.tailDrop ?? 0), -bd / 2 - td], [tw, th, td], tc ?? q.col, { mark: q.tailMark, c2: q.tailC2 })); }
  return { cubes, pivots: { head: [0, top - 1, bd / 2 - 1], tail: [0, top - 1, -bd / 2] }, legH: lh, scale: q.scale };
}

/// A big cat: long low body, round head, a long tail.
const cat = (q) => quad({
  body: [q.w, q.h, q.len], legH: q.legH, legW: q.legW || 3, col: q.col, mark: q.mark, c2: q.c2, c3: q.c3, belly: q.belly ?? 0xf0e6d2, n: 0.08,
  head: [q.hw, q.hh || q.hw - 1, q.hd || 5], headY: q.legH + q.h - 2, headIn: 1,
  face: { ey: 1, ex: 1, eye: q.eye ?? 0x2a6a20, nose: 0x3a2018, ny: (q.hh || q.hw - 1) - 2 }, headMark: q.mark === 'stripes' ? 'stripes' : undefined,
  snout: [q.hw - 3, 2, 2, q.muzzle ?? 0xeae0cc], snoutY: 0, snoutFace: { nose: 0x3a2a24, ny: 0, nw: 2 },
  ears: [2, q.earH || 1, 1, q.earC ?? q.col], earTip: q.earTip, earIn: 0,
  tail: [q.tailW || 1, q.tailW || 1, q.tailLen, q.col], tailY: q.legH + q.h - 1, tailTip: q.tailTip, tipN: q.tipN, tailMark: q.mark === 'stripes' ? 'rings' : q.mark, tailC2: q.c2,
  mane2: q.mane, legMark: q.legMark ? q.mark : undefined, scale: q.scale, extra: q.extra,
});

/// A wolf or a dog: body with a shaggy front, a narrow snout, pricked ears, a tail held out.
const dog = (q) => quad({
  body: [q.w, q.h, q.len], legH: q.legH, legW: 2, frontLegH: q.frontLegH, col: q.col, back: q.back, belly: q.belly, mark: q.mark, c2: q.c2, n: 0.1,
  extra: (hy, hz, hw, hh, hd, top, by) => [C('body', [-q.w / 2 - 1, by - 0.5 + (q.frontLegH ? q.frontLegH - q.legH : 0) * 0.3, q.len / 2 - 6], [q.w + 2, q.h + 1, 6], q.ruff ?? q.col, { back: q.back, mark: q.mark, c2: q.c2 })],
  head: [6, 6, 4], headY: top0(q) - 2, headIn: 0, face: { ey: 2, ex: 1, eye: 0x1a1a1a },
  snout: [3, 3, q.snoutL || 4, q.muzzle ?? q.col], snoutY: 0, snoutFace: { nose: 0x1a1a1a, ny: 0, nw: 2 },
  ears: [2, q.earH || 2, 1, q.earC ?? q.col], earIn: 0.5,
  tail: [2, 2, q.tailLen || 8, q.tailC ?? q.col], tailY: q.legH + q.h - 1, tailTip: q.tailTip, tipN: 2,
  headC: q.headC, scale: q.scale,
});
const top0 = (q) => q.legH + q.h + (q.frontLegH ? q.frontLegH - q.legH : 0);

const MODELS = {
  // ----- the farm -----
  cow: () => quad({ body: [12, 10, 18], legH: 12, legW: 4, col: 0x4a3324, mark: 'patches', c2: 0xeae6dc, n: 0.08, legC: 0x4a3324, sock: 0xeae6dc, sockN: 3,
    head: [8, 8, 6], headY: 16, face: { ey: 3, ex: 2, eye: 0x101010 }, snout: [6, 3, 1, 0xc9a99a], snoutY: 0, snoutFace: { nostrils: 0x3a2018, ny: 1 },
    ears: [1, 2, 2, 0x4a3324, 'side'], horns: [[0, 0, 2, 1, 3, 1]], hornC: 0xd8ccb2, tail: [2, 10, 1], tailHang: true, tailY: 22, tailTip: 0x2a1c14 }),
  sheep: () => quad({ body: [10, 9, 16], legH: 12, legW: 4, col: 0xeeeae2, n: 0.14, legC: 0xd8c9b6, sock: 0x5a4a3e, sockN: 2,
    skirt: 2, skirtC: 0xe6e2d8, head: [6, 6, 8], headY: 17, headC: 0xeeeae2, faceC: 0xd9c5ad, face: { ey: 2, ex: 1, eye: 0x101010, nose: 0x7a5a50, ny: 4 },
    ears: [1, 2, 2, 0xd9c5ad, 'side'], tail: [3, 3, 2], tailY: 19 }),
  pig: () => quad({ body: [10, 8, 16], legH: 6, legW: 4, col: 0xf0a8a0, n: 0.07, head: [8, 8, 8], headY: 6, face: { ey: 3, ex: 2, eye: 0x101010 },
    snout: [4, 3, 1, 0xe48a84], snoutY: 1, snoutFace: { nostrils: 0x9a4a46, ny: 1 }, ears: [2, 2, 1, 0xe8948e, 'flop'], tail: [1, 1, 3], tailY: 12 }),
  goat: () => quad({ body: [9, 9, 15], legH: 10, legW: 3, col: 0xe8e2d6, n: 0.12, sock: 0x5a5044, sockN: 2, head: [5, 6, 8], headY: 17,
    face: { ey: 2, ex: 1, eye: 0x6a4a20 }, ears: [3, 1, 2, 0xe8e2d6, 'side'], horns: [[-2, 0, 0, 1, 4, 1], [-2, 3, -2, 1, 1, 2]], hornC: 0x8a7a66,
    extra: (hy, hz) => [C('head', [-0.5, hy - 3, hz + 6], [1, 3, 1], 0xd8d0c0)], tail: [2, 2, 2], tailY: 18 }),
  camel: () => quad({ body: [12, 10, 22], legH: 17, legW: 4, col: 0xd2a868, n: 0.09, hump: [8, 6, 9], humpZ: -1, belly: 0xe2c08a,
    neck: [6, 12, 6], neckFwd: 4, head: [6, 6, 11], headBack: 1, face: { ey: 2, ex: 1.5, eye: 0x1a1a1a, nostrils: 0x6a4a28, ny: 3 },
    ears: [1, 2, 1, 0xd2a868], tail: [2, 8, 1], tailHang: true, tailY: 26, tailTip: 0x7a5a30 }),
  // ----- the wild ancestors of the farm animals -----
  // Red junglefowl: the wild bird every chicken comes from, in the forests of south-east Asia.
  junglefowl: () => bird({ body: [5, 6, 8], legH: 5, col: 0x8a3a1a, back: 0xc8582a, belly: 0x1e2a1e, legC: 0x6a6a5a, feet: true, head: [4, 5, 3], headC: 0xe0802a, headLow: 1, eyeY: 1,
    beak: [3, 2, 2, 0xc8b070], beakY: 2, wattle: 0xd82820, crest: [3, 0xd82820], wing: [1, 4, 6], wingC: 0x6a2a14, wingTip: 0x1e3a2e,
    neck: null, tail: [2, 7, 4, 0x1a2e26], tailDrop: -6, scale: 1 }),
  // Bezoar ibex: the wild goat of the mountains of Persia and Anatolia, with long curved horns.
  bezoar: () => quad({ body: [9, 9, 15], legH: 10, legW: 3, col: 0xa8906a, belly: 0xece0c8, back: 0x5a4a38, n: 0.1, sock: 0x3a3026, sockN: 3,
    extra: (hy, hz, hw, hh, hd, top, by) => [C('body', [-4.6, by + 6, 6], [9.2, 3, 1.5], 0x3a3026), C('head', [-0.5, hy - 3, hz + 6], [1, 3, 1], 0x3a3026)],
    head: [5, 6, 8], headY: 17, face: { ey: 2, ex: 1, eye: 0x6a4a20 }, ears: [3, 1, 2, 0xa8906a, 'side'],
    horns: [[-2, 0, 1, 1, 5, 2], [-2, 4, -2, 1, 2, 3], [-2, 4, -5, 1, 1, 3]], hornC: 0x5a5044, tail: [2, 3, 2, 0x3a3026], tailY: 18 }),
  // The wild two-humped camel of the Gobi desert.
  wildCamel: () => quad({ body: [12, 10, 22], legH: 16, legW: 4, col: 0xb88a52, n: 0.12, belly: 0xc8a068, skirt: 2, skirtC: 0x9a7040,
    extra: (hy, hz, hw, hh, hd, top) => [C('body', [-3.5, top, 1.5], [7, 6, 6], 0x9a7040, { n: 0.16 }), C('body', [-3.5, top, -7.5], [7, 6, 6], 0x9a7040, { n: 0.16 })],
    neck: [6, 12, 6], neckFwd: 4, head: [6, 6, 11], headBack: 1, face: { ey: 2, ex: 1.5, eye: 0x1a1a1a, nostrils: 0x5a3a20, ny: 3 },
    ears: [1, 2, 1, 0xb88a52], tail: [2, 8, 1], tailHang: true, tailY: 25, tailTip: 0x5a3a20 }),
  // The guanaco: the wild cousin the llama was tamed from, in the Andes.
  guanaco: () => quad({ body: [10, 9, 16], legH: 14, legW: 3, col: 0xb8743a, belly: 0xf2ece0, n: 0.1, sock: 0xb8743a,
    neck: [5, 13, 5], neckFwd: 2, neckC: 0xb8743a, head: [5, 5, 8], headC: 0x6a6460, face: { ey: 1, ex: 1.5, eye: 0x101010, nostrils: 0x2a2a2a, ny: 3 },
    ears: [2, 3, 1, 0x6a6460], earZ: 0, tail: [3, 4, 2, 0x8a5428], tailY: 21 }),
  chicken: () => bird({ body: [6, 6, 8], legH: 5, col: 0xf4f2ec, legC: 0xe8a838, feet: true, head: [4, 6, 3], headLow: 1, eyeY: 1,
    beak: [4, 2, 2, 0xe8a838], beakY: 2, wattle: 0xd82820, crest: [2, 0xd82820], wing: [1, 4, 6], tail: [4, 4, 2, 0xf4f2ec], tailDrop: -3 }),
  duck: () => bird({ body: [6, 5, 9], legH: 3, col: 0x9a8a62, belly: 0xb8aa86, legC: 0xe8a838, feet: true, head: [4, 4, 4], headC: 0x2a7a3a, headLow: -2, eyeY: 1,
    beak: [3, 1, 3, 0xe8c838], beakY: 1, wing: [1, 3, 6], wingC: 0x7a6a48, wingTip: 0x3a5ab8, tail: [3, 2, 2, 0x5a4a32], tailDrop: -1 }),

  // ----- horses and their kin -----
  // The wild horse of the steppes (like Przewalski's horse): dun, with a dark stiff upright mane, dark legs, a pale
  // muzzle and a dark stripe down its back. All tame horses come from wild horses like these.
  horse: () => quad({ body: [10, 10, 21], legH: 11, legW: 4, col: 0xc8a068, back: 0x6a4a2a, belly: 0xe2c898, n: 0.08, sock: 0x2a2018, sockN: 4,
    neck: [6, 9, 7], neckFwd: 1, mane: 0x2a1a12, head: [6, 6, 9], headBack: 0, face: { ey: 1, ex: 2, eye: 0x101010, nostrils: 0x3a2018, ny: 4 },
    ears: [2, 2, 1, 0xc8a068], earZ: 0, extra: (hy, hz, hw, hh, hd) => [C('head', [-3.2, hy - 0.2, hz + hd - 3], [6.4, 3, 3.2], 0xece0c8)],
    tail: [3, 11, 3, 0x2a1a12], tailHang: true, tailY: 21 }),
  llama: () => quad({ body: [12, 10, 18], legH: 14, legW: 4, col: 0xe6d8b8, n: 0.14, back: 0xd8c8a2, saddle: 8, saddleC: 0xc83a2a,
    neck: [7, 13, 6], neckFwd: 2, head: [6, 6, 9], headBack: 0, face: { ey: 1, ex: 2, eye: 0x101010, nostrils: 0x6a5a40, ny: 4 },
    ears: [2, 4, 2, 0xe6d8b8], earZ: 0, tail: [4, 5, 2], tailY: 22 }),
  deer: () => quad({ body: [8, 9, 16], legH: 13, legW: 3, col: 0xa26a3a, belly: 0xe8d8bc, n: 0.08, neck: [4, 8, 4], neckFwd: 1,
    head: [5, 5, 8], face: { ey: 1, ex: 1.5, eye: 0x101010, nose: 0x1a1a1a, nw: 2, ny: 3 }, ears: [3, 2, 1, 0xa26a3a, 'side'],
    horns: [[-1, 0, 0, 1, 5, 1], [-1, 4, -1, 3, 1, 1], [1, 4, -1, 1, 3, 1], [-1, 3, 1, 1, 1, 3]], hornC: 0xc8b48a,
    tail: [2, 3, 1, 0xf4f0e8], tailHang: true, tailY: 22 }),
  gazelle: () => quad({ body: [7, 7, 13], legH: 13, legW: 2, col: 0xd8a86a, belly: 0xf6f0e4, mark: 'band', c2: 0xd8a86a, n: 0.08,
    extra: (hy, hz, hw, hh, hd, top, by) => [C('body', [-3.6, by + 2, -6.5], [7.2, 1, 13], 0x4a3020)],
    neck: [3, 7, 3], neckFwd: 1, head: [4, 4, 7], face: { ey: 1, ex: 1, eye: 0x101010, nose: 0x2a1a14, ny: 3 }, ears: [2, 2, 1, 0xd8a86a, 'side'],
    horns: [[-1.5, 0, 0, 1, 6, 1], [-1.5, 5, -2, 1, 1, 2]], hornC: 0x2a2018, tail: [1, 3, 1, 0x2a1a14], tailHang: true, tailY: 19 }),
  ibex: () => quad({ body: [9, 9, 14], legH: 11, legW: 3, col: 0xa08560, belly: 0xe2d4bc, n: 0.1, sock: 0x3a2e22, sockN: 3,
    head: [5, 6, 8], headY: 18, face: { ey: 2, ex: 1, eye: 0x6a4a20 }, ears: [2, 1, 2, 0xa08560, 'side'],
    horns: [[-2, 0, 0, 2, 4, 2], [-2, 3, -3, 2, 2, 3], [-2, 0, -5, 2, 4, 2]], hornC: 0x6a5a48,
    extra: (hy, hz) => [C('head', [-0.5, hy - 2, hz + 6], [1, 2, 1], 0x3a2e22)], tail: [2, 2, 2], tailY: 18 }),
  mouflon: () => quad({ body: [9, 9, 14], legH: 10, legW: 3, col: 0x8a5a34, belly: 0xece0cc, n: 0.1, sock: 0xece0cc, sockN: 3,
    extra: (hy, hz, hw, hh, hd, top, by) => [C('body', [-4.6, by + 3, -2], [9.2, 3, 4], 0xece0cc)],
    head: [5, 6, 8], headY: 16, face: { ey: 2, ex: 1, eye: 0x6a4a20, nose: 0xd8c8b0, nw: 3, ny: 5 }, ears: [2, 1, 2, 0x8a5a34, 'side'],
    horns: [[0, -1, 1, 2, 3, 3], [1, -4, 2, 2, 4, 2], [0, -5, 4, 2, 2, 2]], hornC: 0xb8a888, tail: [2, 2, 2], tailY: 17 }),

  // ----- cattle -----
  aurochs: () => quad({ body: [14, 12, 22], legH: 13, legW: 5, col: 0x2a1e16, back: 0x2a1e16, n: 0.08, sock: 0xd8ccb8, sockN: 2,
    extra: (hy, hz, hw, hh, hd, top) => [C('body', [-1, top - 0.5, -10], [2, 1, 20], 0xc8b48a)],
    head: [8, 8, 7], headY: 18, face: { ey: 2, ex: 2, eye: 0x101010 }, snout: [6, 3, 1, 0xd8ccb8], snoutY: 0,
    ears: [1, 2, 2, 0x2a1e16, 'side'], horns: [[0, -1, 2, 3, 2, 2], [2, 0, 3, 2, 3, 2], [2, 2, 5, 1, 3, 1]], hornC: 0xe8dcc0,
    tail: [2, 12, 1], tailHang: true, tailY: 24, tailTip: 0x101010, scale: 1.1 }),
  yak: () => quad({ body: [14, 12, 22], legH: 10, legW: 5, col: 0x3a2e26, n: 0.16, skirt: 4, skirtC: 0x2e241e, hump: [10, 3, 8], humpZ: 5,
    head: [8, 8, 7], headY: 15, face: { ey: 2, ex: 2, eye: 0x101010 }, snout: [6, 3, 1, 0x4a3a30], snoutY: 0,
    ears: [1, 2, 2, 0x3a2e26, 'side'], horns: [[0, -1, 2, 3, 2, 2], [2, 0, 2, 2, 4, 2]], hornC: 0xd8ccb0, tail: [3, 10, 2, 0x2a201a], tailHang: true, tailY: 21, scale: 1.05 }),
  waterBuffalo: () => quad({ body: [14, 12, 22], legH: 12, legW: 5, col: 0x48464a, n: 0.08, head: [8, 8, 7], headY: 17, face: { ey: 2, ex: 2, eye: 0x101010 },
    snout: [6, 3, 1, 0x38363a], snoutY: 0, ears: [2, 2, 2, 0x48464a, 'side'], horns: [[0, -2, 2, 6, 2, 2], [5, -2, -1, 2, 2, 3], [4, -4, -3, 2, 3, 2]], hornC: 0x6a6460,
    tail: [2, 12, 1], tailHang: true, tailY: 23, tailTip: 0x1a1a1a, scale: 1.05 }),

  // ----- the big ones -----
  elephant: () => quad({ body: [20, 18, 28], legH: 14, legW: 7, col: 0x8a8682, n: 0.1, belly: 0x7a7672,
    head: [13, 13, 9], headY: 22, face: { ey: 5, ex: 4, eye: 0x1a1a1a }, ears: [2, 11, 9, 0x7e7a76, 'side'],
    extra: (hy, hz, hw, hh, hd) => [
      C('head', [-2, hy - 2, hz + hd], [4, 6, 4], 0x8a8682), C('head', [-1.5, hy - 9, hz + hd + 0.5], [3, 7, 3], 0x86827e), C('head', [-1.5, hy - 12, hz + hd + 1], [3, 3, 3], 0x86827e),
      C('head', [-6, hy - 1, hz + hd - 1], [2, 2, 7], 0xf2ecdc), C('head', [4, hy - 1, hz + hd - 1], [2, 2, 7], 0xf2ecdc)],
    tail: [2, 12, 2, 0x7a7672], tailHang: true, tailY: 30, tailTip: 0x2a2826 }),
  rhino: () => quad({ body: [14, 12, 22], legH: 8, legW: 6, col: 0x8e8a84, mark: 'band', c2: 0x7a766f, n: 0.08,
    head: [9, 8, 11], headY: 12, face: { ey: 3, ex: 2.5, eye: 0x1a1a1a, mouth: 0x5a5650 }, ears: [2, 3, 1, 0x8e8a84],
    extra: (hy, hz, hw, hh, hd) => [C('head', [-1.5, hy + hh, hz + hd - 3], [3, 6, 3], 0xd8d0c0), C('head', [-1, hy + hh, hz + hd - 7], [2, 3, 2], 0xd8d0c0)],
    tail: [1, 6, 1], tailHang: true, tailY: 18, tailTip: 0x2a2826, scale: 1.05 }),
  hippo: () => quad({ body: [16, 12, 24], legH: 5, legW: 5, col: 0x7e6a76, belly: 0xd8a8a8, n: 0.08,
    head: [12, 8, 12], headY: 9, face: { ey: 1, ex: 3, eye: 0x1a1a1a, nostrils: 0x3a2a30, ny: 1, mouth: 0x4a3a42, my: 5, teeth: 0xf2ece0 },
    ears: [2, 2, 1, 0x7e6a76], earZ: 1, tail: [2, 3, 2], tailY: 14 }),
  tapir: () => quad({ body: [10, 10, 18], legH: 9, legW: 4, col: 0x262426, n: 0.08, saddle: 8, saddleC: 0xe8e4dc,
    head: [6, 7, 9], headY: 12, face: { ey: 2, ex: 1.5, eye: 0x1a1a1a }, ears: [2, 2, 1, 0x262426], earTip: 0xe8e4dc,
    extra: (hy, hz, hw, hh, hd) => [C('head', [-1.5, hy - 2, hz + hd], [3, 5, 3], 0x2e2c2e)], tail: [1, 3, 1], tailHang: true, tailY: 18 }),
  boar: () => quad({ body: [11, 10, 17], legH: 6, legW: 4, col: 0x5a4030, back: 0x2e2018, n: 0.14,
    extra: (hy, hz, hw, hh, hd, top) => [C('body', [-1, top, -6], [2, 2, 12], 0x2a1c14),
      C('head', [-4, hy, hz + hd], [1, 4, 1], 0xf2ecdc), C('head', [3, hy, hz + hd], [1, 4, 1], 0xf2ecdc)],
    head: [9, 8, 8], headY: 7, face: { ey: 3, ex: 2.5, eye: 0x1a1a1a }, snout: [5, 3, 2, 0x6a4a3a], snoutY: 0, snoutFace: { nostrils: 0x1a1210, ny: 1 },
    ears: [2, 3, 1, 0x4a3024], tail: [1, 4, 1], tailHang: true, tailY: 15, tailTip: 0x1a1210 }),
  crocodile: () => quad({ body: [10, 5, 22], legH: 3, legW: 3, legInset: -2, col: 0x4a5a32, belly: 0xc8c08a, mark: 'band', c2: 0x3a4826, n: 0.12,
    head: [8, 4, 13], headY: 3, headIn: 0, face: { ey: 0, ex: 2.5, eye: 0xd8b830, mouth: 0x2a2a1a, my: 3, teeth: 0xf2ecdc, nostrils: 0x1a1a1a, ny: 0 },
    extra: (hy, hz) => [C('head', [-3.5, hy + 4, hz + 1], [2, 1, 2], 0x3a4826), C('head', [1.5, hy + 4, hz + 1], [2, 1, 2], 0x3a4826)],
    tail: [6, 4, 16, 0x4a5a32], tailY: 5, tailMark: 'band', tailC2: 0x3a4826, scale: 1.05 }),
  griffon: () => quad({ body: [12, 11, 22], legH: 12, legW: 4, col: 0xc89850, belly: 0xe2c080, n: 0.08,
    head: [8, 8, 8], headY: 22, headC: 0xf2ece0, face: { ey: 3, ex: 2, eye: 0xe8a820, big: true, whiteC: 0x1a1a1a },
    extra: (hy, hz, hw, hh, hd, top, by) => [
      C('head', [-2, hy + 1, hz + hd], [4, 4, 3], 0xe8b830), C('head', [-1, hy, hz + hd + 2], [2, 2, 2], 0xd89820),
      C('head', [-2, hy + hh, hz + 1], [4, 2, 3], 0x8a5a2a),
      C('body', [-6.5, by + 4, 5], [13, 8, 6], 0xf2ece0, { n: 0.12 }),
      C('wing0', [-8, top - 9, -9], [2, 11, 17], 0x8a5a2a, { tip: 0xf2ece0, tipN: 3 }), C('wing1', [6, top - 9, -9], [2, 11, 17], 0x8a5a2a, { tip: 0xf2ece0, tipN: 3 })],
    tail: [1, 1, 14, 0xc89850], tailY: 22, tailTip: 0x5a3a1a, tipN: 3, sock: 0xe8b830, sockN: 2, scale: 1.2 }),

  // ----- cats -----
  lion: () => cat({ w: 10, h: 10, len: 22, legH: 11, legW: 4, col: 0xcc9c56, hw: 8, hh: 8, hd: 7, eye: 0xb88a20, mane: [12, 12, 5, 0x7a4a22], tailLen: 13, tailTip: 0x5a3a1a, tipN: 3 }),
  tiger: () => cat({ w: 9, h: 9, len: 22, legH: 10, legW: 4, col: 0xe07a20, mark: 'stripes', c2: 0x1a1612, hw: 7, eye: 0xc8a020, tailLen: 14, tailTip: 0x1a1612, earC: 0x1a1612, legMark: true }),
  jaguar: () => cat({ w: 8, h: 8, len: 19, legH: 9, legW: 3, col: 0xdcaa4a, mark: 'rosettes', c2: 0x1e1812, c3: 0xb8822a, hw: 7, tailLen: 12, tailTip: 0x1e1812 }),
  leopard: () => cat({ w: 8, h: 8, len: 19, legH: 10, legW: 3, col: 0xe2b260, mark: 'rosettes', c2: 0x221a12, c3: 0xc89640, hw: 6, tailLen: 14, tailTip: 0x221a12 }),
  snowLeopard: () => cat({ w: 8, h: 8, len: 19, legH: 9, legW: 3, col: 0xdedad2, mark: 'rosettes', c2: 0x4a4a46, c3: 0xc8c4bc, hw: 6, eye: 0x6a9ab8, tailW: 3, tailLen: 15, tailTip: 0x4a4a46 }),
  cheetah: () => cat({ w: 6, h: 7, len: 19, legH: 13, legW: 2, col: 0xe2bc6c, mark: 'spots', c2: 0x1a1a18, hw: 5, hh: 5, hd: 4, tailLen: 13, tailTip: 0xf0e6d2,
    extra: (hy, hz) => [C('head', [-1.5, hy, hz + 4], [1, 3, 0.4], 0x1a1a18), C('head', [0.5, hy, hz + 4], [1, 3, 0.4], 0x1a1a18)] }),
  lynx: () => cat({ w: 7, h: 7, len: 14, legH: 9, legW: 3, col: 0xb49470, mark: 'spots', c2: 0x6a5038, hw: 6, earH: 3, earTip: 0x1a1a1a, tailLen: 3, tailTip: 0x1a1a1a,
    extra: (hy, hz) => [C('head', [-4, hy - 1, hz + 1], [1, 4, 3], 0xe8dcc8), C('head', [3, hy - 1, hz + 1], [1, 4, 3], 0xe8dcc8)] }),

  // ----- dogs and their kin -----
  wolf: () => dog({ w: 6, h: 6, len: 12, legH: 8, col: 0xc0b8ae, back: 0x8a8278, belly: 0xe2ddd4, ruff: 0xccc4ba, muzzle: 0xd8d2c8, tailLen: 8, scale: 1.3 }),
  hyena: () => dog({ w: 6, h: 6, len: 12, legH: 7, frontLegH: 10, col: 0xc0a47a, mark: 'spots', c2: 0x3a3026, ruff: 0xb8986e, muzzle: 0x3a3026, earH: 3, tailLen: 5, tailC: 0x3a3026, scale: 1.3 }),
  jackal: () => dog({ w: 5, h: 5, len: 11, legH: 8, col: 0xcc9a52, back: 0x6a5a48, belly: 0xece0c8, muzzle: 0xd8b07a, earH: 4, tailLen: 7, tailTip: 0x2a2018, scale: 1.25 }),
  fox: () => quad({ body: [6, 6, 11], legH: 5, legW: 2, col: 0xe27a24, belly: 0xf4ece0, n: 0.08, sock: 0x2a2018, sockN: 2,
    head: [8, 6, 6], headY: 7, face: { ey: 2, ex: 2, eye: 0x1a1a1a, cheek: 0xf4ece0 }, snout: [4, 2, 3, 0xf4ece0], snoutY: 0, snoutFace: { nose: 0x1a1a1a, ny: 0, nw: 2 },
    ears: [2, 2, 1, 0xe27a24], earTip: 0x2a2018, tail: [4, 4, 9, 0xe27a24], tailY: 9, tailTip: 0xf4ece0, tipN: 3, scale: 1.15 }),
  coati: () => quad({ body: [5, 5, 11], legH: 4, legW: 2, col: 0x8a6a4a, belly: 0xd8c8a8, n: 0.1, sock: 0x2a1e16, head: [5, 4, 4], headY: 6,
    face: { ey: 1, ex: 1, eye: 0x1a1a1a, patch: 0xe8dcc8 }, snout: [2, 2, 4, 0x6a4a32], snoutY: 0, snoutFace: { nose: 0x1a1a1a, ny: 0, nw: 2 },
    ears: [1, 1, 1, 0x8a6a4a], tail: [2, 2, 12, 0x8a6a4a], tailY: 9, tailMark: 'rings', tailC2: 0x2a1e16, scale: 1.2 }),
  redPanda: () => quad({ body: [6, 6, 11], legH: 4, legW: 2, col: 0xc0502a, belly: 0x1e1410, legC: 0x1e1410, n: 0.08, head: [7, 6, 5], headY: 7,
    face: { ey: 2, ex: 1.5, eye: 0x1a1a1a, cheek: 0xf2ece0 }, snout: [3, 2, 2, 0xf2ece0], snoutY: 0, snoutFace: { nose: 0x1a1a1a, ny: 0, nw: 1 },
    ears: [2, 2, 1, 0xf2ece0], tail: [3, 3, 10, 0xc0502a], tailY: 9, tailMark: 'rings', tailC2: 0xe8b890, scale: 1.2 }),
  armadillo: () => quad({ body: [7, 6, 11], legH: 3, legW: 2, col: 0x9a7a6a, mark: 'band', c2: 0x7a5a4e, belly: 0xd8b8a8, n: 0.06,
    head: [4, 4, 5], headY: 3, headC: 0xc8a090, face: { ey: 1, ex: 0.5, eye: 0x1a1a1a, nose: 0x6a4a40, ny: 3 }, ears: [2, 3, 1, 0xc8a090], earIn: -0.5,
    tail: [2, 2, 6, 0x9a7a6a], tailY: 5, tailMark: 'rings', tailC2: 0x7a5a4e, scale: 1.25 }),
  pangolin: () => quad({ body: [7, 6, 12], legH: 3, legW: 2, col: 0x8a6a42, mark: 'band', c2: 0x6a4e2e, belly: 0xc8a888, n: 0.08,
    head: [4, 4, 5], headY: 3, headC: 0xa88660, face: { ey: 1, ex: 0.5, eye: 0x1a1a1a }, snout: [2, 2, 3, 0xa88660], snoutY: 0, snoutFace: { nose: 0x3a2a1e, ny: 0, nw: 2 },
    tail: [5, 4, 12, 0x8a6a42], tailY: 5, tailMark: 'band', tailC2: 0x6a4e2e, scale: 1.25 }),

  // ----- bears -----
  bear: () => quad({ body: [14, 13, 22], legH: 10, legW: 6, col: 0x6a4428, n: 0.12, head: [8, 8, 7], headY: 17, face: { ey: 2, ex: 2, eye: 0x1a1a1a },
    snout: [5, 3, 3, 0x9a6a44], snoutY: 0, snoutFace: { nose: 0x1a1a1a, ny: 0, nw: 2 }, ears: [2, 2, 1, 0x5a3820], tail: [3, 3, 2], tailY: 20 }),
  panda: () => quad({ body: [15, 13, 22], legH: 9, legW: 6, col: 0xf2f0ea, legC: 0x1e1e1e, n: 0.06,
    extra: (hy, hz, hw, hh, hd, top, by) => [C('body', [-7.6, by + 4, 6], [15.2, 9.2, 5], 0x1e1e1e)],
    head: [11, 9, 8], headY: 16, face: { ey: 3, ex: 2, eye: 0x101010, patch: 0x1e1e1e, white: true, whiteC: 0x1e1e1e },
    snout: [5, 3, 2, 0xf2f0ea], snoutY: 0, snoutFace: { nose: 0x1e1e1e, ny: 0, nw: 3 }, ears: [3, 3, 1, 0x1e1e1e], tail: [3, 3, 2], tailY: 18 }),

  // ----- climbers -----
  monkey: () => quad({ body: [6, 6, 10], legH: 7, legW: 2, frontLegH: 9, col: 0x9a8668, belly: 0xc8b898, n: 0.1, head: [6, 6, 5], headY: 15,
    faceC: 0xe2a898, face: { ey: 2, ex: 1, eye: 0x2a1a10, nose: 0xc87868, nw: 2, ny: 4 }, ears: [1, 2, 2, 0xe2a898, 'side'],
    tail: [1, 1, 10, 0x8a7658], tailY: 15, scale: 1.1 }),
  gibbon: () => {
    // Upright on two short legs, with long arms that reach the ground.
    const col = 0x2a2420, face = 0xe8dcc8;
    const cubes = [
      C('body', [-3, 6, -2.5], [6, 9, 5], col, { n: 0.12 }),
      C('leg0', [-2.5, 0, -1], [2, 7, 2], col), C('leg1', [0.5, 0, -1], [2, 7, 2], col),
      C('leg2', [-5, 3, -1], [2, 12, 2], col), C('leg3', [3, 3, -1], [2, 12, 2], col),
      C('head', [-3, 15, -2.5], [6, 6, 5], col, { face: { ey: 2, ex: 1, eye: 0x1a1a1a }, frontC: face }),
    ];
    return { cubes, pivots: { head: [0, 15, 0], leg2: [-4, 14, 0], leg3: [4, 14, 0] }, legH: 7, scale: 1.3 };
  },

  // ----- reptiles -----
  iguana: () => quad({ body: [5, 4, 11], legH: 2, legW: 2, legInset: -1.5, col: 0x5aa04a, mark: 'band', c2: 0x3a7a32, belly: 0xb8d07a, n: 0.1,
    extra: (hy, hz, hw, hh, hd, top) => [C('body', [-0.5, top, -4], [1, 2, 9], 0x3a7a32), C('head', [-0.5, hy - 2, hz + 1], [1, 2, 3], 0xe0c050)],
    head: [4, 3, 5], headY: 3, headIn: 0, face: { ey: 0, ex: 1, eye: 0xd8a020 }, tail: [2, 2, 14, 0x5aa04a], tailY: 4, tailMark: 'band', tailC2: 0x3a7a32, scale: 1.3 }),
  cobra: () => {
    const col = 0x6a5a3a, c2 = 0x4a3e26, belly = 0xd8c8a0;
    const cubes = [
      C('body', [-1.5, 0, -10], [3, 3, 14], col, { mark: 'band', c2, belly }),
      C('body', [-1.5, 0, -14], [3, 2, 4], col),
      C('head', [-1.5, 0, -1], [3, 9, 3], col, { belly, n: 0.08 }),
      C('head', [-3.5, 5, -0.5], [7, 6, 1], col, { mark: 'band', c2 }),
      C('head', [-2, 9, -1], [4, 3, 5], col, { face: { ey: 0, ex: 1, eye: 0x1a1a1a, white: false } }),
      C('tail', [-1, 0, -3], [2, 2, 4], col),
    ];
    return { cubes, pivots: { head: [0, 0, 2], tail: [0, 1, -14] }, legH: 0, scale: 1.2 };
  },
  scorpion: () => {
    const col = 0x3a2e26, c2 = 0x2a201a;
    const cubes = [C('body', [-3, 1, -4], [6, 2, 8], col, { mark: 'band', c2 })];
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz], i) => cubes.push(C('leg' + i, [sx * 3.5 - 1, 0, sz * 2 - 0.5], [2, 2, 1], col)));
    cubes.push(C('head', [-2, 1, 4], [4, 2, 2], col, { face: { ey: 0, ex: 0.5, eye: 0x101010, white: false } }));
    cubes.push(C('head', [-5, 1, 5], [2, 2, 4], col), C('head', [3, 1, 5], [2, 2, 4], col), C('head', [-5.5, 1, 9], [3, 2, 2], c2), C('head', [2.5, 1, 9], [3, 2, 2], c2));
    cubes.push(C('tail', [-1, 2, -8], [2, 2, 4], col), C('tail', [-1, 4, -9], [2, 4, 2], col), C('tail', [-1, 7, -8], [2, 2, 3], col), C('tail', [-0.5, 7, -5], [1, 2, 2], 0xc8a020));
    return { cubes, pivots: { head: [0, 2, 4], tail: [0, 2, -4] }, legH: 2, scale: 1.3 };
  },
  turtle: () => {
    const shell = 0x3a6a3a, skin = 0x8ab07a;
    const cubes = [
      C('body', [-8, 2, -9], [16, 5, 18], shell, { mark: 'patches', c2: 0x2a5230, belly: 0xd8cc9a, n: 0.08 }),
      C('body', [-6, 7, -6], [12, 1, 12], 0x4a7a44),
      C('head', [-3, 2, 8], [6, 4, 5], skin, { face: { ey: 1, ex: 1.5, eye: 0x101010 } }),
      C('leg0', [-11, 2, -7], [5, 1, 3], skin), C('leg1', [6, 2, -7], [5, 1, 3], skin),
      C('leg2', [-14, 2, 3], [8, 1, 4], skin), C('leg3', [6, 2, 3], [8, 1, 4], skin),
      C('tail', [-1, 2, -11], [2, 2, 3], skin),
    ];
    return { cubes, pivots: { head: [0, 4, 8], tail: [0, 3, -9], leg0: [-6, 3, -5.5], leg1: [6, 3, -5.5], leg2: [-6, 3, 5], leg3: [6, 3, 5] }, legH: 3, scale: 1 };
  },

  // ----- birds -----
  parrot: () => bird({ body: [4, 6, 5], legH: 2, col: 0xd8282a, legC: 0x3a3a3a, head: [3, 3, 3], headLow: -1, eyeY: 1, beak: [1, 2, 2, 0xf2c230], beakY: 0, beakTip: 0x2a2a2a,
    crest: [2, 0xf2c230], wing: [1, 5, 4], wingC: 0x2a5fc8, wingTip: 0xf2c230, tail: [2, 1, 6, 0x2a5fc8], tailDrop: 4, scale: 1.1 }),
  toucan: () => bird({ body: [4, 6, 5], legH: 2, col: 0x1a1a1a, belly: 0xf2e8c0, legC: 0x3a6ab8, head: [3, 3, 3], headLow: -1, eyeY: 1, beak: [2, 2, 5, 0xf29a20], beakY: 0, beakTip: 0xd82a20,
    wing: [1, 5, 4], tail: [2, 1, 5, 0x1a1a1a], tailDrop: 4, scale: 1.2 }),
  peacock: () => bird({ body: [6, 6, 9], legH: 6, col: 0x2a5ab8, legC: 0x8a8070, neck: [3, 6, 3], head: [3, 3, 4], eyeY: 1, beak: [1, 1, 2, 0x8a8070],
    crest: [3, 0x2a5ab8], wing: [1, 5, 7], wingC: 0x8a6a42, tail: [8, 2, 14, 0x2a8a5a], tailMark: 'spots', tailC2: 0x2a3ab8, tailDrop: 2, scale: 1.1 }),
  ostrich: () => bird({ body: [12, 10, 14], legH: 16, legW: 2, col: 0x1e1c1a, legC: 0xd8a8a0, neck: [2, 16, 2], neckC: 0xd8b0a8, head: [3, 3, 4], headC: 0xd8b0a8, eyeY: 1,
    beak: [2, 1, 2, 0x8a7a68], wing: [1, 6, 10], wingC: 0x1e1c1a, wingTip: 0xf2ece0, tail: [6, 4, 3, 0xf2ece0], tailDrop: -2 }),
  flamingo: () => bird({ body: [6, 6, 9], legH: 14, col: 0xf29ab0, legC: 0xe07890, neck: [2, 12, 2], head: [3, 3, 4], eyeY: 1, beak: [2, 2, 3, 0xf2e2d8], beakY: -1, beakTip: 0x1a1a1a,
    wing: [1, 5, 7], wingTip: 0x1a1a1a, tail: [4, 2, 2] }),
  ibis: () => bird({ body: [6, 6, 9], legH: 9, col: 0xf2f0ea, legC: 0x2a2a2a, neck: [2, 6, 2], neckC: 0x1a1a1a, head: [3, 3, 3], headC: 0x1a1a1a, eyeY: 1, beak: [1, 1, 6, 0x1a1a1a], beakY: 0,
    wing: [1, 5, 7], wingTip: 0x1a1a1a, tail: [4, 3, 3, 0x2a2a2a] }),
  crane: () => bird({ body: [7, 7, 10], legH: 14, col: 0xb8bcc0, legC: 0x2a2a2a, neck: [2, 13, 2], neckC: 0xf2f0ea, head: [3, 3, 4], headC: 0x1a1a1a, eyeY: 1, beak: [1, 1, 4, 0x6a6a5a],
    crest: [1, 0xd82820], wing: [1, 6, 8], wingTip: 0x1a1a1a, tail: [5, 3, 3, 0x2a2a2a] }),
  pelican: () => bird({ body: [8, 8, 12], legH: 6, col: 0xf2f0ea, legC: 0xe8a838, feet: true, neck: [3, 7, 3], head: [4, 4, 5], eyeY: 1, beak: [3, 1, 10, 0xe8c838], beakY: 1, pouch: [2, 0xe89838],
    wing: [1, 6, 10], wingTip: 0x2a2a2a, tail: [5, 2, 3] }),
};
// (Ducks' and chickens' young, foals and lambs are the same models made smaller by the game.)

// ---------- kinds within a kind (December 13) ----------
// Many animals come in more than one sort: a parrot may be a scarlet macaw, a military macaw, a hyacinth macaw or a
// sulphur-crested cockatoo; a wolf grey, white or black; a jaguar spotted or black. Each sort has its own name and
// model, and lives where it really lives (`lands`, as in animals.js; none: anywhere the animal lives). `w` is how
// common it is. A herd mostly keeps to one sort; young take after their parents; the sort is kept in the save (`vr`).
const parrot = (o) => () => bird({ body: [4, 6, 5], legH: 2, legC: 0x3a3a3a, head: [3, 3, 3], headLow: -1, eyeY: 1, beakY: 0, wing: [1, 5, 4], tailDrop: 4, scale: 1.1, ...o });
const AM = ['america'], AS = ['seasia', 'india', 'china'];
export const VARIANTS = {
  parrot: {
    scarlet: { name: 'scarlet macaw', lands: AM, w: 3, model: parrot({ col: 0xd8282a, beak: [1, 2, 2, 0xf2ece0], beakTip: 0x2a2a2a, wingC: 0xf2c230, wingTip: 0x2a5fc8, tail: [2, 1, 7, 0xd8282a] }),
      fact: 'Scarlet macaws live in the rainforests of Mexico and Central America. The Maya kept them, and their red feathers were worth a fortune.' },
    military: { name: 'military macaw', lands: AM, w: 2, model: parrot({ col: 0x4a9a3a, headC: 0x5aaa44, crest: [1, 0xd82a2a], beak: [1, 2, 2, 0x2a2a2a], wingC: 0x4a9a3a, wingTip: 0x2a5fc8, tail: [2, 1, 7, 0xa8402a] }),
      fact: 'The military macaw is green like an old soldier\'s uniform, with a red patch on its forehead. It lives in the dry forests of Mexico.' },
    hyacinth: { name: 'hyacinth macaw', lands: AM, w: 1, model: parrot({ col: 0x2a3a9a, beak: [1, 2, 2, 0x1a1a1a], beakTip: 0xf2c230, wingC: 0x2a3a9a, wingTip: 0x1a2470, tail: [2, 1, 8, 0x22307e], scale: 1.3 }),
      fact: 'The hyacinth macaw is the biggest parrot in the world, deep blue with a yellow ring round each eye. Its beak can crack a coconut.' },
    blueGold: { name: 'blue-and-gold macaw', lands: AM, w: 2, model: parrot({ col: 0x2a6ad8, belly: 0xf2c230, beak: [1, 2, 2, 0x1a1a1a], wingC: 0x2a6ad8, wingTip: 0x1e4aa8, tail: [2, 1, 7, 0x2a6ad8] }),
      fact: 'Blue-and-gold macaws fly in pairs and stay together for life. They eat clay from river banks to settle their stomachs.' },
    greenWinged: { name: 'green-winged macaw', lands: AM, w: 1, model: parrot({ col: 0xb8202a, beak: [1, 2, 2, 0xf2ece0], beakTip: 0x2a2a2a, wingC: 0x3a9a5a, wingTip: 0x2a5fc8, tail: [2, 1, 7, 0xb8202a], scale: 1.2 }),
      fact: 'The green-winged macaw looks like a scarlet macaw, but its wings have a green band instead of a yellow one.' },
    cockatoo: { name: 'sulphur-crested cockatoo', lands: AS, w: 2, model: parrot({ col: 0xf4f2ea, crest: [4, 0xf2d040], beak: [1, 2, 2, 0x2a2a2a], wingC: 0xf0eee4, wingTip: 0xf2e8a0, tail: [2, 1, 5, 0xf4f2ea] }),
      fact: 'The sulphur-crested cockatoo raises its yellow crest when it is excited. Cockatoos can live for more than 80 years.' },
    roseRinged: { name: 'rose-ringed parakeet', lands: AS, w: 2, model: parrot({ col: 0x6ac84a, beak: [1, 2, 2, 0xc82a2a], wingC: 0x5ab83a, wingTip: 0x3a8a2a, tail: [1, 1, 10, 0x5ab83a], scale: 0.85 }),
      fact: 'Rose-ringed parakeets came to Rome from India. Rich Romans taught them to say "Hail, Caesar!"' },
    eclectus: { name: 'eclectus parrot', lands: ['seasia'], w: 1, model: parrot({ col: 0xc8202a, belly: 0x5a2a9a, beak: [1, 2, 2, 0x1a1a1a], wingC: 0xb81a24, wingTip: 0x3a3ab8, tail: [2, 1, 5, 0xc8202a] }),
      fact: 'Eclectus parrots are strange: the males are bright green and the females red and purple, so for years people thought they were two different birds.' },
    lorikeet: { name: 'rainbow lorikeet', lands: ['seasia'], w: 1, model: parrot({ col: 0x3a9a3a, belly: 0xf27a20, headC: 0x2a3ab8, beak: [1, 2, 2, 0xe82a20], wingC: 0x3a9a3a, wingTip: 0x2a7a2a, tail: [2, 1, 6, 0x3a9a3a], scale: 0.85 }),
      fact: 'The rainbow lorikeet has a brush on the end of its tongue for lapping up nectar from flowers.' },
    africanGrey: { name: 'African grey parrot', lands: ['africa', 'egypt'], w: 1, model: parrot({ col: 0x9a9a9a, headC: 0xa8a8a8, beak: [1, 2, 2, 0x1a1a1a], wingC: 0x8a8a8a, wingTip: 0x6a6a6a, tail: [2, 1, 5, 0xc82a2a] }),
      fact: 'African grey parrots are among the cleverest birds there are. Some learn hundreds of words.' },
  },
  toucan: {
    toco: { name: 'toco toucan', w: 2, model: MODELS.toucan },
    keelBilled: { name: 'keel-billed toucan', w: 2, model: () => bird({ body: [4, 6, 5], legH: 2, col: 0x1a1a1a, belly: 0xf2d040, legC: 0x3a6ab8, head: [3, 3, 3], headLow: -1, eyeY: 1, beak: [2, 2, 5, 0x6ac84a], beakY: 0, beakTip: 0xf27a20, wing: [1, 5, 4], tail: [2, 1, 5, 0x1a1a1a], tailDrop: 4, scale: 1.15 }),
      fact: 'The keel-billed toucan\'s beak is green, blue, orange and red, like a rainbow. It is light, because it is mostly hollow.' },
  },
  wolf: {
    grey: { name: 'grey wolf', w: 4, model: MODELS.wolf },
    white: { name: 'white wolf', lands: ['china', 'steppe'], w: 1, model: () => dog({ w: 6, h: 6, len: 12, legH: 8, col: 0xf0eee8, back: 0xdcd8d0, belly: 0xf8f6f2, ruff: 0xf4f2ec, muzzle: 0xf0ece4, tailLen: 8, scale: 1.3 }),
      fact: 'Wolves in snowy country can be almost white all over, so they are hard to see in winter.' },
    black: { name: 'black wolf', w: 1, model: () => dog({ w: 6, h: 6, len: 12, legH: 8, col: 0x2e2c2a, back: 0x1e1c1a, belly: 0x4a4644, ruff: 0x34322e, muzzle: 0x3a3634, tailLen: 8, scale: 1.3 }),
      fact: 'A few wolves are born black. A black wolf can be the leader of a grey pack.' },
    red: { name: 'red wolf', lands: ['india', 'persia', 'mesopotamia', 'levant', 'egypt'], w: 2, model: () => dog({ w: 6, h: 6, len: 12, legH: 8, col: 0xc89a62, back: 0x8a6a48, belly: 0xece0c8, ruff: 0xd0a470, muzzle: 0xe0c49a, tailLen: 8, scale: 1.25 }),
      fact: 'The wolves of the warm lands, from Arabia to India, are smaller and sandier than wolves of the north.' },
  },
  fox: {
    red: { name: 'red fox', w: 4, model: MODELS.fox },
    fennec: { name: 'fennec fox', lands: ['egypt', 'africa'], w: 3, model: () => quad({ body: [5, 5, 9], legH: 4, legW: 2, col: 0xead2a0, belly: 0xf8f0e0, n: 0.06,
      head: [6, 5, 5], headY: 6, face: { ey: 2, ex: 1, eye: 0x1a1a1a, cheek: 0xf8f0e0 }, snout: [3, 2, 2, 0xf8f0e0], snoutY: 0, snoutFace: { nose: 0x1a1a1a, ny: 0, nw: 2 },
      ears: [2, 5, 1, 0xead2a0], earTip: 0xe8b8a8, tail: [3, 3, 7, 0xead2a0], tailY: 7, tailTip: 0x2a2018, tipN: 2, scale: 1 }),
      fact: 'The fennec fox of the Sahara has huge ears. They let out heat, and it can hear beetles walking under the sand.' },
    corsac: { name: 'corsac fox', lands: ['steppe', 'china', 'persia'], w: 2, model: () => quad({ body: [6, 6, 11], legH: 5, legW: 2, col: 0xb8a890, belly: 0xf0ece0, n: 0.08,
      head: [8, 6, 6], headY: 7, face: { ey: 2, ex: 2, eye: 0x1a1a1a, cheek: 0xf0ece0 }, snout: [4, 2, 3, 0xf0ece0], snoutY: 0, snoutFace: { nose: 0x1a1a1a, ny: 0, nw: 2 },
      ears: [2, 3, 1, 0xb8a890], tail: [4, 4, 9, 0xa89878], tailY: 9, tailTip: 0x2a2018, tipN: 2, scale: 1.1 }),
      fact: 'The corsac fox of the steppes is grey, to match the dry grass. It lives in burrows dug by other animals.' },
  },
  jaguar: {
    spotted: { name: 'jaguar', w: 5, model: MODELS.jaguar },
    black: { name: 'black jaguar', w: 1, model: () => cat({ w: 8, h: 8, len: 19, legH: 9, legW: 3, col: 0x24221e, mark: 'rosettes', c2: 0x121110, c3: 0x1a1816, hw: 7, eye: 0xd8b030, tailLen: 12, tailTip: 0x121110 }),
      fact: 'A black jaguar still has its spots: look closely in the sun and you can see them, black on black.' },
  },
  leopard: {
    spotted: { name: 'leopard', w: 5, model: MODELS.leopard },
    black: { name: 'black panther', lands: ['india', 'seasia'], w: 2, model: () => cat({ w: 8, h: 8, len: 19, legH: 10, legW: 3, col: 0x22201e, mark: 'rosettes', c2: 0x121110, c3: 0x1a1816, hw: 6, eye: 0xd8b030, tailLen: 14, tailTip: 0x121110 }),
      fact: 'A black panther is a leopard (or a jaguar) born black. They are most common in the thick, dark forests of Asia.' },
  },
  tiger: {
    orange: { name: 'tiger', w: 8, model: MODELS.tiger },
    white: { name: 'white tiger', lands: ['india'], w: 1, model: () => cat({ w: 9, h: 9, len: 22, legH: 10, legW: 4, col: 0xf2eee6, mark: 'stripes', c2: 0x2a2622, hw: 7, eye: 0x6a9ab8, tailLen: 14, tailTip: 0x2a2622, earC: 0x2a2622, legMark: true }),
      fact: 'White tigers are Bengal tigers born with pale fur and blue eyes. Only about one in ten thousand is white.' },
  },
};
// ---------- fifty more (December 22, test 41) ----------
/// A snake: a body in an S, a head, a tail (a rattle, for a rattlesnake).
function snake(q) {
  const w = q.w || 3, L = q.len || 24, col = q.col, o = { mark: q.mark || 'band', c2: q.c2, belly: q.belly, n: 0.1 };
  const [hw, hh, hd] = q.head || [4, 2, 4];
  const cubes = [
    C('body', [-w / 2, 0, -L * 0.45], [w, w, L * 0.45], col, o),
    C('body', [-w * 1.5, 0, -L * 0.45 - w], [w * 2, w, w], col, o),
    C('body', [-w * 1.5, 0, -L * 0.85], [w, w, L * 0.4 - w], col, o),
    C('head', [-hw / 2, 0, 0], [hw, hh, hd], q.headC ?? col, { face: { ey: 0, ex: Math.max(0.5, hw / 2 - 1.5), eye: q.eye ?? 0x1a1a1a, white: false }, mark: o.mark, c2: o.c2 }),
    C('tail', [-w * 1.5 + 0.5, 0, -L * 0.85 - (q.tailLen || 6)], [w - 1, w - 1, q.tailLen || 6], col, { mark: o.mark, c2: o.c2, tip: q.tip, tipN: q.tipN || 2 }),
  ];
  return { cubes, pivots: { head: [0, 1, 0.5], tail: [-w, 1, -L * 0.85] }, legH: 0, scale: q.scale };
}
/// An ape: upright, short legs, long arms that reach the ground.
function ape(q) {
  const col = q.col, [bw, bh, bd] = q.body, lh = q.legH, ah = q.armH;
  const cubes = [
    C('body', [-bw / 2, lh - 1, -bd / 2], [bw, bh, bd], col, { n: q.n ?? 0.2, belly: q.belly }),
    C('leg0', [-bw / 2 + 0.5, 0, -1.5], [3, lh + 1, 3], q.legC ?? col), C('leg1', [bw / 2 - 3.5, 0, -1.5], [3, lh + 1, 3], q.legC ?? col),
    C('leg2', [-bw / 2 - 3, lh + bh - 1 - ah, -1.5], [3, ah, 3], col, { n: 0.2 }), C('leg3', [bw / 2, lh + bh - 1 - ah, -1.5], [3, ah, 3], col, { n: 0.2 }),
  ];
  const [hw, hh, hd] = q.head, hy = lh + bh - 1;
  cubes.push(C('head', [-hw / 2, hy, -hd / 2], [hw, hh, hd], col, { face: q.face, frontC: q.faceC, n: 0.16 }));
  if (q.extra) for (const e of q.extra(hy, hd / 2)) cubes.push(e);
  return { cubes, pivots: { head: [0, hy, 0], leg2: [-bw / 2 - 1.5, hy, 0], leg3: [bw / 2 + 1.5, hy, 0] }, legH: lh, scale: q.scale };
}
const quills = (n, w, len, top, rnd = (i) => ((i * 7919) % 13) / 13) => {
  const out = [];
  for (let i = 0; i < n; i++) out.push(C('body', [-w / 2 + rnd(i) * w, top - 1, -len / 2 + (i / n) * len], [0.7, 3 + rnd(i + 3) * 5, 0.7], i % 3 ? 0x2a2420 : 0xf2ece0, { tip: 0xf2ece0, tipN: 1, n: 0.05 }));
  return out;
};
Object.assign(MODELS, {
  // ----- the Maya lands -----
  howlerMonkey: () => quad({ body: [6, 6, 10], legH: 7, legW: 2, frontLegH: 8, col: 0x2a1e18, n: 0.14, head: [6, 6, 5], headY: 13, faceC: 0x3a2e28,
    face: { ey: 2, ex: 1, eye: 0x6a4010, nose: 0x1a1410, nw: 2, ny: 4 }, extra: (hy, hz) => [C('head', [-2, hy - 2, hz + 1], [4, 3, 3], 0x2a1e18, { n: 0.2 })],
    tail: [1, 1, 12, 0x2a1e18], tailY: 14, scale: 1.1 }),
  spiderMonkey: () => quad({ body: [5, 6, 9], legH: 9, legW: 2, frontLegH: 11, col: 0x5a4030, back: 0x2a1e18, n: 0.12, head: [5, 5, 4], headY: 16, faceC: 0xd8b898,
    face: { ey: 2, ex: 1, eye: 0x2a1a10, nose: 0x8a6a58, nw: 2, ny: 4 }, ears: [1, 1, 1, 0x5a4030, 'side'], tail: [1, 1, 17, 0x3a2a20], tailY: 15, scale: 1.1 }),
  ocelot: () => cat({ w: 6, h: 6, len: 14, legH: 7, legW: 2, col: 0xd8b070, mark: 'rosettes', c2: 0x1e1812, c3: 0xb8823a, hw: 5, hh: 5, hd: 4, tailLen: 8, tailTip: 0x1e1812, legMark: true }),
  puma: () => cat({ w: 8, h: 8, len: 20, legH: 10, legW: 3, col: 0xb88a58, belly: 0xe8dcc8, hw: 6, hh: 6, hd: 5, tailLen: 15, tailTip: 0x2a1e14, tipN: 3, muzzle: 0xece4d8, eye: 0xc89a30 }),
  peccary: () => quad({ body: [8, 8, 13], legH: 5, legW: 2, col: 0x4a4440, back: 0x2a2624, n: 0.18,
    extra: (hy, hz, hw, hh, hd, top, by) => [C('body', [-4.5, by + 2, 3.5], [9, 6.5, 1.5], 0xd8d0c0), C('body', [-0.5, top, -5], [1, 2, 10], 0x1a1816)],
    head: [7, 7, 6], headY: 5, face: { ey: 2, ex: 2, eye: 0x1a1a1a }, snout: [4, 3, 2, 0x3a3430], snoutY: 0, snoutFace: { nostrils: 0x1a1210, ny: 1 },
    ears: [2, 2, 1, 0x3a3430], tail: [1, 2, 1], tailY: 11 }),
  tamandua: () => quad({ body: [6, 6, 12], legH: 4, legW: 2, col: 0xe2c890, legC: 0x1e1a16, n: 0.1,
    extra: (hy, hz, hw, hh, hd, top, by) => [C('body', [-3.3, by + 0.5, -3], [6.6, 5.8, 7], 0x1e1a16)],
    head: [3, 3, 4], headY: 6, face: { ey: 1, ex: 0.5, eye: 0x1a1a1a }, snout: [2, 2, 5, 0xd8c090], snoutY: 0, snoutFace: { nose: 0x1a1a1a, ny: 0, nw: 2 },
    ears: [1, 1, 1, 0xe2c890], tail: [2, 2, 10, 0xd8c090], tailY: 8, tailTip: 0x3a3028 }),
  opossum: () => quad({ body: [5, 5, 9], legH: 3, legW: 2, col: 0x9a9690, back: 0x5a5650, n: 0.2, legC: 0x2a2a2a,
    head: [4, 4, 4], headY: 4, headC: 0xf2eee6, face: { ey: 2, ex: 1, eye: 0x101010 }, snout: [2, 2, 3, 0xf2e6e0], snoutY: 0, snoutFace: { nose: 0xe89a9a, ny: 0, nw: 2 },
    ears: [1, 2, 1, 0x2a2a2a], tail: [1, 1, 9, 0xe8c8c0], tailY: 6 }),
  skunk: () => quad({ body: [4, 4, 8], legH: 2, legW: 2, col: 0x1a1a1a, mark: 'stripes', c2: 0xf2f0ea, n: 0.06,
    extra: (hy, hz, hw, hh) => [C('head', [-0.5, hy + hh - 2, hz + 4], [1, 1, 0.3], 0xf2f0ea)],
    head: [4, 4, 4], headY: 3, face: { ey: 1, ex: 1, eye: 0x101010 }, snout: [2, 2, 2, 0x1a1a1a], snoutY: 0, snoutFace: { nose: 0x3a3a3a, ny: 0, nw: 1 },
    ears: [1, 1, 1, 0x1a1a1a], tail: [4, 4, 6, 0x1a1a1a], tailY: 6, tailTip: 0xf2f0ea, tipN: 2 }),
  agouti: () => quad({ body: [5, 6, 9], legH: 5, frontLegH: 4, legW: 2, col: 0xb07a3a, back: 0x7a5228, belly: 0xd8b078, n: 0.14,
    head: [4, 4, 5], headY: 6, face: { ey: 1, ex: 1, eye: 0x101010, nose: 0x3a2418, nw: 2, ny: 3 }, ears: [1, 1, 1, 0x7a5228] }),
  boa: () => snake({ len: 32, w: 3, col: 0x9a8a62, c2: 0x5a3a22, belly: 0xe8dcb8, mark: 'patches', head: [3, 2, 4], headC: 0x8a7a52, scale: 1 }),
  rattlesnake: () => snake({ len: 20, w: 2.5, col: 0xb8a070, c2: 0x5a4a30, belly: 0xe8dcb8, mark: 'band', head: [4, 2, 3], tip: 0xe0d0a8, tipN: 3 }),
  quetzal: () => bird({ body: [3, 5, 4], legH: 1, col: 0x1aa87a, belly: 0xd82a2a, legC: 0x3a3a3a, head: [3, 3, 3], headLow: -1, eyeY: 1, beak: [1, 1, 1, 0xe8c030],
    crest: [2, 0x1aa87a], wing: [1, 4, 4], wingC: 0x1a9a6a, wingTip: 0x1a5a4a, tail: [1, 1, 16, 0x22b884], tailDrop: 3, scale: 1 }),
  harpyEagle: () => bird({ body: [7, 9, 7], legH: 3, legW: 2, col: 0x5a5a5a, belly: 0xf2f0ea, legC: 0xe8c838, head: [5, 5, 5], headC: 0x9a9a9a, crest: [3, 0x2a2a2a], eyeY: 2,
    beak: [2, 2, 2, 0x2a2a2a], wing: [1, 7, 7], wingC: 0x3a3a3a, tail: [4, 1, 6, 0x4a4a4a], tailDrop: 6 }),
  turkey: () => bird({ body: [7, 7, 10], legH: 6, col: 0x2a6a7a, back: 0x3a8a8a, legC: 0xd86a8a, neck: [2, 4, 2], neckC: 0x3a6ad8, head: [3, 3, 3], headC: 0x3a6ad8, wattle: 0xe87a2a,
    beak: [1, 1, 2, 0xe8c880], wing: [1, 5, 8], wingC: 0x2a5a6a, wingTip: 0xc87a2a, tail: [6, 4, 4, 0x3a6a8a], tailMark: 'spots', tailC2: 0x2a6ad8, tailDrop: -2 }),
  kingVulture: () => bird({ body: [7, 7, 9], legH: 3, col: 0xf2ece0, legC: 0x8a8a8a, neck: [3, 3, 3], neckC: 0xd87a2a, head: [3, 3, 4], headC: 0xd84a2a, crest: [1, 0xe8c030],
    beak: [2, 2, 2, 0xe85a2a], beakTip: 0x1a1a1a, wing: [1, 6, 8], wingC: 0xe8e2d4, wingTip: 0x1a1a1a, tail: [5, 2, 3, 0x1a1a1a] }),
  // ----- Africa, Egypt and the Mediterranean -----
  giraffe: () => quad({ body: [12, 12, 20], legH: 26, legW: 3, col: 0xecc488, mark: 'patches', c2: 0x8a4a1e, n: 0.05, sock: 0xf2e8d8, sockN: 3,
    neck: [5, 30, 5], neckFwd: 3, neckC: 0xe0b070, mane: 0x6a3a1a, head: [5, 5, 8], headBack: 0, face: { ey: 2, ex: 1.5, eye: 0x101010, nostrils: 0x6a4a2a, ny: 3 },
    ears: [2, 1, 1, 0xecc488, 'side'], horns: [[-2, 0, 1, 1, 3, 1]], hornC: 0x5a3a1a, headMark: 'patches', tail: [1, 14, 1], tailHang: true, tailY: 36, tailTip: 0x1a1a1a, tipN: 4 }),
  zebra: () => quad({ body: [10, 10, 20], legH: 11, legW: 4, col: 0xf2f0ea, mark: 'stripes', c2: 0x1a1a1a, legMark: 'stripes', n: 0.04, neck: [6, 9, 7], neckFwd: 1, mane: 0x1a1a1a,
    head: [6, 6, 9], headBack: 0, headMark: 'stripes', face: { ey: 1, ex: 2, eye: 0x101010, nostrils: 0x3a3a3a, ny: 4 }, ears: [2, 3, 1, 0xf2f0ea], earZ: 0,
    extra: (hy, hz, hw, hh, hd) => [C('head', [-3.2, hy - 0.2, hz + hd - 3], [6.4, 3, 3.2], 0x2a2a2a)], tail: [2, 10, 2, 0xf2f0ea], tailHang: true, tailY: 21, tailTip: 0x1a1a1a, tipN: 4 }),
  baboon: () => quad({ body: [8, 7, 12], legH: 7, frontLegH: 9, legW: 2, col: 0xb8b0a0, n: 0.14, head: [6, 6, 5], headY: 13, faceC: 0xd88a7a,
    face: { ey: 2, ex: 1, eye: 0x6a4010 }, snout: [3, 3, 4, 0xd88a7a], snoutY: 0, snoutFace: { nostrils: 0x8a4a40, ny: 1 },
    extra: (hy, hz, hw, hh, hd, top, by) => [C('body', [-5, by + 1, 1], [10, 10, 6], 0xd0c8b8, { n: 0.2 })], tail: [1, 1, 10, 0xb8b0a0], tailY: 15 }),
  porcupine: () => quad({ body: [7, 6, 10], legH: 3, legW: 2, col: 0x2a2420, n: 0.2, extra: (hy, hz, hw, hh, hd, top) => quills(16, 6, 10, top),
    head: [4, 4, 4], headY: 3, face: { ey: 1, ex: 1, eye: 0x101010 }, snout: [2, 2, 2, 0x3a3028], snoutY: 0, snoutFace: { nose: 0x1a1a1a, ny: 0, nw: 2 }, tail: [2, 2, 2] }),
  honeyBadger: () => quad({ body: [6, 5, 11], legH: 3, legW: 2, col: 0x1a1a1a, n: 0.1,
    extra: (hy, hz, hw, hh, hd, top, by) => [C('body', [-3.2, top - 2, -5.6], [6.4, 2.2, 11.2], 0xd8d4cc, { n: 0.16 }), C('head', [-2.6, hy + hh - 1, hz - 0.1], [5.2, 1.2, 4.2], 0xd8d4cc)],
    head: [5, 4, 4], headY: 4, face: { ey: 1, ex: 1, eye: 0x101010 }, snout: [3, 2, 2, 0x1a1a1a], snoutY: 0, snoutFace: { nose: 0x3a3a3a, ny: 0, nw: 2 },
    ears: [1, 1, 1, 0x1a1a1a, 'side'], tail: [2, 2, 3, 0x1a1a1a], tailY: 7 }),
  onager: () => quad({ body: [9, 9, 19], legH: 11, legW: 3, col: 0xc8a478, belly: 0xf2ece0, n: 0.08, sock: 0xe8dcc8, sockN: 3, neck: [5, 8, 6], neckFwd: 1, mane: 0x4a3a2a,
    head: [5, 6, 9], face: { ey: 1, ex: 1.5, eye: 0x101010, nostrils: 0x3a2a1a, ny: 4 }, ears: [2, 4, 1, 0xc8a478], earZ: 0,
    extra: (hy, hz, hw, hh, hd, top) => [C('head', [-2.7, hy - 0.2, hz + hd - 3], [5.4, 3, 3.2], 0xf2ece0), C('body', [-0.7, top - 0.4, -9], [1.4, 0.8, 18], 0x5a4030)],
    tail: [1, 8, 1, 0xc8a478], tailHang: true, tailY: 19, tailTip: 0x3a2a1a, tipN: 3 }),
  oryx: () => quad({ body: [9, 9, 16], legH: 12, legW: 3, col: 0xf2f0ea, n: 0.05, sock: 0x4a3a2a, sockN: 6, neck: [4, 6, 4], neckFwd: 1, head: [5, 5, 8],
    face: { ey: 2, ex: 1.5, eye: 0x101010, nose: 0x2a2a2a, nw: 2, ny: 4 }, ears: [2, 1, 1, 0xf2f0ea, 'side'],
    extra: (hy, hz, hw, hh, hd) => [C('head', [-2.6, hy + 1, hz + hd - 0.5], [5.2, 1.5, 0.7], 0x3a3a3a), C('head', [-2.6, hy + 1.5, hz + 3], [5.2, 1, 3], 0x3a3a3a)],
    horns: [[-1.5, 0, -1, 1, 10, 1]], hornC: 0x2a2a2a, tail: [1, 6, 1, 0x3a3a3a], tailHang: true, tailY: 20 }),
  caracal: () => cat({ w: 6, h: 6, len: 14, legH: 9, legW: 2, col: 0xc89a62, belly: 0xf2e8d8, hw: 5, hh: 5, hd: 4, earH: 4, earC: 0x2a1e18, earTip: 0x1a1a1a, tailLen: 6, tailTip: 0x2a1e18,
    extra: (hy, hz) => [C('head', [-2.5, hy + 9, hz + 1], [1, 2, 1], 0x1a1a1a), C('head', [1.5, hy + 9, hz + 1], [1, 2, 1], 0x1a1a1a)] }),
  hedgehog: () => quad({ body: [5, 4, 6], legH: 1, legW: 1, col: 0x7a6a52, mark: 'spots', c2: 0xe8e0d0, n: 0.28, belly: 0xc8b8a0,
    head: [3, 3, 3], headY: 1, headC: 0xc8b8a0, face: { ey: 1, ex: 0.5, eye: 0x101010 }, snout: [2, 1, 2, 0xc8b8a0], snoutY: 0, snoutFace: { nose: 0x1a1a1a, ny: 0, nw: 1 } }),
  hare: () => quad({ body: [5, 6, 9], legH: 5, frontLegH: 4, legW: 2, col: 0xb08a5a, belly: 0xf2ece0, back: 0x8a6a42, n: 0.14, head: [4, 4, 5], headY: 8,
    face: { ey: 1, ex: 1, eye: 0xb8862a }, ears: [1, 6, 1, 0xb08a5a], earTip: 0x1a1a1a, tail: [2, 2, 1, 0xf2f0ea], tailY: 9 }),
  beaver: () => quad({ body: [7, 6, 12], legH: 2, legW: 2, col: 0x6a4428, n: 0.12, head: [5, 5, 5], headY: 3, face: { ey: 2, ex: 1.5, eye: 0x101010 },
    snout: [3, 2, 1, 0x4a3020], snoutY: 0, extra: (hy, hz, hw, hh, hd) => [C('head', [-1, hy - 0.5, hz + hd + 0.2], [2, 1.5, 0.5], 0xe8902a)],
    ears: [1, 1, 1, 0x4a3020, 'side'], tail: [5, 1, 7, 0x2a2a2a], tailY: 3 }),
  bison: () => quad({ body: [14, 13, 22], legH: 11, legW: 5, col: 0x5a3a22, n: 0.16, hump: [12, 5, 9], humpZ: 5,
    extra: (hy, hz, hw, hh, hd, top, by) => [C('body', [-7.5, by - 1, 4], [15, 15, 7], 0x3a2414, { n: 0.22 }), C('head', [-2, hy - 3, hz + 3], [4, 3, 3], 0x2a1a10)],
    head: [9, 8, 6], headY: 14, face: { ey: 2, ex: 2.5, eye: 0x101010 }, snout: [6, 3, 1, 0x2a1a10], snoutY: 0, ears: [1, 2, 2, 0x3a2414, 'side'],
    horns: [[0, -1, 2, 2, 2, 2], [1, 0, 2, 1, 3, 1]], hornC: 0x2a2a2a, tail: [2, 10, 1], tailHang: true, tailY: 22, tailTip: 0x1a1a1a, scale: 1.1 }),
  vulture: () => bird({ body: [6, 7, 8], legH: 3, col: 0xf2ece0, legC: 0xe8c8a0, head: [3, 3, 4], headC: 0xf2d040, crest: [2, 0xf2ece0], beak: [1, 1, 3, 0xe8c040], beakTip: 0x2a2a2a,
    wing: [1, 6, 7], wingTip: 0x1a1a1a, tail: [3, 1, 5, 0xf2ece0], tailDrop: 5 }),
  eagle: () => bird({ body: [6, 8, 7], legH: 3, legW: 2, col: 0x5a3a20, back: 0x4a2e18, legC: 0xe8c838, head: [4, 4, 4], headC: 0xc89a50, beak: [2, 2, 2, 0x3a3a3a], beakTip: 0xe8c838,
    wing: [1, 7, 7], wingC: 0x4a2e18, tail: [4, 1, 6, 0x3a2a18], tailDrop: 6 }),
  owl: () => {
    const c = 0x8a7458, pale = 0xe8dcc8;
    const cubes = [
      C('body', [-2.5, 2, -2], [5, 5, 4], c, { mark: 'spots', c2: pale, belly: pale }),
      C('leg0', [-1.5, 0, -0.5], [1, 3, 1], 0xd8ccb8), C('leg1', [0.5, 0, -0.5], [1, 3, 1], 0xd8ccb8),
      C('head', [-2.5, 7, -2], [5, 4, 4], c, { mark: 'spots', c2: pale, face: { ey: 1, ex: 0.5, eye: 0x101010, big: true, whiteC: 0xe8c020 } }),
      C('head', [-0.5, 7.5, 2], [1, 1, 1], 0xa8a080), C('head', [-2.5, 10, 2], [5, 0.6, 0.3], pale),
      C('wing0', [-3.5, 3, -1.5], [1, 4, 3.5], 0x7a6448, { tip: 0x5a4a34, tipN: 1 }), C('wing1', [2.5, 3, -1.5], [1, 4, 3.5], 0x7a6448, { tip: 0x5a4a34, tipN: 1 }),
      C('tail', [-1.5, 2, -3], [3, 2, 1.5], 0x7a6448),
    ];
    return { cubes, pivots: { head: [0, 7, 0], tail: [0, 3, -2] }, legH: 2, scale: 1 };
  },
  stork: () => bird({ body: [6, 6, 9], legH: 14, col: 0xf2f0ea, legC: 0xd8402a, neck: [2, 8, 2], head: [3, 3, 3], eyeY: 1, beak: [1, 1, 6, 0xd8402a],
    wing: [1, 5, 7], wingTip: 0x1a1a1a, tail: [4, 2, 2, 0xf2f0ea] }),
  tortoise: () => {
    const shell = 0xb89a5a, dark = 0x5a3a1a, skin = 0x9a8a62;
    const cubes = [
      C('body', [-5, 2, -6], [10, 6, 12], shell, { mark: 'patches', c2: dark, belly: 0xd8c890, n: 0.06 }),
      C('body', [-3.5, 8, -4], [7, 2, 8], 0xa88a4a, { mark: 'patches', c2: dark }),
      C('head', [-1.5, 2.5, 5], [3, 3, 4], skin, { face: { ey: 1, ex: 0.5, eye: 0x101010 } }),
      C('leg0', [-5.5, 0, -5], [2.5, 3, 2.5], skin), C('leg1', [3, 0, -5], [2.5, 3, 2.5], skin),
      C('leg2', [-5.5, 0, 2.5], [2.5, 3, 2.5], skin), C('leg3', [3, 0, 2.5], [2.5, 3, 2.5], skin),
      C('tail', [-0.5, 2, -7.5], [1, 1, 2], skin),
    ];
    return { cubes, pivots: { head: [0, 4, 5] , tail: [0, 3, -6] }, legH: 3, scale: 1 };
  },
  monitor: () => quad({ body: [6, 4, 14], legH: 2, legW: 2, legInset: -1.5, col: 0x3a3a2a, mark: 'band', c2: 0xc8b040, belly: 0xd8c890, n: 0.12,
    head: [4, 3, 6], headY: 2, headIn: 0, face: { ey: 0, ex: 1, eye: 0xd8a020 }, extra: (hy, hz, hw, hh, hd) => [C('head', [-0.5, hy + 0.5, hz + hd], [1, 0.4, 2], 0xd84a6a)],
    tail: [3, 3, 18, 0x3a3a2a], tailY: 4, tailMark: 'band', tailC2: 0xc8b040, scale: 1.2 }),
  chameleon: () => quad({ body: [3, 5, 6], legH: 3, legW: 1, col: 0x6ac84a, mark: 'band', c2: 0x4a9a3a, belly: 0xd8e88a, n: 0.08,
    head: [3, 4, 4], headY: 5, headIn: 0, face: { ey: 1, ex: 0.5, eye: 0x2a2a2a, white: false },
    extra: (hy, hz) => [C('head', [-1, hy + 4, hz], [2, 2, 3], 0x5ab83a), C('head', [-2, hy + 1.5, hz + 2], [1, 1.5, 1.5], 0x8ad86a), C('head', [1, hy + 1.5, hz + 2], [1, 1.5, 1.5], 0x8ad86a)],
    tail: [1, 1, 6, 0x6ac84a], tailY: 5, tailMark: 'band', tailC2: 0x4a9a3a }),
  monkSeal: () => {
    const c = 0x5a5a5a;
    const cubes = [
      C('body', [-4.5, 0, -10], [9, 7, 16], c, { belly: 0xd8d4c8, back: 0x3a3a3a, n: 0.08 }),
      C('body', [-3, 0, -16], [6, 5, 6], c, { belly: 0xd8d4c8 }),
      C('head', [-3, 1, 5], [6, 6, 6], 0x6a6a6a, { face: { ey: 3, ex: 1, eye: 0x101010, nose: 0x2a2a2a, ny: 5 } }),
      C('leg0', [-6.5, 0, 1], [2, 1, 4], 0x4a4a4a), C('leg1', [4.5, 0, 1], [2, 1, 4], 0x4a4a4a),
      C('leg2', [-3, 0, -20], [2, 1, 4], 0x4a4a4a), C('leg3', [1, 0, -20], [2, 1, 4], 0x4a4a4a),
    ];
    return { cubes, pivots: { head: [0, 4, 5], leg0: [-5.5, 1, 3], leg1: [5.5, 1, 3], leg2: [-2, 1, -16], leg3: [2, 1, -16] }, legH: 1, scale: 1.1 };
  },
  // ----- Asia -----
  orangutan: () => ape({ body: [10, 11, 7], legH: 7, armH: 18, col: 0xb8541e, head: [7, 7, 6], faceC: 0x5a4a3a, face: { ey: 3, ex: 1.5, eye: 0x1a1a1a, mouth: 0x3a2a20, my: 6 },
    extra: (hy, hz) => [C('head', [-6, hy + 0.5, hz - 2], [12, 6, 2], 0x6a5a4a)], scale: 1.05 }),
  slothBear: () => quad({ body: [12, 11, 20], legH: 9, legW: 5, col: 0x1a1614, n: 0.24,
    extra: (hy, hz, hw, hh, hd, top, by) => [C('body', [-6.5, by + 2, 3], [13, 11, 6], 0x1e1a18, { n: 0.26 }), C('body', [-3, by + 4, 9.1], [6, 3, 1], 0xf2ece0)],
    head: [7, 7, 6], headY: 14, face: { ey: 2, ex: 1.5, eye: 0x1a1a1a }, snout: [4, 3, 4, 0xc8bcb0], snoutY: 0, snoutFace: { nose: 0x1a1a1a, ny: 0, nw: 2 },
    ears: [2, 2, 1, 0x1a1614], tail: [2, 2, 1], tailY: 18 }),
  mongoose: () => quad({ body: [4, 4, 10], legH: 3, legW: 1, col: 0x8a7a62, mark: 'spots', c2: 0x5a4e3e, n: 0.2, head: [4, 3, 4], headY: 4, face: { ey: 1, ex: 1, eye: 0xc8702a },
    snout: [2, 2, 2, 0x7a6a52], snoutY: 0, snoutFace: { nose: 0x2a2a2a, ny: 0, nw: 1 }, ears: [1, 1, 1, 0x8a7a62, 'side'], tail: [2, 2, 9, 0x8a7a62], tailY: 5, tailTip: 0x3a3028 }),
  blackbuck: () => quad({ body: [7, 8, 14], legH: 13, legW: 2, col: 0x2a2420, back: 0x1a1614, belly: 0xf2f0ea, n: 0.06, neck: [3, 6, 3], neckFwd: 1, head: [4, 4, 7],
    face: { ey: 1, ex: 1, eye: 0x101010, nose: 0x1a1a1a, ny: 3 }, extra: (hy, hz) => [C('head', [-2.2, hy + 2, hz + 4.5], [4.4, 1, 1], 0xf2f0ea), C('head', [-2.2, hy - 0.2, hz + 4], [4.4, 1.4, 3.4], 0xf2f0ea)],
    horns: [[-1.5, 0, 0, 1, 4, 1], [-1, 3, -1, 1, 3, 1], [-1.5, 5, -2, 1, 3, 1], [-1, 7, -2, 1, 2, 1]], hornC: 0x2a2a2a, ears: [2, 2, 1, 0x2a2420, 'side'], tail: [1, 3, 1, 0xf2f0ea], tailHang: true, tailY: 20 }),
  takin: () => quad({ body: [13, 12, 20], legH: 10, legW: 5, col: 0xe8b850, back: 0xd8a040, n: 0.14, hump: [10, 3, 8], humpZ: 5, legC: 0x6a5a40,
    head: [9, 9, 8], headY: 14, face: { ey: 2, ex: 2.5, eye: 0x101010 }, snout: [7, 5, 2, 0x2a1e14], snoutY: -1, snoutFace: { nostrils: 0x0a0806, ny: 2 },
    horns: [[0, 0, 2, 3, 2, 2], [2, -2, 0, 2, 3, 2], [3, -3, -2, 2, 2, 2]], hornC: 0x2a2a2a, ears: [2, 2, 1, 0xd8a040, 'side'], tail: [2, 3, 1], tailHang: true, tailY: 21 }),
  saiga: () => quad({ body: [8, 8, 14], legH: 10, legW: 2, col: 0xd8b888, belly: 0xf2ece0, n: 0.1, head: [5, 5, 7], headY: 15, face: { ey: 2, ex: 1.5, eye: 0x101010 },
    snout: [5, 4, 3, 0xc8a878], snoutY: -2, snoutFace: { nostrils: 0x5a4a3a, ny: 3 }, horns: [[-1.5, 0, 1, 1, 5, 1]], hornC: 0xe8dcb8, ears: [2, 2, 1, 0xd8b888], tail: [1, 2, 1], tailHang: true, tailY: 17 }),
  marmot: () => quad({ body: [6, 6, 10], legH: 2, legW: 2, col: 0x9a7a52, back: 0x6a5236, belly: 0xc8a878, n: 0.16, head: [5, 4, 4], headY: 5, face: { ey: 1, ex: 1.5, eye: 0x101010 },
    snout: [3, 2, 1, 0x6a5236], snoutY: 0, snoutFace: { nose: 0x1a1a1a, ny: 0, nw: 1 }, ears: [1, 1, 1, 0x6a5236], tail: [2, 2, 5, 0x5a4228], tailY: 4 }),
  slowLoris: () => quad({ body: [4, 4, 6], legH: 3, legW: 1, col: 0xc8a070, back: 0x8a5a3a, n: 0.14, head: [4, 4, 3], headY: 4,
    face: { ey: 1, ex: 0.5, eye: 0x6a3a10, big: true, patch: 0x5a3a20 }, snout: [2, 1, 1, 0xe8dcc8], snoutY: 0, snoutFace: { nose: 0x3a2a20, ny: 0, nw: 1 }, ears: [1, 1, 1, 0x8a5a3a] }),
  komodo: () => quad({ body: [9, 6, 18], legH: 4, legW: 3, legInset: -2, col: 0x6a5a48, belly: 0x8a7a62, n: 0.18, head: [6, 4, 8], headY: 3, headIn: 0,
    face: { ey: 1, ex: 1.5, eye: 0xd8a020, mouth: 0x3a2a20, my: 3 }, extra: (hy, hz, hw, hh, hd) => [C('head', [-0.5, hy + 0.5, hz + hd], [1, 0.4, 3], 0xe8c040)],
    tail: [5, 4, 18, 0x6a5a48], tailY: 5, scale: 1.2 }),
  muntjac: () => quad({ body: [6, 6, 12], legH: 8, legW: 2, col: 0xb8642e, belly: 0xe8d8c0, n: 0.08, neck: [3, 4, 3], neckFwd: 1, head: [4, 4, 6],
    face: { ey: 1, ex: 1, eye: 0x101010, nose: 0x1a1a1a, ny: 3 }, horns: [[-1, 0, 0, 1, 2, 1], [-1, 2, 1, 1, 1, 1]], hornC: 0xd8c8a0,
    extra: (hy, hz) => [C('head', [-1.5, hy - 1.2, hz + 5], [0.6, 1.5, 0.6], 0xf2ece0), C('head', [0.9, hy - 1.2, hz + 5], [0.6, 1.5, 0.6], 0xf2ece0)],
    ears: [2, 2, 1, 0xb8642e, 'side'], tail: [2, 2, 1, 0xb8642e], tailHang: true, tailY: 13, tailTip: 0xf2f0ea, tipN: 1 }),
  fruitBat: () => {
    const fur = 0x3a2a20, wing = 0x2a1e18;
    const cubes = [
      C('body', [-1.5, 2, -1.5], [3, 5, 3], fur, { n: 0.14 }),
      C('head', [-1.5, 7, -1.5], [3, 3, 3], 0xa86a30, { face: { ey: 1, ex: 0.5, eye: 0x101010 } }),
      C('head', [-0.5, 7.2, 1.5], [1, 1, 1.5], 0x2a1a14), C('head', [-1.5, 10, -0.5], [1, 2, 1], fur), C('head', [0.5, 10, -0.5], [1, 2, 1], fur),
      C('wing0', [-12, 3, -1], [10.5, 5, 1], wing, { tip: 0x1a120e, tipN: 2 }), C('wing1', [1.5, 3, -1], [10.5, 5, 1], wing, { tip: 0x1a120e, tipN: 2 }),
      C('leg0', [-1.2, 0, -0.5], [1, 2.5, 1], fur), C('leg1', [0.2, 0, -0.5], [1, 2.5, 1], fur),
    ];
    return { cubes, pivots: { head: [0, 7, 0] }, legH: 2, scale: 1 };
  },
  cloudedLeopard: () => cat({ w: 7, h: 7, len: 16, legH: 7, legW: 3, col: 0xb8a890, mark: 'rosettes', c2: 0x3a3a36, c3: 0x8a7a68, hw: 5, hh: 5, hd: 5, eye: 0xc8a040, tailW: 2, tailLen: 16, tailTip: 0x2a2a28,
    extra: (hy, hz) => [C('head', [-1.5, hy - 1.2, hz + 5], [0.5, 1.6, 0.5], 0xf2ece0), C('head', [1, hy - 1.2, hz + 5], [0.5, 1.6, 0.5], 0xf2ece0)] }),
});

// ---------- males and females (test 41) ----------
// In many kinds the two look quite different: only a stag has antlers, only a lion a mane, a peahen is brown. A herd
// has a male or two and mostly females (game.js picks); the sort is kept in the save like any other (`vr`).
const sexes = (kind, maleName, femaleName, female, fact) => ({ male: { name: maleName, w: 1, sex: 'm', model: MODELS[kind] }, female: { name: femaleName, w: 1, sex: 'f', model: female, fact } });
Object.assign(VARIANTS, {
  lion: sexes('lion', 'lion', 'lioness', () => cat({ w: 9, h: 9, len: 20, legH: 10, legW: 4, col: 0xd0a060, hw: 7, hh: 7, hd: 6, eye: 0xb88a20, tailLen: 13, tailTip: 0x5a3a1a, tipN: 3 }),
    'Lionesses do most of the hunting, working together as a team. Only the male lion has a mane.'),
  deer: sexes('deer', 'stag', 'hind', () => quad({ body: [8, 8, 15], legH: 12, legW: 3, col: 0xa8703e, belly: 0xe8d8bc, n: 0.08, neck: [4, 7, 4], neckFwd: 1,
    head: [5, 5, 7], face: { ey: 1, ex: 1.5, eye: 0x101010, nose: 0x1a1a1a, nw: 2, ny: 3 }, ears: [3, 2, 1, 0xa8703e, 'side'], tail: [2, 3, 1, 0xf4f0e8], tailHang: true, tailY: 20 }),
    'Only stags grow antlers, and they lose them every spring and grow a new, bigger set. A female deer is a hind.'),
  peacock: sexes('peacock', 'peacock', 'peahen', () => bird({ body: [6, 6, 8], legH: 6, col: 0x8a7458, belly: 0xe8e0d0, legC: 0x8a8070, neck: [3, 5, 3], neckC: 0x3a7a5a, head: [3, 3, 4], eyeY: 1,
    beak: [1, 1, 2, 0x8a8070], crest: [2, 0x8a7458], wing: [1, 5, 6], wingC: 0x7a6448, tail: [4, 2, 4, 0x6a5440], tailDrop: 0, scale: 1 }),
    'The peahen is brown, so she is hard to see on her nest. All the bright colours are the peacock\'s, to show off to her.'),
  junglefowl: sexes('junglefowl', 'junglefowl rooster', 'junglefowl hen', () => bird({ body: [5, 5, 7], legH: 4, col: 0x8a6a42, back: 0x6a5232, belly: 0xa88a62, legC: 0x6a6a5a, feet: true,
    head: [3, 4, 3], headC: 0x9a7a4a, headLow: 1, eyeY: 1, beak: [2, 1, 2, 0xc8b070], beakY: 2, crest: [1, 0xc8402a], wing: [1, 4, 5], wingC: 0x7a5a3a, tail: [2, 3, 3, 0x5a4228], tailDrop: -2, scale: 0.9 }),
    'The hen is brown and speckled, to hide on her nest on the forest floor. Only the rooster is red and gold.'),
  duck: sexes('duck', 'mallard drake', 'mallard duck', () => bird({ body: [6, 5, 9], legH: 3, col: 0x9a7a52, belly: 0xb89a72, legC: 0xe8a838, feet: true, head: [4, 4, 4], headC: 0x8a6a42, headLow: -2, eyeY: 1,
    beak: [3, 1, 3, 0xd8902a], beakY: 1, wing: [1, 3, 6], wingC: 0x7a5a3a, wingTip: 0x3a5ab8, tail: [3, 2, 2, 0x6a5232], tailDrop: -1 }),
    'The drake has the green head; the female mallard is mottled brown, and she is the one that quacks loudly.'),
  mouflon: sexes('mouflon', 'mouflon ram', 'mouflon ewe', () => quad({ body: [8, 8, 13], legH: 10, legW: 3, col: 0x9a6a40, belly: 0xece0cc, n: 0.1, sock: 0xece0cc, sockN: 3,
    head: [5, 5, 7], headY: 15, face: { ey: 2, ex: 1, eye: 0x6a4a20, nose: 0xd8c8b0, nw: 3, ny: 4 }, ears: [2, 1, 2, 0x9a6a40, 'side'], horns: [[-1, 0, 1, 1, 2, 1]], hornC: 0xb8a888, tail: [2, 2, 2], tailY: 16 }),
    'Mouflon ewes have only little horns, or none. The rams\' great curls take years to grow.'),
  aurochs: sexes('aurochs', 'aurochs bull', 'aurochs cow', () => quad({ body: [13, 11, 20], legH: 13, legW: 4, col: 0x8a4a22, back: 0x6a3a1a, n: 0.08,
    head: [7, 7, 7], headY: 17, face: { ey: 2, ex: 2, eye: 0x101010 }, snout: [5, 3, 1, 0xd8ccb8], snoutY: 0, ears: [1, 2, 2, 0x8a4a22, 'side'],
    horns: [[0, -1, 2, 2, 2, 2], [1, 0, 3, 1, 3, 1]], hornC: 0xe8dcc0, tail: [2, 11, 1], tailHang: true, tailY: 22, tailTip: 0x2a1a10, scale: 1.05 }),
    'Aurochs bulls were black with a pale stripe down the back; the cows were smaller and reddish brown, like many cattle today.'),
  ibex: sexes('ibex', 'ibex billy', 'ibex nanny', () => quad({ body: [8, 8, 13], legH: 10, legW: 3, col: 0xa89070, belly: 0xe2d4bc, n: 0.1, sock: 0x3a2e22, sockN: 2,
    head: [5, 5, 7], headY: 16, face: { ey: 2, ex: 1, eye: 0x6a4a20 }, ears: [2, 1, 2, 0xa89070, 'side'], horns: [[-2, 0, 0, 1, 3, 1], [-2, 2, -1, 1, 1, 1]], hornC: 0x6a5a48, tail: [2, 2, 2], tailY: 16 }),
    'Female ibex have short horns. The males\' horns can grow longer than your arm, and they fight with them on the cliffs.'),
  bezoar: sexes('bezoar', 'wild billy goat', 'wild nanny goat', () => quad({ body: [8, 8, 13], legH: 10, legW: 3, col: 0xb8a07a, belly: 0xece0c8, n: 0.1, sock: 0x5a4a38, sockN: 2,
    head: [5, 5, 7], headY: 16, face: { ey: 2, ex: 1, eye: 0x6a4a20 }, ears: [3, 1, 2, 0xb8a07a, 'side'], horns: [[-2, 0, 1, 1, 3, 1], [-2, 2, -1, 1, 1, 2]], hornC: 0x5a5044, tail: [2, 3, 2, 0x5a4a38], tailY: 16 })),
  blackbuck: sexes('blackbuck', 'blackbuck', 'blackbuck doe', () => quad({ body: [7, 7, 13], legH: 12, legW: 2, col: 0xc8a070, back: 0xb88a58, belly: 0xf2f0ea, n: 0.06, neck: [3, 5, 3], neckFwd: 1, head: [4, 4, 6],
    face: { ey: 1, ex: 1, eye: 0x101010, nose: 0x1a1a1a, ny: 3 }, extra: (hy, hz) => [C('head', [-2.2, hy + 2, hz + 4], [4.4, 1, 1], 0xf2f0ea)], ears: [2, 2, 1, 0xc8a070, 'side'], tail: [1, 3, 1, 0xf2f0ea], tailHang: true, tailY: 18 }),
    'Blackbuck does are tan and have no horns. A buck turns black as he grows up.'),
  saiga: sexes('saiga', 'saiga', 'saiga doe', () => quad({ body: [8, 7, 13], legH: 10, legW: 2, col: 0xd8b888, belly: 0xf2ece0, n: 0.1, head: [5, 5, 6], headY: 14, face: { ey: 2, ex: 1.5, eye: 0x101010 },
    snout: [5, 3, 3, 0xc8a878], snoutY: -1, snoutFace: { nostrils: 0x5a4a3a, ny: 2 }, ears: [2, 2, 1, 0xd8b888], tail: [1, 2, 1], tailHang: true, tailY: 16 }),
    'Only male saigas have horns. A female saiga gives birth to twins on the open steppe, and they can run within a day.'),
  quetzal: sexes('quetzal', 'quetzal', 'female quetzal', () => bird({ body: [3, 5, 4], legH: 1, col: 0x3a8a6a, belly: 0x8a8a7a, legC: 0x3a3a3a, head: [3, 3, 3], headC: 0x6a6a5a, headLow: -1, eyeY: 1,
    beak: [1, 1, 1, 0x2a2a2a], wing: [1, 4, 4], wingC: 0x2a7a5a, tail: [1, 1, 5, 0x2a5a4a], tailDrop: 3, scale: 1 }),
    'Only the male quetzal has the metre-long tail. The female is duller green and grey.'),
  muntjac: sexes('muntjac', 'muntjac buck', 'muntjac doe', () => quad({ body: [6, 6, 11], legH: 8, legW: 2, col: 0xc0703a, belly: 0xe8d8c0, n: 0.08, neck: [3, 4, 3], neckFwd: 1, head: [4, 4, 6],
    face: { ey: 1, ex: 1, eye: 0x101010, nose: 0x1a1a1a, ny: 3 }, ears: [2, 2, 1, 0xc0703a, 'side'], tail: [2, 2, 1, 0xc0703a], tailHang: true, tailY: 13, tailTip: 0xf2f0ea, tipN: 1 })),
});
export const sexOf = (kind, vr) => VARIANTS[kind]?.[vr]?.sex || null;
export const SEXED = (kind) => !!VARIANTS[kind]?.male?.sex;
/// Pick a sort of `kind` for an animal in `land` (or null if the kind has only one sort).
export function pickVariant(kind, land, rnd = Math.random) {
  const V = VARIANTS[kind];
  if (!V) return null;
  const ok = Object.entries(V).filter(([, v]) => !v.lands || !land || v.lands.includes(land));
  const list = ok.length ? ok : Object.entries(V);
  let t = rnd() * list.reduce((a, [, v]) => a + (v.w || 1), 0);
  for (const [k, v] of list) { t -= v.w || 1; if (t <= 0) return k; }
  return list[0][0];
}


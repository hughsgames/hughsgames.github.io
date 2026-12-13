// Polis World 2: the insects (December 2026). Butterflies of six kinds with painted wings, each wing a little pixel
// picture (a monarch's orange and black veins, a swallowtail's stripes and tails, a morpho's blue, a peacock's eyes);
// bees buzzing from flower to flower; dragonflies darting and hovering over water; ladybirds and scarab beetles
// crawling on the ground; grasshoppers that hop away; and moths that circle the torches at night. All only for
// looking at: drawn in a few instanced meshes, so even dozens of them cost almost nothing.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

// ---------- wing pictures ----------
// Each picture is the right-hand pair of wings, 32 × 32 pixels: x = 0 is the body, y = 0 the front.
const FORE = [[0, 15], [0, 6], [9, 2], [22, 0.5], [31, 3], [27, 11], [16, 16]];
const HIND = [[0, 14], [16, 15], [25, 19], [23, 27], [13, 31], [3, 27]];
function wingCanvas(paint) {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const g = c.getContext('2d');
  paint(g);
  return c;
}
const path = (g, pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
const both = (g, extra = []) => { path(g, FORE); for (const p of [HIND, ...extra]) { g.moveTo(p[0][0], p[0][1]); p.slice(1).forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); } };
function butterflyWing(base, more, extraShapes = []) {
  return wingCanvas((g) => {
    both(g, extraShapes); g.fillStyle = base; g.fill();
    g.save(); both(g, extraShapes); g.clip(); more(g); g.restore();
  });
}
const dots = (g, col, pts, r = 1) => { g.fillStyle = col; for (const [x, y] of pts) g.fillRect(x - r / 2, y - r / 2, r, r); };
const veins = (g, col) => { g.strokeStyle = col; g.lineWidth = 1; g.beginPath(); for (const [x, y] of [[22, 2], [28, 6], [24, 11], [18, 15], [22, 20], [21, 26], [12, 29]]) { g.moveTo(0, 14); g.lineTo(x, y); } g.stroke(); };
const border = (g, col, w) => { g.strokeStyle = col; g.lineWidth = w; path(g, FORE); g.stroke(); path(g, HIND); g.stroke(); };
const eye = (g, x, y, r, cols) => cols.forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r * (1 - i / cols.length), 0, 6.3); g.fill(); });
const TAIL = [[15, 28], [19, 27], [21, 32], [17, 32]];
const LUNA_TAIL = [[12, 28], [18, 27], [17, 32], [13, 32]];
const SPECIES = {
  monarch: () => butterflyWing('#e8801a', (g) => { veins(g, '#1a1410'); border(g, '#1a1410', 4.5); dots(g, '#f4f0e0', [[29, 4], [26, 9], [22, 14], [22, 25], [17, 29], [24, 21], [27, 6]]); }),
  swallowtail: () => butterflyWing('#f2dc6a', (g) => {
    g.fillStyle = '#1a1612'; for (const x of [4, 9, 15, 21]) g.fillRect(x, 0, 2.2, 16); border(g, '#1a1612', 5);
    dots(g, '#3a7ae8', [[20, 23], [16, 27], [23, 18]], 1.6); eye(g, 5, 26, 2, ['#e85a2a', '#1a1612']);
  }, [TAIL]),
  morpho: () => butterflyWing('#2a8ae8', (g) => {
    const gr = g.createLinearGradient(0, 14, 28, 6); gr.addColorStop(0, '#1a50c8'); gr.addColorStop(0.6, '#4ac8ff'); gr.addColorStop(1, '#2a8ae8'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
    border(g, '#141418', 5); dots(g, '#f4f4f0', [[28, 5], [25, 10]]);
  }),
  cabbageWhite: () => butterflyWing('#f4f2ea', (g) => { g.fillStyle = '#2a2a2a'; g.beginPath(); g.moveTo(20, 0); g.lineTo(32, 0); g.lineTo(32, 8); g.lineTo(26, 8); g.closePath(); g.fill(); dots(g, '#2a2a2a', [[18, 9]], 2.4); g.fillStyle = 'rgba(200,210,150,0.5)'; g.fillRect(0, 15, 32, 17); }),
  redAdmiral: () => butterflyWing('#1e1a1a', (g) => {
    g.strokeStyle = '#d8302a'; g.lineWidth = 3; g.beginPath(); g.moveTo(10, 3); g.lineTo(22, 13); g.stroke();
    g.beginPath(); g.moveTo(6, 28); g.quadraticCurveTo(18, 30, 24, 21); g.stroke(); dots(g, '#f4f4f0', [[25, 3], [28, 5], [24, 7]], 1.4);
  }),
  peacock: () => butterflyWing('#a8302a', (g) => { veins(g, '#7a2018'); border(g, '#3a2018', 2.5); eye(g, 22, 6, 4.2, ['#1a1410', '#4a7ae8', '#e8c840', '#1a1410']); eye(g, 18, 24, 4, ['#1a1410', '#3a5aa8', '#1a1410']); }),
  luna: () => butterflyWing('#b8e8a0', (g) => { g.strokeStyle = '#8a3a5a'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 6); g.lineTo(9, 2); g.lineTo(22, 0.5); g.stroke(); eye(g, 17, 9, 2.4, ['#e8c840', '#8a3a5a', '#2a2a2a']); eye(g, 13, 22, 2.2, ['#e8c840', '#8a3a5a', '#2a2a2a']); }, [LUNA_TAIL]),
  moth: () => butterflyWing('#8a7a62', (g) => { g.strokeStyle = '#5a4c3a'; g.lineWidth = 1.5; for (const y of [6, 11, 20, 25]) { g.beginPath(); for (let x = 0; x <= 32; x += 4) g.lineTo(x, y + ((x / 4) % 2 ? 1.5 : -1.5)); g.stroke(); } dots(g, '#3a3024', [[16, 8]], 2.4); }),
};
// The glasswing butterfly of Central America (December 13): wings as clear as glass between dark veins, with a dark
// border (reddish-brown at the front edge) and a white band near the tip of each forewing.
SPECIES.glasswing = () => wingCanvas((g) => {
  both(g); g.fillStyle = 'rgba(225,238,244,0.18)'; g.fill();
  g.save(); both(g); g.clip();
  veins(g, 'rgba(40,28,20,0.95)');
  g.strokeStyle = 'rgba(40,28,20,0.9)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, 15); g.lineTo(16, 16); g.moveTo(3, 10); g.lineTo(20, 9); g.moveTo(3, 22); g.lineTo(18, 24); g.stroke();
  border(g, 'rgba(46,30,22,1)', 3.2);
  g.strokeStyle = 'rgba(150,64,30,1)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 6); g.lineTo(9, 2); g.lineTo(22, 0.5); g.stroke();
  g.fillStyle = 'rgba(248,248,242,0.95)'; g.beginPath(); g.moveTo(21, 2); g.lineTo(25, 2); g.lineTo(28, 9); g.lineTo(24, 9); g.closePath(); g.fill();
  g.restore();
});
// See-through wings with veins, for bees and dragonflies.
function glassWing(long) {
  return wingCanvas((g) => {
    g.beginPath();
    if (long) g.ellipse(16, 16, 15.5, 5, 0, 0, 6.3); else g.ellipse(14, 16, 13, 8, -0.2, 0, 6.3);
    g.fillStyle = 'rgba(220,235,245,0.38)'; g.fill();
    g.strokeStyle = 'rgba(60,60,70,0.85)'; g.lineWidth = 0.8; g.stroke();
    g.save(); g.clip(); g.strokeStyle = 'rgba(60,60,70,0.55)';
    for (let i = 1; i < (long ? 9 : 5); i++) { g.beginPath(); g.moveTo(i * (long ? 3.4 : 5), 6); g.lineTo(i * (long ? 3.4 : 5) + 2, 26); g.stroke(); }
    g.beginPath(); g.moveTo(0, 15); g.lineTo(32, 14); g.stroke(); g.restore();
    if (long) { g.fillStyle = 'rgba(40,40,50,0.9)'; g.fillRect(27, 12, 2, 2.5); }   // the dark spot near a dragonfly's wingtip
  });
}
const texOf = (canvas) => { const t = new THREE.CanvasTexture(canvas); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace; return t; };

// ---------- bodies ----------
/// One small geometry from coloured boxes: [x, y, z, w, h, d, colour, (tilt about x)].
function bodyGeo(boxes) {
  const pos = [], nrm = [], col = [], idx = [], c = new THREE.Color(), g0 = new THREE.BoxGeometry(1, 1, 1), m = new THREE.Matrix4(), nm = new THREE.Matrix3(), v = new THREE.Vector3();
  for (const [x, y, z, w, h, d, color, tilt = 0, yaw = 0] of boxes) {
    m.makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationY(yaw)).multiply(new THREE.Matrix4().makeRotationX(tilt)).multiply(new THREE.Matrix4().makeScale(w, h, d));
    nm.getNormalMatrix(m); c.setHex(color);
    const p = g0.attributes.position, n = g0.attributes.normal, base = pos.length / 3;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m); pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); nrm.push(v.x, v.y, v.z);
      const k = v.y > 0.5 ? 1.12 : v.y < -0.5 ? 0.7 : 1; col.push(c.r * k, c.g * k, c.b * k);
    }
    for (const i of g0.index.array) idx.push(base + i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  return g;
}
const antennae = (y, z, len, col, club = true) => [
  [-0.006, y + len * 0.4, z + len * 0.5, 0.0025, 0.0025, len, col, -0.7, -0.3], [0.006, y + len * 0.4, z + len * 0.5, 0.0025, 0.0025, len, col, -0.7, 0.3],
  ...(club ? [[-0.011, y + len * 0.72, z + len * 0.88, 0.006, 0.006, 0.008, col], [0.011, y + len * 0.72, z + len * 0.88, 0.006, 0.006, 0.008, col]] : []),
];
const BODIES = {
  butterfly: () => bodyGeo([[0, 0, -0.03, 0.012, 0.012, 0.055, 0x2a2420], [0, 0, 0.004, 0.018, 0.016, 0.022, 0x3a3028], [0, 0.002, 0.022, 0.013, 0.013, 0.012, 0x1e1a18], ...antennae(0.004, 0.026, 0.04, 0x1e1a18)]),
  moth: () => bodyGeo([[0, 0, -0.03, 0.018, 0.018, 0.05, 0x7a6a52], [0, 0, 0.004, 0.024, 0.022, 0.024, 0x9a8a6a], [0, 0.002, 0.022, 0.016, 0.015, 0.012, 0x6a5a44], ...antennae(0.004, 0.026, 0.03, 0x6a5a44, false), [-0.01, 0.012, 0.03, 0.012, 0.003, 0.02, 0x8a7a5a, -0.6, -0.5], [0.01, 0.012, 0.03, 0.012, 0.003, 0.02, 0x8a7a5a, -0.6, 0.5]]),
  bee: () => bodyGeo([
    [0, 0, -0.02, 0.022, 0.022, 0.012, 0xe8b830], [0, 0, -0.03, 0.02, 0.02, 0.01, 0x1e1a14], [0, 0, -0.039, 0.016, 0.016, 0.009, 0xe8b830], [0, 0, -0.046, 0.009, 0.009, 0.006, 0x1e1a14],
    [0, 0.001, -0.009, 0.023, 0.021, 0.01, 0x1e1a14], [0, 0.002, 0.005, 0.02, 0.02, 0.018, 0xb8862a], [0, 0.001, 0.02, 0.015, 0.015, 0.012, 0x1e1a14],
    ...antennae(0.006, 0.022, 0.016, 0x1e1a14, false),
    [-0.008, -0.013, 0.004, 0.003, 0.012, 0.003, 0x2a2018, 0.4], [0.008, -0.013, 0.004, 0.003, 0.012, 0.003, 0x2a2018, 0.4], [-0.009, -0.014, -0.006, 0.004, 0.012, 0.004, 0xd8a830, -0.3], [0.009, -0.014, -0.006, 0.004, 0.012, 0.004, 0xd8a830, -0.3],
  ]),
  dragonfly: () => {
    const b = [[-0.012, 0.004, 0.06, 0.016, 0.016, 0.016, 0x2a9a5a], [0.012, 0.004, 0.06, 0.016, 0.016, 0.016, 0x2a9a5a], [0, 0, 0.044, 0.018, 0.02, 0.026, 0x3a7a3a]];
    for (let i = 0; i < 6; i++) b.push([0, 0, 0.026 - i * 0.02, 0.008 - i * 0.0005, 0.008, 0.018, i % 2 ? 0x2a6ac8 : 0x3a8ae8], [0, 0.0045, 0.017 - i * 0.02, 0.009, 0.002, 0.003, 0x141418]);
    for (const s of [-1, 1]) for (const z of [0.05, 0.04]) b.push([s * 0.01, -0.012, z, 0.002, 0.014, 0.002, 0x1a1a1a, 0.3]);
    return bodyGeo(b);
  },
  ladybird: () => bodyGeo([
    [0, 0.012, 0, 0.032, 0.016, 0.038, 0xd8221a], [0, 0.0205, 0, 0.002, 0.0015, 0.036, 0x141414], [0, 0.009, 0.024, 0.02, 0.012, 0.012, 0x141414],
    [-0.006, 0.0125, 0.026, 0.005, 0.004, 0.003, 0xf4f4f0], [0.006, 0.0125, 0.026, 0.005, 0.004, 0.003, 0xf4f4f0],
    ...[[-0.009, 0.008], [0.009, 0.008], [-0.01, -0.008], [0.01, -0.008], [-0.005, -0.001], [0.005, -0.001]].map(([x, z]) => [x, 0.0205, z, 0.006, 0.002, 0.006, 0x141414]),
    ...[-0.012, 0, 0.012].flatMap((z) => [[-0.018, 0.003, z, 0.008, 0.002, 0.002, 0x141414], [0.018, 0.003, z, 0.008, 0.002, 0.002, 0x141414]]),
  ]),
  scarab: () => bodyGeo([
    [0, 0.012, -0.004, 0.034, 0.018, 0.044, 0x1e3a2e], [0, 0.0215, -0.004, 0.002, 0.0015, 0.042, 0x0e1a14], [0, 0.011, 0.026, 0.026, 0.014, 0.018, 0x1a2e26],
    [0, 0.01, 0.04, 0.03, 0.006, 0.01, 0x2a4a3a], [-0.012, 0.016, 0.03, 0.004, 0.004, 0.003, 0x8ab040],
    ...[-0.016, 0, 0.016].flatMap((z) => [[-0.022, 0.003, z, 0.012, 0.003, 0.003, 0x0e1a14, 0, 0.3], [0.022, 0.003, z, 0.012, 0.003, 0.003, 0x0e1a14, 0, -0.3]]),
  ]),
  grasshopper: () => bodyGeo([
    [0, 0.014, -0.018, 0.014, 0.016, 0.05, 0x6aa040], [0, 0.016, 0.016, 0.016, 0.018, 0.022, 0x5a9a3a], [0, 0.015, 0.034, 0.014, 0.02, 0.014, 0x7ab04a],
    [0, 0.024, -0.012, 0.016, 0.004, 0.05, 0x4a7a2e], [-0.005, 0.02, 0.04, 0.004, 0.004, 0.003, 0x2a2a1a], [0.005, 0.02, 0.04, 0.004, 0.004, 0.003, 0x2a2a1a],
    ...antennae(0.022, 0.034, 0.045, 0x5a7a3a, false),
    [-0.011, 0.022, -0.012, 0.004, 0.006, 0.04, 0x5a8a34, 0.5], [0.011, 0.022, -0.012, 0.004, 0.006, 0.04, 0x5a8a34, 0.5],
    [-0.012, 0.008, -0.03, 0.003, 0.003, 0.036, 0x4a7a2e, -0.5], [0.012, 0.008, -0.03, 0.003, 0.003, 0.036, 0x4a7a2e, -0.5],
    [-0.009, 0.006, 0.02, 0.002, 0.014, 0.002, 0x4a7a2e, 0.2], [0.009, 0.006, 0.02, 0.002, 0.014, 0.002, 0x4a7a2e, 0.2],
  ]),
};

// ---------- the swarm ----------
export function createInsects({ scene, world, WL, groundY, grassy, fires }) {
  const Z = new THREE.Matrix4().makeScale(0, 0, 0), M = new THREE.Matrix4(), W = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), v = new THREE.Vector3(), sc = new THREE.Vector3();
  const plane = new THREE.PlaneGeometry(1, 1); plane.translate(0.5, 0, 0); plane.rotateX(Math.PI / 2);   // a wing: hinged at x = 0, front at +z
  const meshes = [];
  const mk = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < n; i++) m.setMatrixAt(i, Z); scene.add(m); meshes.push(m); return m; };
  const bodyMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const solidWing = (tex) => new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide, alphaTest: 0.5 });
  const glassMat = (tex) => new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, transparent: true, depthWrite: false, alphaTest: 0.03 });
  // Butterflies and moths are drawn larger than life (December 13), so their painted wings can be seen and enjoyed.
  const BIG = 1.9, BIG_MOTH = 1.6;
  // What lives here: [kind, how many, wing picture, wing size (m), body].
  const KINDS = [
    ['monarch', 4], ['swallowtail', 3], ['morpho', 2], ['cabbageWhite', 4], ['redAdmiral', 2], ['peacock', 3], ['glasswing', 3],
  ];
  const bugs = [];
  // Butterflies: one wing mesh per kind (two instances each: right, and left mirrored), one body mesh for them all.
  const nB = KINDS.reduce((s, k) => s + k[1], 0), bBody = mk(BODIES.butterfly(), bodyMat, nB);
  let bi = 0;
  for (const [kind, n] of KINDS) {
    const wing = mk(plane, kind === 'glasswing' ? glassMat(texOf(SPECIES[kind]())) : solidWing(texOf(SPECIES[kind]())), n * 2);
    for (let i = 0; i < n; i++) bugs.push({ type: 'butterfly', kind, body: bBody, bodyI: bi++, wing, wingI: i * 2, size: BIG * (kind === 'morpho' ? 0.13 : kind === 'cabbageWhite' ? 0.085 : 0.105), big: BIG, set: false, ph: Math.random() * 6.3 });
  }
  // Moths, at night round the lights: luna moths and plain brown ones.
  const mBody = mk(BODIES.moth(), bodyMat, 12); let mi = 0;
  for (const [kind, n] of [['luna', 3], ['moth', 9]]) {
    const wing = mk(plane, solidWing(texOf(SPECIES[kind]())), n * 2);
    for (let i = 0; i < n; i++) bugs.push({ type: 'moth', kind, body: mBody, bodyI: mi++, wing, wingI: i * 2, size: BIG_MOTH * (kind === 'luna' ? 0.11 : 0.07), big: BIG_MOTH, set: false, ph: Math.random() * 6.3 });
  }
  // Bees and dragonflies, with see-through wings.
  const beeBody = mk(BODIES.bee(), bodyMat, 8), beeWing = mk(plane, glassMat(texOf(glassWing(false))), 16);
  for (let i = 0; i < 8; i++) bugs.push({ type: 'bee', body: beeBody, bodyI: i, wing: beeWing, wingI: i * 2, size: 0.04, set: false, ph: Math.random() * 6.3 });
  const dfBody = mk(BODIES.dragonfly(), bodyMat, 5), dfWing = mk(plane, glassMat(texOf(glassWing(true))), 20);
  for (let i = 0; i < 5; i++) bugs.push({ type: 'dragonfly', body: dfBody, bodyI: i, wing: dfWing, wingI: i * 4, size: 0.075, set: false, ph: Math.random() * 6.3 });
  // Crawlers and hoppers.
  const lbBody = mk(BODIES.ladybird(), bodyMat, 6), scBody = mk(BODIES.scarab(), bodyMat, 4), ghBody = mk(BODIES.grasshopper(), bodyMat, 6);
  for (let i = 0; i < 6; i++) bugs.push({ type: 'ladybird', body: lbBody, bodyI: i, set: false, ph: Math.random() * 6.3 });
  for (let i = 0; i < 4; i++) bugs.push({ type: 'scarab', body: scBody, bodyI: i, set: false, ph: Math.random() * 6.3 });
  for (let i = 0; i < 6; i++) bugs.push({ type: 'grasshopper', body: ghBody, bodyI: i, set: false, ph: Math.random() * 6.3 });

  // Where each kind lives.
  const near = (P, r) => [P.x + (Math.random() - 0.5) * 2 * r, P.z + (Math.random() - 0.5) * 2 * r];
  function waterSpot(P, r) {
    for (let t = 0; t < 10; t++) {
      const [x, z] = near(P, r), xi = Math.floor(x), zi = Math.floor(z);
      if (world.hasWater?.(xi, zi) && groundY(xi, zi) < WL) {
        // A spot by the bank: water with land within a few blocks.
        for (const [dx, dz] of [[3, 0], [-3, 0], [0, 3], [0, -3]]) if (!world.hasWater(xi + dx, zi + dz)) return [xi + 0.5, WL, zi + 0.5];
      }
    }
    return null;
  }
  function sandSpot(P, r) {
    for (let t = 0; t < 8; t++) { const [x, z] = near(P, r), xi = Math.floor(x), zi = Math.floor(z), g = groundY(xi, zi); if (g > WL && (world.get(xi, g - 1, zi) === 4 || world.get(xi, g - 1, zi) === 21)) return [xi + 0.5, g, zi + 0.5]; }
    return null;
  }
  const home = (b, P) => {
    if (b.type === 'dragonfly') return waterSpot(P, 18);
    if (b.type === 'scarab') return sandSpot(P, 14);
    if (b.type === 'moth') { const f = fires.filter((f) => Math.hypot(f[0] - P.x, f[2] - P.z) < 22); if (!f.length) return null; const p = f[Math.floor(Math.random() * f.length)]; return [p[0], p[1] + 0.4, p[2]]; }
    return grassy(P.x, P.z, b.type === 'butterfly' || b.type === 'bee' ? 16 : 9);
  };
  const hide = (b) => { b.body.setMatrixAt(b.bodyI, Z); if (b.wing) for (let k = 0; k < (b.type === 'dragonfly' ? 4 : 2); k++) b.wing.setMatrixAt(b.wingI + k, Z); };
  // A wing at the body's place and heading: hinged on the body's side, raised by `lift`, angled by `sweep`.
  function wing(b, k, side, lift, sweep, size, dz = 0) {
    e.set(b.pitch || 0, b.yaw, b.roll || 0); q.setFromEuler(e);
    M.compose(v.set(b.x, b.y, b.z), q, sc.set(1, 1, 1));
    const g = b.big || 1;
    W.makeTranslation(side * 0.006 * g, 0.006 * g, dz * g).multiply(new THREE.Matrix4().makeRotationY(side * sweep)).multiply(new THREE.Matrix4().makeRotationZ(side * lift)).multiply(new THREE.Matrix4().makeScale(side * size, 1, size));
    b.wing.setMatrixAt(b.wingI + k, M.multiply(W));
  }
  function body(b, s = 1) {
    s *= b.big || 1; e.set(b.pitch || 0, b.yaw, b.roll || 0); q.setFromEuler(e); M.compose(v.set(b.x, b.y, b.z), q, sc.set(s, s, s)); b.body.setMatrixAt(b.bodyI, M); }
  const turnTo = (b, a, rate, dt) => { const d = Math.atan2(Math.sin(a - b.yaw), Math.cos(a - b.yaw)); b.yaw += Math.max(-rate * dt, Math.min(rate * dt, d)); };

  let t = 0;
  function update(dt, { P, day, under, rain = 0 }) {
    t += dt;
    const out = !under && rain < 0.5;
    for (const b of bugs) {
      const night = b.type === 'moth', active = out && (night ? day < 0.3 : day > (b.type === 'butterfly' || b.type === 'bee' ? 0.5 : 0.35));
      if (!active) { hide(b); b.set = false; continue; }
      if (!b.set || Math.hypot(b.hx - P.x, b.hz - P.z) > 28) {
        const h = home(b, P); if (!h) { hide(b); continue; }
        [b.hx, b.hy, b.hz] = h; b.x = b.hx; b.z = b.hz; b.y = b.hy + 0.6; b.yaw = Math.random() * 6.3; b.set = true; b.mode = 'fly'; b.timer = Math.random() * 3; b.tx = b.hx; b.tz = b.hz; b.ty = b.hy + 0.6;
      }
      b.timer -= dt;
      switch (b.type) {
        case 'butterfly': {
          // Flutters about its patch of flowers in loops and bobs; now and then lands, wings held up together, and
          // slowly opens and closes them in the sun.
          if (b.mode === 'rest') {
            b.y += (b.hy + 0.05 - b.y) * Math.min(1, dt * 4); b.pitch = 0; b.roll = 0;
            const open = 0.15 + (Math.sin(t * 1.3 + b.ph) * 0.5 + 0.5) * 1.1;
            body(b); wing(b, 0, 1, Math.PI / 2 - open * 0.9, 0.1, b.size); wing(b, 1, -1, Math.PI / 2 - open * 0.9, 0.1, b.size);
            if (b.timer <= 0 || Math.hypot(b.x - P.x, b.z - P.z) < 1.6) { b.mode = 'fly'; b.timer = 4 + Math.random() * 8; }
            break;
          }
          if (b.timer <= 0) { if (Math.random() < 0.45) { b.mode = 'rest'; b.timer = 3 + Math.random() * 6; const s = grassy(b.hx, b.hz, 3); if (s) { b.hx = s[0]; b.hy = s[1]; b.hz = s[2]; } b.x += (b.hx - b.x) * 0.2; b.z += (b.hz - b.z) * 0.2; break; } b.timer = 3 + Math.random() * 6; }
          const wob = Math.sin(t * 1.7 + b.ph) * 2.2 + Math.sin(t * 4.3 + b.ph * 2) * 0.8;
          let a = b.yaw + wob * dt;
          if (Math.hypot(b.hx - b.x, b.hz - b.z) > 3.5) a = Math.atan2(b.hx - b.x, b.hz - b.z);
          turnTo(b, a, 4, dt);
          b.x += Math.sin(b.yaw) * dt * 1.1; b.z += Math.cos(b.yaw) * dt * 1.1;
          const glide = Math.sin(t * 0.8 + b.ph) > 0.6;
          b.y += (b.hy + 0.7 + Math.sin(t * 2.3 + b.ph) * 0.4 - b.y) * Math.min(1, dt * 2) + (glide ? -0.05 : 0) * dt;
          b.pitch = -0.15 + Math.sin(t * 2.3 + b.ph) * 0.15; b.roll = wob * 0.08;
          const flap = glide ? 0.3 + Math.sin(t * 3) * 0.08 : Math.sin(t * 20 + b.ph) * 0.95;
          body(b); wing(b, 0, 1, flap, 0, b.size); wing(b, 1, -1, flap, 0, b.size);
          break;
        }
        case 'moth': {
          // Round and round the flame, in tight wobbling circles.
          const r = 0.5 + Math.sin(t * 0.7 + b.ph) * 0.25, a = t * (1.6 + (b.ph % 1)) + b.ph;
          b.x = b.hx + Math.cos(a) * r; b.z = b.hz + Math.sin(a) * r; b.y = b.hy + 0.15 + Math.sin(t * 3.1 + b.ph) * 0.25;
          b.yaw = -a; b.roll = 0.4; b.pitch = Math.sin(t * 3.1 + b.ph) * 0.3;
          const flap = Math.sin(t * 26 + b.ph) * 0.9;
          body(b); wing(b, 0, 1, flap, 0, b.size); wing(b, 1, -1, flap, 0, b.size);
          break;
        }
        case 'bee': {
          // Zips from flower to flower, hovers a moment at each.
          if (b.timer <= 0) { const s = grassy(b.hx, b.hz, 4); if (s) { b.tx = s[0]; b.tz = s[2]; b.ty = s[1] + 0.25 + Math.random() * 0.3; } b.timer = 1.2 + Math.random() * 2.5; }
          const dx = b.tx - b.x, dy = b.ty - b.y, dz = b.tz - b.z, d = Math.hypot(dx, dz);
          if (d > 0.05) { turnTo(b, Math.atan2(dx, dz), 10, dt); const s = Math.min(d, dt * 3.2); b.x += dx / d * s; b.z += dz / d * s; }
          b.y += dy * Math.min(1, dt * 4) + Math.sin(t * 9 + b.ph) * 0.004;
          b.x += Math.sin(t * 13 + b.ph) * 0.002; b.pitch = 0.1;
          body(b); const flap = Math.sin(t * 70 + b.ph) * 0.6 + 0.35;
          wing(b, 0, 1, flap, -0.5, b.size, 0.004); wing(b, 1, -1, flap, -0.5, b.size, 0.004);
          break;
        }
        case 'dragonfly': {
          // Hangs perfectly still in the air over the water, then darts off somewhere else in a flash.
          if (b.timer <= 0) { const a = Math.random() * 6.3, r = 1 + Math.random() * 3.5; b.tx = b.hx + Math.cos(a) * r; b.tz = b.hz + Math.sin(a) * r; b.ty = b.hy + 0.4 + Math.random() * 0.9; b.timer = 0.8 + Math.random() * 2.2; }
          const dx = b.tx - b.x, dy = b.ty - b.y, dz = b.tz - b.z, d = Math.hypot(dx, dz);
          if (d > 0.08) { b.yaw = Math.atan2(dx, dz); const s = Math.min(d, dt * 7); b.x += dx / d * s; b.z += dz / d * s; }
          b.y += dy * Math.min(1, dt * 6) + Math.sin(t * 5 + b.ph) * 0.0015; b.pitch = 0; b.roll = 0;
          body(b);
          const fl = Math.sin(t * 40 + b.ph) * 0.35;
          wing(b, 0, 1, fl, 0.15, b.size, 0.045); wing(b, 1, -1, fl, 0.15, b.size, 0.045);
          wing(b, 2, 1, -fl, -0.15, b.size * 0.92, 0.03); wing(b, 3, -1, -fl, -0.15, b.size * 0.92, 0.03);
          break;
        }
        case 'ladybird': case 'scarab': {
          // Crawls slowly over the ground, wandering; a scarab sometimes stops (it's looking for dung to roll).
          if (b.timer <= 0) { b.timer = 1 + Math.random() * 3; b.walk = Math.random() < 0.75; b.turn = (Math.random() - 0.5) * 2; }
          if (b.walk) { b.yaw += b.turn * dt; const nx = b.x + Math.sin(b.yaw) * dt * 0.12, nz = b.z + Math.cos(b.yaw) * dt * 0.12; if (Math.hypot(nx - b.hx, nz - b.hz) < 1.8) { b.x = nx; b.z = nz; } else b.yaw += Math.PI * dt; }
          const g = groundY(Math.floor(b.x), Math.floor(b.z)); b.y = g + 0.002; b.pitch = 0; b.roll = b.walk ? Math.sin(t * 18 + b.ph) * 0.06 : 0;
          if (Math.hypot(b.x - P.x, b.z - P.z) > 14) { hide(b); break; }
          body(b, 2.2);
          break;
        }
        case 'grasshopper': {
          // Sits still, then springs away in an arc, often when you come near.
          if (b.hop == null && (b.timer <= 0 || Math.hypot(b.x - P.x, b.z - P.z) < 1.4)) { b.hop = 0; b.yaw = Math.random() * 6.3; b.from = [b.x, b.z]; b.timer = 2 + Math.random() * 5; }
          const g = groundY(Math.floor(b.x), Math.floor(b.z));
          if (b.hop != null) {
            b.hop += dt / 0.45; const k = Math.min(1, b.hop), dist = 1.1;
            b.x = b.from[0] + Math.sin(b.yaw) * dist * k; b.z = b.from[1] + Math.cos(b.yaw) * dist * k;
            if (Math.hypot(b.x - b.hx, b.z - b.hz) > 4) { b.hx = b.x; b.hz = b.z; }
            b.y = groundY(Math.floor(b.x), Math.floor(b.z)) + Math.sin(Math.PI * k) * 0.45; b.pitch = (k - 0.5) * 0.8;
            if (k >= 1) b.hop = null;
          } else { b.y = g + 0.002; b.pitch = 0; }
          if (Math.hypot(b.x - P.x, b.z - P.z) > 14) { hide(b); break; }
          body(b, 1.8);
          break;
        }
      }
    }
    for (const m of meshes) m.instanceMatrix.needsUpdate = true;
  }
  return { update, bugs };
}

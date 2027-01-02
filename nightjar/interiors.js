// Ways inside: shops to trade in, and skyscrapers with a lobby, a lift and a glass lounge on the real roof.
// Doors are chosen after the whole city has grown, so nothing here can move a building.
// Shops and the lobby are rooms kept far out past the sea (ROOM) and shown only while you are in one. Lounges are really up there.
import { THREE, Model, LIGHT, SURF, shared, clamp, rng } from './core.js';
import { NOMIRROR } from './render.js';
import { CELL, PLACES, districtAt } from './city.js';
import { Crowd } from './humans.js';

// ---- things to trade ----
export const GOODS = {
  noodles: { name: 'Noodle cup', d: 'Still warm.', base: 8 }, tea: { name: 'Smoked tea', d: 'Smells like a campfire.', base: 10 }, kite: { name: 'Paper kite', d: 'Nobody here remembers why.', base: 12 },
  gear: { name: 'Brass gear', d: 'It fits something, somewhere.', base: 14 }, fern: { name: 'Baby fern', d: 'Likes a chat.', base: 16 }, honey: { name: 'Rooftop honey', d: 'From bees on the ninetieth floor.', base: 18 },
  battery: { name: 'Glow battery', d: 'Hums when it is happy.', base: 20 }, boots: { name: 'Rain boots', d: 'Very popular, for some reason.', base: 22 }, record: { name: 'Old record', d: 'Crackles, then sings.', base: 24 },
  scarf: { name: 'Silk scarf', d: 'As long as a car.', base: 26 }, hand: { name: 'Robot hand', d: 'It waves.', base: 34 }, photo: { name: 'Blurry photo', d: 'Somewhere very bright.', base: 40 },
};
export const KINDS = {
  market: { name: 'Corner Market', hi: 'Come in, come in! Mind the puddle.', col: '#9fcbff', sells: ['noodles', 'tea', 'honey', 'kite'], wants: ['gear', 'boots', 'record'] },
  parts: { name: 'Spare Parts', hi: 'If it’s broken, I’ve got the other half.', col: '#5ea6ff', sells: ['gear', 'battery', 'hand'], wants: ['tea', 'fern', 'photo'] },
  garden: { name: 'The Green Room', hi: 'Shh. The ferns are sleeping.', col: '#8fe0c8', sells: ['fern', 'honey', 'tea'], wants: ['battery', 'kite', 'boots'] },
  curios: { name: 'Old Things', hi: 'Everything here belonged to somebody.', col: '#c4b8ff', sells: ['record', 'photo', 'kite'], wants: ['honey', 'scarf', 'hand'] },
  clothes: { name: 'Fine and Dry', hi: 'You’re dripping on the marble.', col: '#eaf4ff', sells: ['scarf', 'boots'], wants: ['noodles', 'record', 'fern'] },
};
const TOWERS = ['Pearl Needle', 'Northlight', 'Silver Heron', 'The Long Window', 'Coldwater House', 'Ninth Cloud', 'Glass Orchard', 'Quiet Tower', 'Tall Story'];
export const BAG = 8;
const hash = (a, b) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };
// What a shop charges you, and what it pays you. It never pays more than it charges for the same thing.
export function price(shop, id) {
  const K = KINDS[shop.kind], n = Object.keys(GOODS).indexOf(id), b = GOODS[id].base, v = .9 + hash(shop.i + 1, n + 1) * .2, sells = K.sells.includes(id), wants = K.wants.includes(id);
  return { cost: sells ? Math.round(b * v) : null, pays: Math.max(1, sells ? Math.floor(b * v * .6) : wants ? Math.round(b * 1.5 * v) : Math.round(b * .75 * v)), wants };
}

// ---- choosing the doors ----
export function planDoors(city, { rings = [], keep = [] } = {}) {
  const boxes = new Set(); for (const a of city.grid.values()) for (const b of a) boxes.add(b);
  const taken = new Set(Object.values(PLACES).map(p => p.join())); taken.add('-4,-4');
  const clear = (x, z, ax, az) => [1, 1.8, 2.6].every(o => !city.inside(x + ax * o, 1, z + az * o, .55)) && keep.every(k => Math.hypot(k[0] - x, k[2] - z) > 7);
  const SIDES = [[0, 1], [1, 0], [0, -1], [-1, 0]], doors = [];
  // towers: the tallest first, well spread out, and never in the way of a race or the story
  const towers = []; for (const t of [...(city.tops || [])].sort((a, b) => b.top - a.top)) {
    if (towers.length >= TOWERS.length) break; const X = Math.round(t.x / CELL) * CELL, Z = Math.round(t.z / CELL) * CELL, size = clamp(t.w + 7, 20, 30);
    if (t.top < 135 || t.top > 480 || Math.hypot(t.x, t.z + 480) < 150 || Math.hypot(t.x + 320, t.z + 320) < 95 || towers.some(o => Math.hypot(o.x - t.x, o.z - t.z) < 190)) continue;
    if (rings.some(p => Math.abs(p[0] - t.x) < size / 2 + 16 && Math.abs(p[2] - t.z) < size / 2 + 16 && p[1] > t.top - 14 && p[1] < t.top + 26)) continue;
    let door = null; for (const [ax, az] of SIDES) for (const k of [2.86, -2.86, 8.58, -8.58, 14.3, -14.3]) { const x = X + ax * 28 + az * k, z = Z + az * 28 + ax * k; if (!door && clear(x, z, ax, az)) door = { x, z, ax, az }; }
    if (door) towers.push({ ...t, size, door });
  }
  towers.forEach((t, i) => doors.push({ type: 'tower', i, name: TOWERS[i], floors: Math.round(t.top / 3.7), ...t.door, tower: t }));
  // shops: on walls that face a pavement
  const spots = []; for (const b of boxes) {
    const w = b.x1 - b.x0, d = b.z1 - b.z0, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, i = Math.round(cx / CELL), j = Math.round(cz / CELL); if (Math.abs(b.y0) > .01 || b.y1 < 7 || w < 11 || d < 11 || w > 55 || d > 55 || Math.abs(i) > 12 || j < -12 || j > 8 || taken.has(i + ',' + j) || districtAt(i, j) === 'marrow') continue;
    for (const [ax, az] of SIDES) { const x = ax > 0 ? b.x1 : ax < 0 ? b.x0 : cx, z = az > 0 ? b.z1 : az < 0 ? b.z0 : cz, off = Math.abs(ax ? x - i * CELL : z - j * CELL); if (off > 21 && off < 29 && clear(x, z, ax, az)) spots.push({ x, z, ax, az, r: hash(x, z) }); }
  }
  spots.sort((a, b) => a.r - b.r); const shops = [], far = (s, n) => shops.every(o => Math.hypot(o.x - s.x, o.z - s.z) > n), names = Object.keys(KINDS), add = s => { if (s) shops.push(s); };
  for (const [hx, hz] of [[240, 250], [0, 170], [-560, 60], [570, 170]]) add([...spots].filter(s => far(s, 50)).sort((a, b) => Math.hypot(a.x - hx, a.z - hz) - Math.hypot(b.x - hx, b.z - hz))[0]);
  for (const s of spots) { if (shops.length >= 32) break; if (far(s, 120)) add(s); }
  shops.forEach((s, i) => { const kind = names[i % names.length]; doors.push({ type: 'shop', i, kind, name: KINDS[kind].name, ...s }); });
  for (const q of doors) dressDoor(city, q); return doors;
}
function dressDoor(city, q) {
  const { x, z, ax, az } = q, big = q.type === 'tower', W = big ? 4 : 2.8, H = 3.3, B = (st, t, y, o, w, h, d, opt) => city.put(st, x + ax * o + az * t, y, z + az * o + ax * t, ax ? d : w, h, ax ? w : d, opt);
  B(6, 0, .06, .10, W, H - .1, .16, { col: '#6f9bd0', glow: .22 }); for (const s of [-1, 1]) { B(0, s * (W / 2 + .16), 0, .22, .32, H + .25, .6, { col: '#c8d0d8' }); B(6, s * (W / 2 - .06), 0, .24, .06, H, .1, { col: '#eaf4ff', glow: 2.6 }); }
  B(0, 0, .05, .2, .09, H - .1, .1, { col: '#12171d' }); B(0, 0, H, .3, W + .64, .3, .9, { col: '#c8d0d8' }); B(6, 0, H - .05, .55, W, .06, .1, { col: '#eaf4ff', glow: 2.8 }); B(0, 0, 0, 1.1, W + .4, .04, 1.9, { col: '#1a222b' });
  city.light(x + ax * 2.5, z + az * 2.5, '#dcecff', 15, .9);
}

// ---- how the insides are lit: two strips of light in the ceiling, and their reflection in the floor ----
const RV = 'attribute vec3 color;attribute float glow,part;varying vec3 vC,vN,vP;varying float vG,vK;void main(){vC=color;vG=glow;vK=part;vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*p;}';
const RF = LIGHT + SURF + /* glsl */`
varying vec3 vC,vN,vP;varying float vG,vK;uniform vec3 uMid,uSize,uWarm;
float strip(vec2 q){vec2 s=uSize.xz;return smoothstep(.55,.10,abs(abs(q.x)-s.x*.25))*smoothstep(s.y*.44,s.y*.36,abs(q.y));}
void main(){
  vec3 n=normalize(vN)*(gl_FrontFacing?1.:-1.),V=normalize(cameraPosition-vP),p=vP-uMid,alb=vC;float rough=.55;
  vec3 a=abs(n);vec2 u=(a.y>.5?vP.xz:a.x>.5?vP.zy:vP.xy)/2.4,dx=dFdx(u),dy=dFdy(u);
  if(vK>.5){float l=vK<1.5?0.:vK<2.5?3.:1.;vec3 d=surfC(u,l,dx,dy),r=surfN(u,l,dx,dy);alb*=pow(d,vec3(l<.5?2.2:1.5));rough=r.z*(l>2.5||a.y<.5?1.:.55);vec3 T=a.x>.5?vec3(0,0,1):vec3(1,0,0),Bt=a.y>.5?vec3(0,0,1):vec3(0,1,0);n=normalize(n+(T*r.x+Bt*r.y)*.35);}
  vec3 L=vec3(.085,.095,.115)+uWarm*.05;
  for(int i=0;i<2;i++){float sx=(i==0?-1.:1.)*uSize.x*.25;vec3 q=vec3(sx,uSize.y-.1,clamp(p.z,-uSize.z*.4,uSize.z*.4))-p;float d=dot(q,q);q/=sqrt(d+.001);L+=vec3(.93,.97,1.)*(max(dot(n,q)*.8+.2,0.))*1.5/(1.+d*.11);}
  L+=uWarm*.5*exp(-length(p-vec3(0.,1.4,-uSize.z*.38))*.55); L*=mix(.55,1.,smoothstep(0.,.7,p.y))*mix(.7,1.,smoothstep(0.,1.2,min(uSize.x*.5-abs(p.x),uSize.z*.5-abs(p.z))+.35));
  vec3 c=alb*L;vec3 R=reflect(-V,n);float f=.04+.96*pow(1.-max(dot(n,V),0.),5.);
  if(R.y>.02){vec3 h=p+R*(uSize.y-p.y)/R.y;c+=vec3(.9,.96,1.)*strip(h.xz)*(f*1.6+.05)*(1.-rough*.8);}
  c+=vec3(.05,.08,.12)*f*(1.-rough)+uFlash*alb*.25+alb*uDawn*.18+vC*vG;
  gl_FragColor=vec4(fogged(c,vP),1.);}`;
const roomMat = (mid, size, warm) => new THREE.ShaderMaterial({ uniforms: shared({ uMid: { value: new THREE.Vector3(...mid) }, uSize: { value: new THREE.Vector3(...size) }, uWarm: { value: new THREE.Color(warm) } }), vertexShader: RV, fragmentShader: RF, side: THREE.DoubleSide });
const glassMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec3 n,p;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;n=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: 'varying vec3 n,p;void main(){vec3 v=normalize(cameraPosition-p);float f=pow(1.-abs(dot(normalize(n),v)),4.);float d=exp(-length(cameraPosition-p)*.004);gl_FragColor=vec4((vec3(.002,.005,.008)+vec3(.05,.09,.14)*f)*d,1.);}' });
function label(text, col, w) {
  const c = document.createElement('canvas'); c.width = 768; c.height = 128; const x = c.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'middle'; x.letterSpacing = '8px'; let s = 84; do { x.font = `600 ${s}px "Saira Condensed", "Arial Narrow", sans-serif`; s -= 4; } while (x.measureText(text).width > 720); x.shadowColor = col; x.shadowBlur = 16; x.fillStyle = '#fff'; x.fillText(text, 384, 68);
  const t = new THREE.CanvasTexture(c), m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 6), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: t }, c: { value: new THREE.Color(col) } }, vertexShader: 'varying vec2 u;varying float d;void main(){u=uv;vec4 v=modelViewMatrix*vec4(position,1.);d=-v.z;gl_Position=projectionMatrix*v;}', fragmentShader: 'uniform sampler2D t;uniform vec3 c;varying vec2 u;varying float d;void main(){vec4 q=texture2D(t,u);gl_FragColor=vec4(mix(c,vec3(1.),q.a*q.a)*q.a*1.7*exp(-d*.006),1.);}' })); return m;
}
// One small model for each thing on sale
function item(m, id, x, y, z, k = 1) {
  const at = (a, b, c) => [x + a * k, y + b * k, z + c * k];
  ({ noodles: () => m.cyl(.13 * k, .09 * k, .22 * k, { at: at(0, .11, 0), color: '#e8eef4' }, 14).cyl(.135 * k, .135 * k, .03 * k, { at: at(0, .23, 0), color: '#3d8dff' }, 14), tea: () => m.box(.2 * k, .26 * k, .14 * k, { at: at(0, .13, 0), color: '#1c3a52' }).box(.21 * k, .08 * k, .15 * k, { at: at(0, .15, 0), color: '#dfe8f0' }),
    kite: () => m.box(.3 * k, .3 * k, .015, { at: at(0, .24, 0), rot: [0, 0, Math.PI / 4], color: '#8fc4ff' }), gear: () => { m.ring(.11 * k, .035 * k, { at: at(0, .15, 0), color: '#a98a52' }, 18); for (let i = 0; i < 8; i++) m.box(.05 * k, .05 * k, .05 * k, { at: at(Math.cos(i * .785) * .16, .15 + Math.sin(i * .785) * .16, 0), rot: [0, 0, i * .785], color: '#a98a52' }); },
    fern: () => { m.cyl(.09 * k, .065 * k, .13 * k, { at: at(0, .065, 0), color: '#dfe5ea' }, 12); for (let i = 0; i < 9; i++) { const a = i * .7; m.ball(.1 * k, { at: at(Math.cos(a) * .09, .22 + (i % 3) * .05, Math.sin(a) * .09), rot: [0, -a, .7], scale: [1.2, .12, .35], color: i % 2 ? '#3f7a5c' : '#2f6049' }, 7, 5); } },
    honey: () => m.cyl(.09 * k, .09 * k, .18 * k, { at: at(0, .09, 0), color: '#d08a24', glow: .18 }, 14).cyl(.08 * k, .08 * k, .04 * k, { at: at(0, .2, 0), color: '#f0f4f8' }, 14), battery: () => m.cyl(.07 * k, .07 * k, .26 * k, { at: at(0, .13, 0), color: '#1b232c' }, 14).cyl(.073 * k, .073 * k, .07 * k, { at: at(0, .16, 0), color: '#5eb4ff', glow: 1.6 }, 14),
    boots: () => { for (const s of [-1, 1]) m.cyl(.055 * k, .055 * k, .24 * k, { at: at(s * .08, .14, 0), color: '#2a5fae' }, 10).box(.11 * k, .07 * k, .2 * k, { at: at(s * .08, .035, .05), color: '#234f92' }); }, record: () => m.cyl(.17 * k, .17 * k, .015, { at: at(0, .18, 0), rot: [1.35, 0, 0], color: '#0c0f13' }, 26).cyl(.055 * k, .055 * k, .02, { at: at(0, .18, .006), rot: [1.35, 0, 0], color: '#8fc4ff' }, 16),
    scarf: () => { for (let i = 0; i < 3; i++) m.box(.3 * k, .05 * k, .2 * k, { at: at(0, .03 + i * .055, 0), color: ['#dfe8f4', '#6f9dff', '#27406e'][i] }); }, hand: () => { m.box(.14 * k, .15 * k, .05 * k, { at: at(0, .13, 0), color: '#b8c2cc' }); for (let i = 0; i < 4; i++) m.cyl(.014 * k, .014 * k, .14 * k, { at: at(-.05 + i * .034, .27, 0), color: '#8b97a3' }, 6); m.cyl(.045 * k, .045 * k, .06 * k, { at: at(0, .03, 0), color: '#39424c' }, 10); },
    photo: () => m.box(.24 * k, .28 * k, .02, { at: at(0, .16, 0), rot: [-.15, 0, 0], color: '#eef3f7' }).box(.19 * k, .18 * k, .024, { at: at(0, .18, .002), rot: [-.15, 0, 0], color: '#e9c98a', glow: .35 }) })[id]();
}
const ROOM = [3000, 2, 3000], stoneW = '#cfd7df', dark = '#141a21';
export class Interiors {
  constructor(scene, city, doors) {
    this.scene = scene; this.city = city; this.doors = doors; this.rooms = {}; this.lounges = []; this.signs = [];
    for (const q of doors) { const m = label(q.name, q.type === 'shop' ? KINDS[q.kind].col : '#8fc4ff', q.type === 'shop' ? 4.2 : 5.4); m.position.set(q.x + q.ax * .95, 3.95, q.z + q.az * .95); m.rotation.y = Math.atan2(q.ax, q.az); m.layers.enable(0); scene.add(m); this.signs.push(m); if (q.type === 'tower') this.lounge(q); }
    Object.keys(KINDS).forEach((k, i) => this.shop(k, i)); this.lobby();
    const fig = (who, coat, hair, skin) => { const f = new Crowd(1, { who }); f.look(0, { coat, skin, leg: '#14181d', hair, umb: '#8fc4ff' }); f.mesh.visible = false; scene.add(f.mesh); return f; };
    this.keepers = [fig('crowd_f1', '#26405e', '#1c1410', '#c89474'), fig('crowd_m1', '#2a3038', '#2a2220', '#8a5a3e'), fig('crowd_f2', '#c9d2da', '#4a3020', '#dcae92')];
  }
  mesh(m, mat, at) { const q = new THREE.Mesh(m.build(), mat); q.position.set(...at); q.layers.set(NOMIRROR); this.scene.add(q); return q; }
  shell(m, W, H, D, wall, floor) { // floor, ceiling, walls with a doorway, and the two strips of light
    m.box(W, .2, D, { at: [0, -.1, 0], color: floor, part: 2 }).box(W, .2, D, { at: [0, H + .1, 0], color: '#2a323b' }); for (const s of [-1, 1]) m.box(.2, H, D, { at: [s * (W / 2 + .1), H / 2, 0], color: wall, part: 1 }).box(.05, .06, D, { at: [s * (W / 2 - .03), .03, 0], color: '#dcecff', glow: 1.2 }).box(.32, .05, D * .8, { at: [s * W * .25, H - .03, 0], color: '#eef6ff', glow: 3.2 });
    m.box(W, H, .2, { at: [0, H / 2, -D / 2 - .1], color: wall, part: 1 }); const g = (W - 3) / 2; for (const s of [-1, 1]) m.box(g, H, .2, { at: [s * (1.5 + g / 2), H / 2, D / 2 + .1], color: wall, part: 1 }); m.box(3, H - 3, .2, { at: [0, 3 + (H - 3) / 2, D / 2 + .1], color: wall, part: 1 }).box(3, 3, .05, { at: [0, 1.5, D / 2 + .25], color: '#1c3f74', glow: .5 }).box(.06, 3, .1, { at: [0, 1.5, D / 2 + .16], color: '#c8d0d8' }); for (const s of [-1, 1]) m.box(.08, 3, .12, { at: [s * 1.5, 1.5, D / 2 - .02], color: '#eaf4ff', glow: 1.8 });
  }
  walls(c, W, H, D, solids) { const [x, y, z] = c, S = (a, b, d, e, f, g) => this.city.solid(x + a, y + b, z + d, x + e, y + f, z + g); S(-W / 2 - 1, -1, -D / 2 - 1, W / 2 + 1, 0, D / 2 + 1); S(-W / 2 - 1, H, -D / 2 - 1, W / 2 + 1, H + 1, D / 2 + 1); S(-W / 2 - 1, 0, -D / 2 - 1, -W / 2, H, D / 2 + 1); S(W / 2, 0, -D / 2 - 1, W / 2 + 1, H, D / 2 + 1); S(-W / 2, 0, -D / 2 - 1, W / 2, H, -D / 2); S(-W / 2, 0, D / 2, W / 2, H, D / 2 + 1); for (const s of solids) S(...s); }
  shop(kind, i) {
    const K = KINDS[kind], W = 13, H = 4.4, D = 12, c = [ROOM[0] + i * 50, ROOM[1], ROOM[2]], m = new Model(), r = rng(900 + i), solids = [[-2.9, 0, -3.1, 2.9, 1.1, -2.1]]; this.shell(m, W, H, D, stoneW, '#98a2ad');
    m.box(5.8, 1, 1, { at: [0, .5, -2.6], color: '#1c242d', part: 1 }).box(6, .09, 1.15, { at: [0, 1.05, -2.6], color: '#e4eaf0', part: 1 }).box(5.8, .05, .04, { at: [0, .9, -2.08], color: K.col, glow: 2.2 }).box(.5, .34, .05, { at: [1.9, 1.3, -2.7], rot: [-.25, 0, 0], color: dark }).box(.44, .27, .02, { at: [1.9, 1.3, -2.66], rot: [-.25, 0, 0], color: '#6fb4ff', glow: .9 });
    K.sells.forEach((g, n) => item(m, g, -2.2 + n * .95, 1.1, -2.5, 1.25));
    for (const s of [-1, 1]) { solids.push(s < 0 ? [-6.5, 0, -4.9, -5.8, 3, 3.1] : [5.8, 0, -4.9, 6.5, 3, 3.1]); m.box(.06, 2.9, 8, { at: [s * 6.44, 1.45, -.9], color: dark }); for (let y = 0; y < 4; y++) { m.box(.62, .05, 8, { at: [s * 6.15, .35 + y * .7, -.9], color: '#dde4ea', part: 1 }).box(.03, .03, 7.9, { at: [s * 5.86, .32 + y * .7, -.9], color: K.col, glow: 1.5 }); for (let k = 0; k < 15; k++) if (r.chance(.84)) item(m, K.sells[(Math.floor(k / 4) + y + (s > 0 ? 1 : 0)) % K.sells.length], s * (6.12 + r.range(-.05, .05)), .38 + y * .7, -4.6 + k * .53, r.range(.95, 1.15)); } }
    for (let k = 0; k < 9; k++) { item(m, K.sells[k % K.sells.length], -3.6 + k * .9, 2.35, -5.7, 1.3); } m.box(8.4, .06, .5, { at: [0, 2.3, -5.75], color: '#dde4ea' }).box(8.4, .04, .04, { at: [0, 2.26, -5.5], color: K.col, glow: 2 });
    for (const s of [-1, 1]) { solids.push([s * 2.9 - .8, 0, .7, s * 2.9 + .8, .8, 2.3]); m.box(1.6, .7, 1.6, { at: [s * 2.9, .35, 1.5], color: '#dfe5eb', part: 1 }).box(1.5, .03, 1.5, { at: [s * 2.9, .02, 1.5], color: '#eaf4ff', glow: 1 }); for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) item(m, K.sells[(a + (s > 0 ? 1 : 0)) % K.sells.length], s * 2.9 - .48 + a * .48, .7, 1.02 + b * .48, 1.15); }
    const q = this.mesh(m, roomMat(c, [W, H, D], K.col), c), sign = label(K.name, K.col, 5); sign.position.set(c[0], c[1] + 3.5, c[2] - 5.85); this.scene.add(sign); q.visible = sign.visible = false; this.walls(c, W, H, D, solids); this.rooms[kind] = { c, D, show: [q, sign], counter: [c[0], c[2] - 1.5], keeper: [c[0], c[1], c[2] - 3.7], who: i % 2 };
  }
  lobby() {
    const W = 20, H = 7.5, D = 18, c = [ROOM[0], ROOM[1], ROOM[2] + 60], m = new Model(), solids = [[-8.6, 0, -3.4, -4.4, 1.1, -2.4], [-2.2, 0, -9, 2.2, 7, -8.1]]; this.shell(m, W, H, D, '#d9e0e6', '#8b95a1');
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const z = -6.6 + k * 4.2, x = s * 8.9; m.box(.9, H, .9, { at: [x, H / 2, z], color: '#1b222a', part: 1 }).box(.05, H, .07, { at: [x - s * .47, H / 2, z], color: '#8fc4ff', glow: 1.3 }); solids.push([x - .45, 0, z - .45, x + .45, H, z + .45]); }
    m.box(4.2, 1, 1, { at: [-6.5, .5, -2.9], color: '#eef2f5', part: 1 }).box(4.4, .08, 1.15, { at: [-6.5, 1.05, -2.9], color: dark }).box(4.2, .04, .04, { at: [-6.5, .12, -2.38], color: '#5ea6ff', glow: 2.4 });
    m.box(4.4, 3.9, .5, { at: [0, 1.95, -8.75], color: '#222b35', part: 1 }); for (const s of [-1, 1]) m.box(1.45, 3, .06, { at: [s * .74, 1.55, -8.46], color: '#a9b6c2' }).box(.07, 3.3, .1, { at: [s * 1.6, 1.65, -8.44], color: '#eaf4ff', glow: 2.6 }); m.box(3.3, .07, .1, { at: [0, 3.3, -8.44], color: '#eaf4ff', glow: 2.6 }).box(.9, .34, .05, { at: [0, 3.6, -8.45], color: '#3d8dff', glow: 1.6 });
    for (const s of [-1, 1]) { const x = s * 4.6 + .6, z = 3.6; solids.push([x - 1.5, 0, z - .6, x + 1.5, .8, z + .6]); m.box(3, .42, 1.1, { at: [x, .3, z], color: '#27313c' }).box(3, .6, .25, { at: [x, .72, z + s * .0 + .5], color: '#2f3b48' }).box(2.9, .04, 1, { at: [x, .05, z], color: '#8fc4ff', glow: .9 }); }
    solids.push([5.2, 0, -4.4, 7.4, 1.3, -2.2]); m.cyl(1.1, 1.1, .5, { at: [6.3, .25, -3.3], color: '#e4eaf0', part: 1 }, 28); for (let k = 0; k < 70; k++) { const a = k * 2.4, R = .2 + (k % 7) * .13; m.ball(.3, { at: [6.3 + Math.cos(a) * R, .8 + (k % 11) * .17, -3.3 + Math.sin(a) * R], rot: [k, -a, .8], scale: [1.1, .08, .34], color: ['#2f6a50', '#3c8062', '#245543'][k % 3] }, 6, 4); }
    for (let k = 0; k < 46; k++) { const a = k * 2.39996, R = 2.2 * Math.sqrt(k / 46); m.cyl(.018, .018, .5 + (k % 5) * .22, { at: [Math.cos(a) * R, H - .5 - (k % 9) * .16, Math.sin(a) * R], color: '#dcecff', glow: 1.8 }, 5); }
    const q = this.mesh(m, roomMat(c, [W, H, D], '#8fc4ff'), c), sign = label('LUMEN WELCOMES YOU', '#8fc4ff', 7); sign.position.set(c[0], c[1] + 5.3, c[2] - 8.8); this.scene.add(sign); q.visible = sign.visible = false; this.walls(c, W, H, D, solids); this.rooms.lobby = { c, D, show: [q, sign], counter: [c[0] - 6.5, c[2] - 1.9], keeper: [c[0] - 6.5, c[1], c[2] - 3.9], lift: [c[0], c[2] - 7.4], who: 0 };
  }
  // A glass room on the tower's roof. The lift comes up through the middle; one side opens onto a balcony you can glide from.
  lounge(q) {
    const t = q.tower, S = t.size / 2, R = S - 3.4, H = 4.6, F = t.top + 6, c = [t.x, F, t.z], m = new Model(), G = new Model(), so = (a, b, d, e, f, g) => this.city.solid(t.x + a, F + b, t.z + d, t.x + e, F + f, t.z + g);
    m.box(S * 2, .6, S * 2, { at: [0, -.3, 0], color: '#8d98a4', part: 2 }).box(S * 2 + .1, .08, S * 2 + .1, { at: [0, -.5, 0], color: '#dcecff', glow: 1.8 }).box(R * 2 + .8, .4, R * 2 + .8, { at: [0, H + .2, 0], color: '#cfd7df' }).box(R * 2 + .9, .07, R * 2 + .9, { at: [0, H + .03, 0], color: '#eaf4ff', glow: 1.1 }).box(R * 2 + .4, .04, R * 2 + .4, { at: [0, H - .02, 0], color: '#232b34' }); so(-S, -.6, -S, S, 0, S); so(-R - .4, H, -R - .4, R + .4, H + .4, R + .4);
    for (const s of [-1, 1]) m.box(.32, .05, R * 1.6, { at: [s * R * .5, H - .06, 0], color: '#eef6ff', glow: 2 }); m.box(3, H, 3, { at: [0, H / 2, 0], color: '#dfe5eb', part: 1 }); so(-1.5, 0, -1.5, 1.5, H, 1.5); for (const s of [-1, 1]) m.box(.9, 2.7, .06, { at: [s * .46, 1.35, 1.53], color: '#8d9aa6' }).box(.06, 2.9, .08, { at: [s * 1, 1.45, 1.54], color: '#eaf4ff', glow: 2.4 });
    for (const s of [-1, 1]) { G.box(.05, H, R * 2, { at: [s * R, H / 2, 0] }); so(s * R - .1, 0, -R, s * R + .1, H, R); } G.box(R * 2, H, .05, { at: [0, H / 2, -R] }); so(-R, 0, -R - .1, R, H, -R + .1); const g = R - 1.8; for (const s of [-1, 1]) { G.box(g, H, .05, { at: [s * (1.8 + g / 2), H / 2, R] }); s < 0 ? so(-R, 0, R - .1, -1.8, H, R + .1) : so(1.8, 0, R - .1, R, H, R + .1); m.box(.1, H, .14, { at: [s * 1.8, H / 2, R], color: '#eaf4ff', glow: 1.2 }); }
    for (const a of [-1, 1]) for (const b of [-1, 1]) m.box(.22, H, .22, { at: [a * R, H / 2, b * R], color: '#cfd7df' }); for (const s of [-1, 1]) { G.box(.04, .95, S * 2, { at: [s * (S - .1), .48, 0] }).box(S * 2, .95, .04, { at: [0, .48, s * (S - .1)] }); m.box(.08, .06, S * 2, { at: [s * (S - .1), .98, 0], color: '#dbe2e9' }).box(S * 2, .06, .08, { at: [0, .98, s * (S - .1)], color: '#dbe2e9' }); } so(-S, 0, -S, -S + .2, 1, S); so(S - .2, 0, -S, S, 1, S); so(-S, 0, -S, S, 1, -S + .2); so(-S, 0, S - .2, S, 1, S);
    const bx = -R + 1.9; m.box(.8, 1.05, 4.4, { at: [bx, .53, 0], color: dark, part: 1 }).box(.95, .07, 4.6, { at: [bx, 1.09, 0], color: '#e4eaf0', part: 1 }).box(.04, .05, 4.4, { at: [bx + .42, .95, 0], color: '#5ea6ff', glow: 2.4 }); so(bx - .4, 0, -2.2, bx + .4, 1.12, 2.2); for (let k = 0; k < 4; k++) m.cyl(.2, .2, .08, { at: [bx + .95, .72, -1.6 + k * 1.05], color: '#cdd6de' }, 14).cyl(.03, .03, .7, { at: [bx + .95, .35, -1.6 + k * 1.05], color: '#8d9aa6' }, 6); for (let k = 0; k < 6; k++) m.cyl(.045, .05, .26, { at: [bx - .05, 1.26, -1.9 + k * .3], color: ['#3d8dff', '#dcecff', '#9fcbff'][k % 3], glow: .5 }, 8);
    for (const z of [-R * .55, R * .5]) { const x = R - 1.9; m.box(1.1, .42, 2.6, { at: [x, .28, z], color: '#dbe2e9' }).box(.28, .6, 2.6, { at: [x - .55, .7, z], color: '#c4cdd6' }); so(x - .6, 0, z - 1.3, x + .6, .8, z + 1.3); }
    const tx = R - 1, tz = R - 1; m.cyl(.03, .05, 1.2, { at: [tx, .6, tz], color: '#39424c' }, 8).cyl(.09, .13, .95, { at: [tx, 1.35, tz], rot: [1.25, .78, 0], color: '#e4eaf0' }, 16).ring(.11, .02, { at: [tx - .31, 1.5, tz - .31], color: '#5ea6ff', glow: 1.6 }, 16);
    const mat = roomMat(c, [R * 2, H, R * 2], '#6fb4ff'), a = this.mesh(m, mat, c), b = this.mesh(G, glassMat, c); this.lounges.push({ q, c, R, S, H, show: [a, b], lift: [t.x, t.z + 2.5], bar: [t.x + bx + 1, t.z], keeper: [t.x + bx - .85, F, t.z], scope: [t.x + tx, t.z + tz] });
  }
  at(p) { return this.lounges.find(l => Math.abs(p.x - l.c[0]) < l.S && Math.abs(p.z - l.c[2]) < l.S && p.y > l.c[1] - .5 && p.y < l.c[1] + l.H) || null; }
  covered(p) { const l = this.at(p); return !!l && Math.abs(p.x - l.c[0]) < l.R && Math.abs(p.z - l.c[2]) < l.R; }
  enter(key) { const r = this.rooms[key]; for (const k in this.rooms) for (const o of this.rooms[k].show) o.visible = this.rooms[k] === r; return r; }
  leave() { for (const k in this.rooms) for (const o of this.rooms[k].show) o.visible = false; }
  update(t, cam, room, look) {
    for (const m of this.signs) m.visible = m.position.distanceTo(cam) < 420; let l = null, best = 160; if (!room) for (const q of this.lounges) { const d = Math.hypot(q.c[0] - cam.x, q.c[1] - cam.y, q.c[2] - cam.z); if (d < best) { best = d; l = q; } }
    this.keepers.forEach((f, i) => { const k = room ? (room.who === i ? room.keeper : null) : i === 2 && l ? l.keeper : null; f.mesh.visible = !!k; if (!k) return; const face = Math.atan2(look.x - k[0], look.z - k[2]), rest = room ? 0 : Math.PI / 2, near = Math.hypot(look.x - k[0], look.z - k[2]) < 7; f.pose(0, k[0], k[1], k[2], near ? face : rest, t * 1.1, .012, 0, 0); f.flush(); });
  }
}

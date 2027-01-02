// The future, in gadgets: the grapple line, hologram replays, hacked billboards, the drone show, the Wardens.
import { THREE, Model, shared, LIGHT, rng, clamp, damp, angDiff, TAU, pxScale } from './core.js';
import { makeWarden, makeSentry } from './cars.js';
import { lamplingGeo } from './models.js';

// ---- call signs: picked from a list, so nobody ever types a real name ----
export const WORDS = ['NOVA', 'ROOK', 'EMBER', 'COMET', 'ONYX', 'VOLT', 'RAVEN', 'PIXEL', 'STORM', 'ATLAS', 'JINX', 'ZERO', 'BLAZE', 'ORBIT', 'FROST', 'TURBO', 'LYNX', 'COBALT', 'ECHO', 'VIPER', 'MANGO', 'WAFFLE'];
export const newCall = () => `${WORDS[Math.floor(Math.random() * WORDS.length)]}-${1 + Math.floor(Math.random() * 98)}`;
export const goodCall = c => { const m = /^([A-Z]+)-(\d{1,2})$/.exec(c || ''); return !!m && WORDS.includes(m[1]); };

// ---- who is that? (shown when you look at people through the goggles) ----
const MEN = ['Milo', 'Bram', 'Otto', 'Kofi', 'Tariq', 'Jun', 'Amos', 'Ravi', 'Marco', 'Dex'], WOMEN = ['Ada', 'Suki', 'Ines', 'Zadie', 'Lena', 'Petra', 'Nell', 'Rosa', 'Thea', 'Cleo'], LAST = ['Voss', 'Okafor', 'Lund', 'Marsh', 'Pike', 'Sato', 'Quist', 'Bell', 'Reyes', 'Thorn', 'Ng', 'Fell'];
const JOB = ['cloud mechanic', 'noodle engineer', 'dream repairer', 'robot dentist', 'neon plumber', 'umbrella tester', 'sky-lane painter', 'memory librarian', 'battery farmer', 'whale programmer', 'rain counter', 'elevator pilot'], MIND = ['is late for something', 'has never seen the sun', 'knows a secret about Halcyon', 'is thinking about dumplings', 'owes somebody a robot', 'has a cat in that coat', 'forgot why they came outside', 'is humming the tower’s note', 'used to race sky cars', 'has wet socks'], ROBO = ['Service unit', 'Courier unit', 'Night-shift unit'];
export function dossier(i, robot, woman) { const r = rng(i * 77 + 5); return robot ? [`${r.pick(ROBO)} ${100 + r.int(0, 899)}`, `Battery ${r.int(12, 99)}%`, r.pick(['counts raindrops for fun', 'dreams when it charges', 'wants to learn the trumpet', 'is pretending not to see you'])] : [`${r.pick(woman ? WOMEN : MEN)} ${r.pick(LAST)}`, r.pick(JOB), r.pick(MIND)]; }

// ---- hologram replays: what happened here last night ----
const ghostMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: shared({ k: { value: 1 } }), vertexShader: 'varying vec3 n,vP;void main(){n=mat3(modelMatrix)*normal;vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}', fragmentShader: LIGHT + 'varying vec3 n,vP;uniform float k;void main(){vec3 V=normalize(cameraPosition-vP);float f=pow(1.-abs(dot(normalize(n),V)),1.4);float s=.5+.5*sin(vP.y*70.-uTime*9.);float g=step(.08,h11(floor(uTime*14.)+floor(vP.y*9.)));gl_FragColor=vec4(vec3(.35,1.5,1.1)*(f*1.5+.15)*(.45+.55*s)*g*k*uSense,1.);}' });
export class Echo {
  constructor(scene) { const g = lamplingGeo(); this.g = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(g, ghostMat); m.visible = false; scene.add(m); return m; }); }
  hide() { this.g.forEach(m => { m.visible = false; }); }
  play(path, t) { const L = []; let tot = 0; for (let i = 1; i < path.length; i++) { const l = Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]); L.push(l); tot += l; } this.g.forEach((m, k) => { let d = (t * 2.3 - k * 1.5) % (tot + 9); if (d < 0) d += tot + 9; m.visible = d < tot; if (!m.visible) return; let i = 0; while (i < L.length - 1 && d > L[i]) d -= L[i++]; const a = path[i], b = path[i + 1], q = d / L[i]; m.position.set(a[0] + (b[0] - a[0]) * q, Math.abs(Math.sin(t * 9 + k)) * .13, a[1] + (b[1] - a[1]) * q); m.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]); }); }
}

// ---- billboards you can hijack ----
export class Hacks {
  constructor(scene, signs) {
    this.cv = document.createElement('canvas'); this.cv.width = this.cv.height = 512; this.tex = new THREE.CanvasTexture(this.cv); this.spots = [];
    const ads = signs.list.filter(s => s[0] === 'a' && s[3] > 22 && s[6] > 14); for (const a of ads) { if (this.spots.length >= 12) break; const [, , x, y, z, yaw, s] = a; if (this.spots.some(q => Math.hypot(q.x - x, q.z - z) < 110)) continue; this.spots.push({ x, y, z, yaw, s }); }
    const mat = new THREE.ShaderMaterial({ uniforms: shared({ t: { value: this.tex } }), vertexShader: 'varying vec2 v;varying vec3 vP;void main(){v=uv;vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}', fragmentShader: LIGHT + 'varying vec2 v;varying vec3 vP;uniform sampler2D t;void main(){float b=floor(v.y*26.);float j=step(.93,h11(b+floor(uTime*11.)))*.07*(h11(b+uTime)-.5);vec3 c=vec3(texture2D(t,v+vec2(j+.004,0.)).r,texture2D(t,v+vec2(j,0.)).g,texture2D(t,v+vec2(j-.004,0.)).b);gl_FragColor=vec4(fogged(c*c*2.2*(.85+.15*sin(v.y*600.)),vP),1.);}' });
    this.spots.forEach((q, i) => { q.i = i; const m = q.m = new THREE.Mesh(new THREE.PlaneGeometry(q.s, q.s), mat); m.position.set(q.x + Math.sin(q.yaw) * .12, q.y, q.z + Math.cos(q.yaw) * .12); m.rotation.y = q.yaw; m.visible = false; scene.add(m); });
  }
  paint(call) { const x = this.cv.getContext('2d'), [w, n] = call.split('-'); x.fillStyle = '#0a0206'; x.fillRect(0, 0, 512, 512); x.strokeStyle = '#ff3b5c'; x.lineWidth = 10; x.strokeRect(20, 20, 472, 472); x.fillStyle = '#ff3b5c'; for (let k = 0; k < 9; k++) x.fillRect(20, 60 + k * 50, 472, 2); x.textAlign = 'center'; x.textBaseline = 'middle'; let p = 180; const f = s => `600 ${s}px "Saira Condensed", Impact, sans-serif`; x.font = f(p); while (x.measureText(w).width > 430) x.font = f(p -= 8); x.fillStyle = '#f2f8ff'; x.fillText(w, 256, 180); x.font = f(150); x.fillStyle = '#58b4ff'; x.fillText(n, 256, 320); x.font = f(50); x.fillStyle = '#f2f8ff'; x.fillText('OWNS THE NIGHT', 256, 435); this.tex.needsUpdate = true; }
  show(list) { this.spots.forEach(q => { q.m.visible = list.includes(q.i); }); }
}

// ---- five hundred drones drawing pictures in the sky ----
export class Swarm {
  constructor(scene) {
    const n = this.n = 560, g = new THREE.BufferGeometry(); this.a = new THREE.BufferAttribute(new Float32Array(n * 3), 3); this.b = new THREE.BufferAttribute(new Float32Array(n * 3), 3); const s = new Float32Array(n); for (let i = 0; i < n; i++) s[i] = Math.random(); g.setAttribute('position', this.a); g.setAttribute('b', this.b); g.setAttribute('s', new THREE.BufferAttribute(s, 1));
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: shared({ m: { value: 0 }, uPx: pxScale, c: { value: new THREE.Color('#58b4ff') } }), vertexShader: 'attribute vec3 b;attribute float s;uniform float m,uTime,uPx;varying float q;void main(){float k=smoothstep(0.,1.,clamp(m*1.6-s*.6,0.,1.));vec3 p=mix(position,b,k);float w=sin(k*3.1416);p+=w*vec3(sin(s*40.),cos(s*53.)*.6,sin(s*71.))*22.;p+=vec3(sin(uTime+s*30.),cos(uTime*1.2+s*20.),0.)*.35;q=.75+.25*sin(uTime*5.+s*60.);vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=clamp(uPx*1.5/-v.z,1.5,16.);}', fragmentShader: 'varying float q;uniform vec3 c;uniform float uDawn;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*q*3.*smoothstep(1.,.2,r)*(1.-uDawn*.7),1.);}' });
    this.p = new THREE.Points(g, this.mat); this.p.frustumCulled = false; this.p.position.set(-10, 168, 30); scene.add(this.p); this.k = 0; this.t = 99; this.cols = ['#58b4ff', '#eaf4ff', '#8fd8ff', '#f2f8ff'];
  }
  text(t) { const c = document.createElement('canvas'); c.width = 340; c.height = 80; const x = c.getContext('2d', { willReadFrequently: true }); x.font = '600 84px "Saira Condensed", Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText(t, 170, 44, 330); const d = x.getImageData(0, 0, 340, 80).data, L = []; for (let v = 0; v < 80; v += 2) for (let u = 0; u < 340; u += 2) if (d[(v * 340 + u) * 4 + 3] > 130) L.push([(u - 170) * .5, (40 - v) * .5, 0]); return L; }
  shape(i, call) { const L = [], n = this.n; if (i === 0) return this.text(call); if (i === 1) { for (let k = 0; k < n; k++) { const y = 1 - 2 * (k + .5) / n, r = Math.sqrt(1 - y * y), a = k * 2.39996; L.push([Math.cos(a) * r * 24, y * 24, Math.sin(a) * r * 24]); } for (let k = 0; k < n; k += 3) { const a = k / n * TAU; L[k] = [Math.cos(a) * 42, Math.sin(a) * 9, Math.sin(a) * 42]; } return L; } if (i === 2) { for (let k = 0; k < n; k++) { const t = k / n * TAU * 6, e = Math.exp(Math.cos(t)) - 2 * Math.cos(4 * t) - Math.sin(t / 12) ** 5; L.push([Math.sin(t) * e * 14, Math.cos(t) * e * 12 - 8, 0]); } return L; } for (let k = 0; k < n; k++) { const a = k / n * TAU * 5, h = k / n; L.push([Math.cos(a + (k % 2) * Math.PI) * 17, h * 70 - 35, Math.sin(a + (k % 2) * Math.PI) * 17]); } return L; }
  update(dt, t, call) { this.t += dt; if (this.t > 15) { this.t = 0; this.a.array.set(this.b.array); const L = this.shape(this.k % 4, call); for (let i = 0; i < this.n; i++) { const p = L.length > this.n ? L[Math.floor((i * .6180339 % 1) * L.length)] : L[i % L.length]; this.b.array.set(p, i * 3); } this.a.needsUpdate = this.b.needsUpdate = true; this.mat.uniforms.c.value.set(this.cols[this.k % 4]); this.k++; } this.mat.uniforms.m.value = clamp(this.t / 4); }
}

// ---- the Wardens: Halcyon's pursuit craft. They can stop you, never hurt you. ----
export class Wardens {
  constructor(scene, city) { this.scene = scene; this.city = city; this.list = []; this.heat = 0; this.grab = 0; this.clear = 0; this.v = new THREE.Vector3(); this.w = new THREE.Vector3(); }
  raise(n, P) { this.heat = clamp(Math.max(this.heat, 0) + n, 0, 3); this.clear = 0; while (this.list.length < this.heat + 1) { const g = makeWarden(), a = Math.random() * TAU; g.position.set(P.x + Math.cos(a) * 150, Math.max(P.y + 30, this.city.top(P.x + Math.cos(a) * 150, P.z + Math.sin(a) * 150) + 8), P.z + Math.sin(a) * 150); this.scene.add(g); this.list.push({ g, vel: new THREE.Vector3(), stun: 0, a }); } }
  end() { for (const w of this.list) this.scene.remove(w.g); this.list.length = 0; this.heat = 0; this.grab = 0; this.clear = 0; }
  sees(a, b) { const d = a.distanceTo(b), n = Math.ceil(d / 4); for (let i = 1; i < n; i++) { const k = i / n; if (this.city.inside(a.x + (b.x - a.x) * k, a.y + 1 + (b.y - a.y) * k, a.z + (b.z - a.z) * k)) return false; } return true; }
  // returns 'caught', 'lost' or null
  update(dt, t, P, foot) {
    if (!this.heat) return null; let close = false, seen = false, near = 1e9; this.list.forEach((w, i) => {
      const g = w.g; if (w.stun > 0) { w.stun -= dt; g.rotation.z += dt * 5; g.beam.visible = false; g.position.y = Math.max(this.city.floor(g.position.x, g.position.z, g.position.y + 1) + 2, g.position.y - dt * 7); return; } g.beam.visible = true; const a = i * 1.57 + t * .25, want = this.v.set(P.x + Math.cos(a) * (foot ? 7 : 10), P.y + (foot ? 8 : 3) + i * 2.2, P.z + Math.sin(a) * (foot ? 7 : 10)).sub(g.position), d = want.length(), sp = foot ? 13 : Math.min(33 + this.heat * 5 + clamp((d - 120) / 80) * 12, 62); near = Math.min(near, d);
      want.multiplyScalar(Math.min(sp, d * 1.6) / Math.max(d, .01)); this.w.copy(g.position).addScaledVector(w.vel, .7); if (this.city.inside(this.w.x, this.w.y, this.w.z, 2.5)) want.y += 42; w.vel.lerp(want, 1 - Math.exp(-2.2 * dt)); g.position.addScaledVector(w.vel, dt); this.city.push(g.position, 1.6, 0, 2.5, .5); const f = this.city.floor(g.position.x, g.position.z, g.position.y + 2) + 1.5; if (g.position.y < f) g.position.y = f;
      g.rotation.set(0, g.rotation.y + angDiff(g.rotation.y, Math.atan2(P.x - g.position.x, P.z - g.position.z)) * Math.min(1, dt * 5), 0); g.beam.rotation.x = Math.atan2(g.position.y - P.y, Math.hypot(P.x - g.position.x, P.z - g.position.z)); if (d < (foot ? 9 : 12)) close = true; if (d < 150 && !seen && this.sees(g.position, P)) seen = true; });
    this.near = near; this.grab = clamp(this.grab + (close ? dt / 2.8 : -dt / 2)); this.clear = seen ? Math.max(0, this.clear - dt * 1.5) : this.clear + dt; if (this.grab >= 1) return 'caught'; if (this.clear > 4) return 'lost'; return null;
  }
}
// ---- searchlight sentries on Halcyon's decks ----
export class Sentries {
  constructor(scene, posts) { this.list = posts.map(([x, y, z, rx, rz, sp], i) => { const g = makeSentry(); scene.add(g); return { g, x, y, z, rx, rz, sp, i }; }); }
  show(v) { this.list.forEach(s => { s.g.visible = v; }); }
  update(t, P) { let hit = null; for (const s of this.list) { const a = t * s.sp + s.i * 2; s.g.position.set(s.x + Math.cos(a) * s.rx, s.y + 7.5, s.z + Math.sin(a * (s.i % 2 ? 1 : 2)) * s.rz); if (Math.hypot(P.x - s.g.position.x, P.z - s.g.position.z) < 2.3 && P.y > s.y - 1 && P.y < s.y + 6) hit = s; } return hit; }
}
// ---- lit ribbons of news running round the towers ----
export function tickers(scene, list) {
  const lines = ['HALCYON DRY AIR: BREATHE BETTER', 'LUMEN: 0 CRIMES TODAY. 0 YESTERDAY.', 'SKY LANE 9 IS SLOW TONIGHT', 'HAVE YOU SEEN THIS LAMPLING?', 'LUMEN: YOU ARE DOING WELL', 'WARDENS ARE WATCHING. SMILE!']; list.slice(0, 14).forEach(([x, y, z, w], i) => { const c = document.createElement('canvas'); c.width = 1024; c.height = 64; const q = c.getContext('2d'); q.fillStyle = '#050304'; q.fillRect(0, 0, 1024, 64); q.font = '600 54px "Saira Condensed", Impact, sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillStyle = ['#58b4ff', '#dcecff', '#eaf4ff'][i % 3]; q.fillText(lines[i % lines.length], 512, 36, 980); const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; const m = new THREE.Mesh(new THREE.CylinderGeometry(w * .76, w * .76, 7, 40, 1, true), new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: shared({ t: { value: t }, sp: { value: .03 + i % 3 * .012 } }), vertexShader: 'varying vec2 v;varying vec3 vP;void main(){v=uv;vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}', fragmentShader: LIGHT + 'varying vec2 v;varying vec3 vP;uniform sampler2D t;uniform float sp;void main(){vec2 u=vec2((gl_FrontFacing?v.x:1.-v.x)*2.+uTime*sp,v.y);vec3 c=texture2D(t,u).rgb;gl_FragColor=vec4(fogged(c*c*2.4*(gl_FrontFacing?1.:.12),vP),1.);}' })); m.position.set(x, y, z); scene.add(m); });
}

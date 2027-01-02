// Nightjar: the game itself. Walking, gliding, flying, the story, side jobs, saving.
import { THREE, U, clamp, lerp, damp, angDiff, rng, TAU, shared, lit } from './core.js';
import { Renderer, NOMIRROR, QUALITY } from './render.js';
import { City, DISTRICTS, districtOf, placePos, onLand, LAND, PLACES } from './city.js';
import { Crowd, makePip, lamplingGeo, makeMoth, flapMoth, makeBeam, ringGeo, ringMat, trinketGeo } from './models.js';
import { Model } from './core.js';
import { Life } from './life.js';
import { Input } from './input.js';
import { Audio } from './audio.js';
import { UI, $ } from './ui.js';
import { WHO, SITES, STEPS, ENDINGS, AFTER, CHAT, LOST, SHOP } from './story.js';

const SAVE = 'nightjar-save-1', PREF = 'nightjar-settings';
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const fresh = () => ({ v: 1, step: 0, ch: 0, glints: 0, found: [], up: {}, parcels: 0, nests: [], best: {}, sites: {}, masts: [], pads: [], ending: null, sun: false, paint: 0, umb: 0, pos: [8, 0, 166] });
const pref = Object.assign({ music: .6, sound: .8, sens: .5, read: false, q: null }, store.get(PREF));
const PAINTS = ['#4a63c9', '#c9443f', '#3f9a58', '#e0a52e', '#8a4fc0', '#e8dcc8', '#e0659a', '#33303f'], UMBS = ['#ffe14d', '#ff4fa3', '#b6ff3c', '#a56bff', '#ff6a4d', '#5dffb0'];
const V = (x, y, z) => new THREE.Vector3(x, y, z), v1 = V(0, 0, 0), v2 = V(0, 0, 0), v3 = V(0, 0, 0);

const RACES = [
  { name: 'Market Loop', t: 50, p: [[-200, 28, 120], [-120, 26, 120], [-40, 26, 120], [-40, 27, 200], [40, 26, 200], [120, 28, 200], [120, 26, 280], [120, 26, 360], [40, 28, 360], [-40, 26, 360], [-120, 27, 360], [-120, 26, 280], [-200, 28, 280], [-200, 28, 200]] },
  { name: 'Spindle Slalom', t: 50, p: [[120, 60, -40], [120, 78, -120], [40, 88, -120], [40, 100, -200], [40, 110, -280], [-40, 118, -280], [-120, 126, -280], [-120, 120, -360], [-200, 110, -360], [-200, 100, -440], [-280, 88, -440], [-280, 70, -360], [-280, 52, -280]] },
  { name: 'Harbour Dash', t: 44, p: [[-400, 14, 800], [-280, 9, 830], [-160, 16, 850], [-40, 8, 820], [80, 14, 850], [200, 9, 830], [320, 20, 800], [440, 40, 780], [440, 48, 680], [360, 44, 680], [280, 40, 680]] },
  { name: 'Up the Tower', t: 60, p: Array.from({ length: 15 }, (_, k) => [Math.cos(k * .9) * 99, 60 + k * 25, -480 + Math.sin(k * .9) * 99]) },
];
const NESTS = [[-640, 118, 360], [480, 44, 640], [720, 92, -640], [-160, 62, 440], [320, 70, 40]];
const POSTS = [[20, 0, 146], [-574, 0, 100], [574, 0, 186], [660, 0, -376], [-142, 0, 700]];

class Game {
  constructor() {
    this.S = Object.assign(fresh(), store.get(SAVE)); this.hasSave = !!store.get(SAVE); this.clock = 0; this.busy = false; this.mode = 'title'; this.cine = null; this.marksAll = [];
  }
  async boot() {
    const step = (t) => { $('load').textContent = t; return new Promise(r => setTimeout(r, 30)); };
    this.R = new Renderer($('view'), QUALITY[pref.q] ? pref.q : null); this.scene = this.R.scene; this.cam = this.R.cam;
    this.audio = new Audio(); Object.assign(this.audio.vol, { music: pref.music, sound: pref.sound }); this.ui = new UI(this.audio); this.ui.read = pref.read; this.input = new Input($('view')); this.input.sens = .4 + pref.sens * 1.2;
    await step('Building the towers…'); try { await Promise.race([document.fonts.load('40px "Tilt Neon"'), new Promise(r => setTimeout(r, 2500))]); } catch {}
    this.city = new City(this.scene); this.city.generate(); await step('Plugging in the neon…'); this.city.build();
    await step('Waking everyone up…'); this.life = new Life(this.scene, this.city, this.R.q.people); this.ui.prepMap(this.city); this.cast(); this.things();
    addEventListener('resize', () => this.R.resize()); this.wire(); this.applyStep(true);
    $('load').textContent = ''; $('play').disabled = false; $('play').textContent = this.hasSave ? 'Carry on' : 'Play'; $('fresh').hidden = !this.hasSave; $('play').focus();
    let last = performance.now(); const loop = now => { const dt = Math.min(.1, (now - last) / 1000); last = now; if (!this.frozen && !document.hidden) { this.frame(dt); this.R.render(); if (this.mode === 'play' && !document.hidden) this.R.pace(dt); } requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  }
  // ---- the people and things in the story ----
  cast() {
    const hero = this.hero = new Crowd(1, true); this.scene.add(hero.mesh); this.dress();
    this.pl = { pos: V(...this.S.pos), vel: V(0, 0, 0), yaw: 1, onFoot: true, ground: true, ph: 0, amp: 0, umb: 0, up: 0, air: 0 }; this.cy = -2.2; this.cp = .12; this.cd = 4.6; this.cpos = V(0, 3, 0);
    this.npcs = Object.entries(WHO).filter(([, w]) => w.at).map(([id, w], i) => ({ id, ...w, i, p: V(...w.at), face: w.yaw, chat: 0 })); this.folk = new Crowd(this.npcs.length); this.npcs.forEach((n, i) => this.folk.look(i, n.look)); this.scene.add(this.folk.mesh);
    this.pip = makePip(); this.scene.add(this.pip); this.pip.v = V(0, 0, 0); this.pip.hat.visible = !!this.S.up.hat;
    this.moth = makeMoth(); this.moth.paint.set(PAINTS[this.S.paint % PAINTS.length]); this.scene.add(this.moth); this.mo = { pos: V(240, .3, 254), vel: V(0, 0, 0), yaw: -2.4, roll: 0, pitch: 0, pow: 0, lift: 0, called: 0 };
    const lg = lamplingGeo(); this.lamps = Array.from({ length: 26 }, (_, i) => { const m = new THREE.Mesh(lg, lit); m.visible = false; this.scene.add(m); m.k = i; return m; });
  }
  dress() { this.hero.look(0, { coat: '#3458c8', skin: '#a86c44', leg: '#2a2638', hair: '#24140e', umb: UMBS[this.S.umb % UMBS.length] }); }
  things() {
    const sc = this.scene, r = rng(808);
    this.clueMesh = []; for (const s of SITES) s.clues.forEach((c, k) => { const g = new THREE.Group(), m = new THREE.Mesh(new Model().box(.5, .5, .5, { at: [0, .25, 0], color: '#5a4030' }).box(.3, .05, .3, { at: [0, .53, 0], color: '#fff3d8', glow: .8 }).ring(.55, .03, { at: [0, .05, 0], rot: [Math.PI / 2, 0, 0], color: '#b6ff3c', glow: 2.4 }).build(), lit), b = makeBeam('#b6ff3c', .5, 14); g.add(m, b); g.position.set(...c.at); g.visible = false; sc.add(g); this.clueMesh.push({ g, b, site: s.id, k, c }); });
    this.beam = makeBeam('#ffe14d', 1.5, 46); sc.add(this.beam); this.wayBeam = makeBeam('#ffffff', 1.5, 60); this.wayBeam.visible = false; sc.add(this.wayBeam);
    // lost things: half along the streets, half up on the roofs
    const tg = trinketGeo(); this.lost = []; const roofs = this.city.roofs.filter(q => q[1] > 8 && q[1] < 130); for (let i = 0; i < LOST.length; i++) { let p; if (i % 2) { const a = roofs[Math.floor((i + .5) / LOST.length * roofs.length)], x = a[0] + 2.2, z = a[2] + 2.2; p = V(x, this.city.top(x, z) + .7, z); } else { let n = 0; do p = V(r.int(-12, 12) * 80 + r.pick([-31.5, 31.5]), .7, r.int(-12, 8) * 80 + r.range(-24, 24)); while ((this.city.inside(p.x, 1, p.z, 1) || districtOf(p.x, p.z) === 'marrow') && n++ < 30); } const m = new THREE.Mesh(tg, lit), b = makeBeam('#ffe14d', .5, 20); m.add(b); m.position.copy(p); sc.add(m); this.lost.push({ m, b, p, i }); }
    const post = new Model().box(1.5, 2.1, 1.1, { at: [0, 1.05, 0], color: '#2a6a50' }).box(1.7, .18, 1.3, { at: [0, 2.2, 0], color: '#1d4438' }).box(1, .5, .05, { at: [0, 1.45, .56], color: '#5dffb0', glow: 1.4 }).ball(.3, { at: [0, 2.6, 0], color: '#5dffb0', glow: 2 }).box(.7, .45, .5, { at: [1.2, .23, .1], color: '#a8743c' }).build();
    this.posts = POSTS.map(p => { const m = new THREE.Mesh(post, lit); m.position.set(...p); m.lookAt(placePos('office').x === 0 && p[0] === 20 ? 0 : p[0] - 6, 0, p[2] + 6); m.rotation.x = m.rotation.z = 0; sc.add(m); this.city.solid(p[0] - .7, 0, p[2] - .6, p[0] + .7, 2.3, p[2] + .6); return V(...p); });
    const rg = ringGeo(); this.ringPool = Array.from({ length: 16 }, () => { const m = new THREE.Mesh(rg, ringMat('#b6ff3c')); m.visible = false; sc.add(m); return m; });
    this.boat = new THREE.Mesh(new Model().add(new THREE.SphereGeometry(1, 20, 10, 0, TAU, Math.PI / 2, Math.PI / 2), { at: [0, 1.4, 0], scale: [3.4, 2.4, 9], color: '#8a3a2a' }).box(6, .3, 15, { at: [0, 1.35, 0], color: '#6a4a30' }).box(3.4, 2.6, 4, { at: [0, 2.8, -2], color: '#fff3d8' }).box(3.44, .8, 3, { at: [0, 3.2, -2], color: '#ffc46a', glow: 1.5 }).cyl(.5, .6, 2.4, { at: [0, 5, -2.6], color: '#c9852e' }).cyl(.08, .1, 7, { at: [0, 4.5, 3.5], color: '#5a3416' }).ball(.3, { at: [0, 8.1, 3.5], color: '#b6ff3c', glow: 3 }).build(), lit); this.boat.position.set(this.city.boat[0], -.6, this.city.boat[1]); this.boat.rotation.y = 1.3; sc.add(this.boat);
    this.prints = null; this.boltMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 1 } }, vertexShader: 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float k;void main(){gl_FragColor=vec4(vec3(1.8,3.,.8)*k,1.);}' });
  }
  footprints(path) {
    if (this.prints) { this.scene.remove(this.prints); this.prints = null; } if (!path) return; const P = []; let side = 1, carry = 0;
    for (let i = 1; i < path.length; i++) { const a = path[i - 1], b = path[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L; for (let d = carry; d < L; d += .75) { P.push([a[0] + dx * d - dz * .18 * side, a[1] + dz * d + dx * .18 * side, Math.atan2(dx, dz)]); side = -side; } }
    const m = new THREE.InstancedMesh(new THREE.CircleGeometry(.20, 12).rotateX(-Math.PI / 2).scale(.8, 1, 1.25), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: shared({}), vertexShader: 'attribute float id;varying float a;uniform float uTime;void main(){vec4 p=instanceMatrix*vec4(position,1.);a=.55+.45*sin(id*.35-uTime*5.);gl_Position=projectionMatrix*viewMatrix*p;}', fragmentShader: 'varying float a;uniform float uSense;void main(){gl_FragColor=vec4(vec3(1.6,2.6,.5)*a*uSense,1.);}' }), P.length), o = new THREE.Object3D(); P.forEach(([x, z, y], i) => { o.position.set(x, .05, z); o.rotation.y = y; o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.geometry.setAttribute('id', new THREE.InstancedBufferAttribute(Float32Array.from(P, (_, i) => i), 1)); m.frustumCulled = false; m.layers.set(NOMIRROR); this.scene.add(m); this.prints = m;
  }
  // ---- buttons and windows ----
  wire() {
    $('play').onclick = () => this.begin(); $('fresh').onclick = () => this.ui.choose('Start again? Your case, glints and lost things will be forgotten.', ['No, keep them', 'Yes, start again']).then(i => { if (i) { store.set(SAVE, null); location.reload(); } });
    const al = () => { $('aloud').textContent = 'Read words aloud: ' + (pref.read ? 'on' : 'off'); $('aloud').setAttribute('aria-pressed', pref.read); }; al(); $('aloud').onclick = () => { pref.read = this.ui.read = !pref.read; store.set(PREF, pref); al(); };
    $('pclose').onclick = () => this.ui.close(); $('panel').addEventListener('pointerdown', e => { if (e.target === $('panel')) this.ui.close(); }); $('talk').onclick = () => this.ui.advance();
    this.ui.onOpen = () => { this.input.play = false; this.input.held = {}; this.input.free(); }; this.ui.onClose = () => { if (this.mode === 'play') { this.input.play = true; if (!this.ui.talking) this.input.lock(); } };
    this.input.onUnlock = () => { if (!this.input.quiet && this.mode === 'play' && !this.ui.panel && !this.ui.talking && !this.cine && !document.hidden) this.menu(); };
    document.addEventListener('visibilitychange', () => { this.audio.pause(document.hidden); if (document.hidden) this.save(); }); addEventListener('pagehide', () => this.save());
    addEventListener('keydown', e => { if (e.repeat) return; if (this.ui.panel) { if (e.code === 'Escape' || (e.code === 'KeyM' && this.ui.panel === 'map') || (e.code === 'KeyJ' && this.ui.panel === 'notes')) { this.ui.close(); e.stopPropagation(); this.input.hit = {}; } } else if (this.ui.talking && /^(KeyE|Space|Enter)$/.test(e.code)) { this.ui.advance(); this.input.hit = {}; e.preventDefault(); } });
  }
  begin() {
    this.audio.start(); this.mode = 'play'; $('title').classList.add('gone'); document.body.classList.add('playing'); this.input.play = true; this.input.lock(); $('view').focus(); document.activeElement?.blur?.();
    if (!this.hasSave) { this.ui.title('Nightjar', 'Chapter one: Lost and Found'); } else this.ui.title('Welcome back', 'The rain missed you'); this.hasSave = true; this.save();
  }
  menu() {
    this.ui.settings({ vol: this.audio.vol, sens: pref.sens, q: this.R.key, set: (k, v) => { pref[k] = v; store.set(PREF, pref); if (k === 'music' || k === 'sound') { this.audio.vol[k] = v; this.audio.setVol(); } if (k === 'sens') this.input.sens = .4 + v * 1.2; if (k === 'q') { this.R.setQuality(v); this.life.setPeople(this.R.q.people); } }, act: a => { if (a === 'go') this.ui.close(); else if (a === 'notes') this.notes(); else if (a === 'map') this.map(); else if (a === 'help') this.ui.help(); else if (a === 'quit') { this.save(); location.reload(); } else { this.ui.close(); this.rescue(); } } });
  }
  notes() { this.ui.notes(this.S, this.clues()); }
  clues() { return SITES.flatMap(s => s.clues.filter((c, k) => this.S.sites[s.id]?.c?.includes(k))); }
  map() { this.ui.map(this.focus(), this.cy, this.marksAll, (x, z) => { this.way = this.way && Math.hypot(this.way.x - x, this.way.z - z) < 45 ? null : V(x, Math.max(0, this.city.top(x, z)), z); this.audio.play('pick'); this.allMarks(); this.map(); }); }
  focus() { return this.pl.onFoot ? this.pl.pos : this.mo.pos; }
  rescue() { const p = this.pl; if (!p.onFoot) this.leaveMoth(true); const x = clamp(Math.round((p.pos.x - 40) / 80) * 80 + 40, -1000, 1000), z = clamp(Math.round((p.pos.z - 40) / 80) * 80 + 40, -1000, 680); p.pos.set(x + 5, .1, z + 5); p.vel.set(0, 0, 0); this.ui.toast('Back on the street', 'Safe and only slightly damp.'); }
  save() { if (this.mode !== 'play' && this.mode !== 'end') return; const p = this.focus(); this.S.pos = [p.x, p.y, p.z].map(v => Math.round(v * 10) / 10); if (!this.pl.onFoot) this.S.pos[1] = Math.max(0, this.city.floor(p.x, p.z, p.y + .5)); store.set(SAVE, this.S); }
  gain(n) { this.S.glints += n; }
  // ---- the story ----
  get step() { return STEPS[this.S.step]; }
  get wings() { return this.S.step >= 6; }
  next() { const was = this.step.ch; this.S.step++; const s = this.step; this.S.ch = s.ch; if (s.ch !== was && s.ch < 7) { setTimeout(() => this.ui.title(['', 'Wings', 'The Lights Go Out', 'The Case Board', 'Magpies!', 'The Hum', 'The Storm Engine'][s.ch], `Chapter ${['', 'two', 'three', 'four', 'five', 'six', 'seven'][s.ch]}`), 500); this.audio.play('big'); this.gain(25); } this.applyStep(); this.save(); }
  applyStep(boot) {
    const s = this.step, S = this.S; S.ch = s.ch; this.footprints(s.type === 'trail' ? s.path : null); this.ringRun = null; this.ringPool.forEach(r => { r.visible = false; }); if (!this.nest) this.life.clearBirds();
    if (s.type === 'rings') this.startRings(s.rings.map(p => V(...p)), { story: true }); if (s.type === 'magpies') { this.magLeft = s.n; for (let i = 0; i < s.n; i++) this.life.addBird(V(...s.at), true); }
    if (s.type === 'say' || s.type === 'case' || s.type === 'end') { if (boot && s.type === 'end') { S.step++; return; } this.auto = s; }
    this.audio.mood = s.type === 'magpies' ? 2 : S.ending ? 1 : 0;
  }
  async run(fn) { if (this.busy) return; this.busy = true; try { await fn(); } catch (e) { console.error(e); } this.busy = false; this.facing = null; if (this.mode === 'play' && !this.ui.panel) this.input.play = true; }
  async talkTo(n) {
    const s = this.step, S = this.S; this.facing = n; const turn = Math.atan2(this.pl.pos.x - n.p.x, this.pl.pos.z - n.p.z); n.face = turn; this.pl.yaw = turn + Math.PI;
    if (s.type === 'talk' && s.who === n.id) { await this.ui.say(s.say); this.audio.play('good'); this.next(); return; }
    const site = SITES.find(q => q.id === n.id); if (s.type === 'sites' && site && !S.sites[n.id]) { await this.ui.say(site.talk); S.sites[n.id] = { c: [] }; this.ui.toast('Look for three clues', 'They glow green. Goggles help!', '#b6ff3c'); this.audio.play('sense'); this.save(); return; }
    if (n.id === 'kit' && this.wings && S.step >= 9) { await this.ui.say([['kit', 'Races! I’ve got four. Beat my times and I’ll pay up, promise.']]); const open = S.step >= 17 ? RACES : RACES.slice(0, 3); const i = await this.ui.choose('Which race?', [...open.map((r, k) => `${r.name}: beat ${r.t} seconds${S.best[k] ? ` (your best: ${S.best[k].toFixed(1)})` : ''}`), 'Not now']); if (i < open.length) this.race(i); return; }
    await this.ui.say([[n.id, n.id === 'kit' ? 'Nice umbrella! Come back when you’ve got wings and we’ll RACE.' : CHAT[n.id][n.chat++ % CHAT[n.id].length]]]); if (n.id === 'bo' && this.wings) this.ui.shop(S, id => this.buy(id));
  }
  buy(id) { const S = this.S, it = SHOP.find(s => s.id === id), l = S.up[id] || 0, c = it.cost[Math.min(l, it.cost.length - 1)]; if (S.glints < c || l >= it.max) return; S.glints -= c; S.up[id] = l + 1; if (id === 'hat') this.pip.hat.visible = true; if (id === 'paint') this.moth.paint.set(PAINTS[++S.paint % PAINTS.length]); if (id === 'umb') { S.umb++; this.dress(); } this.audio.play('pick'); this.save(); }
  async finale() {
    const s = this.step; await this.ui.say(s.say); const i = await this.ui.choose(s.choice.q, s.choice.o.map(o => o[0])), e = s.choice.o[i][1]; this.S.ending = e; await this.ui.say(ENDINGS[e]); this.S.sun = true; this.next();
  }
  async morning() {
    this.mode = 'end'; document.body.classList.add('talking'); this.audio.mood = 1; this.audio.play('big'); this.S.sun = true;
    await new Promise(r => { this.cine = { t: 0, d: 24, end: r, f: t => { const a = -2.5 + t * 1.15, h = lerp(250, 150, t), R = lerp(120, 560, t * t * (3 - 2 * t)); this.cam.position.set(Math.cos(a) * R, h + Math.sin(t * 3) * 20, -480 + Math.sin(a) * R + t * 260); this.cam.lookAt(lerp(0, 260, t), lerp(300, 110, t), lerp(-480, 60, t)); } }; setTimeout(() => this.ui.title('Morning', 'The first one in forty years'), 7000); });
    document.body.classList.remove('talking'); this.mode = 'play'; await this.ui.say(AFTER); this.ui.title('Case closed', 'Made for Hugh, and for anyone who finds lost things'); this.next(); this.ui.toast('Vesper is yours', 'Find the lost things, win the races, and visit Marrow to choose the weather.', '#ffe14d'); this.gain(150);
  }
  // ---- flying through rings ----
  startRings(pts, o) { this.ringRun = { pts, i: 0, t: 0, ...o }; const col = o.story ? '#b6ff3c' : '#ff8de0'; pts.forEach((p, k) => { const m = this.ringPool[k]; m.visible = true; m.position.copy(p); m.material.uniforms.c.value.set(col); const q = pts[k + 1], b = pts[k - 1]; m.rotation.set(0, q ? Math.atan2(q.x - (b || p).x, q.z - (b || p).z) : b ? Math.atan2(p.x - b.x, p.z - b.z) : 0, 0); m.scale.setScalar(1); }); this.paintRings(); }
  paintRings() { const r = this.ringRun; r.pts.forEach((p, k) => { this.ringPool[k].visible = k >= r.i; this.ringPool[k].material.uniforms.k.value = k === r.i ? 1.4 : .28; }); }
  race(i) { const R = RACES[i], a = R.p[0], b = R.p[1]; if (this.pl.onFoot) this.enterMoth(); const d = V(b[0] - a[0], 0, b[2] - a[2]).normalize(); this.mo.pos.set(a[0] - d.x * 34, a[1], a[2] - d.z * 34); if (this.city.inside(this.mo.pos.x, this.mo.pos.y, this.mo.pos.z, 2)) this.mo.pos.y = this.city.top(this.mo.pos.x, this.mo.pos.z) + 5; this.mo.vel.set(0, 0, 0); this.cy = this.mo.yaw = Math.atan2(d.x, d.z); this.cp = .05; this.job = null; this.startRings(R.p.map(p => V(...p)), { race: i, go: 3.2 }); this.audio.mood = 2; }
  ringsTick(dt) {
    const r = this.ringRun; if (!r) return; if (r.go > 0) { const w = Math.ceil(r.go); r.go -= dt; if (Math.ceil(r.go) !== w || !r.said) { r.said = true; this.ui.place(r.go > 0 ? String(Math.ceil(Math.min(3, r.go))) : 'GO!', '#ff8de0'); this.audio.play('blip'); } this.mo.vel.set(0, 0, 0); return; }
    r.t += dt; const p = r.pts[r.i]; if (!this.pl.onFoot && this.mo.pos.distanceTo(p) < 9.5) { this.audio.play('ring'); r.i++; if (r.i >= r.pts.length) { this.ringRun = null; this.ringPool.forEach(m => { m.visible = false; }); if (r.story) { this.gain(20); this.next(); } else this.raceDone(r); } else this.paintRings(); }
    if (r.race !== undefined && r === this.ringRun && (r.t > 150 || this.pl.onFoot)) { this.ringRun = null; this.ringPool.forEach(m => { m.visible = false; }); this.audio.mood = this.S.ending ? 1 : 0; this.ui.toast('Race stopped', 'Kit is in the night market if you want another go.'); if (this.step.type === 'rings') this.applyStep(); }
  }
  raceDone(r) { const R = RACES[r.race], win = r.t <= R.t, S = this.S; this.audio.mood = S.ending ? 1 : 0; if (win) { const first = !S.best[r.race]; S.best[r.race] = Math.min(S.best[r.race] || 999, r.t); this.gain(first ? 60 : 15); this.ui.title('You won!', `${r.t.toFixed(1)} seconds. Kit pays you ${first ? 60 : 15} glints.`); this.audio.play('big'); } else { this.ui.title(`${r.t.toFixed(1)} seconds`, `So close! Kit’s time is ${R.t}.`); this.audio.play('good'); } this.save(); if (this.step.type === 'rings') this.applyStep(); }
  // ---- parcels ----
  parcel(from) { const r = Math.random, pts = []; for (let n = 0; n < 60 && !pts.length; n++) { const x = Math.round((r() * 2000 - 1000 - 40) / 80) * 80 + 40, z = Math.round((r() * 1700 - 1000 - 40) / 80) * 80 + 40, d = Math.hypot(x - from.x, z - from.z); if (d > 280 && d < 700 && Math.abs(x) < 1000 && z < 700 && z > -1000 && !(Math.abs(x) < 130 && Math.abs(z + 480) < 130)) pts.push([x + 8, z + 8, d]); } const [x, z, d] = pts[0] || [248, 248, 400], t = Math.round(d / (this.wings ? 9 : 4.5) + 22); this.job = { p: V(x, 0, z), t, pay: 15 + Math.round(d / 25) }; this.ui.toast('Parcel for ' + ['Auntie Plum', 'the Toy Hospital', 'Mr Gribble', 'the Sock Museum', 'the Moon Club', 'a very hungry baker'][Math.floor(r() * 6)], `Take it to the green light. You have ${t} seconds.`, '#5dffb0'); this.audio.play('good'); }
  // ---- getting in and out of the Moth ----
  enterMoth() { const p = this.pl; p.onFoot = false; this.mo.called = 0; this.mo.vel.copy(p.vel).multiplyScalar(.3); document.body.classList.add('flying'); this.hero.mesh.visible = false; this.cp = .14; this.audio.play('boost'); if (this.step.type === 'board') this.next(); }
  leaveMoth(silent) {
    const p = this.pl, m = this.mo, side = V(-Math.cos(m.yaw), 0, Math.sin(m.yaw)); let best = null; for (const s of [1, -1]) { const q = m.pos.clone().addScaledVector(side, s * 2.6); if (!this.city.inside(q.x, q.y + 1, q.z, .4)) { best = q; break; } } p.pos.copy(best || m.pos.clone().setY(m.pos.y + 2.6)); const f = this.city.floor(p.pos.x, p.pos.z, p.pos.y + 1); p.onFoot = true; p.vel.copy(m.vel).multiplyScalar(.5); p.yaw = m.yaw; document.body.classList.remove('flying'); this.hero.mesh.visible = true; m.vel.set(0, 0, 0);
    if (p.pos.y - f < 5) { p.pos.y = Math.max(f, 0); m.lift = 0; m.land = true; } else { p.vel.y = 5; p.ground = false; m.land = false; if (!silent) { this.audio.play('umb'); if (!this.tipGlide) { this.tipGlide = true; this.ui.toast('Hold jump to float!', 'Whistle and the Moth will catch you.'); } } } this.cp = .2;
  }
  call() {
    if (!this.pl.onFoot || !this.wings || this.busy) { if (!this.wings) this.ui.toast('You whistle', 'Nobody comes. Yet!'); return; } const m = this.mo, p = this.pl.pos; this.audio.seq([[86, 0, .15, .06], [93, .13, .3, .06]], { slide: 1.1 }); if (m.pos.distanceTo(p) < 9 && this.pl.ground) { this.ui.toast('She’s right here!'); return; }
    const a = this.cy + 2.5; m.pos.set(p.x + Math.sin(a) * 45, p.y + 40, p.z + Math.cos(a) * 45); m.called = .01; m.land = false; m.from = m.pos.clone();
  }
  // ---- one tick of the world ----
  frame(dt) {
    const t = this.clock += dt; U.uTime.value = t; const I = this.input.poll(dt), S = this.S;
    this.weather(dt); this.city.update(t, this.cam.position, this.R.key === 'fast');
    if (this.mode === 'title') { const a = t * .021 + .6; this.cam.position.set(Math.cos(a) * 190 + 60, 34 + Math.sin(t * .11) * 8, 250 + Math.sin(a) * 120); const h = this.city.top(this.cam.position.x, this.cam.position.z); if (this.cam.position.y < h + 7) this.cam.position.y = h + 7; this.cam.lookAt(-10, 78, -190); this.cam.fov = 58; this.cam.updateProjectionMatrix(); this.life.update(dt, t, this.pl, this.cam, S.sun, U.uRain.value); this.actors(dt, t); return; }
    const free = this.mode === 'play' && !this.busy && !this.ui.panel && !this.ui.talking; if (!free) { I.x = I.y = 0; I.jump = I.boost = I.down = false; I.hit = I.hit.menu || I.hit.use ? I.hit : {}; if (this.ui.talking && I.hit.use && (this.input.pad || this.input.touch)) this.ui.advance(); I.hit = {}; I.look = [0, 0]; }
    if (!this.ui.panel) {
      this.cy -= I.look[0]; this.cp = clamp(this.cp + I.look[1], -1.25, 1.3); if (I.hit.menu) this.menu(); else if (I.hit.map) this.map(); else if (I.hit.notes) this.notes(); else if (I.hit.help) this.ui.help(); else if (I.hit.photo) this.photo();
      if (I.hit.sense && this.pl.onFoot) { this.sense = !this.sense; this.audio.play('sense'); } if (I.hit.call) this.call(); if (I.hit.zap && !this.pl.onFoot) this.zap();
      const n = Math.max(1, Math.ceil(dt / .034)); for (let k = 0; k < n; k++) { if (this.pl.onFoot) this.walk(dt / n, I, k === 0); else this.flyMoth(dt / n, I); } if (this.pl.onFoot) this.idleMoth(dt, t); this.ringsTick(dt); this.jobs(dt); this.story(dt, I);
    }
    U.uSense.value = damp(U.uSense.value, this.sense && this.pl.onFoot ? 1 : 0, 6, dt); U.uPlayer.value.copy(this.focus()); this.life.update(dt, t, this.pl.onFoot ? this.pl : { ...this.pl, pos: this.mo.pos }, this.cam, S.sun, U.uRain.value); this.actors(dt, t);
    if (this.cine) { const c = this.cine; c.t += dt; c.f(Math.min(1, c.t / c.d)); if (c.t >= c.d) { this.cine = null; c.end(); } } else this.camera(dt); this.hud(dt); this.ui.tick(dt);
    const sp = this.pl.onFoot ? 0 : clamp(this.mo.vel.length() / 90); this.audio.update(sp, !this.pl.onFoot, U.uRain.value, clamp(this.focus().y / 300)); this.R.lens = damp(this.R.lens, this.pl.onFoot ? .05 + clamp(this.cp * -1) * .5 : .25 + sp * .55, 2, dt) * 1; this.saveT = (this.saveT || 0) + dt; if (this.saveT > 15) { this.saveT = 0; this.save(); }
  }
  weather(dt) {
    const S = this.S; if (S.ending === 'learn' && this.mode === 'play' && !S.fixed) { this.wx = (this.wx || 0) + dt; if (this.wx > 360) { this.wx = 0; S.sun = !S.sun; } }
    const k = this.cine ? .16 : .35; U.uDawn.value = damp(U.uDawn.value, S.sun ? 1 : 0, k, dt); U.uRain.value = damp(U.uRain.value, S.sun ? 0 : 1, k, dt); this.R.rain.visible = U.uRain.value > .03;
    this.bolt = (this.bolt ?? 9) - dt; if (this.bolt < 0) { const close = this.step.ch === 6 && !S.sun; this.bolt = close ? 4 + Math.random() * 5 : 11 + Math.random() * 20; if (!S.sun) { this.fl = close ? .9 : .55; this.fl2 = Math.random() * 9; const d = close ? 500 : 1400 + Math.random() * 2200; setTimeout(() => this.audio.play('thunder'), d); } }
    this.fl = Math.max(0, (this.fl || 0) - dt * 1.3); U.uFlash.value = this.fl * (.6 + .4 * Math.sin(this.clock * 47 + (this.fl2 || 0)));
  }
  walk(dt, I, first) {
    const p = this.pl, c = this.city, up = this.S.up; p.coy = p.ground ? .12 : (p.coy || 0) - dt; const sp = I.boost ? 9.2 : 5.2, fx = Math.sin(this.cy), fz = Math.cos(this.cy), wx = fx * I.y - fz * I.x, wz = fz * I.y + fx * I.x, acc = p.ground ? 12 : p.glide ? 2.2 : 3;
    const vmax = p.glide ? 11.5 : sp; p.vel.x = damp(p.vel.x, wx * vmax, acc, dt); p.vel.z = damp(p.vel.z, wz * vmax, acc, dt); if (Math.hypot(I.x, I.y) > .1) p.yaw += angDiff(p.yaw, Math.atan2(wx, wz)) * Math.min(1, dt * 11);
    if (first && I.hit.jump && p.coy > 0) { p.vel.y = 7.6 + (up.boots || 0) * 2.3; p.ground = false; p.coy = 0; this.audio.play('jump'); }
    const was = p.glide; p.glide = !p.ground && I.jump && p.vel.y < 1.5; if (p.glide && !was) this.audio.play('umb');
    let vent = 0; for (const v of c.vents) { const dx = p.pos.x - v[0], dz = p.pos.z - v[2], h = p.pos.y - v[1], R = v[3] ? 5 : 2.4, H = v[3] ? 68 : 19; if (dx * dx + dz * dz < R * R && h > -.5 && h < H) vent = Math.max(vent, v[3] ? 2 : 1); }
    if (vent && p.ground && Math.hypot(I.x, I.y) < .1 && I.jump) p.ground = false; if (vent && (p.glide || (I.jump && !p.ground))) { p.vel.y = damp(p.vel.y, vent > 1 ? 21 : 12, 3.4, dt); p.glide = true; } else if (p.glide) p.vel.y = damp(p.vel.y, -3.1 + (up.glide || 0) * .8, 5, dt); else p.vel.y = Math.max(-34, p.vel.y - 21 * dt);
    p.pos.addScaledVector(p.vel, dt); c.push(p.pos, .42, 0, 1.75); for (const b of c.near(p.pos.x, p.pos.z)) if (p.vel.y > 0 && p.pos.y < b.y0 && p.pos.y + 1.8 > b.y0 && p.pos.x > b.x0 && p.pos.x < b.x1 && p.pos.z > b.z0 && p.pos.z < b.z1) { p.vel.y = 0; p.pos.y = b.y0 - 1.81; }
    const f = c.floor(p.pos.x, p.pos.z, p.pos.y + .6 + Math.max(0, -p.vel.y * dt)); if (p.vel.y <= 0 && p.pos.y <= f + (p.ground ? .35 : 0)) { if (!p.ground && p.vel.y < -12) this.audio.play('bump'); p.pos.y = f; p.vel.y = 0; p.ground = true; } else if (p.ground && p.pos.y > f + .35) p.ground = false;
    if (!onLand(p.pos.x, p.pos.z) && p.pos.y < -.4) { this.audio.play('splash'); p.pos.set(clamp(p.pos.x, LAND.x0 + 4, LAND.x1 - 4), .1, clamp(p.pos.z, LAND.z0 + 4, LAND.z1 - 4)); c.push(p.pos, .45, 0, 1.8); p.vel.set(0, 0, 0); this.ui.toast('Splash!', 'A friendly tugboat fishes you out.'); }
    const s = Math.hypot(p.vel.x, p.vel.z); p.amp = damp(p.amp, p.ground ? clamp(s / 8, 0, .95) : .25, 9, dt); const ph = p.ph; p.ph += dt * (p.ground ? 2.4 + s * 1.35 : 2) * (s > .3 || !p.ground ? 1 : 0); if (p.ground && s > 1 && Math.floor(ph / Math.PI) !== Math.floor(p.ph / Math.PI)) this.audio.play('step'); p.umb = damp(p.umb, p.glide ? 1 : 0, 14, dt); p.up = damp(p.up, p.glide ? 1 : 0, 12, dt); this.fence(p.pos, p.vel);
  }
  // The tower's storm turns you away until the story lets you in; the sea's edge turns you back for good.
  fence(p, v) { if (this.S.step < 17) { const dx = p.x, dz = p.z + 480, d = Math.hypot(dx, dz); if (p.y > 45 && d < 112) { p.x = dx / (d || 1) * 112; p.z = -480 + dz / (d || 1) * 112; v.multiplyScalar(.6); if (!this.fT || this.clock - this.fT > 6) { this.fT = this.clock; this.fl = .8; this.audio.play('thunder'); this.ui.toast('The storm pushes you back', 'It isn’t ready to let anyone in yet.', '#d8c8ff'); } } } const d = Math.hypot(p.x, p.z); if (d > 1620) { p.x *= 1620 / d; p.z *= 1620 / d; if (!this.fT || this.clock - this.fT > 6) { this.fT = this.clock; this.ui.toast('Too foggy out there', 'Vesper is the other way.'); } } }
  flyMoth(dt, I) {
    const m = this.mo, up = this.S.up.engine || 0, top = (I.boost ? 74 : 40) * (1 + up * .16); m.pow = damp(m.pow, clamp(Math.hypot(I.x, I.y) * .7 + (I.jump || I.down ? .4 : 0) + (I.boost && I.y > 0 ? .4 : 0)), 4, dt); m.land = false;
    const look = clamp(-(this.cp - .14), -1.1, 1.1), ty = Math.abs(look) < .07 ? 0 : Math.sin(look), fx = Math.sin(this.cy), fz = Math.cos(this.cy), flat = 1 - Math.abs(ty) * .35;
    v1.set((fx * I.y * flat) * top - fz * I.x * 22, ty * I.y * top + (I.jump ? 20 : 0) - (I.down ? 20 : 0), (fz * I.y * flat) * top + fx * I.x * 22); m.vel.lerp(v1, 1 - Math.exp(-(I.y || I.x || I.jump || I.down ? 2.1 : 1.7) * dt)); const d = angDiff(m.yaw, this.cy); m.yaw += d * Math.min(1, dt * 4.2); m.roll = damp(m.roll, clamp(d * 1.5 + I.x * .32, -.8, .8), 4, dt); m.pitch = damp(m.pitch, clamp(-m.vel.y * .012 + Math.hypot(m.vel.x, m.vel.z) * .0035, -.6, .6), 4, dt);
    const n = Math.max(1, Math.ceil(m.vel.length() * dt / .9)); let hit = null; for (let k = 0; k < n; k++) { m.pos.addScaledVector(m.vel, dt / n); const bx = m.pos.x, bz = m.pos.z, h = this.city.push(m.pos, 1.75, .1, 2, .5); if (h) { hit = h; const nx = m.pos.x - bx, nz = m.pos.z - bz, l = Math.hypot(nx, nz); if (l > 1e-5) { const q = (m.vel.x * nx + m.vel.z * nz) / l; if (q < 0) { m.vel.x -= nx / l * q * 1.35; m.vel.z -= nz / l * q * 1.35; if (q < -14) this.thud(); } } } const f = Math.max(this.city.floor(m.pos.x, m.pos.z, m.pos.y + 1.4), onLand(m.pos.x, m.pos.z) ? 0 : 1.1) + .28; if (m.pos.y < f) { m.pos.y = f; if (m.vel.y < 0) m.vel.y = 0; } for (const b of this.city.near(m.pos.x, m.pos.z)) if (m.pos.y < b.y0 && m.pos.y + 2.2 > b.y0 && m.pos.x > b.x0 - 1 && m.pos.x < b.x1 + 1 && m.pos.z > b.z0 - 1 && m.pos.z < b.z1 + 1) { m.pos.y = b.y0 - 2.2; if (m.vel.y > 0) m.vel.y = 0; } }
    if (m.pos.y > 540) { m.pos.y = 540; m.vel.y = Math.min(0, m.vel.y); } this.fence(m.pos, m.vel); const c = this.life.bump(v2.copy(m.pos).setY(m.pos.y + 1), 2.8); if (c && !(this.bT > this.clock)) { this.bT = this.clock + 1; m.vel.multiplyScalar(-.35); m.vel.y += 7; this.thud(); this.audio.seq([[60, 0, .18, .05], [60, .22, .25, .05]], { type: 'sawtooth' }); }
  }
  thud() { if (this.tT > this.clock) return; this.tT = this.clock + .5; this.audio.play('bump'); this.shake = .5; }
  idleMoth(dt) {
    const m = this.mo, p = this.pl; if (m.called) { m.called += dt; const k = clamp(m.called / 1.5), e = k * k * (3 - 2 * k), side = V(-Math.cos(this.cy) * 3.6 + Math.sin(this.cy) * 2, 0, Math.sin(this.cy) * 3.6 + Math.cos(this.cy) * 2), air = !p.ground && p.pos.y - this.city.floor(p.pos.x, p.pos.z, p.pos.y + .5) > 5, to = air ? p.pos : v1.copy(p.pos).add(side); m.pos.lerpVectors(m.from, to, e); m.yaw += angDiff(m.yaw, this.cy) * Math.min(1, dt * 4); m.pow = 1; if (k >= 1) { m.called = 0; if (air) { this.enterMoth(); this.ui.toast('Caught you!'); return; } m.land = true; this.city.push(m.pos, 1.7, .5, 2, .6); } }
    else if (m.land) { const f = Math.max(this.city.floor(m.pos.x, m.pos.z, m.pos.y + 1.5), onLand(m.pos.x, m.pos.z) ? 0 : 1); m.pos.y = damp(m.pos.y, f + .05, 3, dt); m.pow = damp(m.pow, 0, 2, dt); } else m.pow = damp(m.pow, .35, 2, dt); m.roll = damp(m.roll, 0, 4, dt); m.pitch = damp(m.pitch, 0, 4, dt);
  }
  zap() {
    if (this.zT > this.clock) return; this.zT = this.clock + .4; this.audio.play('zap'); const b = this.aimed, a = v1.set(Math.sin(this.mo.yaw) * 2.6, 1, Math.cos(this.mo.yaw) * 2.6).add(this.mo.pos).clone(), e = b ? b.g.position.clone() : a.clone().addScaledVector(this.cam.getWorldDirection(v2), 46), pts = []; const L = a.distanceTo(e); for (let k = 0; k <= 9; k++) { const q = a.clone().lerp(e, k / 9); if (k && k < 9) q.add(V(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(Math.min(4, L * .09))); pts.push(q); }
    if (this.boltMesh) { this.scene.remove(this.boltMesh); this.boltMesh.geometry.dispose(); } this.boltMesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', .1), 36, .09, 5), this.boltMat); this.boltMat.uniforms.k.value = 1.6; this.scene.add(this.boltMesh);
    if (b) { this.life.zap(b); this.audio.play('pick'); this.gain(5); if (b.chase) { this.magLeft--; this.ui.toast(this.magLeft ? `${this.magLeft} to go!` : 'Got them all!', 'It drops something shiny and flies home.', '#ff4f6a'); if (this.magLeft <= 0) setTimeout(() => this.step.type === 'magpies' && this.next(), 1100); } else if (this.nest) { this.nest.n--; if (this.nest.n <= 0) { this.S.nests.push(this.nest.i); this.nest = null; this.gain(50); this.ui.title('Nest cleared!', '50 glints. The magpies promise to be good.'); this.audio.play('big'); this.save(); } } }
  }
  jobs(dt) {
    const j = this.job, p = this.focus(); if (j) { j.t -= dt; if (Math.hypot(j.p.x - p.x, j.p.z - p.z) < 7 && p.y < 7) { this.S.parcels++; this.gain(j.pay); this.job = null; this.audio.play('good'); this.ui.toast('Delivered!', `You earned ${j.pay} glints.`, '#5dffb0'); this.save(); } else if (j.t <= 0) { this.job = null; this.audio.play('no'); this.ui.toast('Too slow this time', 'The parcel goes back to the post. Try another!'); } }
    if (!this.nest && !this.ringRun && this.wings && this.S.step > 9 && this.step.type !== 'magpies') NESTS.forEach((n, i) => { if (!this.S.nests.includes(i) && Math.hypot(n[0] - p.x, n[2] - p.z) < 130 && !this.pl.onFoot) { this.nest = { i, n: 4, p: V(...n) }; for (let k = 0; k < 4; k++) this.life.addBird(V(...n), false); this.ui.toast('A magpie nest!', 'Zap all four with your spark.', '#ff4f6a'); } }); else if (this.nest && Math.hypot(this.nest.p.x - p.x, this.nest.p.z - p.z) > 330) { this.nest = null; this.life.clearBirds(); }
    if (this.boltMesh) { const u = this.boltMat.uniforms.k; u.value -= dt * 6; this.boltMesh.visible = u.value > 0; }
    this.aimed = null; if (!this.pl.onFoot && this.life.birds.length) { const d = this.cam.getWorldDirection(v1); let best = .93; for (const b of this.life.birds) { if (b.off) continue; v2.copy(b.g.position).sub(this.cam.position); const L = v2.length(); if (L > 115) continue; const c = v2.divideScalar(L).dot(d); if (c > best) { best = c; this.aimed = b; } } }
  }
  // ---- what you can do right here ----
  story(dt, I) {
    const s = this.step, S = this.S, p = this.pl, P = this.focus(), opts = []; if (this.busy) { this.ui.prompt(''); return; }
    if (this.auto && !this.ui.panel && this.fl < .9) { const a = this.auto; this.auto = null; if (a === s) { if (a.type === 'say') { setTimeout(() => this.run(async () => { await this.ui.say(a.say); this.next(); }), 900); this.hold = 1; } else if (a.type === 'case') this.run(async () => { await this.ui.caseBoard(this.clues()); this.gain(30); this.next(); }); else if (a.type === 'end') this.run(() => this.morning()); return; } }
    if (s.type === 'sense' && this.sense) { this.ui.toast('Night goggles on!', 'Follow the little glowing footprints.', '#b6ff3c'); this.gain(5); this.next(); return; }
    if (s.type === 'trail' && Math.hypot(P.x - s.at[0], P.z - s.at[2]) < s.r + 3) { this.next(); return; }
    if (s.type === 'pads') this.city.pads.forEach((q, i) => { if (!S.pads.includes(i) && Math.hypot(P.x - q.x, P.z - q.z) < 11 && P.y - q.y < 6 && P.y - q.y > -1) { S.pads.push(i); this.audio.play('good'); this.ui.toast(`Pad ${S.pads.length} of 4 is glowing!`, S.pads.length < 4 ? 'The storm gets a little softer.' : 'Now land in the middle.', '#b6ff3c'); this.fl = .7; if (S.pads.length >= 4) this.next(); else this.save(); } });
    if (p.onFoot) {
      const near = (q, r, h = 3) => { const d = Math.hypot(q.x - P.x, q.z - P.z); return d < r && Math.abs(q.y - P.y) < h ? d : null; }, add = (d, t, f) => { if (d != null) opts.push([d, t, f]); };
      for (const n of this.npcs) add(near(n.p, 3.3), `Talk to ${n.name}`, () => this.run(() => this.talkTo(n)));
      if (s.type === 'pip') add(near(V(...s.at), 4), 'Say hello', () => this.run(async () => { await this.ui.say(s.say); this.ui.toast('Pip is your friend!', 'He lights the dark for you.', '#ffb84a'); this.audio.play('big'); this.next(); }));
      for (const c of this.clueMesh) if (c.g.visible) add(near(c.g.position, 2.6), 'Look closely', () => this.run(async () => { this.audio.play('scan'); await this.ui.say([['you', `${c.c.t}!`], ['you', c.c.d]]); S.sites[c.site].c.push(c.k); this.gain(8); const n = this.clues().length; this.ui.toast(`Clue ${n} of 9`, c.c.t, '#b6ff3c'); if (n >= 9) this.next(); else this.save(); }));
      if (s.type === 'masts') ['mastA', 'mastB', 'mastC'].forEach((k, i) => { if (!S.masts.includes(k)) { const q = placePos(k); q.y = 64; const md = near(q, 17, 4); add(md == null ? null : md - 30, 'Tune the mast', () => this.run(async () => { const ok = await this.ui.tune(S.masts.length); if (ok) { S.masts.push(k); this.gain(20); this.ui.toast(`${S.masts.length} of 3 masts humming`, 'Mmmmmmmm.', '#ffe14d'); if (S.masts.length >= 3) this.next(); else this.save(); } })); } });
      if (s.type === 'marrow') add(near(V(...s.at), s.r + 6, 6), 'Talk to Marrow', () => this.run(() => this.finale())); else if (s.type === 'free') add(near(V(0, 235.2, -480), 15, 6), 'Talk to Marrow', () => this.run(async () => { await this.ui.say([['marrow', S.ending === 'rest' ? 'I was having a dream about puddles.' : 'I have been practising.']]); const i = await this.ui.choose('What weather would you like?', ['Sunshine, please', 'A nice rainy night', 'Surprise us']); S.fixed = i < 2; S.sun = i === 0 || (i === 2 && Math.random() < .5); if (i === 2) { S.ending = 'learn'; } this.save(); }));
      if (!this.job && S.step > 4 && !this.ringRun) for (const q of this.posts) add(near(q, 3.2), 'Take a parcel', () => this.parcel(q));
      for (const l of this.lost) if (l.m.visible) add(near(l.p, 2.3, 2.5), 'Pick it up', () => { S.found.push(l.i); l.m.visible = false; this.gain(15); this.audio.play('pick'); this.ui.toast(`You found ${LOST[l.i]}!`, `${S.found.length} of ${LOST.length} lost things.`); if (S.found.length === LOST.length) { this.ui.title('Everything found!', 'Odalys has run out of shelves'); this.audio.play('big'); this.gain(200); } this.save(); });
      if (this.wings && !this.mo.called) add(near(this.mo.pos, 5, 4), 'Climb in', () => this.enterMoth());
    } else { const f = this.city.floor(P.x, P.z, P.y + 1), h = P.y - f; if (!this.ringRun || !(this.ringRun.go > 0)) opts.push([0, h < 5 ? 'Hop out' : 'Jump out!', () => this.leaveMoth(), h > 40 ? 1 : 0]); }
    opts.sort((a, b) => a[0] - b[0]); const o = opts[0]; this.ui.prompt(o && (p.onFoot || this.mo.vel.length() < 16) ? o[1] : s.type === 'sense' ? 'Put on your goggles' : '', s.type === 'sense' && !o ? 'Q' : 'E'); if (o && I.hit.use) { this.ui.prompt(''); o[2](); }
  }
  photo() { document.body.classList.add('photo'); this.frame(0); this.R.render(); try { $('view').toBlob(b => { if (!b) return; const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `nightjar-${Date.now()}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }); } catch {} document.body.classList.remove('photo'); this.ui.flash(); this.audio.play('scan'); this.ui.toast('Click!', 'Your photo is in your downloads.'); }
  // ---- put everybody where they belong ----
  actors(dt, t) {
    const p = this.pl, S = this.S, s = this.step; this.hero.pose(0, p.pos.x, p.pos.y, p.pos.z, p.yaw, p.ph, p.amp, p.umb, p.up); this.hero.flush();
    for (const n of this.npcs) { if (this.facing !== n) n.face += angDiff(n.face, n.yaw) * Math.min(1, dt * 2); const talk = this.facing === n && this.ui.talking; this.folk.pose(n.i, n.p.x, n.p.y, n.p.z, n.face, t * (talk ? 5 : 1.1) + n.i, talk ? .16 : .035, U.uDawn.value < .5 && n.id !== 'juniper' ? 1 : 0, 0); } this.folk.flush();
    const m = this.mo, g = this.moth; g.visible = S.step >= 5 || this.mode === 'title'; const bob = p.onFoot && m.land ? 0 : Math.sin(t * 2.1) * .12; g.position.copy(m.pos); g.position.y += bob; g.rotation.set(m.pitch, m.yaw, -m.roll, 'YXZ'); flapMoth(g, t, m.pow, clamp(Math.hypot(m.vel.x, m.vel.z) / 60));
    // Pip
    const pip = this.pip, got = S.step >= 4; pip.visible = S.step >= 2 && (got || s.type === 'trail' || s.type === 'pip'); if (!got) { pip.position.set(-234.5, 0, 12.5); pip.rotation.set(s.type === 'pip' ? 0 : .5, 2.4, 0); } else if (!p.onFoot) { pip.position.set(0, 1.0, .5).applyEuler(g.rotation).add(g.position); pip.rotation.set(0, m.yaw, 0); } else { const a = this.cy - 1.15, w = v1.set(p.pos.x + Math.sin(a) * 1.55, p.pos.y + (p.ground ? 0 : .7), p.pos.z + Math.cos(a) * 1.55); if (pip.position.distanceTo(w) > 26) pip.position.copy(w); const o = v2.copy(pip.position); pip.position.x = damp(pip.position.x, w.x, 4.5, dt); pip.position.y = damp(pip.position.y, w.y, 9, dt); pip.position.z = damp(pip.position.z, w.z, 4.5, dt); const d = o.distanceTo(pip.position) / Math.max(dt, .001); pip.body.position.y = d > .6 ? Math.abs(Math.sin(t * 11)) * .16 : Math.sin(t * 2) * .012; pip.hat.position.y = pip.body.position.y; pip.body.rotation.z = d > .6 ? Math.sin(t * 11) * .12 : 0; pip.rotation.y += angDiff(pip.rotation.y, d > .6 ? Math.atan2(pip.position.x - o.x, pip.position.z - o.z) : Math.atan2(p.pos.x - pip.position.x, p.pos.z - pip.position.z)) * Math.min(1, dt * 8); }
    U.uLampCol.value.setRGB(...(got ? (p.onFoot ? [1.3, .82, .36] : [3.4, 2.8, 2.0]) : [.14, .12, .18])).multiplyScalar(1 - U.uDawn.value * .8); if (p.onFoot) { U.uLampPos.value.copy(pip.position).y += 1.1; if (!got) U.uLampPos.value.copy(p.pos).y += 1.5; U.uLampDir.value.set(Math.sin(p.yaw), -.1, Math.cos(p.yaw)).normalize(); } else { U.uLampDir.value.set(Math.sin(m.yaw), -.16, Math.cos(m.yaw)).normalize(); U.uLampPos.value.copy(m.pos).addScaledVector(U.uLampDir.value, 2.6).y += .6; }
    // the other lamplings: up the tower, and home again once it's morning
    const up = S.step >= 17 && !S.ending, home = !!S.ending; this.lamps.forEach((l, k) => { l.visible = (up || home) && !(home && k > 11); if (!l.visible) return; if (up) { const a = k / 26 * TAU, R = k % 2 ? 7.5 : 10; l.position.set(Math.cos(a) * R, 235.15 + Math.abs(Math.sin(t * 2 + k)) * .12, -480 + Math.sin(a) * R); l.rotation.y = -a - Math.PI / 2; } else { const q = [WHO.quill, WHO.juniper, WHO.ferro, WHO.odalys][k % 4].at, a = k * 2.1 + Math.sin(t * .2 + k) * .8, R = 2.6 + k % 3; l.position.set(q[0] + Math.cos(a) * R, Math.abs(Math.sin(t * 3 + k * 2)) * .14, q[2] + Math.sin(a) * R); l.rotation.y = -a + t * .1; } });
    for (const c of this.clueMesh) { const d = S.sites[c.site]; c.g.visible = s.type === 'sites' && !!d && !d.c.includes(c.k); c.b.visible = U.uSense.value > .3; }
    for (const l of this.lost) { const v = !S.found.includes(l.i); l.m.visible = v; if (v) { l.m.rotation.y = t * 1.4 + l.i; l.m.position.y = l.p.y + Math.sin(t * 2 + l.i) * .12; l.b.visible = U.uSense.value > .3; } }
    if (this.boat) { this.boat.position.y = -.5 + Math.sin(t * .9) * .18; this.boat.rotation.z = Math.sin(t * .7) * .03; } this.city.orb.material.uniforms.k.value = S.ending ? .5 : 1 + U.uFlash.value;
  }
  camera(dt) {
    const p = this.pl, c = this.cam; let fov = 62; if (this.facing && this.ui.talking) { const n = this.facing, a = v1.copy(n.p).setY(n.p.y + 1.5), b = v2.copy(p.pos).setY(p.pos.y + 1.5), side = v3.set(b.z - a.z, 0, a.x - b.x).normalize(); const w = b.clone().lerp(a, -.25).addScaledVector(side, 1.25); w.y += .25; this.cpos.lerp(w, 1 - Math.exp(-5 * dt)); c.position.copy(this.cpos); (this.cl ||= a.clone()).lerp(a.clone().lerp(b, .22), 1 - Math.exp(-7 * dt)); c.lookAt(this.cl); fov = 46; }
    else {
      const fly = !p.onFoot, sp = fly ? this.mo.vel.length() : 0, H = fly ? 2.3 : 1.65, D = fly ? 10.5 + sp * .035 : p.glide ? 6.2 : 4.3, t = v1.copy(this.focus()); t.y += H; if (!fly) { t.x -= Math.cos(this.cy) * .55; t.z += Math.sin(this.cy) * .55; } if (this.smooth === undefined || Math.abs(this.smooth - t.y) > 4) this.smooth = t.y; this.smooth = damp(this.smooth, t.y, fly ? 30 : 16, dt); t.y = this.smooth;
      const cp = Math.cos(this.cp), dx = -Math.sin(this.cy) * cp, dy = Math.sin(this.cp), dz = -Math.cos(this.cy) * cp; let d = D; for (let k = .3; k <= D; k += .3) { const y = t.y + dy * k; if (y < .3 || this.city.inside(t.x + dx * k, y, t.z + dz * k, .22)) { d = Math.max(.5, k - .3); break; } } this.cd = d < this.cd ? damp(this.cd, d, 30, dt) : damp(this.cd, d, 4, dt); this.cd = Math.min(this.cd, d + .25); c.position.set(t.x + dx * this.cd, Math.max(.28, t.y + dy * this.cd), t.z + dz * this.cd);
      this.shake = Math.max(0, (this.shake || 0) - dt * 1.6); const k = this.shake * .5 + (fly ? sp * .0002 : 0); c.position.x += (Math.random() - .5) * k; c.position.y += (Math.random() - .5) * k; c.lookAt(v2.set(t.x - dx * 20, t.y - dy * 20, t.z - dz * 20)); if (fly) c.rotateZ(this.mo.roll * .22); this.cpos.copy(c.position); this.cl = null; fov = fly ? 62 + clamp(sp / 80) * 20 : p.glide ? 68 : 62; this.hero.mesh.visible = !fly && this.cd > 1;
    } if (Math.abs(c.fov - fov) > .05) { c.fov = damp(c.fov, fov, 4, dt); c.updateProjectionMatrix(); }
    this.R.rain.material.uniforms.uVel.value.copy(p.onFoot ? p.vel : this.mo.vel);
  }
  targets() {
    const s = this.step, S = this.S, at = a => V(...a); if (s.type === 'talk') return [at(WHO[s.who].at)]; if (s.type === 'rings') return this.ringRun?.story ? [this.ringRun.pts[this.ringRun.i]] : []; if (s.type === 'board') return [this.mo.pos.clone()]; if (s.type === 'trail') return []; if (s.type === 'pip' || s.type === 'marrow') return [at(s.at)];
    if (s.type === 'sites') return SITES.flatMap(q => !S.sites[q.id] ? [at(WHO[q.id].at)] : S.sites[q.id].c.length < 3 ? (Math.hypot(this.focus().x - WHO[q.id].at[0], this.focus().z - WHO[q.id].at[2]) < 70 ? q.clues.filter((c, k) => !S.sites[q.id].c.includes(k)).map(c => at(c.at)) : [at(WHO[q.id].at)]) : []);
    if (s.type === 'masts') return ['mastA', 'mastB', 'mastC'].filter(k => !S.masts.includes(k)).map(k => placePos(k).setY(65)); if (s.type === 'pads') return this.city.pads.filter((q, i) => !S.pads.includes(i)).map(q => q.clone()); if (s.type === 'magpies') return this.life.birds.filter(b => !b.off).map(b => b.g.position.clone()); return [];
  }
  allMarks() { const S = this.S, T = this.targets(), L = T.map(p => ({ x: p.x, z: p.z, p, col: '#ffe14d', main: true })); if (S.step > 4 && !this.job) for (const q of this.posts) L.push({ x: q.x, z: q.z, col: '#5dffb0' }); if (this.job) L.unshift({ x: this.job.p.x, z: this.job.p.z, p: this.job.p, col: '#5dffb0', main: true }); if (this.ringRun && !this.ringRun.story) { const p = this.ringRun.pts[this.ringRun.i]; L.unshift({ x: p.x, z: p.z, p, col: '#ff8de0', main: true }); } if (S.step > 9) { L.push({ x: -240, z: 33, col: '#ff8de0' }); NESTS.forEach((n, i) => { if (!S.nests.includes(i)) L.push({ x: n[0], z: n[2], col: '#ff4f6a' }); }); } if (S.step > 5) L.push({ x: 251, z: 250, col: '#b6ff3c' }); if (this.way) L.push({ x: this.way.x, z: this.way.z, p: this.way, col: '#ffffff', main: true }); return this.marksAll = L; }
  hud(dt) {
    const s = this.step, S = this.S, P = this.focus(); let x = ''; if (s.type === 'sites') x = `${this.clues().length} of 9 clues`; else if (s.type === 'rings' && this.ringRun) x = `Ring ${this.ringRun.i + 1} of ${this.ringRun.pts.length}`; else if (s.type === 'magpies') x = `${this.magLeft} left. ${this.pl.onFoot ? 'You need the Moth!' : 'Point at one and click'}`; else if (s.type === 'masts') x = `${S.masts.length} of 3`; else if (s.type === 'pads') x = `${S.pads.length} of 4`; else if (s.type === 'free') x = `${S.found.length} of ${LOST.length} lost things`; else if (s.type === 'trail') x = this.sense ? '' : 'Turn your goggles on to see them';
    if (this.job) this.ui.goal(s.ch, 'Deliver the parcel', 'Follow the green light'); else if (this.ringRun?.race !== undefined) this.ui.goal(s.ch, RACES[this.ringRun.race].name, `Ring ${this.ringRun.i + 1} of ${this.ringRun.pts.length}`); else this.ui.goal(s.ch, s.goal, x); this.ui.timer(this.job ? this.job.t : this.ringRun?.race !== undefined ? this.ringRun.t : null); this.ui.money(S.glints);
    const M = this.allMarks(), main = M.filter(m => m.main && m.p); this.ui.compass(this.cy); this.hT = (this.hT || 0) + 1; if (this.hT % 3 === 0) this.ui.mini(P.x, P.z, this.cy, M);
    const W = innerWidth, H = innerHeight, c = this.cam; c.updateMatrixWorld(); this.ui.markers(main.map(m => ({ p: m.p, col: m.col, d: m.p.distanceTo(P) })).filter(m => m.d > 3.5), q => { v1.copy(q); v1.y += 3; v1.applyMatrix4(c.matrixWorldInverse); const back = v1.z > 0; v1.applyMatrix4(c.projectionMatrix); let a = v1.x, b = v1.y; if (back) { a = -a; b = -Math.abs(b) - .2; const k = Math.max(Math.abs(a), .001); if (k < 1) a = Math.sign(a || 1); } const off = back || Math.abs(a) > .9 || Math.abs(b) > .78; a = clamp(a, -.9, .9); b = clamp(b, -.62, .74); return { x: (a + 1) / 2 * W, y: (1 - b) / 2 * H, off }; });
    const T = this.job ? this.job.p : main.find(m => m.col === '#ffe14d')?.p; this.beam.visible = !!T && s.type !== 'rings' && s.type !== 'magpies' && T.distanceTo(P) > 6; if (T) this.beam.position.copy(T); this.beam.material.uniforms.c.value.set(this.job ? '#5dffb0' : '#ffe14d'); this.wayBeam.visible = !!this.way; if (this.way) { this.wayBeam.position.copy(this.way); if (this.way.distanceTo(P) < 12) { this.way = null; this.ui.toast('You made it!'); } }
    $('aim').classList.toggle('on', !this.pl.onFoot && this.life.birds.length > 0); $('aim').classList.toggle('hot', !!this.aimed);
    const d = districtOf(P.x, P.z); if (onLand(P.x, P.z) && d !== this.dist) { this.dT = (this.dT || 0) + dt; if (this.dT > 1.2) { this.dist = d; this.dT = 0; if (!this.ringRun) this.ui.place(DISTRICTS[d].name, DISTRICTS[d].col); } } else this.dT = 0;
  }
}
const g = new Game(); g.boot().catch(e => { console.error(e); $('load').textContent = 'Something went wrong starting the city. Try reloading, or a different browser.'; });
if (new URLSearchParams(location.search).has('debug')) window.nj = g;

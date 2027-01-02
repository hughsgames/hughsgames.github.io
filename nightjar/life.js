// What makes Vesper feel lived in: crowds, traffic, trains, the whale, the thieving magpies.
import { THREE, rng, clamp, damp, TAU, instanced, lit, angDiff } from './core.js';
import { randomLook, trainGeo, makeWhale, makeJelly, makeTeacup, makeMagpie } from './models.js';
import { trafficGeos, shaft, gloss, makeWarden } from './cars.js';
import { Crowd } from './humans.js';
import { Model } from './core.js';
import { onLand, districtOf } from './city.js';

const COLS = ['#0a0d11', '#12171d', '#d8dfe6', '#1a2430', '#0c1a30', '#aab4be', '#06080a', '#2a3644'].map(c => new THREE.Color(c));
export class Life {
  constructor(scene, city, people) {
    this.scene = scene; this.city = city; this.r = rng(321); this.setPeople(people);
    const [sedan, cab, sport, hauler] = trafficGeos(); this.truckGeo = hauler; const r = this.r; this.sets = [];
    const set = (geo, n, make) => { const m = instanced(geo, n, gloss), cars = []; for (let i = 0; i < n; i++) { const c = make(i); cars.push(c); const t = r.pick(COLS); m.geometry.attributes.aTint.setXYZ(i, t.r, t.g, t.b); } scene.add(m); this.sets.push({ m, cars }); };
    const lane = (hs, sp, big) => { const ns = r.chance(.5); let k; do k = 40 + 80 * r.int(-12, 8); while (ns && (Math.abs(k) < 130 || Math.abs(k) === 200 && hs[0] < 20)); const dir = r.chance(.5) ? 1 : -1; return { ns, k: k + dir * (big ? 5 : 3.4), dir, s: r.range(-1150, 1150), y: r.pick(hs) + (ns ? 0 : 14), v: sp * r.range(.85, 1.2), cur: 1, w: r() * 9 }; };
    const H = [44, 62, 82, 104, 128, 152, 178, 206, 236];
    set(sedan, 170, () => lane(H, 26)); set(cab, 90, () => lane(H.slice(0, 6), 28)); set(sport, 90, () => lane(H, 36)); set(hauler, 26, () => lane([72, 140, 192, 250], 13, 1));
    set(sedan, 44, () => { const c = lane([0], 12); c.ns = false; c.k = 40 + 80 * r.int(-11, 7) + c.dir * 4; c.y = .12; c.ground = true; return c; });
    const pm = gloss.clone(); pm.uniforms = { ...gloss.uniforms, uGlow: { value: .10 } }; [sedan, cab, sport].forEach((geo, k) => { const L = city.parked.filter(p => p[3] === k), m = instanced(geo, L.length, pm), o = new THREE.Object3D(); L.forEach(([x, z, a], i) => { o.position.set(x, 0, z); o.rotation.y = a; o.updateMatrix(); m.setMatrixAt(i, o.matrix); const t = r.pick(COLS); m.geometry.attributes.aTint.setXYZ(i, t.r, t.g, t.b); }); scene.add(m); });
    // soft dark patches that sit people and cars on the ground
    this.shade = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: 'varying vec2 v;void main(){v=uv-.5;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v;void main(){float r=length(v)*2.;gl_FragColor=vec4(0.,0.,0.,smoothstep(1.,.1,r)*.62);}' }), 240); this.shade.frustumCulled = false; this.shade.layers.set(1); this.shade.renderOrder = 2; scene.add(this.shade); this.marks = [];
    // courier drones, low over the pavements
    const dg = new Model().box(.9, .28, .7, { color: '#dfe6ec' }).box(.6, .42, .5, { at: [0, -.32, 0], color: '#11161c' }).box(.92, .05, .72, { at: [0, .0, 0], color: '#8fd8ff', glow: 2 }); for (const a of [-1, 1]) for (const b of [-1, 1]) dg.ring(.24, .025, { at: [a * .62, .12, b * .46], rot: [Math.PI / 2, 0, 0], color: '#aab4be' }, 10); dg.ball(.07, { at: [0, .02, .38], color: '#eaf4ff', glow: 6 }, 6, 5); this.couriers = instanced(dg.build(), 170, gloss); scene.add(this.couriers); this.cd = Array.from({ length: 170 }, () => ({ ns: r.chance(.5), k: 80 * r.int(-12, 9) + 40 + r.pick([-8, 8]), s: r.range(-1000, 1000), dir: r.chance(.5) ? 1 : -1, y: r.range(8, 30), v: r.range(7, 15), w: r() * 9 }));
    // headlight shafts on the traffic nearest you
    const sh = shaft(26, 3.4, '#d8e8ff', .17); this.beams = new THREE.InstancedMesh(sh.geometry, sh.material, 70); this.beams.frustumCulled = false; this.beams.renderOrder = 9; scene.add(this.beams);
    this.trains = city.rails.map((x, i) => { const t = new THREE.Mesh(trainGeo(), lit); t.position.set(x, 16.2, 0); t.dir = i ? -1 : 1; t.s = i * 300; scene.add(t); return t; });
    this.whale = makeWhale(); scene.add(this.whale); this.jellies = [[-120, 46, 120, '#3d8dff', '#dcecff'], [80, 54, 300, '#3d7dff', '#5a7dff'], [-240, 40, 60, '#3d7dff', '#9fd8ff'], [520, 60, 300, '#46e0d0', '#bfe4ff'], [-620, 130, 200, '#8aa8ff', '#5a7dff']].map(([x, y, z, a, b], i) => { const j = makeJelly(a, b); j.userData = { x, y, z, i }; j.scale.setScalar(1.3 + i % 2 * .5); scene.add(j); return j; });
    this.cup = makeTeacup(); this.cup.position.set(-17, 21, 150); this.cup.scale.setScalar(1.3); scene.add(this.cup);
    this.birds = []; this.o = new THREE.Object3D();
  }
  setPeople(n) { for (const c of this.crowds || []) this.scene.remove(c.mesh); const h = Math.ceil(n / 4); this.crowds = [{ who: 'crowd_m1' }, { who: 'crowd_f1' }, { who: 'crowd_m2' }, { who: 'crowd_f2' }].map(o => { const c = new Crowd(h, { ...o, fine: false }); this.scene.add(c.mesh); return c; }); n = h * 4; this.sexOf = i => 'mfmf'[i % 4]; this.walkers = []; for (let i = 0; i < n; i++) { { const k = randomLook(this.r); if (i % 5 === 4) { k.skin = '#b9c4ce'; k.hair = '#8fd8ff'; k.coat = '#cdd6de'; k.leg = '#8e9aa6'; } this.crowds[i % 4].look(i >> 2, k); } this.walkers.push({ bi: 999, bj: 0, s: 0, dir: this.r.chance(.5) ? 1 : -1, v: this.r.range(1, 1.9), off: this.r.range(-.7, .7), ph: this.r() * 9, umb: i % 5 !== 4 && this.r.chance(.5) ? 1 : 0, stop: 0 }); } }
  // A walker goes round and round a block: s runs along its four sides.
  spot(w) { const R = 31.8 + w.off, L = R * 2, s = ((w.s % (L * 4)) + L * 4) % (L * 4), k = Math.floor(s / L), t = s - k * L - R, X = w.bi * 80, Z = w.bj * 80, d = w.dir > 0 ? 0 : Math.PI; return k === 0 ? [X + t, Z - R, Math.PI / 2 + d] : k === 1 ? [X + R, Z + t, d] : k === 2 ? [X - t, Z + R, -Math.PI / 2 + d] : [X - R, Z - t, Math.PI + d]; }
  update(dt, t, pl, cam, dawn, rain) {
    const P = pl.pos, near = P.y < 90;
    for (const c of this.crowds) c.mesh.visible = near;
    if (near) { this.walkers.forEach((w, i) => {
      let [x, z, yaw] = this.spot(w); const dx = x - P.x, dz = z - P.z, d2 = dx * dx + dz * dz;
      if (d2 > 150 * 150 || w.bi === 999) { let n = 0; do { const a = this.r() * TAU, q = w.bi === 999 ? this.r.range(8, 130) : this.r.range(95, 140); w.bi = clamp(Math.round((P.x + Math.cos(a) * q) / 80), -13, 13); w.bj = clamp(Math.round((P.z + Math.sin(a) * q) / 80), -13, 9); } while (districtOf(w.bi * 80, w.bj * 80) === 'marrow' && n++ < 5); w.s = this.r() * 260; [x, z, yaw] = this.spot(w); }
      w.stop = damp(w.stop, d2 < 2.2 ? 1 : 0, 5, dt); const v = w.v * (1 - w.stop); w.s += w.dir * v * dt; w.ph += v * dt * 3.3; w.x = x; w.z = z; w.yaw = w.yaw === undefined ? yaw : w.yaw + angDiff(w.yaw, yaw) * Math.min(1, dt * 7);
      this.crowds[i % 4].pose(i >> 2, x, 0, z, w.yaw, w.ph, .55 * (1 - w.stop), w.umb * (rain > .3 ? 1 : 0), 0);
    }); for (const c of this.crowds) c.flush(); }
    const o = this.o; for (const { m, cars } of this.sets) { cars.forEach((c, i) => {
      if (c.ground) { const x = c.s, ahead = (P.x - x) * c.dir, block = pl.onFoot && P.y < 2 && Math.abs(P.z - c.k) < 2 && ahead > -2 && ahead < 10; c.cur = damp(c.cur, block ? 0 : 1, block ? 8 : 2, dt); }
      c.s += c.v * c.cur * c.dir * dt; if (c.s > 1150) c.s = -1150; if (c.s < -1150) c.s = 1150;
      const y = c.y + Math.sin(t * .8 + c.w) * (c.ground ? .05 : .9), yaw = c.ns ? (c.dir > 0 ? 0 : Math.PI) : (c.dir > 0 ? Math.PI / 2 : -Math.PI / 2); c.px = c.ns ? c.k : c.s; c.py = y; c.pz = c.ns ? c.s : c.k;
      o.position.set(c.px, y, c.pz); o.rotation.set(0, yaw, 0); const e = clamp((1150 - Math.abs(c.s)) / 60, .001, 1); o.scale.setScalar(e); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
    }); m.instanceMatrix.needsUpdate = true; }
    { let k = 0; const put = (x, y, z, w, d, a) => { if (k >= 240) return; o.position.set(x, y + .03, z); o.rotation.set(0, a, 0); o.scale.set(w, 1, d); o.updateMatrix(); this.shade.setMatrixAt(k++, o.matrix); }; for (const q of this.marks) put(...q); if (near) for (const w of this.walkers) if (w.x !== undefined) put(w.x, 0, w.z, .95, .95, 0); for (const q of this.city.parked) if (k < 236 && Math.abs(q[0] - P.x) < 90 && Math.abs(q[1] - P.z) < 90) put(q[0], 0, q[1], 3, 6.4, q[2]); this.shade.count = k; this.shade.instanceMatrix.needsUpdate = true; }
    let bn = 0; for (const { cars } of this.sets) for (const c of cars) { if (bn >= 70 || c.ground) continue; if ((c.px - P.x) ** 2 + (c.py - P.y) ** 2 + (c.pz - P.z) ** 2 > 48000) continue; o.position.set(c.px, c.py + .6, c.pz); o.rotation.set(0, c.ns ? (c.dir > 0 ? 0 : Math.PI) : (c.dir > 0 ? Math.PI / 2 : -Math.PI / 2), 0); o.scale.setScalar(1); o.translateZ(2.6); o.updateMatrix(); this.beams.setMatrixAt(bn++, o.matrix); } this.beams.count = bn; this.beams.instanceMatrix.needsUpdate = true;
    this.cd.forEach((c, i) => { c.s += c.v * c.dir * dt; if (Math.abs(c.s) > 1040) c.s = -Math.sign(c.s) * 1035; o.position.set(c.ns ? c.k : c.s, c.y + Math.sin(t * 1.3 + c.w) * .5, Math.min(c.ns ? c.s : c.k, 760)); o.rotation.set(.16, c.ns ? (c.dir > 0 ? 0 : Math.PI) : (c.dir > 0 ? Math.PI / 2 : -Math.PI / 2), 0); o.scale.setScalar(1); o.updateMatrix(); this.couriers.setMatrixAt(i, o.matrix); }); this.couriers.instanceMatrix.needsUpdate = true;
    for (const tr of this.trains) { tr.s += tr.dir * 26 * dt; if (Math.abs(tr.s) > 1300) tr.s = -Math.sign(tr.s) * 1290; tr.position.z = tr.s; tr.rotation.y = tr.dir > 0 ? 0 : Math.PI; tr.visible = Math.abs(tr.s + 160) < 900; }
    const a = t * .017, W = (u, v) => v.set(Math.cos(u) * 430, 205 + Math.sin(u * 3) * 34, -190 + Math.sin(u) * 480), q = this._v ||= new THREE.Vector3(); W(a, this.whale.position); W(a + .03, q); this.whale.lookAt(q); this.whale.scale.setScalar(1.25);
    for (const j of this.jellies) { const u = j.userData; j.position.set(u.x + Math.sin(t * .11 + u.i) * 22, u.y + Math.sin(t * 1.4 + .6) * 1.1 + Math.sin(t * .2 + u.i) * 5, u.z + Math.cos(t * .09 + u.i) * 22); } this.cup.rotation.y = t * .5;
    for (const b of this.birds) this.fly(b, dt, t, P);
  }
  addBird(home, chase) { const g = makeMagpie(); g.position.copy(home).add(new THREE.Vector3(this.r.range(-20, 20), this.r.range(0, 14), this.r.range(-20, 20))); this.scene.add(g); const b = { g, home: home.clone(), chase, a: this.r() * 9, v: new THREE.Vector3(), off: 0, gone: 0, sp: chase ? 25 : 15 }; this.birds.push(b); return b; }
  // Director Vane's flagship: a big Warden craft that circles the tower and takes several sparks to stop
  addBoss(home, hp) { const g = makeWarden(); g.scale.setScalar(2.1); g.position.copy(home).add(new THREE.Vector3(120, 10, 0)); g.wings = []; this.scene.add(g); const b = { g, home: home.clone(), chase: true, boss: true, hp, a: 0, v: new THREE.Vector3(), off: 0, gone: 0, sp: 31 }; this.birds.push(b); return b; }
  makeTruck() { const m = new THREE.Mesh(this.truckGeo, gloss.clone()); m.material.uniforms = { ...gloss.uniforms, uTint: { value: new THREE.Color('#08090b') } }; const s = shaft(26, 4, '#ff5c6c', .12); s.position.set(0, 1.4, 8); m.add(s); this.scene.add(m); return m; }
  fly(b, dt, t, P) {
    const g = b.g; if (b.off) { b.gone += dt; b.v.y = b.gone < 1 ? -9 : 15; b.v.x *= .98; b.v.z *= .98; g.rotation.y += dt * (b.gone < 1 ? 13 : 0); g.position.addScaledVector(b.v, dt); g.wings.forEach(w => { w.rotation.z = w.side * Math.sin(t * 14) * .5; }); if (b.gone > 5) { this.scene.remove(g); this.birds.splice(this.birds.indexOf(b), 1); } return; }
    if (b.guard > 0) { b.guard -= dt; g.rotation.z = Math.sin(t * 22) * .25 * b.guard; } else if (b.boss) g.rotation.z = 0;
    b.a += dt * (b.guard > 0 ? .62 : b.chase ? .30 : .55); const R = b.boss ? 118 : b.chase ? 95 : 24, want = (this._w ||= new THREE.Vector3()).set(b.home.x + Math.cos(b.a) * R, b.home.y + Math.sin(b.a * 2.3) * (b.boss ? 34 : b.chase ? 16 : 6), b.home.z + Math.sin(b.a * (b.chase && !b.boss ? 1.3 : 1)) * R).sub(g.position);
    want.clampLength(0, b.guard > 0 ? 62 : b.sp); b.v.lerp(want, 1 - Math.exp(-2 * dt)); g.position.addScaledVector(b.v, dt); const fl = this.city.floor(g.position.x, g.position.z, g.position.y + 30) + 5; if (g.position.y < fl) g.position.y = damp(g.position.y, fl + 1, 4, dt);
    g.rotation.y += angDiff(g.rotation.y, Math.atan2(b.v.x, b.v.z)) * Math.min(1, dt * 5); g.wings.forEach(w => { w.rotation.z = w.side * Math.sin(t * 15 + b.a) * .65; });
  }
  zap(b) { b.off = 1; b.v.set(0, -6, 0); }
  clearBirds() { for (const b of this.birds) this.scene.remove(b.g); this.birds.length = 0; }
  bump(p, r) { for (const s of this.sets) for (const c of s.cars) { if (Math.abs(c.px - p.x) < r && Math.abs(c.py + .8 - p.y) < r * .8 && Math.abs(c.pz - p.z) < r) return c; } return null; }
}

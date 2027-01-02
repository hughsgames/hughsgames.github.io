// The flying cars: the ones you drive, the ones in the sky lanes, and the Wardens' pursuit craft.
// The house style is twin hulls with open ring-fans at the corners, so everything looks built by the same city.
import { THREE, Model, litMaterial, shared, LIGHT, TAU, clamp, damp } from './core.js';
import { makeMoth, flapMoth } from './models.js';

// A solid cut from a side-on outline: points are [forward, up].
function slab(pts, w, bevel = .07) {
  const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
  return new THREE.ExtrudeGeometry(s, { depth: Math.max(.01, w - bevel * 2), bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 4 }).translate(0, 0, -(w - bevel * 2) / 2).rotateY(-Math.PI / 2);
}
const P = -1, DARK = '#0b0d10', STEEL = '#23282d', RED = '#ff1f3d', WHITE = '#eaf4ff';
function fan(r, col) {
  const g = new THREE.Group(); g.add(new THREE.Mesh(new Model().ring(r, .09, { rot: [Math.PI / 2, 0, 0], color: STEEL }, 28).ring(r * .9, .025, { at: [0, -.06, 0], rot: [Math.PI / 2, 0, 0], color: col, glow: 3.2 }, 28).cyl(.13, .09, .24, { color: DARK }, 10).build(), gloss));
  const b = new Model(); for (let k = 0; k < 5; k++) b.box(r * .8, .02, .13, { at: [Math.cos(k / 5 * TAU) * r * .48, 0, Math.sin(k / 5 * TAU) * r * .48], rot: [0, -k / 5 * TAU, 0], color: '#3a4248' }); g.blades = new THREE.Mesh(b.build(), gloss); g.add(g.blades); return g;
}
export const gloss = litMaterial({ gloss: true });
const glass = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: shared({}), vertexShader: 'varying vec3 n,vP;void main(){n=mat3(modelMatrix)*normal;vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}', fragmentShader: LIGHT + 'varying vec3 n,vP;void main(){vec3 N=normalize(n),V=normalize(cameraPosition-vP);float f=pow(1.-max(dot(N,V),0.),2.5);vec3 R=reflect(-V,N);vec3 c=fogTint(vP+R*90.)*2.+lmap(vP.xz+R.xz*25.,3.)*exp(-max(vP.y+R.y*25.,0.)/40.)*1.6+vec3(.9,.45,.12)*.10*(1.-f);gl_FragColor=vec4(c,.55+.4*f);}' });
const canopy = (at, sc) => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 14, 0, TAU, 0, Math.PI * .56), glass); m.position.set(...at); m.scale.set(...sc); return m; };
// The soft shaft of light in front of the headlamps
export function shaft(len, r, col, k = .2) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * .06, len, 22, 1, true).translate(0, len / 2, 0).rotateX(Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: shared({ c: { value: new THREE.Color(col) }, k: { value: k } }), vertexShader: 'varying float y;varying vec3 n,v;void main(){y=uv.y;vec4 q=vec4(position,1.);vec3 m=normal;\n#ifdef USE_INSTANCING\nq=instanceMatrix*q;m=mat3(instanceMatrix)*m;\n#endif\nvec4 p=modelViewMatrix*q;n=normalMatrix*m;v=-p.xyz;gl_Position=projectionMatrix*p;}', fragmentShader: 'varying float y;varying vec3 n,v;uniform vec3 c;uniform float k,uDawn;void main(){float e=pow(abs(dot(normalize(n),normalize(v))),1.6);gl_FragColor=vec4(c*k*pow(1.-y,1.7)*e*(1.-uDawn*.85),1.);}' })); m.renderOrder = 9; return m;
}
export const CARS = {
  kestrel: { name: 'Kestrel', d: 'Twin-hull runner. Quick, steady, yours.', top: 46, turn: 4.4, cost: 0 },
  dart: { name: 'Dart', d: 'One-seat racer. Very fast, very twitchy.', top: 55, turn: 6, cost: 260 },
  bison: { name: 'Bison', d: 'Armoured hauler. Traffic bounces off it.', top: 42, turn: 3.4, cost: 180, tough: true },
  moth: { name: 'Moth', d: 'Bo’s secret project. Win all four races to get it.', top: 50, turn: 5.2, cost: 0, races: 4 },
};
export function makeCar(id) {
  if (id === 'moth') { const g = makeMoth(); g.anim = (t, pow, sp) => flapMoth(g, t, pow, sp); g.add(shaft(30, 5, '#fff0cf', .1).translateY(.9).translateZ(1.8)); return g; }
  const g = new THREE.Group(), m = new Model(), mat = litMaterial({ gloss: true }); g.paint = mat.uniforms.uTint.value; g.fans = []; const F = (x, y, z, r, c = '#58b4ff') => { const f = fan(r, c); f.position.set(x, y, z); f.side = Math.sign(x); g.add(f); g.fans.push(f); };
  if (id === 'kestrel') {
    m.add(slab([[-2.2, .5], [-2.55, .95], [-1.5, 1.28], [.2, 1.3], [2.2, .86], [2.55, .6], [1.9, .42], [-1.7, .36]], 1.5, .1), { color: '#fff', glow: P }).add(slab([[-1.9, 1.2], [-2.3, 1.55], [-2.5, 1.5], [-2.3, 1.0]], 1.3, .04), { color: DARK });
    for (const s of [-1, 1]) { m.add(slab([[-2.9, .62], [-2.7, .98], [-.4, .94], [2.5, .72], [3.15, .5], [2.6, .3], [-2.4, .32]], .5, .08), { at: [s * 1.18, 0, 0], color: '#fff', glow: P }).box(.06, .05, 4.6, { at: [s * 1.46, .60, -.1], color: '#58b4ff', glow: 1.7 }).box(.36, .06, .07, { at: [s * 1.18, .60, 3.0], rot: [0, 0, s * .15], color: WHITE, glow: 7 }).box(.08, .40, .06, { at: [s * 1.18, .74, -2.94], rot: [.2, 0, 0], color: RED, glow: 6 }).box(.8, .09, .3, { at: [s * 1.75, .62, 1.55], color: STEEL }).box(.8, .09, .3, { at: [s * 1.75, .68, -1.75], color: STEEL }); F(s * 2.35, .68, 1.55, .66); F(s * 2.4, .74, -1.75, .78); }
    m.box(1.25, .05, .06, { at: [0, 1.02, -2.6], color: RED, glow: 5 }).box(.7, .1, 2.6, { at: [0, .30, 0], color: '#58b4ff', glow: .8 }); for (let k = 0; k < 5; k++) m.box(.9, .05, .10, { at: [0, 1.33 - k * .03, -1.05 - k * .17], color: DARK }); g.add(canopy([0, 1.18, .42], [.66, .50, 1.35]));
  } else if (id === 'dart') {
    m.add(slab([[-1.9, .7], [-2.1, 1.0], [-.7, 1.35], [.3, 1.2], [2.9, .78], [3.2, .68], [1.2, .5], [-1.4, .48]], .62, .1), { color: '#fff', glow: P }); for (const s of [-1, 1]) m.add(slab([[-1.2, .8], [-.9, .92], [.9, .84], [1.3, .7], [-.8, .66]], .16, .03), { at: [s * .62, 0, 0], color: STEEL }).box(.9, .05, .5, { at: [s * .95, .74, -.9], rot: [0, s * .35, s * .08], color: '#fff', glow: P }).box(.05, .05, 1.5, { at: [s * .74, .78, .1], color: '#8fd8ff', glow: 2.4 });
    m.box(.22, .07, .1, { at: [0, .76, 3.1], color: WHITE, glow: 8 }).box(.5, .07, .07, { at: [0, .98, -2.1], color: RED, glow: 6 }); F(1.55, .74, -1.25, .55, '#8fd8ff'); F(-1.55, .74, -1.25, .55, '#8fd8ff'); F(0, .42, 1.75, .42, '#8fd8ff'); g.add(canopy([0, 1.14, .0], [.30, .34, .95]));
  } else {
    m.add(slab([[-3, .5], [-3.1, 1.9], [-2.6, 2.25], [.8, 2.25], [1.7, 1.55], [2.7, 1.35], [2.9, .6], [2.5, .35], [-2.7, .35]], 2.5, .12), { color: '#fff', glow: P }); for (const s of [-1, 1]) { for (let k = 0; k < 4; k++) m.box(.1, 1.1, .7, { at: [s * 1.29, 1.3, -2.3 + k * .95], color: STEEL }); m.box(.5, .12, .08, { at: [s * .85, .95, 2.98], color: WHITE, glow: 7 }).box(.1, .9, .07, { at: [s * 1.1, 1.3, -3.18], color: RED, glow: 5 }); for (const z of [2, -.3, -2.5]) F(s * 2.05, .7, z, .68, '#dcecff'); } m.box(2.1, .1, .3, { at: [0, 2.34, .3], color: '#58b4ff', glow: 2.4 }).box(2.3, .3, .2, { at: [0, .55, 3.0], color: STEEL }); g.add(canopy([0, 1.5, 1.2], [1.1, .62, 1.0]));
  }
  g.add(new THREE.Mesh(m.build(), mat)); g.beam = shaft(34, 6, '#dfeaff', .13); g.beam.position.set(0, .7, id === 'bison' ? 3 : 2.9); g.beam.rotation.x = .07; g.add(g.beam);
  g.anim = (t, pow, sp, steer = 0) => { for (const f of g.fans) { f.blades.rotation.y = t * (14 + pow * 40) * (f.side || 1); f.rotation.set(sp * .95, 0, -steer * .5 + f.side * .06); } }; return g;
}
// Sky-lane traffic: four body shapes, each one mesh, drawn hundreds at a time
export function trafficGeos() {
  const tail = (m, w, y, z) => m.box(w, .09, .08, { at: [0, y, z], color: RED, glow: 2.6 }), head = (m, x, y, z, w = .5) => { for (const s of [-1, 1]) m.box(w, .1, .08, { at: [s * x, y, z], color: WHITE, glow: 7 }); }, under = (m, x, z, c) => { for (const s of [-1, 1]) m.box(.3, .08, z, { at: [s * x, .18, 0], color: c, glow: 1.8 }); };
  const a = new Model().add(slab([[-2.3, .35], [-2.5, .9], [-1.5, 1.05], [-.8, 1.5], [.7, 1.5], [1.6, .98], [2.5, .8], [2.6, .4]], 1.9, .09), { color: '#fff', glow: P }).box(1.96, .32, 1.7, { at: [0, 1.28, 0], color: '#06080a' }); tail(a, 1.7, .78, -2.62); head(a, .65, .62, 2.72); under(a, .9, 3, '#58b4ff');
  const b = new Model().add(slab([[-2.2, .4], [-2.3, 1.7], [1.2, 1.75], [2.1, .95], [2.2, .4]], 1.9, .1), { color: '#fff', glow: P }).box(1.95, .5, 2.2, { at: [0, 1.35, -.2], color: '#06080a' }).box(1.1, .3, .4, { at: [0, 2.0, -.2], color: '#dcecff', glow: 2.2 }); tail(b, 1.7, .9, -2.44); head(b, .7, .66, 2.3, .35); under(b, .9, 2.8, '#ff3b5c');
  const c = new Model().add(slab([[-1.6, .6], [-2.6, 1.15], [-.3, 1.05], [2.6, .62], [2.7, .5], [-1.2, .4]], 1.1, .07), { color: '#fff', glow: P }); for (const s of [-1, 1]) c.add(slab([[-1.8, .5], [-1.9, .75], [1.2, .6], [1.3, .45]], .3, .04), { at: [s * .95, 0, 0], color: STEEL }); tail(c, .9, .98, -2.62); head(c, .95, .56, 1.38, .22); under(c, .95, 1.6, '#8fd8ff');
  const d = new Model().add(slab([[-9, .6], [-9.2, 3.8], [5.6, 3.9], [7.4, 2.5], [7.6, .8]], 4.2, .2), { color: '#fff', glow: P }); for (let k = 0; k < 6; k++) d.box(4.5, 3.4, .5, { at: [0, 2.2, -8 + k * 2.4], color: STEEL }); d.box(4.3, .7, .2, { at: [0, 3, 6.95], rot: [-.9, 0, 0], color: '#dcecff', glow: 1.6 }); tail(d, 3.8, 1, -9.5); head(d, 1.6, 1.1, 7.85, .7); under(d, 2, 13, '#dcecff'); for (const s of [-1, 1]) d.ball(.22, { at: [s * 2.1, 4.1, -8.6], color: RED, glow: 6 }, 6, 5);
  return [a, b, c, d].map(m => m.build());
}
// The Wardens: a black vertical ring with a slit eye. Nothing else in the sky looks like it.
export function makeWarden() {
  const g = new THREE.Group(), m = new Model().ring(1.75, .26, { at: [0, 1.4, 0], color: '#0a0b0e' }, 36).ring(1.48, .05, { at: [0, 1.4, 0], color: '#c4dcff', glow: 3.5 }, 36).add(slab([[-2.6, 1.3], [-1.2, 1.9], [1.9, 1.5], [2.6, 1.3], [1.9, 1.1], [-1.2, .9]], .8, .1), { color: '#0d0f13' }).box(.5, .07, .1, { at: [0, 1.32, 2.66], color: '#f4efff', glow: 9 }); for (const s of [-1, 1]) m.box(1.5, .1, .9, { at: [s * 2.2, 1.4, -.5], rot: [0, s * .4, 0], color: '#101318' }).box(.1, .5, .7, { at: [s * 2.95, 1.4, -.8], color: '#c4dcff', glow: 2.4 });
  g.add(new THREE.Mesh(m.build(), gloss)); g.beam = shaft(44, 5, '#d8ccff', .13); g.beam.position.set(0, 1.3, 2.4); g.add(g.beam); return g;
}
export function makeSentry() { const g = new THREE.Group(); g.add(new THREE.Mesh(new Model().ball(.42, { color: '#0d0f13' }).ring(.62, .05, { rot: [Math.PI / 2, 0, 0], color: '#ff3b5c', glow: 3 }, 24).ball(.16, { at: [0, -.34, 0], color: '#ffdfe4', glow: 6 }).build(), gloss)); const c = shaft(9, 3.1, '#ff5c74', .55); c.rotation.x = Math.PI / 2; g.add(c); return g; }

// Inside the car: you sit low between the two hulls, behind a shelf of amber glass.
export class Cockpit {
  constructor(scene) {
    const g = this.g = new THREE.Group(), m = new Model(), K = '#0c0f12', A = '#58b4ff';
    m.add(slab([[.35, -.62], [.42, -.34], [.95, -.25], [1.5, -.31], [1.6, -.7]], 2.7, .03), { color: K }).box(2.5, .012, .012, { at: [0, -.318, .47], color: A, glow: 2 });
    for (const s of [-1, 1]) { m.add(slab([[-.5, -.5], [-.4, -.30], [.9, -.27], [1.2, -.5]], .22, .03), { at: [s * 1.12, 0, 0], color: '#14181c' }); m.cyl(.026, .034, 1.55, { at: [s * .98, .24, .95], rot: [-.72, 0, s * .34], color: K }, 8); m.box(.03, .008, .9, { at: [s * 1.02, -.245, .25], color: '#ff2f4f', glow: 1.3 }); for (let k = 0; k < 6; k++) m.box(.035, .014, .035, { at: [s * (.66 + (k % 3) * .07), -.300 + .012 * (k > 2), .50 + (k > 2) * .07], color: [A, '#8fd8ff', '#ff2f4f'][k % 3], glow: 1.6 }); }
    m.cyl(.024, .024, 2.0, { at: [0, .80, .46], rot: [0, 0, Math.PI / 2], color: K }, 8); const dark = litMaterial({ inside: true }); g.add(new THREE.Mesh(m.build(), dark));
    const y = new Model().ring(.13, .014, { at: [-.10, 0, 0], color: '#20262b' }, 20).ring(.13, .014, { at: [.10, 0, 0], color: '#20262b' }, 20).cyl(.018, .018, .4, { at: [0, -.03, .18], rot: [1.3, 0, 0], color: '#20262b' }, 8).box(.05, .02, .02, { at: [0, .0, -.01], color: A, glow: 2 }); this.yoke = new THREE.Mesh(y.build(), dark); this.yoke.position.set(0, -.36, .40); g.add(this.yoke);
    { const d = new Model(), N = '#2a3036'; for (const s of [-1, 1]) { // the two hulls ahead of you, and the little things within reach
        d.add(slab([[1.2, .94], [2.5, .72], [3.15, .5], [2.6, .3], [1.2, .32]], .5, .08), { at: [s * 1.18, -1.42, 0], color: N }).box(.3, .05, .05, { at: [s * 1.18, -.80, 2.95], color: '#eaf4ff', glow: 3 }).box(.05, .03, 1.5, { at: [s * 1.18, -.60, 1.7], color: A, glow: .8 });
        for (let k = 0; k < 9; k++) d.box(.30, .006, .010, { at: [s * .62, -.262 + k * .0006, .74 + k * .022], color: '#1d2327' }); d.cyl(.045, .045, .03, { at: [s * .28, -.315, .445], rot: [1.3, 0, 0], color: '#2a3036' }, 16).cyl(.030, .030, .034, { at: [s * .28, -.313, .440], rot: [1.3, 0, 0], color: '#0a0c0e' }, 16).box(.006, .028, .006, { at: [s * .28, -.305, .424], color: A, glow: 2 });
        d.box(.05, .20, .62, { at: [s * .98, -.44, .05], color: '#1a1e21' }).box(.02, .03, .26, { at: [s * .945, -.38, .12], color: '#3a4248' }); for (let k = 0; k < 4; k++) d.ball(.011, { at: [s * .93, -.325, -.05 + k * .075], color: k % 2 ? '#8fd8ff' : A, glow: 1.5 }, 6, 5); }
      d.box(.62, .07, .24, { at: [0, .735, .40], color: '#12171a' }); for (let k = 0; k < 9; k++) d.cyl(.007, .009, .035, { at: [-.24 + k * .06, .688, .38], rot: [k % 3 ? .35 : -.35, 0, 0], color: '#7c868c' }, 6).ball(.0075, { at: [-.24 + k * .06, .697, .325], color: ['#8fd8ff', A, '#ff2f4f'][k % 3], glow: 1.8 }, 5, 4);
      d.cyl(.036, .030, .085, { at: [-.86, -.222, .52], color: '#6a2020' }, 14).ring(.022, .006, { at: [-.825, -.222, .52], color: '#6a2020' }, 12).box(.10, .004, .07, { at: [.36, -.255, .60], rot: [.1, .3, 0], color: '#c9b98a' }); g.add(new THREE.Mesh(d.build(), dark));
      const c = this.charm = new THREE.Group(); c.add(new THREE.Mesh(new Model().cyl(.0015, .0015, .15, { at: [0, -.075, 0], color: '#8a8a80' }, 4).add(new THREE.SphereGeometry(.026, 12, 9), { at: [0, -.17, 0], color: '#8fd8ff', glow: .5 }).ring(.036, .003, { at: [0, -.17, 0], rot: [.5, .4, 0], color: '#8fd8ff', glow: .7 }, 20).build(), dark)); c.position.set(.14, .70, .48); g.add(c); }
    this.cv = document.createElement('canvas'); this.cv.width = 768; this.cv.height = 192; this.tex = new THREE.CanvasTexture(this.cv); const sm = new THREE.ShaderMaterial({ uniforms: { t: { value: this.tex } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v;uniform sampler2D t;void main(){vec3 c=texture2D(t,v).rgb;gl_FragColor=vec4(c*c*.9*(.88+.12*sin(v.y*420.)),1.);}', side: THREE.DoubleSide });
    for (let k = 0; k < 3; k++) { const p = new THREE.PlaneGeometry(.44, .22), U = p.attributes.uv; for (let i = 0; i < 4; i++) U.setX(i, (k + U.getX(i)) / 3); const q = new THREE.Mesh(p, sm); q.position.set(-(k - 1) * .50, -.205, .62 - Math.abs(k - 1) * .05); q.rotation.set(0, Math.PI + (k - 1) * .22, 0, 'YXZ'); q.rotateX(-.35); g.add(q); }
    g.visible = false; g.traverse(o => { o.frustumCulled = false; }); scene.add(g); this.n = 0;
  }
  draw(sp, alt, yaw, heat, goal) {
    if (this.n++ % 4) return; const x = this.cv.getContext('2d'); x.fillStyle = '#060403'; x.fillRect(0, 0, 768, 192); x.strokeStyle = '#1d4470'; x.lineWidth = 3; for (let k = 0; k < 3; k++) x.strokeRect(k * 256 + 8, 8, 240, 176); const f = p => { x.font = `600 ${p}px "Saira Condensed", sans-serif`; }; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = '#58b4ff'; f(92); x.fillText(Math.round(sp * 3.6), 128, 82); f(30); x.fillText('KM / H', 128, 142); for (let k = 0; k < 20; k++) { x.fillStyle = k / 20 < sp / 90 ? (k > 14 ? '#ff2f4f' : '#58b4ff') : '#0c1826'; x.fillRect(22 + k * 10.8, 162, 8, 12); }
    x.save(); x.beginPath(); x.rect(266, 12, 236, 168); x.clip(); x.translate(384, 104); x.strokeStyle = '#8fd8ff'; x.lineWidth = 3; x.beginPath(); x.arc(0, 0, 62, 0, 7); x.stroke(); x.fillStyle = '#8fd8ff'; f(28); ['N', 'W', 'S', 'E'].forEach((t, i) => { const a = Math.PI - yaw + i * -Math.PI / 2; x.fillText(t, Math.sin(-a) * 44, -Math.cos(a) * 44); }); x.beginPath(); x.moveTo(0, -14); x.lineTo(9, 11); x.lineTo(-9, 11); x.fill(); if (goal != null) { x.fillStyle = '#58b4ff'; x.beginPath(); x.arc(Math.sin(goal) * 62, -Math.cos(goal) * 62, 9, 0, 7); x.fill(); } x.restore();
    x.fillStyle = heat ? '#ff2f4f' : '#58b4ff'; f(76); x.fillText(heat ? 'RUN' : Math.round(alt), 640, 82); f(30); x.fillText(heat ? 'WARDENS' : 'METRES UP', 640, 142); this.tex.needsUpdate = true;
  }
}

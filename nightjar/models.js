// Everything with a shape of its own: people, lamplings, the Moth, the city's beetles, magpies and holograms.
import { THREE, Model, shared, LIGHT, lit, lit2, litMaterial, instanced, TAU, rng } from './core.js';

// ---------- people ----------
// One shape for everybody. `part` says which limb a point belongs to (so the shader can swing it),
// `role` says whose colour it takes: 1 coat, 2 skin, 3 trousers, 4 hair, 5 umbrella.
export function figureGeo(hero) {
  const m = new Model(), W = '#ffffff';
  m.lathe([[0, .78], [.24, .78], [.29, .80], [.25, 1.12], [.22, 1.36], [.13, 1.50], [0, 1.52]], { color: W, role: 1 }, 14);
  m.lathe([[.30, .58], [.27, .80], [.25, .95]], { color: '#cccccc', role: 1 }, 14);
  for (const s of [-1, 1]) {
    const leg = s < 0 ? 1 : 2, arm = s < 0 ? 3 : 4;
    m.cyl(.085, .075, .74, { at: [s * .11, .46, 0], color: W, role: 3, part: leg }, 8); m.box(.15, .13, .30, { at: [s * .11, .065, .05], color: hero ? '#14181b' : '#0c0d10', part: leg }); if (hero) m.cyl(.10, .095, .24, { at: [s * .11, .22, 0], color: '#20262b', part: leg }, 8);
    m.cyl(.068, .058, .56, { at: [s * .29, 1.15, 0], rot: [0, 0, s * .10], color: W, role: 1, part: arm }, 8); m.ball(.062, { at: [s * .32, .85, 0], color: W, role: 2, part: arm }, 7, 5);
  }
  m.cyl(.06, .07, .12, { at: [0, 1.54, 0], color: W, role: 2, part: 5 }, 8); m.ball(.155, { at: [0, 1.70, 0], scale: [.94, 1.08, 1], color: W, role: 2, part: 5 }, 14, 10);
  for (const s of [-1, 1]) m.ball(.021, { at: [s * .055, 1.71, .145], color: '#0c0a12', part: 5 }, 6, 5);
  m.add(new THREE.SphereGeometry(.172, 14, 8, 0, TAU, 0, 1.75), { at: [0, 1.725, -.02], rot: [-.42, 0, 0], color: W, role: 4, part: 5 });
  if (hero) { // a night-runner's jacket: matt black, high collar, one live seam, a visor and a jet pack
    m.lathe([[.335, .74], [.31, .98], [.27, 1.25], [.25, 1.42], [.16, 1.52]], { color: W, role: 1 }, 16); m.lathe([[.20, 1.40], [.185, 1.60], [.17, 1.64]], { at: [0, 0, -.02], color: '#1a1f24' }, 14);
    for (const s of [-1, 1]) { m.box(.13, .09, .24, { at: [s * .255, 1.43, 0], rot: [0, 0, -s * .3], color: '#2a3138' }); m.cyl(.07, .055, .30, { at: [s * .10, 1.17, -.31], color: '#2a3138' }, 10); m.cyl(.045, .045, .03, { at: [s * .10, 1.01, -.31], color: '#8dffea', glow: 3 }, 10); }
    for (let k = 0; k < 8; k++) m.box(.022, .09, .02, { at: [.07 + Math.sin(k * .5) * .03, .80 + k * .085, .335 - k * .0135], rot: [-.14, 0, 0], color: '#ffb02e', glow: 3.4 });
    m.box(.022, .46, .02, { at: [0, 1.17, -.395], color: '#ffb02e', glow: 2.6 });
    m.add(new THREE.CylinderGeometry(.168, .168, .062, 18, 1, true, -1.25, 2.5), { at: [0, 1.715, .008], color: '#ffb02e', glow: 3, part: 5 }); m.box(.03, .10, .12, { at: [.168, 1.73, 0], color: '#2a3138', part: 5 });
    m.box(.16, .22, .09, { at: [-.30, .80, .02], color: '#2a3138' }); m.box(.05, .05, .15, { at: [.335, .98, .04], rot: [.2, 0, 0], color: '#8dffea', glow: 1.6, part: 4 });
    for (let k = -3; k < 3; k++) { // the glider: six panes of solid light
      const a = (k + .5) * .36, at = z => [Math.sin(a) * 1.75, 1.95 + Math.cos(a) * .75, z], rot = [0, 0, -a * .8];
      m.box(.60, .015, .62, { at: at(.05), rot, color: '#ffffff', role: 5, part: 6, glow: .5 }).box(.60, .03, .03, { at: at(.36), rot, color: '#ffffff', role: 5, part: 6, glow: 4 }).box(.60, .03, .03, { at: at(-.26), rot, color: '#ffffff', role: 5, part: 6, glow: 2.5 });
    }
  } else {
  // the umbrella, with a glowing rim
  m.cyl(.012, .012, 1.15, { at: [.32, 1.62, .12], color: '#2a2630', part: 6 }, 5);
  m.lathe([[0, .33], [.25, .29], [.50, .18], [.68, 0]], { at: [.32, 2.02, .12], color: W, role: 5, part: 6, glow: .12 }, 10); m.lathe([[.68, 0], [.50, .17], [.25, .28], [0, .32]], { at: [.32, 2.015, .12], color: W, role: 5, part: 6, glow: .35 }, 10);
  m.ring(.68, .011, { at: [.32, 2.02, .12], rot: [Math.PI / 2, 0, 0], color: W, role: 5, part: 6, glow: 2.6 }, 10);
  }
  return m.build(THREE.InstancedBufferGeometry);
}
const PV = /* glsl */`
attribute vec3 color;attribute float glow,part,role;attribute vec4 iPos,iAnim;attribute vec3 iCoat,iSkin,iLeg,iHair,iUmb;
varying vec3 vC,vN,vP;varying float vG;uniform float uTime;
void rx(inout vec3 p,inout vec3 n,float a,vec3 o){float c=cos(a),s=sin(a);p-=o;p.yz=mat2(c,s,-s,c)*p.yz;n.yz=mat2(c,s,-s,c)*n.yz;p+=o;}
void main(){vec3 p=position,n=normal;float ph=iAnim.x,am=iAnim.y,um=iAnim.z,up=iAnim.w;float s=sin(ph);
 if(part==1.)rx(p,n,s*am,vec3(0,.84,0));if(part==2.)rx(p,n,-s*am,vec3(0,.84,0));
 if(part==3.)rx(p,n,mix(-s*am*.8,0.,um*.0)-up*3.0,vec3(0,1.42,0));if(part==4.)rx(p,n,mix(s*am*.8,-1.15,um)-up*(3.-1.15*um),vec3(0,1.42,0));
 if(part==6.){float k=step(.01,um);p=mix(vec3(.3,1.1,0.),p,um*k);p.y+=up*.42*um;}
 if(part==7.){float w=(1.5-p.y);p.x+=sin(uTime*3.+p.y*7.)*.07*w;p.z-=w*(.25*am+up*.4);p.y+=w*w*.5*(am*.5+up);}
 if(part!=1.&&part!=2.)p.y+=abs(cos(ph))*am*.06;else p.y+=abs(cos(ph))*am*.02;
 float c=cos(iPos.w),t=sin(iPos.w);mat3 R=mat3(c,0,-t,0,1,0,t,0,c);p=R*p+iPos.xyz;n=R*n;
 vC=color;if(role==1.)vC*=iCoat;else if(role==2.)vC*=iSkin;else if(role==3.)vC*=iLeg;else if(role==4.)vC*=iHair;else if(role==5.)vC*=iUmb;
 vG=glow;vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;vN=mat3(modelMatrix)*n;gl_Position=projectionMatrix*viewMatrix*w;}`;
export class Crowd {
  constructor(n, hero = false) {
    this.n = n; const g = figureGeo(hero); this.attr = {};
    for (const [k, s] of [['iPos', 4], ['iAnim', 4], ['iCoat', 3], ['iSkin', 3], ['iLeg', 3], ['iHair', 3], ['iUmb', 3]]) { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); this.attr[k] = a; }
    g.instanceCount = n; this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: shared({ uGlow: { value: 1 }, uOp: { value: 1 } }), vertexShader: PV, fragmentShader: lit.fragmentShader, side: THREE.DoubleSide })); this.mesh.frustumCulled = false;
  }
  look(i, { coat, skin, leg, hair, umb }) { const c = new THREE.Color(); for (const [k, v] of [['iCoat', coat], ['iSkin', skin], ['iLeg', leg], ['iHair', hair], ['iUmb', umb]]) { c.set(v); this.attr[k].setXYZ(i, c.r, c.g, c.b); this.attr[k].needsUpdate = true; } }
  pose(i, x, y, z, yaw, phase, amp, umb, up = 0) { this.attr.iPos.setXYZW(i, x, y, z, yaw); this.attr.iAnim.setXYZW(i, phase, amp, umb, up); }
  flush() { this.attr.iPos.needsUpdate = this.attr.iAnim.needsUpdate = true; }
}
export const SKINS = ['#f2c8a4', '#d9a074', '#a86c44', '#7a4a2e', '#553020', '#e8b48c'];
export const randomLook = r => ({ coat: r.pick(['#1c2024', '#2a2420', '#242a30', '#3a1c20', '#202a2a', '#30302c', '#4a3a22', '#18181c', '#3c3e42']), skin: r.pick(SKINS), leg: r.pick(['#1f1d28', '#2e2630', '#26303a', '#3a2c24']), hair: r.pick(['#15100e', '#3a2014', '#6a3a1a', '#8a8a92', '#a04a2a', '#2a1a3a']), umb: r.pick(['#ff2f4f', '#ffb02e', '#eaf4ff', '#9fd8ff', '#ff6a2e']) });

// ---------- lamplings: little mushroom-shaped lamp robots ----------
export function lamplingGeo() {
  return new Model().lathe([[0, .20], [.10, .20], [.20, .30], [.215, .46], [.17, .58], [0, .60]], { color: '#1d2328' }, 18).ring(.212, .012, { at: [0, .40, 0], rot: [Math.PI / 2, 0, 0], color: '#ffb02e', glow: 2.4 }, 22)
    .lathe([[.30, .60], [.28, .66], [.14, .76], [0, .78]], { color: '#39424a' }, 18).lathe([[0, .595], [.30, .60]], { color: '#ffc46a', glow: 2.6 }, 18).ring(.30, .014, { at: [0, .60, 0], rot: [Math.PI / 2, 0, 0], color: '#ffe0a0', glow: 3 }, 22)
    .box(.24, .11, .03, { at: [0, .47, .195], color: '#050607' }).ball(.03, { at: [-.058, .475, .212], scale: [1, 1.2, .4], color: '#ffe9c4', glow: 4 }, 8, 6).ball(.03, { at: [.058, .475, .212], scale: [1, 1.2, .4], color: '#ffe9c4', glow: 4 }, 8, 6)
    .cyl(.05, .11, .09, { at: [0, .16, 0], color: '#2a3138' }, 12).cyl(.05, .05, .02, { at: [0, .11, 0], color: '#8dffea', glow: 3 }, 12).box(.03, .14, .10, { at: [-.235, .42, 0], color: '#39424a' }).box(.03, .14, .10, { at: [.235, .42, 0], color: '#39424a' }).cyl(.008, .008, .18, { at: [.14, .80, -.05], color: '#39424a' }, 5).ball(.018, { at: [.14, .90, -.05], color: '#ff2f4f', glow: 5 }, 6, 5).build();
}
export function makePip() {
  const g = new THREE.Group(), b = new THREE.Mesh(lamplingGeo(), lit.clone()); b.material.uniforms = shared({ uTint: { value: new THREE.Color(1, 1, 1) }, uGlow: { value: 1 }, uOp: { value: 1 } }); g.add(b); g.body = b;
  const hat = new THREE.Mesh(new Model().cyl(0, .11, .26, { at: [0, .96, 0], color: '#ff4fa3', glow: .3 }, 12).ball(.04, { at: [0, 1.1, 0], color: '#ffe14d', glow: 1.5 }).build(), lit); hat.visible = false; g.add(hat); g.hat = hat; return g;
}

// ---------- the Moth: a little two-seater with four beating wings ----------
export function makeMoth() {
  const g = new THREE.Group(), body = new Model(), P = -1;
  body.add(new THREE.SphereGeometry(1, 22, 14), { at: [0, .95, .25], scale: [.98, .72, 1.75], color: '#ffffff', glow: P });
  for (let k = 0; k < 4; k++) body.ball(.66 - k * .12, { at: [0, .95 + k * .05, -1.35 - k * .55], scale: [1, .86, .82], color: k % 2 ? '#e8dcc8' : '#ffffff', glow: k % 2 ? 0 : P }, 14, 10);
  body.ball(.17, { at: [0, 1.15, -3.25], color: '#ff4f6a', glow: 3 }, 10, 8); body.lathe([[.99, 0], [1.03, .05], [.99, .10]], { at: [0, .82, .25], scale: [1, 1, 1.72], color: '#d09a3a' }, 26);
  for (const s of [-1, 1]) {
    body.ball(.30, { at: [s * .55, .84, 1.62], scale: [1, 1, .6], color: '#fff3cf', glow: 3.4 }, 12, 9); body.ring(.31, .05, { at: [s * .55, .84, 1.68], color: '#d09a3a' }, 16);
    for (let k = 0; k < 7; k++) { const t = k / 6; body.box(.05, .05, .26, { at: [s * (.28 + t * .62), 1.55 + Math.sin(t * 2.2) * .55, 1.1 + t * .95], rot: [-.5 + t, s * .5, 0], color: '#d09a3a' }); if (k > 1) body.box(.34 * (1.1 - t * .6), .025, .05, { at: [s * (.28 + t * .62), 1.55 + Math.sin(t * 2.2) * .55, 1.1 + t * .95], color: '#ffd98a', glow: .9 }); }
    for (const z of [.9, -.9]) { body.cyl(.05, .05, .62, { at: [s * .55, .32, z], rot: [0, 0, s * .4], color: '#3a3440' }, 6); body.ball(.13, { at: [s * .68, .09, z], scale: [1, .6, 1.5], color: '#26222c' }, 8, 6); }
    body.cyl(.18, .24, .5, { at: [s * .62, .72, -1.15], rot: [Math.PI / 2, 0, 0], color: '#3a3440' }, 12); body.cyl(.15, .15, .05, { at: [s * .62, .72, -1.42], rot: [Math.PI / 2, 0, 0], color: '#b6ff3c', glow: 3 }, 12);
  }
  body.box(.5, .05, .25, { at: [0, 1.5, .55], rot: [.5, 0, 0], color: '#26222c' }); for (let k = 0; k < 3; k++) body.ball(.035, { at: [-.14 + k * .14, 1.55, .52], color: ['#b6ff3c', '#ffb02e', '#ff4fa3'][k], glow: 2 }, 6, 5);
  const paint = litMaterial(); g.paint = paint.uniforms.uTint.value; g.add(new THREE.Mesh(body.build(), paint));
  const cab = new THREE.Mesh(new THREE.SphereGeometry(.84, 24, 12, 0, TAU, 0, 1.6), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: shared({}), vertexShader: 'varying vec3 n,vP;void main(){n=mat3(modelMatrix)*normal;vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}', fragmentShader: LIGHT + 'varying vec3 n,vP;void main(){vec3 V=normalize(cameraPosition-vP);float f=pow(1.-max(dot(normalize(n),V),0.),2.);vec3 c=fogTint(vP)*2.+lmap(vP.xz,3.)*.6+vec3(.25,.3,.45)*f;gl_FragColor=vec4(c,.16+.6*f);}' })); cab.position.set(0, 1.28, .3); cab.scale.set(.9, .82, 1.15); g.add(cab);
  const wing = (w, l, c1, c2) => { // a veined, see-through wing
    const s = new THREE.Shape(); s.moveTo(0, .15); s.bezierCurveTo(w * .35, l * .75, w * .85, l * .8, w, l * .35); s.bezierCurveTo(w * 1.02, -l * .1, w * .55, -l * .55, w * .2, -l * .35); s.quadraticCurveTo(0, -l * .2, 0, .15);
    return new THREE.Mesh(new THREE.ShapeGeometry(s, 20).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, uniforms: shared({ w: { value: new THREE.Vector2(w, l) }, a: { value: new THREE.Color(c1) }, b: { value: new THREE.Color(c2) }, g: { value: 1 } }), vertexShader: 'varying vec3 q,vP;void main(){q=position;vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}', fragmentShader: LIGHT + 'varying vec3 q,vP;uniform vec2 w;uniform vec3 a,b;uniform float g;void main(){vec2 p=vec2(q.x/w.x,-q.z/w.y);float an=atan(p.y-.05,p.x+.08);float v=smoothstep(.06,.0,abs(fract(an*3.2)-.5))+smoothstep(.04,.0,abs(fract(length(p)*4.)-.5))*.6;float e=length(p-vec2(.68,.22));float eye=smoothstep(.17,.15,e)-smoothstep(.10,.08,e);vec3 c=mix(a,b,clamp(length(p)*1.05,0.,1.));c=c*(.75+v*1.5+eye*3.)*g*mix(1.,.5,uDawn);gl_FragColor=vec4(fogged(c,vP),.62+.3*v+.3*eye);}' }));
  };
  g.wings = []; for (const s of [-1, 1]) for (const [w, l, z, y] of [[3.7, 2.5, .25, 1.45], [2.5, 2.0, -1.15, 1.3]]) { const p = new THREE.Group(), m = wing(w, l, '#ff9a3c', '#ff4fa3'); m.scale.x = s; p.position.set(s * .55, y, z); p.add(m); p.side = s; p.back = z < 0; p.mat = m.material; g.add(p); g.wings.push(p); }
  return g;
}
export function flapMoth(g, t, power, speed) {
  for (const w of g.wings) { const f = Math.sin(t * (7 + power * 22) - (w.back ? .7 : 0)) * (.10 + power * .34) + .12 + (1 - power) * .25; w.rotation.set(0, w.side * (speed * .55 + (w.back ? .25 : -.1)), w.side * f); w.mat.uniforms.g.value = .8 + power * .8; }
}

export function trainGeo() {
  const m = new Model(); for (let k = 0; k < 6; k++) { m.add(new THREE.CapsuleGeometry(1.5, 9, 4, 12), { at: [0, 1.7, k * 12.8 - 32], rot: [Math.PI / 2, 0, 0], scale: [1, 1, 1], color: '#1a1f24' }); for (const s of [-1, 1]) { m.box(.1, .85, 9, { at: [s * 1.47, 2.0, k * 12.8 - 32], color: '#ffd08a', glow: 1.7 }); m.box(.1, .1, 11, { at: [s * 1.46, 1.1, k * 12.8 - 32], color: '#ff2f4f', glow: 2 }); } } m.ball(.35, { at: [0, 1.7, 38.3], color: '#fff3cf', glow: 5 }); return m.build();
}
// ---------- magpies: thieving clockwork birds ----------
export function makeMagpie() {
  const g = new THREE.Group(), b = new Model().ball(.55, { scale: [.8, .8, 1.35], color: '#1c1a2c' }).ball(.36, { at: [0, .32, .72], color: '#1c1a2c' }).cyl(.0, .13, .5, { at: [0, .28, 1.2], rot: [Math.PI / 2, 0, 0], color: '#d0a03a' }, 8).box(.35, .05, 1.5, { at: [0, .05, -1.3], rot: [.15, 0, 0], color: '#3a3a78' }).ball(.42, { at: [0, -.1, .25], scale: [1, .8, 1], color: '#f0f0ff' });
  for (const s of [-1, 1]) b.ball(.1, { at: [s * .25, .42, .92], color: '#ff4f6a', glow: 4 }, 8, 6); g.add(new THREE.Mesh(b.build(), lit)); g.wings = [];
  for (const s of [-1, 1]) { const w = new THREE.Mesh(new Model().box(1.7, .06, .75, { at: [s * .85, 0, 0], color: '#2c2c60' }).box(.8, .05, .5, { at: [s * 1.25, .03, -.1], color: '#f0f0ff' }).box(1.6, .04, .06, { at: [s * .85, .04, .36], color: '#ff4f6a', glow: 1.6 }).build(), lit); w.position.set(s * .3, .15, .1); w.side = s; g.add(w); g.wings.push(w); } return g;
}
// ---------- holograms ----------
const HF = LIGHT + `varying vec3 n,vP,l;uniform vec3 c1,c2;uniform float k;void main(){vec3 V=normalize(cameraPosition-vP);float f=pow(1.-abs(dot(normalize(n),V)),1.7);float s=.55+.45*sin(l.y*5.-uTime*3.);float g=step(.06,h11(floor(uTime*9.)+floor(vP.y*.2)));vec3 c=mix(c1,c2,clamp(l.y*.05+.5,0.,1.))*(f*1.25+.07)*s*g*k*(1.-uDawn*.6);gl_FragColor=vec4(c*exp(-length(cameraPosition-vP)*.0011),1.);}`;
const holo = (c1, c2, k, move) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: shared({ c1: { value: new THREE.Color(c1) }, c2: { value: new THREE.Color(c2) }, k: { value: k } }), vertexShader: `varying vec3 n,vP,l;uniform float uTime;void main(){vec3 p=position;${move}l=p;n=mat3(modelMatrix)*normal;vP=(modelMatrix*vec4(p,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`, fragmentShader: HF });
export function makeWhale() { // swims between the towers all night
  const m = new Model(), pts = [[0, -34], [1.2, -30], [3.4, -18], [7, -4], [9, 8], [8.6, 18], [6, 26], [2.5, 30.5], [0, 31.5]].map(p => new THREE.Vector2(p[0], p[1]));
  m.add(new THREE.LatheGeometry(pts, 30).rotateX(Math.PI / 2), { scale: [1, .82, 1] });
  for (const s of [-1, 1]) { const f = new THREE.Shape(); f.moveTo(0, 0); f.quadraticCurveTo(s * 9, -2, s * 15, -12); f.quadraticCurveTo(s * 6, -10, 0, -6); m.add(new THREE.ShapeGeometry(f, 10).rotateX(-Math.PI / 2).scale(1, 1, -1), { at: [s * 7.5, -3, 12], rot: [0, 0, -s * .3] }); const t = new THREE.Shape(); t.moveTo(0, 0); t.quadraticCurveTo(s * 7, -1, s * 12, -8); t.quadraticCurveTo(s * 5, -6, 0, -4); m.add(new THREE.ShapeGeometry(t, 8).rotateX(-Math.PI / 2).scale(1, 1, -1), { at: [0, 0, -32] }); }
  return new THREE.Mesh(m.build(), holo('#1fd8c0', '#9fd8ff', 1.1, 'float w=smoothstep(20.,-34.,p.z);p.y+=sin(uTime*.9+p.z*.07)*w*5.;p.y+=abs(p.x)>8.?sin(uTime*.9)*(abs(p.x)-8.)*.3*step(0.,p.z):0.;'));
}
export function makeJelly(c1, c2) {
  const m = new Model().lathe([[0, 4], [2.6, 3.4], [4.4, 1.6], [4.9, 0], [4.2, .3], [0, 1.6]], {}, 26); for (let k = 0; k < 9; k++) { const a = k / 9 * TAU; for (let q = 0; q < 9; q++) m.box(.16, 1.25, .16, { at: [Math.cos(a) * 3.3, -.6 - q * 1.2, Math.sin(a) * 3.3] }); }
  return new THREE.Mesh(m.build(), holo(c1, c2, 1.3, 'float b=sin(uTime*1.4);p.xz*=1.+b*.08*step(0.,p.y);p.x+=sin(uTime*1.1+p.y*.5)*min(p.y,0.)*.12;p.z+=cos(uTime*.9+p.y*.4)*min(p.y,0.)*.10;'));
}
export function makeTeacup() { const m = new Model().lathe([[0, 0], [1.6, 0], [1.7, .3], [3, 1.4], [3.4, 3.2], [3.2, 3.2], [0, 3]], {}, 30).ring(1, .22, { at: [3.9, 1.9, 0] }, 20).lathe([[1.6, -.1], [4.6, .4]], {}, 30); return new THREE.Mesh(m.build(), holo('#ff6a4d', '#ffe14d', 1.5, '')); }
// ---------- small things ----------
export const beamMat = col => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: shared({ c: { value: new THREE.Color(col) } }), vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v;uniform vec3 c;uniform float uTime;void main(){float a=pow(1.-v.y,2.2)*(.6+.4*sin(v.y*30.-uTime*5.));gl_FragColor=vec4(c*a*.34,1.);}' });
export const makeBeam = (col, r = 1.1, h = 26) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 20, 1, true).translate(0, h / 2, 0), beamMat(col)); m.renderOrder = 9; return m; };
export const ringGeo = () => new Model().ring(7, .32, { color: '#ffffff', glow: -1 }, 40).ring(7.7, .1, { color: '#ffffff', glow: -1 }, 40).build();
export const ringMat = col => new THREE.ShaderMaterial({ uniforms: shared({ c: { value: new THREE.Color(col) }, k: { value: 1 } }), vertexShader: 'varying vec3 vP;void main(){vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}', fragmentShader: LIGHT + 'varying vec3 vP;uniform vec3 c;uniform float k;void main(){gl_FragColor=vec4(fogged(c*2.4*k,vP),1.);}' });
export function trinketGeo() { return new Model().add(new THREE.OctahedronGeometry(.28), { color: '#ffe14d', glow: 1.8 }).ring(.42, .022, { color: '#fff3cf', glow: 2 }, 20).build(); }

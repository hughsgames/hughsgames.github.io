// Shared by everything: random numbers, the lighting used by every material, and the model builder.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
export { THREE };

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const TAU = Math.PI * 2;
export const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
export function rng(seed) {
  let s = seed >>> 0;
  const r = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.range = (a, b) => a + (b - a) * r();
  r.int = (a, b) => Math.floor(r.range(a, b + 1));
  r.pick = a => a[Math.floor(r() * a.length)];
  r.chance = p => r() < p;
  return r;
}

// One set of uniforms, shared by reference: change a value here and every material sees it.
const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blank.needsUpdate = true;
const flat = v => { const t = new THREE.DataArrayTexture(new Uint8Array([...v, ...v, ...v, ...v]), 1, 1, 4); t.needsUpdate = true; return t; };
export const U = {
  uSurfC: { value: flat([147, 147, 147, 255]) }, uSurfN: { value: flat([128, 128, 150, 255]) },
  uTime: { value: 0 }, uDawn: { value: 0 }, uFlash: { value: 0 }, uRain: { value: 1 },
  uLightMap: { value: blank }, uLampPos: { value: new THREE.Vector3(0, -99, 0) }, uLampDir: { value: new THREE.Vector3(0, 0, 1) },
  uLampCol: { value: new THREE.Color(0, 0, 0) }, uSun: { value: new THREE.Vector3(0.75, 0.3, 0.55).normalize() },
  uRefl: { value: blank }, uReflM: { value: new THREE.Matrix4() }, uReflOn: { value: 0 },
  uSense: { value: 0 }, uPlayer: { value: new THREE.Vector3() }, uDetail: { value: 1 },
};

// Photographed stone, concrete, asphalt and granite (see tools/make_surfaces.py). If they can't load, the flat stand-ins above stay.
export async function loadSurfaces(size = 1024, aniso = 8) {
  const one = async (name, u) => {
    const im = new Image(); im.src = new URL(`./surfaces/${name}.webp`, import.meta.url).href; await im.decode();
    const c = document.createElement('canvas'); c.width = size; c.height = size * 4; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, size, size * 4);
    const t = new THREE.DataArrayTexture(new Uint8Array(x.getImageData(0, 0, size, size * 4).data.buffer), size, size, 4);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; u.value = t;
  };
  await Promise.all([one('detail', U.uSurfC), one('relief', U.uSurfN)]).catch(e => console.warn('Plain surfaces: the photographed ones did not load', e));
}
// Layers: 0 marble, 1 concrete, 2 asphalt, 3 granite. Slopes are passed in, so it is safe inside branches.
export const SURF = /* glsl */`
uniform highp sampler2DArray uSurfC,uSurfN;
vec3 surfC(vec2 u,float l,vec2 dx,vec2 dy){vec3 c=textureGrad(uSurfC,vec3(u,l),dx,dy).rgb;return c*c*3.;}
vec3 surfN(vec2 u,float l,vec2 dx,vec2 dy){vec3 c=textureGrad(uSurfN,vec3(u,l),dx,dy).rgb;return vec3(c.xy*2.-1.,c.z);}
`;
export const LMAP = 2400; // metres covered by the light map

// Neon light is baked into one top-down picture of the city: every sign and lamp is a soft coloured splat.
// Any surface looks up the colour above its own spot, so thousands of lights cost one texture read.
export const LIGHT = /* glsl */`
uniform float uTime,uDawn,uFlash,uRain,uSense,uDetail;
uniform sampler2D uLightMap;
uniform vec3 uLampPos,uLampDir,uLampCol,uSun,uPlayer;
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.1;a*=.5;}return s;}
vec3 lmap(vec2 p,float lod){vec3 c=textureLod(uLightMap,p/${LMAP}.+.5,lod).rgb;c=c*c*2.1;float l=dot(c,vec3(.33));return max(mix(vec3(l),c,1.35),0.);}
vec3 skyHorizon(){return mix(vec3(.012,.022,.044),vec3(1.05,.56,.38),uDawn);}
vec3 fogTint(vec3 p){
  float h=exp(-max(p.y,0.)/150.);
  vec3 night=mix(vec3(.003,.007,.015),vec3(.009,.018,.036),h)+lmap(p.xz,5.5)*.075*h;
  vec3 day=mix(vec3(.40,.38,.56),vec3(.92,.50,.34),h);
  return mix(night,day,uDawn)+uFlash*vec3(.16,.17,.26);
}
vec3 fogged(vec3 c,vec3 p){
  float d=length(p-cameraPosition);
  float y=max((p.y+abs(cameraPosition.y))*.5,0.);
  float k=mix(.0022,.00062,uDawn)*(.32+.68*exp(-y/130.));
  return mix(c,fogTint(mix(p,cameraPosition,.25)),1.-exp(-d*k));
}
vec3 lightAt(vec3 p,vec3 n){
  float h=max(p.y,0.);
  vec3 near=lmap(p.xz+n.xz*4.,1.5)*exp(-h/8.)*.85*(.55+.45*clamp(1.-n.y,0.,1.)+.35*max(n.y,0.));
  vec3 wide=lmap(p.xz+n.xz*16.,4.5)*exp(-h/30.)*.13;
  vec3 amb=mix(vec3(.008,.013,.022),vec3(.018,.029,.046),n.y*.5+.5);
  vec3 c=near+wide+amb;
  vec3 L=p-uLampPos;float d=length(L);vec3 l=L/max(d,.01);
  float cone=smoothstep(.72,.95,dot(l,uLampDir));
  c+=uLampCol*(cone*max(dot(n,-l),0.)*1./(1.+d*d*.0022)+.16/(1.+d*d*.12));
  c+=uFlash*vec3(.8,.85,1.2)*(.3+.5*max(n.y,0.));
  vec3 day=mix(vec3(.17,.18,.32),vec3(.36,.36,.56),n.y*.5+.5)*.8+vec3(2.9,1.55,.72)*max(dot(n,uSun),0.);
  return mix(c,day+near*.25,uDawn);
}
`;

export const SKY = /* glsl */`
vec3 skyCol(vec3 d){
  float up=max(d.y,0.);
  vec2 q=d.xz/(up+.16);
  float c=fbm(q*1.1+uTime*.008);float c2=fbm(q*2.7-uTime*.013+c);
  float cl=smoothstep(.32,.8,c*.65+c2*.4);
  vec3 night=mix(skyHorizon(),vec3(.003,.005,.008),pow(up,.45));
  night+=cl*mix(vec3(.014,.026,.052),vec3(.030,.040,.058),c2)*(1.-up*.65);
  night+=uFlash*cl*vec3(.9,.95,1.5)*smoothstep(.0,.3,up);
  float s=max(dot(d,uSun),0.);
  vec3 day=mix(vec3(1.1,.60,.40),vec3(.24,.36,.66),pow(up,.5));
  day=mix(day,mix(vec3(1.25,.66,.55),vec3(.8,.72,.85),up),cl*.65);
  day+=vec3(2.6,1.5,.7)*pow(s,24.)*.5+vec3(9.,6.5,3.6)*smoothstep(.9988,.9994,s);
  return mix(night,day,uDawn);
}`;

const shared = extra => Object.assign({}, U, extra);

// Everything that isn't a building or the ground: vertex colours plus a per-vertex glow.
export function litMaterial({ side = THREE.FrontSide, transparent = false, opacity = 1, gloss = false, inside = false } = {}) {
  return new THREE.ShaderMaterial({
    side, transparent, depthWrite: !transparent, defines: inside ? { INSIDE: 1 } : gloss ? { GLOSS: 1 } : {}, uniforms: shared({ uTint: { value: new THREE.Color(1, 1, 1) }, uGlow: { value: 1 }, uOp: { value: opacity } }),
    vertexShader: /* glsl */`
      attribute vec3 color; attribute float glow;
      #ifdef USE_INSTANCING
      attribute vec3 aTint;
      #endif
      varying vec3 vC,vN,vP; varying float vG;
      uniform vec3 uTint;
      void main(){
        vC=color; if(glow<-.5)vC*=uTint; 
        vec4 p=vec4(position,1.);vec3 n=normal;
        #ifdef USE_INSTANCING
        if(glow<-.5)vC*=aTint; p=instanceMatrix*p; n=mat3(instanceMatrix)*n;
        #endif
        vG=max(glow,0.); p=modelMatrix*p; vP=p.xyz; vN=mat3(modelMatrix)*n;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader: LIGHT + /* glsl */`
      varying vec3 vC,vN,vP; varying float vG; uniform float uGlow,uOp;
      void main(){
        vec3 n=normalize(vN)*(gl_FrontFacing?1.:-1.); vec3 v=normalize(cameraPosition-vP);
        float rim=pow(1.-max(dot(n,v),0.),3.);
        vec3 L=lightAt(vP,n);L=mix(L,vec3(dot(L,vec3(.33))),.38*(1.-uDawn));vec3 c=vC*L*1.6+rim*(lmap(vP.xz,3.)*exp(-vP.y/60.)*.8+mix(vec3(.05,.04,.1),vec3(.4,.25,.15),uDawn));
        #ifdef INSIDE
        c=vC*(vec3(.10,.11,.13)+vec3(.14,.30,.55)*max(dot(n,normalize(vec3(0.,1.,0.))),0.)*.35+uFlash*.5+uDawn*.9)+rim*vec3(.02,.04,.07)*(1.+uDawn*6.);
        #endif
        #ifdef GLOSS
        if(vG<.01){vec3 R=reflect(-v,n);float f=.10+.9*pow(1.-max(dot(n,v),0.),4.);float y=vP.y+R.y*26.;
          vec3 e=fogTint(vP+R*90.)*2.+lmap(vP.xz+R.xz*26.,2.5)*exp(-max(y,0.)/38.)*.7+mix(vec3(0.),vec3(1.1,.62,.45),uDawn*max(R.y,0.));
          float w=smoothstep(.78,.95,vn(vec2(atan(R.z,R.x)*11.,R.y*15.+vP.y*.05)+vP.xz*.03))*smoothstep(.75,.1,abs(R.y));e+=w*mix(vec3(.75,.88,1.),vec3(.20,.48,1.),h11(floor(vP.x*.02)))*.55*(1.-uDawn);
          c=c*.8+e*f*1.25;}
        #endif
        c+=vC*vG*uGlow;
        gl_FragColor=vec4(fogged(c,vP),uOp);
      }`,
  });
}

// Builds one mesh out of many simple shapes. glow>0 shines; glow -1 means "takes the tint colour".
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _c = new THREE.Color();
export class Model {
  constructor() { this.p = []; this.n = []; this.c = []; this.g = []; this.k = []; this.r = []; }
  add(geo, { at = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1], color = '#888', glow = 0, part = 0, role = 0 } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    _m.compose(new THREE.Vector3(...at), _q.setFromEuler(_e.set(...rot)), new THREE.Vector3(...scale));
    g.applyMatrix4(_m); _c.set(color);
    const P = g.attributes.position.array, N = g.attributes.normal.array, K = g.attributes.vc?.array;
    for (let i = 0; i < P.length; i += 3) {
      this.p.push(P[i], P[i + 1], P[i + 2]); this.n.push(N[i], N[i + 1], N[i + 2]);
      K ? this.c.push(_c.r * K[i], _c.g * K[i + 1], _c.b * K[i + 2]) : this.c.push(_c.r, _c.g, _c.b); this.g.push(glow); this.k.push(part); this.r.push(role);
    }
    return this;
  }
  box(w, h, d, o) { return this.add(new THREE.BoxGeometry(w, h, d), o); }
  ball(r, o, a = 12, b = 9) { return this.add(new THREE.SphereGeometry(r, a, b), o); }
  cyl(r1, r2, h, o, s = 10, open = false) { return this.add(new THREE.CylinderGeometry(r1, r2, h, s, 1, open), o); }
  lathe(pts, o, s = 14) { return this.add(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), s), o); }
  ring(r, t, o, s = 24) { return this.add(new THREE.TorusGeometry(r, t, 6, s), o); }
  build(Cls = THREE.BufferGeometry) {
    const g = new Cls(), f = (a, n) => new THREE.Float32BufferAttribute(a, n);
    g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('color', f(this.c, 3));
    g.setAttribute('glow', f(this.g, 1)); g.setAttribute('part', f(this.k, 1)); g.setAttribute('role', f(this.r, 1));
    return g;
  }
}
export const lit = litMaterial(), lit2 = litMaterial({ side: THREE.DoubleSide });
export function instanced(geo, n, mat = lit) {
  const m = new THREE.InstancedMesh(geo.clone(), mat, n);
  m.geometry.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3));
  m.frustumCulled = false; return m;
}
// Soft round glows, drawn as points that shrink with distance.
export function glowPoints(list) {
  const g = new THREE.BufferGeometry(), P = [], C = [], S = [];
  for (const [x, y, z, col, s] of list) { _c.set(col); P.push(x, y, z); C.push(_c.r, _c.g, _c.b); S.push(s); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('size', new THREE.Float32BufferAttribute(S, 1));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: shared({ uPx: pxScale }),
    vertexShader: `attribute vec3 color;attribute float size;varying vec3 vC;uniform float uPx,uDawn;
      void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;float d=-p.z;gl_PointSize=clamp(size*uPx/max(d,1.),1.,420.);vC=color*exp(-d*.0021)*(1.-uDawn*.85)*smoothstep(1.,5.,d);}`,
    fragmentShader: `varying vec3 vC;void main(){float r=length(gl_PointCoord-.5)*2.;float a=max(1.-r,0.);a=a*a*a*.55+smoothstep(.16,.0,r)*.9;gl_FragColor=vec4(vC*a,1.);}`,
  }));
  m.frustumCulled = false; return m;
}
export const pxScale = { value: 800 };
export { shared };

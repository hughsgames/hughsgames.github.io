// The picture: sky, rain, the mirror pass for wet streets, glow, and the finishing touches.
import { THREE, U, LIGHT, SKY, shared, pxScale, clamp } from './core.js';

export const QUALITY = {
  fast: { name: 'Fast', scale: 0.75, refl: 0, bloom: 4, msaa: 0, rain: 2500, far: 1700, people: 60, ao: 0 },
  balanced: { name: 'Balanced', scale: 1, refl: 0.33, bloom: 5, msaa: 2, rain: 6000, far: 3600, people: 100, ao: 8 },
  amazing: { name: 'Amazing', scale: 1.5, refl: 0.6, bloom: 6, msaa: 4, rain: 11000, far: 4200, people: 152, ao: 14 },
};
export function detectQuality(gl) {
  let n = ''; try { const e = gl.getExtension('WEBGL_debug_renderer_info'); n = String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); } catch {}
  if (/swiftshader|llvmpipe|software|basic render/i.test(n)) return 'fast';
  if (/mobile|iphone|ipad|android/i.test(navigator.userAgent) || navigator.maxTouchPoints > 1 || /intel|mali|adreno|powervr/i.test(n)) return 'balanced';
  return 'amazing';
}
// Layers: 0 everything, 1 not in the mirror (ground, rain, close-up dust)
export const NOMIRROR = 1;

const quadV = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
export class Renderer {
  constructor(canvas, q) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.r.autoClear = false; this.r.toneMapping = THREE.NoToneMapping; this.r.outputColorSpace = THREE.LinearSRGBColorSpace; this.r.info.autoReset = false;
    this.key = q || detectQuality(this.r.getContext());
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(62, 1, 0.15, 4200); this.cam.layers.enable(NOMIRROR);
    this.mcam = new THREE.PerspectiveCamera(); this.dyn = 1; this.frames = []; this.lens = 0; this.grade = 0;
    this.qs = new THREE.Scene(); this.qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.qs.add(this.quad);
    const M = (f, u) => new THREE.ShaderMaterial({ vertexShader: quadV, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false });
    this.down = M(`varying vec2 v;uniform sampler2D t;uniform vec2 px;uniform float first;
      vec3 s(vec2 o){vec3 c=min(texture2D(t,v+o*px).rgb,vec3(40.));if(first>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.55,1.5,l);c/=1.+l*.12;}return c;}
      void main(){gl_FragColor=vec4((s(vec2(0))*4.+s(vec2(-1))+s(vec2(1))+s(vec2(1,-1))+s(vec2(-1,1)))/8.,1.);}`, { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
    this.up = M(`varying vec2 v;uniform sampler2D t;uniform vec2 px;uniform float k;
      void main(){vec3 c=vec3(0);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){float w=(x==0?2.:1.)*(y==0?2.:1.);c+=w*texture2D(t,v+vec2(x,y)*px).rgb;}gl_FragColor=vec4(c/16.*k,1.);}`, { t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } });
    this.up.blending = THREE.AdditiveBlending; this.up.transparent = true;
    this.fin = M(`varying vec2 v;uniform sampler2D t,b,dz;uniform float ao,far,dof,foc;uniform vec2 px;uniform float time,lens,dawn,sense,asp,fade,red;
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      vec2 drops(vec2 u){vec2 o=vec2(0.);for(int i=0;i<2;i++){float s=7.+float(i)*6.;vec2 g=u*vec2(asp,1.)*s;float col=floor(g.x);g.y+=time*(.25+.5*h(vec2(col,i)));vec2 id=floor(g),f=fract(g)-.5;float r=h(id+float(i)*7.);
        if(r>.66){vec2 c=vec2(h(id+3.)-.5,h(id+5.)-.5)*.5;vec2 d=f-c;float m=smoothstep(.16*r,.0,length(d*vec2(1.,.75)));o+=d*m*1.1;}}return o;}
      float lin(vec2 u){float d=texture2D(dz,u).x*2.-1.;return 2.*.15*far/(far+.15-d*(far-.15));}
      float shade(vec2 u,float z){ float o=0.,a=h(u*731.)*6.28,R=clamp(.62/z,.003,.07); for(int i=0;i<14;i++){ if(float(i)>=ao)break; a+=2.4; float r=R*sqrt((float(i)+.5)/ao); float q=z-lin(u+vec2(cos(a),sin(a)*asp)*r); o+=smoothstep(.02+z*.002,.16+z*.004,q)*smoothstep(1.5,.35,q); } return 1.-o/ao*1.15; }
      vec3 tone(vec3 x){x*=.92;return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
      void main(){
        vec2 u=v;if(lens>.01)u-=drops(v)*lens;
        vec2 c=u-.5;float r=dot(c,c);vec2 ca=c*r*.010;
        vec3 x=vec3(texture2D(t,u+ca).r,texture2D(t,u).g,texture2D(t,u-ca).b);
        if(ao>.5){ float z=lin(u); if(dof>.01){ float k=dof*smoothstep(.5,3.5,abs(z-foc))*(z<foc?.35:1.); vec3 s=x;float w=1.; for(int i=0;i<16;i++){ float a=float(i)*2.4,r=sqrt(float(i)+.6)*1.9*k; vec2 q=u+vec2(cos(a),sin(a))*r*px*1.5; float g=lin(q)>foc-.4?1.:.08; s+=min(texture2D(t,q).rgb,vec3(5.))*g; w+=g; } x=s/w; }
          if(z<140.){ float A=mix(max(shade(u,z),.25),1.,clamp(dof*1.2,0.,1.)); float lum=dot(x,vec3(.3,.6,.1)); x*=mix(mix(A,1.,smoothstep(60.,140.,z)),1.,smoothstep(.35,1.4,lum)); } }
        x+=texture2D(b,u).rgb*mix(.19,.08,dawn);
        x*=1.-r*mix(1.25,.45,dawn);
        x=tone(x*mix(1.3,.92,dawn));
        float l=dot(x,vec3(.2126,.7152,.0722));
        x=mix(x,x*vec3(1.02,.99,.97)+vec3(.001,.005,.007)*(1.-l),1.-dawn);
        x=mix(vec3(l),x,1.16);x=mix(x*x*(3.-2.*x),x,mix(.62,.9,dawn));
        if(sense>.01){vec3 s=mix(vec3(l)*vec3(.30,.62,.58),x,.42);x=mix(x,s*.82,sense*.9)+vec3(.02,.12,.09)*sense*smoothstep(.12,.55,r);}
        x+=red*vec3(.5,.1,.3)*r*2.;
        x=pow(x,vec3(1./2.2))+(h(v*917.+fract(time))-.5)*.022;
        gl_FragColor=vec4(x*fade,1.);
      }`, { t: { value: null }, b: { value: null }, dz: { value: null }, ao: { value: 0 }, far: { value: 3600 }, dof: { value: 0 }, foc: { value: 2 }, px: { value: new THREE.Vector2() }, time: { value: 0 }, lens: { value: 0 }, dawn: U.uDawn, sense: U.uSense, asp: { value: 1 }, fade: { value: 1 }, red: { value: 0 } });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: shared({}),
      vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
      fragmentShader: LIGHT + SKY + 'varying vec3 d;void main(){gl_FragColor=vec4(skyCol(normalize(d)),1.);}',
    }));
    this.sky.frustumCulled = false; this.sky.renderOrder = -10; this.scene.add(this.sky);
    this.setQuality(this.key);
  }
  setQuality(k) {
    this.key = k; this.q = QUALITY[k]; this.dyn = 1; U.uDetail.value = k === 'fast' ? 0 : 1;
    this.cam.far = this.q.far; if (this.rain) { this.scene.remove(this.rain); this.rain.geometry.dispose(); }
    this.makeRain(this.q.rain); this.resize(true);
  }
  makeRain(n) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = Math.random();
    g.setAttribute('o', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
    this.rain = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: shared({ uVel: { value: new THREE.Vector3() } }),
      vertexShader: LIGHT.replace('uniform sampler2D uLightMap;', 'uniform highp sampler2D uLightMap;') + /* glsl */`
        attribute vec4 o;varying vec3 vC;varying vec2 q;uniform vec3 uVel;
        void main(){vec3 B=vec3(52.,34.,52.);vec3 p=o.xyz*B;p.y-=uTime*(24.+o.w*9.);p.x+=uTime*1.6;p=mod(p-cameraPosition,B)-B*.5+cameraPosition;
          vec3 f=normalize(vec3(-.06,1.,0.)*30.+uVel*.7);vec3 e=normalize(cross(f,cameraPosition-p));
          float d=length(p-cameraPosition);vec3 w=p+e*position.x*(.006+d*.00042)+f*position.y*(.7+o.w*.6);
          q=vec2(position.x,position.y);
          vC=(lmap(p.xz,3.)*exp(-max(p.y,0.)/45.)*.85+vec3(.05,.05,.085)+uFlash*.5)*smoothstep(.5,3.,d)*smoothstep(26.,14.,d)*step(0.,p.y)*uRain*(1.-uDawn);
          gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
      fragmentShader: 'varying vec3 vC;varying vec2 q;void main(){float a=(1.-q.x*q.x)*sin(q.y*3.14);gl_FragColor=vec4(vC*a*.62,1.);}',
    }));
    this.rain.frustumCulled = false; this.rain.layers.set(NOMIRROR); this.rain.renderOrder = 20; this.scene.add(this.rain);
  }
  resize(force) {
    const w = innerWidth || 1280, h = innerHeight || 720, pr = Math.min(devicePixelRatio || 1, this.q.scale) * this.dyn;
    const W = Math.max(2, Math.round(w * pr)), H = Math.max(2, Math.round(h * pr));
    if (!force && W === this.W && H === this.H) return;
    this.W = W; this.H = H; this.r.setPixelRatio(1); this.r.setSize(W, H, false);
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.fin.uniforms.asp.value = w / h;
    for (const t of this.targets || []) t.dispose();
    const T = (a, b, o) => new THREE.WebGLRenderTarget(Math.max(2, a | 0), Math.max(2, b | 0), { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
    this.main = T(W, H, { samples: this.q.msaa }); if (this.q.ao) { this.main.depthTexture = new THREE.DepthTexture(W, H); this.main.depthTexture.type = THREE.UnsignedIntType; } this.chain = [];
    for (let i = 1; i <= this.q.bloom; i++) this.chain.push(T(W >> i, H >> i, { depthBuffer: false }));
    this.refl = this.q.refl ? T(W * this.q.refl, H * this.q.refl, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }) : null;
    this.targets = [this.main, ...this.chain, ...(this.refl ? [this.refl] : [])];
    U.uRefl.value = this.refl ? this.refl.texture : U.uLightMap.value; U.uReflOn.value = this.refl ? 1 : 0;
  }
  // A machine that can't keep up quietly draws fewer pixels.
  pace(dt) {
    this.frames.push(dt); if (this.frames.length < 60) return;
    const a = this.frames.sort((x, y) => x - y)[30]; this.frames.length = 0; this.fps = 1 / a;
    if (a > 1 / 42 && this.dyn > 0.55) { this.dyn = Math.max(0.55, this.dyn - 0.1); this.resize(); }
    else if (a < 1 / 57 && this.dyn < 1 && (this.calm = (this.calm || 0) + 1) > 6) { this.calm = 0; this.dyn = Math.min(1, this.dyn + 0.05); this.resize(); }
  }
  pass(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.qs, this.qc); }
  mirror() {
    const c = this.cam, m = this.mcam; c.updateMatrixWorld();
    const p = new THREE.Vector3().setFromMatrixPosition(c.matrixWorld), d = new THREE.Vector3(0, 0, -1).transformDirection(c.matrixWorld), up = new THREE.Vector3(0, 1, 0).transformDirection(c.matrixWorld);
    m.position.set(p.x, -p.y, p.z); m.up.set(-up.x, up.y, -up.z); d.y *= -1; m.up.set(up.x, -up.y, up.z).multiplyScalar(-1);
    m.lookAt(m.position.clone().add(d)); m.updateMatrixWorld(); m.projectionMatrix.copy(c.projectionMatrix); m.projectionMatrixInverse.copy(c.projectionMatrixInverse);
    U.uReflM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(m.projectionMatrix).multiply(m.matrixWorldInverse);
    const keep = U.uRefl.value; U.uRefl.value = U.uLightMap.value;
    this.r.setRenderTarget(this.refl); this.r.clear(); this.r.render(this.scene, m); U.uRefl.value = keep;
  }
  render() {
    const R = this.r; R.info.reset(); pxScale.value = this.H * 0.8;
    if (this.refl && this.cam.position.y < 160) this.mirror();
    R.setRenderTarget(this.main); R.clear(); R.render(this.scene, this.cam);
    let src = this.main.texture, w = this.W, h = this.H;
    this.chain.forEach((t, i) => { const u = this.down.uniforms; u.t.value = src; u.px.value.set(1 / w, 1 / h); u.first.value = i === 0 ? 1 : 0; this.pass(this.down, t); src = t.texture; w = t.width; h = t.height; });
    for (let i = this.chain.length - 1; i > 0; i--) { const t = this.chain[i], u = this.up.uniforms; u.t.value = t.texture; u.px.value.set(1 / t.width, 1 / t.height); this.pass(this.up, this.chain[i - 1]); }
    const f = this.fin.uniforms; f.t.value = this.main.texture; f.b.value = this.chain[0].texture; f.time.value = U.uTime.value % 1000; f.ao.value = this.q.ao || 0; f.dz.value = this.main.depthTexture || null; f.far.value = this.cam.far; f.px.value.set(1 / this.W, 1 / this.H); f.dof.value = this.dof || 0; f.foc.value = this.focus || 2; f.lens.value = this.lens * clamp(1 - U.uDawn.value);
    this.pass(this.fin, null);
  }
}

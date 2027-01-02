// The people of Vesper. Their bodies come from people/*.bin, which tools/make_people.py builds from public-domain anatomy
// data: real proportions, fitted clothes, ribbons of hair. This file loads them, bends their joints, and shades them.
// role: 0 its own colour, 1 coat, 2 skin, 3 trousers, 4 hair, 5 umbrella or glider, 6 eye.
import { THREE, Model, shared, LIGHT, TAU } from './core.js';

const store = new Map();
export async function loadPeople(names, tick = () => {}) {
  let n = 0; await Promise.all(names.map(async k => { const r = await fetch(new URL(`./people/${k}.bin`, import.meta.url)); if (!r.ok) throw new Error('missing person: ' + k); let b = await r.arrayBuffer(); const u = new Uint8Array(b); if (u[0] === 0x1f && u[1] === 0x8b) b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); store.set(k, parse(b)); tick(++n / names.length); }));
}
function parse(b) {
  const len = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, len))); let o = 4 + len; const take = (T, n) => { const a = new T(b, o, n); o += a.byteLength; return a; }, V = h.v, P = take(Int16Array, V * 3); if (V % 2) o += 2; const I = take(Uint32Array, h.t * 3), N = take(Int8Array, V * 3), R = take(Uint8Array, V), C = take(Uint8Array, V * 3), K = take(Uint8Array, V * 3), W = take(Uint8Array, V * 3), M = take(Uint8Array, V);
  const pos = new Float32Array(V * 3), nor = new Float32Array(V * 3); for (let i = 0; i < V * 3; i++) { pos[i] = P[i] / 10000; nor[i] = N[i] / 127; } return { ...h, pos, nor, I, R: Float32Array.from(R), C: Float32Array.from(C, v => v / 255), K: Float32Array.from(K), W: Float32Array.from(W, v => v / 255), M: Float32Array.from(M, v => -v / 255) };
}
// Things people carry, built on the spot and hung on the same joints
function extras(d, o) {
  const m = new Model(), J = i => d.joints.slice(i * 3, i * 3 + 3), W = '#ffffff', H = d.height, sh = J(2), k = H / 1.75;
  if (o.hero) { // the flight jacket's live seam, a visor pushed up into the hair, a small jet pack, and the folded glider
    const back = J(0)[2] - .150 * k, y = J(2)[1] - .17 * k; for (const s of [-1, 1]) m.cyl(.046, .038, .25, { at: [s * .062, y, back], color: '#2a3138' }, 18).ring(.046, .005, { at: [s * .062, y + .08, back], rot: [Math.PI / 2, 0, 0], color: '#8a9298' }, 18).cyl(.030, .030, .02, { at: [s * .062, y - .135, back], color: '#8fd8ff', glow: 3 }, 14); m.box(.10, .05, .05, { at: [0, y + .04, back], color: '#1a1f23' }).box(.014, .20, .010, { at: [0, y, back - .046], color: '#58b4ff', glow: 2.4 });
    for (let q = -3; q < 3; q++) { const a = (q + .5) * .36, at = z => [Math.sin(a) * 1.75, H * 1.10 + Math.cos(a) * .75, z], rot = [0, 0, -a * .8]; m.box(.60, .015, .62, { at: at(.05), rot, color: W, role: 5, part: 6, glow: .5 }).box(.60, .03, .03, { at: at(.36), rot, color: W, role: 5, part: 6, glow: 4 }).box(.60, .03, .03, { at: at(-.26), rot, color: W, role: 5, part: 6, glow: 2.5 }); }
  } else { const x = sh[0] + .03, z = .30 * k, y = H * .97; m.cyl(.007, .007, .98, { at: [x, y, z], color: '#2a2630', part: 6 }, 8).cyl(.014, .012, .10, { at: [x, y - .47, z], color: '#3a2418', part: 6 }, 10); const c = [x - .1, y + .33, z - .18], ribs = 16; m.lathe([[0, .25], [.22, .225], [.44, .145], [.62, .01]], { at: c, color: '#3c4044', role: 5, part: 6 }, ribs).lathe([[.62, .005], [.44, .138], [.22, .218], [0, .243]], { at: c, color: '#24272a', role: 5, part: 6, glow: .05 }, ribs).ring(.62, .005, { at: [c[0], c[1] + .008, c[2]], rot: [Math.PI / 2, 0, 0], color: W, role: 5, part: 6, glow: 1.1 }, ribs); }
  const g = m.build(), n = g.attributes.position.count, K = new Float32Array(n * 3), w = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const p = g.attributes.part.array[i]; K[i * 3] = p === 6 ? 10 : 0; w[i * 3] = 1; } g.setAttribute('bk', new THREE.BufferAttribute(K, 3)); g.setAttribute('bw', new THREE.BufferAttribute(w, 3)); return g;
}
const VS = /* glsl */`
attribute vec3 color,bk,bw;attribute float glow,role;attribute vec4 iPos,iAnim;attribute vec3 iCoat,iSkin,iLeg,iHair,iUmb;
uniform vec3 uJ[10];uniform float uTime,uH;varying vec3 vC,vN,vP,vL,vD,vH;varying float vG,vRv;
void rx(inout vec3 p,inout vec3 n,float a,vec3 o){float c=cos(a),s=sin(a);p-=o;p.yz=mat2(c,s,-s,c)*p.yz;n.yz=mat2(c,s,-s,c)*n.yz;p+=o;}
void ry(inout vec3 p,inout vec3 n,float a,vec3 o){float c=cos(a),s=sin(a);p-=o;p.xz=mat2(c,-s,s,c)*p.xz;n.xz=mat2(c,-s,s,c)*n.xz;p+=o;}
void xf(int b,inout vec3 p,inout vec3 n){float ph=iAnim.x,am=iAnim.y,um=iAnim.z,up=iAnim.w,s=sin(ph);
 if(b==1){ry(p,n,sin(uTime*.6+iPos.x)*.06,uJ[1]);rx(p,n,sin(uTime*.9+iPos.z)*.018,uJ[1]);}
 else if(b==10){float k=step(.01,um);p=mix(vec3(.3,1.1,0.),p,um*k);p.y+=up*.10*um;}
 else if(b>=2&&b<=5){bool L=b==2||b==4;float q=L?1.:-1.,h=L?um*(1.-up):0.;float e=mix(am*.75+.05,1.55,h)*(1.-up);vec3 S=L?uJ[2]:uJ[3],E=L?uJ[4]:uJ[5];if(b>=4)rx(p,n,-e,E);rx(p,n,mix(q*s*am*.80,-.55,h)-up*2.95,S);}
 else if(b>=6&&b<=9){bool L=b==6||b==8;float q=L?-1.:1.;float k=max(0.,sin(ph+(L?5.04:1.9)))*am*1.35;if(b>=8)rx(p,n,k,L?uJ[8]:uJ[9]);rx(p,n,q*s*am*.92,L?uJ[6]:uJ[7]);}
 if(b<=5)p.z+=(p.y-uJ[6].y)*am*.06;}
void main(){vec3 P=vec3(0.),N=vec3(0.);vL=position;for(int i=0;i<3;i++){float w=i==0?bw.x:i==1?bw.y:bw.z;if(w<.003)continue;vec3 p=position,n=normal;xf(int((i==0?bk.x:i==1?bk.y:bk.z)+.5),p,n);P+=p*w;N+=n*w;}
 float br=sin(uTime*1.5+iPos.z)*.0035*smoothstep(uJ[6].y,uJ[2].y,position.y);P+=N*br*step(role,1.5);P.y+=abs(cos(iAnim.x))*iAnim.y*.035-iAnim.y*.02;
 float c=cos(iPos.w),t=sin(iPos.w);mat3 R=mat3(c,0,-t,0,1,0,t,0,c);P=R*P+iPos.xyz;N=R*N;
 vC=color;vRv=role;vH=iHair;vD=color;if(role==1.)vC*=iCoat;else if(role==2.)vC*=iSkin;else if(role==3.)vC*=iLeg;else if(role==4.)vC=iHair;else if(role==5.)vC*=iUmb;
 vG=glow;vec4 w=modelMatrix*vec4(P,1.);vP=w.xyz;vN=mat3(modelMatrix)*N;gl_Position=projectionMatrix*viewMatrix*w;}`;
const FS = LIGHT + /* glsl */`
uniform vec3 uIris;uniform float uFine,uAge;varying vec3 vC,vN,vP,vL,vD,vH;varying float vG,vRv;
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec3 bump(vec3 n,float h,float k){vec3 dx=dFdx(vP),dy=dFdy(vP);vec3 r1=cross(dy,n),r2=cross(n,dx);float det=dot(dx,r1);vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(det)*n-k*g);}
float ggx(float nh,float a){float d=nh*nh*(a*a-1.)+1.;return a*a/(3.1416*d*d);}
void main(){ float vR=floor(vRv+.5);float d=length(cameraPosition-vP);vec3 V=(cameraPosition-vP)/d,n=normalize(vN);bool hair=vR>3.5&&vR<4.5;
 vec3 alb=vC;float rough=.62,spec=.04,cav=1.;
 if(hair){ // ribbons cut into strands: across, along, random
  float u=vD.x*4.,t=vD.y*4.,r=vD.z*4.;bool lash=r>2.5;float fr=fract(r);
  if(r<1.5){float s=floor(u*9.+r*37.),q=h11(s+r*91.);float e=abs(fract(u*9.+r*37.)-.5)*2.;float keep=step(e,1.1-.75*t*t)*step(t,.62+.55*q);float edge=step(abs(u-.5)*2.,1.-.15*q);if(d<30.&&(keep*edge<.5))discard;alb*=.62+.75*q+.25*t;cav=mix(.38,1.,smoothstep(0.,.45,t));}
  else if(lash)alb=vec3(.012,.008,.008);else alb*=.55;
 } else n*=gl_FrontFacing?1.:-1.;
 float det=uFine*smoothstep(7.,1.2,d);vec3 N2=n;
 if(vR==2.){ float h=n3(vL*260.)*.5+n3(vL*620.)*.5;float ln=uAge*(n3(vL*vec3(60.,260.,60.))*.9);if(det>.01)n=bump(n,(h*.00042+ln*.0007)*det,1.);float mt=n3(vL*42.)*.6+n3(vL*120.)*.4;alb*=mix(vec3(.90,.84,.82),vec3(1.06,1.04,1.03),mt);alb=mix(alb,vH*.42,clamp(-vG,0.,1.)*.92);rough=.52+.14*n3(vL*90.);spec=.026; }
 else if(vR<1.5||vR==3.){ float wv=vR==3.?sin((vL.x+vL.y*.8)*2600.):sin(vL.y*2100.)*sin((vL.x+vL.z)*2100.);float cr=n3(vL*38.);float gr=n3(vL*340.);if(det>.01)n=bump(n,(wv*.00010+gr*.00038+cr*.0011)*det,1.);alb*=(.74+.42*cr)*(.88+.22*gr);float wet=smoothstep(.35,.95,n.y)*uRain*(1.-uDawn);rough=mix(.78,.30,wet*.7);alb*=1.-.35*wet;spec=.04; }
 float nv=max(dot(n,V),.001);
 if(vR==6.){ // the eye: white, veins, iris with fibres, pupil, a wet highlight
  vec3 e=normalize(vD*2.-1.);float a=acos(clamp(e.z,-1.,1.)),I=.47,pp=.19;float an=atan(e.y,e.x);float fib=vn(vec2(an*16.,a*9.))*.6+vn(vec2(an*41.,a*16.))*.4;vec3 iris=uIris*(.45+1.25*fib)*mix(1.25,.35,smoothstep(.33,I,a))+uIris*.5*smoothstep(.30,.20,a);vec3 wh=mix(vec3(.66,.62,.59),vec3(.60,.40,.36),smoothstep(.55,1.35,a)*.8);alb=mix(iris,wh,smoothstep(I-.03,I+.03,a));alb*=smoothstep(pp-.02,pp+.03,a);rough=.06;spec=.05;cav=mix(1.,.42,smoothstep(.10,.55,e.y)); }
 if(vR==5.||vG>.01){ vec3 c=vC*(lightAt(vP,n)*1.3+.02)+vC*vG;gl_FragColor=vec4(fogged(c,vP),1.);return; }
 vec3 L=lightAt(vP,n);float lum=dot(L,vec3(.3,.5,.2));L=mix(L,vec3(lum),(vR==2.||vR==6.?.68:.35)*(1.-uDawn));if(vR==2.)L=min(L,vec3(.5+uDawn*1.2));
 // a portrait key that only reaches people near the camera, a cool kicker from behind, and the city's own glow
 vec3 sd=normalize(cross(vec3(0,1,0),V));vec3 K=normalize(V*.75+vec3(0.,.62,0.)+sd*.85),B=normalize(-V*.55+vec3(0.,.55,0.)-sd*.9);float k=smoothstep(20.,3.5,d)*(1.-uDawn*.55);
 float nk=dot(n,K),nb=max(dot(n,B),0.);vec3 diff;
 if(vR==2.){vec3 w=vec3(.34,.20,.15);diff=max((vec3(nk)+w)/(1.+w),0.);diff*=diff*.35+.65;} else if(hair){vec3 T=normalize(cross(n,sd));diff=vec3(.35+.65*max(nk,0.));} else diff=vec3(max(nk,0.));
 vec3 kc=vec3(1.,.91,.81)*k*.82,bc=vec3(.42,.70,.80)*k*.62;
 vec3 c=alb*cav*(L*1.25+kc*diff+bc*(vR==2.?pow(nb,1.3)*vec3(1.15,.95,.95):vec3(nb))+k*vec3(.035,.045,.055));
 float al=rough*rough;vec3 Hk=normalize(K+V),Hb=normalize(B+V);float F=spec+(1.-spec)*pow(1.-nv,5.)*.55;
 if(hair){vec3 tg=normalize(dFdx(vP)*dFdy(vD.y)-dFdy(vP)*dFdx(vD.y)+1e-6);float th=dot(tg,Hk),tb=dot(tg,Hb);float s1=pow(sqrt(max(1.-th*th,0.)),70.),s2=pow(sqrt(max(1.-th*th,0.)),14.),s3=pow(sqrt(max(1.-tb*tb,0.)),26.);c+=(kc*(s1*.045+alb*s2*.40)*max(nk+.3,0.)+bc*(alb*.55+.012)*s3*max(nb+.2,0.))*cav;}
 else {c+=kc*min(ggx(max(dot(n,Hk),0.),al),12.)*F*max(nk,0.)*(vR==6.?.25:.9)*cav;if(vR==2.)c+=kc*ggx(max(dot(N2,Hk),0.),.12)*.004*max(nk,0.);if(vR!=6.)c+=bc*ggx(max(dot(n,Hb),0.),al)*F*nb*.9;if(vR==6.){c+=kc*smoothstep(.9965,.9985,dot(normalize(vD*2.-1.)*0.+N2,Hk))*1.1;}}
 vec3 R=reflect(-V,n);vec3 env=fogTint(vP+R*60.)*1.6+lmap(vP.xz+R.xz*9.,3.)*exp(-max(vP.y+R.y*9.,0.)/20.)*.7;c+=env*(spec+(1.-spec)*pow(1.-nv,5.))*mix(.8,.25,rough)*cav*(vR==6.?.30:1.);
 if(vR==2.)c+=alb*vec3(.30,.055,.03)*(kc+bc)*pow(1.-nv,2.5)*.35;
 gl_FragColor=vec4(fogged(c,vP),1.);}`;
export class Crowd {
  constructor(n, o = {}) {
    const d = store.get(o.who), g = new THREE.InstancedBufferGeometry(); this.n = n; this.attr = {}; const ex = d.v > 8000 || o.brolly !== false ? extras(d, o) : null, A = (x, s) => new THREE.BufferAttribute(x, s), xn = ex ? ex.attributes.position.count : 0, V = d.v + xn, mix = (a, b, s) => { const r = new Float32Array(V * s); r.set(a); if (ex && b) r.set(b, d.v * s); return A(r, s); };
    g.setAttribute('position', mix(d.pos, ex?.attributes.position.array, 3)); g.setAttribute('normal', mix(d.nor, ex?.attributes.normal.array, 3)); g.setAttribute('color', mix(d.C, ex?.attributes.color.array, 3)); g.setAttribute('role', mix(d.R, ex?.attributes.role.array, 1)); g.setAttribute('glow', mix(d.M, ex?.attributes.glow.array, 1)); g.setAttribute('bk', mix(d.K, ex?.attributes.bk.array, 3)); g.setAttribute('bw', mix(d.W, ex?.attributes.bw.array, 3));
    const I = new Uint32Array(d.I.length + xn); I.set(d.I); for (let i = 0; i < xn; i++) I[d.I.length + i] = d.v + i; g.setIndex(A(I, 1));
    for (const [k, s] of [['iPos', 4], ['iAnim', 4], ['iCoat', 3], ['iSkin', 3], ['iLeg', 3], ['iHair', 3], ['iUmb', 3]]) { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); this.attr[k] = a; }
    const J = []; for (let i = 0; i < 10; i++) J.push(new THREE.Vector3(...d.joints.slice(i * 3, i * 3 + 3))); g.instanceCount = n; this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: shared({ uJ: { value: J }, uH: { value: d.height }, uFine: { value: o.who.startsWith('crowd') ? 0 : 1 }, uAge: { value: o.old ? 1 : 0 }, uIris: { value: new THREE.Color(o.eyes || '#5a3a1e') } }), vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide })); this.mesh.frustumCulled = false; this.eye = d.eye;
  }
  look(i, { coat, skin, leg, hair, umb }) { const c = new THREE.Color(); for (const [k, v] of [['iCoat', coat], ['iSkin', skin], ['iLeg', leg], ['iHair', hair], ['iUmb', umb]]) { c.set(v); this.attr[k].setXYZ(i, c.r, c.g, c.b); this.attr[k].needsUpdate = true; } }
  pose(i, x, y, z, yaw, phase, amp, umb, up = 0) { this.attr.iPos.setXYZW(i, x, y, z, yaw); this.attr.iAnim.setXYZW(i, phase, amp, umb, up); }
  flush() { this.attr.iPos.needsUpdate = this.attr.iAnim.needsUpdate = true; }
}

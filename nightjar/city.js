// Vesper: a whole city grown from one number. Streets, towers, signs, lamps, and what you can bump into.
import { THREE, U, LIGHT, SKY, LMAP, rng, clamp, shared, Model, lit, lit2, litMaterial, glowPoints, TAU } from './core.js';
import { Signs } from './signs.js';
import { NOMIRROR } from './render.js';

export const CELL = 80, ROAD = 20, LAND = { x0: -1090, x1: 1090, z0: -1090, z1: 772 };
export const onLand = (x, z) => x > LAND.x0 && x < LAND.x1 && z > LAND.z0 && z < LAND.z1;
export const DISTRICTS = {
  lantern: { name: 'Lanternrow', col: '#ffb02e', hues: ['#e0a060', '#ff2f4f', '#2fd0b0', '#ff3fa0'] },
  spindles: { name: 'The Spindles', col: '#9fd8ff', hues: ['#ff2f4f', '#dfeaff', '#ff8a2e', '#dfeaff'] },
  terraces: { name: 'The Terraces', col: '#ff5c9a', hues: ['#ff3fa0', '#ff9a2e', '#ff2f4f', '#ffc44d'] },
  glass: { name: 'Glasshouse', col: '#b6ff3c', hues: ['#b6ff3c', '#5dffb0', '#e8ff9a', '#ffe14d'] },
  foundry: { name: 'The Foundry', col: '#ff6a4d', hues: ['#ff6a4d', '#ff8a2e', '#ffb02e', '#ff4f4f'] },
  dock: { name: 'Drydock', col: '#5dffb0', hues: ['#5dffb0', '#7d8bff', '#ffe14d', '#ff6a4d'] },
  marrow: { name: 'Marrow Tower', col: '#d8c8ff', hues: ['#d8c8ff', '#a56bff'] },
};
export function districtAt(i, j) {
  if (Math.abs(i) <= 1 && j >= -7 && j <= -5) return 'marrow';
  if (j >= 6) return 'dock'; if (i <= -5) return 'terraces'; if (i >= 5) return j < -1 ? 'foundry' : 'glass';
  return j <= -2 ? 'spindles' : 'lantern';
}
export const districtOf = (x, z) => districtAt(Math.round(x / CELL), Math.round(z / CELL));
// Blocks left open for set pieces (block i, block j)
export const PLACES = { office: [0, 2], garage: [3, 3], terrace: [-7, 1], dome: [7, 2], yard: [8, -5], pier: [-2, 9], market: [-3, 0], halcyon: [-4, -4], mastA: [-9, -5], mastB: [5, 7], mastC: [10, 4] };
const reserved = new Set(Object.values(PLACES).map(p => p.join()));
export const placePos = k => new THREE.Vector3(PLACES[k][0] * CELL, 0, PLACES[k][1] * CELL);

const FACADE_V = /* glsl */`
attribute vec4 aData; attribute vec3 aCol;
varying vec3 vL,vNl,vN,vP,vCol; varying vec4 vD; varying vec3 vS;
void main(){ vec3 s=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
 vS=s; vL=position*s; vNl=normal; vec4 p=instanceMatrix*vec4(position,1.); vP=p.xyz; vN=normalize(mat3(instanceMatrix)*(normal/(s*s))); vCol=aCol; vD=aData;
 gl_Position=projectionMatrix*viewMatrix*p; }`;
const FACADE_F = LIGHT + /* glsl */`
varying vec3 vL,vNl,vN,vP,vCol; varying vec4 vD; varying vec3 vS;
vec3 lampTone(float r){ return r<.34?vec3(.95,.46,.17):r<.56?vec3(.80,.62,.42):r<.92?vec3(.30,.55,.56):vec3(1.,.08,.14); }
// Looks through the glass into a little made-up room.
vec3 room(vec2 g,vec2 sz,vec3 rd,float s,vec3 tone){
  vec3 d=vec3(rd.x,rd.y,max(rd.z,.05)); float D=sz.x*.9; vec3 p=vec3(g*sz,0.);
  vec3 t=vec3(d.x>0.?(sz.x-p.x)/d.x:-p.x/d.x, d.y>0.?(sz.y-p.y)/d.y:-p.y/d.y, D/d.z);
  float m=min(t.x,min(t.y,t.z)); vec3 h=p+d*m; vec3 c;
  if(m==t.z){ vec2 q=h.xy/sz; float rw=floor(q.y*4.),ry=fract(q.y*4.),cx=q.x*11.+rw*3.7,ix=floor(cx),fx=fract(cx); float it=step(.14,fx)*step(fx,.86)*step(ry,.22+.55*h21(vec2(ix,rw+s*9.)))*step(.07,ry)*step(q.y,.8); c=mix(vec3(.30,.26,.24)*(.7+.5*q.y),vec3(h21(vec2(ix,s)),h21(vec2(ix,s+2.)),h21(vec2(ix,s+4.)))*.8+.12,it); c*=mix(.35,1.,smoothstep(.02,.07,ry)); }
  else if(m==t.y) c=d.y>0.?vec3(1.5):vec3(.22,.16,.14); else c=mix(vec3(.5),vec3(h11(s+4.),h11(s+5.),h11(s+6.)),.5)*.7;
  // somebody at home, seen against the light
  float who=h11(s+11.),pt=D*.42/d.z; if(who>.58&&pt<m){ vec2 e=p.xy+d.xy*pt-vec2(sz.x*(.25+.5*h11(s+12.))+sin(uTime*(.2+who*.3)+s)*.18,0.); float y=e.y/1.75; float w=y<.5?.13:y<.84?mix(.16,.24,smoothstep(.5,.78,y)):.0; float body=step(abs(e.x),w)*step(0.,y),hd=step(length(vec2(e.x,(y-.93)*1.5)),.115); c=mix(c,vec3(.035,.03,.03),max(body,hd)); }
  return c*tone*mix(tone,vec3(1.),.35)*(1.35-.6*h.z/D);
}
void main(){
  float st=vD.x,seed=vD.y,dens=vD.z; vec3 n=normalize(vN); vec3 V=normalize(cameraPosition-vP); float dist=length(cameraPosition-vP);
  if(st>5.5){ float pulse=vD.z>.5?.55+.45*sin(uTime*2.+seed*6.+vL.y*.05):1.; gl_FragColor=vec4(fogged(vCol*vD.w*pulse*mix(1.,.4,uDawn),vP),1.); return; }
  vec3 alb=vCol, em=vec3(0.); float gloss=.25; vec2 f=vec2(0.); vec3 T;
  bool side=abs(vNl.y)<.5;
  if(side){
    #ifdef CYL
    f=vec2(atan(vL.z/vS.z,vL.x/vS.x)*vS.x*.5,vL.y); T=vec3(-n.z,0.,n.x);
    #else
    bool ax=abs(vNl.x)>.5; f=vec2(ax?vL.z+vS.z*.5:vL.x+vS.x*.5,vL.y); T=ax?vec3(0,0,1):vec3(1,0,0);
    #endif
    vec2 fw=fwidth(f)+1e-4;
    float grime=vn(f*vec2(.5,.09)+seed*31.)*.5+vn(f*vec2(2.3,.5)+seed)*.3;
    alb*=.30+.55*grime;alb*=1.-.45*smoothstep(.45,.9,vn(vec2(f.x*.7+seed*9.,f.y*.035)));
    if(uDetail>.5&&dist<130.){ float k=smoothstep(130.,25.,dist); vec2 ps=st>1.5&&st<2.5?vec2(2.1,3.7):vec2(2.05,1.45),pf=abs(fract(f/ps)-.5); float seam=smoothstep(.482,.497,max(pf.x,pf.y)),bolt=smoothstep(.05,.02,length((pf-vec2(.45,.43))*ps)); alb*=1.-.6*seam*k; alb+=bolt*.06*k; float b0=fbm(f*4.+seed*9.); vec2 gr=vec2(b0-fbm(f*4.+seed*9.+vec2(.22,0.)),b0-fbm(f*4.+seed*9.+vec2(0.,.22))); n=normalize(n+(T*gr.x+vec3(0.,1.,0.)*gr.y)*1.1*k); alb*=1.-.45*k*smoothstep(.55,.9,vn(vec2(f.x*5.,f.y*.22+seed*7.))); alb*=.8+.45*vn(f*19.)*k+.2*(1.-k); gloss+=.35*k*smoothstep(.5,.8,vn(vec2(f.x*3.,f.y*.3+3.))); }
    if(st>.5){
      vec2 cw=st<1.5?vec2(3.1,3.1):st<2.5?vec2(2.1,3.7):st<3.5?vec2(3.6,3.5):st<4.5?vec2(7.,6.):vec2(2.8,4.2);
      vec2 mg=st<1.5?vec2(.24,.24):st<2.5?vec2(.06,.20):st<3.5?vec2(.14,.22):st<4.5?vec2(.28,.33):vec2(.05,.05);
      bool shop=(st<3.5&&f.y<4.4&&vP.y<4.6);
      if(shop){cw=vec2(5.,4.4);mg=vec2(.06,.14);}
      vec2 c=f/cw,id=floor(c),g=fract(c); vec2 a=fw/cw;
      vec2 w2=smoothstep(mg-a,mg+a,g)*smoothstep(mg-a,mg+a,1.-g); float win=w2.x*w2.y;
      float r=h21(id+seed*57.3),r2=h21(id*1.7+seed*13.1);
      float floorOn=step(.55,h11(id.y*3.1+seed*9.)); float dd=st<2.5&&st>1.5?dens*mix(.35,1.5,floorOn):dens;
      float on=step(r,shop?.86:dd); vec3 tone=lampTone(shop?fract(h21(floor(id*.5)+seed*7.)*3.7):st>1.5&&st<2.5?(r2>.8?r2:h11(seed*77.)):r2);
      float bl=.10+1.15*pow(h21(id+seed*3.),1.9);
      if(r2>.985)on*=step(.35,fract(uTime*.37+r*9.)); 
      vec3 inside=tone*bl*(1.05-.5*g.y)*(.7+.3*step(.5,fract(g.x*2.+r)));
      #ifndef CYL
      if(uDetail>.5&&dist<70.){ vec3 rd=-V; vec3 l=vec3(dot(rd,T),rd.y,-dot(rd,n)); vec3 rm=room(g,cw,l,r*91.,tone*(shop?.62:bl*.8)); inside=mix(rm,inside,smoothstep(45.,70.,dist)); }
      #endif
      float curt=st<1.5?step(.62,r2)*step(g.x,.5+.4*r):0.; inside=mix(inside,tone*.35*bl,curt);
      float lod=smoothstep(.25,.9,max(a.x,a.y));
      float cov=(1.-2.*mg.x)*(1.-2.*mg.y);
      em+=mix(inside*on*win,lampTone(shop?fract(h21(floor(id*.5)+seed*7.)*3.7):h11(seed*77.))*dens*cov*.22,lod)*(shop?.72:.95)*mix(1.,.28,uDawn);
      gloss=mix(.2,.95,win*(1.-lod*.5)); alb=mix(alb,vec3(.018,.02,.035),win*.9*(1.-lod)+lod*cov*.6);
      float fl=smoothstep(.0,.05+a.y,abs(g.y-.03)); alb*=mix(.55,1.,fl);
      if(shop){ float aw=smoothstep(.86,.88,g.y); vec3 ac=vec3(h11(seed+id.x*.3),h11(seed*2.+id.x),h11(seed*5.+2.)); alb=mix(alb,mix(ac,vec3(.8,.75,.7),step(.5,fract(f.x*.8)))*.5,aw); }
      if(st>1.5&&st<2.5) alb*=.75+.5*smoothstep(.45,.5,abs(fract(f.x/8.4)-.5));
      if(st>3.5&&st<4.5) alb*=.75+.3*sin(f.x*5.)*exp(-dist*.03);
    } else { alb*=.85+.3*step(.06,fract(f.y*.5))*step(.04,fract(f.x*.4)); }
  } else {
    float pd=smoothstep(.5,.62,fbm(vP.xz*.22+seed)); alb*=.5+.4*vn(vP.xz*1.7); gloss=mix(.2,1.,pd);
  }
  alb*=mix(.45,1.,smoothstep(0.,1.6,vL.y))*mix(.72,1.,smoothstep(0.,1.2,vS.y-vL.y));
  vec3 c=alb*lightAt(vP,n)*1.35+em;
  float fr=.03+.97*pow(1.-max(dot(n,V),0.),5.);
  vec3 R=reflect(-V,n); vec3 env=mix(fogTint(vP+R*120.)*1.7,skyHorizon(),clamp(R.y,0.,1.))+lmap(vP.xz+R.xz*22.,3.)*exp(-max(vP.y+R.y*22.,0.)/30.)*.9;
  c+=env*gloss*mix(.10,1.,fr);
  if(uSense>.01) c+=vec3(.02,.05,.008)*uSense*smoothstep(.97,1.,abs(fract(length(vP-uPlayer)*.02-uTime*.5)*2.-1.))*exp(-length(vP-uPlayer)*.02);
  gl_FragColor=vec4(fogged(c,vP),1.);
}`;

const GROUND_F = LIGHT + SKY + /* glsl */`
varying vec3 vP; uniform sampler2D uRefl; uniform mat4 uReflM; uniform float uReflOn;
vec2 rip(vec2 p){ vec2 o=vec2(0.); for(int i=0;i<2;i++){ vec2 q=p*(1.6+float(i)*.9)+float(i)*7.3; vec2 id=floor(q); float r=h21(id+float(i)*19.); float t=fract(uTime*(1.1+r*.5)+r*7.); vec2 c=fract(q)-.5-(vec2(h21(id+3.),h21(id+8.))-.5)*.5; float d=length(c); float w=sin((d-t*.48)*46.)*smoothstep(.10,.0,abs(d-t*.48))*(1.-t); o+=c/max(d,.01)*w; } return o; }
void main(){
  vec3 V=cameraPosition-vP; float dist=length(V); V/=dist; vec2 p=vP.xz; float near=exp(-dist*.02);
  float land=step(${LAND.x0}.,p.x)*step(p.x,${LAND.x1}.)*step(${LAND.z0}.,p.y)*step(p.y,${LAND.z1}.);
  vec3 alb; float wet; vec2 dn=vec2(0.); float fw=max(fwidth(p.x),fwidth(p.y));
  if(land>.5){
    vec2 q=mod(p+40.,80.)-40.; vec2 a=abs(q); float mx=max(a.x,a.y);
    float n1=vn(p*9.),pud=fbm(p*.085+3.);
    wet=smoothstep(.44,.60,pud);
    if(mx>30.){
      alb=vec3(.042,.04,.05)*(.75+.5*n1*near+.25);
      float pa=max(1.-fw*1.5,0.);
      vec2 e=40.-a; bool nsRoad=a.x>30.; bool ew=a.y>30.;
      if(nsRoad!=ew){ float cr=nsRoad?e.x:e.y,al=nsRoad?p.y:p.x,alq=nsRoad?a.y:a.x;
        float dash=step(.5,fract(al*.125))*smoothstep(.18+fw,.10,cr); alb+=dash*vec3(.45,.36,.16)*pa;
        float zeb=step(24.,alq)*step(alq,28.)*step(.5,fract(cr*.5+.2))*step(cr,9.); alb+=zeb*vec3(.22)*max(pa,.3);
      }
      if(near>.25){ vec2 mh=(fract((p-vec2(36.,7.))/vec2(80.,40.))-.5)*vec2(80.,40.); float md=length(mh); float ml=smoothstep(.62,.58,md); alb=mix(alb,vec3(.03)+.05*step(.5,fract(md*9.))*step(.5,fract(atan(mh.y,mh.x)*3.)),ml); float cr=abs(vn(p*.9)-.5)+.5*abs(vn(p*2.7)-.5); alb*=mix(.35,1.,smoothstep(.0,.035,cr)); float pt=step(.72,h21(floor(p/vec2(7.,5.)))); alb*=1.-.35*pt; }
      wet=max(wet,smoothstep(8.2,9.7,min(a.x>30.?e.x:99.,a.y>30.?e.y:99.))*.9);
    } else {
      vec2 t=fract(p*(mx>24.?.5:.25)); float ln=smoothstep(.0,.03+fw,min(min(t.x,1.-t.x),min(t.y,1.-t.y)));
      alb=mix(vec3(.07,.065,.075),vec3(.085,.07,.08),h21(floor(p*.5)))*mix(.5,1.,ln)*(.7+.5*n1*near);
      alb=mix(alb,vec3(.16,.15,.15),smoothstep(29.3,29.6,mx)); wet*=.8;
    }
    dn=(vec2(vn(p*3.+uTime*.6),vn(p*3.+9.-uTime*.5))-.5)*.05*wet+rip(p)*.16*near*uRain*(1.-uDawn)*(.35+wet);
    dn+=(vec2(vn(p*14.),vn(p*14.+40.))-.5)*.07*(1.-wet)*near;
  } else {
    alb=vec3(.008,.011,.02); wet=.92;
    dn=(vec2(vn(p*.35+uTime*.5),vn(p*.35+9.-uTime*.4))-.5)*.20+(vec2(vn(p*1.3-uTime),vn(p*1.3+5.+uTime))-.5)*.12*exp(-dist*.006); dn+=rip(p)*.12*near*uRain*(1.-uDawn);
  }
  vec3 n=normalize(vec3(dn.x,1.,dn.y)); float ndv=max(dot(n,V),.0);
  float fr=mix(.07,.22,wet)+(mix(.55,.78,wet))*pow(1.-ndv,3.5);
  vec3 refl;
  if(uReflOn>.5){
    vec4 s=uReflM*vec4(vP+vec3(dn.x,0.,dn.y)*min(dist*.35,7.),1.); vec2 uv=s.xy/s.w; float lod=mix(3.4,.3,wet); float st=mix(.05,.008,wet);
    refl=textureLod(uRefl,uv,lod).rgb*.4+textureLod(uRefl,uv+vec2(0,st),lod).rgb*.2+textureLod(uRefl,uv-vec2(0,st),lod).rgb*.2+textureLod(uRefl,uv+vec2(0,st*2.4),lod+.6).rgb*.1+textureLod(uRefl,uv-vec2(0,st*2.4),lod+.6).rgb*.1;
    refl=min(refl,vec3(9.));
  } else {
    vec3 R=reflect(-V,n); refl=fogTint(vP+R*90.)*1.3+mix(vec3(0.),skyCol(vec3(R.x,abs(R.y),R.z)),.6);
    for(int i=1;i<5;i++){ float t=float(i)*9.; refl+=lmap(p+R.xz*t+dn*30.,1.5+float(i)*.3)*exp(-abs(R.y)*t*.16)*.32; }
  }
  vec3 c=alb*lightAt(vec3(p.x,.01,p.y),vec3(0,1,0))*1.5;
  c=mix(c,refl,fr*mix(.55,1.,wet)); if(land>.5&&near>.2){ float oil=smoothstep(.62,.74,fbm(p*.4+40.))*wet*near; c+=oil*.10*(.5+.5*cos(6.28*(vec3(0.,.33,.67)+fbm(p*1.3)*2.+ndv)))*(length(refl)+.15); }
  if(land<.5&&p.y<${LAND.z1 + 1.5}) c+=vec3(.2,.5,.35)*.0;
  if(uSense>.01){ float d=length(p-uPlayer.xz); c+=vec3(.05,.11,.015)*uSense*smoothstep(.95,1.,abs(fract(d*.02-uTime*.5)*2.-1.))*exp(-d*.018); }
  gl_FragColor=vec4(fogged(c,vP),1.);
}`;

export class City {
  constructor(scene, progress = () => {}) {
    this.scene = scene; this.grid = new Map(); this.batches = new Map(); this.signs = new Signs(); this.lights = []; this.halos = []; this.steam = []; this.vents = []; this.roofs = []; this.detail = []; this.blink = [];
    this.streetProps = [];
  }
  // ---- things you can bump into ----
  solid(x0, y0, z0, x1, y1, z1) {
    const b = { x0, y0, z0, x1, y1, z1 };
    for (let i = Math.floor(x0 / 40); i <= Math.floor(x1 / 40); i++) for (let j = Math.floor(z0 / 40); j <= Math.floor(z1 / 40); j++) { const k = i * 4096 + j; let a = this.grid.get(k); if (!a) this.grid.set(k, a = []); a.push(b); }
    return b;
  }
  near(x, z) { return this.grid.get(Math.floor(x / 40) * 4096 + Math.floor(z / 40)) || []; }
  inside(x, y, z, pad = 0) { for (const b of this.near(x, z)) if (x > b.x0 - pad && x < b.x1 + pad && z > b.z0 - pad && z < b.z1 + pad && y > b.y0 - pad && y < b.y1 + pad) return b; return null; }
  floor(x, z, y) { let h = onLand(x, z) ? 0 : -1; for (const b of this.near(x, z)) if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && b.y1 <= y && b.y1 > h) h = b.y1; return h; }
  top(x, z) { return this.floor(x, z, 1e9); }
  // Pushes a round thing out of walls. Returns the boxes it touched.
  push(p, r, feet, head, step = .6) {
    let hit = null;
    for (let pass = 0; pass < 2; pass++) for (let ox = -1; ox <= 1; ox += 2) for (let oz = -1; oz <= 1; oz += 2)
      for (const b of this.near(p.x + ox * r, p.z + oz * r)) {
        if (p.y + feet + step >= b.y1 || p.y + head <= b.y0) continue;
        const cx = clamp(p.x, b.x0, b.x1), cz = clamp(p.z, b.z0, b.z1), dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
        if (d2 >= r * r) continue; hit = b;
        if (d2 > 1e-6) { const d = Math.sqrt(d2), k = (r - d) / d; p.x += dx * k; p.z += dz * k; }
        else { const a = p.x - b.x0, c = b.x1 - p.x, e = p.z - b.z0, f = b.z1 - p.z, m = Math.min(a, c, e, f); if (m === a) p.x = b.x0 - r; else if (m === c) p.x = b.x1 + r; else if (m === e) p.z = b.z0 - r; else p.z = b.z1 + r; }
      }
    return hit;
  }
  // ---- building with boxes ----
  put(style, x, y, z, sx, sy, sz, { col = '#2a2833', seed = Math.random(), dens = .3, glow = 0, yaw = 0, cyl = false, solid = false, detail = false } = {}) {
    const key = `${Math.floor(x / 400)},${Math.floor(z / 400)},${cyl ? 1 : 0},${detail ? 1 : 0}`; let b = this.batches.get(key); if (!b) this.batches.set(key, b = []);
    b.push([x, y, z, sx, sy, sz, yaw, style, seed, dens, glow, col]);
    if (solid) this.solid(x - sx / 2, y, z - sz / 2, x + sx / 2, y + sy, z + sz / 2);
  }
  light(x, z, col, rad = 18, k = 1) { this.lights.push([x, z, col, rad, k]); }
  lamp(x, z, col, h = 6) { this.put(0, x, 0, z, .16, h, .16, { col: '#15131c', detail: true }); this.put(6, x, h - .25, z, .7, .25, .7, { col, glow: 3.5, detail: true }); this.halos.push([x, h - .2, z, col, 5]); this.light(x, z, col, 15, .6); }
  roofStuff(r, x, y, z, w, d, n) {
    for (let k = 0; k < n; k++) { const a = x + r.range(-.36, .36) * w, b = z + r.range(-.36, .36) * d, s = r.range(1.2, 3.4); r.chance(.3) ? this.put(0, a, y, b, s, s * 1.3, s, { col: '#2b2622', cyl: true, detail: true, solid: true }) : this.put(0, a, y, b, s, r.range(.8, 2.2), s * r.range(.7, 1.5), { col: '#24222c', detail: true, solid: true }); }
    if (r.chance(.5)) { const h = r.range(5, 14), a = x + r.range(-.3, .3) * w, b = z + r.range(-.3, .3) * d; this.put(0, a, y, b, .18, h, .18, { col: '#1a1a22', detail: true }); this.halos.push([a, y + h, b, '#ff3b4a', 4]); }
  }
  // Signs on whichever walls face a street
  wallSigns(r, x, z, w, d, h, out, n, D) {
    { const q = this.q ||= rng(991), F = []; if (out.x) F.push([Math.sign(out.x), 0]); if (out.z) F.push([0, Math.sign(out.z)]); for (const [ax, az] of F) { const len = ax ? d : w, o = (ax ? w : d) / 2, at = (t, e) => [x + ax * (o + e) + az * t, z + az * (o + e) + ax * t], B = (t, y, e, lw, hh, dp, opt) => { const [a, b] = at(t, e); this.put(opt.glow ? 6 : 0, a, y, b, ax ? dp : lw, hh, ax ? lw : dp, { detail: true, ...opt }); };
      for (let k = 0; k < 5; k++) { const t = q.range(-.44, .44) * len, y = 5 + q() * Math.max(2, h - 7); B(t, y, .38, 1.15, .82, .72, { col: '#2b2f31' }); B(t, y + .1, .76, .8, .6, .05, { col: '#0c0e0f' }); if (q.chance(.3)) B(t + .42, y + .62, .77, .07, .07, .05, { col: '#ff2f4f', glow: 4 }); }
      for (let k = 0; k < 3; k++) { const t = q.range(-.47, .47) * len; B(t, 0, .14, .16, h * q.range(.5, .95), .16, { col: q.pick(['#2a2420', '#1f2628', '#33261c']) }); }
      for (let k = 0; k < 2; k++) { if (h < 12 || q.chance(.35)) continue; const t = q.range(-.32, .32) * len, y = 7 + Math.floor(q() * (h - 10) / 3.1) * 3.1; B(t, y, .65, 3.4, .16, 1.3, { col: '#1b1f21' }); B(t, y + .16, 1.27, 3.4, .06, .05, { col: '#1b1f21' }); B(t, y + 1.05, 1.27, 3.4, .07, .06, { col: '#31383b' }); for (let g = -4; g <= 4; g++) B(t + g * .41, y + .16, 1.27, .04, .9, .04, { col: '#262c2e' }); if (q.chance(.5)) B(t + q.range(-1.2, 1.2), y + .16, .7, .5, .55, .4, { col: '#2f4a30' }); if (q.chance(.5)) B(t, y + 2.4, .2, 1.6, .1, .1, { col: q.pick(['#ffb060', '#8dffea', '#ff3fa0']), glow: 2.4 }); }
    } }
    const sides = []; if (out.x > 0) sides.push([1, 0]); if (out.x < 0) sides.push([-1, 0]); if (out.z > 0) sides.push([0, 1]); if (out.z < 0) sides.push([0, -1]);
    for (const [ax, az] of sides) {
      const len = ax ? d : w, off = (ax ? w : d) / 2, yaw = Math.atan2(ax, az);
      for (let k = 0; k < n; k++) {
        const t = r.range(-.42, .42) * len;
        if (r.chance(.42) && h > 9) { // a tall blade sticking out over the pavement
          const s = Math.min(r.range(6, 17), h * .7), y = r.range(4 + s / 2, Math.max(4.2 + s / 2, Math.min(h - s / 2, 32))), i = r.int(0, 15), px = x + ax * (off + s / 8 + .25) + az * t, pz = z + az * (off + s / 8 + .25) + ax * t;
          const c = this.signs.add('t', i, px + Math.abs(az) * .17, y, pz + Math.abs(ax) * .17, ax ? 0 : Math.PI / 2, s, 1); this.signs.add('t', i, px - Math.abs(az) * .17, y, pz - Math.abs(ax) * .17, ax ? Math.PI : -Math.PI / 2, s, 1);
          this.put(0, px, y - s / 2, pz, ax ? s / 4 : .28, s, ax ? .28 : s / 4, { col: '#101018', detail: true }); this.light(px + ax * 3, pz + az * 3, c, 20, .85);
        } else { const s = Math.min(r.range(5, 11), len * .8), y = r.range(5.2, Math.max(5.4, Math.min(h - 1.5, 13))), i0 = r.int(0, 31), i = i0 === 16 ? 17 : i0, tt = clamp(t, -len / 2 + s / 2, len / 2 - s / 2); const c = this.signs.add('w', i, x + ax * (off + .28) + az * tt, y, z + az * (off + .28) + ax * tt, yaw, s, 1); this.put(0, x + ax * (off + .11) + az * tt, y - s / 8, z + az * (off + .11) + ax * tt, ax ? .24 : s, s / 4, ax ? s : .24, { col: '#101018', detail: true }); this.light(x + ax * (off + 5) + az * tt, z + az * (off + 5) + ax * tt, c, 20, .9); }
      }
    }
  }
  generate() {
    const r = rng(40404);
    for (let i = -13; i <= 13; i++) for (let j = -13; j <= 9; j++) {
      const dk = districtAt(i, j), D = DISTRICTS[dk], X = i * CELL, Z = j * CELL;
      for (const [a, b] of [[-28.6, -14], [28.6, 14], [14, -28.6], [-14, 28.6]]) if (dk !== 'marrow') this.lamp(X + a, Z + b, r.chance(.75) ? D.hues[0] : r.pick(D.hues));
      if (dk === 'marrow' || reserved.has([i, j].join())) continue;
      this['d_' + dk](r, X, Z, D, i, j);
      if (r.chance(.3)) { const vx = X + r.pick([-33, 33]), vz = Z + r.range(-24, 24); this.vents.push([vx, 0, vz]); }
    }
    this.bridges(r); this.marrow(); this.places(r); this.farCity(r); this.lanterns(r); this.clutter();
  }
  d_lantern(r, X, Z, D) {
    const n = r.chance(.5) ? 3 : 2, L = 56 / n;
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
      const out = { x: a === 0 ? -1 : a === n - 1 ? 1 : 0, z: b === 0 ? -1 : b === n - 1 ? 1 : 0 };
      if (n === 3 && !out.x && !out.z) { this.light(X, Z, r.pick(D.hues), 16, .6); continue; }
      const x = X - 28 + (a + .5) * L, z = Z - 28 + (b + .5) * L, w = L - r.range(1.5, 3.5), d = L - r.range(1.5, 3.5); let y = 0, W = w, K = d; const seed = r(), col = r.pick(['#3b2a30', '#2c2836', '#40302a', '#2a3030', '#382438']), floors = r.int(2, 4);
      for (let f = 0; f < floors; f++) { const h = r.range(6, 17); this.put(3, x, y, z, W, h, K, { col, seed: seed + f, dens: .33, solid: true }); y += h; this.put(0, x, y - .5, z, W + .7, .5, K + .7, { col: '#1c1820', detail: true }); W *= r.range(.7, .95); K *= r.range(.7, .95); }
      this.roofs.push([x, y, z]); this.roofStuff(r, x, y, z, W, K, 3); this.wallSigns(r, x, z, w, d, 30, out, n === 3 ? 3 : 5, D);
      if (out.x) for (let k = 0; k < 4; k++) { const yy = r.range(5, 14); this.put(0, x + out.x * (w / 2 + .4), yy, z + r.range(-.4, .4) * d, .8, .9, 1.2, { col: '#32303a', detail: true }); }
      if (out.x && r.chance(.5)) this.stall(r, x + out.x * (w / 2 + 2.6), z + r.range(-4, 4), out.x, D);
    }
  }
  stall(r, x, z, side, D) {
    const c = r.pick(D.hues); this.put(0, x, 0, z, 1.6, 1.05, 3.6, { col: '#4a3326', detail: true, solid: true }); this.put(6, x, 1.05, z, 1.3, .18, 3.2, { col: r.pick(['#ffb26b', '#ff8a5a', '#d8ff9a']), glow: .8, detail: true });
    for (const s of [-1, 1]) this.put(0, x, 0, z + s * 1.7, .1, 2.7, .1, { col: '#1a161c', detail: true }); this.put(0, x + side * .3, 2.7, z, 2.6, .18, 4.2, { col: c, detail: true }); this.put(6, x, 2.55, z, .2, .1, 3.6, { col: '#ffd9a0', glow: 4, detail: true }); this.halos.push([x, 2.4, z, '#ffc98a', 6]); this.light(x, z, '#ffb26b', 14, .9); this.streetProps.push([x + side * 2, z]);
  }
  d_spindles(r, X, Z, D, i, j) {
    const near = clamp(1.25 - Math.hypot(i, j + 6) / 9, .35, 1), seed = r(), col = r.pick(['#15191d', '#1a1c1e', '#12181c', '#1e1a1a']), ph = r.range(14, 30);
    this.put(3, X, 0, Z, 56, ph, 56, { col, seed, dens: .5, solid: true }); this.wallSigns(r, X, Z, 56, 56, ph, { x: r.pick([-1, 1]), z: r.pick([-1, 1]) }, 3, D);
    const two = r.chance(.4), ts = two ? [[-14, -14, 24], [14, 14, 24]] : [[0, 0, r.range(34, 46)]];
    for (const [ox, oz, w0] of ts) {
      const H = (110 + r() * 310) * near + 30, cyl = r.chance(.28); let y = ph, w = w0, left = H; const tiers = r.int(2, 4), x = X + ox, z = Z + oz, st = r.chance(.75) ? 2 : 5, hue = r.pick(D.hues);
      for (let t = 0; t < tiers; t++) {
        const h = t === tiers - 1 ? left : left * r.range(.4, .6); left -= h;
        if (cyl) { this.put(st, x, y, z, w, h, w, { col, seed: seed + t, dens: .34, cyl: true }); const q = w * .43; this.solid(x - q, y, z - q, x + q, y + h, z + q); }
        else this.put(st, x, y, z, w, h, w, { col, seed: seed + t, dens: .34, solid: true });
        if (!cyl) for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { // ribs, ducts and bolted-on machine rooms
          const o = w / 2; for (let k = 0; k < 3; k++) { const q = (k - 1) * w * .3; if (r.chance(.6)) this.put(0, x + ax * (o + .7) + az * q, y, z + az * (o + .7) + ax * q, ax ? 1.6 : 1.1, h * r.range(.55, 1), ax ? 1.1 : 1.6, { col: '#0e1114' }); }
          if (r.chance(.5)) { const yy = y + h * r.range(.2, .8), q = r.range(-.25, .25) * w; this.put(2, x + ax * (o + 1.6) + az * q, yy, z + az * (o + 1.6) + ax * q, ax ? 3.4 : w * .34, r.range(6, 13), ax ? w * .34 : 3.4, { col: '#14181c', seed: r(), dens: .7 }); }
        }
        if (!two && t === 1 && r.chance(.5)) (this.tickers ||= []).push([x, y + h * .45, z, w]);
        y += h; this.put(6, x, y - .7, z, w + .5, .28, w + .5, { col: hue, glow: 1.1, cyl });
        if (!cyl && r.chance(.18)) for (const [a, b] of [[1, 1], [-1, -1], [1, -1], [-1, 1]]) this.put(6, x + a * w / 2, y - h, z + b * w / 2, .5, h, .5, { col: hue, glow: 1.1, dens: 1, seed });
        w *= r.range(.62, .86);
      }
      this.roofs.push([x, y, z]); this.put(0, x, y, z, 1, r.range(16, 40), 1, { col: '#15151d' }); this.halos.push([x, y + 24, z, '#ff3b4a', 14]);
      if (r.chance(.55)) { const s = w0 * .72, yy = ph + s * .7, a = r.int(0, 3), yaw = a * Math.PI / 2, c = this.signs.add('a', r.int(0, 3), x + Math.sin(yaw) * (w0 / 2 + .5), yy, z + Math.cos(yaw) * (w0 / 2 + .5), yaw, s, .75); this.light(X + Math.sin(yaw) * 38, Z + Math.cos(yaw) * 38, c, 46, .8); }
    }
  }
  d_terraces(r, X, Z, D) {
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const x = X + a * 14.5, z = Z + b * 14.5, seed = r(), col = r.pick(['#3a2c34', '#33303a', '#44342e', '#2c3034']); let y = 0; const H = r.range(38, 105); let ox = 0, oz = 0, w = 25;
      while (y < H) { const h = Math.min(r.range(9, 20), H - y + 3); this.put(y ? 1 : 3, x + ox, y, z + oz, w, h, w, { col, seed: seed + y, dens: .44, solid: true }); y += h; this.put(0, x + ox, y - .4, z + oz, w + 2, .4, w + 2, { col: '#221c24', solid: false }); if (r.chance(.4)) this.put(6, x + ox + a * (w / 2 + .9), y - .1, z + oz, .1, .15, w * .8, { col: r.pick(D.hues), glow: 2.2, detail: true }); ox = r.range(-2, 2); oz = r.range(-2, 2); w = clamp(w - r.range(0, 2.4), 14, 25); }
      this.roofs.push([x, y, z]); this.roofStuff(r, x, y, z, w, w, 4); this.wallSigns(r, x, z, 25, 25, 18, { x: a, z: b }, 1, D);
      for (let k = 0; k < 7; k++) { const yy = r.range(5, H * .8); this.put(0, x + a * 13.2, yy, z + r.range(-10, 10), 1.6, 1, 2.6, { col: r.pick(['#4b3a44', '#2e2b36']), detail: true }); }
    }
  }
  d_glass(r, X, Z, D) {
    if (r.chance(.42)) { this.dome(r, X, Z, r.range(15, 24)); return; }
    for (const a of [-1, 1]) { const h = r.range(18, 62), x = X + a * 14, seed = r(); this.put(5, x, 0, Z, 24, h, 54, { col: '#22302a', seed, dens: .5, solid: true }); this.put(6, x, h, Z, 24.4, .4, 54.4, { col: D.hues[0], glow: .8 }); this.roofs.push([x, h + .4, Z]); this.solid(x - 12, h, Z - 27, x + 12, h + .4, Z + 27); this.wallSigns(r, x, Z, 24, 54, 14, { x: a, z: 0 }, 2, D); for (let k = 0; k < 9; k++) this.tree(x + r.range(-9, 9), h + .4, Z + r.range(-23, 23), r.range(.6, 1.1), r); }
  }
  tree(x, y, z, s, r) { (this.trees ||= []).push([x, y, z, s, r() * 6]); }
  dome(r, X, Z, R) {
    (this.domes ||= []).push([X, Z, R]); for (let k = 0; k < 16; k++) { const a = r() * TAU, q = r() * R * .72; this.tree(X + Math.cos(a) * q, 0, Z + Math.sin(a) * q, r.range(.8, 1.9), r); }
    this.light(X, Z, '#b6ff3c', R * 2.2, .75); this.light(X, Z, '#eaffd0', R * 1.1, .6);
  }
  d_foundry(r, X, Z, D) {
    const seed = r(), h = r.range(13, 24); this.put(4, X - 12, 0, Z, 30, h, 54, { col: '#35302f', seed, dens: .45, solid: true }); this.roofs.push([X - 12, h, Z]); for (let k = 0; k < 4; k++) this.put(6, X - 12, h, Z - 20 + k * 13, 24, 1.2, 3, { col: '#ff8a2e', glow: .9, detail: true });
    for (let k = 0; k < 3; k++) { const x = X + 17, z = Z - 18 + k * 18; if (r.chance(.5)) { const H = r.range(38, 86); this.put(0, x, 0, z, 6, H, 6, { col: '#332826', cyl: true }); this.solid(x - 2.6, 0, z - 2.6, x + 2.6, H, z + 2.6); this.put(6, x, H - 4, z, 6.3, .7, 6.3, { col: '#ff4f4f', glow: 2, cyl: true }); this.steam.push([x, H, z, 7]); } else { this.put(0, x, 0, z, 13, r.range(8, 15), 13, { col: '#3b3634', cyl: true }); this.solid(x - 5.6, 0, z - 5.6, x + 5.6, 9, z + 5.6); this.put(6, x, 7, z, 13.2, .35, 13.2, { col: '#ffb02e', glow: 1.4, cyl: true }); } }
    for (let k = 0; k < 4; k++) this.put(0, X + 4, 4 + k * 1.6, Z, 1, 1, 54, { col: r.pick(['#4a3226', '#2e3238', '#5a3a22']), detail: true }); this.wallSigns(r, X - 12, Z, 30, 54, 12, { x: -1, z: 0 }, 1, D);
  }
  d_dock(r, X, Z, D) {
    if (r.chance(.5)) { const h = r.range(10, 17); this.put(4, X, 0, Z, 54, h, 40, { col: r.pick(['#2c3a3c', '#3c3030', '#30323e']), seed: r(), dens: .3, solid: true }); this.roofs.push([X, h, Z]); this.wallSigns(r, X, Z, 54, 40, h, { x: 0, z: 1 }, 2, D); this.wallSigns(r, X, Z, 54, 40, h, { x: 1, z: 0 }, 1, D); return; }
    for (let a = 0; a < 4; a++) for (let b = 0; b < 3; b++) { const n = r.int(0, 4); for (let k = 0; k < n; k++) this.put(4, X - 21 + a * 14, k * 2.9, Z - 18 + b * 18, 12, 2.8, 5.6, { col: r.pick(['#7a3a2a', '#2a5a50', '#7a6426', '#3c3c70', '#6a2c52']), dens: 0, seed: r(), solid: true }); }
    if (r.chance(.6)) this.crane(X, Z);
  }
  crane(X, Z) { const c = { col: '#8a5a1e' }; for (const s of [-1, 1]) this.put(0, X + s * 25, 0, Z, 2, 40, 2, { ...c, solid: true }); this.put(0, X, 40, Z, 54, 2.4, 3, { ...c, solid: true }); this.put(0, X, 42.4, Z, 3, 2.4, 70, { ...c, solid: true }); this.put(6, X, 39.6, Z, 50, .3, .6, { col: '#ffe14d', glow: 2 }); this.halos.push([X, 46, Z + 34, '#ff3b4a', 10], [X, 46, Z - 34, '#ff3b4a', 10]); this.roofs.push([X, 44.8, Z + 20]); }
  bridges(r) {
    for (let i = -4; i <= 4; i++) for (let j = -12; j <= -2; j++) { if (districtAt(i, j) !== 'spindles' || reserved.has([i, j].join())) continue; if (districtAt(i, j + 1) === 'spindles' && r.chance(.28) && !reserved.has([i, j + 1].join())) { this.put(2, i * CELL, 15 - 4, (j + .5) * CELL, 6, 4, 25, { col: '#26232f', dens: .9, solid: true }); this.put(6, i * CELL, 10.8, (j + .5) * CELL, 6.2, .2, 25, { col: '#a56bff', glow: 1.6 }); } }
    // the overhead railway, running north to south down two avenues
    this.rails = [-200, 200]; for (const x of this.rails) { this.put(0, x, 15, -160, 3.4, 1.2, 1850, { col: '#26232e' }); this.solid(x - 1.7, 15, -1085, x + 1.7, 16.2, 765); for (const s of [-1, 1]) this.put(6, x + s * 1.75, 15.3, -160, .1, .25, 1850, { col: '#ff8de0', glow: 1.3 }); for (let z = -1080; z < 770; z += 40) { this.put(0, x, 0, z, 1.5, 15, 1.5, { col: '#201e28', solid: true }); } }
  }
  lanterns(r) { // strings of paper lanterns across the market streets
    this.strings = []; for (let i = -4; i <= 4; i++) for (let j = -1; j <= 5; j++) for (let k = 0; k < 3; k++) { if (!r.chance(.62)) continue; const z = j * CELL - 22 + k * 20 + r.range(-3, 3), x = i * CELL + 40; if (Math.abs(x) === 200) continue; const sh = r.range(8, 10.5), col = r.pick(['#ff4a3c', '#ffb02e', '#ff2f5a', '#5fe0c0']); this.strings.push([x, z, sh, col]); this.light(x, z, col, 15, .6); }
  }
  // Everything a street collects: parked cars, vending machines, bins, crates, barriers, holo-signs and cables.
  clutter() {
    const r = rng(7171); this.parked = []; this.cables = []; for (let i = -13; i <= 13; i++) for (let j = -13; j <= 9; j++) { if (districtAt(i, j) === 'marrow') continue; const X = i * CELL, Z = j * CELL, D = DISTRICTS[districtAt(i, j)];
      for (const s of [-1, 1]) for (let k = 0; k < 3; k++) if (r.chance(.42)) { const x = X + s * 34.1, z = Z - 18 + k * 18 + r.range(-3, 3); this.parked.push([x, z, r.chance(.5) ? 0 : Math.PI, r.int(0, 2)]); this.solid(x - 1, 0, z - 2.5, x + 1, 1.4, z + 2.5); }
      for (let k = 0; k < 4; k++) { const ns = r.chance(.5), s = r.pick([-1, 1]), t = r.range(-25, 25), a = 29.2, x = X + (ns ? s * a : t), z = Z + (ns ? t : s * a), kind = r(), P = (st, ox, y, oz, w, h, d, o) => this.put(st, x + ox, y, z + oz, w, h, d, { detail: true, ...o });
        if (kind < .26) { const c = r.pick(['#ff2f4f', '#8dffea', '#ffb02e', '#eaf4ff', '#ff3fa0']); P(0, 0, 0, 0, 1.05, 2.05, 1.05, { col: '#15191b', solid: true }); for (const q of [-1, 1]) { P(6, ns ? q * .53 : 0, .75, ns ? 0 : q * .53, ns ? .03 : .8, 1.05, ns ? .8 : .03, { col: c, glow: 1.3 }); for (let b = 0; b < 3; b++) P(0, ns ? q * .555 : 0, .95 + b * .3, ns ? 0 : q * .555, ns ? .02 : .78, .05, ns ? .78 : .02, { col: '#0a0c0d' }); } this.light(x, z, c, 9, .55); }
        else if (kind < .5) { for (let b = 0; b < 3; b++) P(0, r.range(-.9, .9), 0, r.range(-.9, .9), .62, r.range(.85, 1.1), .62, { col: r.pick(['#23302c', '#2c2624', '#26292c']), cyl: true }); }
        else if (kind < .72) { P(0, 0, 0, 0, 1.3, .9, 1, { col: '#3a2c1e' }); P(0, .2, .9, .05, .9, .7, .8, { col: '#30261c' }); P(0, 1.1, 0, .4, .8, .6, .8, { col: '#2b3336' }); }
        else if (kind < .88) { P(0, 0, 0, 0, .9, 1.5, .6, { col: '#1d2427' }); P(6, 0, 1.2, 0, .62, .05, .63, { col: '#ffb02e', glow: 2.5 }); P(0, 0, 1.5, 0, .1, 4, .1, { col: '#14181a' }); }
        else { P(0, 0, 0, 0, .09, 3.3, .09, { col: '#14181a' }); const n = r.int(0, 30), c = this.signs.add('w', n === 16 ? 17 : n, x, 3.55, z, ns ? 0 : Math.PI / 2, 2.6, .9); this.signs.add('w', n === 16 ? 17 : n, x, 3.55, z, ns ? Math.PI : -Math.PI / 2, 2.6, .9); this.light(x, z, c, 9, .4); } }
      for (const s of [-1, 1]) for (const t of [-1, 1]) { this.put(0, X + s * 29.4, 0, Z + t * 29.4, .22, .9, .22, { col: '#1a1e20', detail: true }); this.put(6, X + s * 29.4, .78, Z + t * 29.4, .24, .07, .24, { col: D.hues[0], glow: 2, detail: true }); }
      for (let k = 0; k < 3; k++) { const y = r.range(9, 24), t = r.range(-24, 24), ew = r.chance(.5); ew ? this.cables.push([X + 28, y, Z + t, X + 52, y + r.range(-3, 3), Z + t + r.range(-5, 5)]) : this.cables.push([X + t, y, Z + 28, X + t + r.range(-5, 5), y + r.range(-3, 3), Z + 52]); }
    }
  }
  farCity(r) { for (let k = 0; k < 220; k++) { const a = r() * TAU, d = r.range(1750, 2500), h = r.range(60, 420), w = r.range(50, 130); this.put(2, Math.cos(a) * d, -2, Math.sin(a) * d, w, h, w, { col: '#14131d', dens: .28, seed: r() }); } }
  // ---- Marrow Tower: a tuning fork as tall as the clouds, with the storm humming between its prongs ----
  marrow() {
    const X = 0, Z = -480, dark = '#1b1826'; this.marrowPos = new THREE.Vector3(X, 300, Z);
    this.put(3, X, 0, Z, 120, 12, 120, { col: dark, seed: .4, dens: .5, solid: true }); this.put(2, X, 12, Z, 86, 26, 86, { col: dark, seed: .2, dens: .4, solid: true }); this.put(2, X, 38, Z, 50, 60, 50, { col: dark, seed: .7, dens: .3, solid: true });
    for (let k = 0; k < 4; k++) this.put(6, X, 12 + k * 26, Z, [121, 87, 51, 51][k], .5, [121, 87, 51, 51][k], { col: '#a56bff', glow: 2 });
    for (const s of [-1, 1]) for (let k = 0; k < 22; k++) { const t = k / 21, y = 98 + k * 15, x = X + s * (14 + 52 * Math.sin(Math.min(1, t * 1.7) * Math.PI / 2)), w = 26 - t * 13; this.put(2, x, y, Z, w, 15.2, w + 8 * (1 - t), { col: dark, seed: k * .13, dens: .26, solid: true }); this.put(6, x - s * (w / 2 + .1), y, Z, .5, 15, 1.6, { col: '#d8c8ff', glow: 1.6, dens: 1, seed: k * .02 }); }
    // platforms
    this.put(0, X, 232, Z, 62, 3, 52, { col: '#2b2738', solid: true }); this.put(0, X, 233, Z, 112, 1.5, 9, { col: '#2b2738', solid: true }); this.put(6, X, 234.9, Z, 62.4, .15, 52.4, { col: '#a56bff', glow: 1.2 }); this.put(0, X, 235, Z, 61.4, .15, 51.4, { col: '#6a6290' }); for (const [q, c] of [[27, '#a56bff'], [13, '#d8c8ff'], [6, '#b6ff3c']]) for (const s of [-1, 1]) { this.put(6, X + s * q / 2, 235.1, Z, .18, .1, q, { col: c, glow: 1.8 }); this.put(6, X, 235.1, Z + s * q / 2, q, .1, .18, { col: c, glow: 1.8 }); } for (const [x, z] of [[-29, -24], [29, -24], [-29, 24], [29, 24]]) { this.put(0, X + x, 235, Z + z, .4, 5, .4, { col: '#3a3454' }); this.put(6, X + x, 240, Z + z, 1.2, .9, 1.2, { col: '#d8c8ff', glow: 3 }); this.halos.push([X + x, 240.4, Z + z, '#d8c8ff', 14]); } this.solid(X - 31, 235, Z - 26, X + 31, 235.15, Z + 26);
    this.pads = [[46, 262, 44], [-52, 290, 40], [-44, 318, -46], [50, 346, -42]].map(([x, y, z]) => { this.put(0, X + x, y - 2, Z + z, 20, 2, 20, { col: '#2b2738', solid: true, cyl: false }); this.put(6, X + x, y - .5, Z + z, 20.4, .25, 20.4, { col: '#b6ff3c', glow: 1.4 }); this.halos.push([X + x, y + 5, Z + z, '#b6ff3c', 26]); return new THREE.Vector3(X + x, y, Z + z); });
    this.halos.push([X - 66, 432, Z, '#ff3b4a', 40], [X + 66, 432, Z, '#ff3b4a', 40]); this.light(X, Z, '#a56bff', 120, .8); this.light(X, Z + 75, '#d8c8ff', 40, .6); this.light(X, Z - 75, '#d8c8ff', 40, .6);
    for (const [x, z] of [[24, 20], [-24, 20], [-24, -20], [24, -20]]) this.vents.push([X + x, 235.1, Z + z, 1]);
  }
  places(r) {
    const P = k => { const p = placePos(k); return [p.x, p.z]; }; let x, z;
    [x, z] = P('office'); // Finch & Daughter, over a noodle bar
    this.put(3, x - 16, 0, z - 10, 20, 9, 26, { col: '#4a3230', seed: .31, dens: .9, solid: true }); this.put(1, x - 17, 9, z - 10, 16, 8, 22, { col: '#3a3044', seed: .8, dens: .8, solid: true }); this.put(0, x - 17, 17, z - 10, 18, .6, 24, { col: '#57324a', solid: true }); this.signs.add('w', 16, x - 5.7, 11, z - 10, Math.PI / 2, 12, 1.3); this.signs.add('w', 0, x - 5.7, 5.8, z - 16, Math.PI / 2, 8, 1.2); this.signs.add('t', 3, x - 5.4, 7.5, z - 1, Math.PI / 2, 9, 1.2); this.light(x + 2, z - 10, '#ffb02e', 30, 1); this.light(x + 2, z, '#ff4fa3', 22, .8);
    this.put(5, x + 18, 0, z + 18, 12, 6, 12, { col: '#2c2836', seed: .5, dens: .8, solid: true }); this.tree(x + 12, 0, z - 14, 2.4, r); this.tree(x + 19, 0, z - 8, 1.8, r); this.stall(r, x - 2.5, z - 18, 1, DISTRICTS.lantern);
    [x, z] = P('garage'); for (const s of [-1, 1]) this.put(4, x + s * 13, 0, z - 12, 3, 10, 26, { col: '#3a3436', seed: .2, dens: .4, solid: true }); this.put(4, x, 0, z - 24, 26, 10, 3, { col: '#3a3436', seed: .3, dens: .5, solid: true }); this.put(0, x, 10, z - 12, 30, .8, 28, { col: '#2c262e', solid: true }); this.put(6, x, 9.7, z - 12, 1, .2, 22, { col: '#ffe8c8', glow: 4 }); this.signs.add('w', 3, x, 12.6, z + 1.4, 0, 16, 1.3); this.signs.add('w', 3, x, 12.6, z + 1.2, Math.PI, 16, 1.3); this.light(x, z - 8, '#ffd9a0', 26, 1); this.light(x, z + 8, '#b6ff3c', 26, .7); this.put(0, x, 0, z + 14, 18, .25, 18, { col: '#3a3844', solid: true }); this.put(6, x, .1, z + 14, 18.5, .1, 18.5, { col: '#b6ff3c', glow: 1.6 });
    [x, z] = P('terrace'); for (const [a, b] of [[-18, -18], [18, -18], [-18, 18]]) { this.put(1, x + a, 0, z + b, 20, 46 + a, 20, { col: '#3e2e36', seed: r(), dens: .6, solid: true }); } this.tree(x, 0, z, 2.6, r); this.light(x, z, '#ff8de0', 34, .8); this.light(x + 14, z + 14, '#ffb02e', 20, .8);
    [x, z] = P('dome'); this.dome(r, x, z, 27); this.light(x, z + 30, '#b6ff3c', 24, .8);
    [x, z] = P('yard'); for (const a of [-20, 20]) { this.put(0, x + a, 0, z - 20, 11, 30, 11, { col: '#3b2c28', cyl: true }); this.solid(x + a - 4.6, 0, z - 24.6, x + a + 4.6, 30, z - 15.4); this.steam.push([x + a, 30, z - 20, 8]); } this.put(4, x, 0, z - 22, 24, 12, 14, { col: '#35302f', dens: .8, seed: .6, solid: true }); this.light(x, z, '#ff8a2e', 36, 1); this.put(6, x, 0, z + 8, 7, .12, 7, { col: '#ff6a2e', glow: 1.5, cyl: true });
    [x, z] = P('pier'); this.light(x, z, '#5dffb0', 34, .9); this.put(4, x - 18, 0, z - 12, 16, 7, 20, { col: '#2e4444', dens: .9, seed: .4, solid: true }); this.signs.add('w', 25, x - 9.7, 5.4, z - 12, Math.PI / 2, 9, 1.2); this.boat = [x + 30, LAND.z1 + 22];
    [x, z] = P('market'); for (let a = -2; a <= 2; a++) for (let b = -1; b <= 1; b++) this.stall(r, x + a * 11, z + b * 17 + 4, a < 0 ? 1 : -1, DISTRICTS.lantern); this.light(x, z, '#ff8a3c', 50, .8);
    [x, z] = P('halcyon'); { // Halcyon: a white-striped needle over three guarded decks
      const hc = { col: '#0f1216', solid: true }; this.put(2, x, 0, z, 56, 30, 56, { ...hc, seed: .9, dens: .25 }); this.put(2, x, 30, z - 14, 20, 250, 20, { ...hc, seed: .33, dens: .5 }); for (let k = 0; k < 9; k++) this.put(6, x, 54 + k * 27, z - 14, 20.6, .5, 20.6, { col: '#f4efff', glow: 2 });
      this.decks = [[x, 30, z], [x - 17, 50, z + 14], [x + 17, 72, z + 14]]; for (const d of this.decks.slice(1)) { this.put(0, d[0], d[1] - 1.2, d[2], 22, 1.2, 24, { ...hc, col: '#1c2126' }); this.put(6, d[0], d[1] - .5, d[2], 22.4, .2, 24.4, { col: '#ff3b5c', glow: 1.6 }); }
      for (const [a, y, b] of [[-20, 30, -18], [-8, 30, 6], [10, 30, 8], [22, 30, 2], [-22, 30, 20], [-22, 50, 8], [-12, 50, 20], [12, 72, 8], [22, 72, 20]]) this.put(0, x + a, y, z + b, 4, 2.6, 3, { col: '#20262b', solid: true, detail: true });
      this.terminals = [[x + 22, 30, z - 20], [x - 17, 50, z + 21], [x + 17, 72, z + 21]]; for (const q of this.terminals) { this.put(0, ...q, 1.3, 1.1, .7, { col: '#1b2024' }); this.put(6, q[0], q[1] + 1.1, q[2], 1.1, .9, .1, { col: '#8dffea', glow: 1.8 }); this.halos.push([q[0], q[1] + 2, q[2], '#8dffea', 14]); }
      this.sentryPosts = [[x - 12, 30, z + 12, 12, 9, .5], [x + 16, 30, z - 8, 8, 14, .42], [x - 17, 50, z + 14, 7, 7, .6], [x + 17, 72, z + 14, 7, 8, .75]]; this.light(x, z + 36, '#f4efff', 34, .8); this.light(x, z - 38, '#ff3b5c', 30, .7);
    }
    for (const k of ['mastA', 'mastB', 'mastC']) { [x, z] = P(k); this.put(2, x, 0, z, 34, 64, 34, { col: '#262433', seed: r(), dens: .3, solid: true }); this.put(6, x, 64, z, 34.4, .2, 34.4, { col: '#ffe14d', glow: 1.2 }); this.put(0, x - 8, 64, z - 8, 1.6, 34, 1.6, { col: '#8a5a1e', solid: true }); for (let q = 0; q < 4; q++) this.put(0, x - 8, 72 + q * 7, z - 8, 9 - q * 2, .4, .4, { col: '#8a5a1e' }); this.halos.push([x - 8, 99, z - 8, '#ffe14d', 24]); this.vents.push([x + 27, 0, z, 1]); this.light(x, z + 25, '#ffe14d', 30, .7); }
  }
  // ---- turn the lists into meshes ----
  build() {
    const box = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), cyl = new THREE.CylinderGeometry(.5, .5, 1, 20).translate(0, .5, 0);
    const mat = new THREE.ShaderMaterial({ uniforms: shared({}), vertexShader: FACADE_V, fragmentShader: FACADE_F }), matC = mat.clone(); matC.uniforms = shared({}); matC.defines = { CYL: 1 };
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
    for (const [key, list] of this.batches) {
      const [, , isC, det] = key.split(',').map(Number), g = (isC ? cyl : box).clone(), n = list.length, D = new Float32Array(n * 4), C = new Float32Array(n * 3), m = new THREE.InstancedMesh(g, isC ? matC : mat, n);
      list.forEach((b, i) => { m.setMatrixAt(i, M.compose(new THREE.Vector3(b[0], b[1], b[2]), q.setFromAxisAngle(Y, b[6]), new THREE.Vector3(b[3], b[4], b[5]))); D.set([b[7], b[8] % 10, b[9], b[10]], i * 4); c.set(b[11]); C.set([c.r, c.g, c.b], i * 3); });
      g.setAttribute('aData', new THREE.InstancedBufferAttribute(D, 4)); g.setAttribute('aCol', new THREE.InstancedBufferAttribute(C, 3));
      m.computeBoundingSphere(); this.scene.add(m); if (det) this.detail.push(m);
    }
    this.batches.clear(); this.bakeLight();
    this.signMesh = this.signs.build(); this.scene.add(this.signMesh);
    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(7000, 7000).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: shared({}), vertexShader: 'varying vec3 vP;void main(){vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}', fragmentShader: GROUND_F }));
    this.ground.layers.set(NOMIRROR); this.scene.add(this.ground); this.scene.add(glowPoints(this.halos));
    { const L = []; for (const [a, b, c, d, e, f] of this.cables) for (let k = 0; k < 8; k++) for (const q of [k / 8, (k + 1) / 8]) L.push(a + (d - a) * q, b + (e - b) * q - Math.sin(q * Math.PI) * 1.7, c + (f - c) * q); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(L, 3)); this.scene.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x040506 }))); }
    this.buildLanterns(); this.buildPlants(); this.buildSteam(); this.buildStorm();
  }
  bakeLight() {
    const S = 1024, k = S / LMAP, cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, S, S); x.globalCompositeOperation = 'lighter'; const c = new THREE.Color();
    for (const [X, Z, col, rad, a] of this.lights) { const u = (X + LMAP / 2) * k, v = (Z + LMAP / 2) * k, R = Math.max(2, rad * k * 1.25), g = x.createRadialGradient(u, v, 0, u, v, R); c.set(col).convertLinearToSRGB(); const s = `${c.r * 255 | 0},${c.g * 255 | 0},${c.b * 255 | 0}`; g.addColorStop(0, `rgba(${s},${a * .40})`); g.addColorStop(.4, `rgba(${s},${a * .13})`); g.addColorStop(1, `rgba(${s},0)`); x.fillStyle = g; x.fillRect(u - R, v - R, R * 2, R * 2); }
    const t = new THREE.CanvasTexture(cv); t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; U.uLightMap.value = t; this.lightCanvas = cv; if (!U.uReflOn.value) U.uRefl.value = t;
  }
  buildLanterns() {
    const g = new Model().ball(.42, { scale: [1, .82, 1], color: '#ffffff', glow: -1 }, 10, 7).build(), per = 9, list = this.strings, n = list.length * per, m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ uniforms: shared({}), vertexShader: 'attribute vec3 aC;varying vec3 c,vP;varying float y;uniform float uTime;void main(){c=aC;y=position.y;vec4 p=instanceMatrix*vec4(position,1.);p.x+=sin(uTime*.9+p.z)*.06;p.z+=sin(uTime*1.3+p.x*.5)*.10;vP=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}', fragmentShader: LIGHT + 'varying vec3 c,vP;varying float y;void main(){gl_FragColor=vec4(fogged(c*(1.1-y*1.3)*(.8+.2*step(.25,fract(y*9.)))*2.1*mix(1.,.5,uDawn),vP),1.);}' }), n), C = new Float32Array(n * 3), M = new THREE.Matrix4(), c = new THREE.Color(), L = [];
    list.forEach(([x, z, h, col], i) => { c.set(col); for (let k = 0; k < per; k++) { const t = k / (per - 1), px = x - 9.5 + t * 19, py = h - Math.sin(t * Math.PI) * 1.9; M.makeTranslation(px, py, z); m.setMatrixAt(i * per + k, M); C.set([c.r, c.g, c.b], (i * per + k) * 3); if (k) { const q = (k - 1) / (per - 1); L.push(x - 9.5 + q * 19, h - Math.sin(q * Math.PI) * 1.9 + .35, z, px, py + .35, z); } } });
    g.setAttribute('aC', new THREE.InstancedBufferAttribute(C, 3)); m.frustumCulled = false; this.scene.add(m);
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(L, 3)); this.scene.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x0c0a10 })));
  }
  buildPlants() {
    const t = new Model().cyl(.14, .24, 2.4, { at: [0, 1.2, 0], color: '#3a2c28' }, 6); const q = rng(3); for (let k = 0; k < 7; k++) { const a = k * 2.4, d = k ? .85 : 0; t.add(new THREE.IcosahedronGeometry(k ? .95 : 1.3, 1), { at: [Math.cos(a) * d, 2.9 + q() * 1.1, Math.sin(a) * d], color: ['#2f6a34', '#3f8a3a', '#5a9a34'][k % 3], glow: .03 }); } for (let k = 0; k < 9; k++) t.ball(.09, { at: [Math.cos(k * 1.9) * 1.5, 2.3 + q() * 1.9, Math.sin(k * 1.9) * 1.5], color: ['#ffe14d', '#ff8de0', '#b6ff3c'][k % 3], glow: 3 }, 5, 4);
    const m = new THREE.InstancedMesh(t.build(), lit, this.trees.length); m.geometry.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(this.trees.length * 3).fill(1), 3)); const o = new THREE.Object3D(); this.trees.forEach(([x, y, z, s, a], i) => { o.position.set(x, y, z); o.rotation.y = a; o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.frustumCulled = false; this.scene.add(m);
    const glass = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: shared({}), vertexShader: 'varying vec3 n,vP,l;void main(){l=position;n=normalize(position);vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}', fragmentShader: LIGHT + 'varying vec3 n,vP,l;void main(){vec3 V=normalize(cameraPosition-vP);float f=pow(1.-abs(dot(n,V)),2.5);float a=atan(l.z,l.x)*3.8197;float e=asin(clamp(l.y,0.,1.))*6.;vec2 g=abs(fract(vec2(a,e))-.5);float w=smoothstep(.46,.49,max(g.x,g.y));vec3 c=vec3(.5,.9,.3)*(.03+f*.34)+w*vec3(.35,.5,.25)*.35;gl_FragColor=vec4(c*exp(-length(cameraPosition-vP)*.0024)*mix(1.,.7,uDawn),1.);}' });
    const hs = new THREE.SphereGeometry(1, 40, 14, 0, TAU, 0, Math.PI / 2); for (const [x, z, R] of this.domes) { const d = new THREE.Mesh(hs, glass); d.position.set(x, 0, z); d.scale.set(R, R * .8, R); this.scene.add(d); }
  }
  buildSteam() { // soft puffs that rise, spread and fade
    const src = [...this.steam.map(s => [...s, 46]), ...this.vents.map(v => [v[0], v[1], v[2], v[3] ? 4 : 1.7, v[3] ? 60 : 9])], per = 7, n = src.length * per, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const A = new Float32Array(n * 4), B = new Float32Array(n * 3); src.forEach(([x, y, z, s, h], i) => { for (let k = 0; k < per; k++) { A.set([x, y, z, s], (i * per + k) * 4); B.set([k / per + i * .37 % 1, h, (i * 7 + k) % 13], (i * per + k) * 3); } }); g.setAttribute('a', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('b', new THREE.InstancedBufferAttribute(B, 3)); g.instanceCount = n;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: shared({}), vertexShader: 'attribute vec4 a;attribute vec3 b;varying vec2 q;varying float t,s;varying vec3 vP;uniform float uTime;void main(){q=position.xy;s=b.z;t=fract(b.x+uTime*(.10+.25/sqrt(b.y)));vec3 p=a.xyz+vec3(t*t*b.y*.35,t*b.y,sin(s+t*4.)*a.w*.4*t);vec4 v=viewMatrix*vec4(p,1.);v.xy+=q*a.w*(.35+t*1.5);vP=p;gl_Position=projectionMatrix*v;}', fragmentShader: LIGHT + 'varying vec2 q;varying float t,s;varying vec3 vP;void main(){float r=length(q);float n=fbm(q*1.6+s*3.+vec2(0.,-uTime*.25));float a=smoothstep(1.,.1,r)*smoothstep(.25,.75,n)*sin(t*3.14)*.42*smoothstep(1.5,9.,length(cameraPosition-vP));vec3 c=lmap(vP.xz,2.5)*exp(-vP.y/40.)*.9+fogTint(vP)*1.5+vec3(.03);gl_FragColor=vec4(fogged(c,vP),a);}' }));
    m.frustumCulled = false; m.renderOrder = 8; m.layers.set(NOMIRROR); this.scene.add(m);
  }
  buildStorm() { // the engine's heart
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(30, 5), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: shared({ k: { value: 1 } }), vertexShader: LIGHT.replace('uniform sampler2D', 'uniform highp sampler2D') + 'varying vec3 n,vP;void main(){n=normal;vec3 p=position*(1.+.09*(vn(position.xy*.12+uTime*.7)+vn(position.yz*.13-uTime*.6)-1.));vP=(modelMatrix*vec4(p,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}', fragmentShader: LIGHT + 'varying vec3 n,vP;uniform float k;void main(){vec3 V=normalize(cameraPosition-vP);float f=pow(1.-max(dot(normalize(n),V),0.),1.6);float b=fbm(n.xy*3.+uTime*.5)+fbm(n.yz*4.-uTime*.4);float z=smoothstep(.05,.0,abs(b-.95))*1.6;vec3 c=mix(vec3(.45,.22,1.),vec3(1.6,.9,.3),uDawn)*(f*1.1+.12)+vec3(.9,.8,1.5)*z;gl_FragColor=vec4(c*k*exp(-length(cameraPosition-vP)*.0011),1.);}' }));
    m.position.copy(this.marrowPos).y = 345; this.scene.add(m); this.orb = m; this.rings = [];
    for (let i = 0; i < 3; i++) { const g = new Model().ring(36 + i * 4, .6, { color: '#d8c8ff', glow: 1.3 }, 72).build(), q = new THREE.Mesh(g, lit); q.position.copy(m.position); this.scene.add(q); this.rings.push(q); }
  }
  update(t, cam, fast) {
    this.rings.forEach((g, i) => g.rotation.set(t * (.21 + i * .07) + i, t * (.16 - i * .1), i)); const lim = fast ? 330 : 620;
    for (const m of this.detail) { const s = m.boundingSphere; m.visible = s.center.distanceTo(cam) - s.radius < lim - 250; }
  }
}

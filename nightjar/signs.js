// All the writing in Vesper: shop signs, tall blade signs and big adverts, painted once into one picture.
import { THREE, rng, shared, LIGHT } from './core.js';

const WIDE = ['HOT NOODLES', 'TEA & TOAST', 'NEURAL INK', 'FLYING CARS', 'OPEN ALL NIGHT', 'HOTEL ORBIT', 'MEMORY SHOP', 'LANTERN SHOP', 'CAFE ZERO', 'GOOD SOUP', 'ROBOT CLINIC', 'SPARE PARTS', 'BOOKS', 'CLOUD NINE', 'DUMPLINGS', 'NIGHT POST',
  'FINCH & DAUGHTER', 'FIZZ BAR', 'BOOTS', 'RADIO HUT', 'CHROME', 'SLEEP PODS', 'BATTERIES', 'ARCADE', 'CAKE', 'DREAM BAR', 'DROID HOSPITAL', 'MAPS', 'WARM COATS', 'NIGHT MARKET', 'GARDEN', 'PARCELS'];
const TALL = ['NOODLES', 'HOTEL', 'ARCADE', 'TEA', 'SOUP', 'CARS', 'VESPER', 'DREAMS', 'CHROME', 'RADIO', 'LAMPS', 'CAKE', 'DROIDS', 'BUNS', 'GLOW', 'OPEN'];
const HUES = ['#ff2f4f', '#ffb02e', '#ff6a2e', '#eaf4ff', '#ff3fa0', '#ffd24a', '#b6ff3c', '#ff2f4f', '#9fd8ff'];
const S = 2048;

// Vesper's own alphabet: little made-up glyphs of arcs, dots and bars.
function glyph(x, r, cx, cy, s) {
  x.beginPath(); const n = r.int(2, 4);
  for (let i = 0; i < n; i++) {
    const k = r.int(0, 3), a = (r.int(0, 2) - 1) * s * .32, b = (r.int(0, 2) - 1) * s * .32;
    if (k === 0) { x.moveTo(cx - s * .38, cy + b); x.lineTo(cx + s * .38, cy + b); }
    else if (k === 1) { x.moveTo(cx + a, cy - s * .4); x.lineTo(cx + a, cy + s * .4); }
    else if (k === 2) { const t = r.int(0, 3) * Math.PI / 2; x.moveTo(cx + Math.cos(t) * s * .32, cy + Math.sin(t) * s * .32); x.arc(cx, cy, s * .32, t, t + Math.PI * 1.25); }
    else { x.moveTo(cx + a + s * .07, cy + b); x.arc(cx + a, cy + b, s * .07, 0, 7); }
  }
  x.stroke();
}
function neon(x, col, blur, draw) {
  x.save(); x.lineCap = x.lineJoin = 'round'; x.strokeStyle = x.fillStyle = col; x.shadowColor = col;
  x.shadowBlur = blur; x.globalAlpha = .8; draw(); x.shadowBlur = blur * .4; x.globalAlpha = 1; draw();
  x.globalCompositeOperation = 'lighter'; x.globalAlpha = .45; x.strokeStyle = x.fillStyle = '#fff'; x.shadowBlur = 0; draw(); x.restore();
}
function paint() {
  const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), r = rng(77);
  x.fillStyle = '#050409'; x.fillRect(0, 0, S, S); x.textAlign = 'center'; x.textBaseline = 'middle';
  const font = (px) => `${px}px "Tilt Neon", "Arial Rounded MT Bold", "Trebuchet MS", sans-serif`;
  WIDE.forEach((t, i) => {
    const X = (i % 4) * 512, Y = (i >> 2) * 128, col = HUES[i % HUES.length], c2 = HUES[(i * 5 + 3) % HUES.length];
    x.save(); x.beginPath(); x.rect(X, Y, 512, 128); x.clip();
    const solid = i % 4 === 3; if (solid) { x.fillStyle = col; x.globalAlpha = .8; x.fillRect(X + 6, Y + 6, 500, 116); x.globalAlpha = 1; }
    else { x.lineWidth = 4; neon(x, c2, 12, () => { x.beginPath(); x.roundRect(X + 12, Y + 12, 488, 104, 20); x.stroke(); }); }
    const g = r.chance(.6); let px = 72; x.font = font(px); while (x.measureText(t).width > (g ? 340 : 440)) { px -= 4; x.font = font(px); }
    if (solid) { x.fillStyle = '#120818'; x.fillText(t, X + 256 + (g ? 45 : 0), Y + 68); } else neon(x, col, 16, () => x.fillText(t, X + 256 + (g ? 45 : 0), Y + 68));
    if (g) { x.lineWidth = 7; if (solid) { x.strokeStyle = '#120818'; glyph(x, r, X + 64, Y + 64, 72); } else { const s = r() * 1e6 | 0; neon(x, c2, 12, () => glyph(x, rng(s), X + 64, Y + 64, 72)); } }
    x.restore();
  });
  TALL.forEach((t, i) => {
    const X = i * 128, Y = 1024, col = HUES[(i * 2 + 1) % HUES.length], c2 = HUES[(i * 7 + 2) % HUES.length], s = r() * 1e6 | 0;
    x.save(); x.beginPath(); x.rect(X, Y, 128, 512); x.clip(); x.lineWidth = 4;
    neon(x, c2, 10, () => { x.beginPath(); x.roundRect(X + 10, Y + 10, 108, 492, 24); x.stroke(); });
    if (i % 3 === 2) { x.lineWidth = 8; neon(x, col, 14, () => { const q = rng(s); for (let k = 0; k < 5; k++) glyph(x, q, X + 64, Y + 66 + k * 95, 76); }); }
    else { const n = t.length, st = Math.min(92, 460 / n); x.font = font(Math.min(78, st * .95)); neon(x, col, 14, () => { for (let k = 0; k < n; k++) x.fillText(t[k], X + 64, Y + 256 + (k - (n - 1) / 2) * st); }); }
    x.restore();
  });
  const ad = (i, bg, fn) => { x.save(); x.translate(i * 512, 1536); x.beginPath(); x.rect(0, 0, 512, 512); x.clip(); const g = x.createLinearGradient(0, 0, 0, 512); bg.forEach((b, k) => g.addColorStop(k / (bg.length - 1), b)); x.fillStyle = g; x.fillRect(0, 0, 512, 512); fn(); x.restore(); };
  const txt = (t, y, px, col) => { x.font = font(px); x.fillStyle = col; x.fillText(t, 256, y); };
  ad(0, ['#3a0a3c', '#c02a78'], () => { // socks
    x.strokeStyle = '#ffe14d'; x.lineWidth = 46; x.lineCap = x.lineJoin = 'round';
    for (const [dx, c1] of [[-70, '#ffe14d'], [70, '#b6ff3c']]) { x.strokeStyle = c1; x.beginPath(); x.moveTo(236 + dx, 110); x.lineTo(236 + dx, 240); x.lineTo(290 + dx, 290); x.stroke(); x.strokeStyle = '#3a0a3c'; x.lineWidth = 8; x.beginPath(); x.moveTo(214 + dx, 140); x.lineTo(258 + dx, 140); x.moveTo(214 + dx, 165); x.lineTo(258 + dx, 165); x.stroke(); x.lineWidth = 46; }
    txt('SELF-DRYING SOCKS', 390, 50, '#fff'); txt('the future is warm', 455, 42, '#ffe14d');
  });
  ad(1, ['#240a4a', '#ff7a3c', '#ffd36b'], () => { // the sun museum
    x.fillStyle = '#fff3c4'; x.beginPath(); x.arc(256, 210, 86, 0, 7); x.fill(); x.strokeStyle = '#fff3c4'; x.lineWidth = 12; for (let k = 0; k < 14; k++) { const a = k / 14 * 6.283; x.beginPath(); x.moveTo(256 + Math.cos(a) * 108, 210 + Math.sin(a) * 108); x.lineTo(256 + Math.cos(a) * 142, 210 + Math.sin(a) * 142); x.stroke(); }
    txt('REMEMBER THE SUN?', 405, 50, '#240a4a'); txt('museum, floor nine', 458, 36, '#240a4a');
  });
  ad(2, ['#07140c', '#1f6a3c'], () => { // tea
    x.fillStyle = '#b6ff3c'; x.beginPath(); x.moveTo(140, 200); x.lineTo(350, 200); x.quadraticCurveTo(340, 320, 245, 320); x.quadraticCurveTo(150, 320, 140, 200); x.fill(); x.strokeStyle = '#b6ff3c'; x.lineWidth = 18; x.beginPath(); x.arc(355, 245, 32, -1.6, 1.8); x.stroke();
    x.strokeStyle = '#eaffd0'; x.lineWidth = 10; for (let k = 0; k < 3; k++) { x.beginPath(); x.moveTo(195 + k * 50, 175); x.bezierCurveTo(165 + k * 50, 140, 225 + k * 50, 120, 195 + k * 50, 80); x.stroke(); }
    txt('TEA FIXES IT', 395, 68, '#fff'); txt('most things, anyway', 455, 38, '#b6ff3c');
  });
  ad(3, ['#120a3a', '#5a2fd0'], () => { // moths
    x.fillStyle = '#ffb0f0'; for (const s2 of [-1, 1]) { x.beginPath(); x.moveTo(256, 230); x.bezierCurveTo(256 + s2 * 60, 60, 256 + s2 * 220, 80, 256 + s2 * 180, 210); x.bezierCurveTo(256 + s2 * 160, 330, 256 + s2 * 60, 320, 256, 230); x.fill(); }
    x.fillStyle = '#120a3a'; x.beginPath(); x.ellipse(256, 215, 18, 86, 0, 0, 7); x.fill();
    txt('FLY HOME', 400, 74, '#fff'); txt('tanager motors', 458, 40, '#ffb0f0');
  });
  return c;
}
export class Signs {
  constructor() { this.list = []; }
  // kind: w (wide 4:1), t (tall 1:4), a (advert, square)
  add(kind, i, x, y, z, yaw, size, bright = 1) { this.list.push([kind, i, x, y, z, yaw, size, bright]); return kind === 'w' ? HUES[i % HUES.length] : kind === 't' ? HUES[(i * 2 + 1) % HUES.length] : ['#ff4fa3', '#ffb02e', '#8dff6a', '#8a5cff'][i % 4]; }
  build() {
    const tex = new THREE.CanvasTexture(paint()); tex.anisotropy = 8; tex.colorSpace = THREE.NoColorSpace; this.tex = tex;
    const n = this.list.length, g = new THREE.PlaneGeometry(1, 1), m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
      uniforms: shared({ t: { value: tex } }),
      vertexShader: `attribute vec4 aUV;attribute vec2 aS;varying vec2 v;varying vec3 vP;varying vec2 vS;void main(){v=aUV.xy+uv*aUV.zw;vS=aS;vec4 p=instanceMatrix*vec4(position,1.);vP=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
      fragmentShader: LIGHT + `varying vec2 v;varying vec3 vP;varying vec2 vS;uniform sampler2D t;
        void main(){vec3 c=texture2D(t,v).rgb;c=c*c;
          float k=1.;if(vS.x>.86){float q=floor(uTime*13.+vS.x*99.);k=.35+.65*step(.3,h11(q))*(.6+.4*step(.1,h11(floor(uTime*2.)+vS.x*7.)));}
          k*=.94+.06*sin(uTime*90.+vS.x*50.);
          vec3 o=c*vS.y*k*mix(2.5,1.1,uDawn)+vec3(.012)*lightAt(vP,vec3(0,1,0));gl_FragColor=vec4(fogged(o,vP),1.);}`,
    }), n);
    const uvA = new Float32Array(n * 4), sA = new Float32Array(n * 2), M = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), r = rng(5);
    this.list.forEach(([k, i, x, y, z, yaw, s, b], j) => {
      const W = k === 't' ? s / 4 : s, H = k === 'w' ? s / 4 : s;
      m.setMatrixAt(j, M.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(Y, yaw), new THREE.Vector3(W, H, 1)));
      const e = .002, u = k === 'w' ? [(i % 4) / 4, 1 - ((i % 32 >> 2) + 1) / 16, .25, 1 / 16] : k === 't' ? [(i % 16) / 16, .25, 1 / 16, .25] : [(i % 4) / 4, 0, .25, .25];
      uvA.set([u[0] + e, u[1] + e, u[2] - 2 * e, u[3] - 2 * e], j * 4); sA.set([k === 'a' ? r() * .8 : r(), b], j * 2);
    });
    g.setAttribute('aUV', new THREE.InstancedBufferAttribute(uvA, 4)); g.setAttribute('aS', new THREE.InstancedBufferAttribute(sA, 2)); m.frustumCulled = false; return m;
  }
}

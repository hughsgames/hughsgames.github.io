// All the writing in Vesper: shop signs, tall blade signs and big adverts, painted once into one picture.
import { THREE, rng, shared, LIGHT } from './core.js';

const WIDE = ['HOT NOODLES', 'AZUR', 'NEURAL INK', 'TANAGER MOTORS', 'LUMEN CARE', 'HOTEL ORBIT', 'ARCHIVE NINE', 'PRIVATE SKY', 'CAFE ZERO', 'THE RESERVE', 'ROBOT CLINIC', 'SILICA', 'BOOKS', 'CLOUD NINE', 'OBSIDIAN', 'NIGHT POST',
  'FINCH & DAUGHTER', 'NORTH GLASS', 'ATELIER 88', 'RADIO HOUSE', 'CHROME', 'SLEEP SUITES', 'VOLT', 'GALLERY', 'PALE & CO', 'DREAM BAR', 'HALCYON AIR', 'MERCER', 'WHITE ROOM', 'NIGHT MARKET', 'GARDEN CLUB', 'COURIER'];
const TALL = ['NOODLES', 'HOTEL', 'GALLERY', 'AZUR', 'LUMEN', 'CARS', 'VESPER', 'DREAMS', 'CHROME', 'RADIO', 'SILICA', 'SUITES', 'ROBOTS', 'VOLT', 'GLASS', 'OPEN'];
const HUES = ['#eaf4ff', '#9fcbff', '#eaf4ff', '#5ea6ff', '#eaf4ff', '#cfe4ff', '#3d8dff', '#eaf4ff', '#8fc4ff'];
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
    const solid = i % 8 === 7; if (solid) { x.fillStyle = col; x.globalAlpha = .8; x.fillRect(X + 6, Y + 6, 500, 116); x.globalAlpha = 1; }
    else { x.lineWidth = 2; neon(x, c2, 5, () => { x.beginPath(); x.moveTo(X + 40, Y + 112); x.lineTo(X + 472, Y + 112); x.stroke(); }); }
    const g = r.chance(.6) && i % 3 === 1, classy = i !== 0 && i !== 16, font = p => classy ? `600 ${p}px "Saira Condensed", "Arial Narrow", sans-serif` : `${p}px "Tilt Neon", "Arial Rounded MT Bold", sans-serif`; let px = 72; x.letterSpacing = classy ? '7px' : '0px'; x.font = font(px); while (x.measureText(t).width > (g ? 340 : 440)) { px -= 4; x.font = font(px); }
    if (solid) { x.fillStyle = '#04070c'; x.fillText(t, X + 256 + (g ? 45 : 0), Y + 68); } else neon(x, col, 8, () => x.fillText(t, X + 256 + (g ? 45 : 0), Y + 68));
    if (g) { x.lineWidth = 7; if (solid) { x.strokeStyle = '#120818'; glyph(x, r, X + 64, Y + 64, 72); } else { const s = r() * 1e6 | 0; neon(x, c2, 12, () => glyph(x, rng(s), X + 64, Y + 64, 72)); } }
    x.restore();
  });
  TALL.forEach((t, i) => {
    const X = i * 128, Y = 1024, col = HUES[(i * 2 + 1) % HUES.length], c2 = HUES[(i * 7 + 2) % HUES.length], s = r() * 1e6 | 0;
    x.save(); x.beginPath(); x.rect(X, Y, 128, 512); x.clip(); x.lineWidth = 2; x.letterSpacing = '0px';
    neon(x, c2, 5, () => { x.beginPath(); x.moveTo(X + 14, Y + 24); x.lineTo(X + 14, Y + 488); x.stroke(); });
    if (i % 3 === 2) { x.lineWidth = 8; neon(x, col, 14, () => { const q = rng(s); for (let k = 0; k < 5; k++) glyph(x, q, X + 64, Y + 66 + k * 95, 76); }); }
    else { const n = t.length, st = Math.min(92, 460 / n); x.font = font(Math.min(78, st * .95)); x.font = `600 ${Math.min(78, st * .95)}px "Saira Condensed", sans-serif`; neon(x, col, 7, () => { for (let k = 0; k < n; k++) x.fillText(t[k], X + 64, Y + 256 + (k - (n - 1) / 2) * st); }); }
    x.restore();
  });
  const ad = (i, bg, fn) => { x.save(); x.translate(i * 512, 1536); x.beginPath(); x.rect(0, 0, 512, 512); x.clip(); const g = x.createLinearGradient(0, 0, 0, 512); bg.forEach((b, k) => g.addColorStop(k / (bg.length - 1), b)); x.fillStyle = g; x.fillRect(0, 0, 512, 512); fn(); x.restore(); };
  const txt = (t, y, px, col) => { x.font = font(px); x.fillStyle = col; x.fillText(t, 256, y); };
  const big = (t, y, px, col, sp = '4px') => { x.letterSpacing = sp; x.font = `600 ${px}px "Saira Condensed", sans-serif`; x.fillStyle = col; x.fillText(t, 256, y); x.letterSpacing = '0px'; };
  ad(0, ['#02050a', '#0a1c38'], () => { for (let k = 0; k < 9; k++) { const h = 70 + Math.sin(k * 1.7) * 40 + k * 16; x.fillStyle = k % 3 === 1 ? '#3d8dff' : '#dfeaf6'; x.globalAlpha = .35 + k * .07; x.fillRect(92 + k * 38, 330 - h, 20, h); } x.globalAlpha = 1; big('PRIVATE SKY', 395, 74, '#fff'); big('homes above the weather', 455, 34, '#8fc4ff', '2px'); });
  ad(1, ['#eef5fc', '#a9c9ec'], () => { x.strokeStyle = '#0a1626'; x.lineWidth = 5; for (let k = 0; k < 6; k++) { x.beginPath(); x.arc(256, 190, 24 + k * 22, .5 + k * .3, 4.9 + k * .22); x.stroke(); } big('HALCYON', 395, 84, '#0a1626', '8px'); big('dry air. clear mind.', 455, 36, '#1d4f9a', '2px'); });
  ad(2, ['#010204', '#04102a'], () => { for (let k = 0; k < 420; k++) { const a = k * 2.39996, q = Math.sqrt(k / 420) * 128; x.fillStyle = k % 7 ? '#3d8dff' : '#fff'; x.globalAlpha = .3 + .7 * (k / 420); x.fillRect(256 + Math.cos(a) * q, 185 + Math.sin(a) * q, 4, 4); } x.globalAlpha = 1; big('LUMEN', 395, 92, '#fff', '14px'); big('I have taken care of it', 455, 36, '#8fc4ff', '2px'); });
  ad(3, ['#060a10', '#1b2a3c'], () => { x.fillStyle = '#e8f1fa'; x.beginPath(); x.moveTo(70, 225); x.quadraticCurveTo(210, 120, 330, 165); x.lineTo(452, 212); x.quadraticCurveTo(300, 236, 70, 225); x.fill(); x.fillStyle = '#04070c'; x.beginPath(); x.moveTo(205, 160); x.quadraticCurveTo(270, 130, 335, 172); x.lineTo(215, 184); x.fill(); x.strokeStyle = '#3d8dff'; x.lineWidth = 7; x.beginPath(); x.moveTo(90, 252); x.lineTo(430, 240); x.stroke(); big('TANAGER', 395, 84, '#fff', '8px'); big('fly home', 455, 38, '#8fc4ff', '2px'); });
  return c;
}
export class Signs {
  constructor() { this.list = []; }
  // kind: w (wide 4:1), t (tall 1:4), a (advert, square)
  add(kind, i, x, y, z, yaw, size, bright = 1) { this.list.push([kind, i, x, y, z, yaw, size, bright]); return kind === 'w' ? HUES[i % HUES.length] : kind === 't' ? HUES[(i * 2 + 1) % HUES.length] : ['#3d7dff', '#58b4ff', '#8dff6a', '#8a5cff'][i % 4]; }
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

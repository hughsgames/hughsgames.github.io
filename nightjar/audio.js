// Every sound is made here from scratch: the rain, the music, the Moth, the chirps. No sound files.
import { clamp, rng } from './core.js';
const hz = n => 440 * 2 ** ((n - 69) / 12);
// A slow night piece in B flat minor: eight bars, each a bass note and a chord, with a wandering bell tune on top.
const BARS = [[34, [53, 56, 61, 65]], [30, [54, 58, 61, 65]], [37, [53, 56, 60, 63]], [32, [51, 56, 60, 63]], [39, [54, 58, 61, 66]], [34, [53, 58, 60, 65]], [30, [53, 56, 58, 61]], [41, [51, 57, 60, 63]]];
const TUNE = [77, 0, 72, 73, 0, 68, 0, 0, 70, 0, 0, 73, 77, 0, 75, 0];
export class Audio {
  constructor() { this.on = false; this.vol = { music: .6, sound: .8 }; this.mood = 0; this.bar = 0; this.r = rng(9); }
  start() {
    if (this.on) { this.c.resume?.(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const c = this.c = new C(); this.on = true; this.master = c.createDynamicsCompressor(); this.master.connect(c.destination);
    this.music = c.createGain(); this.sfx = c.createGain(); this.sfx.connect(this.master); this.setVol();
    const len = c.sampleRate * 3.2, ir = c.createBuffer(2, len, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2.6; }
    const rv = this.rev = c.createConvolver(); rv.buffer = ir; const rg = c.createGain(); rg.gain.value = .5; rv.connect(rg); rg.connect(this.master); this.music.connect(this.master); this.music.connect(rv);
    const nb = this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    const loop = (type, f, q, g) => { const s = c.createBufferSource(); s.buffer = nb; s.loop = true; const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const a = c.createGain(); a.gain.value = g; s.connect(b); b.connect(a); a.connect(this.sfx); s.start(0, Math.random()); return { b, a }; };
    this.rainHi = loop('bandpass', 5200, .4, .035); this.rainLo = loop('lowpass', 480, .3, .07); this.wind = loop('bandpass', 500, .8, 0);
    const e1 = c.createOscillator(), e2 = c.createOscillator(), ef = c.createBiquadFilter(), eg = this.eng = c.createGain(); e1.type = 'triangle'; e2.type = 'sawtooth'; ef.type = 'lowpass'; ef.frequency.value = 320; eg.gain.value = 0; e1.connect(ef); e2.connect(ef); ef.connect(eg); eg.connect(this.sfx); e1.start(); e2.start(); this.e = [e1, e2, ef];
    this.next = c.currentTime + .3; this.timer = setInterval(() => this.schedule(), 200);
  }
  setVol() { if (!this.on) return; this.music.gain.value = this.vol.music * .5; this.sfx.gain.value = this.vol.sound; }
  pause(p) { if (this.on) p ? this.c.suspend() : this.c.resume(); }
  note(f, t, d, { type = 'sine', g = .1, a = .01, cut = 4000, out = this.music, slide = 0 } = {}) {
    const c = this.c, o = c.createOscillator(), b = c.createBiquadFilter(), v = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * slide), t + d); b.type = 'lowpass'; b.frequency.value = cut;
    v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + a); v.gain.exponentialRampToValueAtTime(.0004, t + d); o.connect(b); b.connect(v); v.connect(out); o.start(t); o.stop(t + d + .05);
  }
  schedule() {
    const c = this.c; if (c.state !== 'running') return; if (this.next < c.currentTime) this.next = c.currentTime + .1;
    while (this.next < c.currentTime + .8) {
      const chase = this.mood === 2, calm = this.mood === 1, L = chase ? 2.2 : 4.6, t = this.next, [b, ch] = BARS[this.bar % 8], lift = calm ? 3 : 0;
      for (const n of ch) for (const d of [-.07, .06]) this.note(hz(n + lift + d), t, L * 1.45, { type: 'sawtooth', g: .018, a: L * .35, cut: chase ? 1300 : 620 + 260 * Math.sin(this.bar * .7) });
      this.note(hz(b + lift), t, L * 1.1, { type: 'triangle', g: .15, a: .05, cut: 300 });
      const n = 8; for (let k = 0; k < n; k++) {
        const tt = t + k * L / n; if (chase) { this.note(hz(b + (k % 2 ? 24 : 12)), tt, .2, { type: 'square', g: .03, cut: 900 }); if (k % 2 === 0) this.note(95, tt, .16, { g: .25, slide: .4 }); }
        const m = TUNE[(this.bar * 3 + k) % 16]; if (m && this.r() < (calm ? .75 : .42)) { const near = ch.map(x => x + 12).sort((p, q) => Math.abs(p - m) - Math.abs(q - m))[0]; this.note(hz(near + 12 + lift), tt, 2.4, { g: .035, a: .006 }); this.note(hz(near + 24 + lift), tt, .9, { g: .010 }); }
      }
      this.bar++; this.next += L;
    }
  }
  update(speed, flying, rain, alt) {
    if (!this.on) return; const t = this.c.currentTime, s = (p, v) => p.setTargetAtTime(v, t, .12);
    s(this.eng.gain, flying ? .05 + speed * .05 : 0); s(this.e[0].frequency, 62 + speed * 74); s(this.e[1].frequency, 31.5 + speed * 37); s(this.e[2].frequency, 260 + speed * 900);
    s(this.rainHi.a.gain, .038 * rain); s(this.rainLo.a.gain, .075 * rain + .01); s(this.wind.a.gain, clamp(speed * .10 + alt * .05, 0, .15)); s(this.wind.b.frequency, 380 + speed * 700);
  }
  seq(list, o = {}) { if (!this.on) return; const t = this.c.currentTime; list.forEach(([n, at, d = .3, g = .09]) => this.note(hz(n), t + at, d, { out: this.sfx, g, ...o })); }
  burst(f, d, g, type = 'bandpass', q = .8) { if (!this.on) return; const c = this.c, s = c.createBufferSource(), b = c.createBiquadFilter(), v = c.createGain(), t = c.currentTime; s.buffer = this.noise; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.0005, t + d); s.connect(b); b.connect(v); v.connect(this.sfx); if (d > 1) v.connect(this.rev); s.start(t, Math.random()); s.stop(t + d); }
  play(n) {
    if (!this.on) return;
    ({ blip: () => this.seq([[84, 0, .07, .035]]), pick: () => this.seq([[79, 0], [84, .07], [91, .14, .5]]), good: () => this.seq([[70, 0], [77, .1], [82, .2], [86, .32, .9]]), big: () => this.seq([[58, 0, 1.4], [65, .12, 1.4], [70, .24, 1.4], [74, .36, 1.6], [82, .5, 2.2]], { type: 'triangle' }), no: () => this.seq([[57, 0, .18], [53, .13, .3]], { type: 'triangle' }),
      step: () => this.burst(900 + Math.random() * 500, .06, .05), splash: () => this.burst(1400, .6, .25), jump: () => this.seq([[62, 0, .15, .04]], { slide: 1.6 }), umb: () => this.burst(700, .25, .18, 'lowpass'), zap: () => { this.seq([[88, 0, .25, .07]], { type: 'sawtooth', slide: .25 }); this.burst(3000, .15, .08); }, ring: () => this.seq([[77, 0, .3], [89, .06, .6]]), bump: () => this.burst(180, .25, .4, 'lowpass'), sense: () => this.seq([[65, 0, 1.2, .05], [72, .08, 1.2, .05]]), scan: () => this.seq([[86, 0, .1, .05], [93, .1, .1, .05], [98, .2, .4, .05]]),
      thunder: () => { this.burst(110, 3.6, .8, 'lowpass', .4); this.burst(320, .5, .22); }, pip: () => { const b = 82 + Math.random() * 6 | 0; this.seq([[b, 0, .09, .05], [b + 5, .08, .09, .05], [b + (Math.random() < .5 ? 9 : 2), .16, .16, .05]], { slide: 1.15 }); }, open: () => this.seq([[72, 0, .12, .04], [79, .05, .15, .04]]), boost: () => this.burst(500, .8, .25) })[n]?.();
  }
}

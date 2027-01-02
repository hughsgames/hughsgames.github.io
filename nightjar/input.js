// Keyboard and mouse, touch, and gamepads, all turned into the same few actions.
import { clamp } from './core.js';
const KEYS = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', Space: 'jump', ShiftLeft: 'boost', ShiftRight: 'boost', KeyC: 'down', KeyE: 'use', Enter: 'use', KeyQ: 'sense', KeyF: 'call', KeyX: 'zap', KeyV: 'view', KeyM: 'map', KeyJ: 'notes', KeyP: 'photo', Escape: 'menu', KeyH: 'help' };
export class Input {
  constructor(canvas) {
    this.c = canvas; this.held = {}; this.hit = {}; this.look = [0, 0]; this.stick = [0, 0]; this.touch = false; this.sens = 1; this.locked = false; this.everLocked = false; this.play = false; this.drag = null;
    addEventListener('keydown', e => { const a = KEYS[e.code]; if (!a || e.metaKey || e.ctrlKey || /INPUT|TEXTAREA/.test(e.target.tagName)) return; if (this.play || a === 'use' || a === 'menu') { if (this.play) e.preventDefault(); if (!e.repeat) { this.held[a] = true; this.hit[a] = true; } } });
    addEventListener('keyup', e => { const a = KEYS[e.code]; if (a) this.held[a] = false; }); addEventListener('blur', () => { this.held = {}; });
    canvas.addEventListener('mousedown', e => { if (!this.play) return; if (this.locked) { this.hit.zap = true; return; } this.drag = [e.clientX, e.clientY, 0]; this.lock(); });
    addEventListener('mouseup', () => { if (this.drag && this.drag[2] < 6 && !this.locked && this.everTried > 1) this.hit.zap = true; this.drag = null; });
    addEventListener('mousemove', e => { if (!this.play) return; if (this.locked) { this.look[0] += clamp(e.movementX, -250, 250) * .0023 * this.sens; this.look[1] += clamp(e.movementY, -250, 250) * .0023 * this.sens; } else if (this.drag) { const dx = e.clientX - this.drag[0], dy = e.clientY - this.drag[1]; this.look[0] += dx * .005 * this.sens; this.look[1] += dy * .005 * this.sens; this.drag = [e.clientX, e.clientY, this.drag[2] + Math.abs(dx) + Math.abs(dy)]; } });
    document.addEventListener('pointerlockchange', () => { const was = this.locked; this.locked = document.pointerLockElement === canvas; if (this.locked) this.everLocked = true; if (was && !this.locked && this.play) this.onUnlock?.(); });
    addEventListener('touchstart', () => { if (!this.touch) { this.touch = true; document.body.classList.add('touch'); } }, { passive: true });
    this.bindTouch(canvas);
  }
  // Some browsers refuse to hold the mouse. Dragging to look always works, so nothing depends on this.
  lock() { this.everTried = (this.everTried || 0) + 1; if (this.touch) return; try { const p = this.c.requestPointerLock?.(); p?.catch?.(() => {}); } catch {} }
  free() { this.quiet = true; try { document.exitPointerLock?.(); } catch {} setTimeout(() => { this.quiet = false; }, 200); }
  bindTouch(c) {
    const S = {}; const nub = document.getElementById('nub'), base = document.getElementById('stick');
    c.addEventListener('touchstart', e => { e.preventDefault(); for (const t of e.changedTouches) { const left = t.clientX < innerWidth * .42; S[t.identifier] = { left, x: t.clientX, y: t.clientY, px: t.clientX, py: t.clientY }; if (left) { base.style.cssText = `display:block;left:${t.clientX - 60}px;top:${t.clientY - 60}px`; } } }, { passive: false });
    c.addEventListener('touchmove', e => { e.preventDefault(); for (const t of e.changedTouches) { const s = S[t.identifier]; if (!s) continue; if (s.left) { const dx = (t.clientX - s.x) / 55, dy = (t.clientY - s.y) / 55, l = Math.max(1, Math.hypot(dx, dy)); this.stick = [dx / l, -dy / l]; nub.style.transform = `translate(${dx / l * 42}px,${dy / l * 42}px)`; } else { this.look[0] += (t.clientX - s.px) * .0062 * this.sens; this.look[1] += (t.clientY - s.py) * .0062 * this.sens; s.px = t.clientX; s.py = t.clientY; } } }, { passive: false });
    const end = e => { for (const t of e.changedTouches) { const s = S[t.identifier]; if (s?.left) { this.stick = [0, 0]; base.style.display = 'none'; nub.style.transform = ''; } delete S[t.identifier]; } }; c.addEventListener('touchend', end); c.addEventListener('touchcancel', end);
    for (const b of document.querySelectorAll('[data-act]')) { const a = b.dataset.act, on = e => { e.preventDefault(); e.stopPropagation(); this.held[a] = true; this.hit[a] = true; }, off = e => { e.preventDefault(); this.held[a] = false; }; b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off); }
  }
  poll(dt) {
    let x = (this.held.r ? 1 : 0) - (this.held.l ? 1 : 0) + this.stick[0], y = (this.held.f ? 1 : 0) - (this.held.b ? 1 : 0) + this.stick[1]; const o = { jump: !!this.held.jump, boost: !!this.held.boost, down: !!this.held.down };
    const g = [...(navigator.getGamepads?.() || [])].find(p => p && p.connected && p.mapping === 'standard');
    if (g) {
      const d = v => Math.abs(v) < .16 ? 0 : v; x += d(g.axes[0]); y -= d(g.axes[1]); this.look[0] += d(g.axes[2]) * dt * 2.8 * this.sens; this.look[1] += d(g.axes[3]) * dt * 2 * this.sens; const b = i => g.buttons[i]?.pressed;
      o.jump ||= b(0); o.down ||= b(1); o.boost ||= b(7) || b(10); this.pad ||= {}; for (const [i, a] of [[0, 'jump'], [2, 'use'], [3, 'call'], [4, 'sense'], [5, 'zap'], [8, 'map'], [9, 'menu'], [11, 'view'], [12, 'photo'], [13, 'notes']]) { const p = b(i); if (p && !this.pad[i]) this.hit[a] = true; this.pad[i] = p; }
    }
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } o.x = x; o.y = y; o.look = this.look; this.look = [0, 0]; o.hit = this.hit; this.hit = {}; return o;
  }
}

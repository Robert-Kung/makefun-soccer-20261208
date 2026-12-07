// Stands: a dim, low-saturation silhouette crowd painted once, a golden celebration
// tide that rolls through the seats after a goal, waving flags and camera flashes.
import { VIEW, PITCH, TEAMS } from './config.js';
import { project, MARGIN } from './camera.js';
import { Rng } from './random.js';

const TAU = Math.PI * 2;
const TONES = ['#182033', '#1e2638', '#242631', '#29252d'];
const TINT = ['#36231f', '#1b2f3f'];
const GOLD = ['#ffd36a', '#ffb340', '#fff0b8', '#ff9a3d'];
export const STAND_BOTTOM = 126;

export class Crowd {
  constructor() {
    const rng = new Rng(2026);
    this.seats = [];
    for (let i = 7; i >= 0; i--) {
      const y = -3.1 - i * 0.85, z = 0.75 + i * 0.6;
      for (let x = -30; x <= PITCH.L + 30; x += rng.range(0.6, 0.78)) {
        const p = project(x, y, z);
        if (rng.chance(0.06) || p.y < -12) continue;
        this.seats.push({ x: p.x, y: p.y, k: p.k, side: x < PITCH.L / 2 ? 0 : 1, tone: rng.int(4), tint: rng.chance(0.2), ph: rng.range(0, TAU), flag: rng.chance(0.035) });
      }
    }
    this.rng = new Rng(77);
    this.flashes = [];
  }

  // Paints every fan into a layer: dim silhouettes, or the bright variant used by the tide.
  paint(g, gold) {
    for (const s of this.seats) {
      const bw = s.k * 0.52, bh = s.k * 0.56, hr = s.k * 0.18;
      g.fillStyle = gold ? GOLD[s.tone] : s.tint ? TINT[s.side] : TONES[s.tone];
      g.beginPath();
      g.roundRect(s.x - bw / 2, s.y - bh, bw, bh, [bw * 0.45, bw * 0.45, 0, 0]);
      g.moveTo(s.x + hr, s.y - bh - hr * 0.8);
      g.arc(s.x, s.y - bh - hr * 0.8, hr, 0, TAU);
      g.fill();
    }
  }

  draw(g, gold, scale, crowd, t, dt) {
    const c = crowd.celebrate;
    if (c > 0) {
      // Travelling wave: slices of the bright crowd rise and glow as the tide passes.
      const a = Math.min(1, c / 1.2), n = 60, w = (VIEW.W + 2 * MARGIN) / n;
      g.save();
      if (crowd.side === 1) g.filter = 'hue-rotate(165deg)';
      for (let i = 0; i < n; i++) {
        const wave = Math.max(0, Math.sin(t * 5.5 - i * 0.42));
        g.globalAlpha = a * (0.4 + 0.6 * wave);
        g.drawImage(gold, i * w * scale, 0, w * scale, STAND_BOTTOM * scale, i * w - MARGIN, -wave * 5, w, STAND_BOTTOM);
      }
      g.restore();
      for (const s of this.seats) {
        if (!s.flag) continue;
        const tm = TEAMS[crowd.side === 1 ? 1 : 0], fx = s.x + s.k * 0.2, fy = s.y - s.k * 2.1;
        const wv = Math.sin(t * 8 + s.ph) * s.k * 0.3, fw = s.k * 1.5, fh = s.k * 0.8;
        g.strokeStyle = '#d0d4dc';
        g.lineWidth = 1;
        g.beginPath(); g.moveTo(fx, s.y - s.k * 0.6); g.lineTo(fx, fy); g.stroke();
        g.fillStyle = tm.primary;
        g.beginPath();
        g.moveTo(fx, fy);
        g.quadraticCurveTo(fx + fw / 2, fy + wv, fx + fw, fy + wv * 0.4);
        g.lineTo(fx + fw, fy + fh + wv * 0.4);
        g.quadraticCurveTo(fx + fw / 2, fy + fh + wv, fx, fy + fh);
        g.fill();
        g.fillStyle = tm.secondary;
        g.fillRect(fx, fy + fh * 0.4 + wv * 0.5, fw * 0.9, fh * 0.2);
      }
    }
    // Camera flashes: rare during play, a storm after a goal.
    if (this.rng.chance(c > 0 ? 0.9 : 0.03 + crowd.excite * 0.15)) {
      for (let i = c > 0 ? 3 : 1; i > 0; i--) {
        const s = this.seats[this.rng.int(this.seats.length)];
        this.flashes.push({ x: s.x, y: s.y - s.k * 0.9, life: 0.16, r: 5 + this.rng.next() * 9 });
      }
    }
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = '#fff';
    for (const f of this.flashes) {
      const a = f.life / 0.16, r = f.r * a;
      g.globalAlpha = a * 0.35;
      g.beginPath(); g.arc(f.x, f.y, r, 0, TAU); g.fill();
      g.globalAlpha = a;
      g.fillRect(f.x - r, f.y - 0.7, r * 2, 1.4);
      g.fillRect(f.x - 0.7, f.y - r, 1.4, r * 2);
    }
    g.restore();
    this.flashes = this.flashes.filter((f) => (f.life -= dt) > 0);
  }
}

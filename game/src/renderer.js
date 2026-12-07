// Broadcast-camera Canvas renderer: floodlit stadium, striped turf, 3D goals with
// deforming nets, a reactive crowd, readable players and a spinning ball.
import { VIEW, PITCH, CAMERA, TEAMS, BOARDS, GOAL_Y0, GOAL_Y1 } from './config.js';
import { Rng } from './random.js';

const { L, W, goalH: GH, goalD: GD } = PITCH;
const TAU = Math.PI * 2;
const FONT = '"Bahnschrift", "Arial Narrow", "Roboto Condensed", "Segoe UI", Arial, sans-serif';

// ---------------------------------------------------------------- camera
export function project(x, y, z = 0) {
  const d = CAMERA.nearDist + (W - y);
  const k = CAMERA.focal / d;
  return { x: CAMERA.cx + (x - CAMERA.lookX) * k, y: CAMERA.horizon + k * (CAMERA.height - z), k, sq: CAMERA.height / d };
}

// Screen point (logical 1280x800) to the grass plane.
export function unproject(sx, sy) {
  const k = Math.max(4, (sy - CAMERA.horizon) / CAMERA.height);
  const d = CAMERA.focal / k;
  return { x: CAMERA.lookX + (sx - CAMERA.cx) / k, y: W + CAMERA.nearDist - d };
}

function layer(dpr) {
  const c = document.createElement('canvas');
  c.width = Math.round(VIEW.W * dpr);
  c.height = Math.round(VIEW.H * dpr);
  const g = c.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { c, g };
}

function poly(g, pts) {
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  g.closePath();
}

function groundPath(g, pts) {
  poly(g, pts.map(([x, y]) => project(x, y, 0)));
}

function line3(g, a, b) {
  const p = project(a[0], a[1], a[2] || 0), q = project(b[0], b[1], b[2] || 0);
  g.moveTo(p.x, p.y);
  g.lineTo(q.x, q.y);
}

function ellipseOnGround(g, x, y, r) {
  const p = project(x, y, 0);
  g.ellipse(p.x, p.y, r * p.k, r * p.k * p.sq, 0, 0, TAU);
  return p;
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c) => Math.max(0, Math.min(255, Math.round(c + amt * (amt > 0 ? 255 - c : c))));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

const SKIN = ['#8d5524', '#c68642', '#e0ac69', '#f1c27d', '#5a3825', '#ffdbac'];
const HAIR = ['#1a1209', '#3b2412', '#0d0d0d', '#6b4423', '#c9a15b', '#24160c'];

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.rng = new Rng(7);
    this.t = 0;
    this.particles = [];
    this.flashes = [];
    this.shake = 0;
    this.whiteout = 0;
    this.buildCrowd();
    this.resize();
  }

  resize() {
    const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    this.dpr = dpr;
    this.canvas.width = Math.round(VIEW.W * dpr);
    this.canvas.height = Math.round(VIEW.H * dpr);
    this.back = layer(dpr);
    this.pitch = layer(dpr);
    this.over = layer(dpr);
    this.drawBack(this.back.g);
    this.drawPitch(this.pitch.g);
    this.drawOverlay(this.over.g);
  }

  // ---------------------------------------------------------------- static layers
  drawBack(g) {
    const sky = g.createLinearGradient(0, 0, 0, 420);
    sky.addColorStop(0, '#03060f');
    sky.addColorStop(1, '#0a1428');
    g.fillStyle = sky;
    g.fillRect(0, 0, VIEW.W, VIEW.H);

    // Far main stand: stepped rows.
    for (let i = 13; i >= 0; i--) {
      const y0 = -2.8 - i * 0.85, z0 = 0.5 + i * 0.6;
      const y1 = y0 - 0.85, z1 = z0 + 0.6;
      const pts = [project(-26, y0, z0), project(L + 26, y0, z0), project(L + 26, y1, z1), project(-26, y1, z1)];
      g.fillStyle = i % 2 ? '#141c33' : '#18213b';
      poly(g, pts);
      g.fill();
    }
    // Aisles.
    g.strokeStyle = 'rgba(120,140,190,0.18)';
    g.lineWidth = 2;
    g.beginPath();
    for (let x = -20; x <= L + 20; x += 9) line3(g, [x, -2.8, 0.5], [x, -14.7, 8.9]);
    g.stroke();
    // Roof fascia with a strip of lamps.
    const r0 = project(-26, -15.2, 9.6), r1 = project(L + 26, -15.2, 9.6);
    g.fillStyle = '#070b16';
    g.fillRect(0, 0, VIEW.W, Math.max(0, r0.y + 4));
    g.fillStyle = 'rgba(255,244,214,0.9)';
    for (let x = r0.x; x < r1.x; x += 22) g.fillRect(x, r0.y + 1, 9, 2);

    // End stands behind each goal line.
    for (const side of [0, 1]) {
      for (let i = 11; i >= 0; i--) {
        const off = 6.2 + i * 0.85, z0 = 0.5 + i * 0.6;
        const xa = side === 0 ? -off : L + off;
        const xb = side === 0 ? -off - 0.85 : L + off + 0.85;
        const pts = [project(xa, -3, z0), project(xa, W + 6, z0), project(xb, W + 6, z0 + 0.6), project(xb, -3, z0 + 0.6)];
        g.fillStyle = i % 2 ? '#131a30' : '#172039';
        poly(g, pts);
        g.fill();
      }
    }
    // Floodlight masts (poles only; the lamp heads glow in the overlay).
    g.strokeStyle = '#1d2438';
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(92, 80); g.lineTo(118, 230);
    g.moveTo(VIEW.W - 92, 80); g.lineTo(VIEW.W - 118, 230);
    g.stroke();
  }

  drawPitch(g) {
    const rng = new Rng(99);
    // Apron grass and running surround.
    g.fillStyle = '#0f3418';
    groundPath(g, [[-5.6, -1.4], [L + 5.6, -1.4], [L + 5.6, W + 2], [-5.6, W + 2]]);
    g.fill();

    // Mown stripes along the pitch, with a faint cross-cut.
    const bands = 16;
    for (let i = 0; i < bands; i++) {
      const x0 = (i / bands) * L, x1 = ((i + 1) / bands) * L;
      g.fillStyle = i % 2 ? '#2b8a3a' : '#247a33';
      groundPath(g, [[x0, 0], [x1, 0], [x1, W], [x0, W]]);
      g.fill();
    }
    for (let j = 0; j < 6; j++) {
      const y0 = (j / 6) * W, y1 = ((j + 1) / 6) * W;
      g.fillStyle = j % 2 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.05)';
      groundPath(g, [[0, y0], [L, y0], [L, y1], [0, y1]]);
      g.fill();
    }
    // Grass grain.
    const noise = document.createElement('canvas');
    noise.width = noise.height = 128;
    const ng = noise.getContext('2d');
    const img = ng.createImageData(128, 128);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = rng.int(255);
      img.data[i] = v * 0.3; img.data[i + 1] = v; img.data[i + 2] = v * 0.3; img.data[i + 3] = 26;
    }
    ng.putImageData(img, 0, 0);
    g.save();
    groundPath(g, [[-5.6, -1.4], [L + 5.6, -1.4], [L + 5.6, W + 2], [-5.6, W + 2]]);
    g.clip();
    g.fillStyle = g.createPattern(noise, 'repeat');
    g.fillRect(0, 0, VIEW.W, VIEW.H);
    // Floodlight pools.
    g.globalCompositeOperation = 'lighter';
    for (const [x, y, r, a] of [[6, 4, 30, 0.12], [L - 6, 4, 30, 0.12], [6, W - 3, 30, 0.1], [L - 6, W - 3, 30, 0.1], [L / 2, W / 2, 34, 0.08]]) {
      const p = project(x, y, 0);
      const grd = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * p.k);
      grd.addColorStop(0, `rgba(220,255,210,${a})`);
      grd.addColorStop(1, 'rgba(220,255,210,0)');
      g.fillStyle = grd;
      g.fillRect(0, 0, VIEW.W, VIEW.H);
    }
    g.restore();

    // Markings.
    g.strokeStyle = 'rgba(248,252,255,0.92)';
    g.lineCap = 'round';
    const stroke = (pts, closed = false, wd = 2) => {
      g.lineWidth = wd;
      g.beginPath();
      pts.forEach(([x, y], i) => { const p = project(x, y, 0); i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y); });
      if (closed) g.closePath();
      g.stroke();
    };
    const arc = (cx, cy, r, a0, a1, n = 48) => {
      const pts = [];
      for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
      return pts;
    };
    stroke([[0, 0], [L, 0]], false, 1.8);
    stroke([[0, W], [L, W]], false, 2.6);
    stroke([[0, 0], [0, W]], false, 2.2);
    stroke([[L, 0], [L, W]], false, 2.2);
    stroke([[L / 2, 0], [L / 2, W]], false, 2.2);
    stroke(arc(L / 2, W / 2, PITCH.circleR, 0, TAU, 72), true, 2.1);
    for (const side of [0, 1]) {
      const gx = side ? L : 0, s = side ? -1 : 1;
      stroke([[gx, W / 2 - PITCH.boxW / 2], [gx + s * PITCH.boxD, W / 2 - PITCH.boxW / 2], [gx + s * PITCH.boxD, W / 2 + PITCH.boxW / 2], [gx, W / 2 + PITCH.boxW / 2]], false, 2.1);
      stroke([[gx, W / 2 - PITCH.areaW / 2], [gx + s * PITCH.areaD, W / 2 - PITCH.areaW / 2], [gx + s * PITCH.areaD, W / 2 + PITCH.areaW / 2], [gx, W / 2 + PITCH.areaW / 2]], false, 2);
      const spot = project(gx + s * PITCH.spot, W / 2, 0);
      g.fillStyle = '#f8fcff';
      g.beginPath(); g.ellipse(spot.x, spot.y, 2.6, 2, 0, 0, TAU); g.fill();
      const ang = Math.acos(Math.min(1, (PITCH.boxD - PITCH.spot) / 5));
      stroke(side ? arc(gx - PITCH.spot, W / 2, 5, Math.PI - ang, Math.PI + ang, 24) : arc(PITCH.spot, W / 2, 5, -ang, ang, 24), false, 2);
      stroke(arc(gx, 0, PITCH.cornerR, side ? Math.PI / 2 : 0, side ? Math.PI : Math.PI / 2, 10), false, 1.8);
      stroke(arc(gx, W, PITCH.cornerR, side ? Math.PI : -Math.PI / 2, side ? Math.PI * 1.5 : 0, 10), false, 2.2);
    }
    const c = project(L / 2, W / 2, 0);
    g.fillStyle = '#f8fcff';
    g.beginPath(); g.ellipse(c.x, c.y, 3, 2.3, 0, 0, TAU); g.fill();

    // Centre-circle crest mowed into the turf.
    g.save();
    g.globalAlpha = 0.16;
    g.fillStyle = '#d8ffe0';
    g.font = `900 ${Math.round(c.k * 1.6)}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.setTransform(this.dpr, 0, 0, this.dpr * c.sq, this.dpr * c.x, this.dpr * c.y);
    g.fillText('NIGHT CUP', 0, 0);
    g.restore();

    // Goal shadows on the turf (floodlights cast them both ways).
    for (const side of [0, 1]) {
      const gx = side ? L : 0, o = side ? 1 : -1;
      g.fillStyle = 'rgba(0,0,0,0.28)';
      groundPath(g, [[gx, GOAL_Y0], [gx + o * GD, GOAL_Y0], [gx + o * (GD + 0.6), GOAL_Y1 + 0.9], [gx - o * 0.4, GOAL_Y1 + 1.1]]);
      g.fill();
    }

    // LED advertising boards: far and near, axis-aligned on screen.
    this.boards(g, -1.6, 1.25, 7);
    this.boards(g, W + 1.7, 1.2, 9);
    // Below the near boards: dark technical-area strip for the HUD.
    const nb = project(0, W + 1.7, 0);
    const strip = g.createLinearGradient(0, nb.y, 0, VIEW.H);
    strip.addColorStop(0, '#0a0f1c');
    strip.addColorStop(1, '#04070e');
    g.fillStyle = strip;
    g.fillRect(0, nb.y, VIEW.W, VIEW.H - nb.y);
  }

  boards(g, y, h, n) {
    const x0 = -4, x1 = L + 4, seg = (x1 - x0) / n;
    const colors = ['#FF4D2E', '#00D4FF', '#FFD166', '#7CFFB2', '#00D4FF', '#FF4D2E'];
    for (let i = 0; i < n; i++) {
      const a = project(x0 + i * seg, y, h), b = project(x0 + (i + 1) * seg, y, 0);
      const w = b.x - a.x, ht = b.y - a.y;
      const grd = g.createLinearGradient(0, a.y, 0, b.y);
      grd.addColorStop(0, '#0d1426');
      grd.addColorStop(1, '#050811');
      g.fillStyle = grd;
      g.fillRect(a.x, a.y, w - 1, ht);
      const col = colors[i % colors.length];
      g.fillStyle = col;
      g.fillRect(a.x, a.y, w - 1, 2);
      g.save();
      g.shadowColor = col;
      g.shadowBlur = 10;
      g.fillStyle = col;
      g.font = `800 ${Math.round(ht * 0.62)}px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const label = BOARDS[i % BOARDS.length];
      g.fillText(label, a.x + w / 2, a.y + ht * 0.56, w * 0.9);
      g.restore();
    }
  }

  drawOverlay(g) {
    // Volumetric beams from the four corner light banks.
    const beams = [
      { from: [118, 66], to: [[330, 260], [900, 640]] },
      { from: [VIEW.W - 118, 66], to: [[950, 260], [380, 640]] },
      { from: [-80, 900], to: [[260, 230], [820, 330]] },
      { from: [VIEW.W + 80, 900], to: [[1020, 230], [460, 330]] },
    ];
    g.globalCompositeOperation = 'lighter';
    for (const b of beams) {
      const [sx, sy] = b.from;
      const mx = (b.to[0][0] + b.to[1][0]) / 2, my = (b.to[0][1] + b.to[1][1]) / 2;
      const grd = g.createLinearGradient(sx, sy, mx, my);
      grd.addColorStop(0, 'rgba(210,230,255,0.16)');
      grd.addColorStop(0.5, 'rgba(210,230,255,0.05)');
      grd.addColorStop(1, 'rgba(210,230,255,0)');
      g.fillStyle = grd;
      g.beginPath();
      g.moveTo(sx, sy);
      g.lineTo(b.to[0][0], b.to[0][1]);
      g.lineTo(b.to[1][0], b.to[1][1]);
      g.closePath();
      g.fill();
    }
    // Lamp heads.
    for (const cx of [118, VIEW.W - 118]) {
      const halo = g.createRadialGradient(cx, 60, 0, cx, 60, 140);
      halo.addColorStop(0, 'rgba(235,245,255,0.55)');
      halo.addColorStop(0.25, 'rgba(200,225,255,0.16)');
      halo.addColorStop(1, 'rgba(200,225,255,0)');
      g.fillStyle = halo;
      g.fillRect(cx - 140, 0, 280, 220);
    }
    g.globalCompositeOperation = 'source-over';
    for (const cx of [118, VIEW.W - 118]) {
      g.fillStyle = '#1a2032';
      g.fillRect(cx - 44, 36, 88, 50);
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 5; c++) {
          const lx = cx - 36 + c * 18, ly = 43 + r * 15;
          const lg = g.createRadialGradient(lx + 6, ly + 5, 0, lx + 6, ly + 5, 9);
          lg.addColorStop(0, '#ffffff');
          lg.addColorStop(0.5, '#e8f3ff');
          lg.addColorStop(1, 'rgba(160,200,255,0.2)');
          g.fillStyle = lg;
          g.fillRect(lx, ly, 13, 11);
        }
      }
    }
    // Vignette.
    const v = g.createRadialGradient(VIEW.W / 2, VIEW.H * 0.52, VIEW.H * 0.35, VIEW.W / 2, VIEW.H * 0.52, VIEW.W * 0.75);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(0,0,8,0.5)');
    g.fillStyle = v;
    g.fillRect(0, 0, VIEW.W, VIEW.H);
  }

  // ---------------------------------------------------------------- crowd
  buildCrowd() {
    const rng = new Rng(2026);
    const rows = [];
    const person = (x, y, z, team) => {
      const p = project(x, y, z);
      const fans = TEAMS[team].fans;
      return {
        sx: p.x, sy: p.y, k: p.k, team,
        color: fans[rng.int(fans.length)],
        skin: SKIN[rng.int(SKIN.length)],
        phase: rng.range(0, TAU),
        rate: rng.range(5, 9),
        flag: rng.chance(0.05),
      };
    };
    for (let i = 13; i >= 0; i--) {
      const y = -3.1 - i * 0.85, z = 0.75 + i * 0.6;
      const row = [];
      for (let x = -24; x <= L + 24; x += rng.range(0.55, 0.75)) {
        if (rng.chance(0.07)) continue;
        const team = x < L / 2 ? (rng.chance(0.85) ? 0 : 1) : rng.chance(0.85) ? 1 : 0;
        row.push(person(x, y, z, team));
      }
      rows.push(row);
    }
    for (const side of [0, 1]) {
      for (let i = 11; i >= 0; i--) {
        const off = 6.5 + i * 0.85, z = 0.75 + i * 0.6;
        const row = [];
        for (let y = -2.5; y <= W + 5; y += rng.range(0.55, 0.75)) {
          if (rng.chance(0.08)) continue;
          row.push(person(side === 0 ? -off : L + off, y, z, side === 0 ? (rng.chance(0.9) ? 0 : 1) : rng.chance(0.9) ? 1 : 0));
        }
        rows.push(row);
      }
    }
    this.crowd = rows;
  }

  drawCrowd(g, crowd) {
    const t = this.t;
    const celebrating = crowd.celebrate > 0;
    const excite = crowd.excite;
    for (const row of this.crowd) {
      const byColor = new Map();
      const heads = new Map();
      const flags = [];
      for (const s of row) {
        const mine = celebrating && s.team === crowd.side;
        const amp = mine ? 0.55 : 0.04 + excite * 0.08;
        const bob = mine ? Math.abs(Math.sin(t * s.rate + s.phase)) * amp * s.k : Math.sin(t * s.rate * 0.4 + s.phase) * amp * s.k;
        const bw = s.k * 0.46, bh = s.k * 0.62;
        const x = s.sx - bw / 2, y = s.sy - bh - bob;
        if (!byColor.has(s.color)) byColor.set(s.color, []);
        const list = byColor.get(s.color);
        list.push(x, y, bw, bh);
        if (mine || (excite > 0.7 && s.phase < 1.2)) {
          const arm = s.k * 0.42;
          list.push(x - s.k * 0.06, y - arm, s.k * 0.11, arm, x + bw - s.k * 0.05, y - arm, s.k * 0.11, arm);
        }
        if (!heads.has(s.skin)) heads.set(s.skin, []);
        const hs = s.k * 0.3;
        heads.get(s.skin).push(s.sx - hs / 2, y - hs * 1.05, hs, hs);
        if (s.flag && (mine || excite > 0.6)) flags.push([s, y]);
      }
      for (const [col, a] of byColor) {
        g.fillStyle = col;
        g.beginPath();
        for (let i = 0; i < a.length; i += 4) g.rect(a[i], a[i + 1], a[i + 2], a[i + 3]);
        g.fill();
      }
      for (const [col, a] of heads) {
        g.fillStyle = col;
        g.beginPath();
        for (let i = 0; i < a.length; i += 4) g.rect(a[i], a[i + 1], a[i + 2], a[i + 3]);
        g.fill();
      }
      for (const [s, y] of flags) {
        const fx = s.sx + s.k * 0.2, fy = y - s.k * 1.5;
        const wave = Math.sin(t * 7 + s.phase) * s.k * 0.25;
        g.strokeStyle = '#d8d8d8';
        g.lineWidth = 1;
        g.beginPath(); g.moveTo(fx, y); g.lineTo(fx, fy); g.stroke();
        const tm = TEAMS[s.team];
        g.fillStyle = tm.primary;
        g.beginPath();
        g.moveTo(fx, fy);
        g.quadraticCurveTo(fx + s.k * 0.6, fy + wave, fx + s.k * 1.2, fy + wave * 0.4);
        g.lineTo(fx + s.k * 1.2, fy + s.k * 0.7 + wave * 0.4);
        g.quadraticCurveTo(fx + s.k * 0.6, fy + s.k * 0.7 + wave, fx, fy + s.k * 0.7);
        g.fill();
        g.fillStyle = tm.secondary;
        g.fillRect(fx, fy + s.k * 0.28 + wave * 0.5, s.k * 1.1, s.k * 0.14);
      }
    }
    // Camera flashes.
    const rate = celebrating ? 0.9 : 0.05 + excite * 0.25;
    if (this.rng.chance(rate)) {
      const row = this.crowd[this.rng.int(this.crowd.length)];
      const s = row[this.rng.int(row.length)];
      if (s) this.flashes.push({ x: s.sx, y: s.sy - s.k, life: 0.14, size: 6 + this.rng.next() * 10 });
    }
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (const f of this.flashes) {
      const a = Math.max(0, f.life / 0.14);
      const grd = g.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.size);
      grd.addColorStop(0, `rgba(255,255,255,${a})`);
      grd.addColorStop(1, 'rgba(200,220,255,0)');
      g.fillStyle = grd;
      g.fillRect(f.x - f.size, f.y - f.size, f.size * 2, f.size * 2);
    }
    g.restore();
  }

  // ---------------------------------------------------------------- goals
  drawNet(g, match, goal, part) {
    const net = match.nets[goal];
    const gx = goal === 0 ? 0 : L;
    const o = goal === 0 ? -1 : 1;
    g.lineWidth = 0.9;
    g.strokeStyle = 'rgba(236,242,255,0.5)';
    if (part === 'back') {
      // Back panel tint.
      g.fillStyle = 'rgba(10,16,30,0.22)';
      poly(g, [project(gx + o * GD, GOAL_Y0, 0), project(gx + o * GD, GOAL_Y1, 0), project(gx + o * GD, GOAL_Y1, GH), project(gx + o * GD, GOAL_Y0, GH)]);
      g.fill();
      g.beginPath();
      for (let j = 0; j < net.rows; j++) {
        for (let i = 0; i < net.cols; i++) {
          const v = project(...Object.values(net.vertex(i, j)));
          if (i === 0) g.moveTo(v.x, v.y); else g.lineTo(v.x, v.y);
        }
      }
      for (let i = 0; i < net.cols; i++) {
        for (let j = 0; j < net.rows; j++) {
          const v = project(...Object.values(net.vertex(i, j)));
          if (j === 0) g.moveTo(v.x, v.y); else g.lineTo(v.x, v.y);
        }
      }
      // Far side panel and roof.
      for (let j = 0; j < net.rows; j++) {
        const v = net.vertex(0, j);
        line3(g, [gx, GOAL_Y0, v.z], [v.x, v.y, v.z]);
      }
      for (let i = 0; i < net.cols; i++) {
        const v = net.vertex(i, net.rows - 1);
        line3(g, [gx, v.y, GH], [v.x, v.y, v.z]);
      }
      for (let f = 0.25; f < 1; f += 0.25) {
        const top = net.vertex(0, net.rows - 1);
        line3(g, [gx + (top.x - gx) * f, GOAL_Y0, 0], [gx + (top.x - gx) * f, GOAL_Y0, GH]);
        line3(g, [gx + (top.x - gx) * f, GOAL_Y0, GH], [gx + (top.x - gx) * f, GOAL_Y1, GH]);
      }
      g.stroke();
      return;
    }
    // Near side panel and the white frame.
    g.beginPath();
    for (let j = 0; j < net.rows; j++) {
      const v = net.vertex(net.cols - 1, j);
      line3(g, [gx, GOAL_Y1, v.z], [v.x, v.y, v.z]);
    }
    for (let f = 0.25; f <= 1; f += 0.25) line3(g, [gx + o * GD * f, GOAL_Y1, 0], [gx + o * GD * f, GOAL_Y1, GH]);
    g.stroke();
    g.strokeStyle = 'rgba(200,210,225,0.85)';
    g.lineWidth = 1.6;
    g.beginPath();
    line3(g, [gx + o * GD, GOAL_Y0, 0], [gx + o * GD, GOAL_Y0, GH]);
    line3(g, [gx + o * GD, GOAL_Y1, 0], [gx + o * GD, GOAL_Y1, GH]);
    line3(g, [gx, GOAL_Y0, 0], [gx + o * GD, GOAL_Y0, 0]);
    line3(g, [gx, GOAL_Y1, 0], [gx + o * GD, GOAL_Y1, 0]);
    g.stroke();
    const a = project(gx, GOAL_Y0, 0), b = project(gx, GOAL_Y1, 0), c = project(gx, GOAL_Y1, GH), d = project(gx, GOAL_Y0, GH);
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(0,0,0,0.35)';
    g.lineWidth = 5;
    g.beginPath(); g.moveTo(a.x + 2, a.y); g.lineTo(d.x + 2, d.y); g.lineTo(c.x + 2, c.y); g.lineTo(b.x + 2, b.y); g.stroke();
    g.strokeStyle = '#f4f7ff';
    g.lineWidth = 3.6;
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(d.x, d.y); g.lineTo(c.x, c.y); g.lineTo(b.x, b.y); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.55)';
    g.lineWidth = 1;
    g.beginPath(); g.moveTo(a.x - 1, a.y); g.lineTo(d.x - 1, d.y - 1); g.lineTo(c.x - 1, c.y - 1); g.stroke();
  }

  drawCornerFlags(g) {
    for (const [x, y] of [[0, 0], [L, 0], [0, W], [L, W]]) {
      const b = project(x, y, 0), t = project(x, y, 1.6);
      g.strokeStyle = '#f2f2f2';
      g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(t.x, t.y); g.stroke();
      const w = Math.sin(this.t * 6 + x) * 2;
      g.fillStyle = x < 1 ? '#FF4D2E' : '#00D4FF';
      g.beginPath();
      g.moveTo(t.x, t.y);
      g.lineTo(t.x + 0.7 * t.k * (x < 1 ? 1 : -1), t.y + 3 + w);
      g.lineTo(t.x, t.y + 0.45 * t.k);
      g.fill();
    }
  }

  // ---------------------------------------------------------------- overlays on the grass
  drawShadows(g, match) {
    // Four faint floodlight shadows per player plus a contact shadow.
    const dirs = [[0.9, -0.5], [-0.9, -0.5], [0.8, 0.6], [-0.8, 0.6]];
    g.fillStyle = 'rgba(0,10,0,0.13)';
    g.beginPath();
    for (const p of match.players) {
      const s = project(p.x, p.y, 0);
      for (const [dx, dy] of dirs) {
        const len = s.k * 1.2;
        const cx = s.x + dx * len * 0.55, cy = s.y + dy * len * 0.55 * s.sq;
        const rot = Math.atan2(dy * s.sq, dx);
        g.moveTo(cx + Math.cos(rot) * len * 0.6, cy + Math.sin(rot) * len * 0.6);
        g.ellipse(cx, cy, len * 0.6, s.k * 0.22, rot, 0, TAU);
      }
    }
    g.fill();
    g.fillStyle = 'rgba(0,0,0,0.42)';
    g.beginPath();
    for (const p of match.players) {
      const s = project(p.x, p.y, 0);
      g.moveTo(s.x + s.k * 0.45, s.y);
      g.ellipse(s.x, s.y, s.k * 0.45, s.k * 0.45 * s.sq, 0, 0, TAU);
    }
    g.fill();
  }

  drawRings(g, match) {
    for (const p of match.players) {
      const team = TEAMS[p.team];
      const s = project(p.x, p.y, 0);
      const rx = s.k * 0.82, ry = rx * s.sq;
      if (p.human) {
        const pulse = 0.5 + 0.5 * Math.sin(this.t * 6);
        g.save();
        g.shadowColor = team.secondary;
        g.shadowBlur = 12;
        g.strokeStyle = `rgba(255,230,150,${0.75 + pulse * 0.25})`;
        g.lineWidth = 2.4;
        g.beginPath(); g.ellipse(s.x, s.y, rx * 1.18, ry * 1.18, 0, 0, TAU); g.stroke();
        g.restore();
      }
      // Stamina ring (green -> amber -> red).
      g.lineWidth = p.human ? 3.2 : 2.4;
      g.strokeStyle = 'rgba(0,0,0,0.45)';
      g.beginPath(); g.ellipse(s.x, s.y, rx, ry, 0, 0, TAU); g.stroke();
      const st = Math.max(0.02, p.stamina);
      g.strokeStyle = st > 0.6 ? '#46F28A' : st > 0.32 ? '#FFC94A' : '#FF4B4B';
      g.beginPath(); g.ellipse(s.x, s.y, rx, ry, 0, -Math.PI / 2, -Math.PI / 2 + TAU * st); g.stroke();
      // Team tick mark on the facing side.
      g.fillStyle = p.isGK ? team.keeper : team.primary;
      const fx = Math.cos(p.face), fy = Math.sin(p.face);
      g.beginPath();
      g.moveTo(s.x + fx * rx * 1.45, s.y + fy * ry * 1.45);
      g.lineTo(s.x + fx * rx * 1.05 - fy * rx * 0.3, s.y + fy * ry * 1.05 + fx * ry * 0.3);
      g.lineTo(s.x + fx * rx * 1.05 + fy * rx * 0.3, s.y + fy * ry * 1.05 - fx * ry * 0.3);
      g.fill();
      // Shot power arc.
      if (p.charge > 0) {
        g.save();
        g.shadowColor = '#FF8A3D';
        g.shadowBlur = 14;
        g.lineWidth = 5;
        g.strokeStyle = p.charge > 0.86 ? '#FFFFFF' : '#FF8A3D';
        g.beginPath(); g.ellipse(s.x, s.y, rx * 1.55, ry * 1.55, 0, -Math.PI / 2, -Math.PI / 2 + TAU * p.charge); g.stroke();
        g.restore();
      }
    }
  }

  dashedGround(g, a, b, color, width, lift = 0) {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.setLineDash([8, 6]);
    g.lineDashOffset = -this.t * 30;
    g.beginPath();
    const n = 18;
    for (let i = 0; i <= n; i++) {
      const f = i / n;
      const z = lift * 4 * f * (1 - f);
      const p = project(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, z);
      i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y);
    }
    g.stroke();
    g.setLineDash([]);
  }

  arrowHead(g, a, b, color, size) {
    const p = project(b.x, b.y, 0), q = project(a.x + (b.x - a.x) * 0.9, a.y + (b.y - a.y) * 0.9, 0);
    const ang = Math.atan2(p.y - q.y, p.x - q.x);
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(p.x + Math.cos(ang) * size, p.y + Math.sin(ang) * size);
    g.lineTo(p.x + Math.cos(ang + 2.5) * size, p.y + Math.sin(ang + 2.5) * size);
    g.lineTo(p.x + Math.cos(ang - 2.5) * size, p.y + Math.sin(ang - 2.5) * size);
    g.fill();
  }

  drawTactical(g, match) {
    const owner = match.ball.owner;
    // Off-ball runs.
    for (const p of match.players) {
      if (!p.runTarget || p.hasBall) continue;
      const d = Math.hypot(p.runTarget.x - p.x, p.runTarget.y - p.y);
      if (d < 2.5) continue;
      const col = p.team === 0 ? 'rgba(255,209,102,0.85)' : 'rgba(127,232,255,0.85)';
      this.dashedGround(g, p, p.runTarget, col, 2.4);
      this.arrowHead(g, p, p.runTarget, col, 9);
    }
    // Pressing: pinch rings round the carrier (or the pass receiver) and lines from each presser.
    const victim = owner || (match.guide && match.guide.mate);
    if (victim) {
      const owner = victim;
      const pressers = match.teams[1 - owner.team].players.filter((p) => p.pressing && Math.hypot(p.x - owner.x, p.y - owner.y) < 9);
      if (pressers.length) {
        const team = TEAMS[pressers[0].team];
        const pinch = pressers.length > 1;
        const pulse = 0.5 + 0.5 * Math.sin(this.t * 8);
        const s = project(owner.x, owner.y, 0);
        g.save();
        g.shadowColor = team.primary;
        g.shadowBlur = 10;
        g.strokeStyle = pinch ? `rgba(255,80,60,${0.7 + pulse * 0.3})` : team.primary;
        g.lineWidth = pinch ? 3 : 2.2;
        g.setLineDash([10, 6]);
        g.lineDashOffset = this.t * 20;
        for (const r of pinch ? [1.6, 2.2] : [1.7]) {
          g.beginPath(); g.ellipse(s.x, s.y, r * s.k, r * s.k * s.sq, 0, 0, TAU); g.stroke();
        }
        g.setLineDash([]);
        g.lineWidth = 2;
        g.strokeStyle = pinch ? 'rgba(255,120,90,0.85)' : team.primary;
        g.beginPath();
        for (const p of pressers) {
          const q = project(p.x, p.y, 0);
          g.moveTo(q.x, q.y);
          g.lineTo(s.x, s.y);
        }
        g.stroke();
        g.restore();
      }
    }
    // Human pass preview.
    const pv = match.preview;
    if (pv && match.control && match.control.hasBall) {
      const c = match.control;
      this.dashedGround(g, c, pv, pv.through ? 'rgba(124,255,178,0.95)' : 'rgba(255,209,102,0.95)', 2.6);
      const s = project(pv.x, pv.y, 0);
      g.strokeStyle = pv.through ? '#7CFFB2' : '#FFD166';
      g.lineWidth = 2;
      g.beginPath(); g.ellipse(s.x, s.y, s.k * 0.7, s.k * 0.7 * s.sq, 0, 0, TAU); g.stroke();
    }
    // Pass in flight.
    const gd = match.guide;
    if (gd) {
      const col = gd.team === 0 ? 'rgba(255,209,102,0.95)' : 'rgba(127,232,255,0.95)';
      this.dashedGround(g, gd.from, gd.to, col, 2.6, gd.lofted ? 3 : 0);
      this.arrowHead(g, gd.from, gd.to, col, 10);
      const s = project(gd.to.x, gd.to.y, 0);
      const pr = 0.6 + 0.25 * Math.sin(this.t * 10);
      g.strokeStyle = col;
      g.lineWidth = 2.2;
      g.beginPath(); g.ellipse(s.x, s.y, s.k * pr * 1.4, s.k * pr * 1.4 * s.sq, 0, 0, TAU); g.stroke();
    }
  }

  // ---------------------------------------------------------------- players
  drawPlayer(g, p, match) {
    const team = TEAMS[p.team];
    const s = project(p.x, p.y, 0);
    const k = s.k;
    const h = k * 2.3;
    const shirt = p.isGK ? team.keeper : team.primary;
    const trim = p.isGK ? team.keeperTrim : team.secondary;
    const sp = Math.hypot(p.vx, p.vy);
    const swing = Math.sin(p.anim * 2.3) * Math.min(1, sp / 3);
    const fx = Math.cos(p.face), fy = Math.sin(p.face);
    const back = fy < -0.2;
    g.save();
    g.translate(s.x, s.y);
    if (p.dive) {
      const a = Math.min(1, p.dive.t / 0.25) * 1.25 * (p.dive.dir > 0 ? 1 : -1) * (fx >= 0 ? 1 : -1);
      g.translate(0, -h * 0.15);
      g.rotate(a);
    }
    const hipY = -h * 0.42, shoulderY = -h * 0.76;
    const tw = k * 0.72;
    // Legs.
    g.lineCap = 'round';
    for (const side of [-1, 1]) {
      const st = swing * side;
      const footX = side * k * 0.14 + st * fx * k * 0.42;
      const footY = st * fy * k * 0.16;
      g.strokeStyle = shade(trim, p.team === 0 ? -0.2 : 0);
      g.lineWidth = k * 0.2;
      g.beginPath(); g.moveTo(side * k * 0.15, hipY); g.lineTo(footX, footY - k * 0.05); g.stroke();
      g.strokeStyle = '#0b0b0f';
      g.lineWidth = k * 0.22;
      g.beginPath(); g.moveTo(footX, footY - k * 0.06); g.lineTo(footX + fx * k * 0.12, footY); g.stroke();
    }
    // Shorts.
    g.fillStyle = p.isGK ? '#14161c' : team.shorts;
    g.beginPath();
    g.roundRect(-tw * 0.46, hipY - h * 0.09, tw * 0.92, h * 0.13, k * 0.06);
    g.fill();
    // Arms.
    const celebrate = p.celebrate > 0 || (match.state === 'fulltime' && match.summary && match.summary.winner === p.team);
    for (const side of [-1, 1]) {
      const st = -swing * side;
      g.strokeStyle = shirt;
      g.lineWidth = k * 0.17;
      g.beginPath();
      g.moveTo(side * tw * 0.48, shoulderY + k * 0.08);
      if (celebrate) g.lineTo(side * tw * 0.75, shoulderY - h * 0.32 - Math.abs(Math.sin(this.t * 9)) * k * 0.2);
      else g.lineTo(side * tw * 0.62 + st * fx * k * 0.3, shoulderY + h * 0.25 + st * fy * k * 0.1);
      g.stroke();
    }
    // Torso with floodlit shading.
    const grd = g.createLinearGradient(-tw / 2, shoulderY, tw / 2, hipY);
    grd.addColorStop(0, shade(shirt, 0.28));
    grd.addColorStop(0.55, shirt);
    grd.addColorStop(1, shade(shirt, -0.35));
    g.fillStyle = grd;
    g.beginPath();
    g.roundRect(-tw / 2, shoulderY, tw, hipY - shoulderY - h * 0.06, [k * 0.2, k * 0.2, k * 0.08, k * 0.08]);
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.55)';
    g.lineWidth = 1;
    g.stroke();
    // Kit detail: SOL diagonal sun-sash, GLA chest band.
    g.save();
    g.clip();
    g.fillStyle = trim;
    if (p.isGK) g.fillRect(-tw / 2, shoulderY + h * 0.03, tw, k * 0.08);
    else if (p.team === 0) { g.beginPath(); g.moveTo(-tw / 2, shoulderY + k * 0.05); g.lineTo(-tw / 2 + k * 0.2, shoulderY); g.lineTo(tw / 2, hipY - h * 0.12); g.lineTo(tw / 2 - k * 0.2, hipY - h * 0.06); g.fill(); }
    else g.fillRect(-tw / 2, shoulderY + h * 0.03, tw, k * 0.13);
    g.restore();
    // Number.
    const num = String(p.num);
    g.font = `900 ${Math.round(k * (back ? 0.62 : 0.46))}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 2.4;
    g.strokeStyle = p.team === 0 ? 'rgba(60,8,0,0.9)' : 'rgba(0,20,40,0.9)';
    const ny = (shoulderY + hipY) / 2 - h * 0.01;
    g.strokeText(num, 0, ny);
    g.fillStyle = p.team === 0 && !p.isGK ? '#FFF6DA' : p.team === 1 && !p.isGK ? '#FFFFFF' : '#FFFFFF';
    g.fillText(num, 0, ny);
    // Head.
    const headY = shoulderY - k * 0.24;
    const skin = SKIN[(p.num * 3 + p.team) % SKIN.length];
    g.fillStyle = skin;
    g.beginPath(); g.arc(fx * k * 0.04, headY, k * 0.2, 0, TAU); g.fill();
    g.fillStyle = HAIR[(p.num + p.team * 2) % HAIR.length];
    g.beginPath();
    if (back) g.arc(0, headY, k * 0.205, 0, TAU);
    else g.arc(-fx * k * 0.04, headY - k * 0.03, k * 0.2, Math.PI * 1.05, Math.PI * 1.95);
    g.fill();
    g.restore();

    // Selection chevron and name tag.
    if (p.human || p.hasBall) {
      const top = s.y - h - k * 0.35;
      const col = p.team === 0 ? '#FFD166' : '#7FE8FF';
      if (p.human) {
        const bob = Math.sin(this.t * 6) * 2;
        g.fillStyle = col;
        g.beginPath();
        g.moveTo(s.x - 7, top - 10 + bob); g.lineTo(s.x + 7, top - 10 + bob); g.lineTo(s.x, top - 1 + bob);
        g.fill();
      }
      const label = `${p.num} ${p.name.split(' ')[1].toUpperCase()}`;
      g.font = `800 12px ${FONT}`;
      const w = g.measureText(label).width + 12;
      const ty = top - (p.human ? 28 : 18);
      g.fillStyle = 'rgba(5,9,20,0.82)';
      g.beginPath(); g.roundRect(s.x - w / 2, ty, w, 16, 3); g.fill();
      g.fillStyle = p.team === 0 ? '#FF4D2E' : '#00D4FF';
      g.fillRect(s.x - w / 2, ty, 3, 16);
      g.fillStyle = '#ffffff';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(label, s.x + 1.5, ty + 8.5);
    }
  }

  // ---------------------------------------------------------------- ball
  drawBallShadow(g, b) {
    const s = project(b.x, b.y, 0);
    const lift = Math.min(1, b.z / 9);
    g.fillStyle = `rgba(0,0,0,${0.55 - lift * 0.35})`;
    g.beginPath();
    g.ellipse(s.x + b.z * 1.2, s.y + b.z * 0.4, s.k * 0.32 * (1 + lift * 0.6), s.k * 0.32 * s.sq * (1 + lift * 0.6), 0, 0, TAU);
    g.fill();
  }

  drawBall(g, b) {
    const p = project(b.x, b.y, b.z);
    const r = p.k * 0.34 * (1 + Math.min(b.z, 12) * 0.03);
    // Speed trail.
    if (b.trail.length > 2) {
      const pts = b.trail.map((q) => project(q.x, q.y, q.z));
      pts.push(p);
      const hot = b.lastTouch && b.lastTouch.team === 1 ? '127,232,255' : '255,190,90';
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.lineCap = 'round';
      for (let i = 1; i < pts.length; i++) {
        const f = i / pts.length;
        g.strokeStyle = `rgba(${hot},${f * 0.55})`;
        g.lineWidth = r * 2 * f;
        g.beginPath(); g.moveTo(pts[i - 1].x, pts[i - 1].y); g.lineTo(pts[i].x, pts[i].y); g.stroke();
        g.strokeStyle = `rgba(255,255,255,${f * 0.5})`;
        g.lineWidth = r * 0.7 * f;
        g.stroke();
      }
      g.restore();
    }
    // Halo for readability.
    const halo = g.createRadialGradient(p.x, p.y, r * 0.8, p.x, p.y, r * 2.6);
    halo.addColorStop(0, 'rgba(255,255,255,0.35)');
    halo.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = halo;
    g.beginPath(); g.arc(p.x, p.y, r * 2.6, 0, TAU); g.fill();
    // Body.
    const body = g.createRadialGradient(p.x - r * 0.35, p.y - r * 0.4, r * 0.1, p.x, p.y, r);
    body.addColorStop(0, '#ffffff');
    body.addColorStop(0.7, '#e9edf4');
    body.addColorStop(1, '#9aa3b5');
    g.fillStyle = body;
    g.beginPath(); g.arc(p.x, p.y, r, 0, TAU); g.fill();
    // Rotating panel pattern.
    g.save();
    g.beginPath(); g.arc(p.x, p.y, r, 0, TAU); g.clip();
    const hx = Math.cos(b.heading), hy = Math.sin(b.heading) * 0.6;
    g.fillStyle = '#141824';
    for (let i = 0; i < 5; i++) {
      const u = b.roll + i * 1.26;
      const depth = Math.cos(u);
      if (depth < -0.1) continue;
      const along = Math.sin(u) * r * 0.75;
      const lat = (i - 2) * r * 0.32 * (i % 2 ? 1 : -0.6);
      const cx = p.x + hx * along - hy * lat, cy = p.y + hy * along + hx * lat * 0.6;
      const sz = r * 0.3 * (0.45 + 0.55 * depth);
      g.beginPath();
      for (let v = 0; v < 5; v++) {
        const a = (v / 5) * TAU + u;
        g.lineTo(cx + Math.cos(a) * sz, cy + Math.sin(a) * sz);
      }
      g.fill();
    }
    g.restore();
    g.strokeStyle = 'rgba(10,12,20,0.8)';
    g.lineWidth = 1;
    g.beginPath(); g.arc(p.x, p.y, r, 0, TAU); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.9)';
    g.beginPath(); g.arc(p.x - r * 0.35, p.y - r * 0.4, r * 0.22, 0, TAU); g.fill();
  }

  // ---------------------------------------------------------------- effects
  onEvent(ev) {
    const rng = this.rng;
    if (ev.type === 'post') {
      const p = project(ev.x, ev.y, ev.z);
      for (let i = 0; i < 26; i++) {
        const a = rng.range(0, TAU), v = rng.range(80, 320);
        this.particles.push({ kind: 'spark', x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: rng.range(0.25, 0.6), max: 0.6, color: rng.chance(0.5) ? '#FFE9A8' : '#FFFFFF' });
      }
      this.shake = 5;
    } else if (ev.type === 'net') {
      const p = project(ev.x, ev.y, ev.z);
      for (let i = 0; i < 12; i++) {
        const a = rng.range(0, TAU), v = rng.range(30, 110);
        this.particles.push({ kind: 'dust', x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5, max: 0.5, color: '#EAF4FF' });
      }
    } else if (ev.type === 'goal') {
      this.celebrate(ev.team, 1);
      this.whiteout = 0.55;
      this.shake = 9;
    } else if (ev.type === 'fulltime') {
      this.celebrate(ev.summary.winner < 0 ? 0 : ev.summary.winner, 0.7);
    } else if (ev.type === 'shot' && ev.power > 0.75) {
      this.shake = 3;
    } else if (ev.type === 'tackle') {
      const p = project(ev.x, ev.y, 0.2);
      for (let i = 0; i < 10; i++) {
        const a = rng.range(Math.PI, TAU), v = rng.range(30, 90);
        this.particles.push({ kind: 'dust', x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.45, max: 0.45, color: '#7DC46A' });
      }
    }
  }

  celebrate(team, amount) {
    const rng = this.rng;
    const cols = [TEAMS[team].primary, TEAMS[team].secondary, '#FFFFFF', TEAMS[team].fans[2]];
    for (let i = 0; i < 260 * amount; i++) {
      this.particles.push({
        kind: 'confetti', x: rng.range(0, VIEW.W), y: rng.range(-260, 120), vx: rng.range(-30, 30), vy: rng.range(40, 120),
        rot: rng.range(0, TAU), vr: rng.range(-8, 8), w: rng.range(4, 8), h: rng.range(2, 4), life: rng.range(2.5, 4.5), max: 4.5, color: rng.pick(cols),
      });
    }
    for (let i = 0; i < 8 * amount; i++) this.rocket(rng.range(160, VIEW.W - 160), i < 3 ? 0 : rng.range(0.3, 1.8), cols);
  }

  rocket(x, delay, cols) {
    const rng = this.rng;
    this.particles.push({ kind: 'rocket', x, y: 200, vx: rng.range(-20, 20), vy: -rng.range(260, 340), life: 0.55 + delay, delay, max: 0.55, color: rng.pick(cols), cols });
  }

  burst(x, y, cols) {
    const rng = this.rng;
    const col = rng.pick(cols);
    for (let i = 0; i < 46; i++) {
      const a = (i / 46) * TAU, v = rng.range(90, 170);
      this.particles.push({ kind: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rng.range(0.7, 1.3), max: 1.3, color: col, drag: true });
    }
  }

  stepParticles(dt) {
    const keep = [];
    for (const q of this.particles) {
      if (q.kind === 'rocket' && q.delay > 0) { q.delay -= dt; q.life -= dt; keep.push(q); continue; }
      q.life -= dt;
      if (q.kind === 'rocket' && q.life <= 0) { this.burst(q.x, q.y, q.cols); continue; }
      if (q.life <= 0) continue;
      if (q.kind === 'confetti') {
        q.x += (q.vx + Math.sin(this.t * 3 + q.rot) * 30) * dt;
        q.y += q.vy * dt;
        q.rot += q.vr * dt;
      } else {
        if (q.drag) { q.vx *= 1 - dt * 1.5; q.vy *= 1 - dt * 1.5; }
        q.vy += (q.kind === 'spark' ? 260 : q.kind === 'rocket' ? 120 : 30) * dt;
        q.x += q.vx * dt;
        q.y += q.vy * dt;
      }
      keep.push(q);
    }
    this.particles = keep;
    this.flashes = this.flashes.filter((f) => (f.life -= dt) > 0);
  }

  drawParticles(g) {
    g.save();
    for (const q of this.particles) {
      const a = Math.max(0, Math.min(1, q.life / (q.max * 0.5)));
      if (q.kind === 'confetti') {
        g.globalCompositeOperation = 'source-over';
        g.globalAlpha = Math.min(1, a);
        g.fillStyle = q.color;
        g.save();
        g.translate(q.x, q.y);
        g.rotate(q.rot);
        g.scale(1, Math.abs(Math.cos(q.rot * 1.7)) + 0.2);
        g.fillRect(-q.w / 2, -q.h / 2, q.w, q.h);
        g.restore();
      } else if (q.kind === 'rocket') {
        if (q.delay > 0) continue;
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = 1;
        g.strokeStyle = q.color;
        g.lineWidth = 2;
        g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(q.x - q.vx * 0.05, q.y - q.vy * 0.05); g.stroke();
      } else {
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = a;
        g.strokeStyle = q.color;
        g.lineWidth = q.kind === 'dust' ? 3 : 2;
        g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(q.x - q.vx * 0.03, q.y - q.vy * 0.03); g.stroke();
      }
    }
    g.restore();
  }

  // ---------------------------------------------------------------- frame
  draw(match, dt) {
    this.t += dt;
    this.stepParticles(dt);
    const g = this.ctx;
    const dpr = this.dpr;
    this.shake = Math.max(0, this.shake - dt * 22);
    const sx = this.shake ? (this.rng.next() - 0.5) * this.shake : 0;
    const sy = this.shake ? (this.rng.next() - 0.5) * this.shake : 0;
    g.setTransform(dpr, 0, 0, dpr, sx * dpr, sy * dpr);
    g.drawImage(this.back.c, 0, 0, VIEW.W, VIEW.H);
    this.drawCrowd(g, match.crowd);
    g.drawImage(this.pitch.c, 0, 0, VIEW.W, VIEW.H);
    this.drawCornerFlags(g);

    const ball = match.ball;
    for (const goal of [0, 1]) {
      this.drawNet(g, match, goal, 'back');
      if (ball.inGoal !== goal) this.drawNet(g, match, goal, 'front');
    }
    this.drawShadows(g, match);
    this.drawBallShadow(g, ball);
    this.drawTactical(g, match);
    this.drawRings(g, match);

    const items = match.players.map((p) => ({ y: p.y, p }));
    items.push({ y: ball.y + 0.05, ball: true });
    items.sort((a, b) => a.y - b.y);
    for (const it of items) {
      if (it.ball) this.drawBall(g, ball);
      else this.drawPlayer(g, it.p, match);
    }
    for (const goal of [0, 1]) if (ball.inGoal === goal) this.drawNet(g, match, goal, 'front');

    this.drawParticles(g);
    g.drawImage(this.over.c, 0, 0, VIEW.W, VIEW.H);
    if (this.whiteout > 0) {
      g.fillStyle = `rgba(255,250,235,${this.whiteout})`;
      g.fillRect(0, 0, VIEW.W, VIEW.H);
      this.whiteout = Math.max(0, this.whiteout - dt * 1.6);
    }
  }
}

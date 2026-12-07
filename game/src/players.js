// Players and on-pitch annotations: 2.5-head-tall figures with readable poses (sprint
// lean, strike, keeper dive, slide tackle, celebration), stamina arcs, the Perfect Charge
// ring, double-press pinch rings, lane cuts, pass corridors and floating chain tags.
import { PITCH, TEAMS, FLOW, FONT } from './config.js';
import { project } from './camera.js';

const TAU = Math.PI * 2;
const SKIN = ['#8d5524', '#c68642', '#e0ac69', '#f1c27d', '#5a3825', '#ffdbac'];
const HAIR = ['#1a1209', '#3b2412', '#0d0d0d', '#6b4423', '#c9a15b', '#24160c'];
const ell = (g, s, rx) => { g.beginPath(); g.ellipse(s.x, s.y, rx, rx * s.sq, 0, 0, TAU); };
const surname = (p) => p.name.split(' ')[1].toUpperCase();

// Soft contact shadows under every player.
export function drawShadows(g, match) {
  g.fillStyle = 'rgba(0,8,0,0.38)';
  g.beginPath();
  for (const p of match.players) {
    const s = project(p.x + 0.25, p.y + 0.15, 0);
    g.moveTo(s.x + s.k * 0.75, s.y);
    g.ellipse(s.x, s.y, s.k * 0.75, s.k * 0.75 * s.sq * 0.6, 0, 0, TAU);
  }
  g.fill();
}

// Under-feet layer: ON FIRE aura, stamina arc, controlled-player ring, Perfect Charge ring.
export function drawRings(g, match, t) {
  const [lo, hi] = FLOW.sweet;
  for (const p of match.players) {
    const s = project(p.x, p.y, 0), rx = s.k * 0.95;
    if (p.fire) {
      g.save();
      g.globalCompositeOperation = 'lighter';
      const a = 0.35 + 0.15 * Math.sin(t * 14 + p.num);
      const grd = g.createRadialGradient(s.x, s.y, 0, s.x, s.y, rx * 1.6);
      grd.addColorStop(0, `rgba(255,170,60,${a})`);
      grd.addColorStop(1, 'rgba(255,90,20,0)');
      g.fillStyle = grd;
      ell(g, s, rx * 1.6); g.fill();
      g.restore();
    }
    if (p.human) {
      g.save();
      g.shadowColor = '#FFD166';
      g.shadowBlur = 12;
      g.strokeStyle = `rgba(255,226,140,${0.75 + 0.25 * Math.sin(t * 6)})`;
      g.lineWidth = 2.6;
      ell(g, s, rx * 1.25); g.stroke();
      g.restore();
    }
    const st = Math.max(0.02, p.stamina);
    g.lineWidth = p.human ? 4.5 : 3.6;
    g.strokeStyle = 'rgba(0,0,0,0.55)';
    ell(g, s, rx); g.stroke();
    g.strokeStyle = st > 0.6 ? '#46F28A' : st > 0.32 ? '#FFC94A' : '#FF4B4B';
    g.beginPath(); g.ellipse(s.x, s.y, rx, rx * s.sq, 0, -Math.PI / 2, -Math.PI / 2 + TAU * st); g.stroke();
    if (p.charge > 0) {
      const R = rx * 1.75, a0 = -Math.PI / 2, c = p.charge, sweet = c >= lo && c <= hi;
      g.lineWidth = 7;
      g.strokeStyle = 'rgba(0,0,0,0.5)';
      ell(g, s, R); g.stroke();
      g.strokeStyle = 'rgba(255,214,90,0.55)';
      g.beginPath(); g.ellipse(s.x, s.y, R, R * s.sq, 0, a0 + TAU * lo, a0 + TAU * hi); g.stroke();
      g.save();
      g.shadowColor = sweet ? '#FFE27A' : '#FF8A3D';
      g.shadowBlur = sweet ? 22 : 10;
      g.lineWidth = 5;
      g.strokeStyle = sweet ? '#FFE680' : c > hi ? '#FF4B4B' : '#FF8A3D';
      g.beginPath(); g.ellipse(s.x, s.y, R, R * s.sq, 0, a0, a0 + TAU * c); g.stroke();
      g.restore();
      if (sweet) label(g, 'PERFECT', s.x, s.y + R * s.sq + 14, '#FFE680', 13);
    }
  }
}

function label(g, text, x, y, color, size = 14, bg = 'rgba(5,9,20,0.85)') {
  g.font = `900 ${size}px ${FONT}`;
  const w = g.measureText(text).width + size;
  g.fillStyle = bg;
  g.beginPath(); g.roundRect(x - w / 2, y - size * 0.75, w, size * 1.5, 4); g.fill();
  g.fillStyle = color;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, x, y + 1);
}

function dashed(g, a, b, color, width, lift = 0, t = 0) {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.setLineDash([9, 7]);
  g.lineDashOffset = -t * 30;
  g.beginPath();
  for (let i = 0; i <= 20; i++) {
    const f = i / 20, p = project(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, lift * 4 * f * (1 - f));
    i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y);
  }
  g.stroke();
  g.setLineDash([]);
}

function arrow(g, a, b, color, size) {
  const p = project(b.x, b.y, 0), q = project(a.x + (b.x - a.x) * 0.9, a.y + (b.y - a.y) * 0.9, 0);
  const ang = Math.atan2(p.y - q.y, p.x - q.x);
  g.fillStyle = color;
  g.beginPath();
  for (const d of [0, 2.5, -2.5]) g.lineTo(p.x + Math.cos(ang + d) * size, p.y + Math.sin(ang + d) * size);
  g.fill();
}

// Glowing ground corridor for a pass (preview or in flight), with an arc for lofted balls.
function corridor(g, a, b, rgb, lift, t) {
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, nx = (-dy / d) * 0.8, ny = (dx / d) * 0.8;
  const pa = project(a.x, a.y, 0), pb = project(b.x, b.y, 0);
  const grd = g.createLinearGradient(pa.x, pa.y, pb.x, pb.y);
  grd.addColorStop(0, `rgba(${rgb},0.05)`);
  grd.addColorStop(1, `rgba(${rgb},0.38)`);
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.fillStyle = grd;
  g.beginPath();
  for (const [x, y] of [[a.x + nx * 0.4, a.y + ny * 0.4], [b.x + nx, b.y + ny], [b.x - nx, b.y - ny], [a.x - nx * 0.4, a.y - ny * 0.4]]) { const p = project(x, y, 0); g.lineTo(p.x, p.y); }
  g.fill();
  g.restore();
  dashed(g, a, b, `rgba(${rgb},0.95)`, 3, lift, t);
  arrow(g, a, b, `rgb(${rgb})`, 11);
  const s = project(b.x, b.y, 0);
  g.strokeStyle = `rgb(${rgb})`;
  g.lineWidth = 2.5;
  ell(g, s, s.k * (0.85 + 0.15 * Math.sin(t * 10))); g.stroke();
}

// Runs, lane cuts, pressing pinch and pass corridors.
export function drawTactics(g, match, t) {
  for (const p of match.players) {
    if (p.cut) {
      const { from, to, x, y } = p.cut;
      dashed(g, from, to, 'rgba(255,96,70,0.75)', 2.4, 0, t);
      const c = project(x, y, 0), r = 7;
      g.strokeStyle = '#FF5A46';
      g.lineWidth = 3.5;
      g.beginPath(); g.moveTo(c.x - r, c.y - r); g.lineTo(c.x + r, c.y + r); g.moveTo(c.x + r, c.y - r); g.lineTo(c.x - r, c.y + r); g.stroke();
    }
    if (!p.runTarget || p.hasBall || Math.hypot(p.runTarget.x - p.x, p.runTarget.y - p.y) < 2.5) continue;
    const col = p.team === 0 ? 'rgba(255,209,102,0.9)' : 'rgba(127,232,255,0.9)';
    dashed(g, p, p.runTarget, col, 2.6, 0, t);
    arrow(g, p, p.runTarget, col, 10);
  }
  const victim = match.ball.owner || (match.guide && match.guide.mate);
  if (victim) {
    const pressers = match.teams[1 - victim.team].players.filter((p) => p.pressing && Math.hypot(p.x - victim.x, p.y - victim.y) < 9);
    if (pressers.length) {
      const pinch = pressers.length > 1, s = project(victim.x, victim.y, 0);
      const col = pinch ? '#FF4B3A' : TEAMS[pressers[0].team].primary;
      g.save();
      if (pinch) {
        g.globalCompositeOperation = 'lighter';
        g.fillStyle = 'rgba(255,60,40,0.16)';
        g.beginPath(); g.moveTo(s.x, s.y);
        for (const p of pressers) { const q = project(p.x, p.y, 0); g.lineTo(q.x, q.y); }
        g.fill();
        g.globalCompositeOperation = 'source-over';
      }
      g.shadowColor = col;
      g.shadowBlur = 14;
      g.strokeStyle = col;
      g.lineWidth = pinch ? 4 : 2.6;
      g.setLineDash([12, 6]);
      g.lineDashOffset = t * 24;
      for (const r of pinch ? [1.5, 2.15] : [1.7]) { ell(g, s, r * s.k); g.stroke(); }
      g.setLineDash([]);
      g.lineWidth = pinch ? 3.5 : 2;
      for (const p of pressers) {
        const q = project(p.x, p.y, 0);
        g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(s.x, s.y); g.stroke();
        arrow(g, p, { x: p.x + (victim.x - p.x) * 0.72, y: p.y + (victim.y - p.y) * 0.72 }, col, 9);
      }
      g.restore();
      if (pinch) label(g, 'DOUBLE PRESS', s.x, s.y + s.k * 2.15 * s.sq + 16, '#FF8A70', 15);
    }
  }
  const pv = match.preview;
  if (pv && match.control && match.control.hasBall) corridor(g, match.control, pv, pv.through ? '124,255,178' : '255,209,102', 0, t);
  const gd = match.guide;
  if (gd) corridor(g, gd.from, gd.to, gd.team === 0 ? '255,209,102' : '127,232,255', gd.lofted ? 3 : 0, t);
}

// One footballer, origin at the feet. H = full height in px (2.5 heads tall).
export function drawPlayer(g, p, match, t) {
  const team = TEAMS[p.team], s = project(p.x, p.y, 0), H = s.k * 3.3;
  const shirt = p.isGK ? team.keeper : team.primary, trim = p.isGK ? team.keeperTrim : team.secondary;
  const sp = Math.hypot(p.vx, p.vy), fx = Math.cos(p.face), fy = Math.sin(p.face);
  const dir = fx >= 0 ? 1 : -1, back = fy < -0.35;
  const swing = Math.sin(p.anim * 2.3) * Math.min(1, sp / 3);
  const celebrate = p.celebrate > 0 || (match.state === 'fulltime' && match.summary && match.summary.winner === p.team);
  const kick = p.kickT > 0 ? Math.min(1, p.kickT / 0.2) : 0;
  const slide = !p.isGK && (p.slideT > 0 || (p.lungeT > 0 && !p.hasBall));
  g.save();
  g.translate(s.x, s.y);
  if (p.dive) {
    const a = Math.min(1, p.dive.t / 0.2);
    g.translate(0, -H * 0.22 * a);
    g.rotate((p.x > PITCH.L / 2 ? -1 : 1) * 1.2 * a);
  } else if (slide) {
    g.translate(0, -H * 0.04);
    g.rotate(-dir * 0.85);
  } else if (celebrate) {
    g.translate(0, -Math.abs(Math.sin(t * 9 + p.num)) * H * 0.08);
  } else {
    g.rotate(dir * (kick ? -0.12 : Math.min(1, sp / 7) * (sp > 7 ? 0.3 : 0.15)));
  }
  const u = H, ol = 'rgba(0,0,0,0.6)';
  g.lineCap = 'round';
  // Legs and boots.
  for (const side of [-1, 1]) {
    let fx2 = side * u * 0.06 + swing * side * dir * u * 0.16, fy2 = -Math.max(0, swing * side) * u * 0.05;
    if (kick && side === dir) { fx2 = dir * u * 0.3; fy2 = -u * 0.22 * kick; }
    if (slide && side === dir) { fx2 = dir * u * 0.36; fy2 = -u * 0.08; }
    g.strokeStyle = ol;
    g.lineWidth = u * 0.12;
    g.beginPath(); g.moveTo(side * u * 0.07, -u * 0.3); g.lineTo(fx2, fy2 - u * 0.03); g.stroke();
    g.strokeStyle = p.isGK ? '#20242e' : p.team ? '#E8F7FF' : '#2A0F0A';
    g.lineWidth = u * 0.09;
    g.stroke();
    g.strokeStyle = '#0b0b0f';
    g.lineWidth = u * 0.1;
    g.beginPath(); g.moveTo(fx2, fy2 - u * 0.03); g.lineTo(fx2 + dir * u * 0.07, fy2); g.stroke();
  }
  // Shorts.
  g.fillStyle = p.isGK ? '#14161c' : team.shorts;
  g.beginPath(); g.roundRect(-u * 0.17, -u * 0.36, u * 0.34, u * 0.12, u * 0.03); g.fill();
  g.strokeStyle = ol; g.lineWidth = 1.2; g.stroke();
  // Arms: pumping, spread for a strike, raised to celebrate, reaching on a dive.
  for (const side of [-1, 1]) {
    let hx = side * u * 0.25 - swing * side * dir * u * 0.12, hy = -u * 0.36;
    if (celebrate) { hx = side * u * 0.3; hy = -u * 1.02; }
    else if (p.dive) { hx = side * u * 0.08; hy = -u * 1.18; }
    else if (kick || slide) { hx = side * u * 0.36; hy = -u * 0.56; }
    g.strokeStyle = ol;
    g.lineWidth = u * 0.1;
    g.beginPath(); g.moveTo(side * u * 0.17, -u * 0.58); g.lineTo(hx, hy); g.stroke();
    g.strokeStyle = shirt;
    g.lineWidth = u * 0.075;
    g.stroke();
  }
  // Torso with floodlit shading and kit detail.
  const grd = g.createLinearGradient(-u * 0.2, -u * 0.64, u * 0.2, -u * 0.3);
  grd.addColorStop(0, shade(shirt, 0.3));
  grd.addColorStop(0.55, shirt);
  grd.addColorStop(1, shade(shirt, -0.35));
  g.fillStyle = grd;
  g.beginPath(); g.roundRect(-u * 0.2, -u * 0.64, u * 0.4, u * 0.32, [u * 0.11, u * 0.11, u * 0.04, u * 0.04]); g.fill();
  g.strokeStyle = ol; g.lineWidth = Math.max(1.2, u * 0.022); g.stroke();
  g.save();
  g.clip();
  g.fillStyle = trim;
  if (p.team === 0 && !p.isGK) { g.beginPath(); g.moveTo(-u * 0.2, -u * 0.6); g.lineTo(-u * 0.12, -u * 0.64); g.lineTo(u * 0.2, -u * 0.38); g.lineTo(u * 0.2, -u * 0.32); g.fill(); }
  else g.fillRect(-u * 0.2, -u * 0.6, u * 0.4, u * 0.05);
  g.restore();
  const num = String(p.num);
  g.font = `900 ${Math.round(u * (back ? 0.2 : 0.15))}px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = Math.max(2, u * 0.035);
  g.strokeStyle = p.team === 0 ? 'rgba(60,8,0,0.9)' : 'rgba(0,20,40,0.9)';
  g.strokeText(num, 0, -u * 0.47);
  g.fillStyle = '#fff';
  g.fillText(num, 0, -u * 0.47);
  // Big readable head.
  const hx = dir * u * 0.02, hy = -u * 0.8, hr = u * 0.18;
  g.fillStyle = SKIN[(p.num * 3 + p.team) % 6];
  g.beginPath(); g.arc(hx, hy, hr, 0, TAU); g.fill();
  g.strokeStyle = ol; g.lineWidth = Math.max(1.2, u * 0.022); g.stroke();
  g.fillStyle = HAIR[(p.num + p.team * 2) % 6];
  g.beginPath();
  if (back) g.arc(hx, hy, hr, 0, TAU);
  else g.arc(hx - dir * hr * 0.15, hy - hr * 0.12, hr * 0.98, Math.PI * 1.02, Math.PI * 1.98);
  g.fill();
  if (!back) { g.fillStyle = '#10131c'; g.fillRect(hx + dir * hr * 0.35 - 1.5, hy - hr * 0.1, 3, 3.5); }
  g.restore();

  if (p.human || p.hasBall) {
    const top = s.y - H * 1.02 - 6;
    if (p.human) {
      const b = Math.sin(t * 6) * 2;
      g.fillStyle = '#FFD166';
      g.beginPath(); g.moveTo(s.x - 8, top - 11 + b); g.lineTo(s.x + 8, top - 11 + b); g.lineTo(s.x, top - 1 + b); g.fill();
    }
    const chain = match.flow.chain[p.team];
    const text = `${p.num} ${surname(p)}${p.hasBall && chain >= 2 ? `  ·  CHAIN ×${chain}` : ''}`;
    label(g, text, s.x, top - (p.human ? 24 : 12), p.hasBall && chain >= FLOW.chain ? '#FFE27A' : '#fff', 13);
  }
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c) => Math.round(c + amt * (amt > 0 ? 255 - c : c));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

// Floating callouts ("3-PASS CHAIN", "PRESS WIN") that rise off the pitch and fade.
export function drawTags(g, tags, dt) {
  for (let i = tags.length - 1; i >= 0; i--) {
    const tg = tags[i];
    tg.age += dt;
    if (tg.age > tg.life) { tags.splice(i, 1); continue; }
    const p = project(tg.x, tg.y, 4.2 + tg.age * 0.5);
    const pop = Math.min(1, tg.age / 0.18), fade = Math.min(1, (tg.life - tg.age) / 0.5);
    g.save();
    g.globalAlpha = fade;
    g.translate(p.x, p.y);
    g.scale(0.6 + 0.4 * pop, 0.6 + 0.4 * pop);
    g.font = `italic 900 ${tg.size}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 5;
    g.strokeStyle = 'rgba(20,8,0,0.9)';
    g.strokeText(tg.text, 0, 0);
    g.shadowColor = tg.color;
    g.shadowBlur = 16;
    g.fillStyle = tg.color;
    g.fillText(tg.text, 0, 0);
    g.restore();
  }
}

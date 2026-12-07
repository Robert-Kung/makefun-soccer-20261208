// Night pitch: mown stripes, 3/4 markings, LED boards, 3D goals with a deforming net,
// four moving spotlight cones and the edge vignette.
import { VIEW, PITCH, BOARDS, GOAL_Y0, GOAL_Y1, FONT } from './config.js';
import { project, MARGIN } from './camera.js';

const { L, W, goalH: GH, goalD: GD } = PITCH;
const TAU = Math.PI * 2;
const X0 = -MARGIN, XW = VIEW.W + 2 * MARGIN;

export function poly(g, pts) {
  g.beginPath();
  pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
  g.closePath();
}
const ground = (g, pts) => poly(g, pts.map(([x, y]) => project(x, y, 0)));
function line3(g, a, b) {
  const p = project(a[0], a[1], a[2] || 0), q = project(b[0], b[1], b[2] || 0);
  g.moveTo(p.x, p.y);
  g.lineTo(q.x, q.y);
}

// Night sky and the stepped concrete of the stands (fans are added by crowd.js).
export function drawStands(g) {
  const sky = g.createLinearGradient(0, 0, 0, 200);
  sky.addColorStop(0, '#02040b');
  sky.addColorStop(1, '#070d1c');
  g.fillStyle = sky;
  g.fillRect(X0, 0, XW, VIEW.H);
  for (let i = 9; i >= 0; i--) {
    const y0 = -2.8 - i * 0.85, z0 = 0.5 + i * 0.6;
    g.fillStyle = i % 2 ? '#0c1222' : '#0f1628';
    poly(g, [project(-30, y0, z0), project(L + 30, y0, z0), project(L + 30, y0 - 0.85, z0 + 0.6), project(-30, y0 - 0.85, z0 + 0.6)]);
    g.fill();
  }
}

export function drawPitch(g, scale) {
  g.fillStyle = '#0d2f17';
  const apron = [[-26, -1.3], [L + 26, -1.3], [L + 26, W + 3], [-26, W + 3]];
  ground(g, apron);
  g.fill();
  for (let i = 0; i < 16; i++) {
    g.fillStyle = i % 2 ? '#1f7c36' : '#1a6c2f';
    ground(g, [[(i / 16) * L, 0], [((i + 1) / 16) * L, 0], [((i + 1) / 16) * L, W], [(i / 16) * L, W]]);
    g.fill();
  }
  for (let j = 0; j < 6; j++) {
    g.fillStyle = j % 2 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.05)';
    ground(g, [[0, (j / 6) * W], [L, (j / 6) * W], [L, ((j + 1) / 6) * W], [0, ((j + 1) / 6) * W]]);
    g.fill();
  }
  // Floodlit centre: the turf glows where the lights cross, edges fall to night.
  const c = project(L / 2, W / 2, 0);
  const pool = g.createRadialGradient(c.x, c.y, 40, c.x, c.y, 720);
  pool.addColorStop(0, 'rgba(190,255,200,0.14)');
  pool.addColorStop(1, 'rgba(0,0,0,0.25)');
  g.fillStyle = pool;
  ground(g, apron);
  g.fill();

  g.strokeStyle = 'rgba(246,250,255,0.9)';
  g.lineCap = 'round';
  const stroke = (pts, wd = 2.2, closed = false) => {
    g.lineWidth = wd;
    g.beginPath();
    pts.forEach(([x, y], i) => { const p = project(x, y, 0); i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y); });
    if (closed) g.closePath();
    g.stroke();
  };
  const arc = (cx, cy, r, a0, a1, n = 40) => Array.from({ length: n + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / n;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  });
  stroke([[0, 0], [L, 0], [L, W], [0, W]], 2.4, true);
  stroke([[L / 2, 0], [L / 2, W]]);
  stroke(arc(L / 2, W / 2, PITCH.circleR, 0, TAU, 64), 2.2, true);
  for (const side of [0, 1]) {
    const gx = side ? L : 0, s = side ? -1 : 1;
    for (const [d, w] of [[PITCH.boxD, PITCH.boxW], [PITCH.areaD, PITCH.areaW]]) {
      stroke([[gx, W / 2 - w / 2], [gx + s * d, W / 2 - w / 2], [gx + s * d, W / 2 + w / 2], [gx, W / 2 + w / 2]]);
    }
    const ang = Math.acos((PITCH.boxD - PITCH.spot) / 5);
    stroke(side ? arc(L - PITCH.spot, W / 2, 5, Math.PI - ang, Math.PI + ang, 20) : arc(PITCH.spot, W / 2, 5, -ang, ang, 20));
    const sp = project(gx + s * PITCH.spot, W / 2, 0);
    g.fillStyle = '#f6faff';
    g.beginPath(); g.ellipse(sp.x, sp.y, 3, 2.4, 0, 0, TAU); g.fill();
    // Goal shadow thrown by the floodlights.
    const o = -s;
    g.fillStyle = 'rgba(0,0,0,0.3)';
    ground(g, [[gx, GOAL_Y0], [gx + o * GD, GOAL_Y0], [gx + o * (GD + 0.7), GOAL_Y1 + 1], [gx - o * 0.4, GOAL_Y1 + 1.2]]);
    g.fill();
  }
  g.fillStyle = '#f6faff';
  g.beginPath(); g.ellipse(c.x, c.y, 3.4, 2.8, 0, 0, TAU); g.fill();
  // Crest mown into the centre circle.
  g.save();
  g.globalAlpha = 0.14;
  g.fillStyle = '#d8ffe0';
  g.font = `900 ${Math.round(c.k * 1.5)}px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.setTransform(scale, 0, 0, scale * c.sq, scale * (c.x + MARGIN), scale * c.y);
  g.fillText('NIGHT CUP', 0, 0);
  g.restore();

  // Far LED boards with sponsor text; end boards behind each goal.
  const n = 8, cols = ['#FF4D2E', '#00D4FF', '#FFD166', '#7CFFB2'];
  for (let i = 0; i < n; i++) {
    const a = project(-6 + (i * (L + 12)) / n, -1.6, 1.25), b = project(-6 + ((i + 1) * (L + 12)) / n, -1.6, 0);
    const w = b.x - a.x - 2, h = b.y - a.y, col = cols[i % 4];
    g.fillStyle = '#060a16';
    g.fillRect(a.x, a.y, w, h);
    g.fillStyle = col;
    g.fillRect(a.x, a.y, w, 2);
    g.globalAlpha = 0.85;
    g.font = `800 ${Math.round(h * 0.55)}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(BOARDS[i % BOARDS.length], a.x + w / 2, a.y + h * 0.58, w * 0.86);
    g.globalAlpha = 1;
  }
  for (const s of [-1, 1]) {
    const x = s < 0 ? -4.4 : L + 4.4;
    g.fillStyle = '#070b17';
    poly(g, [project(x, 4, 1.1), project(x, W - 4, 1.1), project(x, W - 4, 0), project(x, 4, 0)]);
    g.fill();
    g.strokeStyle = s < 0 ? '#FF4D2E' : '#00D4FF';
    g.lineWidth = 2;
    g.beginPath(); line3(g, [x, 4, 1.1], [x, W - 4, 1.1]); g.stroke();
  }
  // Technical strip under the HUD.
  const nb = project(0, W + 1.6, 0).y;
  const strip = g.createLinearGradient(0, nb, 0, VIEW.H);
  strip.addColorStop(0, '#08101c');
  strip.addColorStop(1, '#03060c');
  g.fillStyle = strip;
  g.fillRect(X0, nb, XW, VIEW.H - nb);
}

// Goal in two passes so players and the ball sort between the net and the frame.
export function drawGoal(g, net, part) {
  const goal = net.goal, gx = goal ? L : 0, o = goal ? 1 : -1;
  const V = (i, j) => { const v = net.vertex(i, j); return project(v.x, v.y, v.z); };
  g.lineWidth = 1;
  g.strokeStyle = 'rgba(232,240,255,0.55)';
  if (part === 'back') {
    g.fillStyle = 'rgba(6,10,22,0.35)';
    poly(g, [project(gx + o * GD, GOAL_Y0, 0), project(gx + o * GD, GOAL_Y1, 0), project(gx + o * GD, GOAL_Y1, GH), project(gx + o * GD, GOAL_Y0, GH)]);
    g.fill();
    g.beginPath();
    for (let j = 0; j < net.rows; j++) for (let i = 0; i < net.cols; i++) { const v = V(i, j); i ? g.lineTo(v.x, v.y) : g.moveTo(v.x, v.y); }
    for (let i = 0; i < net.cols; i++) for (let j = 0; j < net.rows; j++) { const v = V(i, j); j ? g.lineTo(v.x, v.y) : g.moveTo(v.x, v.y); }
    for (let j = 0; j < net.rows; j++) { const v = net.vertex(0, j); line3(g, [gx, GOAL_Y0, v.z], [v.x, v.y, v.z]); }
    for (let i = 0; i < net.cols; i++) { const v = net.vertex(i, net.rows - 1); line3(g, [gx, v.y, GH], [v.x, v.y, v.z]); }
    for (let f = 0.25; f < 1; f += 0.25) line3(g, [gx + o * GD * f, GOAL_Y0, 0], [gx + o * GD * f, GOAL_Y0, GH]);
    g.stroke();
    return;
  }
  g.beginPath();
  for (let j = 0; j < net.rows; j++) { const v = net.vertex(net.cols - 1, j); line3(g, [gx, GOAL_Y1, v.z], [v.x, v.y, v.z]); }
  for (let f = 0.25; f <= 1; f += 0.25) line3(g, [gx + o * GD * f, GOAL_Y1, 0], [gx + o * GD * f, GOAL_Y1, GH]);
  g.stroke();
  g.strokeStyle = 'rgba(190,200,220,0.9)';
  g.lineWidth = 2;
  g.beginPath();
  for (const y of [GOAL_Y0, GOAL_Y1]) { line3(g, [gx + o * GD, y, 0], [gx + o * GD, y, GH]); line3(g, [gx, y, 0], [gx + o * GD, y, 0]); line3(g, [gx, y, GH], [gx + o * GD, y, GH]); }
  g.stroke();
  const a = project(gx, GOAL_Y0, 0), b = project(gx, GOAL_Y1, 0), c = project(gx, GOAL_Y1, GH), d = project(gx, GOAL_Y0, GH);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (const [col, wd, dx] of [['rgba(0,0,0,0.45)', 7, 2.5], ['#f6f9ff', 5, 0], ['rgba(255,255,255,0.9)', 1.5, -1.2]]) {
    g.strokeStyle = col;
    g.lineWidth = wd;
    g.beginPath(); g.moveTo(a.x + dx, a.y); g.lineTo(d.x + dx, d.y + dx); g.lineTo(c.x + dx, c.y + dx); g.lineTo(b.x + dx, b.y); g.stroke();
  }
}

export function drawCornerFlags(g, t) {
  for (const [x, y] of [[0, 0], [L, 0], [0, W], [L, W]]) {
    const b = project(x, y, 0), p = project(x, y, 1.5);
    g.strokeStyle = '#eef2f7';
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(p.x, p.y); g.stroke();
    g.fillStyle = x < 1 ? '#FF4D2E' : '#00D4FF';
    g.beginPath();
    g.moveTo(p.x, p.y);
    g.lineTo(p.x + 0.8 * p.k * (x < 1 ? 1 : -1), p.y + 4 + Math.sin(t * 6 + x) * 2);
    g.lineTo(p.x, p.y + 0.5 * p.k);
    g.fill();
  }
}

// Lamp banks on the roof line (static overlay layer).
export function drawLampBanks(g) {
  for (const cx of [86, VIEW.W - 86]) {
    const halo = g.createRadialGradient(cx, 26, 0, cx, 26, 120);
    halo.addColorStop(0, 'rgba(235,245,255,0.5)');
    halo.addColorStop(1, 'rgba(200,225,255,0)');
    g.fillStyle = halo;
    g.fillRect(cx - 120, 0, 240, 150);
    g.fillStyle = '#151b2c';
    g.fillRect(cx - 38, 8, 76, 34);
    g.fillStyle = '#f4f9ff';
    for (let r = 0; r < 2; r++) for (let c = 0; c < 5; c++) g.fillRect(cx - 33 + c * 14.5, 13 + r * 13, 10, 9);
  }
}

// Four volumetric cones from the roof that drift toward the ball, each with a pool on the grass.
export function drawSpotlights(g, ball, state, dt) {
  const origins = [[86, 30], [VIEW.W - 86, 30], [420, -80], [860, -80]];
  const offs = [[-7, -4], [7, -4], [-4, 5], [4, 5]];
  g.save();
  g.globalCompositeOperation = 'lighter';
  origins.forEach(([ox, oy], i) => {
    const s = state[i] || (state[i] = { x: ball.x + offs[i][0], y: ball.y + offs[i][1] });
    const r = Math.min(1, dt * 1.5);
    s.x += (ball.x + offs[i][0] - s.x) * r;
    s.y += (Math.max(2, Math.min(W - 2, ball.y + offs[i][1])) - s.y) * r;
    const p = project(s.x, s.y, 0), rw = p.k * 7;
    const cone = g.createLinearGradient(ox, oy, p.x, p.y);
    cone.addColorStop(0, 'rgba(225,238,255,0.16)');
    cone.addColorStop(1, 'rgba(225,238,255,0.02)');
    g.fillStyle = cone;
    g.beginPath(); g.moveTo(ox - 10, oy); g.lineTo(p.x - rw, p.y); g.lineTo(p.x + rw, p.y); g.lineTo(ox + 10, oy); g.fill();
    const pool = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, rw);
    pool.addColorStop(0, 'rgba(235,255,225,0.13)');
    pool.addColorStop(1, 'rgba(235,255,225,0)');
    g.fillStyle = pool;
    g.beginPath(); g.ellipse(p.x, p.y, rw, rw * p.sq, 0, 0, TAU); g.fill();
  });
  g.restore();
}

export function drawVignette(g) {
  const v = g.createRadialGradient(VIEW.W / 2, VIEW.H * 0.5, VIEW.H * 0.5, VIEW.W / 2, VIEW.H * 0.5, VIEW.W * 0.75);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,10,0.5)');
  g.fillStyle = v;
  g.fillRect(0, 0, VIEW.W, VIEW.H);
}

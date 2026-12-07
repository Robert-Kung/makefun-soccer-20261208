// Render coordinator: owns the broadcast camera and the cached layers, routes match
// events to the visual systems and composes one frame in painter's order.
import { VIEW } from './config.js';
import { Camera, MARGIN } from './camera.js';
import { drawStands, drawPitch, drawGoal, drawCornerFlags, drawLampBanks, drawSpotlights, drawVignette } from './pitch.js';
import { Crowd, STAND_BOTTOM } from './crowd.js';
import { drawShadows, drawRings, drawTactics, drawPlayer, drawTags } from './players.js';
import { Effects } from './effects.js';

// Off-screen layer, supersampled so the 1.45x close-ups stay crisp, MARGIN px wider each side.
function layer(scale, h = VIEW.H) {
  const c = document.createElement('canvas');
  c.width = Math.round((VIEW.W + 2 * MARGIN) * scale);
  c.height = Math.round(h * scale);
  const g = c.getContext('2d');
  g.setTransform(scale, 0, 0, scale, MARGIN * scale, 0);
  return { c, g };
}
const blit = (g, l, h = VIEW.H) => g.drawImage(l.c, -MARGIN, 0, VIEW.W + 2 * MARGIN, h);

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.cam = new Camera();
    this.crowd = new Crowd();
    this.fx = new Effects();
    this.tags = [];
    this.lights = [];
    this.t = 0;
    this.resize();
  }

  resize() {
    const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    this.dpr = dpr;
    this.canvas.width = Math.round(VIEW.W * dpr);
    this.canvas.height = Math.round(VIEW.H * dpr);
    const s = (this.scale = Math.max(dpr, 1.5));
    this.back = layer(s);
    drawStands(this.back.g);
    this.crowd.paint(this.back.g, false);
    this.gold = layer(s, STAND_BOTTOM);
    this.crowd.paint(this.gold.g, true);
    this.pitch = layer(s);
    drawPitch(this.pitch.g, s);
  }

  reset() {
    this.fx.clear();
    this.tags.length = 0;
    this.cam.wide();
    this.cam.snap();
  }

  tag(text, x, y, color, size = 22, life = 2.2) {
    this.tags.push({ text, x, y, color, size, life, age: 0 });
  }

  onEvent(ev, match) {
    this.fx.onEvent(ev, match);
    switch (ev.type) {
      case 'goal': this.cam.goalZoom(ev.team === 0 ? 1 : 0); this.cam.shake(ev.team === 0 ? 1 : -1, -0.35, 10); break;
      case 'shot': if (ev.sweet) { this.tag('SWEET SPOT!', ev.x, ev.y, '#FFE27A', 22, 1.6); this.cam.shake(ev.team ? -1 : 1, 0, 4); } break;
      case 'chain': this.tag(`${ev.n}-PASS CHAIN`, ev.x, ev.y, '#FFE27A', 26, 2.8); break;
      case 'recovery': this.tag('PRESS WIN', ev.x, ev.y, '#FF8A70', 22, 1.8); break;
      case 'fire': this.tag(`${ev.team ? 'GLA' : 'SOL'} ON FIRE`, ev.x, ev.y, '#FFB340', 26, 2.4); break;
      case 'post': this.cam.shake(0, 1, 5); break;
      default: break;
    }
  }

  draw(match, dt) {
    this.t += dt;
    const t = this.t, g = this.ctx, d = this.dpr, { W, H } = VIEW, ball = match.ball;
    this.fx.step(dt, t);
    this.cam.update(dt);
    const v = this.cam.view();
    g.setTransform(d, 0, 0, d, 0, 0);
    g.fillStyle = '#03060e';
    g.fillRect(0, 0, W, H);
    g.setTransform(d * v.z, 0, 0, d * v.z, d * v.ox, d * v.oy);
    blit(g, this.back);
    this.crowd.draw(g, this.gold.c, this.scale, match.crowd, t, dt);
    blit(g, this.pitch);
    drawSpotlights(g, ball, this.lights, dt);
    drawCornerFlags(g, t);
    for (const n of match.nets) {
      drawGoal(g, n, 'back');
      if (ball.inGoal !== n.goal) drawGoal(g, n, 'front');
    }
    drawShadows(g, match);
    this.fx.drawBallShadow(g, ball);
    drawTactics(g, match, t);
    drawRings(g, match, t);
    const items = match.players.map((p) => ({ y: p.y, p }));
    items.push({ y: ball.y + 0.05 });
    items.sort((a, b) => a.y - b.y);
    for (const it of items) it.p ? drawPlayer(g, it.p, match, t) : this.fx.drawBall(g, ball);
    for (const n of match.nets) if (ball.inGoal === n.goal) drawGoal(g, n, 'front');
    this.fx.drawWorld(g);
    drawTags(g, this.tags, dt);
    drawLampBanks(g);
    g.setTransform(d, 0, 0, d, 0, 0);
    drawVignette(g);
    this.fx.drawScreen(g, match, t);
  }
}

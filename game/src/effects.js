// Ball (shadow, height line, hot trail) and spectacle: sweet-spot rings, turf spray, post
// sparks, goal streamers and the golden Clutch Time frame.
import { VIEW, TEAMS, PITCH } from './config.js';
import { project } from './camera.js';
import { Rng } from './random.js';

const TAU = Math.PI * 2;
const TURF = ['#6FBF4A', '#4E9A36', '#8CD45E', '#3F7A2C', '#5B3E22'];
const DUST = ['#7DA86A', '#A8B98A', '#5E8A50'];

export class Effects {
	constructor() {
		this.rng = new Rng(7);
		this.parts = [];
		this.rings = [];
		this.whiteout = 0;
	}

	clear() { this.parts.length = 0; this.rings.length = 0; this.whiteout = 0; }

	spray(n, x, y, z, kind, color, speed, life, up = 60) {
		const p = project(x, y, z), rng = this.rng;
		for (let i = 0; i < n; i++) {
			const a = rng.range(0, TAU), v = rng.range(speed * 0.3, speed);
			this.parts.push({ kind, x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6 - up, life: rng.range(life * 0.5, life), max: life, color: typeof color === 'string' ? color : rng.pick(color), r: rng.range(3, 7) });
		}
	}

	ring(x, y, z, color, grow, life) {
		this.rings.push({ x, y, z, color, grow, life, max: life });
	}

	onEvent(ev, match) {
		if (ev.type === 'post') this.spray(30, ev.x, ev.y, ev.z, 'spark', ['#FFE9A8', '#FFFFFF', '#FFB340'], 320, 0.6, 80);
		else if (ev.type === 'net') this.spray(22, ev.x, ev.y, ev.z, 'spark', '#EAF4FF', 150, 0.55, 10);
		else if (ev.type === 'tackle' || ev.type === 'turf') {
			// Slide tackle: a dust puff plus clods and grass blades thrown up by the studs.
			this.spray(16, ev.x, ev.y, 0.1, 'puff', DUST, 70, 0.7, 30);
			this.spray(22, ev.x, ev.y, 0.05, 'turf', TURF, 200, 0.8, 150);
		} else if (ev.type === 'shot') {
			if (ev.power > 0.6 || ev.sweet) this.spray(16, ev.x, ev.y, 0.05, 'turf', TURF, 180, 0.7, 140);
			if (!ev.sweet) return;
			this.ring(ev.x, ev.y, 0, '#FFD84A', 6, 1.6);
			this.ring(ev.x, ev.y, 0, '#FFF3B0', 3.5, 1.2);
			this.spray(26, ev.x, ev.y, 0.6, 'spark', ['#FFE27A', '#FFFFFF', '#FF9A3D'], 260, 0.7, 40);
		} else if (ev.type === 'goal') {
			const gx = ev.team === 0 ? PITCH.L : 0, b = match.ball;
			this.ring(gx, PITCH.W / 2, 0, '#FFE27A', 12, 1.4);
			this.spray(40, b.x, b.y, b.z, 'spark', ['#FFE27A', '#FFFFFF'], 360, 0.8, 60);
			this.streamers(ev.team, 1);
			this.whiteout = 0.32;
		} else if (ev.type === 'fulltime') this.streamers(Math.max(0, ev.summary.winner), 0.7);
	}

	streamers(team, amount) {
		const rng = this.rng, t = TEAMS[team], gx = team ? 0 : PITCH.L;
		const cols = [t.primary, t.secondary, '#FFFFFF', '#FFE27A'];
		for (let i = 0; i < 220 * amount; i++) {
			const long = rng.chance(0.3);
			// Along the stand front or around the goal mouth, never across midfield.
			const s = rng.chance(0.6) ? project(rng.range(-6, PITCH.L + 6), -2.5, rng.range(0.5, 5)) : project(gx + rng.range(-4, 4), rng.range(14, 26), rng.range(1, 4));
			this.parts.push({ kind: 'confetti', x: s.x, y: s.y, vx: rng.range(-20, 20), vy: rng.range(10, 35), rot: rng.range(0, TAU), vr: rng.range(-7, 7), w: long ? 16 : rng.range(5, 9), h: long ? 3 : rng.range(2.5, 4.5), life: rng.range(1.8, 3.2), max: 3.2, color: rng.pick(cols) });
		}
	}

	step(dt, t) {
		this.parts = this.parts.filter((q) => {
			if ((q.life -= dt) <= 0) return false;
			if (q.kind === 'confetti') {
				q.x += (q.vx + Math.sin(t * 3 + q.rot) * 30) * dt;
				q.y += q.vy * dt;
				q.rot += q.vr * dt;
			} else {
				const drag = q.kind === 'puff' ? 3 : 0.8;
				q.vx *= 1 - dt * drag; q.vy *= 1 - dt * drag;
				q.vy += (q.kind === 'spark' ? 280 : q.kind === 'turf' ? 520 : -10) * dt;
				q.x += q.vx * dt; q.y += q.vy * dt;
			}
			return true;
		});
		this.rings = this.rings.filter((r) => (r.life -= dt) > 0);
		this.whiteout = Math.max(0, this.whiteout - dt * 1.4);
	}

	drawBallShadow(g, b) {
		const s = project(b.x, b.y, 0), lift = Math.min(1, b.z / 4);
		g.fillStyle = `rgba(0,0,0,${0.6 - lift * 0.25})`;
		g.beginPath(); g.ellipse(s.x, s.y, s.k * 0.42 * (1 + lift * 0.5), s.k * 0.42 * s.sq * (1 + lift * 0.5), 0, 0, TAU); g.fill();
		if (b.z > 0.7) {
			// Dotted drop line to the shadow: a rising shot reads instantly.
			const p = project(b.x, b.y, b.z);
			g.strokeStyle = 'rgba(255,255,255,0.45)';
			g.lineWidth = 1.5;
			g.setLineDash([3, 4]);
			g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(p.x, p.y); g.stroke();
			g.setLineDash([]);
		}
	}

	drawBall(g, b) {
		const p = project(b.x, b.y, b.z);
		const r = p.k * 0.42 * (1 + Math.min(b.z, 10) * 0.02);
		if (b.trail.length > 2) {
			const pts = b.trail.map((q) => project(q.x, q.y, q.z));
			pts.push(p);
			const hot = b.hot ? '255,176,50' : b.lastTouch && b.lastTouch.team === 1 ? '127,232,255' : '255,209,120';
			g.save();
			g.globalCompositeOperation = 'lighter';
			g.lineCap = 'round';
			for (let i = 1; i < pts.length; i++) {
				const f = i / pts.length;
				g.beginPath(); g.moveTo(pts[i - 1].x, pts[i - 1].y); g.lineTo(pts[i].x, pts[i].y);
				g.strokeStyle = `rgba(${hot},${f * 0.75})`;
				g.lineWidth = r * (b.hot ? 3 : 2) * f;
				g.stroke();
				g.strokeStyle = `rgba(255,250,225,${f * 0.8})`;
				g.lineWidth = r * 0.8 * f;
				g.stroke();
			}
			g.restore();
		}
		const halo = g.createRadialGradient(p.x, p.y, r * 0.8, p.x, p.y, r * 2.6);
		halo.addColorStop(0, b.hot ? 'rgba(255,220,120,0.6)' : 'rgba(255,255,255,0.4)');
		halo.addColorStop(1, 'rgba(255,255,255,0)');
		g.fillStyle = halo;
		g.beginPath(); g.arc(p.x, p.y, r * 2.6, 0, TAU); g.fill();
		const body = g.createRadialGradient(p.x - r * 0.3, p.y - r * 0.35, r * 0.1, p.x, p.y, r);
		body.addColorStop(0, '#ffffff');
		body.addColorStop(0.75, '#f1f4fa');
		body.addColorStop(1, '#a9b2c4');
		g.fillStyle = body;
		g.beginPath(); g.arc(p.x, p.y, r, 0, TAU); g.fill();
		g.save();
		g.clip();
		g.fillStyle = '#1a1f2c';
		const hx = Math.cos(b.heading), hy = Math.sin(b.heading) * 0.6;
		for (let i = 0; i < 4; i++) {
			const u = b.roll + i * 1.57, depth = Math.cos(u);
			if (depth < 0) continue;
			const along = Math.sin(u) * r * 0.7, lat = (i % 2 ? 1 : -1) * r * 0.25;
			g.beginPath(); g.arc(p.x + hx * along - hy * lat, p.y + hy * along + hx * lat, r * 0.24 * (0.5 + depth * 0.5), 0, TAU); g.fill();
		}
		g.restore();
		g.strokeStyle = '#0a0d16';
		g.lineWidth = 1.6;
		g.beginPath(); g.arc(p.x, p.y, r, 0, TAU); g.stroke();
	}

	drawWorld(g) {
		for (const r of this.rings) {
			const f = 1 - r.life / r.max, s = project(r.x, r.y, r.z), rx = s.k * (0.6 + r.grow * f);
			g.save();
			g.globalAlpha = 1 - f;
			g.shadowColor = r.color;
			g.shadowBlur = 18;
			g.strokeStyle = r.color;
			g.lineWidth = 5 * (1 - f) + 1.5;
			g.beginPath(); g.ellipse(s.x, s.y, rx, rx * s.sq, 0, 0, TAU); g.stroke();
			g.restore();
		}
		g.save();
		for (const q of this.parts) {
			const a = Math.min(1, q.life / (q.max * 0.5));
			g.globalAlpha = a;
			g.fillStyle = q.color;
			g.strokeStyle = q.color;
			if (q.kind === 'confetti') {
				g.save();
				g.translate(q.x, q.y);
				g.rotate(q.rot);
				g.scale(1, Math.abs(Math.cos(q.rot * 1.7)) + 0.2);
				g.fillRect(-q.w / 2, -q.h / 2, q.w, q.h);
				g.restore();
			} else if (q.kind === 'puff') {
				g.globalAlpha = a * 0.55;
				g.beginPath(); g.arc(q.x, q.y, q.r * (2.2 - a), 0, TAU); g.fill();
			} else {
				g.lineWidth = q.kind === 'turf' ? q.r * 0.5 : 2.2;
				g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(q.x - q.vx * 0.03, q.y - q.vy * 0.03); g.stroke();
			}
		}
		g.restore();
	}

	// Screen-space finish: Clutch Time gold pulse on the frame edge, goal flash.
	drawScreen(g, match, t) {
		if (match.clutch && match.state !== 'fulltime') {
			const a = 0.45 + 0.3 * Math.sin(t * 4.5);
			g.save();
			g.shadowColor = '#FFC83D';
			g.shadowBlur = 26;
			g.strokeStyle = `rgba(255,200,61,${a})`;
			g.lineWidth = 6;
			g.strokeRect(3, 3, VIEW.W - 6, VIEW.H - 6);
			g.restore();
		}
		if (this.whiteout > 0) {
			g.fillStyle = `rgba(255,248,225,${this.whiteout})`;
			g.fillRect(0, 0, VIEW.W, VIEW.H);
		}
	}
}

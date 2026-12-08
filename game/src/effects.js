// Ball (1.35x white core, crisp ink panels, separated diagonal shadow, glowing yellow/white
// brush trail) and the print spectacle: radial speed lines + "ZUBAN!" on power strikes and
// goals, a sweet-spot ring, ink splatter from slide tackles, post sparks, paper confetti and
// the Clutch Time frame.
import { VIEW, PITCH, FONT, MONO, INK, PAPER, RED, INDIGO, YEL, KYEL, WHITE, MIS } from './config.js';
import { project } from './camera.js';
import { Rng } from './random.js';

const TAU = Math.PI * 2;
const CONFETTI = [RED, YEL, INDIGO, PAPER];
const circle = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); };

export class Effects {
	constructor() {
		this.rng = new Rng(7);
		this.clear();
	}

	clear() { this.parts = []; this.rings = []; this.bursts = []; this.flash = 0; }

	spray(n, x, y, z, kind, cols, speed, life, up = 60) {
		const p = project(x, y, z), rng = this.rng;
		for (let i = 0; i < n; i++) {
			const a = rng.range(0, TAU), v = rng.range(speed * 0.3, speed);
			this.parts.push({ kind, x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6 - up, life: rng.range(life * 0.5, life), max: life, color: rng.pick(cols), r: rng.range(1.6, 4.2) });
		}
	}

	ring(x, y, color, grow, life) { this.rings.push({ x, y, color, grow, life, max: life }); }

	// Speed lines fanning out behind the striker plus the onomatopoeia.
	burst(x, y, dir, sweet = false, word = 'ZUBAN!') { this.bursts.push({ x, y, dir, sweet, word, life: 1.3, max: 1.3 }); }

	onEvent(ev, match) {
		if (ev.type === 'post') this.spray(26, ev.x, ev.y, ev.z, 'spark', [INK, RED], 300, 0.6, 80);
		else if (ev.type === 'net') this.spray(18, ev.x, ev.y, ev.z, 'spark', [INK], 150, 0.5, 10);
		else if (ev.type === 'tackle' || ev.type === 'turf') this.spray(26, ev.x, ev.y, 0.1, 'ink', [INK, INK, RED], 190, 0.8, 120);
		else if (ev.type === 'shot') {
			const dir = ev.team === 0 ? 1 : -1;
			if (ev.power > 0.78 || ev.sweet) this.burst(ev.x, ev.y, dir, ev.sweet);
			if (ev.sweet) this.ring(ev.x, ev.y, KYEL, 6, 1.2);
		} else if (ev.type === 'goal') {
			const b = match.ball, s = ev.scorer;
			this.ring(ev.team === 0 ? PITCH.L : 0, PITCH.W / 2, YEL, 12, 1.4);
			this.spray(34, b.x, b.y, b.z, 'spark', [INK, RED, YEL], 340, 0.8, 60);
			if (s && !this.bursts.length) this.burst(s.x, s.y, ev.team === 0 ? 1 : -1);
			this.streamers(ev.team, 1);
			this.flash = 0.28;
		} else if (ev.type === 'fulltime') this.streamers(Math.max(0, ev.summary.winner), 0.7);
	}

	// Paper confetti along the stand front and around the goal mouth, never across midfield.
	streamers(team, amount) {
		const rng = this.rng, gx = team ? 0 : PITCH.L, cols = team ? [INDIGO, YEL, PAPER] : [RED, YEL, PAPER];
		for (let i = 0; i < 200 * amount; i++) {
			const long = rng.chance(0.3);
			const s = rng.chance(0.6) ? project(rng.range(-6, PITCH.L + 6), -2.6, rng.range(0.5, 5)) : project(gx + rng.range(-4, 4), rng.range(12, 24), rng.range(1, 4));
			this.parts.push({ kind: 'confetti', x: s.x, y: s.y, vx: rng.range(-20, 20), vy: rng.range(10, 35), rot: rng.range(0, TAU), vr: rng.range(-7, 7), w: long ? 15 : rng.range(6, 9), h: long ? 3.4 : rng.range(3, 5), life: rng.range(1.8, 3.2), max: 3.2, color: rng.pick(i % 5 ? cols : CONFETTI) });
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
				q.vx *= 1 - dt * 0.8; q.vy *= 1 - dt * 0.8;
				q.vy += (q.kind === 'ink' ? 520 : 280) * dt;
				q.x += q.vx * dt; q.y += q.vy * dt;
			}
			return true;
		});
		for (const list of [this.rings, this.bursts]) for (let i = list.length - 1; i >= 0; i--) if ((list[i].life -= dt) <= 0) list.splice(i, 1);
		this.flash = Math.max(0, this.flash - dt * 1.4);
	}

	// Separated diagonal shadow (light from the upper left) plus a dotted ink drop line.
	drawBallShadow(g, b) {
		const s = project(b.x + 0.38 + b.z * 0.35, b.y + 0.26 + b.z * 0.12, 0), lift = Math.min(1, b.z / 4), rx = s.k * 0.72 * (1 + lift * 0.4);
		g.save();
		g.globalCompositeOperation = 'multiply';
		g.fillStyle = `rgba(12,40,38,${0.62 - lift * 0.22})`;
		g.beginPath(); g.ellipse(s.x, s.y, rx, rx * s.sq * 0.8, 0, 0, TAU); g.fill();
		g.restore();
		if (b.z > 0.7) {
			const p = project(b.x, b.y, b.z), q = project(b.x, b.y, 0);
			g.strokeStyle = INK; g.lineWidth = 1.5;
			g.setLineDash([3, 4]);
			g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(p.x, p.y); g.stroke();
			g.setLineDash([]);
			g.beginPath(); g.ellipse(q.x, q.y, 4, 2, 0, 0, TAU); g.stroke();
		}
	}

	// Glowing riso brush trail for power strikes: a lemon glow, dry-brush strands of yellow and
	// white, and a white-hot core. No black ink, so a rising strike reads even in a thumbnail.
	// Everything else leaves a thin white wake.
	drawTrail(g, b, p, r) {
		const pts = b.trail.map((q) => project(q.x, q.y, q.z));
		pts.push(p);
		const N = pts.length - 1;
		if (N < 2) return;
		g.save();
		g.lineCap = g.lineJoin = 'round';
		if (!b.hot) {
			g.strokeStyle = WHITE;
			for (let i = 1; i <= N; i++) {
				g.globalAlpha = (i / N) * 0.75; g.lineWidth = r * 0.5 * (i / N);
				g.beginPath(); g.moveTo(pts[i - 1].x, pts[i - 1].y); g.lineTo(pts[i].x, pts[i].y); g.stroke();
			}
			g.restore();
			return;
		}
		// Strand k is offset along the path normal, fanning out toward the tail.
		const path = (off) => {
			g.beginPath();
			for (let i = 0; i <= N; i++) {
				const q = i / N, a = pts[Math.max(0, i - 1)], c = pts[Math.min(N, i + 1)];
				const nx = -(c.y - a.y), ny = c.x - a.x, nl = Math.hypot(nx, ny) || 1, sp = off * (1.2 - q * 0.9);
				const x = pts[i].x + (nx / nl) * sp, y = pts[i].y + (ny / nl) * sp;
				i ? g.lineTo(x, y) : g.moveTo(x, y);
			}
			g.stroke();
		};
		g.strokeStyle = 'rgba(255,224,51,0.42)'; g.lineWidth = r * 3; path(0);
		let bs = 99;
		const br = () => ((bs = (bs * 1103515245 + 12345) >>> 0) / 4294967296);
		for (let k = 0; k < 9; k++) {
			g.strokeStyle = k % 3 ? KYEL : WHITE;
			g.setLineDash([6 + br() * 30, 2 + br() * 8, 3 + br() * 16, 1 + br() * 5]);
			g.lineWidth = r * (0.22 + br() * 0.3);
			path((k - 4) * r * 0.3);
		}
		g.setLineDash([]);
		g.strokeStyle = WHITE; g.lineWidth = r * 0.75; path(0);
		g.restore();
	}

	// 1.35x ball: pure white core, rolling ink panels, crisp ink ring. One hint ring only: a
	// lemon ring while the ball is loose (in the net the goal ring takes over), so it stays easy to find.
	drawBall(g, b) {
		const p = project(b.x, b.y, b.z), r = p.k * 0.72 * (1 + Math.min(b.z, 10) * 0.02);
		if (b.trail.length > 2) this.drawTrail(g, b, p, r);
		if (!b.owner && b.inGoal < 0) { g.strokeStyle = KYEL; g.lineWidth = 3; circle(g, p.x, p.y, r * 1.55); g.stroke(); }
		g.fillStyle = WHITE;
		circle(g, p.x, p.y, r); g.fill();
		g.save();
		circle(g, p.x, p.y, r); g.clip();
		g.fillStyle = INK;
		const hx = Math.cos(b.heading), hy = Math.sin(b.heading) * 0.6;
		for (let i = 0; i < 4; i++) {
			const u = b.roll + i * 1.57, depth = Math.cos(u);
			if (depth < 0) continue;
			const along = Math.sin(u) * r * 0.7, lat = (i % 2 ? 1 : -1) * r * 0.25;
			circle(g, p.x + hx * along - hy * lat, p.y + hy * along + hx * lat, r * 0.24 * (0.5 + depth * 0.5)); g.fill();
		}
		g.restore();
		g.strokeStyle = INK;
		g.lineWidth = Math.max(2, r * 0.2);
		circle(g, p.x, p.y, r); g.stroke();
	}

	drawWorld(g) {
		for (const r of this.rings) {
			const f = 1 - r.life / r.max, s = project(r.x, r.y, 0), rx = s.k * (0.6 + r.grow * f);
			g.save();
			g.globalAlpha = 1 - f;
			g.lineWidth = 6 * (1 - f) + 2;
			g.strokeStyle = r.color;
			g.beginPath(); g.ellipse(s.x + MIS.x, s.y + MIS.y, rx, rx * s.sq, 0, 0, TAU); g.stroke();
			g.lineWidth = 1.8; g.strokeStyle = INK;
			g.beginPath(); g.ellipse(s.x, s.y, rx, rx * s.sq, 0, 0, TAU); g.stroke();
			g.restore();
		}
		g.save();
		for (const q of this.parts) {
			const a = Math.min(1, q.life / (q.max * 0.5));
			g.globalAlpha = a;
			g.fillStyle = g.strokeStyle = q.color;
			if (q.kind === 'confetti') {
				g.save();
				g.translate(q.x, q.y);
				g.rotate(q.rot);
				g.scale(1, Math.abs(Math.cos(q.rot * 1.7)) + 0.2);
				g.fillRect(-q.w / 2, -q.h / 2, q.w, q.h);
				g.strokeStyle = INK; g.lineWidth = 1;
				g.strokeRect(-q.w / 2, -q.h / 2, q.w, q.h);
				g.restore();
			} else if (q.kind === 'ink') {
				circle(g, q.x, q.y, q.r * (q.vy > 0 ? 1.2 : 0.9)); g.fill();
			} else {
				g.lineWidth = 2;
				g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(q.x - q.vx * 0.03, q.y - q.vy * 0.03); g.stroke();
			}
		}
		g.restore();
		for (const bu of this.bursts) {
			const age = bu.max - bu.life, c = project(bu.x, bu.y, 1.2), fade = Math.min(1, bu.life / 0.4);
			let ss = 5;
			const sr = () => ((ss = (ss * 16807) % 2147483647) / 2147483647);
			g.save();
			g.strokeStyle = INK;
			g.lineCap = 'butt';
			for (let i = 0; i < 40; i++) {
				const a = (bu.dir > 0 ? Math.PI : 0) + (sr() - 0.5) * Math.PI * 1.1, r0 = 50 + sr() * 36 + age * 30, r1 = r0 + 36 + sr() * 80;
				g.globalAlpha = (0.2 + sr() * 0.35) * fade;
				g.lineWidth = 0.6 + sr() * 1.8;
				g.beginPath(); g.moveTo(c.x + Math.cos(a) * r0, c.y + Math.sin(a) * r0 * 0.7); g.lineTo(c.x + Math.cos(a) * r1, c.y + Math.sin(a) * r1 * 0.7); g.stroke();
			}
			const pop = 0.7 + 0.3 * Math.min(1, age / 0.15);
			g.globalAlpha = fade;
			g.translate(c.x - bu.dir * 70 - 16, c.y - 106);
			g.rotate(-0.16 * bu.dir);
			g.scale(pop, pop);
			g.font = `italic 50px ${FONT}`;
			g.textAlign = 'center';
			g.lineJoin = 'round';
			g.fillStyle = YEL; g.fillText(bu.word, MIS.x * 2, MIS.y * 2);
			g.strokeStyle = INK; g.lineWidth = 2.8; g.strokeText(bu.word, 0, 0);
			g.restore();
			// Sweet-spot strikes add a small stencil tag below the striker's feet, well clear of the word.
			if (bu.sweet) {
				const f = project(bu.x, bu.y, 0), txt = 'SWEET SPOT!';
				g.save();
				g.globalAlpha = fade;
				g.font = `700 14px ${MONO}`;
				g.textAlign = 'center'; g.textBaseline = 'middle';
				const w = g.measureText(txt).width + 16, h = 22, x = f.x - w / 2, y = f.y + 30;
				g.fillStyle = RED; g.fillRect(x + 4, y + 4, w, h);
				g.fillStyle = KYEL; g.fillRect(x, y, w, h);
				g.strokeStyle = INK; g.lineWidth = 2; g.strokeRect(x, y, w, h);
				g.fillStyle = INK; g.fillText(txt, f.x, y + h / 2 + 1);
				g.restore();
			}
		}
	}

	// Screen-space finish: Clutch Time red print frame, paper flash on goals.
	drawScreen(g, match, t) {
		if (match.clutch && match.state !== 'fulltime') {
			g.save();
			g.setLineDash([18, 10]);
			g.lineDashOffset = -t * 30;
			g.strokeStyle = RED; g.globalAlpha = 0.6 + 0.3 * Math.sin(t * 4.5);
			g.lineWidth = 6;
			g.strokeRect(5, 5, VIEW.W - 10, VIEW.H - 10);
			g.restore();
		}
		if (this.flash > 0) {
			g.fillStyle = `rgba(244,239,226,${this.flash})`;
			g.fillRect(0, 0, VIEW.W, VIEW.H);
		}
	}
}

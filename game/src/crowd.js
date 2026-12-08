// Geometric print crowd: chevron bands of shoulders under ink heads, painted once into a
// layer; goals send a vermilion/yellow (or indigo/yellow) tide rolling through the stand.
import { VIEW, PITCH, TEAMS, INK, PAPER, RED, INDIGO, YEL, MIS } from './config.js';
import { project, MARGIN } from './camera.js';
import { Rng } from './random.js';

const TAU = Math.PI * 2;
const BANDS = [RED, INDIGO, YEL, RED, PAPER];
const TIDES = [[RED, YEL], [INDIGO, YEL]];
export const STAND_BOTTOM = 172;

export class Crowd {
	constructor() {
		const rng = new Rng(2026);
		this.seats = [];
		for (let i = 3; i >= 0; i--) {
			const y = -3.1 - i, z = 0.95 + i * 0.72;
			for (let x = -26; x <= PITCH.L + 26; x += rng.range(0.82, 0.98)) {
				if (rng.chance(0.05)) continue;
				const p = project(x, y, z);
				this.seats.push({ x: p.x, y: p.y, k: p.k, band: Math.floor((x + i * 1.9 + 60) / 3.8) % 5, arms: rng.chance(0.08), ph: rng.range(0, TAU), flag: rng.chance(0.04) });
			}
		}
	}

	// mode 0: match day; 1 / 2: AKANE / AIRO tide with every arm raised.
	paint(g, mode) {
		const groups = new Map(), heads = new Path2D(), arms = new Path2D();
		for (const s of this.seats) {
			const h = s.k * 1.25, col = mode ? TIDES[mode - 1][s.band % 2] : BANDS[s.band];
			if (!groups.has(col)) groups.set(col, new Path2D());
			const body = groups.get(col);
			body.moveTo(s.x + h * 0.36, s.y - h * 0.35);
			body.ellipse(s.x, s.y - h * 0.35, h * 0.36, h * 0.4, 0, Math.PI, 0);
			body.closePath();
			heads.moveTo(s.x + h * 0.21, s.y - h * 0.95);
			heads.arc(s.x, s.y - h * 0.95, h * 0.21, 0, TAU);
			if (mode || s.arms) for (const d of [-1, 1]) { arms.moveTo(s.x + d * h * 0.3, s.y - h * 0.6); arms.lineTo(s.x + d * h * 0.5, s.y - h * 1.5); }
		}
		g.save();
		g.translate(MIS.x, MIS.y);
		for (const [col, path] of groups) { g.fillStyle = col; g.fill(path); }
		g.restore();
		g.fillStyle = INK;
		g.fill(heads);
		g.strokeStyle = INK;
		g.lineWidth = 1.6;
		g.stroke(arms);
	}

	draw(g, tides, scale, crowd, t) {
		const c = crowd.celebrate;
		if (c <= 0) return;
		// Travelling wave: slices of the tide layer rise as it rolls along the stand.
		const tide = tides[crowd.side === 1 ? 1 : 0], a = Math.min(1, c / 1.2), n = 60, w = (VIEW.W + 2 * MARGIN) / n;
		g.save();
		for (let i = 0; i < n; i++) {
			const wave = Math.max(0, Math.sin(t * 5.5 - i * 0.42));
			g.globalAlpha = a * (0.55 + 0.45 * wave);
			g.drawImage(tide, i * w * scale, 0, w * scale, STAND_BOTTOM * scale, i * w - MARGIN, -wave * 6, w, STAND_BOTTOM);
		}
		g.restore();
		const tm = TEAMS[crowd.side === 1 ? 1 : 0];
		g.strokeStyle = INK;
		for (const s of this.seats) {
			if (!s.flag) continue;
			const fx = s.x + s.k * 0.2, fy = s.y - s.k * 2.3, wv = Math.sin(t * 8 + s.ph) * s.k * 0.3, fw = s.k * 1.5, fh = s.k * 0.8;
			g.lineWidth = 1.2;
			g.beginPath(); g.moveTo(fx, s.y - s.k * 0.6); g.lineTo(fx, fy); g.stroke();
			g.fillStyle = tm.primary;
			g.beginPath();
			g.moveTo(fx, fy);
			g.quadraticCurveTo(fx + fw / 2, fy + wv, fx + fw, fy + wv * 0.4);
			g.lineTo(fx + fw, fy + fh + wv * 0.4);
			g.quadraticCurveTo(fx + fw / 2, fy + fh + wv, fx, fy + fh);
			g.closePath();
			g.fill(); g.stroke();
			g.fillStyle = tm.secondary;
			g.fillRect(fx, fy + fh * 0.4 + wv * 0.5, fw * 0.9, fh * 0.2);
		}
	}
}

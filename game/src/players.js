// Risograph footballers: capsule limbs printed as flat colour (offset by the drum's
// misregistration) under a true-register ink contour, 1.25x poster scale. Plus the flat
// drum shadows, stamina arcs, Perfect Charge ring, press pinch circles, lane-cut crosses,
// pass corridors, name tags and floating callouts.
import { PITCH, TEAMS, FLOW, FONT, MONO, INK, PAPER, RED, INDIGO, YEL, MIS } from './config.js';
import { project } from './camera.js';

const TAU = Math.PI * 2;
const SKIN = ['#F2B999', '#C7845F', '#8A5638', '#E9A882'];
// Full figure height in px per (px per metre).
export const SIZE = 4.1;
const surname = (p) => p.name.split(' ')[1].toUpperCase();
const ell = (g, s, rx) => { g.beginPath(); g.ellipse(s.x, s.y, rx, rx * s.sq, 0, 0, TAU); };
const arc = (g, s, rx, a0, a1) => { g.beginPath(); g.ellipse(s.x, s.y, rx, rx * s.sq, 0, a0, a1); g.stroke(); };
const tagged = []; // name tags placed this frame

// Paper label: ink border, hard offset shadow, monospace caps.
export function label(g, str, x, y, color = INK, size = 13, bg = PAPER) {
	g.font = `700 ${size}px ${MONO}`;
	g.textAlign = 'center'; g.textBaseline = 'middle';
	const w = g.measureText(str).width + size, h = size * 1.5, l = x - w / 2, t = y - h / 2;
	g.fillStyle = INK; g.fillRect(l + 3, t + 3, w, h);
	g.fillStyle = bg; g.fillRect(l, t, w, h);
	g.strokeStyle = INK; g.lineWidth = 2; g.strokeRect(l, t, w, h);
	g.fillStyle = color; g.fillText(str, x, y + 1);
}

// Flat dark-drum shadows skewed to the right of every player.
export function drawShadows(g, match) {
	tagged.length = 0;
	g.save();
	g.globalCompositeOperation = 'multiply';
	g.fillStyle = 'rgba(15,95,82,0.6)';
	for (const p of match.players) {
		const s = project(p.x, p.y, 0), u = s.k * SIZE * (p.dive || p.slideT > 0 ? 0.6 : 1);
		g.save();
		g.translate(s.x, s.y);
		g.transform(1, 0, -1.1, 0.28, 0, 0);
		g.beginPath(); g.ellipse(0, -u * 0.45, u * 0.15, u * 0.47, 0, 0, TAU); g.fill();
		g.restore();
	}
	g.restore();
}

// Under-feet layer: ON FIRE ring, controlled-player ring, stamina arc, Perfect Charge ring.
export function drawRings(g, match, t) {
	const [lo, hi] = FLOW.sweet, a0 = -Math.PI / 2;
	for (const p of match.players) {
		const s = project(p.x, p.y, 0), rx = s.k * 1.05;
		if (p.fire) {
			g.setLineDash([6, 5]); g.lineDashOffset = -t * 20;
			g.strokeStyle = RED; g.lineWidth = 3; ell(g, s, rx * 1.55); g.stroke();
			g.setLineDash([]);
		}
		if (p.human) {
			g.lineWidth = 6.5; g.strokeStyle = INK; ell(g, s, rx * 1.3); g.stroke();
			g.lineWidth = 3.5; g.strokeStyle = YEL; ell(g, s, rx * 1.3); g.stroke();
		}
		const st = Math.max(0.02, p.stamina);
		g.lineWidth = 3; g.strokeStyle = 'rgba(20,24,31,0.4)'; ell(g, s, rx); g.stroke();
		g.strokeStyle = st > 0.6 ? PAPER : st > 0.32 ? YEL : RED;
		arc(g, s, rx, a0, a0 + TAU * st);
		if (p.charge > 0) {
			const R = rx * 1.8, c = p.charge, sweet = c >= lo && c <= hi;
			g.lineWidth = 8.5; g.strokeStyle = INK; ell(g, s, R); g.stroke();
			g.lineWidth = 5; g.strokeStyle = PAPER; ell(g, s, R); g.stroke();
			g.strokeStyle = YEL; arc(g, s, R, a0 + TAU * lo, a0 + TAU * hi);
			g.lineWidth = 3.4; g.strokeStyle = sweet ? INK : RED; arc(g, s, R, a0, a0 + TAU * c);
			if (sweet) label(g, 'PERFECT!', s.x, s.y + R * s.sq + 16, INK, 12, YEL);
		}
	}
}

function line(g, pts, color, width) {
	g.strokeStyle = color; g.lineWidth = width;
	g.beginPath();
	pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
	g.stroke();
}

function dashed(g, a, b, color, width, lift = 0, t = 0) {
	const pts = [];
	for (let i = 0; i <= 20; i++) {
		const f = i / 20, p = project(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, lift * 4 * f * (1 - f));
		pts.push([p.x, p.y]);
	}
	g.setLineDash([10, 7]); g.lineDashOffset = -t * 30;
	line(g, pts, color, width);
	g.setLineDash([]);
}

function arrow(g, a, b, color, size) {
	const p = project(b.x, b.y, 0), q = project(a.x + (b.x - a.x) * 0.9, a.y + (b.y - a.y) * 0.9, 0), ang = Math.atan2(p.y - q.y, p.x - q.x);
	g.fillStyle = color;
	g.beginPath();
	for (const d of [0, 2.5, -2.5]) g.lineTo(p.x + Math.cos(ang + d) * size, p.y + Math.sin(ang + d) * size);
	g.fill();
}

// Pass corridor: a flat drum band, ink dashes (arched for lofted balls), arrowhead, landing ring.
function corridor(g, a, b, col, lift, t) {
	const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, nx = (-dy / d) * 0.6, ny = (dx / d) * 0.6;
	g.save();
	g.translate(MIS.x, MIS.y);
	g.globalCompositeOperation = 'multiply';
	g.globalAlpha = 0.6;
	g.fillStyle = col;
	g.beginPath();
	for (const [x, y] of [[a.x + nx * 0.3, a.y + ny * 0.3], [b.x + nx, b.y + ny], [b.x - nx, b.y - ny], [a.x - nx * 0.3, a.y - ny * 0.3]]) { const p = project(x, y, 0); g.lineTo(p.x, p.y); }
	g.fill();
	g.restore();
	dashed(g, a, b, INK, 2.6, lift, t);
	arrow(g, a, b, INK, 11);
	const pb = project(b.x, b.y, 0);
	g.lineWidth = 2.5; g.strokeStyle = INK;
	ell(g, pb, pb.k * (0.85 + 0.12 * Math.sin(t * 10))); g.stroke();
}

// Ink cross with a red drum underneath: a cut passing lane.
function cross(g, c, r) {
	g.lineCap = 'square';
	for (const [col, w, o] of [[RED, 7, MIS.x], [INK, 3.4, 0]]) {
		line(g, [[c.x - r + o, c.y - r + o], [c.x + r + o, c.y + r + o]], col, w);
		line(g, [[c.x + r + o, c.y - r + o], [c.x - r + o, c.y + r + o]], col, w);
	}
	g.lineCap = 'round';
}

// Runs, lane cuts, the pressing pinch and pass corridors.
export function drawTactics(g, match, t) {
	g.lineCap = 'round';
	for (const p of match.players) {
		if (p.cut) {
			const { from, to, x, y } = p.cut;
			dashed(g, from, to, 'rgba(230,57,40,0.9)', 2.4, 0, t);
			cross(g, project(x, y, 0), 9);
		}
		if (!p.runTarget || p.hasBall || Math.hypot(p.runTarget.x - p.x, p.runTarget.y - p.y) < 2.5) continue;
		const col = p.team === 0 ? RED : INDIGO;
		dashed(g, p, p.runTarget, col, 2.6, 0, t);
		arrow(g, p, p.runTarget, col, 10);
	}
	const victim = match.ball.owner || (match.guide && match.guide.mate);
	const pressers = victim ? match.teams[1 - victim.team].players.filter((p) => p.pressing && Math.hypot(p.x - victim.x, p.y - victim.y) < 9) : [];
	if (pressers.length) {
		const pinch = pressers.length > 1, s = project(victim.x, victim.y, 0);
		if (pinch) {
			g.save();
			g.globalCompositeOperation = 'multiply';
			g.fillStyle = 'rgba(230,57,40,0.24)';
			g.beginPath(); g.moveTo(s.x, s.y);
			for (const p of pressers) { const q = project(p.x, p.y, 0); g.lineTo(q.x, q.y); }
			g.fill();
			g.restore();
		}
		for (const p of pressers) {
			const q = project(p.x, p.y, 0);
			line(g, [[q.x, q.y], [s.x, s.y]], INK, pinch ? 3 : 2);
			arrow(g, p, { x: p.x + (victim.x - p.x) * 0.72, y: p.y + (victim.y - p.y) * 0.72 }, RED, 9);
		}
		for (const r of pinch ? [1.55, 2.2] : [1.7]) {
			g.lineWidth = pinch ? 6 : 4; g.strokeStyle = RED;
			g.beginPath(); g.ellipse(s.x + MIS.x, s.y + MIS.y, r * s.k, r * s.k * s.sq, 0, 0, TAU); g.stroke();
			g.lineWidth = 2.2; g.strokeStyle = INK; ell(g, s, r * s.k); g.stroke();
		}
		if (pinch) label(g, 'DOUBLE PRESS', s.x, s.y + s.k * 2.2 * s.sq + 18, PAPER, 13, RED);
	}
	const pv = match.preview, gd = match.guide;
	if (pv && match.control && match.control.hasBall) corridor(g, match.control, pv, pv.through ? RED : YEL, 0, t);
	if (gd) corridor(g, gd.from, gd.to, gd.team === 0 ? YEL : INDIGO, gd.lofted ? 3 : 0, t);
}

// Leg / arm angles (0 = hanging straight down, + = swung toward the facing side).
function limbs(pose, ph, a) {
	if (pose === 'kick') return { lt: -0.4, lk: 0.3, rt: 1.5, rk: 0.1, la: -1.4, ra: 1.1 };
	if (pose === 'dive') return { lt: 0.25, lk: 0.6, rt: -0.3, rk: 0.4, la: 3, ra: 2.7 };
	if (pose === 'slide') return { lt: 1.3, lk: 0.1, rt: 0.7, rk: 1.2, la: -0.7, ra: 1.7 };
	const s = Math.sin(ph), c = Math.cos(ph);
	if (pose === 'cheer') return { lt: s * 0.3, rt: -s * 0.3, lk: 0.3, rk: 0.3, la: 2.7 + s * 0.15, ra: 2.9 - s * 0.15 };
	return { lt: s * a, rt: -s * a, lk: Math.max(0, -c) * 1.4 * a + 0.15, rk: Math.max(0, c) * 1.4 * a + 0.15, la: -s * a * 1.2 + 0.25, ra: s * a * 1.2 - 0.25 };
}

// Adds a capsule (two semicircles joined by straight sides) to the current path.
function cap(g, x1, y1, x2, y2, r) {
	const a = Math.atan2(y2 - y1, x2 - x1), h = Math.PI / 2;
	g.moveTo(x1 + Math.cos(a + h) * r, y1 + Math.sin(a + h) * r);
	g.arc(x1, y1, r, a + h, a + h * 3);
	g.arc(x2, y2, r, a - h, a + h);
	g.closePath();
}

// One figure, origin at the feet. Each part: colour drum (offset) then the ink contour.
export function drawPlayer(g, p, match, t) {
	const team = TEAMS[p.team], s = project(p.x, p.y, 0), u = s.k * SIZE, U = u / 7.4, gk = p.isGK;
	const shirt = gk ? team.keeper : team.primary, skin = SKIN[(p.num * 3 + p.team) % 4];
	const sp = Math.hypot(p.vx, p.vy), dir = Math.cos(p.face) >= 0 ? 1 : -1;
	const cheer = p.celebrate > 0 || (match.state === 'fulltime' && match.summary && match.summary.winner === p.team);
	const slide = !gk && (p.slideT > 0 || (p.lungeT > 0 && !p.hasBall));
	const pose = p.dive ? 'dive' : slide ? 'slide' : p.kickT > 0 ? 'kick' : cheer ? 'cheer' : 'run';
	const Lb = limbs(pose, p.anim * 2.3 + (cheer ? t * 9 : 0), Math.min(1, sp / 6) * 0.85);
	const mx = MIS.x * 0.8 * dir, my = MIS.y * 0.8;
	const hipY = -U * 3.6, shY = -U * 5.9, headY = -U * 6.85;
	const part = (build, col) => {
		g.save(); g.translate(mx, my); g.beginPath(); build(); g.fillStyle = col; g.fill(); g.restore();
		g.beginPath(); build(); g.stroke();
	};
	g.save();
	g.translate(s.x, s.y);
	if (p.dive) {
		const a = Math.min(1, p.dive.t / 0.2);
		g.translate(0, -U * 1.6 * a);
		g.rotate((p.x > PITCH.L / 2 ? -1 : 1) * 1.25 * a);
	} else if (slide) {
		g.translate(-dir * U * 1.2, -U * 0.2);
		g.rotate(-dir * 1.25);
	} else if (cheer) g.translate(0, -Math.abs(Math.sin(t * 9 + p.num)) * U * 0.7);
	else g.rotate(dir * Math.min(1, sp / 7) * 0.12);
	g.scale(dir, 1);
	// Fine 1.4px ink contour so the kit colour, not the outline, carries the figure at thumbnail size.
	const lw = Math.max(1.1, U * 0.16);
	g.strokeStyle = INK; g.lineWidth = lw; g.lineJoin = g.lineCap = 'round';

	const leg = (ang, knee) => {
		const kx = Math.sin(ang) * U * 1.85, ky = hipY + Math.cos(ang) * U * 1.85;
		const fx = kx + Math.sin(ang - knee) * U * 1.85, fy = ky + Math.cos(ang - knee) * U * 1.85;
		part(() => cap(g, 0, hipY, kx, ky, U * 0.53), skin);
		part(() => cap(g, kx, ky, fx, fy, U * 0.45), gk ? team.keeper : team.socks);
		part(() => cap(g, fx - U * 0.12, fy, fx + U * 0.6, fy + U * 0.04, U * 0.37), INK);
	};
	const arm = (ang) => {
		const sy = shY + U * 0.3, ex = Math.sin(ang) * U * 1.2, ey = sy + Math.cos(ang) * U * 1.35;
		const hx = ex + Math.sin(ang - 0.9) * U * 1.25, hy = ey + Math.cos(ang - 0.9) * U * 1.25;
		part(() => cap(g, 0, sy, ex, ey, U * 0.42), shirt);
		part(() => cap(g, ex, ey, hx, hy, U * 0.34), skin);
		if (gk) part(() => g.arc(hx, hy, U * 0.42, 0, TAU), '#FFFFFF');
	};
	leg(Lb.rt, Lb.rk);
	arm(Lb.ra);
	part(() => { g.moveTo(-U * 1.13, hipY - U * 0.5); g.lineTo(U * 1.13, hipY - U * 0.5); g.lineTo(U * 1.25, hipY + U * 0.8); g.lineTo(-U * 1.25, hipY + U * 0.8); g.closePath(); }, gk ? team.keeperShorts : team.shorts);
	// Torso with the kit pattern printed inside it: AKANE white pinstripes, AIRO cobalt hoops.
	const torso = () => { g.moveTo(-U * 1.31, shY); g.quadraticCurveTo(0, shY - U * 0.45, U * 1.31, shY); g.lineTo(U * 1.08, hipY - U * 0.3); g.lineTo(-U * 1.08, hipY - U * 0.3); g.closePath(); };
	g.save();
	g.translate(mx, my);
	g.beginPath(); torso();
	g.fillStyle = shirt; g.fill();
	g.clip();
	g.fillStyle = gk ? INK : team.secondary;
	if (gk) g.fillRect(-U * 1.5, shY + U * 0.35, U * 3, U * 0.3);
	else if (p.team === 0) for (let i = -2; i <= 2; i++) g.fillRect(i * U * 0.6 - U * 0.12, shY - U, U * 0.24, U * 3);
	else for (let j = 0; j < 2; j++) g.fillRect(-U * 1.5, shY + U * 0.45 + j * U * 0.8, U * 3, U * 0.24);
	g.restore();
	g.beginPath(); torso(); g.stroke();
	g.save();
	g.scale(dir, 1);
	g.font = `${Math.round(Math.max(8, U * 1.5))}px ${FONT}`;
	g.textAlign = 'center'; g.textBaseline = 'alphabetic';
	g.lineWidth = Math.max(1, U * 0.16);
	g.strokeText(String(p.num), 0, -U * 4.2);
	g.fillStyle = gk ? PAPER : team.num;
	g.fillText(String(p.num), 0, -U * 4.2);
	g.restore();
	g.lineWidth = lw;
	leg(Lb.lt, Lb.lk);
	arm(Lb.la);
	part(() => g.arc(U * 0.1, headY, U * 0.66, 0, TAU), skin);
	const style = (p.idx + p.team * 2) % 3;
	part(() => {
		g.arc(0, headY - U * 0.14, U * 0.68, Math.PI * 1.02, Math.PI * 2.02); g.closePath();
		if (style === 1) { g.moveTo(-U * 0.2, headY - U * 0.7); g.lineTo(U * 0.15, headY - U * 1.25); g.lineTo(U * 0.45, headY - U * 0.62); }
		if (style === 2) { g.moveTo(-U * 0.3, headY - U * 0.5); g.arc(-U * 0.6, headY - U * 0.5, U * 0.3, 0, TAU); }
	}, INK);
	g.fillStyle = INK;
	g.beginPath(); g.arc(U * 0.48, headY + U * 0.02, Math.max(0.8, U * 0.1), 0, TAU); g.fill();
	g.restore();

	if (p.human || p.hasBall) {
		const top = s.y - u * 1.04 - 6, b = Math.sin(t * 6) * 2, chain = match.flow.chain[p.team];
		if (p.human) {
			g.fillStyle = YEL; g.strokeStyle = INK; g.lineWidth = 2;
			g.beginPath(); g.moveTo(s.x - 8, top - 12 + b); g.lineTo(s.x + 8, top - 12 + b); g.lineTo(s.x, top - 1 + b); g.closePath(); g.fill(); g.stroke();
		}
		// Overlapping tags (width-aware) step up a full row with clear air between them.
		const text = `${p.num} ${surname(p)}${p.hasBall && chain >= 2 ? ` ·CHAIN×${chain}` : ''}`;
		g.font = `700 12px ${MONO}`;
		const w = g.measureText(text).width + 12;
		let ly = top - (p.human ? 26 : 12);
		for (let k = 0; k < 3; k++) for (const q of tagged) if (Math.abs(q.x - s.x) < (q.w + w) / 2 + 14 && Math.abs(q.y - ly) < 34) ly = q.y - 36;
		tagged.push({ x: s.x, y: ly, w });
		label(g, text, s.x, ly, INK, 12, p.hasBall && chain >= FLOW.chain ? YEL : PAPER);
	}
}

// Floating callouts ("3-PASS CHAIN", "PRESS WIN"): yellow drum fill under an ink outline.
export function drawTags(g, tags, dt) {
	for (let i = tags.length - 1; i >= 0; i--) {
		const tg = tags[i];
		if ((tg.age += dt) > tg.life) { tags.splice(i, 1); continue; }
		const p = project(tg.x, tg.y, 4.6 + tg.age * 0.5), pop = 0.6 + 0.4 * Math.min(1, tg.age / 0.18);
		g.save();
		g.globalAlpha = Math.min(1, (tg.life - tg.age) / 0.5);
		g.translate(p.x, p.y);
		g.rotate(-0.07);
		g.scale(pop, pop);
		g.font = `italic ${tg.size}px ${FONT}`;
		g.textAlign = 'center'; g.textBaseline = 'middle';
		g.lineJoin = 'round';
		g.fillStyle = PAPER; g.fillText(tg.text, 0, 0);
		g.fillStyle = tg.color; g.fillText(tg.text, MIS.x, MIS.y);
		g.strokeStyle = INK; g.lineWidth = 2.4; g.strokeText(tg.text, 0, 0);
		g.restore();
	}
}

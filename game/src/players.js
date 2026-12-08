// Layered 2.5D arcade footballers in five readable poses, plus stamina arcs, the Perfect
// Charge ring, press pinch rings, lane cuts, pass corridors and name tags.
import { PITCH, TEAMS, FLOW, FONT } from './config.js';
import { project } from './camera.js';

const TAU = Math.PI * 2;
const SKIN = ['#8d5524', '#c68642', '#e0ac69', '#f1c27d', '#5a3825', '#ffdbac'];
const HAIR = ['#1a1209', '#3b2412', '#0d0d0d', '#6b4423', '#c9a15b', '#24160c'];
const OL = 'rgba(8,10,18,0.72)';
const ell = (g, s, rx) => { g.beginPath(); g.ellipse(s.x, s.y, rx, rx * s.sq, 0, 0, TAU); };
const arc = (g, s, rx, a0, a1) => { g.beginPath(); g.ellipse(s.x, s.y, rx, rx * s.sq, 0, a0, a1); g.stroke(); };
const surname = (p) => p.name.split(' ')[1].toUpperCase();
const seg = (g, pts, color, w) => { g.strokeStyle = color; g.lineWidth = w; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
const lerp = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
const dot = (g, x, y, r, color) => { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
const text = (g, font) => { g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; };

const tagged = []; // name tags drawn this frame

// Soft contact shadows under every player.
export function drawShadows(g, match) {
	tagged.length = 0;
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
	const [lo, hi] = FLOW.sweet, a0 = -Math.PI / 2;
	for (const p of match.players) {
		const s = project(p.x, p.y, 0), rx = s.k * 0.95;
		g.save();
		if (p.fire) {
			g.globalCompositeOperation = 'lighter';
			const grd = g.createRadialGradient(s.x, s.y, 0, s.x, s.y, rx * 1.6);
			grd.addColorStop(0, `rgba(255,170,60,${0.35 + 0.15 * Math.sin(t * 14 + p.num)})`);
			grd.addColorStop(1, 'rgba(255,90,20,0)');
			g.fillStyle = grd;
			ell(g, s, rx * 1.6); g.fill();
			g.globalCompositeOperation = 'source-over';
		}
		if (p.human) {
			g.shadowColor = '#FFD166'; g.shadowBlur = 12;
			g.strokeStyle = `rgba(255,226,140,${0.75 + 0.25 * Math.sin(t * 6)})`; g.lineWidth = 2.6;
			ell(g, s, rx * 1.25); g.stroke();
		}
		g.restore();
		const st = Math.max(0.02, p.stamina);
		g.lineWidth = p.human ? 4.5 : 3.6;
		g.strokeStyle = 'rgba(0,0,0,0.55)';
		ell(g, s, rx); g.stroke();
		g.strokeStyle = st > 0.6 ? '#46F28A' : st > 0.32 ? '#FFC94A' : '#FF4B4B';
		arc(g, s, rx, a0, a0 + TAU * st);
		if (p.charge > 0) {
			const R = rx * 1.75, c = p.charge, sweet = c >= lo && c <= hi;
			g.lineWidth = 7;
			g.strokeStyle = 'rgba(0,0,0,0.5)';
			ell(g, s, R); g.stroke();
			g.strokeStyle = 'rgba(255,214,90,0.55)';
			arc(g, s, R, a0 + TAU * lo, a0 + TAU * hi);
			g.save();
			g.shadowColor = sweet ? '#FFE27A' : '#FF8A3D'; g.shadowBlur = sweet ? 22 : 10; g.lineWidth = 5;
			g.strokeStyle = sweet ? '#FFE680' : c > hi ? '#FF4B4B' : '#FF8A3D';
			arc(g, s, R, a0, a0 + TAU * c);
			g.restore();
			if (sweet) label(g, 'PERFECT', s.x, s.y + R * s.sq + 14, '#FFE680', 13);
		}
	}
}

function label(g, str, x, y, color, size = 14) {
	text(g, `900 ${size}px ${FONT}`);
	const w = g.measureText(str).width + size;
	g.fillStyle = 'rgba(5,9,20,0.85)';
	g.beginPath(); g.roundRect(x - w / 2, y - size * 0.75, w, size * 1.5, 4); g.fill();
	g.fillStyle = color;
	g.fillText(str, x, y + 1);
}

function dashed(g, a, b, color, width, lift = 0, t = 0) {
	g.setLineDash([9, 7]);
	g.lineDashOffset = -t * 30;
	const pts = [];
	for (let i = 0; i <= 20; i++) {
		const f = i / 20, p = project(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, lift * 4 * f * (1 - f));
		pts.push([p.x, p.y]);
	}
	seg(g, pts, color, width);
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
	g.strokeStyle = `rgb(${rgb})`;
	g.lineWidth = 2.5;
	ell(g, pb, pb.k * (0.85 + 0.15 * Math.sin(t * 10))); g.stroke();
}

// Runs, lane cuts, pressing pinch and pass corridors.
export function drawTactics(g, match, t) {
	for (const p of match.players) {
		if (p.cut) {
			const { from, to, x, y } = p.cut, c = project(x, y, 0), r = 7;
			dashed(g, from, to, 'rgba(255,96,70,0.75)', 2.4, 0, t);
			seg(g, [[c.x - r, c.y - r], [c.x + r, c.y + r]], '#FF5A46', 3.5);
			seg(g, [[c.x + r, c.y - r], [c.x - r, c.y + r]], '#FF5A46', 3.5);
		}
		if (!p.runTarget || p.hasBall || Math.hypot(p.runTarget.x - p.x, p.runTarget.y - p.y) < 2.5) continue;
		const col = p.team === 0 ? 'rgba(255,209,102,0.9)' : 'rgba(127,232,255,0.9)';
		dashed(g, p, p.runTarget, col, 2.6, 0, t);
		arrow(g, p, p.runTarget, col, 10);
	}
	const victim = match.ball.owner || (match.guide && match.guide.mate);
	const pressers = victim ? match.teams[1 - victim.team].players.filter((p) => p.pressing && Math.hypot(p.x - victim.x, p.y - victim.y) < 9) : [];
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
		g.shadowColor = g.strokeStyle = col;
		g.shadowBlur = 14;
		g.lineWidth = pinch ? 4 : 2.6;
		g.setLineDash([12, 6]);
		g.lineDashOffset = t * 24;
		for (const r of pinch ? [1.5, 2.15] : [1.7]) { ell(g, s, r * s.k); g.stroke(); }
		g.setLineDash([]);
		for (const p of pressers) {
			const q = project(p.x, p.y, 0);
			seg(g, [[q.x, q.y], [s.x, s.y]], col, pinch ? 3.5 : 2);
			arrow(g, p, { x: p.x + (victim.x - p.x) * 0.72, y: p.y + (victim.y - p.y) * 0.72 }, col, 9);
		}
		g.restore();
		if (pinch) label(g, 'DOUBLE PRESS', s.x, s.y + s.k * 2.15 * s.sq + 16, '#FF8A70', 15);
	}
	const pv = match.preview, gd = match.guide;
	if (pv && match.control && match.control.hasBall) corridor(g, match.control, pv, pv.through ? '124,255,178' : '255,209,102', 0, t);
	if (gd) corridor(g, gd.from, gd.to, gd.team === 0 ? '255,209,102' : '127,232,255', gd.lofted ? 3 : 0, t);
}

// One 2.5D footballer, origin at the feet, u = full height in px. Painter's order:
// legs, shorts, far arm, torso + kit + number, near arm, head, hair, face, floodlight glint.
export function drawPlayer(g, p, match, t) {
	const team = TEAMS[p.team], s = project(p.x, p.y, 0), u = s.k * 3.3, gk = p.isGK;
	const shirt = gk ? team.keeper : team.primary, trim = gk ? team.keeperTrim : team.secondary;
	const skin = SKIN[(p.num * 3 + p.team) % 6], hair = HAIR[(p.num + p.team * 2) % 6];
	const sp = Math.hypot(p.vx, p.vy), dir = Math.cos(p.face) >= 0 ? 1 : -1, back = Math.sin(p.face) < -0.35;
	const swing = Math.sin(p.anim * 2.3) * Math.min(1, sp / 3);
	const celebrate = p.celebrate > 0 || (match.state === 'fulltime' && match.summary && match.summary.winner === p.team);
	const kick = p.kickT > 0 ? Math.min(1, p.kickT / 0.2) : 0;
	const slide = !gk && (p.slideT > 0 || (p.lungeT > 0 && !p.hasBall));
	const lw = Math.max(1.2, u * 0.02);
	g.save();
	g.translate(s.x, s.y);
	if (p.dive) {
		const a = Math.min(1, p.dive.t / 0.2);
		g.translate(0, -u * 0.22 * a);
		g.rotate((p.x > PITCH.L / 2 ? -1 : 1) * 1.2 * a);
	} else if (slide) {
		g.translate(0, -u * 0.04);
		g.rotate(-dir * 0.85);
	} else if (celebrate) g.translate(0, -Math.abs(Math.sin(t * 9 + p.num)) * u * 0.08);
	else g.rotate(dir * (kick ? -0.12 : Math.min(1, sp / 7) * (sp > 7 ? 0.3 : 0.15)));
	g.lineCap = g.lineJoin = 'round';

	// Legs: thigh and shin with a bent knee, contrast socks with a hooped band, boots.
	const lw2 = u * 0.085;
	for (const side of [-dir, dir]) {
		const lead = side === dir, dk = lead ? 0 : -0.22, h = [side * u * 0.075, -u * 0.32];
		let f = [side * u * 0.06 + swing * side * dir * u * 0.2, -Math.max(0, swing * side) * u * 0.08], k = null;
		if (kick && lead) { f = [dir * u * 0.36, -u * 0.26 * kick]; k = [dir * u * 0.2, -u * 0.27]; }
		else if (slide) { f = lead ? [dir * u * 0.42, -u * 0.05] : [-dir * u * 0.12, 0]; k = [dir * u * (lead ? 0.22 : 0.04), -u * 0.16]; }
		k = k || [(h[0] + f[0]) / 2 + dir * u * 0.035, (h[1] + f[1]) / 2];
		const sk = lerp(k, f, 0.28), toe = [f[0] + dir * u * 0.075, f[1]];
		seg(g, [h, k, f], OL, lw2 * 1.4);
		seg(g, [f, toe], OL, lw2 * 1.3);
		seg(g, [h, k, f], shade(skin, dk), lw2);
		seg(g, [sk, f], shade(gk ? shirt : team.socks, dk), lw2 * 1.04);
		seg(g, [sk, lerp(sk, f, 0.25)], gk ? trim : team.primary, lw2 * 1.06);
		seg(g, [f, toe], shade(team.boots, dk), lw2 * 0.95);
	}

	// Shorts with a side stripe.
	g.fillStyle = gk ? '#14161c' : team.shorts;
	g.beginPath();
	for (const [x, y] of [[-0.17, -0.41], [0.17, -0.41], [0.195, -0.27], [0.03, -0.27], [0, -0.31], [-0.03, -0.27], [-0.195, -0.27]]) g.lineTo(x * u, y * u);
	g.closePath(); g.fill();
	g.strokeStyle = OL; g.lineWidth = lw; g.stroke();
	for (const x of [-1, 1]) seg(g, [[x * u * 0.175, -u * 0.39], [x * u * 0.19, -u * 0.29]], trim, u * 0.022);

	// Arms: pumping, spread for a strike, raised to celebrate, stretched on a dive.
	const arm = (side) => {
		const S = [side * u * 0.2, -u * 0.61], wa = u * 0.07;
		let H = [side * u * 0.24 - swing * side * dir * u * 0.16, -u * 0.4], E = null;
		if (celebrate) { H = [side * u * 0.3, -u * 1.06]; E = [side * u * 0.3, -u * 0.84]; }
		else if (p.dive) { H = [side * u * 0.07, -u * 1.22]; E = [side * u * 0.14, -u * 0.92]; }
		else if (kick || slide) { H = [side * u * 0.42, -u * 0.6]; E = [side * u * 0.3, -u * 0.66]; }
		E = E || [(S[0] + H[0]) / 2 + side * u * 0.05, (S[1] + H[1]) / 2 + u * 0.02];
		seg(g, [S, E, H], OL, wa * 1.45);
		seg(g, [E, H], gk ? shirt : skin, wa);
		seg(g, [S, E], shirt, wa * 1.2);
		if (!gk && p.num % 3 === 0) seg(g, [lerp(E, H, 0.62), lerp(E, H, 0.8)], trim, wa * 1.15);
		if (gk) { dot(g, H[0], H[1], wa * 1.1, OL); dot(g, H[0], H[1], wa * 0.95, '#F6F8FC'); seg(g, [lerp(E, H, 0.7), lerp(E, H, 0.8)], trim, wa * 1.2); }
		else dot(g, H[0], H[1], wa * 0.62, skin);
	};
	arm(-dir);

	// Torso: broad trapezoid, kit pattern, floodlit shading, collar and number.
	const tw = u * 0.235, ww = u * 0.17, y0 = -u * 0.67, y1 = -u * 0.37, r = u * 0.07;
	const body = new Path2D();
	body.moveTo(-ww, y1); body.lineTo(-tw, y0 + r); body.quadraticCurveTo(-tw, y0, -tw + r, y0);
	body.lineTo(tw - r, y0); body.quadraticCurveTo(tw, y0, tw, y0 + r); body.lineTo(ww, y1);
	body.closePath();
	g.fillStyle = shirt; g.fill(body);
	g.save();
	g.clip(body);
	g.fillStyle = trim;
	if (gk) seg(g, [[-tw, y0 + u * 0.08], [0, y0 + u * 0.17], [tw, y0 + u * 0.08]], trim, u * 0.06);
	else if (p.team === 0) for (let i = -2; i <= 2; i++) g.fillRect(i * u * 0.095 - u * 0.018, y0, u * 0.036, y1 - y0);
	else {
		g.beginPath(); g.moveTo(-tw, y0 + u * 0.02); g.lineTo(-tw + u * 0.13, y0); g.lineTo(tw, y1 - u * 0.1); g.lineTo(tw, y1 + u * 0.02); g.closePath();
		g.fill(); g.strokeStyle = 'rgba(232,247,255,0.75)'; g.lineWidth = u * 0.014; g.stroke();
	}
	const lit = g.createLinearGradient(-tw, y0, tw, y1);
	lit.addColorStop(0, 'rgba(255,255,255,0.32)');
	lit.addColorStop(0.45, 'rgba(255,255,255,0)');
	lit.addColorStop(1, 'rgba(0,0,0,0.45)');
	g.fillStyle = lit;
	g.fillRect(-tw, y0, tw * 2, y1 - y0);
	g.restore();
	g.strokeStyle = OL; g.lineWidth = lw; g.stroke(body);
	seg(g, back ? [[-u * 0.06, y0], [u * 0.06, y0]] : [[-u * 0.06, y0], [0, y0 + u * 0.06], [u * 0.06, y0]], trim, u * 0.024);
	const num = String(p.num), nx = back ? 0 : dir * u * 0.08, ny = back ? -u * 0.51 : -u * 0.56;
	text(g, `900 ${Math.round(u * (back ? 0.21 : 0.115))}px ${FONT}`);
	g.lineWidth = Math.max(2, u * 0.03);
	g.strokeStyle = p.team === 0 ? 'rgba(60,8,0,0.9)' : 'rgba(0,20,40,0.9)';
	g.strokeText(num, nx, ny);
	g.fillStyle = '#fff';
	g.fillText(num, nx, ny);
	arm(dir);

	// Head: neck, shaded skull, ear, one of seven original hair styles, face, glint.
	const hx = dir * u * 0.015, hy = -u * 0.83, rx = u * 0.145, ry = u * 0.158, style = (p.idx * 5 + p.team * 2) % 7;
	const cap = (x, y, ex, ey, a0 = Math.PI, a1 = TAU) => { g.beginPath(); g.ellipse(x, y, ex, ey, 0, a0, a1); g.fill(); };
	g.fillStyle = shade(skin, -0.25);
	g.fillRect(-u * 0.04, -u * 0.73, u * 0.08, u * 0.08);
	g.fillStyle = hair;
	if (style === 6) { g.beginPath(); g.roundRect(hx - dir * rx * 0.85 - rx * 0.6, hy - ry * 0.3, rx * 1.2, ry * 1.25, rx * 0.4); g.fill(); }
	const sk = g.createRadialGradient(hx - rx * 0.35, hy - ry * 0.45, rx * 0.1, hx, hy, ry * 1.1);
	sk.addColorStop(0, shade(skin, 0.28));
	sk.addColorStop(1, shade(skin, -0.22));
	g.fillStyle = sk;
	cap(hx, hy, rx, ry, 0);
	g.strokeStyle = OL; g.lineWidth = lw; g.stroke();
	g.fillStyle = hair;
	if (back) cap(hx, hy - ry * 0.05, rx * 1.02, ry * 0.98, 0);
	if (style === 5) {
		g.globalAlpha = 0.45; cap(hx, hy - ry * 0.2, rx, ry * 0.8); g.globalAlpha = 1;
		g.beginPath();
		for (let i = 0; i < 4; i++) { const x = hx + (i - 1.5) * rx * 0.34 - dir * rx * 0.1; g.moveTo(x - rx * 0.16, hy - ry * 0.8); g.lineTo(x - dir * rx * 0.1, hy - ry * (1.38 - Math.abs(i - 1.5) * 0.12)); g.lineTo(x + rx * 0.16, hy - ry * 0.8); }
		g.fill();
	} else {
		cap(hx, hy - ry * 0.14, rx * 1.05, ry * 0.94);
		if (!back) cap(hx - dir * rx * 0.48, hy - ry * 0.1, rx * 0.6, ry * 0.72, 0);
		if (style === 1) for (let a = -2.7; a < -0.3; a += 0.55) dot(g, hx + Math.cos(a) * rx * 0.86, hy + Math.sin(a) * ry * 0.86, rx * 0.36, hair);
		if (style === 3 && !back) { g.beginPath(); g.moveTo(hx - dir * rx * 0.6, hy - ry * 0.92); g.quadraticCurveTo(hx + dir * rx * 1.35, hy - ry * 1.12, hx + dir * rx * 0.98, hy - ry * 0.22); g.lineTo(hx + dir * rx * 0.1, hy - ry * 0.55); g.fill(); }
		if (style === 4) dot(g, hx - dir * rx * 0.55, hy - ry * 0.98, rx * 0.34, hair);
		if (style === 2) {
			g.strokeStyle = p.team ? '#E8F7FF' : '#FFD166'; g.lineWidth = u * 0.034;
			g.beginPath(); g.moveTo(hx - rx * 1.02, hy - ry * 0.36); g.quadraticCurveTo(hx, hy - ry * 0.18, hx + rx * 1.02, hy - ry * 0.36); g.stroke();
		}
	}
	if (!back) {
		dot(g, hx - dir * rx * 0.15, hy + ry * 0.1, u * 0.035, shade(skin, -0.12));
		dot(g, hx + dir * rx * 0.45, hy, Math.max(1.1, u * 0.018), '#10131c');
		seg(g, [[hx + dir * rx * 0.24, hy - ry * 0.28], [hx + dir * rx * 0.64, hy - ry * 0.22]], hair, Math.max(1, u * 0.015));
		if (celebrate) dot(g, hx + dir * rx * 0.5, hy + ry * 0.45, u * 0.026, '#3a0d0d');
	}
	g.fillStyle = 'rgba(255,255,255,0.42)';
	g.beginPath(); g.ellipse(hx - rx * 0.25, hy - ry * 0.72, rx * 0.34, ry * 0.13, -0.2, 0, TAU); g.fill();
	g.restore();

	if (p.human || p.hasBall) {
		const top = s.y - u * 1.02 - 6, b = Math.sin(t * 6) * 2, chain = match.flow.chain[p.team];
		if (p.human) {
			g.fillStyle = '#FFD166';
			g.beginPath(); g.moveTo(s.x - 8, top - 11 + b); g.lineTo(s.x + 8, top - 11 + b); g.lineTo(s.x, top - 1 + b); g.fill();
		}
		// Overlapping tags step up a row.
		let ly = top - (p.human ? 24 : 12);
		for (const q of tagged) if (Math.abs(q.x - s.x) < 90 && Math.abs(q.y - ly) < 24) ly = q.y - 24;
		tagged.push({ x: s.x, y: ly });
		label(g, `${p.num} ${surname(p)}${p.hasBall && chain >= 2 ? `  ·  CHAIN ×${chain}` : ''}`, s.x, ly, p.hasBall && chain >= FLOW.chain ? '#FFE27A' : '#fff', 13);
	}
}

function shade(hex, amt) {
	const n = parseInt(hex.slice(1), 16), f = (c) => Math.round(c + amt * (amt > 0 ? 255 - c : c));
	return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

// Floating callouts ("3-PASS CHAIN", "PRESS WIN") that rise off the pitch and fade.
export function drawTags(g, tags, dt) {
	for (let i = tags.length - 1; i >= 0; i--) {
		const tg = tags[i];
		if ((tg.age += dt) > tg.life) { tags.splice(i, 1); continue; }
		const p = project(tg.x, tg.y, 4.2 + tg.age * 0.5), pop = 0.6 + 0.4 * Math.min(1, tg.age / 0.18);
		g.save();
		g.globalAlpha = Math.min(1, (tg.life - tg.age) / 0.5);
		g.translate(p.x, p.y);
		g.scale(pop, pop);
		text(g, `italic 900 ${tg.size}px ${FONT}`);
		g.lineWidth = 5;
		g.strokeStyle = 'rgba(20,8,0,0.9)';
		g.strokeText(tg.text, 0, 0);
		g.shadowColor = g.fillStyle = tg.color;
		g.shadowBlur = 16;
		g.fillText(tg.text, 0, 0);
		g.restore();
	}
}

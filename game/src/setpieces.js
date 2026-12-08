// Laws & set pieces: throw-ins, goal kicks, corner kicks (box runs, marking, a curling cross),
// fouls from behind, yellow cards, free kicks with a defensive wall. Every restart self-serves on a timer.
import { PITCH, PHYS, GOAL_Y0, GOAL_Y1 } from './config.js';
import { passOptions } from './tactics.js';

const { L, W } = PITCH;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
// Seconds to place the ball, AI delay after placement, human limit (anti-stall), hard guard.
export const SP = { place: { 'THROW-IN': 0.45, 'GOAL KICK': 0.6, 'CORNER KICK': 0.8, 'FREE KICK': 0.8 }, ai: 0.9, human: 2.5, guard: 4 };

const nearest = (list, x, y) => list.reduce((b, p) => (Math.hypot(p.x - x, p.y - y) < Math.hypot(b.x - x, b.y - y) ? p : b), list[0]);
const put = (p, x, y) => { p.x = p.target.x = x; p.y = p.target.y = y; p.vx = p.vy = 0; p.setSpot = { x, y }; p.runTarget = null; };

// Ball over a line: last touch decides throw-in, corner kick or goal kick.
export function ballOut(m, res) {
	const last = m.ball.lastTouch ? m.ball.lastTouch.team : m.lastTeam;
	if (res.edge === 'far' || res.edge === 'near') return award(m, 'THROW-IN', 1 - last, clamp(res.x, 1, L - 1), res.edge === 'far' ? 0.3 : W - 0.3);
	const def = res.edge === 'left' ? 0 : 1;
	if (last !== def) return award(m, 'GOAL KICK', def, def ? L - 3.2 : 3.2, W / 2);
	m.teamStats[1 - def].corners++;
	award(m, 'CORNER KICK', 1 - def, def ? L - 0.4 : 0.4, res.y < W / 2 ? 0.4 : W - 0.4);
}

export function award(m, kind, team, x, y, extra = {}) {
	const pool = m.teams[team].players.filter((p) => (kind === 'GOAL KICK') === p.isGK);
	m.ball.live = false;
	Object.assign(m, { restart: { kind, team, x, y, taker: nearest(pool, x, y), placed: false, ...extra }, state: 'restart', stateT: 0, lastPass: null, guide: null });
	m.flow.chain = [0, 0];
	m.emit('out', { kind, team, n: m.teamStats[team].corners, ...extra });
}

// A tackle through the back of the carrier (or a mistimed one): free kick; a repeat or reckless foul is a yellow card.
export function foul(m, d, o, reckless) {
	const s = m.teamStats[d.team];
	d.fouls = (d.fouls || 0) + 1; s.fouls++;
	const card = !d.yc && (d.fouls >= 2 || (reckless && m.rng.chance(0.35)));
	if (card) { d.yc = true; s.yc++; }
	d.kickLock = 1.2; d.lungeT = 0;
	m.emit('foul', { team: d.team, p: d, card, x: o.x, y: o.y });
	const gx = m.teams[o.team].goalX;
	let x = clamp(o.x, 1.5, L - 1.5);
	const y = clamp(o.y, 1.5, W - 1.5);
	// No penalties in this 6-a-side cup: box fouls are taken on the edge of the area.
	if (Math.abs(x - gx) < PITCH.boxD + 0.6 && Math.abs(y - W / 2) < PITCH.boxW / 2 + 0.6) x = gx ? L - PITCH.boxD - 0.8 : PITCH.boxD + 0.8;
	award(m, 'FREE KICK', o.team, x, y, { by: d, card });
}

// Ball on the spot, taker on it, opponents back 5 m; corners fill the box, free kicks build a wall.
function place(m, r) {
	const b = m.ball, tk = r.taker, att = m.teams[r.team], def = m.teams[1 - r.team], gx = att.goalX, s = gx ? -1 : 1;
	r.placed = true;
	b.reset(r.x, r.y);
	b.live = true;
	const dg = Math.hypot(gx - r.x, W / 2 - r.y) || 1, ux = (gx - r.x) / dg, uy = (W / 2 - r.y) / dg;
	tk.x = r.x + (r.kind === 'FREE KICK' ? -ux * 0.7 : r.x < 1 ? -0.6 : r.x > L - 1 ? 0.6 : 0);
	tk.y = r.y + (r.kind === 'FREE KICK' ? -uy * 0.7 : r.y < 1 ? -0.6 : r.y > W - 1 ? 0.6 : 0);
	tk.vx = tk.vy = 0;
	m.giveBall(tk, true);
	if (tk.team === 0 && !tk.isGK) m.setControl(tk);
	for (const p of def.players) {
		const d = Math.hypot(p.x - r.x, p.y - r.y);
		if (d < 5 && !p.isGK) { p.x = r.x + ((p.x - r.x) / (d || 1)) * 5; p.y = clamp(r.y + ((p.y - r.y) / (d || 1)) * 5, 0.5, W - 0.5); }
		if (r.kind === 'GOAL KICK' && Math.abs(p.x - r.x) < PITCH.boxD) p.x = r.x + (r.x < L / 2 ? 1 : -1) * (PITCH.boxD + 1);
	}
	const fieldA = att.players.filter((p) => !p.isGK && p !== tk), fieldD = def.players.filter((p) => !p.isGK);
	if (r.kind === 'CORNER KICK') {
		const nearY = r.y < W / 2 ? GOAL_Y0 - 0.6 : GOAL_Y1 + 0.6, farY = r.y < W / 2 ? GOAL_Y1 + 1.6 : GOAL_Y0 - 1.6;
		// Near post, far post, penalty spot, edge of the box (the recycler).
		const slots = [[3.6, nearY], [5.6, farY], [7.4, W / 2], [12, W / 2 + (r.y < W / 2 ? 3 : -3)]];
		fieldA.forEach((p, i) => { const [d, y] = slots[i % 4]; put(p, gx + s * d, y); });
		fieldD.forEach((p, i) => (i < 4 ? put(p, gx + s * (slots[i][0] - 1.2), slots[i][1] + (i === 3 ? 0 : 0.5)) : put(p, gx + s * 0.9, nearY)));
		const k = def.players[0];
		put(k, gx + s * 0.6, W / 2 + (nearY - W / 2) * 0.25);
		const pick = slots.slice(0, 3)[m.rng.int(3)];
		r.aim = { x: gx + s * pick[0], y: pick[1], mate: fieldA[slots.indexOf(pick)] || fieldA[0] };
	} else if (r.kind === 'FREE KICK') {
		r.direct = dg < 24;
		const n = r.direct ? 3 : 0;
		fieldD.slice().sort((a, c) => Math.hypot(a.x - r.x, a.y - r.y) - Math.hypot(c.x - r.x, c.y - r.y)).slice(0, n)
			.forEach((p, i) => put(p, r.x + ux * 5 + uy * (i - 1) * 0.85, r.y + uy * 5 - ux * (i - 1) * 0.85));
	}
}

// Human taker: corner = whip in the cross (mouse aim picks the run); free kick = shoot or pass as normal.
export function deliver(m) {
	const r = m.restart, tk = r.taker;
	if (r.kind === 'CORNER KICK' && r.aim) {
		const a = r.aim, b = m.ball;
		m.pass(tk, { mate: a.mate, x: a.x, y: a.y, through: true, open: 0 });
		// A hanging, in-swinging cross: ~1.3 s of flight peaking above head height.
		const dx = a.x - b.x, dy = a.y - b.y, T = 1.1 + Math.hypot(dx, dy) * 0.02;
		b.kick((dx / T) * 1.05, (dy / T) * 1.05, 0.5 * PHYS.gravity * T, (tk.y < W / 2 ? 1 : -1) * (tk.x > L / 2 ? 1 : -1) * 0.7);
		m.guide.lofted = true;
		return m.emit('cross', { team: tk.team });
	}
	if (r.kind === 'FREE KICK' && r.direct && !tk.human) {
		const side = m.rng.chance(0.5) ? 1 : -1;
		return m.shoot(tk, 0.86, W / 2 + side * 2.2, 1.6, false, m.rng.chance(0.45));
	}
	const opts = passOptions(m, tk), pick = opts.find((o) => !o.mate.isGK) || opts[0];
	if (pick) m.pass(tk, pick);
}

export function aimCorner(m, aim) {
	const r = m.restart;
	if (!r || r.kind !== 'CORNER KICK' || !r.aim || !aim) return;
	const mates = m.teams[r.team].players.filter((p) => p.setSpot && Math.abs(p.x - r.x) < 9);
	const mate = nearest(mates, aim.x, aim.y);
	if (mate) r.aim = { x: mate.setSpot.x, y: mate.setSpot.y, mate };
}

export function tickRestart(m) {
	const r = m.restart, b = m.ball, tk = r.taker, wait = SP.place[r.kind];
	if (!r.placed && m.stateT > wait) place(m, r);
	if (!r.placed) return;
	tk.vx = tk.vy = 0;
	const t = m.stateT - wait;
	if (b.owner === tk && t > (tk.human ? SP.human : SP.ai)) deliver(m);
	if (b.owner !== tk || t > SP.guard) {
		// Back to open play: safe coordinates, no stuck ball behind a line.
		b.x = clamp(b.x, 0.3, L - 0.3); b.y = clamp(b.y, 0.3, W - 0.3);
		for (const p of m.players) p.setSpot = null;
		Object.assign(m, { state: 'play', stateT: 0, restart: null });
	}
}

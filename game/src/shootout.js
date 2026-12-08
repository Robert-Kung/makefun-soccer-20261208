// Penalty shootout for drawn knockout ties: five kicks each, then sudden death, all on the real ball
// physics. Your kick: W left / A-D centre / S right, Shift = high, hold Space (gold window = top bin
// the keeper cannot reach). Your keeper: W / A-D / S picks the dive while the taker runs up.
import { PITCH, PHYS, FLOW, KEEPER } from './config.js';

const { L, W } = PITCH, SPOT = L - PITCH.spot, R = PHYS.ballR;
export const PEN = { setup: 0.9, aim: 3.2, think: 1, run: 0.45, flight: 1.6, after: 1.4, side: 2.15 };
export const SIDES = ['LEFT', 'CENTRE', 'RIGHT'];

export const tally = (so) => so.kicks.map((k) => k.filter(Boolean).length);

// Decided once a side cannot catch up within five, or after any level round of sudden death.
export function decided(so) {
	const [a, b] = tally(so), [na, nb] = so.kicks.map((k) => k.length);
	if (na <= 5 && nb <= 5) return a + 5 - na < b || b + 5 - nb < a || (na === 5 && nb === 5 && a !== b);
	return na === nb && a !== b;
}

export function startShootout(m) {
	if (m.control) { m.control.human = false; m.control.charge = 0; }
	m.control = null;
	if (m.ball.owner) m.ball.owner.hasBall = false;
	m.so = { kicks: [[], []], turn: m.rng.chance(0.5) ? 0 : 1, phase: 'setup', t: 0, side: 0, high: false, charge: 0, dive: 0, kicker: null, keeper: null, winner: -1 };
	Object.assign(m, { state: 'shootout', stateT: 0, guide: null, preview: null, restart: null });
	m.emit('shootout', { first: m.so.turn });
	nextKick(m);
}

// Taker and keeper to the right-hand goal; everyone else waits arm in arm on the halfway line.
export function nextKick(m) {
	// Order: wide mids, centre-backs, the striker takes the fifth.
	const s = m.so, team = m.teams[s.turn];
	s.kicker = team.players[[4, 3, 2, 1, 5][s.kicks[s.turn].length % 5]];
	s.keeper = m.teams[1 - s.turn].players[0];
	Object.assign(s, { phase: 'setup', t: 0, side: 0, high: false, charge: 0, dive: 0 });
	m.players.forEach((p, i) => {
		const x = p.isGK ? L - 12 - p.team * 2 : L / 2 + 3 + p.team * 2.2, y = p.isGK ? W - 2 : 11 + (i % 6) * 2.4;
		Object.assign(p, { x, y, vx: 0, vy: 0, dive: null, kickLock: 0, charge: 0, celebrate: 0, face: -Math.PI / 2 });
		p.target.x = x; p.target.y = y;
	});
	const k = s.kicker, gk = s.keeper;
	Object.assign(k, { x: SPOT - 2, y: W / 2 + 0.7, face: 0 });
	Object.assign(gk, { x: L - 0.35, y: W / 2, face: Math.PI });
	k.target.x = k.x; k.target.y = k.y; gk.target.x = gk.x; gk.target.y = gk.y;
	m.ball.reset(SPOT, W / 2);
	m.ball.live = true;
	for (const n of m.nets) { n.disp.fill(0); n.vel.fill(0); }
}

function kick(m) {
	const s = m.so, k = s.kicker, gk = s.keeper, b = m.ball, rng = m.rng;
	const sweet = s.charge >= FLOW.sweet[0] && s.charge <= FLOW.sweet[1], over = Math.max(0, s.charge - FLOW.sweet[1]);
	const err = sweet ? 0.1 : 0.32 + over * 2.4 + Math.max(0, 0.45 - s.charge);
	const ty = W / 2 + s.side * PEN.side + rng.gauss(err * 0.6);
	const tz = Math.max(0.3, (s.high ? 1.75 : 0.5) + over * 2.4 + rng.gauss(err * 0.3));
	const sp = (19 + 9 * Math.min(1, s.charge)) * (sweet ? FLOW.sweetSpeed : 1);
	const dx = L - b.x, dy = ty - b.y, d = Math.hypot(dx, dy), t = d / sp;
	b.kick((dx / d) * sp, (dy / d) * sp, (tz - R + 0.5 * PHYS.gravity * t * t) / t, 0);
	b.hot = sweet || s.charge > 0.78;
	b.lastTouch = k;
	Object.assign(k, { kickT: 0.3, face: Math.atan2(dy, dx), charge: 0 });
	// AI keepers read the taker now and then (better keepers more often); otherwise a guess.
	const dir = s.turn === 1 ? s.dive : rng.chance(0.2 * KEEPER.skill[gk.team] + 0.08) ? s.side : rng.int(3) - 1;
	s.dive = dir;
	if (dir) gk.dive = { ty: W / 2 + dir * 2.5, tz, t: 0, dir, beaten: dir !== s.side || (sweet && s.high) };
	m.lastShot = null;
	m.emit('shot', { team: k.team, p: k, power: s.charge, onTarget: true, sweet, x: k.x, y: k.y, pen: true });
	go(s, 'flight');
}

const go = (s, phase) => { s.phase = phase; s.t = 0; };

function judge(m, scored) {
	const s = m.so, b = m.ball;
	s.kicks[s.turn].push(scored);
	const done = decided(s), sc = tally(s);
	if (done) s.winner = sc[0] > sc[1] ? 0 : 1;
	if (scored) {
		s.kicker.celebrate = PEN.after;
		s.kicker.target.x = SPOT - 3; s.kicker.target.y = W / 2 + 4;
		Object.assign(m.crowd, { celebrate: done ? 8 : 2.5, side: s.turn, excite: 1 });
	}
	m.emit('pen', { team: s.turn, scored, saved: !scored && b.lastTouch === s.keeper, k: s.kicker, n: s.kicks[s.turn].length, score: sc, done, winner: s.winner });
	go(s, 'after');
}

export function tickShootout(m, dt, inp) {
	const s = m.so, b = m.ball, k = s.kicker, me = s.turn === 0;
	s.t += dt;
	const pick = inp.move.y ? Math.sign(inp.move.y) : inp.move.x ? 0 : null;
	if (!me && pick !== null && s.phase !== 'flight' && s.phase !== 'after') s.dive = pick;
	if (s.phase === 'setup' && s.t > PEN.setup) go(s, 'aim');
	else if (s.phase === 'aim') {
		if (me) {
			if (pick !== null) s.side = pick;
			s.high = inp.sprint;
			if (inp.shootHeld) s.charge = Math.min(1, s.charge + dt / FLOW.chargeTime);
			k.charge = s.charge;
			// Anti-stall: an idle taker places a safe low kick.
			if ((inp.shootReleased && s.charge > 0) || s.t > PEN.aim) { if (!s.charge) s.charge = 0.55; go(s, 'run'); }
		} else if (s.t > PEN.think) {
			const skill = m.teams[1].players[5].pace || 1;
			Object.assign(s, { side: m.rng.int(3) - 1, high: m.rng.chance(0.35), charge: m.rng.chance(0.3 * skill) ? 0.8 : m.rng.range(0.5, 0.97) });
			go(s, 'run');
		}
	} else if (s.phase === 'run') {
		k.target.x = SPOT - 0.45; k.target.y = W / 2 + 0.2; k.sprint = false;
		if (s.t > PEN.run) kick(m);
	} else if (s.phase === 'flight') {
		if (b.inGoal === 1) judge(m, true);
		else if (b.owner || s.t > PEN.flight || b.x > L + 0.6 || Math.abs(b.y - W / 2) > 6 || (s.t > 0.6 && b.speed < 1.5)) judge(m, false);
	} else if (s.phase === 'after' && s.t > PEN.after) {
		if (s.winner >= 0) { if (b.owner) b.owner.hasBall = false; b.owner = null; m.pens = tally(s); m.finish(); }
		else { s.turn = 1 - s.turn; nextKick(m); }
	}
}

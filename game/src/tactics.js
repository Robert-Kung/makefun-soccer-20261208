// Team brains: formation anchors, support angles, off-ball runs, pass lanes and through balls,
// two-man pressing, goalkeeper positioning and dives, stamina effects.
import { PITCH, TACTICS, PLAYER, KEEPER, GOAL_Y0, GOAL_Y1, PHYS } from './config.js';
import { crossingAt } from './physics.js';

const { L, W } = PITCH;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// Trailing sides run in behind more and shoot from further out, sooner.
const behind = (match, i) => match.score[i] < match.score[1 - i];

export const tacticOf = (team) => TACTICS[team.tactic];

// Team-relative frame: fx = 0 at own goal line, 1 at the opponent's.
export const toWorldX = (team, fx) => (team.dir > 0 ? fx * L : L - fx * L);
export const progressOf = (team, x) => (team.dir > 0 ? x / L : 1 - x / L);

// Stamina scales top speed, tackle bite and shooting accuracy.
export const staminaFactor = (p) => 0.7 + 0.3 * clamp(p.stamina, 0, 1);

export function maxSpeedOf(p) {
	const base = p.sprint && p.stamina > 0.06 ? PLAYER.sprint : PLAYER.speed;
	return base * staminaFactor(p) * (p.hasBall ? 0.9 : 1);
}

// Closest distance from any opponent to the segment a -> b (how open a pass lane is).
export function laneOpenness(opponents, a, b) {
	const dx = b.x - a.x, dy = b.y - a.y, len2 = dx * dx + dy * dy || 1;
	let best = 99;
	for (const o of opponents) {
		let t = ((o.x - a.x) * dx + (o.y - a.y) * dy) / len2;
		if (t < 0.04) continue;
		t = Math.min(1, t);
		// Defenders far along a long lane have more time to step in.
		best = Math.min(best, Math.hypot(a.x + dx * t - o.x, a.y + dy * t - o.y) - t * 0.6);
	}
	return best;
}

function nearestDist(list, pt) {
	let best = 99;
	for (const o of list) best = Math.min(best, dist(o, pt));
	return best;
}

// Deepest outfield opponent from this team's attacking point of view.
function lastLine(match, team) {
	let deepest = 0;
	for (const o of match.teams[1 - team.index].players) if (!o.isGK) deepest = Math.max(deepest, progressOf(team, o.x));
	return deepest;
}

// Ranked pass options. `aim` (unit vector) biases toward where the human is pointing.
export function passOptions(match, p, aim = null, throughOnly = false) {
	const team = match.teams[p.team], opps = match.teams[1 - p.team].players, tac = tacticOf(team), out = [];
	for (const m of team.players) {
		if (m === p || (m.isGK && !p.isGK && progressOf(team, p.x) > 0.3)) continue;
		const d0 = dist(p, m);
		if (d0 < 3.5 || d0 > 34) continue;
		const lead = d0 / 15, options = [];
		if (!throughOnly) options.push({ x: m.x + m.vx * lead * 0.7, y: m.y + m.vy * lead * 0.7, through: false });
		if (!m.isGK) {
			const run = m.runTarget ? Math.hypot(m.runTarget.x - m.x, m.runTarget.y - m.y) : 0;
			const ahead = 5 + Math.min(run, 6), dirY = m.runTarget ? clamp((m.runTarget.y - m.y) / (run || 1), -0.6, 0.6) : 0;
			options.push({ x: m.x + team.dir * ahead, y: m.y + dirY * ahead * 0.6, through: true });
		}
		for (const o of options) {
			o.x = clamp(o.x, 1.2, L - 1.2);
			o.y = clamp(o.y, 1.2, W - 1.2);
			const d = Math.hypot(o.x - p.x, o.y - p.y), open = laneOpenness(opps, p, o), space = nearestDist(opps, o);
			let score = (o.x - p.x) * team.dir * 0.08 + Math.min(open, 3.5) * 0.6 + Math.min(space, 6) * 0.2;
			// Short, clean passes to a free team-mate are the bread and butter of 6-a-side.
			if (d > 6 && d < 18) score += 0.5;
			if (d > 22) score -= (d - 22) * 0.1;
			if (open < 1.3 && !o.through) score -= 2.4;
			if (o.through) {
				score += tac.passBias + (progressOf(team, o.x) > lastLine(match, team) ? 0.8 : -0.6);
				if (space < 2.2) score -= 1.4;
			}
			if (aim) {
				const cos = ((o.x - p.x) * aim.x + (o.y - p.y) * aim.y) / (d || 1);
				score += cos * 3 - (cos < 0.35 ? 4 : 0);
			}
			out.push({ mate: m, x: o.x, y: o.y, through: o.through, open, space, dist: d, score });
		}
	}
	return out.sort((a, b) => b.score - a.score);
}

// Steering for a dribbling AI: toward goal, away from close opponents.
function dribbleTarget(match, p) {
	const team = match.teams[p.team];
	let dx = team.dir, dy = (W / 2 - p.y) * 0.03;
	for (const o of match.teams[1 - p.team].players) {
		const ox = p.x - o.x, oy = p.y - o.y, d = Math.hypot(ox, oy);
		if (d < 6 && d > 0.01) {
			const w = (6 - d) / 6;
			dx += (ox / d) * w * 0.9;
			dy += (oy / d) * w * 1.4;
		}
	}
	if (p.y < 3) dy += 0.6;
	if (p.y > W - 3) dy -= 0.6;
	const n = Math.hypot(dx, dy) || 1;
	return { x: p.x + (dx / n) * 4, y: p.y + (dy / n) * 4 };
}

// What an AI ball carrier does next: strike in the final third, else move it on quickly.
export function carrierDecision(match, p) {
	const team = match.teams[p.team], rng = match.rng, opps = match.teams[1 - p.team].players;
	const goal = { x: team.goalX, y: W / 2 }, dGoal = dist(p, goal), pressure = nearestDist(opps, p);
	const keeper = opps.find((o) => o.isGK), urge = behind(match, p.team) ? 0.15 : 0;

	if (!p.isGK && dGoal < 23 + urge * 16 && Math.abs(p.y - W / 2) < 12) {
		const lane = laneOpenness(opps.filter((o) => !o.isGK), p, goal);
		const want = dGoal < 12 ? 0.92 : lane > 1.2 ? 0.86 - dGoal * 0.012 + urge : 0.3 + urge;
		if (rng.chance(want)) {
			const farSide = keeper && keeper.y < W / 2 ? 1 : -1;
			const aimY = W / 2 + farSide * rng.range(1, PITCH.goalW / 2 - 0.45);
			return { type: 'shoot', power: clamp(0.45 + dGoal / 30 + rng.range(0, 0.12), 0.5, 0.95), aimY, aimZ: rng.range(0.3, 1.7) };
		}
	}
	// Brief composure, unless a presser is already on top of the carrier.
	if (!p.isGK && p.holdT < 0.22 && pressure > 1.8) return { type: 'dribble', target: dribbleTarget(match, p) };
	const need = p.isGK ? 0 : pressure < 2.2 ? 1.1 : 1.5;
	const best = passOptions(match, p).find((o) => o.open >= need);
	const dribbleScore = p.isGK ? -9 : (pressure > 3.4 ? 1.5 : pressure > 2 ? 0.5 : -0.9) + (1 - progressOf(team, p.x)) * 0.3;
	if (best && (best.score > dribbleScore + 0.2 || (p.isGK && p.holdT > 0.8))) return { type: 'pass', option: best };
	return { type: 'dribble', target: dribbleTarget(match, p) };
}

// Off-ball support: an open angle 8-18 m from the carrier, near the formation anchor,
// with a clean lane and no team-mate standing on it.
function supportSpot(match, team, p, o, ax, ay) {
	const opps = match.teams[1 - team.index].players, a0 = Math.atan2(ay - o.y, ax - o.x);
	let best = { x: ax, y: ay }, bs = -1e9;
	for (let i = -1; i < 10; i++) {
		const r = i < 5 ? 10 : 15.5, a = a0 + ((i % 5) - 2) * 0.55;
		const pt = i < 0 ? { x: ax, y: ay } : { x: clamp(o.x + Math.cos(a) * r, 1.5, L - 1.5), y: clamp(o.y + Math.sin(a) * r, 1.5, W - 1.5) };
		const d = dist(o, pt);
		let s = Math.min(laneOpenness(opps, o, pt), 4) + Math.min(nearestDist(opps, pt), 7) * 0.35;
		s -= Math.hypot(pt.x - ax, pt.y - ay) * (p.line === 1 ? 0.16 : 0.08) - (pt.x - o.x) * team.dir * 0.04;
		if (d < 8 || d > 18) s -= 1.5;
		for (const m of team.players) if (m !== p && dist(m, pt) < 5) s -= 0.8;
		if (s > bs) { bs = s; best = pt; }
	}
	return best;
}

// Where a loose ball will be reachable on the ground.
function landingPoint(ball) {
	let t = 0.25;
	if (ball.z > 0.6 && ball.vz > -50) {
		const g = PHYS.gravity;
		t = (ball.vz + Math.sqrt(Math.max(0, ball.vz * ball.vz + 2 * g * (ball.z - PHYS.ballR)))) / g;
	}
	t = Math.min(t, 1.2);
	return { x: clamp(ball.x + ball.vx * t, 0.5, L - 0.5), y: clamp(ball.y + ball.vy * t, 0.5, W - 0.5) };
}

// Sets target / sprint / pressing / runTarget for every AI outfield player of a team.
export function planTeam(match, team, dt) {
	const tac = tacticOf(team), ball = match.ball, owner = ball.owner, rng = match.rng, guide = match.guide;
	const opps = match.teams[1 - team.index].players, field = team.players.filter((p) => !p.isGK);
	const attacking = owner ? owner.team === team.index : match.lastTeam === team.index;
	const shape = attacking ? tac.att : tac.def, bfx = progressOf(team, ball.x), live = match.state === 'play' || match.state === 'restart';

	// Pressers close down the opposing carrier, or the receiver of a pass in flight.
	const pressers = [];
	const victim = owner ? (owner.team !== team.index && !owner.isGK ? owner : null)
		: guide && guide.team !== team.index && !guide.mate.isGK ? guide.mate : null;
	if (victim) {
		const n = team.pressCall > 0 ? 2 : tac.press;
		for (const p of field.slice().sort((a, b) => dist(a, victim) - dist(b, victim)).slice(0, n)) {
			if (dist(p, victim) < tac.pressRange || !pressers.length || team.pressCall > 0) pressers.push(p);
		}
	}
	// High press: one more player steps into the carrier's most dangerous passing lane.
	let cutter = null, cutPt = null, cutMate = null;
	if (owner && victim === owner && (tac.key === 'press' || team.pressCall > 0)) {
		let best = 1e9;
		for (const r of opps) {
			if (r === owner || r.isGK) continue;
			const pt = { x: owner.x + (r.x - owner.x) * 0.55, y: owner.y + (r.y - owner.y) * 0.55 };
			for (const p of field) {
				if (pressers.includes(p) || p.line === 1) continue;
				const d = dist(p, pt) - progressOf(match.teams[r.team], r.x) * 4;
				if (d < best) { best = d; cutter = p; cutPt = pt; cutMate = r; }
			}
		}
	}
	// Loose-ball chaser.
	let chaser = null;
	if (!owner && ball.live && match.state === 'play') {
		const spot = landingPoint(ball);
		let best = 1e9;
		for (const p of field) {
			if (p.receiveT > 0) { chaser = p; break; }
			const d = dist(p, spot) / maxSpeedOf(p);
			if (d < best) { best = d; chaser = p; }
		}
		if (chaser) chaser.chaseSpot = spot;
	}

	const marked = new Set();
	for (const p of field) {
		p.pressing = pressers.includes(p);
		p.cut = p === cutter ? { x: cutPt.x, y: cutPt.y, from: owner, to: cutMate } : null;
		if (p.human && live) continue;
		if (p.hasBall && match.state === 'play') continue; // the carrier steers itself (carrierDecision)
		const anchor = shape[p.role];
		let tx = toWorldX(team, clamp(anchor[0] + (bfx - 0.5) * 0.34, 0.05, 0.94)), ty = clamp(anchor[1] + (ball.y / W - 0.5) * 0.28, 0.06, 0.94) * W;
		p.sprint = false;

		if (p.celebrate > 0) {
			p.target.x = p.celebrateSpot.x; p.target.y = p.celebrateSpot.y; p.sprint = true;
			continue;
		}
		if (!live) {
			p.runTarget = null;
		} else if (p === chaser) {
			tx = p.chaseSpot.x; ty = p.chaseSpot.y; p.sprint = true;
		} else if (p.pressing) {
			const side = pressers.indexOf(p) === 0 ? -1 : 1;
			tx = victim.x + Math.sign(team.ownGoalX - victim.x) * 0.7;
			ty = victim.y + (pressers.length > 1 ? side * 0.9 : 0);
			p.sprint = dist(p, victim) > 2.5;
			p.runTarget = null;
		} else if (p === cutter) {
			p.runTarget = { x: cutPt.x, y: cutPt.y };
			tx = cutPt.x; ty = cutPt.y; p.sprint = true;
		} else if (attacking) {
			// Off-ball runs in behind; everyone else offers a clean angle to the carrier.
			p.runT -= dt;
			if (p.runT <= 0) p.runTarget = null;
			if (!p.runTarget && p.line > 1 && owner && owner !== p && rng.chance(tac.runRate * dt * (behind(match, team.index) ? 1.1 : 0.7))) {
				const rx = toWorldX(team, clamp(lastLine(match, team) + 0.09, 0.3, 0.92));
				// Wide mids overlap down their touchline; the striker attacks the channels.
				const ry = p.line === 2 ? (anchor[1] < 0.5 ? 4 : W - 4) + rng.range(-1.5, 1.5) : ty + rng.range(-5, 5);
				p.runTarget = { x: rx, y: clamp(ry, 3, W - 3) };
				p.runT = rng.range(1.8, 2.8);
			}
			if (p.runTarget) { tx = p.runTarget.x; ty = p.runTarget.y; p.sprint = true; }
			else if (owner && owner !== p) {
				if ((p.supT -= dt) <= 0 || !p.sup) { p.sup = supportSpot(match, team, p, owner, tx, ty); p.supT = 0.35; }
				tx = p.sup.x; ty = p.sup.y;
			}
		} else {
			p.runTarget = null;
			// Goal-side marking of the nearest free attacker in our zone (one marker each).
			let mark = null, md = 9;
			for (const o of opps) {
				if (o.isGK || o === owner || marked.has(o)) continue;
				const d = Math.hypot(o.x - tx, o.y - ty);
				if (d < md) { md = d; mark = o; }
			}
			if (mark) {
				marked.add(mark);
				tx = tx * 0.4 + (mark.x + Math.sign(team.ownGoalX - mark.x) * 1.6) * 0.6;
				ty = ty * 0.4 + mark.y * 0.6;
			}
		}
		if (p.receiveT > 0 && p.receiveSpot) { tx = p.receiveSpot.x; ty = p.receiveSpot.y; p.sprint = true; }

		// Keep spacing from team-mates so six shirts never stack into one blob.
		if (p !== chaser && !p.pressing) {
			for (const m of field) {
				const d = Math.hypot(tx - m.x, ty - m.y);
				if (m !== p && d < 4.5 && d > 0.01) {
					tx += ((tx - m.x) / d) * (4.5 - d) * 0.5;
					ty += ((ty - m.y) / d) * (4.5 - d) * 0.5;
				}
			}
		}
		p.target.x = clamp(tx, 0.4, L - 0.4);
		p.target.y = clamp(ty, 0.4, W - 0.4);
	}
}

// Goalkeeper: angle-bisector positioning, claiming loose balls, reacting to shots with a dive.
export function planKeeper(match, k, dt) {
	const team = match.teams[k.team], ball = match.ball, gx = team.ownGoalX, into = team.dir;
	if (k.hasBall) return;
	const fromOpponent = ball.lastTouch && ball.lastTouch.team !== k.team;
	const threat = !ball.owner && ball.live && fromOpponent && -ball.vx * into > 7 && Math.abs(ball.x - gx) < 32;
	if (threat && !k.dive) {
		const skill = KEEPER.skill[k.team];
		k.reactT += dt;
		if (k.reactT > KEEPER.reaction / skill) {
			const c = crossingAt(ball, k.x);
			if (c && Math.abs(c.y - W / 2) < PITCH.goalW / 2 + 1.8 && c.z < 3.2) {
				// Can the keeper physically get across in time? High balls shrink the stretch.
				const need = Math.abs(c.y - k.y);
				const stretch = (KEEPER.dive * clamp(c.t, 0, 0.45) + KEEPER.diveReach * (c.z > 1.6 ? 0.72 : 1)) * skill;
				const beaten = need > stretch || (need > stretch * 0.72 && match.rng.chance(0.45 / skill));
				k.dive = { ty: c.y + match.rng.gauss(0.25), tz: c.z, t: 0, dir: Math.sign(c.y - k.y) || 1, beaten };
			}
		}
	} else if (!threat) k.reactT = 0;

	const goalC = { x: gx, y: W / 2 }, dBall = dist(goalC, ball);
	const inBox = Math.abs(ball.x - gx) < PITCH.boxD && Math.abs(ball.y - W / 2) < PITCH.boxW / 2;
	if (!ball.owner && ball.live && inBox && ball.groundSpeed < 9 && match.state === 'play') {
		k.target.x = ball.x; k.target.y = ball.y; k.sprint = true;
		return;
	}
	const off = clamp(1 + dBall * 0.07, 0.8, 3.4), ang = Math.atan2(ball.y - goalC.y, (ball.x - gx) * into);
	k.target.x = gx + into * Math.cos(ang) * off;
	k.target.y = clamp(goalC.y + Math.sin(ang) * off, GOAL_Y0 - 0.6, GOAL_Y1 + 0.6);
	k.sprint = dBall < 20;
}

// Reach of a goalkeeper this frame (diving keepers stretch further).
export const keeperReach = (k) => (k.dive ? KEEPER.diveReach : KEEPER.reach);

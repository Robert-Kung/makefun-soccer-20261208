// Screenshot director: ?shot=cover|goal|tactics|fulltime&seed=N stages a 6v6 moment in the real
// engine (placed line-ups + scripted inputs), then freezes it. Index: GK LCB RCB LM RM ST.
// One timeline across all four: 23' Tsubaki, 41' Odagiri, 66' Hinata (3-pass chain),
// 78' Tsubaki (sweet-spot strike), 81' Fujimoto -> AKANE 3 | 2 AIRO.
import { GOAL_Y0, FLOW } from './config.js';
import { NO_INPUT as IDLE } from './match.js';

const input = (over = {}) => ({ ...IDLE, ...over });
const PI = Math.PI;
// [team, idx, minute, chain, sweet]
const GOALS = [[0, 5, 23], [1, 5, 41], [0, 4, 66, 3], [0, 5, 78, 0, true], [1, 3, 81]];
const goalsBefore = (min) => GOALS.filter((g) => g[2] < min);

// Shared opening: a live match at a given clock and score with both line-ups placed.
// `akn` / `air` list [x, y, face, stamina] per roster index.
function stage(ctx, { minute, sec = 12, tactic = 0, akn, air }) {
	const { match } = ctx, goals = goalsBefore(minute + 1);
	match.reset(ctx.seed);
	match.waiting = false;
	match.state = 'play';
	match.stateT = 10;
	match.clock = minute * 60 + sec;
	match.half = minute >= 45 ? 2 : 1;
	match.score = [0, 1].map((t) => goals.filter((g) => g[0] === t).length);
	match.teams[0].tactic = tactic;
	for (const [team, idx, min, chain = 0, sweet = false] of goals) {
		const scorer = match.teams[team].players[idx];
		scorer.stats.goals++;
		match.goalLog.push({ team, scorer, assist: null, minute: min, own: false, chain, sweet });
	}
	match.clutch = minute >= 85;
	[akn, air].forEach((list, team) => list.forEach(([x, y, face, stamina], idx) => {
		const p = match.teams[team].players[idx];
		Object.assign(p, { x, y, vx: 0, vy: 0, face, stamina });
		p.target.x = x; p.target.y = y;
	}));
	// Possession share and running stats so the HUD reads like a match in progress.
	const share = minute / 90;
	match.teamStats[0].possession = 80 * share;
	match.teamStats[1].possession = 66 * share;
	for (const p of match.players) {
		if (p.isGK) continue;
		const fwd = p.line === 3;
		p.stats.shots = fwd ? Math.max(p.stats.goals + 2, Math.round(5 * share)) : Math.round(2 * share);
		p.stats.passes = Math.round((fwd ? 11 : 14) * share);
		p.stats.passOk = Math.round((fwd ? 8 : 11) * share);
		p.stats.tackles = Math.round((fwd ? 2 : 4) * share);
	}
	return match;
}

function hold(ctx, p) {
	const { match } = ctx;
	match.ball.reset(p.x + Math.cos(p.face) * 0.6, p.y + Math.sin(p.face) * 0.6);
	match.giveBall(p, true);
	if (p.team === 0) match.setControl(p);
}

function run(ctx, frames, inp = IDLE, until = null) {
	for (let i = 0; i < frames; i++) {
		ctx.step(typeof inp === 'function' ? inp(i) : inp);
		if (until && until()) return i;
	}
	return frames;
}

// AIRO jockeys instead of tackling while a move is being staged.
const calm = (m, over) => () => { for (const p of m.teams[1].players) p.kickLock = 0.05; return input(over); };

const SHOTS = {
	// 74' AKANE 2 | 1 AIRO: a lofted through ball in flight after a 3-pass chain, both goals in frame.
	cover(ctx) {
		const m = stage(ctx, {
			minute: 74,
			akn: [[3.5, 18, 0, 0.9], [14.9, 12.6, 0, 0.78], [16.6, 24.3, 0, 0.74], [28.9, 8.1, 0.2, 0.62], [25.4, 22.5, -0.2, 0.55], [34.1, 15.3, 0, 0.47]],
			air: [[54.8, 18, PI, 0.92], [43.8, 14.4, PI, 0.7], [44.6, 22.5, PI, 0.72], [36.8, 10.8, PI, 0.58], [39.4, 30.6, PI, 0.66], [30.5, 17.6, PI, 0.81]],
		});
		hold(ctx, m.teams[0].players[4]);
		Object.assign(m.flow, { chain: [2, 0], best: [3, 1], momentum: [0.8, 0.3] });
		const [runner, wide] = [m.teams[0].players[5], m.teams[0].players[3]];
		runner.runTarget = { x: 44, y: 12 }; runner.runT = 5;
		wide.runTarget = { x: 40, y: 4.5 }; wide.runT = 5;
		run(ctx, 34, calm(m, { move: { x: 1, y: 0 }, sprint: true }));
		run(ctx, 1, calm(m, { through: true, aim: { x: 44, y: 12 } }));
		run(ctx, 15, calm(m, { move: { x: 1, y: -1 } }));
		m.flow.chain[0] = 3;
		// The chain tips AKANE's momentum bar over: ON FIRE (set after the staged run so play is unchanged).
		Object.assign(m.flow, { momentum: [1, 0.3], fireT: [FLOW.fireTime, 0] });
		m.emit('chain', { team: 0, n: 3, x: 29, y: 22 });
		ctx.flush(0.6);
	},

	// 78': a sweet-spot strike rises into the far top corner past a diving keeper — 1.45x close-up.
	goal(ctx) {
		const m = stage(ctx, {
			minute: 77, sec: 30,
			akn: [[6, 18, 0, 0.9], [24, 12, 0, 0.72], [25, 25, 0, 0.7], [40, 6, 0, 0.6], [42, 31, 0, 0.5], [44.5, 15.2, 0.05, 0.52]],
			air: [[54.8, 18.6, PI, 0.9], [49.5, 19, PI, 0.66], [50, 23.5, PI, 0.64], [46, 8.5, PI, 0.6], [47, 29, PI, 0.62], [34, 19, PI, 0.75]],
		});
		const striker = m.teams[0].players[5], keeper = m.teams[1].players[0];
		hold(ctx, striker);
		run(ctx, 8, calm(m, { move: { x: 1, y: 0 } }));
		m.shoot(striker, 0.9, GOAL_Y0 + 0.7, 1.85, true, true);
		// The keeper commits to a full-stretch dive that the rising strike beats.
		keeper.dive = { ty: GOAL_Y0 + 1.4, tz: 1.8, t: 0, dir: Math.sign(GOAL_Y0 - keeper.y) || -1, beaten: true };
		let dive = null;
		run(ctx, 140, calm(m), () => { dive = keeper.dive || dive; return m.state === 'goal'; });
		run(ctx, 14);
		// Hold the beaten keeper at full stretch and the striker in the follow-through.
		keeper.dive = dive && { ...dive, t: 0.5 };
		striker.kickT = 0.2;
	},

	// 52' AKANE 1 | 1 AIRO: HI-PRESS — Tsubaki and Hinata pinch Iwai from two sides (one sliding)
	// while Asano steps into the passing lane: a clean three-man triangle.
	tactics(ctx) {
		const m = stage(ctx, {
			minute: 52,
			tactic: 1,
			akn: [[7, 18, 0, 0.88], [24.5, 13.5, 0, 0.83], [26.3, 23.4, 0, 0.8], [35, 9, 0, 0.66], [46.6, 21.6, PI, 0.34], [43.2, 18.6, 0.5, 0.42]],
			air: [[54.6, 18, PI, 0.95], [45, 19.8, PI, 0.71], [49.4, 27.9, PI, 0.7], [38.5, 7.2, PI, 0.64], [33.2, 28.8, PI, 0.59], [28, 15.3, PI, 0.8]],
		});
		const carrier = m.teams[1].players[1];
		hold(ctx, carrier);
		carrier.face = PI * 0.85;
		m.setControl(m.teams[0].players[5]);
		m.teams[0].pressCall = 4;
		const freeze = () => {
			carrier.thinkT = 99;
			return m.teams[0].players.filter((p) => p.pressing && Math.hypot(p.x - carrier.x, p.y - carrier.y) < 2.6).length >= 2;
		};
		// The moment just before the tackle: pressers jockey (kick lock) instead of lunging.
		const jockey = (i) => {
			carrier.thinkT = 99;
			for (const p of m.teams[0].players) p.kickLock = 0.05;
			const c = m.control, dx = carrier.x - c.x, dy = carrier.y - c.y;
			return input({ move: { x: Math.sign(dx) * (Math.abs(dx) > 0.6 ? 1 : 0), y: Math.sign(dy) * (Math.abs(dy) > 0.6 ? 1 : 0) }, sprint: i > 2 });
		};
		run(ctx, 90, jockey, freeze);
		m.flow.pressRec[0] = 4;
		const near = m.teams[0].players.filter((p) => p.pressing).sort((a, b) => Math.hypot(a.x - carrier.x, a.y - carrier.y) - Math.hypot(b.x - carrier.x, b.y - carrier.y));
		if (near[0]) {
			near[0].slideT = 0.3;
			m.emit('turf', { x: near[0].x, y: near[0].y });
			ctx.flush(0.15);
		}
		ctx.cam.pressZoom(carrier.x, carrier.y);
	},

	// 90' FULL TIME, AKANE 3 | 2 AIRO: the poster grade card over a celebrating stand.
	fulltime(ctx) {
		const m = stage(ctx, {
			minute: 89,
			akn: [[4.4, 18, 0, 0.7], [19.3, 12.6, 0, 0.42], [21, 23.4, 0, 0.4], [31.5, 9.9, -0.4, 0.31], [33.3, 24.3, 0.4, 0.28], [35.9, 17.1, 0, 0.22]],
			air: [[54.3, 18, PI, 0.8], [42, 14.4, PI, 0.36], [41.1, 22.5, PI, 0.35], [38.5, 10.8, PI, 0.3], [39.4, 27, PI, 0.33], [26.3, 18.9, PI, 0.29]],
		});
		Object.assign(m.teamStats[0], { shots: 15, sot: 8, passes: 61, passOk: 50, tackles: 11, saves: 3, possession: 81, corners: 4 });
		Object.assign(m.teamStats[1], { shots: 9, sot: 5, passes: 52, passOk: 33, tackles: 9, saves: 5, possession: 69, corners: 3 });
		// Headline lines for the MVP race; everyone else keeps the staged averages.
		for (const [team, idx, s] of [[0, 0, { saves: 3 }], [0, 4, { assists: 2, sot: 2 }], [0, 5, { shots: 7, sot: 4 }], [1, 0, { saves: 5 }]]) Object.assign(m.teams[team].players[idx].stats, s);
		Object.assign(m.flow, { best: [4, 2], pressRec: [6, 3], sweet: [1, 0] });
		hold(ctx, m.teams[0].players[5]);
		run(ctx, 20, input({ move: { x: 1, y: 0 } }));
		m.clock = 90 * 60 - 0.2;
		run(ctx, 72);
	},
};

export function buildShot(name, ctx) {
	(SHOTS[name] || SHOTS.cover)(ctx);
}

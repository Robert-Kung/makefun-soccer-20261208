// Screenshot director: ?shot=cover|goal|tactics|fulltime&seed=N stages a 7v7 moment in the real
// engine (placed line-ups + scripted inputs), then freezes it. Index: GK LCB RCB LM RM ST CF.
import { GOAL_Y0 } from './config.js';
import { NO_INPUT as IDLE } from './match.js';

const input = (over = {}) => ({ ...IDLE, ...over });
const PI = Math.PI;

// Shared opening: a live match at a given minute and score with both line-ups placed.
// `sol` / `gla` list [x, y, face, stamina] per roster index.
function stage(ctx, { minute, score, goals, solTactic = 0, sol, gla }) {
	const { match } = ctx;
	match.reset(ctx.seed);
	match.waiting = false;
	match.state = 'play';
	match.stateT = 10;
	match.clock = minute * 60 + 12;
	match.half = minute >= 45 ? 2 : 1;
	match.score = score.slice();
	match.teams[0].tactic = solTactic;
	for (const [team, idx, min, chain = 0] of goals) {
		const scorer = match.teams[team].players[idx];
		scorer.stats.goals++;
		match.goalLog.push({ team, scorer, assist: null, minute: min, own: false, chain, sweet: false });
	}
	match.clutch = minute >= 85;
	[sol, gla].forEach((list, team) => list.forEach(([x, y, face, stamina], idx) => {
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

const SHOTS = {
	// 74' SOL 2-1 GLA: a through ball in flight after a 3-pass chain, GLACIER closing in
	// (jockeying, no tackle), the striker and the left mid bursting into space.
	cover(ctx) {
		const m = stage(ctx, {
			minute: 74,
			score: [2, 1],
			goals: [[0, 5, 23], [1, 5, 41], [0, 4, 66]],
			sol: [[4, 20, 0, 0.9], [17, 14, 0, 0.78], [19, 27, 0, 0.74], [33, 9, 0.2, 0.62], [29, 25, -0.2, 0.55], [39, 17, 0, 0.47], [34, 31, -0.3, 0.6]],
			gla: [[62.6, 20, PI, 0.92], [50, 16, PI, 0.7], [51, 25, PI, 0.72], [42, 12, PI, 0.58], [45, 34, PI, 0.66], [32, 21, PI, 0.81], [37, 18, PI, 0.64]],
		});
		const carrier = m.teams[0].players[4];
		hold(ctx, carrier);
		// Third pass of the move just arrived: SOLARIS momentum maxed and ON FIRE.
		Object.assign(m.flow, { chain: [3, 0], best: [3, 1], momentum: [1, 0.3], fireT: [6, 0] });
		const [runner, wide] = [m.teams[0].players[5], m.teams[0].players[3]];
		runner.runTarget = { x: 50, y: 13 }; runner.runT = 5;
		wide.runTarget = { x: 46, y: 5 }; wide.runT = 5;
		const calm = (over) => () => { for (const p of m.teams[1].players) p.kickLock = 0.05; return input(over); };
		run(ctx, 34, calm({ move: { x: 1, y: 0 }, sprint: true }));
		run(ctx, 1, calm({ through: true, aim: { x: 50, y: 13 } }));
		run(ctx, 15, calm({ move: { x: 1, y: -1 } }));
		m.flow.chain[0] = 3;
		m.emit('chain', { team: 0, n: 3, x: 29, y: 25 });
		ctx.flush(0.6);
	},

	// 78': a sweet-spot strike rises into the top corner past a diving keeper — goalZoom close-up.
	goal(ctx) {
		const m = stage(ctx, {
			minute: 78,
			score: [2, 1],
			goals: [[0, 5, 23], [1, 5, 41], [0, 4, 66]],
			sol: [[6, 20, 0, 0.9], [24, 15, 0, 0.72], [26, 26, 0, 0.7], [40, 8, 0, 0.6], [42, 38.5, 0, 0.5], [44.5, 15.5, 0.1, 0.52], [47, 24, 0, 0.58]],
			gla: [[62.4, 21.2, PI, 0.9], [53, 20, PI, 0.66], [54, 26, PI, 0.64], [49, 11, PI, 0.6], [50, 38.5, PI, 0.62], [36, 22, PI, 0.75], [40, 18, PI, 0.7]],
		});
		const striker = m.teams[0].players[5];
		hold(ctx, striker);
		run(ctx, 8, input({ move: { x: 1, y: 0 } }));
		m.shoot(striker, 0.9, GOAL_Y0 + 0.7, 1.85, true, true);
		const keeper = m.teams[1].players[0];
		// The keeper commits to a full-stretch dive that the rising strike beats.
		keeper.dive = { ty: GOAL_Y0 + 1.4, tz: 1.8, t: 0, dir: Math.sign(GOAL_Y0 - keeper.y) || -1, beaten: true };
		let dive = null;
		run(ctx, 140, IDLE, () => { dive = keeper.dive || dive; return m.state === 'goal'; });
		run(ctx, 12);
		// Hold the beaten keeper at full stretch and the striker in the follow-through.
		keeper.dive = dive && { ...dive, t: 0.5 };
		striker.kickT = 0.2;
	},

	// 52' SOL 1-1 GLA: HIGH PRESS 2-3-1 — Blaze (sliding) and Castane pinch Ostrand from two
	// sides in a clear triangle while the second striker steps into the passing lane.
	tactics(ctx) {
		const m = stage(ctx, {
			minute: 52,
			score: [1, 1],
			goals: [[0, 5, 23], [1, 5, 41]],
			solTactic: 1,
			sol: [[8, 20, 0, 0.88], [28, 15, 0, 0.83], [30, 26, 0, 0.8], [40, 10, 0, 0.66], [53.3, 23.6, PI, 0.34], [49.4, 20.9, 0.5, 0.42], [43, 24, 0, 0.5]],
			gla: [[62.4, 20, PI, 0.95], [51.5, 22, PI, 0.71], [56.5, 31, PI, 0.7], [44, 8, PI, 0.64], [38, 32, PI, 0.59], [32, 17, PI, 0.8], [40, 21, PI, 0.62]],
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

	// 90' FULL TIME, SOL 3-2 GLA: the grade card over a celebrating stadium.
	fulltime(ctx) {
		const m = stage(ctx, {
			minute: 89,
			score: [3, 2],
			goals: [[0, 5, 23], [1, 5, 41], [0, 4, 66, 3], [0, 5, 78], [1, 3, 81]],
			sol: [[5, 20, 0, 0.7], [22, 14, 0, 0.42], [24, 26, 0, 0.4], [36, 11, -0.4, 0.31], [38, 27, 0.4, 0.28], [41, 19, 0, 0.22], [33, 22, 0, 0.3]],
			gla: [[62, 20, PI, 0.8], [48, 16, PI, 0.36], [47, 25, PI, 0.35], [44, 12, PI, 0.3], [45, 30, PI, 0.33], [30, 21, PI, 0.29], [38, 17, PI, 0.32]],
		});
		Object.assign(m.teamStats[0], { shots: 14, sot: 7, passes: 61, passOk: 50, tackles: 11, saves: 3, possession: 81, corners: 4 });
		Object.assign(m.teamStats[1], { shots: 10, sot: 5, passes: 54, passOk: 41, tackles: 9, saves: 4, possession: 69, corners: 3 });
		// Headline lines for the MVP race; everyone else keeps the staged averages.
		for (const [team, idx, s] of [[0, 0, { saves: 3 }], [0, 4, { assists: 2, sot: 2 }], [0, 5, { shots: 7, sot: 4 }], [1, 0, { saves: 4 }]]) Object.assign(m.teams[team].players[idx].stats, s);
		Object.assign(m.flow, { best: [4, 2], pressRec: [6, 3], sweet: [1, 0], clutchSaves: [[{ minute: 86, name: 'Okoro' }], []] });
		hold(ctx, m.teams[0].players[5]);
		run(ctx, 20, input({ move: { x: 1, y: 0 } }));
		m.clock = 90 * 60 - 0.2;
		run(ctx, 72);
	},
};

export function buildShot(name, ctx) {
	(SHOTS[name] || SHOTS.cover)(ctx);
}

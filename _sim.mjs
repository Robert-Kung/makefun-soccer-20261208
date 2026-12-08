// Temporary playtest harness (deleted after tuning).
import { Match, NO_INPUT } from './game/src/match.js';
function run(seed, tac) {
	const m = new Match(seed); m.waiting = false; m.teams[0].tactic = tac;
	let steps = 0, ch = false, cf = 0;
	while (m.state !== 'fulltime' && steps < 20000) {
		const p = m.control, b = m.ball, inp = { ...NO_INPUT, move: { x: 0, y: 0 } };
		if (b.owner === p) {
			const dg = Math.hypot(56 - p.x, 18 - p.y);
			if (dg < 20 && !ch) { ch = true; cf = 0; }
			if (ch) { cf++; inp.aim = { x: 56, y: 15.5 + (seed % 3) * 2.5 }; if (cf < 26) inp.shootHeld = true; else { inp.shootReleased = true; ch = false; } }
			else { inp.move = { x: 1, y: p.y < 13 ? 0.4 : p.y > 23 ? -0.4 : 0 }; inp.sprint = p.stamina > 0.35; if (steps % 75 === 0) inp.pass = true; else if (steps % 130 === 0 && p.x > 22) inp.through = true; }
		} else {
			ch = false;
			const dx = b.x - p.x, dy = b.y - p.y, d = Math.hypot(dx, dy) || 1;
			inp.move = { x: dx / d, y: dy / d }; inp.sprint = d > 6 && p.stamina > 0.28;
			if (b.owner && b.owner.team === 1 && d < 14 && steps % 240 === 0) inp.press = true;
			if (steps % 120 === 0 && d > 16) inp.switch = true;
		}
		m.update(1 / 60, inp); m.events.length = 0; steps++;
		if (!Number.isFinite(b.x + b.y + b.z)) throw new Error('NaN');
	}
	const t = m.teamStats, pct = (s) => Math.round((100 * s.passOk) / Math.max(1, s.passes));
	return { line: `seed ${seed} tac ${tac} ${m.state} ${m.score.join('-')} | AKN sh ${t[0].shots} pass ${t[0].passOk}/${t[0].passes} | AIR sh ${t[1].shots} pass ${t[1].passOk}/${t[1].passes} (${pct(t[1])}%) | tk ${t[0].tackles}/${t[1].tackles}`, t };
}
const all = [];
for (const [s, t] of [[11, 0], [22, 1], [33, 2], [44, 3], [55, 0], [66, 1], [77, 2], [88, 3]]) { const r = run(s, t); all.push(r.t); console.log(r.line); }
const sum = (i, k) => all.reduce((a, t) => a + t[i][k], 0);
console.log(`AIR pass ${Math.round((100 * sum(1, 'passOk')) / sum(1, 'passes'))}% shots/match ${(sum(1, 'shots') / all.length).toFixed(1)} | AKN shots/match ${(sum(0, 'shots') / all.length).toFixed(1)}`);

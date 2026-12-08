// THE RISO CUP — 8-club single-elimination cup: QF -> SF -> FINAL. Every club is a risograph ink
// with its own AI tactic, 6v6 shape, pace, keeper skill and rating; the other ties are simulated (pens on draws).
import { TEAMS, KEEPER, INK, PAPER } from './config.js';
import { Rng } from './random.js';
import { decided, tally } from './shootout.js';

export const ROUNDS = ['QUARTER-FINAL', 'SEMI-FINAL', 'FINAL'];
export const RND = ['QF', 'SF', 'FINAL'];
const FIRST = 'KSRTMJHDYN';
// id, name, primary, secondary, shorts, keeper, tactic, form, pace, gk, rating, surnames (GK LCB RCB LM RM ST)
const RAW = [
	['AKN', 'AKANE SC'],
	['AIR', 'AIRO FC', '#FFE033', '#1F49C7', PAPER, '#C77DDB', 0, 0, 0.97, 0.9, 72, 'Ogawa Iwai Saeki Fujimoto Kanda Odagiri'],
	['SOR', 'SORA ATHLETIC', '#6CCBF2', PAPER, '#1A2B6D', '#FF9ED2', 0, 1, 1, 0.95, 80, 'Hoshino Kudo Ueda Mizuno Arai Sorano'],
	['SUM', 'SUMI ROVERS', '#2B2F38', PAPER, '#2B2F38', '#FFE033', 2, 0, 1.01, 0.96, 79, 'Kuroda Ishida Endo Nagai Imai Sumida'],
	['KOB', 'KOBALT XI', '#1F49C7', PAPER, INK, '#FFB000', 3, 1, 0.98, 0.94, 76, 'Aoki Noda Sakai Ono Kono Takeda'],
	['VER', 'VERMILION UTD', '#FF7A1A', INK, INK, '#7BE0A0', 1, 2, 1, 0.92, 78, 'Murata Goto Abe Kimura Seki Hino'],
	['KII', 'KIIRO CITY', '#FFD21A', INK, INK, '#C77DDB', 1, 2, 1.03, 0.98, 86, 'Kinoshita Oda Mori Yagi Baba Kiyama'],
	['MID', 'MIDORI CLUB', '#2FAE5B', PAPER, PAPER, '#FFB000', 2, 0, 0.99, 0.93, 77, 'Midorikawa Hara Kubo Tani Ota Shiba'],
];
const light = (hex) => parseInt(hex.slice(1, 3), 16) * 0.3 + parseInt(hex.slice(3, 5), 16) * 0.59 + parseInt(hex.slice(5, 7), 16) * 0.11 > 150;

export const CLUBS = RAW.map(([id, name, primary, secondary, shorts, keeper, tactic = 0, form = 0, pace = 1, gk = 1.08, rating = 84, names], i) => {
	if (!i) return { ...TEAMS[0], tactic: 0, form: 0, pace: 1, gk, rating, ink: PAPER };
	const roster = TEAMS[1].roster.map((r, k) => ({ ...r, name: `${FIRST[(k * 3 + i) % 10]} ${names.split(' ')[k]}` }));
	return { id, name, short: name.split(' ')[0], primary, secondary, shorts, socks: primary, num: secondary, keeper, keeperShorts: INK, roster, tactic, form, pace, gk, rating, ink: light(primary) ? INK : PAPER };
});

// Dresses match side `side` as club `ci`: kit, names, AI plan, shape, pace and keeper skill.
export function applyClub(match, side, ci) {
	const c = CLUBS[ci], t = match.teams[side];
	Object.assign(TEAMS[side], c);
	KEEPER.skill[side] = c.gk;
	t.club = ci; t.base = c.tactic;
	if (side) t.form = c.form;
	t.players.forEach((p, k) => Object.assign(p, { name: c.roster[k].name, num: c.roster[k].num, pace: c.pace }));
}

const winner = (t) => (t.g[0] !== t.g[1] ? (t.g[0] > t.g[1] ? t.a : t.b) : t.p[0] > t.p[1] ? t.a : t.b);

export class Cup {
	constructor(seed = 1) { this.reset(seed); }

	reset(seed = 1) {
		this.rng = new Rng(seed * 7919 + 3);
		this.round = 0;
		this.champion = -1;
		this.script = null;
		this.rounds = [[[0, 1], [2, 3], [4, 5], [6, 7]].map(([a, b]) => ({ a, b, g: null, p: null, w: -1 })), [], []];
	}

	get tie() { return this.rounds[this.round].find((t) => t.a === 0 || t.b === 0); }
	get opponent() { const t = this.tie; return t ? (t.a ? t.a : t.b) : 1; }
	get alive() { return !this.rounds.some((ts) => ts.some((t) => !(t.a && t.b) && t.w > 0)); }

	// Seeded penalty shootout between two ratings, kick by kick under the same law as the played one.
	pens(ra, rb) {
		const so = { kicks: [[], []] };
		for (let i = 0; !decided(so); i++) so.kicks[i % 2].push(this.rng.chance(0.7 + ((i % 2 ? rb : ra) - 80) * 0.005));
		return tally(so);
	}

	// Rating duel: six chances each, conversion tilted by the rating gap.
	simTie(t) {
		const f = this.script && this.script.shift(), ra = CLUBS[t.a].rating, rb = CLUBS[t.b].rating, r = this.rng;
		const goals = (x, y) => { let n = 0; for (let i = 0; i < 6; i++) if (r.chance(0.2 + (x - y) * 0.008)) n++; return n; };
		t.g = f ? f.slice(0, 2) : [goals(ra, rb), goals(rb, ra)];
		t.p = f ? f[2] || null : t.g[0] === t.g[1] ? this.pens(ra, rb) : null;
		t.w = winner(t);
	}

	// The human result (AKANE first), the rest of the round, then the next round's pairings.
	// Knocked out: the remaining rounds play out so the bracket always reaches a champion.
	record(goals, pens = null) {
		const t = this.tie, flip = t.a !== 0;
		t.g = flip ? [goals[1], goals[0]] : goals.slice();
		t.p = pens && (flip ? [pens[1], pens[0]] : pens.slice());
		t.w = winner(t);
		for (let r = this.round; r < 3; r++) {
			for (const o of this.rounds[r]) if (o.w < 0) this.simTie(o);
			const w = this.rounds[r].map((o) => o.w);
			if (r < 2 && !this.rounds[r + 1].length) this.rounds[r + 1] = [0, 2].slice(0, w.length / 2).map((i) => ({ a: w[i], b: w[i + 1], g: null, p: null, w: -1 }));
			if (r === 2) this.champion = w[0];
			if (t.w === 0 && r === this.round) break;
		}
		if (this.round === 2) this.champion = this.rounds[2][0].w;
	}

	advance() { if (this.round < 2) this.round++; }

	// Read-only view for the HUD bracket: names, kit, scores, "1-1 (4-3 P)" notes.
	view() {
		return this.rounds.map((ties) => ties.map((t) => ({
			a: CLUBS[t.a], b: CLUBS[t.b], g: t.g, w: t.w < 0 ? null : CLUBS[t.w], me: t.a === 0 || t.b === 0,
			note: t.g ? `${t.g[0]}-${t.g[1]}${t.p ? ` (${t.p[0]}-${t.p[1]} P)` : ''}` : 'vs',
		})));
	}
}

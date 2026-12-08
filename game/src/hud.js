// Broadcast HUD: scoreboard with the Momentum bar, Clutch clock, live commentary ticker,
// goal banner, toasts, controlled-player plate, tactics strip with radar and the grade card.
import { PITCH, TEAMS, TACTICS, ROLE_LABEL, FLOW } from './config.js';

const surname = (p) => p.name.split(' ').slice(1).join(' ');
const NAME = (p) => surname(p).toUpperCase();
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
// Ticker priority: a quieter line never cuts off a louder one for its first four seconds.
const PRIO = { shot: 2, tactic: 2, trap: 3, chain: 3, save: 3, post: 3, fire: 3, whistle: 4, clutch: 4, goal: 5, fulltime: 6 };

export class Hud {
	constructor(onRestart) {
		// Every element with an id, keyed in camelCase: 'tk-text' -> this.el.tkText.
		this.el = Object.fromEntries([...document.querySelectorAll('[id]')].map((e) => [e.id.replace(/-(\w)/g, (_, c) => c.toUpperCase()), e]));
		this.chips = [...document.querySelectorAll('.tactic-chip')];
		this.radar = this.el.radar.getContext('2d');
		this.toastT = 0;
		this.bannerT = 0;
		this.last = {};
		this.intro = this.el.tkText.textContent;
		this.tick = { p: 0, age: 0 };
		this.el.playAgain.addEventListener('click', () => onRestart());
	}

	// Live commentary: one hot, minute-stamped line per big moment.
	say(ev, match) {
		const [H, A] = TEAMS, side = TEAMS[ev.team] || H, sc = `${match.score[0]}-${match.score[1]}`;
		const deep = (team, x) => (team ? 1 - x / PITCH.L : x / PITCH.L);
		let min = `${Math.max(1, match.minute)}'`, text = null, team = ev.team;
		switch (ev.type) {
			case 'goal':
				min = `${ev.minute}'`;
				text = !ev.scorer ? `OWN GOAL! ${side.short} GIFTED ONE UNDER THE LIGHTS, ${H.id} ${sc} ${A.id}!`
					: ev.sweet ? `RISING VOLLEY! ${NAME(ev.scorer)} CURVES A SWEET-SPOT SCREAMER INTO THE ${ev.high ? 'TOP' : 'BOTTOM'} CORNER!`
						: ev.chain >= FLOW.chain ? `WHAT A TEAM GOAL! ${ev.chain} PASSES, THEN ${NAME(ev.scorer)} APPLIES THE FINISH!`
							: ev.minute >= FLOW.clutchMinute ? `CLUTCH! ${NAME(ev.scorer)} STRIKES LATE FOR ${side.short}, ${H.id} ${sc} ${A.id}!`
								: `GOAL! ${NAME(ev.scorer)} BEATS ${NAME(match.teams[1 - ev.team].players[0])}, ${H.id} ${sc} ${A.id}!`;
				break;
			case 'chain':
				text = ev.n >= 5 ? `${ev.n} PASSES AND COUNTING! ${side.short} ARE PLAYING KEEP-BALL!`
					: `SILKY ${ev.n}-PASS CHAIN! ${side.short} CARVE OPEN THE ${deep(ev.team, ev.x) > 0.66 ? 'DEFENCE' : 'MIDFIELD'}!`;
				break;
			case 'trap': text = `TWO-MAN PRESS TRAP! ${side.short} PINCH ${NAME(ev.victim)} ${deep(ev.team, ev.x) > 0.5 ? 'HIGH UP THE PITCH' : 'DEEP IN THEIR OWN HALF'}!`; break;
			case 'shot': if (ev.sweet) text = `PERFECT CHARGE! ${NAME(ev.p)} UNLEASHES A SWEET-SPOT STRIKE!`; break;
			case 'save': text = `WHAT A STOP! ${NAME(ev.k)} ${ev.caught ? 'GATHERS IT CLEANLY' : 'FINGERTIPS IT AWAY'}!`; break;
			case 'post': text = 'OFF THE WOODWORK! THE FRAME IS STILL RINGING!'; break;
			case 'fire': text = `${side.short} ARE ON FIRE! MOMENTUM MAXED, +6% PACE!`; break;
			case 'clutch': text = 'CLUTCH TIME! FIVE MINUTES TO WRITE THE STORY!'; break;
			case 'tactic': text = `${H.short} SWITCH TO ${ev.tactic.label} ${ev.tactic.shape}!`; break;
			case 'whistle':
				if (ev.kind === 'half') text = `HALF TIME! ${H.id} ${sc} ${A.id} AT THE BREAK.`;
				else if (ev.kind === 'start' && match.clock < 1) { min = 'KO'; text = `KICK-OFF! ${H.name} v ${A.name} UNDER THE FLOODLIGHTS!`; }
				else if (ev.kind === 'start' && match.clock === 2700) text = 'SECOND HALF UNDER WAY! THE LIGHTS BURN BRIGHTER.';
				break;
			case 'fulltime': {
				const s = ev.summary, w = s.winner, d = Math.abs(s.score[0] - s.score[1]), hi = Math.max(...s.score), lo = Math.min(...s.score);
				min = "90'";
				text = w < 0 ? `FULL TIME! HONOURS EVEN, ${H.name} ${sc} ${A.name}!`
					: `FULL TIME! ${TEAMS[w].name} ${d > 2 ? 'SWEEP ASIDE' : d > 1 ? 'BEAT' : 'EDGE'} ${TEAMS[1 - w].name} ${hi}-${lo} ${hi + lo > 3 ? 'IN A FLOODLIT CLASSIC' : 'UNDER THE LIGHTS'}!`;
				team = w;
				break;
			}
			default: break;
		}
		const p = PRIO[ev.type];
		if (!text || (p < this.tick.p && this.tick.age < 4)) return;
		this.tick = { p, age: 0 };
		const e = this.el;
		e.tkMin.textContent = min;
		e.tkText.textContent = text;
		e.ticker.className = 'ticker';
		void e.ticker.offsetWidth;
		e.ticker.className = `ticker new ${team === 0 ? 'sol' : team === 1 ? 'gla' : ''}`;
	}

	set(key, value) {
		if (this.last[key] === value) return;
		this.last[key] = value;
		this.el[key].textContent = value;
	}

	toast(text, tone = '') {
		const t = this.el.toast;
		t.textContent = text;
		t.className = `toast show ${tone}`;
		this.toastT = 1.6;
	}

	// Toasts only for restarts and pinch wins; the press call lights the tactics strip.
	onEvent(ev, match) {
		this.say(ev, match);
		const side = ev.team === 0 ? 'sol' : 'gla';
		switch (ev.type) {
			case 'goal': this.showGoal(ev); break;
			case 'out': this.toast(ev.kind, side); break;
			case 'tackle': if (ev.pinch) this.toast('PINCH WIN — BALL STOLEN', side); break;
			case 'fulltime': this.showFulltime(ev.summary); break;
			default: break;
		}
	}

	showGoal(ev) {
		this.el.goalBanner.className = `goal-banner show ${ev.team === 0 ? 'sol' : 'gla'}`;
		const who = ev.scorer ? `#${ev.scorer.num} ${ev.scorer.name.toUpperCase()}` : 'OWN GOAL';
		const tags = [ev.sweet && 'SWEET SPOT', ev.chain >= 3 && `${ev.chain}-PASS CHAIN`].filter(Boolean).join(' · ');
		this.el.bannerLine.textContent = `${who} ${ev.minute}'  ·  ${TEAMS[0].id} ${ev.score[0]}–${ev.score[1]} ${TEAMS[1].id}${tags ? `  ·  ${tags}` : ''}`;
		this.bannerT = 3.4;
	}

	hideOverlays() {
		this.el.goalBanner.className = 'goal-banner';
		this.el.fulltime.hidden = true;
		this.el.toast.className = 'toast';
		this.bannerT = 0;
		this.toastT = 0;
	}

	// Restart: the ticker returns to the pre-match line.
	resetTicker() {
		this.el.tkMin.textContent = 'LIVE';
		this.el.tkText.textContent = this.intro;
		this.el.ticker.className = 'ticker';
		this.tick = { p: 0, age: 0 };
	}

	update(match, dt) {
		const e = this.el, f = match.flow;
		this.tick.age += dt;
		this.set('scoreHome', String(match.score[0]));
		this.set('scoreAway', String(match.score[1]));
		this.set('clock', match.clockText());
		const clutch = match.clutch && match.state !== 'fulltime';
		this.set('half', match.state === 'fulltime' ? 'FT' : match.state === 'halftime' ? 'HT' : clutch ? 'CLUTCH' : match.half === 1 ? '1ST' : '2ND');
		e.sbClock.classList.toggle('clutch', clutch);
		e.momHome.style.width = `${Math.round(f.momentum[0] * 100)}%`;
		e.momAway.style.width = `${Math.round(f.momentum[1] * 100)}%`;
		const fire = f.fireT[0] > 0 ? 0 : f.fireT[1] > 0 ? 1 : -1;
		e.momHome.parentNode.classList.toggle('fire', f.fireT[0] > 0);
		e.momAway.parentNode.classList.toggle('fire', f.fireT[1] > 0);
		this.set('momLabel', fire < 0 ? 'MOMENTUM' : `${TEAMS[fire].id} ON FIRE`);
		e.momLabel.className = fire < 0 ? '' : fire ? 'gla' : 'sol';

		if (this.toastT > 0 && (this.toastT -= dt) <= 0) e.toast.className = 'toast';
		if (this.bannerT > 0 && (this.bannerT -= dt) <= 0) e.goalBanner.className = 'goal-banner';

		const waiting = match.state === 'kickoff' && match.waiting;
		e.kickoffHint.hidden = !waiting;
		e.possession.hidden = waiting;
		const ts = match.teamStats, total = ts[0].possession + ts[1].possession;
		const pct = total > 0 ? Math.round((ts[0].possession / total) * 100) : 50;
		this.set('possHome', `${pct}%`);
		this.set('possAway', `${100 - pct}%`);
		e.possBar.style.width = `${pct}%`;

		const c = match.control;
		if (c) {
			this.set('plateNum', String(c.num));
			this.set('plateName', c.name.toUpperCase());
			this.set('plateRole', `${ROLE_LABEL[c.role]} · ${c.hasBall ? 'ON BALL' : c.pressing ? 'PRESSING' : 'OFF BALL'}`);
			e.plateStamina.style.width = `${Math.round(c.stamina * 100)}%`;
			e.plateStamina.className = c.stamina > 0.6 ? 'ok' : c.stamina > 0.32 ? 'mid' : 'low';
			this.set('plateStat', `G ${c.stats.goals} · SH ${c.stats.shots} · PS ${c.stats.passOk}/${c.stats.passes} · TK ${c.stats.tackles} · CHAIN ${f.chain[0]}`);
		}
		const team = match.teams[0], tac = TACTICS[team.tactic];
		this.set('tacticName', tac.label);
		this.chips.forEach((chip, i) => chip.classList.toggle('active', i === team.tactic));
		const pressOn = team.pressCall > 0;
		this.set('pressState', `${tac.shape} · ${pressOn ? 'DOUBLE PRESS ACTIVE' : `E · DOUBLE PRESS · WINS ${f.pressRec[0]}`}`);
		e.pressState.classList.toggle('on', pressOn);
		this.drawRadar(match);
	}

	drawRadar(match) {
		const g = this.radar, w = g.canvas.width, h = g.canvas.height, sx = w / PITCH.L, sy = h / PITCH.W;
		g.fillStyle = '#0d3b1b'; g.fillRect(0, 0, w, h);
		g.strokeStyle = 'rgba(255,255,255,0.45)'; g.lineWidth = 1;
		g.strokeRect(0.5, 0.5, w - 1, h - 1);
		g.strokeRect(w / 2, -1, 0, h + 2);
		for (const x of [0.5, w - PITCH.boxD * sx - 0.5]) g.strokeRect(x, (h - PITCH.boxW * sy) / 2, PITCH.boxD * sx, PITCH.boxW * sy);
		for (const p of match.players) {
			g.fillStyle = p.isGK ? TEAMS[p.team].keeper : TEAMS[p.team].primary;
			g.beginPath(); g.arc(p.x * sx, p.y * sy, p.human ? 3.6 : 2.8, 0, 7); g.fill();
			if (p.human) { g.strokeStyle = '#FFD166'; g.lineWidth = 1.5; g.stroke(); }
		}
		const b = match.ball;
		g.fillStyle = '#fff';
		g.beginPath(); g.arc(b.x * sx, b.y * sy, 2.4, 0, 7); g.fill();
	}

	showFulltime(s) {
		const e = this.el, [h, a] = s.teams, gr = s.grade;
		this.hideOverlays();
		this.set('ftScore', `${s.score[0]} – ${s.score[1]}`);
		this.set('ftTitle', s.winner < 0 ? 'HONOURS EVEN' : `${s.teams[s.winner].team.name} WIN`);
		const goalsOf = (team) => s.goals.filter((g) => g.team === team).map((g) => `${g.scorer ? surname(g.scorer) : 'OG'} ${g.minute}'`).join(' · ') || '—';
		this.set('ftHomeGoals', goalsOf(0));
		this.set('ftAwayGoals', goalsOf(1));
		this.set('ftGrade', gr.grade);
		this.set('ftPoints', `${gr.points} PTS`);
		e.ftGrade.className = `g-${gr.grade}`;
		e.ftMedals.replaceChildren(...gr.medals.map((m) => {
			const li = el('li');
			li.append(el('b', '', m.title), el('small', '', m.detail));
			return li;
		}));
		const rows = [
			['Possession', h.possessionPct, a.possessionPct, '%'],
			['On Target', h.sot, a.sot, ''],
			['Pass Acc.', h.passPct, a.passPct, '%'],
			['Tackles', h.tackles, a.tackles, ''],
		];
		e.ftStats.replaceChildren(...rows.map(([label, l, r, unit]) => {
			const row = el('div', 'ft-row'), bar = el('div', 'ft-bar'), sum = l + r || 1;
			const bl = el('i', 'l'), br = el('i', 'r');
			bl.style.width = `${(l / sum) * 100}%`;
			br.style.width = `${(r / sum) * 100}%`;
			bar.append(bl, el('span', '', label), br);
			row.append(el('b', '', `${l}${unit}`), bar, el('b', '', `${r}${unit}`));
			return row;
		}));
		const m = s.mvp;
		if (m) {
			const st = m.stats, q = (c) => e.ftMvp.querySelector(c);
			e.ftMvp.className = `ft-mvp ${m.team === 0 ? 'sol' : 'gla'}`;
			q('.mvp-name').textContent = `#${m.num} ${m.name.toUpperCase()}`;
			q('.mvp-line').textContent = m.isGK ? `${st.saves} saves` : `${st.goals} G · ${st.assists} A · ${st.tackles} TK`;
			q('.mvp-rating').textContent = m.rating.toFixed(1);
		}
		e.fulltime.hidden = false;
	}
}

// Poster HUD: slanted scoreboard, clock tag with momentum ticks, GOAL! banner, toasts, the
// player card with a fat stamina bar, possession plate, the tactics + minimap deck and the
// full-time poster card.
import { TEAMS, ROLE_LABEL, PITCH, TEAL, TEAL2, INK, WHITE } from './config.js';

const surname = (p) => p.name.split(' ').slice(1).join(' ');
const short = (p) => `${p.name[0]}. ${surname(p).toUpperCase()}`;
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const ticks = (box, n) => { box.replaceChildren(...Array.from({ length: n }, () => el('i'))); return [...box.children]; };

export class Hud {
	constructor(onRestart, onTactic) {
		// Every element with an id, keyed in camelCase: 'plate-num' -> this.el.plateNum.
		this.el = Object.fromEntries([...document.querySelectorAll('[id]')].map((e) => [e.id.replace(/-(\w)/g, (_, c) => c.toUpperCase()), e]));
		this.cards = [...document.querySelectorAll('.card')];
		this.cards.forEach((c, i) => c.addEventListener('click', () => { onTactic(i); c.blur(); }));
		this.momH = ticks(this.el.momHome, 10);
		this.momA = ticks(this.el.momAway, 10);
		this.radar = this.el.radar.getContext('2d');
		this.toastT = 0;
		this.bannerT = 0;
		this.last = {};
		this.el.playAgain.addEventListener('click', () => onRestart());
	}

	set(key, value) {
		if (this.last[key] === value) return;
		this.last[key] = value;
		this.el[key].textContent = value;
	}

	toast(text, tone = '') {
		this.el.toast.textContent = text;
		this.el.toast.className = `toast show ${tone}`;
		this.toastT = 1.6;
	}

	onEvent(ev, match) {
		const side = ev.team === 0 ? 'akn' : 'air';
		switch (ev.type) {
			case 'goal': this.showGoal(ev); break;
			case 'out': this.toast(ev.kind, side); break;
			case 'tackle': if (ev.pinch) this.toast('PINCH WIN — BALL STOLEN', side); break;
			case 'tactic': this.toast(`${ev.tactic.label} ${ev.tactic.shape}`, 'akn'); break;
			case 'clutch': this.toast('CLUTCH TIME · 85\'', 'akn'); break;
			case 'whistle': if (ev.kind === 'half') this.toast(`HALF TIME · ${match.score[0]} | ${match.score[1]}`); break;
			case 'fulltime': this.showFulltime(ev.summary); break;
			default: break;
		}
	}

	showGoal(ev) {
		this.el.goalBanner.className = `goal-banner show ${ev.team === 0 ? 'akn' : 'air'}`;
		const who = ev.scorer ? `#${ev.scorer.num} ${short(ev.scorer)}` : 'OWN GOAL';
		const tags = [ev.sweet && 'SWEET SPOT', ev.chain >= 3 && `${ev.chain}-PASS CHAIN`].filter(Boolean).join(' · ');
		this.el.bannerLine.textContent = `${who} ${ev.minute}' · ${TEAMS[0].short} ${ev.score[0]}–${ev.score[1]} ${TEAMS[1].short}${tags ? ` · ${tags}` : ''}`;
		this.bannerT = 3.4;
	}

	hideOverlays() {
		this.el.goalBanner.className = 'goal-banner';
		this.el.fulltime.hidden = true;
		this.el.toast.className = 'toast';
		this.bannerT = 0;
		this.toastT = 0;
	}

	update(match, dt) {
		const e = this.el, f = match.flow;
		this.set('scoreHome', String(match.score[0]));
		this.set('scoreAway', String(match.score[1]));
		this.set('clock', match.clockText());
		const clutch = match.clutch && match.state !== 'fulltime';
		this.set('half', match.state === 'fulltime' ? 'FULL TIME' : match.state === 'halftime' ? 'HALF TIME' : clutch ? 'CLUTCH' : match.half === 1 ? '1ST HALF' : '2ND HALF');
		e.tag.classList.toggle('clutch', clutch);
		this.momH.forEach((t, i) => t.classList.toggle('on', i < Math.round(f.momentum[0] * 10)));
		this.momA.forEach((t, i) => t.classList.toggle('on', i < Math.round(f.momentum[1] * 10)));
		const fire = f.fireT[0] > 0 ? 0 : f.fireT[1] > 0 ? 1 : -1;
		this.set('momLabel', fire < 0 ? 'MOM' : `${TEAMS[fire].id} ON FIRE`);
		e.mom.classList.toggle('fire', fire >= 0);

		if (this.toastT > 0 && (this.toastT -= dt) <= 0) e.toast.className = 'toast';
		if (this.bannerT > 0 && (this.bannerT -= dt) <= 0) e.goalBanner.className = 'goal-banner';
		e.kickoffHint.hidden = !(match.state === 'kickoff' && match.waiting);

		const ts = match.teamStats, total = ts[0].possession + ts[1].possession;
		const pct = total > 0 ? Math.round((ts[0].possession / total) * 100) : 50;
		this.set('possHome', `${pct}%`);
		this.set('possAway', `${100 - pct}%`);
		e.possBar.style.width = `${pct}%`;

		const c = match.control;
		if (c) {
			const st = Math.round(c.stamina * 100);
			this.set('plateNum', String(c.num));
			this.set('plateName', short(c));
			this.set('plateSta', String(st));
			e.plateFill.style.width = `${st}%`;
			e.plateMeter.classList.toggle('low', st <= 32);
			this.set('plateStat', `${ROLE_LABEL[c.role].toUpperCase()} · G${c.stats.goals} SH${c.stats.shots} PS${c.stats.passOk}/${c.stats.passes}`);
		}
		this.drawRadar(match);
		const team = match.teams[0], pressOn = team.pressCall > 0;
		this.cards.forEach((card, i) => {
			card.classList.toggle('on', i === team.tactic || (i === 1 && pressOn));
			card.classList.toggle('call', i === 1 && pressOn && team.tactic !== 1);
		});
		this.set('pressState', pressOn ? 'DOUBLE PRESS · ON' : `E · PRESS · WINS ${f.pressRec[0]}`);
		e.pressState.classList.toggle('on', pressOn);
	}

	// Riso minimap: teal mowing bands, white lines, red / yellow player dots, white ball.
	drawRadar(match) {
		const g = this.radar, w = g.canvas.width, h = g.canvas.height, sx = w / PITCH.L, sy = h / PITCH.W;
		const box = (x0, d, bw) => g.strokeRect(x0, (h - bw * sy) / 2, d * sx, bw * sy);
		for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? TEAL2 : TEAL; g.fillRect((i * w) / 8, 0, w / 8 + 1, h); }
		g.strokeStyle = WHITE; g.lineWidth = 2.5;
		g.strokeRect(4, 4, w - 8, h - 8);
		g.beginPath(); g.moveTo(w / 2, 4); g.lineTo(w / 2, h - 4); g.moveTo(w / 2 + PITCH.circleR * sx, h / 2); g.arc(w / 2, h / 2, PITCH.circleR * sx, 0, Math.PI * 2); g.stroke();
		box(4, PITCH.boxD, PITCH.boxW); box(w - 4 - PITCH.boxD * sx, PITCH.boxD, PITCH.boxW);
		const dot = (x, y, r, col) => { g.beginPath(); g.arc(x * sx, y * sy, r, 0, Math.PI * 2); g.fillStyle = col; g.fill(); g.stroke(); };
		g.strokeStyle = INK; g.lineWidth = 2;
		for (const p of match.players) {
			if (p.human) { g.save(); g.strokeStyle = WHITE; g.lineWidth = 3; g.beginPath(); g.arc(p.x * sx, p.y * sy, 13, 0, Math.PI * 2); g.stroke(); g.restore(); }
			dot(p.x, p.y, 8, TEAMS[p.team].primary);
		}
		dot(match.ball.x, match.ball.y, 6, WHITE);
	}

	showFulltime(s) {
		const e = this.el, [h, a] = s.teams, gr = s.grade;
		this.hideOverlays();
		this.set('ftScore', `${s.score[0]} | ${s.score[1]}`);
		this.set('ftTitle', s.winner < 0 ? 'HONOURS EVEN' : `${s.teams[s.winner].team.name} WIN THE RISO CUP`);
		const goalsOf = (team) => s.goals.filter((g) => g.team === team).map((g) => `${g.scorer ? surname(g.scorer) : 'OG'} ${g.minute}'`).join(' · ') || '—';
		this.set('ftHomeGoals', goalsOf(0));
		this.set('ftAwayGoals', goalsOf(1));
		this.set('ftGrade', gr.grade);
		this.set('ftPoints', `${gr.points} PTS`);
		e.ftMedals.replaceChildren(...gr.medals.map((m) => {
			const li = el('li');
			li.append(el('b', '', m.title), el('small', '', m.detail));
			return li;
		}));
		const rows = [['Possession', h.possessionPct, a.possessionPct, '%'], ['On Target', h.sot, a.sot, ''], ['Pass Acc', h.passPct, a.passPct, '%']];
		e.ftStats.replaceChildren(...rows.map(([label, l, r, unit]) => {
			const row = el('div', 'ft-row'), bar = el('div', 'ft-bar'), sum = l + r || 1, bl = el('i', 'l'), br = el('i', 'r');
			bl.style.width = `${(l / sum) * 100}%`;
			br.style.width = `${(r / sum) * 100}%`;
			bar.append(bl, br);
			row.append(el('span', '', label), el('b', '', `${l}${unit}`), bar, el('b', '', `${r}${unit}`));
			return row;
		}));
		const m = s.mvp;
		if (m) {
			const st = m.stats, q = (c) => e.ftMvp.querySelector(c);
			q('.mvp-name').textContent = `#${m.num} ${short(m)}`;
			q('.mvp-line').textContent = m.isGK ? `${st.saves} saves` : `${st.goals} G · ${st.assists} A · ${st.tackles} TK`;
			q('.mvp-rating').textContent = m.rating.toFixed(1);
		}
		e.fulltime.hidden = false;
	}
}

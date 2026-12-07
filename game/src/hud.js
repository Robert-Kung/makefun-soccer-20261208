// Broadcast HUD: scoreboard, goal banner, toasts, controlled-player plate,
// tactic card, radar and the full-time statistics panel.
import { PITCH, TEAMS, TACTICS, ROLE_LABEL } from './config.js';

const $ = (id) => document.getElementById(id);
const surname = (p) => p.name.split(' ').slice(1).join(' ');

export class Hud {
  constructor(onRestart) {
    this.el = {
      home: $('score-home'), away: $('score-away'), clock: $('clock'), half: $('half'),
      toast: $('toast'), banner: $('goal-banner'), bannerTitle: $('banner-title'), bannerLine: $('banner-line'), bannerScore: $('banner-score'),
      hint: $('kickoff-hint'), poss: $('possession'), possHome: $('poss-home'), possAway: $('poss-away'), possBar: $('poss-bar'),
      plateNum: $('plate-num'), plateName: $('plate-name'), plateRole: $('plate-role'), plateStamina: $('plate-stamina'), plateStat: $('plate-stat'),
      tacticName: $('tactic-name'), tacticBlurb: $('tactic-blurb'), chips: [...document.querySelectorAll('.tactic-chip')], press: $('press-state'),
      radar: $('radar'), fulltime: $('fulltime'), ftScore: $('ft-score'), ftHome: $('ft-home-goals'), ftAway: $('ft-away-goals'),
      ftStats: $('ft-stats'), ftMvp: $('ft-mvp'), ftTitle: $('ft-title'), again: $('play-again'),
    };
    this.radar = this.el.radar.getContext('2d');
    this.toastT = 0;
    this.bannerT = 0;
    this.last = {};
    this.el.again.addEventListener('click', () => onRestart());
  }

  set(key, el, value) {
    if (this.last[key] === value) return;
    this.last[key] = value;
    el.textContent = value;
  }

  toast(text, tone = '') {
    const t = this.el.toast;
    t.textContent = text;
    t.className = `toast show ${tone}`;
    this.toastT = 1.6;
  }

  onEvent(ev, match) {
    switch (ev.type) {
      case 'goal': this.showGoal(ev, match); break;
      case 'save': this.toast(ev.caught ? 'GREAT SAVE!' : 'PARRIED AWAY!', ev.team === 0 ? 'sol' : 'gla'); break;
      case 'post': this.toast('OFF THE WOODWORK!', 'warn'); break;
      case 'out': this.toast(ev.kind, ev.team === 0 ? 'sol' : 'gla'); break;
      case 'tackle': if (ev.pinch) this.toast('PINCH WIN — BALL STOLEN', ev.team === 0 ? 'sol' : 'gla'); break;
      case 'press': this.toast('DOUBLE PRESS CALLED', 'sol'); break;
      case 'tactic': this.toast(`TACTIC: ${ev.tactic.label}`, 'sol'); break;
      case 'whistle': if (ev.kind === 'half') this.toast('HALF TIME', 'warn'); break;
      case 'fulltime': this.showFulltime(ev.summary); break;
      default: break;
    }
  }

  showGoal(ev, match) {
    const team = TEAMS[ev.team];
    const b = this.el.banner;
    b.className = `goal-banner show ${ev.team === 0 ? 'sol' : 'gla'}`;
    this.el.bannerTitle.textContent = 'GOAL!';
    const who = ev.scorer ? `#${ev.scorer.num} ${ev.scorer.name.toUpperCase()}` : 'OWN GOAL';
    const assist = ev.assist ? `  ·  ASSIST ${surname(ev.assist).toUpperCase()}` : '';
    this.el.bannerLine.textContent = `${who}  ${ev.minute}'${assist}`;
    this.el.bannerScore.textContent = `${TEAMS[0].id} ${ev.score[0]} – ${ev.score[1]} ${TEAMS[1].id}  ·  ${team.name}`;
    this.bannerT = 3.6;
  }

  hideOverlays() {
    this.el.banner.className = 'goal-banner';
    this.el.fulltime.hidden = true;
    this.el.toast.className = 'toast';
    this.bannerT = 0;
    this.toastT = 0;
  }

  update(match, dt) {
    const e = this.el;
    this.set('home', e.home, String(match.score[0]));
    this.set('away', e.away, String(match.score[1]));
    this.set('clock', e.clock, match.clockText());
    const half = match.state === 'fulltime' ? 'FT' : match.state === 'halftime' ? 'HT' : match.half === 1 ? '1ST' : '2ND';
    this.set('half', e.half, half);

    if (this.toastT > 0) { this.toastT -= dt; if (this.toastT <= 0) e.toast.className = 'toast'; }
    if (this.bannerT > 0) { this.bannerT -= dt; if (this.bannerT <= 0) e.banner.className = 'goal-banner'; }

    const waiting = match.state === 'kickoff' && match.waiting;
    e.hint.hidden = !waiting;
    e.poss.hidden = waiting;
    const ts = match.teamStats;
    const total = ts[0].possession + ts[1].possession;
    const pct = total > 0 ? Math.round((ts[0].possession / total) * 100) : 50;
    this.set('possH', e.possHome, `${pct}%`);
    this.set('possA', e.possAway, `${100 - pct}%`);
    e.possBar.style.width = `${pct}%`;

    const c = match.control;
    if (c) {
      this.set('pn', e.plateNum, String(c.num));
      this.set('pname', e.plateName, c.name.toUpperCase());
      this.set('prole', e.plateRole, `${ROLE_LABEL[c.role]} · ${c.hasBall ? 'ON THE BALL' : c.pressing ? 'PRESSING' : 'OFF THE BALL'}`);
      e.plateStamina.style.width = `${Math.round(c.stamina * 100)}%`;
      e.plateStamina.className = c.stamina > 0.6 ? 'ok' : c.stamina > 0.32 ? 'mid' : 'low';
      this.set('pstat', e.plateStat, `G ${c.stats.goals}  ·  SH ${c.stats.shots}  ·  PS ${c.stats.passOk}/${c.stats.passes}  ·  TK ${c.stats.tackles}`);
    }

    const tac = TACTICS[match.teams[0].tactic];
    this.set('tname', e.tacticName, tac.label);
    this.set('tblurb', e.tacticBlurb, tac.blurb);
    e.chips.forEach((chip, i) => chip.classList.toggle('active', i === match.teams[0].tactic));
    const pressOn = match.teams[0].pressCall > 0;
    this.set('press', e.press, pressOn ? 'DOUBLE PRESS ACTIVE' : 'E · CALL DOUBLE PRESS');
    e.press.classList.toggle('on', pressOn);

    this.drawRadar(match);
  }

  drawRadar(match) {
    const g = this.radar;
    const w = g.canvas.width, h = g.canvas.height;
    const sx = w / PITCH.L, sy = h / PITCH.W;
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#0d3b1b';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,0.45)';
    g.lineWidth = 1;
    g.strokeRect(0.5, 0.5, w - 1, h - 1);
    g.beginPath();
    g.moveTo(w / 2, 0); g.lineTo(w / 2, h);
    g.stroke();
    g.beginPath(); g.arc(w / 2, h / 2, PITCH.circleR * sx, 0, Math.PI * 2); g.stroke();
    g.strokeRect(0.5, (h - PITCH.boxW * sy) / 2, PITCH.boxD * sx, PITCH.boxW * sy);
    g.strokeRect(w - PITCH.boxD * sx - 0.5, (h - PITCH.boxW * sy) / 2, PITCH.boxD * sx, PITCH.boxW * sy);
    for (const p of match.players) {
      const t = TEAMS[p.team];
      g.fillStyle = p.isGK ? t.keeper : t.primary;
      g.beginPath(); g.arc(p.x * sx, p.y * sy, p.human ? 4.5 : 3.6, 0, Math.PI * 2); g.fill();
      if (p.human) { g.strokeStyle = '#FFD166'; g.lineWidth = 2; g.stroke(); }
      if (p.pressing && match.ball.owner && match.ball.owner.team !== p.team) {
        g.strokeStyle = 'rgba(255,90,70,0.9)'; g.lineWidth = 1; g.beginPath(); g.arc(p.x * sx, p.y * sy, 6.5, 0, Math.PI * 2); g.stroke();
      }
    }
    const b = match.ball;
    g.fillStyle = '#ffffff';
    g.shadowColor = '#ffffff';
    g.shadowBlur = 6;
    g.beginPath(); g.arc(b.x * sx, b.y * sy, 2.8, 0, Math.PI * 2); g.fill();
    g.shadowBlur = 0;
  }

  showFulltime(s) {
    const e = this.el;
    const [h, a] = s.teams;
    e.ftTitle.textContent = s.winner < 0 ? 'FULL TIME · DRAW' : `FULL TIME · ${s.teams[s.winner].team.name} WIN`;
    e.ftScore.textContent = `${s.score[0]} – ${s.score[1]}`;
    const goalsOf = (team) => s.goals.filter((g) => g.team === team).map((g) => `${g.scorer ? surname(g.scorer) : 'OG'} ${g.minute}'`).join(' · ') || '—';
    e.ftHome.textContent = goalsOf(0);
    e.ftAway.textContent = goalsOf(1);
    const rows = [
      ['Possession', `${h.possessionPct}%`, `${a.possessionPct}%`, h.possessionPct, a.possessionPct],
      ['Shots', h.shots, a.shots, h.shots, a.shots],
      ['On Target', h.sot, a.sot, h.sot, a.sot],
      ['Passes', `${h.passOk}/${h.passes}`, `${a.passOk}/${a.passes}`, h.passOk, a.passOk],
      ['Pass Accuracy', `${h.passPct}%`, `${a.passPct}%`, h.passPct, a.passPct],
      ['Tackles', h.tackles, a.tackles, h.tackles, a.tackles],
      ['Saves', h.saves, a.saves, h.saves, a.saves],
    ];
    e.ftStats.replaceChildren(...rows.map(([label, lv, rv, ln, rn]) => {
      const row = document.createElement('div');
      row.className = 'ft-row';
      const sum = ln + rn || 1;
      const l = document.createElement('b'); l.textContent = String(lv);
      const r = document.createElement('b'); r.textContent = String(rv);
      const mid = document.createElement('div'); mid.className = 'ft-bar';
      const name = document.createElement('span'); name.textContent = label;
      const bl = document.createElement('i'); bl.className = 'l'; bl.style.width = `${(ln / sum) * 100}%`;
      const br = document.createElement('i'); br.className = 'r'; br.style.width = `${(rn / sum) * 100}%`;
      mid.append(bl, name, br);
      row.append(l, mid, r);
      return row;
    }));
    const m = s.mvp;
    if (m) {
      const t = TEAMS[m.team];
      e.ftMvp.className = `ft-mvp ${m.team === 0 ? 'sol' : 'gla'}`;
      e.ftMvp.querySelector('.mvp-num').textContent = String(m.num);
      e.ftMvp.querySelector('.mvp-name').textContent = m.name.toUpperCase();
      e.ftMvp.querySelector('.mvp-team').textContent = `${t.name} · ${ROLE_LABEL[m.role]}`;
      e.ftMvp.querySelector('.mvp-rating').textContent = m.rating.toFixed(1);
      const st = m.stats;
      e.ftMvp.querySelector('.mvp-line').textContent = m.isGK ? `${st.saves} saves · ${st.passOk} passes` : `${st.goals} G · ${st.assists} A · ${st.sot}/${st.shots} on target · ${st.tackles} tackles`;
    }
    e.fulltime.hidden = false;
  }
}

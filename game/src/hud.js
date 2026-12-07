// Broadcast HUD: scoreboard with the Momentum bar, Clutch clock, goal banner, toasts,
// controlled-player plate, tactics strip with radar and the full-time grade card.
import { PITCH, TEAMS, TACTICS, ROLE_LABEL, FLOW } from './config.js';

const $ = (id) => document.getElementById(id);
const surname = (p) => p.name.split(' ').slice(1).join(' ');
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

export class Hud {
  constructor(onRestart) {
    const ids = ['score-home', 'score-away', 'clock', 'half', 'sb-clock', 'mom-home', 'mom-away', 'mom-label', 'toast', 'goal-banner', 'banner-line',
      'kickoff-hint', 'possession', 'poss-home', 'poss-away', 'poss-bar', 'plate-num', 'plate-name', 'plate-role', 'plate-stamina', 'plate-stat',
      'tactic-name', 'press-state', 'radar', 'fulltime', 'ft-score', 'ft-title', 'ft-home-goals', 'ft-away-goals', 'ft-grade', 'ft-points',
      'ft-medals', 'ft-stats', 'ft-mvp', 'play-again'];
    this.el = Object.fromEntries(ids.map((id) => [id.replace(/-(\w)/g, (_, c) => c.toUpperCase()), $(id)]));
    this.chips = [...document.querySelectorAll('.tactic-chip')];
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

  toast(text, tone = '', time = 1.6) {
    const t = this.el.toast;
    t.textContent = text;
    t.className = `toast show ${tone}`;
    this.toastT = time;
  }

  onEvent(ev, match) {
    const side = ev.team === 0 ? 'sol' : 'gla';
    switch (ev.type) {
      case 'goal': this.showGoal(ev); break;
      case 'save': this.toast(ev.caught ? 'GREAT SAVE!' : 'PARRIED AWAY!', side); break;
      case 'post': this.toast('OFF THE WOODWORK!', 'warn'); break;
      case 'out': this.toast(ev.kind, side); break;
      case 'shot': if (ev.sweet) this.toast('SWEET-SPOT STRIKE!', 'gold'); break;
      case 'tackle': if (ev.pinch) this.toast('PINCH WIN — BALL STOLEN', side); break;
      case 'press': this.toast(`${TACTICS[match.teams[0].tactic].label} · DOUBLE PRESS ACTIVE`, 'hot', 2.4); break;
      case 'fire': this.toast(`${TEAMS[ev.team].name} ON FIRE · +6% PACE`, 'gold', 2.2); break;
      case 'clutch': this.toast(`CLUTCH TIME · ${FLOW.clutchMinute}'`, 'gold', 2.2); break;
      case 'tactic': this.toast(`TACTIC: ${ev.tactic.label}`, 'sol'); break;
      case 'whistle': if (ev.kind === 'half') this.toast('HALF TIME', 'warn'); break;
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

  update(match, dt) {
    const e = this.el, f = match.flow;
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
      this.set('plateRole', `${ROLE_LABEL[c.role]} · ${c.hasBall ? 'ON THE BALL' : c.pressing ? 'PRESSING' : 'OFF THE BALL'}`);
      e.plateStamina.style.width = `${Math.round(c.stamina * 100)}%`;
      e.plateStamina.className = c.stamina > 0.6 ? 'ok' : c.stamina > 0.32 ? 'mid' : 'low';
      this.set('plateStat', `G ${c.stats.goals} · SH ${c.stats.shots} · PS ${c.stats.passOk}/${c.stats.passes} · TK ${c.stats.tackles} · CHAIN ${f.chain[0]}`);
    }
    const team = match.teams[0], tac = TACTICS[team.tactic];
    this.set('tacticName', tac.label);
    this.chips.forEach((chip, i) => chip.classList.toggle('active', i === team.tactic));
    const pressOn = team.pressCall > 0;
    this.set('pressState', pressOn ? 'DOUBLE PRESS ACTIVE' : `E · DOUBLE PRESS · WINS ${f.pressRec[0]}`);
    e.pressState.classList.toggle('on', pressOn);
    this.drawRadar(match);
  }

  drawRadar(match) {
    const g = this.radar, w = g.canvas.width, h = g.canvas.height, sx = w / PITCH.L, sy = h / PITCH.W;
    g.fillStyle = '#0d3b1b';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,0.45)';
    g.lineWidth = 1;
    g.strokeRect(0.5, 0.5, w - 1, h - 1);
    g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.stroke();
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

// Match engine: kick-offs, open play, goals with slow motion, restarts, halves, the
// compressed 90-minute clock, Perfect Charge strikes, Momentum / Pass Chain flow,
// Clutch Time and full match statistics with a post-match grade.
import { PITCH, PHYS, PLAYER, KEEPER, MATCH, TEAMS, TACTICS, FLOW } from './config.js';
import { Rng } from './random.js';
import { Ball, Net, predict } from './physics.js';
import { createFlow, flowPass, flowRecovery, flowShot, flowGoal, flowTick, gradeMatch } from './grading.js';
import { planTeam, planKeeper, carrierDecision, passOptions, maxSpeedOf, staminaFactor, keeperReach, toWorldX } from './tactics.js';

const { L, W } = PITCH;
const R = PHYS.ballR;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const GAME_SECONDS_PER_REAL = (MATCH.minutes * 60) / MATCH.realSeconds;
const NO_INPUT = { move: { x: 0, y: 0 }, sprint: false, shootHeld: false, shootReleased: false, pass: false, through: false, press: false, switch: false, tactic: null, aim: null, any: false };

function makeStats() {
  return { goals: 0, assists: 0, shots: 0, sot: 0, passes: 0, passOk: 0, tackles: 0, saves: 0 };
}

export class Match {
  constructor(seed = 1) {
    this.seed = seed;
    this.ball = new Ball();
    this.nets = [new Net(0), new Net(1)];
    this.teams = TEAMS.map((cfg, index) => ({
      index,
      cfg,
      dir: index === 0 ? 1 : -1,
      goalX: index === 0 ? L : 0,
      ownGoalX: index === 0 ? 0 : L,
      tactic: 0,
      pressCall: 0,
      players: cfg.roster.map((r, idx) => ({
        id: `${cfg.id}-${r.num}`,
        team: index,
        idx,
        num: r.num,
        name: r.name,
        role: r.role,
        isGK: r.role === 'GK',
        x: 0, y: 0, vx: 0, vy: 0,
        face: index === 0 ? 0 : Math.PI,
        anim: 0,
        stamina: 1,
        target: { x: 0, y: 0 },
        sprint: false,
        pressing: false,
        runTarget: null,
        runT: 0,
        receiveT: 0,
        receiveSpot: null,
        kickLock: 0,
        lungeT: 0,
        thinkT: 0,
        holdT: 0,
        reactT: 0,
        dive: null,
        celebrate: 0,
        celebrateSpot: null,
        charge: 0,
        kickT: 0,
        slideT: 0,
        fire: false,
        cut: null,
        human: false,
        hasBall: false,
        stats: makeStats(),
      })),
    }));
    this.players = this.teams.flatMap((t) => t.players);
    this.reset(seed);
  }

  reset(seed = this.seed) {
    this.rng = new Rng(seed);
    this.score = [0, 0];
    this.clock = 0;
    this.half = 1;
    this.time = 0;
    this.events = [];
    this.goalLog = [];
    this.teamStats = [0, 1].map(() => ({ shots: 0, sot: 0, passes: 0, passOk: 0, tackles: 0, saves: 0, possession: 0, corners: 0 }));
    for (const p of this.players) { p.stats = makeStats(); p.stamina = 1; }
    for (const t of this.teams) { t.tactic = 0; t.pressCall = 0; }
    this.lastTeam = 0;
    this.lastPass = null;
    this.assistFrom = null;
    this.lastShot = null;
    this.guide = null;
    this.restart = null;
    this.crowd = { excite: 0.25, celebrate: 0, side: -1, flash: 0 };
    this.timeScale = 1;
    this.summary = null;
    this.flow = createFlow();
    this.clutch = false;
    this.waiting = true;
    this.preview = null;
    this.control = null;
    for (const p of this.players) p.human = false;
    this.setKickoff(0);
  }

  get minute() {
    return Math.min(MATCH.minutes, Math.floor(this.clock / 60));
  }

  clockText() {
    const s = Math.floor(this.clock);
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  emit(type, data = {}) {
    this.events.push({ type, ...data });
  }

  setControl(p) {
    if (!p || p.team !== 0 || p.isGK || p === this.control) return;
    if (this.control) { this.control.human = false; this.control.charge = 0; }
    this.control = p;
    p.human = true;
    p.runTarget = null;
  }

  // Lines both sides up in their own halves with the ball on the centre spot.
  setKickoff(teamIndex) {
    this.state = 'kickoff';
    this.stateT = 0;
    this.kickoffTeam = teamIndex;
    this.ball.reset(L / 2, W / 2);
    this.ball.live = true;
    this.lastPass = null;
    this.guide = null;
    this.restart = null;
    for (const n of this.nets) { n.disp.fill(0); n.vel.fill(0); }
    for (const t of this.teams) {
      const shape = TACTICS[t.tactic].def;
      for (const p of t.players) {
        let fx = p.isGK ? 0.03 : Math.min(shape[p.role][0], t.index === teamIndex ? 0.44 : 0.4);
        let fy = p.isGK ? 0.5 : shape[p.role][1];
        if (t.index === teamIndex && p.role === 'FWD') { fx = 0.49; fy = 0.5; }
        if (t.index === teamIndex && (p.role === 'MIDL' || p.role === 'MIDR')) fx = 0.42;
        p.x = toWorldX(t, fx); p.y = fy * W;
        p.vx = 0; p.vy = 0;
        p.target.x = p.x; p.target.y = p.y;
        p.face = t.dir > 0 ? 0 : Math.PI;
        p.dive = null; p.charge = 0; p.runTarget = null; p.receiveT = 0; p.celebrate = 0; p.hasBall = false; p.kickLock = 0;
      }
    }
    const taker = this.teams[teamIndex].players[4];
    this.giveBall(taker, true);
    if (teamIndex === 0) this.setControl(taker);
    else this.setControl(this.teams[0].players[4]);
  }

  giveBall(p, silent = false) {
    const b = this.ball;
    if (b.owner) b.owner.hasBall = false;
    b.owner = p;
    p.hasBall = true;
    p.holdT = 0;
    p.thinkT = 0.25 + this.rng.next() * 0.2;
    p.receiveT = 0;
    b.vx = 0; b.vy = 0; b.vz = 0; b.z = R; b.spin = 0;
    b.lastTouch = p;
    b.hot = false;
    if (p.team !== this.lastTeam) this.flow.chain[this.lastTeam] = 0;
    this.lastTeam = p.team;
    if (silent) return;
    const lp = this.lastPass;
    if (lp && lp.team === p.team && lp.p !== p && this.time - lp.t < 5) {
      lp.p.stats.passOk++;
      this.teamStats[p.team].passOk++;
      this.assistFrom = { p: lp.p, t: this.time };
      const n = flowPass(this.flow, p.team);
      if (n >= FLOW.chain) this.emit('chain', { team: p.team, n, x: p.x, y: p.y });
    } else if (!lp || lp.team !== p.team) {
      this.assistFrom = null;
    }
    this.lastPass = null;
    this.guide = null;
    if (p.team === 0 && !p.isGK) this.setControl(p);
    this.emit('touch', { team: p.team });
  }

  releaseBall(p) {
    p.hasBall = false;
    p.kickLock = PLAYER.kickLock;
    this.ball.owner = null;
    this.ball.lastTouch = p;
    this.lastTeam = p.team;
  }

  // Shot at the opponent goal. aimY/aimZ are the intended crossing point; exact skips error
  // (scripted shots). A sweet-spot strike flies 18% faster with heavy inswinging spin.
  shoot(p, power, aimY, aimZ, exact = false, sweet = false) {
    const team = this.teams[p.team];
    const b = this.ball;
    const err = exact ? 0 : sweet ? 0.4 * (0.35 + (1 - p.stamina) * 1.5) : 0.35 + (1 - p.stamina) * 1.5 + Math.max(0, power - FLOW.sweet[1]) * 5;
    let ty = aimY + (exact ? 0 : this.rng.gauss(err * 0.55));
    const tz = clamp(aimZ + (exact ? 0 : this.rng.gauss(err * 0.32)), 0.25, 4);
    const s = (15 + 17 * power) * (sweet ? FLOW.sweetSpeed : 1);
    const dx = team.goalX - p.x;
    const t = (Math.hypot(dx, ty - p.y) / s) * (1 + Math.abs(dx) * 0.004);
    let curl = clamp(((p.vx * (ty - p.y) - p.vy * dx) / (Math.hypot(dx, ty - p.y) || 1)) * -0.12, -2.2, 2.2);
    if (sweet && Math.abs(dx) > Math.abs(ty - p.y)) {
      // Bend toward the goal centre and start the ball outside the target to compensate
      // (only for strikes travelling mainly along the pitch, where the curl acts across it).
      const inward = Math.sign(W / 2 - ty) || 1;
      curl = inward * Math.sign(dx) * 1.8;
      ty -= inward * 0.5 * s * 1.8 * PHYS.magnus * t * t;
    }
    const dy = ty - p.y;
    const d = Math.hypot(dx, dy) || 1;
    const vx = (dx / d) * s, vy = (dy / d) * s;
    const vz = (tz - R + 0.5 * PHYS.gravity * t * t) / t;
    this.releaseBall(p);
    b.x = p.x + (dx / d) * 0.45; b.y = p.y + (dy / d) * 0.45; b.z = R;
    b.kick(vx, vy, vz, curl);
    b.hot = sweet;
    p.kickT = 0.3;
    p.face = Math.atan2(dy, dx);
    p.stamina = Math.max(0, p.stamina - 0.03 * power);
    const forecast = predict(b, 2.5);
    const onTarget = forecast.outcome?.type === 'goal' && forecast.outcome.goal === (p.team === 0 ? 1 : 0);
    p.stats.shots++;
    this.teamStats[p.team].shots++;
    if (onTarget) { p.stats.sot++; this.teamStats[p.team].sot++; }
    this.lastShot = { p, onTarget, sweet, t: this.time };
    flowShot(this.flow, p.team, onTarget, sweet);
    this.guide = null;
    this.crowd.excite = Math.min(1, this.crowd.excite + 0.35);
    this.emit('shot', { team: p.team, power, onTarget, sweet, x: p.x, y: p.y });
  }

  // Ground pass or lofted through ball to a pass option.
  pass(p, option) {
    const b = this.ball;
    const dx = option.x - p.x, dy = option.y - p.y;
    const d = Math.hypot(dx, dy) || 1;
    const lofted = option.through && (option.open < 1.6 || d > 17);
    let s, vz = 0;
    if (lofted) {
      s = clamp(9 + d * 0.42, 10, 21);
      const t = d / s;
      vz = 0.5 * PHYS.gravity * t * 0.92;
    } else {
      s = clamp(5.5 + d * 0.62, 8, 24);
    }
    this.releaseBall(p);
    b.x = p.x + (dx / d) * 0.4; b.y = p.y + (dy / d) * 0.4; b.z = R;
    b.kick((dx / d) * s, (dy / d) * s, vz, 0);
    p.face = Math.atan2(dy, dx);
    p.kickT = 0.22;
    p.stats.passes++;
    this.teamStats[p.team].passes++;
    this.lastPass = { p, team: p.team, t: this.time };
    const m = option.mate;
    m.receiveT = d / s + 0.8;
    m.receiveSpot = { x: option.x, y: option.y };
    this.guide = { team: p.team, from: { x: p.x, y: p.y }, to: { x: option.x, y: option.y }, through: option.through, lofted, t: 1.4, mate: m };
    if (p.team === 0) this.setControl(m);
    this.emit(option.through ? 'through' : 'pass', { team: p.team, lofted });
  }

  // ---------------------------------------------------------------- per step
  update(dt, input = NO_INPUT) {
    if (this.events.length > 200) this.events.length = 0;
    if (this.state === 'kickoff' && this.waiting && input.any) this.waiting = false;
    this.timeScale = this.state === 'goal' && this.stateT < MATCH.slowMoTime ? MATCH.slowMo : 1;
    const sdt = dt * this.timeScale;
    this.stateT += dt;
    this.time += sdt;
    this.crowd.excite = Math.max(0.2, this.crowd.excite - dt * 0.12);
    this.crowd.celebrate = Math.max(0, this.crowd.celebrate - dt);
    if (this.guide) { this.guide.t -= sdt; if (this.guide.t <= 0) this.guide = null; }
    for (const t of this.teams) t.pressCall = Math.max(0, t.pressCall - sdt);

    this.handleInput(input, sdt);
    this.tickState(sdt);
    this.think(sdt);
    this.movePlayers(sdt);
    this.resolveBall(sdt);
    for (const n of this.nets) n.step(sdt);
  }

  tickState(dt) {
    switch (this.state) {
      case 'kickoff':
        if (!this.waiting && this.stateT > (this.clock === 0 && this.half === 1 ? 0.1 : 1.1)) {
          this.state = 'play';
          this.stateT = 0;
          this.emit('whistle', { kind: 'start' });
        }
        break;
      case 'play':
        this.clock += dt * GAME_SECONDS_PER_REAL;
        if (this.ball.owner) this.teamStats[this.ball.owner.team].possession += dt;
        else this.teamStats[this.lastTeam].possession += dt;
        this.tickFlow(dt);
        if (this.half === 1 && this.clock >= 45 * 60) {
          this.clock = 45 * 60;
          this.state = 'halftime';
          this.stateT = 0;
          this.emit('whistle', { kind: 'half' });
        } else if (this.clock >= MATCH.minutes * 60) {
          this.clock = MATCH.minutes * 60;
          this.finish();
        }
        break;
      case 'goal':
        if (this.stateT > MATCH.goalCelebration) this.setKickoff(this.kickoffTeam);
        break;
      case 'halftime':
        if (this.stateT > MATCH.halfTimePause) {
          this.half = 2;
          for (const p of this.players) p.stamina = Math.min(1, p.stamina + 0.35);
          this.setKickoff(1);
        }
        break;
      case 'restart':
        this.tickRestart(dt);
        break;
      default:
        break;
    }
    // GLACIER adapts its plan to the scoreline.
    const gla = this.teams[1];
    const diff = this.score[1] - this.score[0];
    gla.tactic = this.minute > 55 && diff < 0 ? 1 : diff > 0 && this.minute > 30 ? 2 : 0;
  }

  // Momentum decay, ON FIRE ignition and the start of Clutch Time.
  tickFlow(dt) {
    const lit = flowTick(this.flow, dt);
    if (lit >= 0) this.emit('fire', { team: lit, x: this.ball.x, y: this.ball.y });
    for (const p of this.players) p.fire = this.flow.fireT[p.team] > 0;
    if (!this.clutch && this.clock >= FLOW.clutchMinute * 60) {
      this.clutch = true;
      this.emit('clutch', {});
    }
  }

  finish() {
    this.state = 'fulltime';
    this.stateT = 0;
    this.ball.owner && (this.ball.owner.hasBall = false);
    this.ball.owner = null;
    this.emit('whistle', { kind: 'full' });
    const winner = this.score[0] === this.score[1] ? -1 : this.score[0] > this.score[1] ? 0 : 1;
    this.crowd.celebrate = 9;
    this.crowd.side = winner;
    this.summary = this.buildSummary();
    this.emit('fulltime', { summary: this.summary });
  }

  buildSummary() {
    const total = this.teamStats[0].possession + this.teamStats[1].possession || 1;
    const winner = this.score[0] === this.score[1] ? -1 : this.score[0] > this.score[1] ? 0 : 1;
    let mvp = null, best = -1;
    for (const p of this.players) {
      const s = p.stats;
      const r = 6 + s.goals * 1.2 + s.assists * 0.8 + s.sot * 0.25 + s.shots * 0.08 + s.passOk * 0.05 + s.tackles * 0.25 + s.saves * 0.45 + (p.team === winner ? 0.3 : 0);
      p.rating = Math.min(10, r);
      if (p.rating > best) { best = p.rating; mvp = p; }
    }
    const summary = {
      score: this.score.slice(),
      winner,
      teams: this.teamStats.map((s, i) => ({
        ...s,
        possessionPct: Math.round((s.possession / total) * 100),
        passPct: s.passes ? Math.round((s.passOk / s.passes) * 100) : 0,
        team: this.teams[i].cfg,
      })),
      mvp,
      goals: this.goalLog.slice(),
    };
    summary.grade = gradeMatch(summary, this.flow);
    return summary;
  }

  tickRestart(dt) {
    const r = this.restart;
    const b = this.ball;
    if (!r.placed && this.stateT > 0.6) {
      r.placed = true;
      b.reset(r.x, r.y);
      b.live = true;
      const tk = r.taker;
      tk.x = r.x + (r.x < 1 ? -0.6 : r.x > L - 1 ? 0.6 : 0);
      tk.y = r.y + (r.y < 1 ? -0.6 : r.y > W - 1 ? 0.6 : 0);
      tk.vx = tk.vy = 0;
      this.giveBall(tk, true);
      if (tk.team === 0 && !tk.isGK) this.setControl(tk);
      for (const p of this.players) {
        if (p.team === tk.team) continue;
        const d = Math.hypot(p.x - r.x, p.y - r.y);
        if (d < 5) { p.x = r.x + ((p.x - r.x) / (d || 1)) * 5; p.y = clamp(r.y + ((p.y - r.y) / (d || 1)) * 5, 0.5, W - 0.5); }
      }
    }
    if (!r.placed) return;
    const tk = r.taker;
    tk.vx = tk.vy = 0;
    const humanTaker = tk.human;
    const due = humanTaker ? this.stateT > 0.6 + MATCH.autoRestart : this.stateT > 0.6 + MATCH.restartDelay;
    if (due && b.owner === tk) {
      const opts = passOptions(this, tk);
      const pick = opts.find((o) => !o.mate.isGK) || opts[0];
      if (pick) this.pass(tk, pick);
    }
    if (b.owner !== tk) { this.state = 'play'; this.stateT = 0; this.restart = null; }
  }

  // ---------------------------------------------------------------- human
  handleInput(input, dt) {
    const team = this.teams[0];
    if (input.tactic !== null && input.tactic !== undefined && input.tactic !== team.tactic) {
      team.tactic = input.tactic;
      this.emit('tactic', { tactic: TACTICS[input.tactic] });
    }
    if (input.press && (this.state === 'play' || this.state === 'restart')) {
      team.pressCall = 4;
      this.emit('press', {});
    }
    const c = this.control;
    if (!c) return;
    if (input.switch && !c.hasBall) this.switchToNearest(true);
    if (this.state !== 'play' && this.state !== 'restart') { c.charge = 0; return; }
    const restartLocked = this.state === 'restart' && this.ball.owner === c;
    const m = input.move;
    const mag = Math.hypot(m.x, m.y);
    c.sprint = input.sprint;
    if (restartLocked || mag < 0.1) { c.target.x = c.x; c.target.y = c.y; c.wantX = 0; c.wantY = 0; }
    else { c.wantX = m.x / mag; c.wantY = m.y / mag; }

    const aimDir = this.aimDirection(c, input);
    if (c.hasBall) {
      if (input.shootHeld) c.charge = Math.min(1, c.charge + dt / 0.85);
      this.preview = null;
      if (input.shootReleased) {
        const sweet = c.charge >= FLOW.sweet[0] && c.charge <= FLOW.sweet[1];
        const power = sweet ? 0.9 : Math.max(0.22, c.charge);
        let aimY;
        const gx = team.goalX;
        if (input.aim) {
          const t = (gx - c.x) / (aimDir.x || 1e-3);
          aimY = t > 0 ? c.y + aimDir.y * t : W / 2;
        } else {
          aimY = m.y !== 0 ? W / 2 + Math.sign(m.y) * 2.3 : W / 2 + Math.sign(W / 2 - c.y || 1) * 1.5;
        }
        this.shoot(c, power, aimY, sweet ? 1.8 : 0.45 + power * 1.55, false, sweet);
        c.charge = 0;
      } else if (input.pass || input.through) {
        const opts = passOptions(this, c, aimDir, input.through);
        const pick = opts.find((o) => o.through === input.through) || opts[0];
        if (pick) this.pass(c, pick);
      } else {
        this.preview = passOptions(this, c, aimDir)[0] || null;
      }
    } else {
      this.preview = null;
      c.charge = 0;
      if ((input.shootReleased || input.pass) && c.lungeT <= 0 && c.kickLock <= 0) {
        c.lungeT = PLAYER.lunge;
        this.emit('lunge', {});
      }
    }
  }

  aimDirection(c, input) {
    if (input.aim) {
      const dx = input.aim.x - c.x, dy = input.aim.y - c.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.5) return { x: dx / d, y: dy / d };
    }
    const m = input.move;
    const mag = Math.hypot(m.x, m.y);
    if (mag > 0.1) return { x: m.x / mag, y: m.y / mag };
    return { x: Math.cos(c.face), y: Math.sin(c.face) };
  }

  switchToNearest(force = false) {
    const b = this.ball;
    let best = null, bd = 1e9;
    for (const p of this.teams[0].players) {
      if (p.isGK || (force && p === this.control && this.teams[0].players.length > 2)) continue;
      const d = Math.hypot(p.x - b.x, p.y - b.y);
      if (d < bd) { bd = d; best = p; }
    }
    if (best) { this.setControl(best); this.emit('switch', {}); }
  }

  // ---------------------------------------------------------------- AI
  think(dt) {
    const live = this.state === 'play' || this.state === 'restart';
    for (const t of this.teams) {
      planTeam(this, t, dt);
      for (const p of t.players) if (p.isGK && !p.hasBall) planKeeper(this, p, dt);
    }
    const o = this.ball.owner;
    if (live && o && (!o.human || o.isGK) && !(this.state === 'restart')) {
      o.holdT += dt;
      o.thinkT -= dt;
      if (o.thinkT <= 0) {
        o.thinkT = 0.22 + this.rng.next() * 0.2;
        const act = carrierDecision(this, o);
        if (act.type === 'shoot') this.shoot(o, act.power, act.aimY, act.aimZ);
        else if (act.type === 'pass' && o.holdT > (o.isGK ? 0.9 : 0.35)) this.pass(o, act.option);
        else if (act.type === 'dribble') { o.target.x = act.target.x; o.target.y = act.target.y; o.sprint = !o.isGK && o.stamina > 0.3; }
      }
      if (o.isGK) { o.target.x = o.x; o.target.y = o.y; }
    }
    // Loose ball or GLA possession: hand control to the closest SOL player.
    if (live && this.control && !this.control.hasBall) {
      const owner = this.ball.owner;
      const bt = this.guide && this.guide.team === 0;
      if (!bt && (!owner || owner.team === 1)) {
        const b = this.ball;
        const cd = Math.hypot(this.control.x - b.x, this.control.y - b.y);
        let near = null, nd = 1e9;
        for (const p of this.teams[0].players) {
          if (p.isGK) continue;
          const d = Math.hypot(p.x - b.x, p.y - b.y);
          if (d < nd) { nd = d; near = p; }
        }
        this.switchCool = (this.switchCool || 0) - dt;
        if (near && near !== this.control && cd - nd > 4 && this.switchCool <= 0) {
          this.setControl(near);
          this.switchCool = 1.2;
        }
      }
    }
  }

  movePlayers(dt) {
    const frozen = this.state === 'kickoff' || this.state === 'halftime';
    for (const p of this.players) {
      p.kickLock -= dt; p.lungeT -= dt; p.receiveT -= dt; p.celebrate -= dt; p.kickT -= dt; p.slideT -= dt;
      if (frozen) { p.vx *= 0.8; p.vy *= 0.8; continue; }
      if (p.dive) { this.moveDiver(p, dt); continue; }
      if (this.state === 'restart' && this.restart && this.restart.placed && p === this.restart.taker) { p.vx = 0; p.vy = 0; continue; }
      let wx, wy;
      const top = maxSpeedOf(p) * (p.lungeT > 0 ? 1.35 : 1) * (p.fire ? 1.06 : 1);
      if (p.human && this.state !== 'goal' && this.state !== 'fulltime') {
        wx = (p.wantX || 0) * top; wy = (p.wantY || 0) * top;
      } else {
        const dx = p.target.x - p.x, dy = p.target.y - p.y;
        const d = Math.hypot(dx, dy);
        const sp = Math.min(top, d * 2.4);
        wx = d > 0.05 ? (dx / d) * sp : 0; wy = d > 0.05 ? (dy / d) * sp : 0;
        if (this.state === 'fulltime') { wx *= 0.35; wy *= 0.35; }
      }
      if (p.lungeT > 0 && p.human) {
        const b = this.ball;
        const dx = b.x - p.x, dy = b.y - p.y, d = Math.hypot(dx, dy) || 1;
        wx = (dx / d) * top; wy = (dy / d) * top;
      }
      const ax = wx - p.vx, ay = wy - p.vy;
      const a = Math.hypot(ax, ay);
      const lim = PLAYER.accel * dt;
      if (a > lim) { p.vx += (ax / a) * lim; p.vy += (ay / a) * lim; } else { p.vx = wx; p.vy = wy; }
      p.x = clamp(p.x + p.vx * dt, -1.2, L + 1.2);
      p.y = clamp(p.y + p.vy * dt, -0.8, W + 0.8);
      const sp = Math.hypot(p.vx, p.vy);
      if (sp > 0.35) {
        const want = Math.atan2(p.vy, p.vx);
        let da = want - p.face;
        while (da > Math.PI) da -= Math.PI * 2;
        while (da < -Math.PI) da += Math.PI * 2;
        p.face += da * Math.min(1, dt * 10);
      } else if (!p.isGK || !p.hasBall) {
        const b = this.ball;
        const want = Math.atan2(b.y - p.y, b.x - p.x);
        let da = want - p.face;
        while (da > Math.PI) da -= Math.PI * 2;
        while (da < -Math.PI) da += Math.PI * 2;
        p.face += da * Math.min(1, dt * 4);
      }
      p.anim += sp * dt;
      const tac = TACTICS[this.teams[p.team].tactic];
      const drain = tac.key === 'press' ? 1.35 : 1;
      if (p.sprint && sp > PLAYER.speed * 0.8) p.stamina -= PLAYER.staminaSprint * dt * drain;
      else if (p.pressing) p.stamina -= PLAYER.staminaPress * dt * drain;
      else p.stamina += PLAYER.staminaRegen * dt * (sp < 2 ? 1.6 : 0.6);
      p.stamina = clamp(p.stamina, 0, 1);
    }
    // Soft body separation.
    const ps = this.players;
    for (let i = 0; i < ps.length; i++) {
      for (let j = i + 1; j < ps.length; j++) {
        const a = ps[i], b = ps[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d < 0.85 && d > 1e-4) {
          const push = (0.85 - d) * 0.5;
          a.x -= (dx / d) * push; a.y -= (dy / d) * push;
          b.x += (dx / d) * push; b.y += (dy / d) * push;
        }
      }
    }
  }

  moveDiver(p, dt) {
    const dv = p.dive;
    dv.t += dt;
    const dy = dv.ty - p.y;
    const step = Math.sign(dy) * Math.min(Math.abs(dy), KEEPER.dive * dt * (dv.t < 0.45 ? 1 : 0.2));
    p.y += step;
    p.vx = 0; p.vy = step / dt;
    p.face = Math.atan2(dv.dir, 0);
    if (dv.t > 0.95) { p.dive = null; p.vy = 0; }
  }

  // ---------------------------------------------------------------- ball
  resolveBall(dt) {
    const b = this.ball;
    if (this.state === 'kickoff' || this.state === 'halftime') { this.dribble(dt); return; }
    if (b.owner) {
      this.dribble(dt);
      if (this.state === 'play') this.tackles(dt);
    } else if (b.live && (this.state === 'play' || this.state === 'restart')) {
      this.saves();
      if (!b.owner) this.pickups();
    }
    if (b.owner) return;
    const res = b.step(dt, this.nets, this.events);
    if (!res || this.state !== 'play') return;
    if (res.type === 'goal') this.onGoal(res.goal);
    else this.onOut(res);
  }

  dribble(dt) {
    const b = this.ball;
    const o = b.owner;
    if (!o) return;
    const gap = o.isGK ? 0.35 : PLAYER.dribbleGap;
    const tx = o.x + Math.cos(o.face) * gap;
    const ty = o.y + Math.sin(o.face) * gap;
    const k = Math.min(1, dt * 18);
    const nx = b.x + (tx - b.x) * k, ny = b.y + (ty - b.y) * k;
    b.vx = (nx - b.x) / (dt || 1); b.vy = (ny - b.y) / (dt || 1); b.vz = 0;
    b.x = nx; b.y = ny;
    b.z = o.isGK ? 1.1 : R;
    b.roll += (Math.hypot(o.vx, o.vy) * dt) / R;
    if (Math.hypot(o.vx, o.vy) > 0.3) b.heading = o.face;
    if (b.trail.length) b.trail.shift();
  }

  tackles(dt) {
    const b = this.ball;
    const o = b.owner;
    if (!o || o.isGK) return;
    const opp = this.teams[1 - o.team].players;
    const close = opp.filter((d) => Math.hypot(d.x - b.x, d.y - b.y) < 1.15 && d.kickLock <= 0);
    if (!close.length) return;
    const pinch = opp.filter((d) => d.pressing && Math.hypot(d.x - o.x, d.y - o.y) < 2.4).length >= 2;
    for (const d of close) {
      let rate = 0.9 + (d.pressing ? 0.6 : 0) + (d.lungeT > 0 ? 4.5 : 0) + (pinch ? 1.8 : 0);
      rate *= staminaFactor(d) * (o.sprint ? 1.1 : 0.85) * (o.human ? 0.85 : 1);
      if (this.rng.next() < rate * dt) {
        const ax = b.x - d.x, ay = b.y - d.y, ad = Math.hypot(ax, ay) || 1;
        o.hasBall = false;
        b.owner = null;
        o.kickLock = 0.6;
        b.kick((ax / ad) * 2.5 + d.vx * 0.5, (ay / ad) * 2.5 + d.vy * 0.5, 0, 0);
        b.lastTouch = d;
        d.slideT = 0.45;
        d.stats.tackles++;
        this.teamStats[d.team].tackles++;
        this.lastPass = null;
        this.emit('tackle', { team: d.team, pinch, x: b.x, y: b.y });
        if (d.pressing) {
          flowRecovery(this.flow, d.team);
          this.emit('recovery', { team: d.team, x: d.x, y: d.y });
        }
        if (d.team === 0 && !d.isGK) this.setControl(d);
        return;
      }
    }
  }

  saves() {
    const b = this.ball;
    for (const t of this.teams) {
      const k = t.players[0];
      if (!k.isGK || k.kickLock > 0) continue;
      const toward = -b.vx * t.dir;
      const reach = keeperReach(k);
      const d = Math.hypot(b.x - k.x, b.y - k.y);
      const inBox = Math.abs(b.x - t.ownGoalX) < PITCH.boxD && Math.abs(b.y - W / 2) < PITCH.boxW / 2;
      if (!inBox || d > reach || b.z > (k.dive ? 2.2 : 2.6)) continue;
      if (toward > 9 && k.dive && k.dive.beaten) continue;
      if (toward > 9) {
        const sp = b.speed;
        const shot = this.lastShot && this.time - this.lastShot.t < 3 && this.lastShot.p.team !== k.team;
        if (shot && this.lastShot.onTarget) {
          k.stats.saves++;
          this.teamStats[k.team].saves++;
          this.lastShot.onTarget = false;
          if (this.clutch) this.flow.clutchSaves[k.team].push({ minute: Math.ceil(this.clock / 60), name: k.name.split(' ')[1] });
        }
        if (sp < KEEPER.catchSpeed || this.rng.chance(0.25)) {
          this.giveBall(k);
          this.emit('save', { team: k.team, caught: true, x: b.x, y: b.y });
        } else {
          const side = Math.sign(b.y - k.y) || 1;
          b.kick(t.dir * (3 + this.rng.next() * 4), side * (4 + this.rng.next() * 5), 3 + this.rng.next() * 3, 0);
          b.lastTouch = k;
          k.kickLock = 0.5;
          this.lastTeam = k.team;
          this.emit('save', { team: k.team, caught: false, x: b.x, y: b.y });
        }
        return;
      }
      if (b.groundSpeed < 12 && b.z < 1.6) { this.giveBall(k); return; }
    }
  }

  pickups() {
    const b = this.ball;
    if (b.z > 1.4) return;
    let best = null, bd = PLAYER.control;
    for (const p of this.players) {
      if (p.kickLock > 0 || p.isGK || p.dive) continue;
      const d = Math.hypot(p.x - b.x, p.y - b.y);
      if (d < bd) { bd = d; best = p; }
    }
    if (!best) return;
    const fast = b.groundSpeed > 17 && best.receiveT <= 0;
    if (fast && this.rng.chance(0.5)) {
      b.vx *= -0.25; b.vy *= -0.25; b.vz = Math.abs(b.vz) * 0.4 + 1.2;
      best.kickLock = 0.25;
      b.lastTouch = best;
      this.lastTeam = best.team;
      this.emit('deflect', {});
      return;
    }
    this.giveBall(best);
  }

  onGoal(goal) {
    const b = this.ball;
    b.live = false;
    const scoringTeam = goal === 1 ? 0 : 1;
    const toucher = b.lastTouch;
    const own = !toucher || toucher.team !== scoringTeam;
    const scorer = own ? null : toucher;
    this.score[scoringTeam]++;
    let assist = null;
    if (scorer) {
      scorer.stats.goals++;
      if (this.assistFrom && this.assistFrom.p.team === scoringTeam && this.assistFrom.p !== scorer && this.time - this.assistFrom.t < 9) {
        assist = this.assistFrom.p;
        assist.stats.assists++;
      }
      scorer.celebrate = MATCH.goalCelebration;
      const cx = scoringTeam === 0 ? L - 2 : 2;
      scorer.celebrateSpot = { x: cx, y: scorer.y < W / 2 ? 1.5 : W - 1.5 };
      for (const m of this.teams[scoringTeam].players) {
        if (m === scorer || m.isGK) continue;
        m.celebrate = MATCH.goalCelebration;
        m.celebrateSpot = { x: cx - (scoringTeam === 0 ? 1 : -1) * (2 + m.idx), y: scorer.celebrateSpot.y + (m.idx - 2.5) * 1.2 };
      }
    }
    const ls = this.lastShot;
    const sweet = !!(scorer && ls && ls.p === scorer && ls.sweet && this.time - ls.t < 3);
    const entry = { team: scoringTeam, scorer, assist, minute: Math.max(1, Math.ceil(this.clock / 60)), own, chain: own ? 0 : this.flow.chain[scoringTeam], sweet };
    flowGoal(this.flow, scoringTeam);
    this.flow.chain = [0, 0];
    this.goalLog.push(entry);
    this.state = 'goal';
    this.stateT = 0;
    this.kickoffTeam = 1 - scoringTeam;
    this.crowd.celebrate = 6;
    this.crowd.side = scoringTeam;
    this.crowd.excite = 1;
    this.guide = null;
    for (const p of this.players) p.dive = null;
    this.emit('goal', { ...entry, score: this.score.slice() });
  }

  onOut(res) {
    const b = this.ball;
    b.live = false;
    const last = b.lastTouch ? b.lastTouch.team : this.lastTeam;
    let type, team, x, y;
    if (res.edge === 'far' || res.edge === 'near') {
      type = 'KICK-IN'; team = 1 - last;
      x = clamp(res.x, 1, L - 1); y = res.edge === 'far' ? 0.3 : W - 0.3;
    } else {
      const defending = res.edge === 'left' ? 0 : 1;
      if (last === defending) {
        type = 'CORNER'; team = 1 - defending;
        x = res.edge === 'left' ? 0.4 : L - 0.4;
        y = res.y < W / 2 ? 0.4 : W - 0.4;
        this.teamStats[team].corners++;
      } else {
        type = 'GOAL KICK'; team = defending;
        x = res.edge === 'left' ? 3.2 : L - 3.2; y = W / 2;
      }
    }
    const pool = this.teams[team].players.filter((p) => (type === 'GOAL KICK' ? p.isGK : !p.isGK));
    let taker = pool[0], td = 1e9;
    for (const p of pool) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < td) { td = d; taker = p; }
    }
    this.restart = { type, team, x, y, taker, placed: false };
    this.flow.chain = [0, 0];
    this.state = 'restart';
    this.stateT = 0;
    this.lastPass = null;
    this.guide = null;
    this.emit('out', { kind: type, team });
  }
}

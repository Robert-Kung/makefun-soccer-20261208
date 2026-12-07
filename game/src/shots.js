// Screenshot director: ?shot=cover|goal|tactics|fulltime&seed=N stages a moment with
// the real match engine (positions + scripted inputs stepped through physics and AI)
// and then freezes the frame for capture.
import { GOAL_Y0 } from './config.js';

const IDLE = { move: { x: 0, y: 0 }, sprint: false, shootHeld: false, shootReleased: false, pass: false, through: false, press: false, switch: false, tactic: null, aim: null, any: false };
const input = (over = {}) => ({ ...IDLE, ...over });

// Shared opening: a live match at a given minute and score with both line-ups placed.
function stage(ctx, { minute, score, goals, solTactic = 0, positions }) {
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
  for (const [team, idx, x, y, face, stamina] of positions) {
    const p = match.teams[team].players[idx];
    p.x = x; p.y = y; p.vx = 0; p.vy = 0;
    p.target.x = x; p.target.y = y;
    p.face = face;
    p.stamina = stamina;
  }
  // Possession share and running stats so the HUD reads like a match in progress.
  const share = minute / 90;
  match.teamStats[0].possession = 80 * share;
  match.teamStats[1].possession = 66 * share;
  for (const t of match.teams) {
    for (const p of t.players) {
      if (p.role === 'FWD') {
        p.stats.shots = Math.max(p.stats.goals + 2, Math.round(5 * share));
        p.stats.passes = Math.round(11 * share);
        p.stats.passOk = Math.round(8 * share);
        p.stats.tackles = Math.round(2 * share);
      } else if (p.role !== 'GK') {
        p.stats.shots = Math.round(2 * share);
        p.stats.passes = Math.round(14 * share);
        p.stats.passOk = Math.round(11 * share);
        p.stats.tackles = Math.round(4 * share);
      }
    }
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
  // 74' SOL 2-1 GLA: a through ball in flight, GLACIER pinching the receiver, runs everywhere.
  cover(ctx) {
    const m = stage(ctx, {
      minute: 74,
      score: [2, 1],
      goals: [[0, 4, 23], [1, 4, 41], [0, 3, 66]],
      positions: [
        [0, 0, 4, 20, 0, 0.9], [0, 1, 20, 22, 0, 0.74], [0, 2, 33, 10, 0.2, 0.62], [0, 3, 29, 25, -0.2, 0.55], [0, 4, 39, 17, 0, 0.47],
        [1, 0, 62.6, 20, Math.PI, 0.92], [1, 1, 49, 19, Math.PI, 0.7], [1, 2, 41, 13, Math.PI, 0.58], [1, 3, 37, 28, Math.PI, 0.66], [1, 4, 33, 21, Math.PI, 0.81],
      ],
    });
    const carrier = m.teams[0].players[3];
    hold(ctx, carrier);
    // Third pass of the move just arrived: chain tag, SOLARIS momentum maxed and ON FIRE.
    Object.assign(m.flow, { chain: [3, 0], best: [3, 1], momentum: [1, 0.3], fireT: [6, 0] });
    m.emit('chain', { team: 0, n: 3, x: carrier.x, y: carrier.y });
    const runner = m.teams[0].players[4];
    runner.runTarget = { x: 50, y: 13 }; runner.runT = 5;
    const wide = m.teams[0].players[2];
    wide.runTarget = { x: 46, y: 6 }; wide.runT = 5;
    run(ctx, 34, input({ move: { x: 1, y: 0 }, sprint: true }));
    run(ctx, 1, input({ through: true, aim: { x: 50, y: 13 } }));
    run(ctx, 15, input({ move: { x: 1, y: -1 } }));
  },

  // 78': a sweet-spot strike rises into the top corner past a diving keeper — goalZoom close-up.
  goal(ctx) {
    const m = stage(ctx, {
      minute: 78,
      score: [2, 1],
      goals: [[0, 4, 23], [1, 4, 41], [0, 3, 66]],
      positions: [
        [0, 0, 6, 20, 0, 0.9], [0, 1, 26, 21, 0, 0.7], [0, 2, 40, 9, 0, 0.6], [0, 3, 41, 29, 0, 0.5], [0, 4, 44.5, 15.5, 0.1, 0.52],
        [1, 0, 62.4, 21.2, Math.PI, 0.9], [1, 1, 52, 19, Math.PI, 0.66], [1, 2, 49, 12, Math.PI, 0.6], [1, 3, 48, 27, Math.PI, 0.62], [1, 4, 36, 22, Math.PI, 0.75],
      ],
    });
    const striker = m.teams[0].players[4];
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

  // 52' SOL 1-1 GLA: HIGH PRESS — two SOLARIS players pinch the GLACIER centre-back
  // while a third steps into the passing lane.
  tactics(ctx) {
    const m = stage(ctx, {
      minute: 52,
      score: [1, 1],
      goals: [[0, 4, 23], [1, 4, 41]],
      solTactic: 1,
      positions: [
        [0, 0, 8, 20, 0, 0.88], [0, 1, 30, 20, 0, 0.83], [0, 2, 40, 11, 0, 0.66], [0, 3, 47, 26.5, 0, 0.34], [0, 4, 47.5, 19, 0, 0.42],
        [1, 0, 62.4, 20, Math.PI, 0.95], [1, 1, 51.5, 22, Math.PI, 0.71], [1, 2, 44, 9, Math.PI, 0.64], [1, 3, 39, 31, Math.PI, 0.59], [1, 4, 33, 18, Math.PI, 0.8],
      ],
    });
    const carrier = m.teams[1].players[1];
    hold(ctx, carrier);
    carrier.face = Math.PI * 0.85;
    m.setControl(m.teams[0].players[4]);
    m.teams[0].pressCall = 4;
    const freeze = () => {
      carrier.thinkT = 99;
      const pinch = m.teams[0].players.filter((p) => p.pressing && Math.hypot(p.x - carrier.x, p.y - carrier.y) < 2.6);
      return pinch.length >= 2;
    };
    const chase = (i) => {
      carrier.thinkT = 99;
      const c = m.control;
      const dx = carrier.x - c.x, dy = carrier.y - c.y;
      return input({ move: { x: Math.sign(dx) * (Math.abs(dx) > 0.6 ? 1 : 0), y: Math.sign(dy) * (Math.abs(dy) > 0.6 ? 1 : 0) }, sprint: i > 2, press: i === 0 });
    };
    // This frame is the moment just before the tackle: pressers jockey (kick lock) instead of lunging.
    const jockey = (i) => {
      for (const p of m.teams[0].players) p.kickLock = 0.05;
      return chase(i);
    };
    run(ctx, 90, jockey, freeze);
    m.flow.pressRec[0] = 4;
    const near = m.teams[0].players.filter((p) => p.pressing).sort((a, b) => Math.hypot(a.x - carrier.x, a.y - carrier.y) - Math.hypot(b.x - carrier.x, b.y - carrier.y));
    if (near[0]) near[0].slideT = 0.3;
    ctx.cam.pressZoom(carrier.x, carrier.y);
  },

  // 90' FULL TIME, SOL 3-2 GLA: the grade card over a celebrating stadium.
  fulltime(ctx) {
    const m = stage(ctx, {
      minute: 89,
      score: [3, 2],
      goals: [[0, 4, 23], [1, 4, 41], [0, 3, 66, 3], [0, 4, 78], [1, 2, 81]],
      positions: [
        [0, 0, 5, 20, 0, 0.7], [0, 1, 24, 20, 0, 0.4], [0, 2, 36, 12, -0.4, 0.31], [0, 3, 38, 26, 0.4, 0.28], [0, 4, 41, 19, 0, 0.22],
        [1, 0, 62, 20, Math.PI, 0.8], [1, 1, 47, 21, Math.PI, 0.35], [1, 2, 44, 13, Math.PI, 0.3], [1, 3, 45, 29, Math.PI, 0.33], [1, 4, 30, 21, Math.PI, 0.29],
      ],
    });
    const ts = m.teamStats;
    Object.assign(ts[0], { shots: 14, sot: 7, passes: 61, passOk: 50, tackles: 11, saves: 3, possession: 81, corners: 4 });
    Object.assign(ts[1], { shots: 10, sot: 5, passes: 54, passOk: 41, tackles: 9, saves: 4, possession: 69, corners: 3 });
    const per = [
      [0, 0, { saves: 3, passes: 6, passOk: 6 }], [0, 1, { tackles: 5, passes: 14, passOk: 13 }], [0, 2, { tackles: 3, shots: 2, sot: 1, passes: 15, passOk: 12 }],
      [0, 3, { goals: 1, assists: 2, shots: 4, sot: 2, tackles: 2, passes: 16, passOk: 12 }], [0, 4, { goals: 2, assists: 0, shots: 8, sot: 4, tackles: 1, passes: 10, passOk: 7 }],
      [1, 0, { saves: 4, passes: 7, passOk: 6 }], [1, 1, { tackles: 4, passes: 15, passOk: 12 }], [1, 2, { goals: 1, shots: 3, sot: 2, tackles: 2, passes: 12, passOk: 9 }],
      [1, 3, { assists: 1, shots: 2, sot: 1, tackles: 3, passes: 11, passOk: 8 }], [1, 4, { goals: 1, assists: 1, shots: 5, sot: 2, passes: 9, passOk: 6 }],
    ];
    for (const [team, idx, s] of per) Object.assign(m.teams[team].players[idx].stats, { goals: 0, ...s });
    Object.assign(m.flow, { best: [4, 2], pressRec: [6, 3], sweet: [1, 0], clutchSaves: [[{ minute: 86, name: 'Okoro' }], []] });
    const fw = m.teams[0].players[4];
    hold(ctx, fw);
    run(ctx, 20, input({ move: { x: 1, y: 0 } }));
    m.clock = 90 * 60 - 0.2;
    run(ctx, 2);
    run(ctx, 70);
  },
};

export const SHOT_NAMES = Object.keys(SHOTS);

export function buildShot(name, ctx) {
  const fn = SHOTS[name] || SHOTS.cover;
  fn(ctx);
}

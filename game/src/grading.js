// Match flow scoring (Momentum, Pass Chains, press recoveries, sweet-spot strikes,
// Clutch moments) and the post-match grade S/A/B/C with data-backed medals.
import { FLOW } from './config.js';

export function createFlow() {
  return { chain: [0, 0], best: [0, 0], momentum: [0.25, 0.25], fireT: [0, 0], pressRec: [0, 0], sweet: [0, 0], clutchSaves: [[], []] };
}

// Momentum is a tug of war: what one side gains, the other partly loses.
function gain(f, team, v) {
  if (f.fireT[team] > 0) return;
  f.momentum[team] = Math.min(1, f.momentum[team] + v);
  if (f.fireT[1 - team] <= 0) f.momentum[1 - team] = Math.max(0, f.momentum[1 - team] - v * 0.4);
}

// Completed pass. Returns the new chain length; from FLOW.chain passes on, momentum doubles.
export function flowPass(f, team) {
  const n = ++f.chain[team];
  f.chain[1 - team] = 0;
  f.best[team] = Math.max(f.best[team], n);
  gain(f, team, n >= FLOW.chain ? 0.14 : 0.07);
  return n;
}

export function flowRecovery(f, team) {
  f.pressRec[team]++;
  f.chain[1 - team] = 0;
  gain(f, team, 0.18);
}

export function flowShot(f, team, onTarget, sweet) {
  if (sweet) f.sweet[team]++;
  gain(f, team, onTarget ? 0.12 : 0.04);
}

export function flowGoal(f, team) {
  f.momentum[team] = Math.max(f.momentum[team], 0.6);
  f.momentum[1 - team] = 0.15;
}

// Decay and ON FIRE timers. Returns the team that just caught fire, or -1.
export function flowTick(f, dt) {
  let lit = -1;
  for (const t of [0, 1]) {
    if (f.fireT[t] > 0) {
      if ((f.fireT[t] -= dt) <= 0) f.momentum[t] = 0.45;
    } else {
      f.momentum[t] = Math.max(0, f.momentum[t] - dt * 0.012);
      if (f.momentum[t] >= 1) { f.fireT[t] = FLOW.fireTime; lit = t; }
    }
  }
  return lit;
}

// Post-match grade for SOLARIS (the human side) plus the three strongest medals.
export function gradeMatch(s, f) {
  const me = s.teams[0], mine = s.goals.filter((g) => g.team === 0);
  const diff = s.score[0] - s.score[1];
  let pts = (s.winner === 0 ? 40 : s.winner < 0 ? 24 : 10) + Math.max(-12, Math.min(12, diff * 6));
  pts += Math.min(12, me.sot * 1.5) + Math.min(10, me.passPct / 10) + Math.min(10, f.pressRec[0] * 1.5);
  pts += Math.min(8, f.best[0] * 2) + Math.min(6, f.sweet[0] * 3);
  const medals = [];
  const chainGoal = mine.reduce((m, g) => (g.chain > (m ? m.chain : FLOW.chain - 1) ? g : m), null);
  if (chainGoal) medals.push([9, `${chainGoal.chain}-PASS CHAIN GOAL`, `${who(chainGoal)} ${chainGoal.minute}'`]);
  const late = mine.filter((g) => g.minute >= FLOW.clutchMinute).pop();
  if (late) {
    pts += 8;
    medals.push([10, `CLUTCH ${late.minute}' ${s.winner === 0 && diff === 1 ? 'WINNER' : 'GOAL'}`, who(late)]);
  }
  const save = f.clutchSaves[0][0];
  if (save) { pts += 6; medals.push([8, `CLUTCH ${save.minute}' SAVE`, save.name]); }
  if (f.pressRec[0] >= 2) medals.push([7 + f.pressRec[0] / 10, `PRESS WINS ×${f.pressRec[0]}`, 'Balls won by the press']);
  const sweet = mine.find((g) => g.sweet);
  if (sweet) medals.push([8.5, 'SWEET-SPOT STRIKE', `${who(sweet)} ${sweet.minute}'`]);
  else if (f.sweet[0]) medals.push([5, `SWEET-SPOT SHOTS ×${f.sweet[0]}`, 'Perfect Charge strikes']);
  if (f.best[0] >= FLOW.chain) medals.push([4, `${f.best[0]}-PASS CHAIN`, 'Longest passing move']);
  if (me.possessionPct >= 55) medals.push([3, `${me.possessionPct}% POSSESSION`, 'Controlled the tempo']);
  medals.push([1, `${me.sot} SHOTS ON TARGET`, `${me.shots} attempts`]);
  medals.sort((a, b) => b[0] - a[0]);
  const grade = pts >= 85 ? 'S' : pts >= 68 ? 'A' : pts >= 48 ? 'B' : 'C';
  return { grade, points: Math.round(pts), medals: medals.slice(0, 3).map(([, title, detail]) => ({ title, detail })) };
}

const who = (g) => (g.scorer ? g.scorer.name.split(' ')[1] : 'Own goal');

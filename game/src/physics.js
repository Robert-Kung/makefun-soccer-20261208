// True 3D ball physics: rolling friction, drag, Magnus curl, bounces, goal frame
// collisions, goal-line judgement and a deformable spring-mesh net.
import { PITCH, PHYS, GOAL_Y0, GOAL_Y1 } from './config.js';

const { L, W, goalH: GH, goalD: GD, postR } = PITCH;
const R = PHYS.ballR;

export class Ball {
  constructor() {
    this.trail = [];
    this.reset(L / 2, W / 2);
  }

  reset(x, y, z = R) {
    this.x = x; this.y = y; this.z = z;
    this.vx = 0; this.vy = 0; this.vz = 0;
    this.spin = 0;
    this.roll = 0;
    this.heading = 0;
    this.inGoal = -1;
    this.live = true;
    this.hot = false;
    if (this.owner) this.owner.hasBall = false;
    this.owner = null;
    this.trail.length = 0;
  }

  get speed() {
    return Math.hypot(this.vx, this.vy, this.vz);
  }

  get groundSpeed() {
    return Math.hypot(this.vx, this.vy);
  }

  kick(vx, vy, vz, spin = 0) {
    this.vx = vx; this.vy = vy; this.vz = vz;
    this.spin = spin;
    this.owner = null;
    this.hot = false;
  }

  // Advances one fixed step. Returns null, {type:'goal', goal} or {type:'out', edge, x, y}.
  step(dt, nets, events) {
    const result = integrate(this, dt, nets, events);
    this.roll += (this.groundSpeed * dt) / R;
    if (this.groundSpeed > 0.3) this.heading = Math.atan2(this.vy, this.vx);
    // After a goal the flight path is kept as a broadcast "shot trail".
    if (!this.live && this.inGoal >= 0) return result;
    if (this.speed > 11 || this.z > 1.2) {
      this.trail.push({ x: this.x, y: this.y, z: this.z });
      if (this.trail.length > 30) this.trail.shift();
    } else if (this.trail.length) {
      this.trail.shift();
    }
    return result;
  }

  snapshot() {
    return { x: this.x, y: this.y, z: this.z, vx: this.vx, vy: this.vy, vz: this.vz, spin: this.spin, inGoal: this.inGoal, live: true };
  }
}

// Shared integrator, used by the live ball and by trajectory prediction (nets = null).
function integrate(b, dt, nets, events) {
  const g = PHYS.gravity;
  const airborne = b.z > R + 0.01 || b.vz > 0.01;
  const sp = Math.hypot(b.vx, b.vy, b.vz);

  if (airborne) {
    const drag = PHYS.airDrag * sp;
    b.vx -= b.vx * drag * dt;
    b.vy -= b.vy * drag * dt;
    b.vz -= b.vz * drag * dt + g * dt;
    // Magnus: curl sideways relative to horizontal travel.
    b.vx += -b.vy * b.spin * PHYS.magnus * dt;
    b.vy += b.vx * b.spin * PHYS.magnus * dt;
    b.spin *= 1 - PHYS.spinDecay * 0.3 * dt;
  } else {
    const gs = Math.hypot(b.vx, b.vy);
    if (gs > 0) {
      const dec = Math.min(gs, (PHYS.rollDecel + gs * PHYS.rollDamp) * dt);
      b.vx -= (b.vx / gs) * dec;
      b.vy -= (b.vy / gs) * dec;
    }
    b.spin *= 1 - PHYS.spinDecay * 3 * dt;
  }

  const px = b.x;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.z += b.vz * dt;

  if (b.z < R) {
    b.z = R;
    if (b.vz < -1.4) {
      b.vz = -b.vz * PHYS.bounce;
      b.vx *= PHYS.bounceFriction;
      b.vy *= PHYS.bounceFriction;
      b.spin *= 0.6;
      if (events && b.vz > 2.5) events.push({ type: 'bounce', x: b.x, y: b.y, power: b.vz });
    } else {
      b.vz = 0;
    }
  }

  collideFrame(b, 0, events);
  collideFrame(b, L, events);

  // Entering a goal mouth between the posts and under the bar.
  if (b.inGoal < 0) {
    const crossedL = px >= 0 && b.x < 0;
    const crossedR = px <= L && b.x > L;
    if ((crossedL || crossedR) && b.y > GOAL_Y0 && b.y < GOAL_Y1 && b.z < GH) b.inGoal = crossedL ? 0 : 1;
  }
  if (b.inGoal >= 0) confineNet(b, b.inGoal, nets, events);

  if (!b.live) return null;
  if (b.inGoal === 0 && b.x < -R) return { type: 'goal', goal: 0 };
  if (b.inGoal === 1 && b.x > L + R) return { type: 'goal', goal: 1 };
  if (b.inGoal < 0) {
    if (b.x < -R) return { type: 'out', edge: 'left', x: 0, y: b.y };
    if (b.x > L + R) return { type: 'out', edge: 'right', x: L, y: b.y };
    if (b.y < -R) return { type: 'out', edge: 'far', x: b.x, y: 0 };
    if (b.y > W + R) return { type: 'out', edge: 'near', x: b.x, y: W };
  }
  return null;
}

function bounceOff(b, nx, ny, nz, events, px, py, pz) {
  const vn = b.vx * nx + b.vy * ny + b.vz * nz;
  if (vn >= 0) return;
  const e = 1 + PHYS.postBounce;
  b.vx -= e * vn * nx;
  b.vy -= e * vn * ny;
  b.vz -= e * vn * nz;
  b.spin *= -0.5;
  if (events && -vn > 2) events.push({ type: 'post', x: px, y: py, z: pz, power: -vn });
}

function collideFrame(b, gx, events) {
  const reach = R + postR;
  // Uprights.
  for (const py of [GOAL_Y0, GOAL_Y1]) {
    const dx = b.x - gx;
    const dy = b.y - py;
    const d = Math.hypot(dx, dy);
    if (d < reach && b.z < GH + R * 0.5 && d > 1e-6) {
      const nx = dx / d, ny = dy / d;
      b.x = gx + nx * reach;
      b.y = py + ny * reach;
      bounceOff(b, nx, ny, 0, events, gx, py, Math.min(b.z, GH));
    }
  }
  // Crossbar.
  if (b.y > GOAL_Y0 - R && b.y < GOAL_Y1 + R) {
    const dx = b.x - gx;
    const dz = b.z - GH;
    const d = Math.hypot(dx, dz);
    if (d < reach && d > 1e-6) {
      const nx = dx / d, nz = dz / d;
      b.x = gx + nx * reach;
      b.z = GH + nz * reach;
      bounceOff(b, nx, 0, nz, events, gx, b.y, GH);
    }
  }
}

// Keeps a ball that went in inside the net box and pushes the mesh.
function confineNet(b, goal, nets, events) {
  const out = goal === 0 ? -1 : 1;
  const line = goal === 0 ? 0 : L;
  const back = line + out * (GD - R);
  if ((b.x - back) * out > 0) {
    const hit = Math.abs(b.vx);
    b.x = back;
    b.vx = -b.vx * PHYS.netCatch;
    b.vy *= 0.55;
    b.vz *= 0.5;
    if (nets) nets[goal].impulse(b.y, b.z, hit);
    if (events && hit > 3) events.push({ type: 'net', goal, x: b.x, y: b.y, z: b.z, power: hit });
  }
  if (b.y < GOAL_Y0 + R) { b.y = GOAL_Y0 + R; b.vy = Math.abs(b.vy) * 0.2; }
  if (b.y > GOAL_Y1 - R) { b.y = GOAL_Y1 - R; b.vy = -Math.abs(b.vy) * 0.2; }
  if (b.z > GH - R) {
    if (nets && b.vz > 2) nets[goal].impulse(b.y, GH, b.vz * 0.4);
    b.z = GH - R;
    b.vz = -Math.abs(b.vz) * 0.2;
  }
  // Ball resting in the net must not roll back out over the line.
  if ((b.x - line) * out < R && b.live === false) {
    b.x = line + out * R;
    b.vx = Math.abs(b.vx) * out * 0.3;
  }
}

// Runs the integrator on a copy of the ball with no players; returns the first outcome.
export function predict(ball, maxTime = 2.5, dt = 1 / 60) {
  const b = ball.snapshot ? ball.snapshot() : { ...ball };
  const path = [];
  for (let t = 0; t < maxTime; t += dt) {
    const r = integrate(b, dt, null, null);
    path.push({ x: b.x, y: b.y, z: b.z, t });
    if (r) return { outcome: r, path, t, at: { x: b.x, y: b.y, z: b.z } };
    if (Math.hypot(b.vx, b.vy) < 0.4 && b.z <= R + 0.01) break;
  }
  return { outcome: null, path, t: maxTime, at: { x: b.x, y: b.y, z: b.z } };
}

// Where (and when) the ball will cross a vertical plane x = planeX, or null.
export function crossingAt(ball, planeX, maxTime = 1.6, dt = 1 / 60) {
  const b = ball.snapshot();
  let prev = b.x;
  for (let t = 0; t < maxTime; t += dt) {
    integrate(b, dt, null, null);
    if ((prev - planeX) * (b.x - planeX) <= 0) return { y: b.y, z: b.z, t };
    prev = b.x;
  }
  return null;
}

// Spring mesh for the back panel of a net. disp > 0 bulges outward.
export class Net {
  constructor(goal) {
    this.goal = goal;
    this.cols = 13;
    this.rows = 7;
    const n = this.cols * this.rows;
    this.disp = new Float32Array(n);
    this.vel = new Float32Array(n);
  }

  impulse(y, z, strength) {
    const { cols, rows } = this;
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const vy = GOAL_Y0 + (i / (cols - 1)) * (GOAL_Y1 - GOAL_Y0);
        const vz = (j / (rows - 1)) * GH;
        const d2 = (vy - y) ** 2 + (vz - z) ** 2;
        this.vel[j * cols + i] += strength * 0.55 * Math.exp(-d2 / 0.9);
      }
    }
  }

  step(dt) {
    const { cols, rows, disp, vel } = this;
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const k = j * cols + i;
        // Edges are tied to the frame.
        if (i === 0 || i === cols - 1 || j === 0 || j === rows - 1) { disp[k] = 0; vel[k] = 0; continue; }
        const lap = disp[k - 1] + disp[k + 1] + disp[k - cols] + disp[k + cols] - 4 * disp[k];
        vel[k] += (lap * 55 - disp[k] * 38 - vel[k] * 5.5) * dt;
      }
    }
    for (let k = 0; k < disp.length; k++) disp[k] = Math.max(-0.2, Math.min(1.1, disp[k] + vel[k] * dt));
  }

  // World position of mesh vertex (i across the mouth, j up the height).
  vertex(i, j) {
    const out = this.goal === 0 ? -1 : 1;
    const line = this.goal === 0 ? 0 : L;
    const d = this.disp[j * this.cols + i];
    const z = (j / (this.rows - 1)) * GH;
    return {
      x: line + out * (GD + d),
      y: GOAL_Y0 + (i / (this.cols - 1)) * (GOAL_Y1 - GOAL_Y0),
      z,
    };
  }

  get energy() {
    let e = 0;
    for (let k = 0; k < this.disp.length; k++) e += Math.abs(this.disp[k]);
    return e;
  }
}

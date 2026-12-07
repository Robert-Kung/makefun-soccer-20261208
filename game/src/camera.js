// Broadcast camera: 3/4 perspective projection plus a 2D director layer that cuts
// between the wide shot, a goal-mouth close-up and a pressing close-up.
import { VIEW, PITCH, CAMERA, SHOTS } from './config.js';

const { L, W } = PITCH;
const CX = VIEW.W / 2, CY = VIEW.H / 2;
// Static layers extend this far past the left/right frame edge so close-ups can frame a goal.
export const MARGIN = 200;

// World metres -> wide-shot screen pixels. k = px per metre, sq = ground ellipse squash.
export function project(x, y, z = 0) {
  const d = CAMERA.nearDist + (W - y);
  const k = CAMERA.focal / d;
  return { x: CAMERA.cx + (x - CAMERA.lookX) * k, y: CAMERA.horizon + k * (CAMERA.height - z * CAMERA.zScale), k, sq: CAMERA.height / d };
}

// Wide-shot screen point back onto the grass plane.
function unprojectWide(sx, sy) {
  const k = Math.max(4, (sy - CAMERA.horizon) / CAMERA.height);
  return { x: CAMERA.lookX + (sx - CAMERA.cx) / k, y: W + CAMERA.nearDist - CAMERA.focal / k };
}

export class Camera {
  constructor() {
    this.z = 1; this.fx = CX; this.fy = CY;
    this.want = { z: 1, fx: CX, fy: CY };
    this.holdT = 0;
    this.kick = { x: 0, y: 0, t: 9 };
  }

  aim(mode, x, y, z = 1) {
    const p = project(x, y, z);
    this.want = { z: SHOTS[mode], fx: p.x, fy: p.y };
  }

  wide() { this.want = { z: SHOTS.wide, fx: CX, fy: CY }; }

  // Push in on the goal that was just scored in (stands kept in frame for the crowd
  // eruption), then drift back to the wide shot.
  goalZoom(goal, hold = 2.2) {
    this.aim('goalZoom', goal ? L - 3.2 : 3.2, W / 2 - 8, 1);
    this.holdT = hold;
  }

  pressZoom(x, y) { this.aim('pressZoom', x, y + 1, 1); this.holdT = 99; }

  // Directional micro-shake along the line of the strike.
  shake(dx, dy, amp = 9) { this.kick = { x: dx * amp, y: dy * amp, t: 0 }; }

  snap() { this.z = this.want.z; this.fx = this.want.fx; this.fy = this.want.fy; }

  update(dt) {
    if (this.holdT > 0 && (this.holdT -= dt) <= 0) this.wide();
    const r = Math.min(1, dt * 2.6);
    this.z += (this.want.z - this.z) * r;
    this.fx += (this.want.fx - this.fx) * r;
    this.fy += (this.want.fy - this.fy) * r;
    this.kick.t += dt;
  }

  // Screen = base * z + (ox, oy). The focus is clamped so the frame never leaves the stadium.
  view() {
    const z = this.z;
    const m = MARGIN * Math.min(1, (z - 1) * 4);
    const fx = Math.max(CX / z - m, Math.min(VIEW.W + m - CX / z, this.fx));
    const fy = Math.max(CY / z, Math.min(VIEW.H - CY / z, this.fy));
    const k = this.kick, e = Math.exp(-k.t * 7) * Math.sin(k.t * 42);
    return { z, ox: CX - fx * z + k.x * e, oy: CY - fy * z + k.y * e };
  }

  unproject(sx, sy) {
    const v = this.view();
    return unprojectWide((sx - v.ox) / v.z, (sy - v.oy) / v.z);
  }
}

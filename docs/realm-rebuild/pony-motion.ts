import { mill, type Point, type State } from "./sim.js";
import type { WinterRun } from "./frost.js";
type Hand = State["workers"][number];
const tau = Math.PI * 2;
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
const sat = (u: number) => Math.min(1, Math.max(0, u));
export type PonyPose = {
  x: number;
  z: number;
  angle: number;
  metres: number;
  pace: number;
};
// The west side of the mill door leaves the apron and the drying racks clear.
export const hitch = {
  x: mill.x - 1.85,
  z: mill.z - 0.84,
  angle: -0.54,
  metres: 0,
  pace: 0,
};

// The handler already follows a fixed-tick route. Sample the two most
// recent metres by distance so the pony rounds the same corners, even
// on the first frame after a reload. A short arc keeps the muzzle clear
// when the handler doubles back after unloading.
export function hoofTrack(r: WinterRun, w: Hand, hand: Point): PonyPose {
  const { trail, steps } = r.pony!;
  const behind = Math.min(2, Math.hypot(hand.x * 5 - w.x, hand.z * 5 - w.z));
  const at = (index: number) => {
    const i = Math.min(trail.length, Math.max(0, index));
    const lower = Math.floor(i);
    const a = trail[lower - 1] ?? w,
      b = trail[lower] ?? a;
    return {
      x: (a.x + (b.x - a.x) * (i - lower)) / 5,
      z: (a.z + (b.z - a.z) * (i - lower)) / 5,
    };
  };
  // At a closed gate or the destination, turn through the open side
  // of the lane. A straight reversal would run through the handler.
  for (let j = 1; j < trail.length; j++) {
    const q = at(j),
      f = at(j + 1),
      r = at(j - 1);
    if (f.x !== r.x || f.z !== r.z) continue;
    const dx = (q.x - f.x) * 5,
      dz = (q.z - f.z) * 5;
    const u = sat((j - behind) / 9);
    const lead = 1.47 - u * 0.91,
      side = 0.306 + 0.75 * Math.sin(u * Math.PI) - 0.612 * u ** 4;
    return {
      x: q.x - lead * dx + side * dz,
      z: q.z - lead * dz - side * dx,
      angle: Math.atan2(-dx, dz) - Math.PI * u,
      metres: Math.max(0, steps - behind) / 5,
      pace: 1,
    };
  }
  const p = at(7.35 + behind),
    front = at(4.45 + behind),
    back = at(10);
  const dz = front.z - back.z,
    dx = front.x - back.x;
  const direct = Math.atan2(p.x - hand.x, hand.z - p.z);
  const theta = Math.hypot(dx, dz) > 0.08 ? Math.atan2(-dx, dz) : direct;
  const near = sat((1.1 - Math.hypot(p.x - hand.x, p.z - hand.z)) / 0.86);
  const angle = theta + wrap(direct - theta) * near;
  const side = 0.306 + near * 0.51;
  const x = p.x + Math.cos(angle) * side,
    z = p.z + Math.sin(angle) * side;
  const f = sat((steps - behind) / 9);
  return {
    x: hitch.x + f * (x - hitch.x),
    z: hitch.z + f * (z - hitch.z),
    angle: hitch.angle + wrap(angle - hitch.angle) * f,
    metres: Math.max(0, steps - behind) / 5,
    pace: w.blocked || (!w.path.length && behind < 0.01) ? 0 : 1,
  };
}

// A walking pony lands one foot each quarter cycle. At road speed
// diagonal pairs trot together. During stance, each hoof moves back at
// ground speed, then folds out of the way on the forward swing.
export function stride(
  metres: number,
  front: boolean,
  side: number,
  pace: number,
  trot: number,
) {
  const length = 1.24;
  const stance = 0.61 - 0.12 * trot;
  const cycle =
    metres / length + (side === 1 ? 0.5 : 0) + (front ? 0.25 * (1 + trot) : 0);
  const t = cycle - Math.floor(cycle);
  const u = sat((t - stance) / (1 - stance));
  const half = length * stance * 0.5;
  const forward =
    t < stance ? half - t * length : (2 * u * u * (3 - 2 * u) - 1) * half;
  const height = Math.sin(Math.PI * u) ** 2;
  return {
    forward: pace * forward,
    rise: pace * height * (0.106 + trot * 0.085),
  };
}
// Two bones in the local sagittal plane. Front knees bend forwards,
// hind hocks backwards. Positive pitch swings the ankle toward the tail.
export function legAngles(delta: number, drop: number, front: boolean) {
  const thigh = 0.51,
    cannon = 0.465,
    sign = front ? 1 : -1;
  const d = Math.max(0.09, Math.hypot(delta, drop));
  const clamp = (n: number) => Math.max(-1, Math.min(n, 1));
  const knee =
    sign *
    Math.acos(
      clamp((d * d - thigh * thigh - cannon * cannon) / (2 * thigh * cannon)),
    );
  const angle =
    Math.atan2(-delta, drop) -
    Math.atan2(cannon * Math.sin(knee), thigh + cannon * Math.cos(knee));
  return {
    angle,
    lower: angle + knee,
    x: -thigh * Math.sin(angle),
    y: -thigh * Math.cos(angle),
  };
}
export class PonyMotion {
  private time = -1;
  private last: PonyPose = { ...hitch };
  private trot = 0;
  reset() {
    this.time = -1;
  }
  update(target: PonyPose, now: number) {
    const dt = now - this.time;
    if (this.time < 0 || dt < 0) {
      this.last = { ...target };
      this.trot = 0;
    } else if (dt > 0) {
      const old = this.last;
      const gap = Math.hypot(target.x - old.x, target.z - old.z);
      const ease = Math.min(
        1 - Math.exp(-dt * 1.96),
        (0.395 * dt) / Math.max(0.001, gap),
      );
      const speed = Math.hypot(target.x - old.x, target.z - old.z) / dt;
      const pace =
        old.pace + (target.pace - old.pace) * (1 - Math.exp(-dt * 0.7));
      this.trot +=
        (sat((speed - 0.23) * 8) - this.trot) * (1 - Math.exp(-dt * 0.19));
      this.last = {
        x: old.x + (target.x - old.x) * ease,
        z: old.z + (target.z - old.z) * ease,
        angle:
          old.angle +
          Math.max(
            -dt * 0.38,
            Math.min(
              dt * 0.38,
              wrap(target.angle - old.angle) * (1 - Math.exp(-dt * 0.56)),
            ),
          ),
        metres: target.metres,
        pace,
      };
    }
    this.time = now;
    const { pace, metres } = this.last;
    const clock = now / 20;
    const bounce = Math.cos((2 * tau * metres) / 1.24);
    return {
      ...this.last,
      trot: this.trot,
      clock,
      bob:
        0.008 * Math.sin(clock * 2.6) +
        pace * (0.016 + 0.024 * this.trot) * bounce,
      nod:
        (1 - pace) *
          (0.046 * Math.sin(clock * 1.27) +
            0.72 * sat((Math.sin(clock * 0.69) - 0.49) * 2) ** 2) +
        pace * (0.047 * bounce - 0.026),
    };
  }
}

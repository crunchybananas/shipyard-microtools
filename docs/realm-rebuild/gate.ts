import type { Point } from "./sim.js";
export const span = 0.926;
export const offset = 0.172;
// Each door folds back on a second pivot behind the wood. Recess the
// pivot at the jamb slightly, so the two meeting edges clear each other.
export function panels(center: Point, yaw: number, open: number) {
  const a = (open * Math.PI) / 2;
  const c = Math.cos(a),
    s = Math.sin(a);
  const parts = [];
  for (const sign of [-1, 1]) {
    const frame = yaw + (sign === 1 ? Math.PI : 0);
    const base = -1.89 - 0.094 * s;
    const place = (u: number, v: number, angle: number, name: string) => ({
      x: center.x + u * Math.cos(frame) - v * Math.sin(frame),
      z: center.z + u * Math.sin(frame) + v * Math.cos(frame),
      angle: frame + angle,
      name,
    });
    parts.push(place(base, sign * 0.094 * (1 - c), -sign * a, "leaf"));
    parts.push(
      place(
        base + span * c + 2 * offset * s,
        sign * (0.094 * (1 - c) - span * s),
        sign * a,
        "return",
      ),
    );
  }
  return parts;
}

// The simulation owns the hinge position. Reversing an order changes
// direction without restarting the doors, even across a page reload.
export const swingTicks = 7;
export function opening(gate: { open: boolean; swing?: number }, subtick = 0) {
  if (gate.swing === undefined) return Number(gate.open);
  const k = Math.max(
    0,
    Math.min(1, (gate.swing + (gate.open ? subtick : -subtick)) / swingTicks),
  );
  return k * k * (3 - 2 * k);
}

// The gate rope lifts the bronze bell as the doors fold. Use the same
// hinge fraction so reversal and reload preserve the angle.
export const gateAxle = 6.79;
export const bellTilt = (amount: number) => 0.46 * Math.sin(Math.PI * amount);

// Move the rendered shoulders outside the folding panels while a worker
// waits. The two leaves fold towards local +z. Use the worker's simulation
// side, since a smoothed pose may still trail the last step at high speed.
export function avoidPanels(
  gate: Point & { vertical: boolean },
  amount: number,
  point: Point,
  side: Point,
) {
  const u = gate.vertical ? point.z - gate.z : point.x - gate.x;
  const v = gate.vertical ? gate.x - point.x : point.z - gate.z;
  if (Math.abs(u) > 2.34 || Math.abs(v) > 1.26) return;
  const a = amount * Math.PI * 0.5;
  const c = Math.cos(a);
  const front = 0.34 + span * Math.sin(a) + 0.178 * c - 0.094 * (1 - c);
  const positive = gate.vertical ? side.x < gate.x : side.z > gate.z;
  const depth = positive ? Math.max(front, v) : Math.min(-0.542, v);
  if (gate.vertical) point.x = gate.x - depth;
  else point.z = gate.z + depth;
}
// Two rings shed their facing stones into the shoulders of the lane.
// Only the settled pose is visible on load. The path stays clear down the middle.
export function fallenArch(seconds: number) {
  const stones = [];
  for (const side of [-1, 1])
    for (const front of [-1, 1])
      for (let i = 0; i < 4; i++) {
        const a = 0.23 + i * 0.346;
        const x = 2.04 * Math.cos(a),
          y = 2.59 + 1.462 * Math.sin(a);
        const floor = 0.143 + (i === 1 ? 0.104 : 0);
        const duration = Math.sqrt((y - floor) / 4.905);
        const t = Math.min(1.4, Math.max(0, seconds - (3 - i) * 0.042));
        const drop = Math.min(t, duration);
        const bounce = Math.min(0.204, t - drop);
        const f = drop / duration;
        const spread = (drop + bounce * 0.4) / (duration + 0.0816);
        const u = x + (1.31 + 0.4 * (i % 2) - x) * spread;
        const v = 0.73 + (0.626 * Math.floor(i / 2) - 0.43) * spread;
        stones.push({
          u: u * side,
          v: v * front,
          lift: y - 4.905 * drop * drop + bounce * (0.204 - bounce) * 4.905,
          angle: (front < 0 ? Math.PI : 0) + side * f * (i * 1.93 + 0.56),
          swing: side * (f * (i % 2 === 0 ? 3.29 : -3.85) + bounce * 0.65),
        });
      }
  return stones;
}

// A broken leaf hangs on its low barrel. Integrate the rotation of a
// uniform board about its foot once, then sample it in presentation time.
// One short rebound lets it settle onto the rubble beside the crossing.
const hinge = 0.345,
  rest = 1.919,
  rate = 240;
const fall = [0];
let velocity = 0.93;
while (fall[fall.length - 1] < rest) {
  const a = fall[fall.length - 1];
  velocity += (((1.5 * 9.81) / 0.83) * Math.sin(a)) / rate;
  fall.push(Math.min(rest, a + velocity / rate));
}
export function fallenLeaves(
  h: Point,
  angle: number,
  from: number,
  seconds: number,
) {
  return [0, 1].map((i) => {
    const time = Math.max(0, seconds - i * 0.071);
    // A folded door first tears free at the top and swings back toward
    // the jamb. Both ends of the fall finish outside the central lane.
    const phase = Math.min(1, time / 0.312);
    const folded = from * (1 - phase * phase * (3 - 2 * phase));
    const leaf = panels(h, angle, folded)[2 * i];
    const sample = Math.max(0, time - 0.216 * from) * rate;
    const k = Math.floor(sample),
      u = sample - k;
    const rebound = Math.min(
      0.169,
      Math.max(0, (sample - (fall.length - 1)) / rate),
    );
    const swing =
      k + 1 < fall.length
        ? fall[k] * (1 - u) + fall[k + 1] * u
        : rest - 10.9 * rebound * (0.169 - rebound);
    return { x: leaf.x, z: leaf.z, angle: leaf.angle, swing, pivot: hinge };
  });
}

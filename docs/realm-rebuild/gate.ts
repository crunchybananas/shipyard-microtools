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

export class Swing {
  private amount: number;
  private last: number;
  constructor(open: boolean, seconds: number) {
    this.amount = Number(open);
    this.last = seconds;
  }
  at(open: boolean, seconds: number) {
    const step = Math.max(0, (seconds - this.last) / 0.32);
    this.amount = open
      ? Math.min(1, this.amount + step)
      : Math.max(0, this.amount - step);
    this.last = seconds;
    return this.amount * this.amount * (3 - 2 * this.amount);
  }
}

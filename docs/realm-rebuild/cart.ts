import type { State, Point } from "./sim.js";
export const shaftReach = 1.06;
type Worker = State["workers"][number];
// With the axle behind the shafts, the previous metre sets the bearing
// through a corner. An empty trail occurs while collecting or parking.
export function pullAngle(w: Worker) {
  if (!w.cart || w.phase === "Harvesting") return;
  const p = w.cart.trail[0];
  if (p && (p.x !== w.x || p.z !== w.z))
    return Math.atan2(p.x - w.x, w.z - p.z);
  const ahead = w.path[0];
  if (ahead) return Math.atan2(w.x / 5 - ahead.x, ahead.z - w.z / 5);
}
export class Wheels {
  private turns = new Map<
    number,
    { distance: number; time: number; cart: Worker["cart"] }
  >();
  clear() {
    this.turns.clear();
  }
  pose(w: Worker, p: Point, angle: number, time: number, field?: Point) {
    const cart = w.cart;
    if (!cart) {
      this.turns.delete(w.id);
      return;
    }
    const old = this.turns.get(w.id);
    const distance =
      old?.cart === cart
        ? cart.travel +
          (old.distance - cart.travel) *
            Math.exp(-Math.max(0, time - old.time) * 24)
        : cart.travel;
    this.turns.set(w.id, { distance, time, cart });
    const parked = w.phase === "Harvesting";
    if (parked && field) {
      // The gatherer works inside the field. Point the shafts into the field.
      const x = w.x / 5,
        z = w.z / 5;
      angle = Math.atan2(x - field.x, field.z - z);
      // The worker's entry is fixed, even as the reaping pose moves.
    }
    const x = parked ? w.x / 5 : p.x + Math.sin(angle) * shaftReach;
    const z = parked ? w.z / 5 : p.z - Math.cos(angle) * shaftReach;
    return { x, z, angle, spin: distance / (5 * 0.322), full: !!w.cargo };
  }
}
